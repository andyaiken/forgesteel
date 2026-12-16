import { ChatEntry, ChatParticipant } from '@/models/player-chat';
import { CampaignRules } from '@/logic/hero-submit-logic';
import { ClaimableHero } from '@/models/hero-claim';
import { Hero } from '@/models/hero';
import { HeroSyncLogic } from '@/logic/hero-sync-logic';
import { HeroTokenLogic } from '@/logic/hero-token-logic';
import { MapPing } from '@/models/map-ping';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerMessage } from '@/models/player-message';
import { PlayerProtocolLogic } from '@/logic/player-protocol-logic';
import { PlayerSyncLogic } from '@/logic/player-sync-logic';
import { Session } from '@/models/session';
import { SharedMapMeasure } from '@/models/map-measure';
import { TableItem } from '@/models/table';

export type PlayerJoinStatus = 'connecting' | 'connected' | 'reconnecting' | 'away' | 'removed' | 'stopped' | 'outdated' | 'director-outdated';

/** What the director said about a hero this player submitted: accepted if there are no problems */
export interface SubmitHeroResult {
	heroName: string;
	/** True when this was a change to the hero being played, rather than bringing a hero */
	update: boolean;
	problems: string[];
}

/** Something to tell the player about their own copy of their hero: good news (it's been saved) or a warning (a conflict) */
export interface HeroSyncNotice {
	type: 'success' | 'warning';
	text: string;
}

/**
 * Everything a player's app keeps track of while joined to a director's session.
 */
export interface JoinState {
	status: PlayerJoinStatus;
	/** The director's device, once it has answered */
	hostID: string | null;
	/** What the director last sent of the session, with assets as references */
	synced: Session | null;
	/** The revision of what the director last sent; a change must apply to it */
	revision: number | null;
	/** Whether a snapshot has been asked for and not yet arrived */
	awaitingSnapshot: boolean;
	/** This player's hero, as the director last sent it, with assets as references */
	syncedHero: Hero | null;
	chat: ChatEntry[];
	/** What this player can see of the table, as the director last sent it */
	table: TableItem[];
	/** The party's hero tokens, as the director last sent them */
	heroTokens: number;
	participants: ChatParticipant[];
	/** The campaign's heroes this player can claim, and which is theirs */
	heroes: ClaimableHero[];
	/** What a hero needs to join the hosted campaign (null if there's no campaign) */
	rules: CampaignRules | null;
	/** What the director said about the last hero this player submitted */
	submitResult: SubmitHeroResult | null;
	/**
	 * Messages only the director sends that came before it was known who the director is (such as the chat, after a reload,
	 * arriving ahead of the larger session); they're taken from whichever device turns out to be the director's
	 */
	held: { message: PlayerMessage, from: string }[];
}

/**
 * The outcome of a message from the director.
 */
export interface JoinResult {
	state: JoinState;
	/** Messages to send back to whoever sent it */
	replies: PlayerMessage[];
	/** True if the message shows the director is there (so the connection is alive) */
	heardFromHost: boolean;
	/** What has changed that needs showing again */
	changed: { session: boolean, hero: boolean };
	/** A large file that has arrived, to keep */
	asset: { id: string, data: string } | null;
	/** A ping on the shared map, to show for a few seconds */
	ping: MapPing | null;
	/** What someone is now measuring on the shared map (measure is null when they stop) */
	measure: { senderID: string, measure: SharedMapMeasure | null } | null;
}

/**
 * What to do to keep a player's own copy of their hero in step with the director's copy.
 */
export interface HeroSyncStep {
	/** The version both copies now have, to remember */
	base: string | null;
	/** The director's copy, to save as the player's own */
	save: Hero | null;
	/** The player's copy, to send to the director */
	send: Hero | null;
	notice: HeroSyncNotice | null;
}

/**
 * The player's side of a hosted session, as plain functions: each takes the state and what happened,
 * and says what the state becomes and what to send. The hook does the sending, the timers and the saving.
 */
export class PlayerJoinLogic {
	static createState = (): JoinState => {
		return {
			status: 'connecting',
			hostID: null,
			synced: null,
			revision: null,
			awaitingSnapshot: false,
			syncedHero: null,
			chat: [],
			table: [],
			heroTokens: 0,
			participants: [],
			heroes: [],
			rules: null,
			submitResult: null,
			held: []
		};
	};

	// Messages only the director sends, which are held until it's known who the director is
	private static readonly HELD_KINDS: PlayerMessage['kind'][] = [ 'chat', 'chat-update', 'chat-history', 'table', 'participants', 'heroes', 'submit-hero-result', 'your-hero' ];

	// No more than this many are held
	private static readonly MAX_HELD = 100;

	/**
	 * A fresh connection to the same session: what's shown is kept, but the director has to be found again.
	 */
	static reconnect = (state: JoinState): JoinState => {
		return { ...state, hostID: null, revision: null, awaitingSnapshot: false, held: [] };
	};

	/**
	 * Whether the connection has ended for good (the director removed the player, stopped hosting, or can't be understood).
	 */
	static isFinished = (status: PlayerJoinStatus) => [ 'removed', 'stopped', 'outdated', 'director-outdated' ].includes(status);

	/**
	 * Ask the director for everything, unless that's already been asked for.
	 */
	static requestSnapshot = (state: JoinState, force = false): { state: JoinState, replies: PlayerMessage[] } => {
		if (state.awaitingSnapshot && !force) {
			return { state: state, replies: [] };
		}
		return { state: { ...state, awaitingSnapshot: true }, replies: [ { kind: 'snapshot-request' } ] };
	};

	/**
	 * Handle a message from a device (by peer ID).
	 * Only the director's app sends these; anything another player sends directly is ignored.
	 */
	static receive = (state: JoinState, message: PlayerMessage, from: string): JoinResult => {
		if (PlayerJoinLogic.isFinished(state.status)) {
			return PlayerJoinLogic.receiveOne(state, message, from);
		}

		// Until the director is known, hold what only the director sends
		if (!state.hostID && PlayerJoinLogic.HELD_KINDS.includes(message.kind)) {
			const held = [ ...(state.held ?? []), { message: message, from: from } ].slice(-PlayerJoinLogic.MAX_HELD);
			return PlayerJoinLogic.createResult({ ...state, held: held });
		}

		const result = PlayerJoinLogic.receiveOne(state, message, from);

		// Once the director is known, take what they sent before then (and drop anything held from anyone else)
		const hostID = result.state.hostID;
		const held = result.state.held ?? [];
		if (!state.hostID && hostID && (held.length > 0)) {
			result.state = { ...result.state, held: [] };
			held.filter(h => h.from === hostID).forEach(h => {
				const next = PlayerJoinLogic.receiveOne(result.state, h.message, h.from);
				result.state = next.state;
				result.replies.push(...next.replies);
				result.changed = { session: result.changed.session || next.changed.session, hero: result.changed.hero || next.changed.hero };
			});
		}
		return result;
	};

	private static createResult = (state: JoinState): JoinResult => {
		return { state: state, replies: [], heardFromHost: false, changed: { session: false, hero: false }, asset: null, ping: null, measure: null };
	};

	private static receiveOne = (state: JoinState, message: PlayerMessage, from: string): JoinResult => {
		const result = PlayerJoinLogic.createResult(state);
		if (PlayerJoinLogic.isFinished(state.status)) {
			return result;
		}

		// The director is whoever sends the session (or answers a ping); after that, only they are listened to
		const fromHost = from === state.hostID;
		const hearFromHost = () => {
			result.heardFromHost = true;
			result.state = { ...result.state, hostID: from, status: 'connected' };
		};

		switch (message.kind) {
			case 'session-snapshot':
				hearFromHost();
				result.state = { ...result.state, synced: message.session, revision: message.revision ?? null, awaitingSnapshot: false };
				result.changed.session = true;
				break;
			case 'session-patch': {
				hearFromHost();
				const current = result.state;
				let patched: Session | null = null;
				if (current.synced && (current.revision === message.baseRevision)) {
					try {
						patched = PlayerSyncLogic.applyPatch(current.synced, message.operations);
					} catch (err) {
						console.error(err);
					}
				}
				if (patched) {
					result.state = { ...current, synced: patched, revision: message.revision };
					result.changed.session = true;
				} else {
					// We've missed a change (or couldn't apply it), so ask for everything
					const requested = PlayerJoinLogic.requestSnapshot(current);
					result.state = requested.state;
					result.replies.push(...requested.replies);
				}
				break;
			}
			case 'pong':
				hearFromHost();
				break;
			case 'asset':
				result.asset = { id: message.id, data: message.data };
				result.changed = { session: true, hero: true };
				break;
			case 'chat':
				if (fromHost) {
					result.state = { ...state, chat: PlayerChatLogic.addEntry(state.chat, message.entry) };
				}
				break;
			case 'map-ping':
				if (fromHost) {
					result.ping = message.ping;
				}
				break;
			case 'map-measure':
				if (fromHost && (typeof message.senderID === 'string')) {
					result.measure = { senderID: message.senderID, measure: message.measure ?? null };
				}
				break;
			case 'chat-update':
				if (fromHost) {
					result.state = { ...state, chat: PlayerChatLogic.replaceEntry(state.chat, message.entry) };
				}
				break;
			case 'chat-history':
				if (fromHost) {
					result.state = { ...state, chat: PlayerChatLogic.mergeEntries(state.chat, message.entries) };
				}
				break;
			case 'table':
				if (fromHost && Array.isArray(message.items)) {
					result.state = { ...state, table: message.items, heroTokens: HeroTokenLogic.sanitizeCount(message.heroTokens) };
				}
				break;
			case 'participants':
				if (fromHost) {
					result.state = { ...state, participants: message.participants };
				}
				break;
			case 'heroes':
				if (fromHost) {
					result.state = { ...state, heroes: message.heroes, rules: message.rules ?? null };
				}
				break;
			case 'submit-hero-result':
				// An accepted change to the hero being played needs no comment
				if (fromHost && (!message.update || (message.problems.length > 0))) {
					result.state = { ...state, submitResult: { heroName: message.heroName, update: !!message.update, problems: message.problems } };
				}
				break;
			case 'your-hero':
				if (fromHost) {
					result.state = { ...state, syncedHero: message.hero };
					result.changed.hero = true;
				}
				break;
			case 'removed':
				result.state = { ...state, status: 'removed' };
				break;
			case 'hosting-stopped':
				result.state = { ...state, status: 'stopped' };
				break;
			case 'director-away':
				// The director's app has closed (or is reloading): wait for it to come back, which it says hello as it does
				if (fromHost) {
					result.state = { ...state, hostID: null, status: 'away' };
				}
				break;
			case 'version-mismatch':
				// Whichever app is older needs refreshing
				result.state = { ...state, status: PlayerProtocolLogic.compare(message.version) === 'newer' ? 'outdated' : 'director-outdated' };
				break;
		}
		return result;
	};

	/**
	 * A device has gone; if it was the director, look for them again.
	 */
	static peerLeft = (state: JoinState, peerID: string): JoinState => {
		if (PlayerJoinLogic.isFinished(state.status) || (peerID !== state.hostID)) {
			return state;
		}
		// (If the director said they were going, they're still away, not lost)
		return { ...state, hostID: null, status: (state.status === 'away') ? 'away' : 'reconnecting' };
	};

	/**
	 * Nothing has been heard from the director for a while.
	 */
	static wentQuiet = (state: JoinState): JoinState => {
		return (state.status === 'connected') ? { ...state, status: 'reconnecting' } : state;
	};

	/**
	 * The large files still missing from what the director has sent (the session and this player's hero).
	 */
	static getMissing = (state: JoinState, getAsset: (id: string) => string | undefined) => {
		return [
			...(state.synced ? PlayerSyncLogic.restoreAssets(state.synced, getAsset).missing : []),
			...(state.syncedHero ? PlayerSyncLogic.restoreAssets(state.syncedHero, getAsset).missing : [])
		];
	};

	/**
	 * How to keep this device's own copy of the hero being played (if it has one) in step with the director's:
	 * the director's changes are saved here, and this player's changes are sent to the director.
	 * If this device has no copy yet (a party hero just claimed), the director's is saved here.
	 *
	 * @param base the version both copies last had (null if they've never been in step)
	 */
	static getHeroSyncStep = (own: Hero | null, director: Hero, base: string | null): HeroSyncStep => {
		const step: HeroSyncStep = { base: null, save: null, send: null, notice: null };
		const name = director.name || 'Your hero';
		switch (HeroSyncLogic.getAction(own, director, base)) {
			case 'none':
				step.base = HeroSyncLogic.getKey(director);
				break;
			case 'take':
				step.base = HeroSyncLogic.getKey(director);
				step.save = HeroSyncLogic.toOwnCopy(director, own);
				if (!own) {
					step.notice = { type: 'success', text: `${name} has been saved to your heroes.` };
				}
				break;
			case 'conflict':
				step.base = HeroSyncLogic.getKey(director);
				step.save = HeroSyncLogic.toOwnCopy(director, own);
				step.notice = { type: 'warning', text: `${name} was changed on your director's device and on yours; their version has been kept.` };
				break;
			case 'send':
				step.send = own;
				break;
		}
		return step;
	};
}
