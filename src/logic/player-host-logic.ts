import { ChatEntry, ChatParticipant, DIRECTOR_CHAT_ID, RollSpec } from '@/models/player-chat';
import { HeroClaimLogic, HeroClaims } from '@/logic/hero-claim-logic';
import { Campaign } from '@/models/campaign';
import { EncounterGroupColors } from '@/data/encounter-group-colors';
import { Hero } from '@/models/hero';
import { HeroLiveLogic } from '@/logic/hero-live-logic';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroSubmitLogic } from '@/logic/hero-submit-logic';
import { HeroSyncLogic } from '@/logic/hero-sync-logic';
import { MapPing } from '@/models/map-ping';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerMessage } from '@/models/player-message';
import { PlayerProtocolLogic } from '@/logic/player-protocol-logic';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { PlayerSyncLogic } from '@/logic/player-sync-logic';
import { RollState } from '@/enums/roll-state';
import { Session } from '@/models/session';
import { Sourcebook } from '@/models/sourcebook';
import { TacticalMapLogic } from '@/logic/tactical-map-logic';

export const DIRECTOR_PARTICIPANT: ChatParticipant = { id: DIRECTOR_CHAT_ID, name: 'Director' };

// Send a session change as a patch only if it's smaller than this fraction of a full snapshot
const PATCH_SIZE_LIMIT = 0.5;

export interface ConnectedPlayer {
	peerID: string;
	clientID: string;
	name: string;
	joinedAt: number;
	lastHeardAt: number;
}

/**
 * What players were last sent: the shared session with its assets replaced by references, and the assets.
 */
export interface HostSyncState {
	revision: number;
	value: Session;
	assets: Record<string, string>;
}

/**
 * Everything the director's app keeps track of while hosting.
 */
export interface HostState {
	/** Connected players, by peer ID */
	players: Record<string, ConnectedPlayer>;
	/** Which player (by client ID) has claimed which hero */
	claims: HeroClaims;
	/** Every chat message, including those between players, which the director passes on but doesn't see */
	chatLog: ChatEntry[];
	/** Players (by client ID) the director has removed, who can't come back */
	blockedClientIDs: string[];
	/** The assets each player (by peer ID) already has */
	peerAssets: Record<string, string[]>;
	/** What each player (by client ID) was last sent as their hero, so it's only sent again when it changes */
	sentHeroes: Record<string, string>;
	/** Large files from the heroes sent (such as portraits), in case a player asks for them again */
	heroAssets: Record<string, string>;
	/** What players were last sent of the session */
	sync: HostSyncState;
	/** When each player (by client ID) last pinged the map, so nobody can flood it */
	pingTimes: Record<string, number>;
}

/**
 * What the director's app has that messages are handled against, but which handling them doesn't change directly.
 */
export interface HostWorld {
	session: Session;
	heroes: Hero[];
	sourcebooks: Sourcebook[];
	/** The campaign being hosted, if any */
	campaign: Campaign | null;
	/** The campaign's heroes, which players can claim */
	campaignHeroes: Hero[];
	/** The session element the director has selected, if any */
	selectedElementID: string | null;
	now: number;
	/** For dice; Math.random unless testing */
	rng?: () => number;
}

/**
 * A message to send, to one player or several (by peer ID).
 */
export interface HostOutgoing {
	message: PlayerMessage;
	to: string | string[];
}

/**
 * A change to the director's own data.
 */
export type HostSave = { kind: 'hero', hero: Hero } | { kind: 'session', session: Session };

/**
 * The outcome of something happening while hosting: the new state, what to send, and what to save.
 */
export interface HostResult {
	state: HostState;
	outbox: HostOutgoing[];
	saves: HostSave[];
	/** Pings to show on the director's own screens (their map, and the second screen) */
	pings: MapPing[];
}

// A player can ping the map at most this often
const PING_INTERVAL = 1000;

/**
 * The director's side of a hosted session, as plain functions: each takes the state and what happened,
 * and says what the state becomes, what to send to whom, and what to save. The hook does the sending and saving.
 */
export class PlayerHostLogic {
	static createState = (sync: HostSyncState, claims: HeroClaims = {}, chatLog: ChatEntry[] = []): HostState => {
		return {
			players: {},
			claims: claims,
			chatLog: chatLog,
			blockedClientIDs: [],
			peerAssets: {},
			sentHeroes: {},
			heroAssets: {},
			sync: sync,
			pingTimes: {}
		};
	};

	// #region Reading the state

	/**
	 * The hero a player (by client ID) is playing, as it's live now.
	 */
	static getPlayerHero = (state: HostState, world: HostWorld, clientID: string) => {
		const claim = state.claims[clientID];
		return claim ? HeroLiveLogic.getLiveHero(claim.heroID, world.heroes, world.session, world.selectedElementID) : null;
	};

	/**
	 * The languages a player's hero knows (none, if they aren't playing one).
	 */
	static getPlayerLanguages = (state: HostState, world: HostWorld, clientID: string) => {
		const hero = PlayerHostLogic.getPlayerHero(state, world, clientID);
		return hero ? HeroLogic.getLanguages(hero, world.sourcebooks).map(l => l.name) : [];
	};

	/**
	 * Whether a player can understand a language: their hero knows it.
	 */
	static getKnows = (state: HostState, world: HostWorld, clientID: string) => {
		let languages: string[] | null = null;
		return (language: string) => {
			languages = languages ?? PlayerHostLogic.getPlayerLanguages(state, world, clientID);
			return languages.includes(language);
		};
	};

	/**
	 * Everyone in the chat: the director, then each connected player, with the hero they're playing.
	 */
	static getParticipants = (players: Record<string, ConnectedPlayer>, claims: HeroClaims, campaignHeroes: Hero[]): ChatParticipant[] => {
		const byClient = new Map<string, ChatParticipant>();
		Object.values(players).forEach(p => {
			const claim = claims[p.clientID];
			const hero = claim ? campaignHeroes.find(h => h.id === claim.heroID) : undefined;
			byClient.set(p.clientID, { id: p.clientID, name: p.name, heroName: hero ? (hero.name || 'Unnamed Hero') : null });
		});
		return [ DIRECTOR_PARTICIPANT, ...byClient.values() ];
	};

	// #endregion

	// #region Building results

	private static result = (state: HostState): HostResult => ({ state: state, outbox: [], saves: [], pings: [] });

	/**
	 * Send a player the assets in the list that they don't have yet.
	 */
	private static sendAssets = (result: HostResult, assets: Record<string, string>, peerID: string, ids: string[]) => {
		const known = new Set(result.state.peerAssets[peerID] ?? []);
		ids
			.filter(id => !known.has(id) && (assets[id] !== undefined))
			.forEach(id => {
				known.add(id);
				result.outbox.push({ message: { kind: 'asset', id: id, data: assets[id] }, to: peerID });
			});
		result.state = { ...result.state, peerAssets: { ...result.state.peerAssets, [peerID]: [ ...known ] } };
	};

	/**
	 * Send a player everything: the assets they don't have yet, then a snapshot.
	 */
	private static sendSnapshot = (result: HostResult, peerID: string) => {
		const sync = result.state.sync;
		PlayerHostLogic.sendAssets(result, sync.assets, peerID, Object.keys(sync.assets));
		result.outbox.push({ message: { kind: 'session-snapshot', session: sync.value, revision: sync.revision }, to: peerID });
	};

	/**
	 * Tell a player which heroes they can claim, and which is theirs.
	 */
	private static sendHeroes = (result: HostResult, world: HostWorld, peerID: string, clientID: string) => {
		result.outbox.push({
			message: {
				kind: 'heroes',
				heroes: HeroClaimLogic.getClaimableHeroes(world.campaignHeroes, result.state.claims, clientID),
				rules: world.campaign ? HeroSubmitLogic.getRules(world.campaign) : null
			},
			to: peerID
		});
	};

	/**
	 * Send a player their hero, as it's live now, if it has changed since they were last sent it (or always, with force).
	 */
	private static sendHero = (result: HostResult, world: HostWorld, peerID: string, clientID: string, force: boolean) => {
		const live = PlayerHostLogic.getPlayerHero(result.state, world, clientID);
		// A hero being played is active (see getActiveChanges); sent as such straight away,
		// so the director's app marking it active a moment later isn't a second version for the player
		const prepared = live ? PlayerSyncLogic.extractAssets({ ...live, isActive: true }) : { value: null, assets: {} as Record<string, string> };

		const json = JSON.stringify(prepared.value);
		if (!force && (result.state.sentHeroes[clientID] === json)) {
			return;
		}
		result.state = {
			...result.state,
			sentHeroes: { ...result.state.sentHeroes, [clientID]: json },
			heroAssets: { ...result.state.heroAssets, ...prepared.assets }
		};
		PlayerHostLogic.sendAssets(result, prepared.assets, peerID, Object.keys(prepared.assets));
		result.outbox.push({ message: { kind: 'your-hero', hero: prepared.value }, to: peerID });
	};

	/**
	 * Record a chat message, and send it to each connected player who can see it (garbled, for those who don't know its language).
	 * With replace, the message is a new version of one already sent.
	 */
	private static deliver = (result: HostResult, world: HostWorld, entry: ChatEntry, replace: boolean) => {
		const log = replace ? PlayerChatLogic.replaceEntry(result.state.chatLog, entry) : PlayerChatLogic.addEntry(result.state.chatLog, entry);
		result.state = { ...result.state, chatLog: log };
		Object.values(result.state.players)
			.filter(p => PlayerChatLogic.isVisibleTo(entry, p.clientID))
			.forEach(p => {
				const forReader = PlayerChatLogic.forReader(entry, p.clientID, PlayerHostLogic.getKnows(result.state, world, p.clientID));
				result.outbox.push({ message: replace ? { kind: 'chat-update', entry: forReader } : { kind: 'chat', entry: forReader }, to: p.peerID });
			});
	};

	// #endregion

	// #region Messages from players

	/**
	 * Handle a message from a device (by peer ID).
	 */
	static receive = (state: HostState, world: HostWorld, message: PlayerMessage, from: string): HostResult => {
		const result = PlayerHostLogic.result(state);
		if (message.kind === 'hello') {
			PlayerHostLogic.receiveHello(result, world, message.clientID, message.name, message.assetIDs, message.version, from);
			return result;
		}

		// Everything else is only from players who have said hello
		const player = state.players[from];
		if (!player) {
			return result;
		}

		switch (message.kind) {
			case 'claim-hero': {
				const next = HeroClaimLogic.claim(state.claims, player.clientID, player.name, message.heroID, world.campaignHeroes);
				if (next) {
					// Everyone is told once the claims change (see getHeroesKey)
					result.state = { ...state, claims: next };
				} else {
					// Someone else got there first; put this player straight
					PlayerHostLogic.sendHeroes(result, world, from, player.clientID);
				}
				break;
			}
			case 'submit-hero': {
				const problems = PlayerHostLogic.submitHero(result, world, player, message.hero);
				result.outbox.push({ message: { kind: 'submit-hero-result', heroName: message.hero?.name || 'Unnamed Hero', update: !!message.update, problems: problems }, to: from });
				break;
			}
			case 'chat-send':
				PlayerHostLogic.receiveChat(result, world, player, message.to, message.text, message.asHero, message.language);
				break;
			case 'roll-send':
				PlayerHostLogic.receiveRoll(result, world, player, message.spec, message.characteristic, message.rollState, message.modifier, message.requestID);
				break;
			case 'mini-move':
				PlayerHostLogic.receiveMiniMove(result, world, player, message.mapID, message.miniID, message.x, message.y);
				break;
			case 'map-ping-send':
				PlayerHostLogic.receiveMapPing(result, world, player, message.mapID, message.x, message.y);
				break;
			case 'snapshot-request':
				PlayerHostLogic.sendSnapshot(result, from);
				break;
			case 'asset-request': {
				// They've asked, so they don't have them, whatever we think
				const ids = Array.isArray(message.ids) ? message.ids : [];
				result.state = { ...state, peerAssets: { ...state.peerAssets, [from]: (state.peerAssets[from] ?? []).filter(id => !ids.includes(id)) } };
				PlayerHostLogic.sendAssets(result, { ...state.sync.assets, ...state.heroAssets }, from, ids);
				break;
			}
			case 'ping':
				result.state = { ...state, players: { ...state.players, [from]: { ...player, lastHeardAt: world.now } } };
				result.outbox.push({ message: { kind: 'pong', sentAt: message.sentAt }, to: from });
				break;
		}
		return result;
	};

	private static receiveHello = (result: HostResult, world: HostWorld, clientID: string, name: string, assetIDs: string[], version: number | undefined, from: string) => {
		const state = result.state;
		if (state.blockedClientIDs.includes(clientID)) {
			result.outbox.push({ message: { kind: 'removed' }, to: from });
			return;
		}
		// Apps that speak different versions of these messages would misunderstand each other
		if (PlayerProtocolLogic.compare(version) !== 'same') {
			result.outbox.push({ message: { kind: 'version-mismatch', version: PlayerProtocolLogic.VERSION }, to: from });
			return;
		}

		// A player who reconnects arrives with a new peer ID; drop their old one
		const existing = Object.values(state.players).find(p => p.clientID === clientID);
		const players = Object.fromEntries(Object.entries(state.players).filter(([ , p ]) => p.clientID !== clientID));
		players[from] = { peerID: from, clientID: clientID, name: name, joinedAt: existing?.joinedAt ?? world.now, lastHeardAt: world.now };
		const peerAssets = Object.fromEntries(Object.entries(state.peerAssets).filter(([ peerID ]) => peerID !== existing?.peerID));
		peerAssets[from] = Array.isArray(assetIDs) ? assetIDs : [];
		result.state = { ...state, players: players, peerAssets: peerAssets };

		PlayerHostLogic.sendSnapshot(result, from);
		const knows = PlayerHostLogic.getKnows(result.state, world, clientID);
		result.outbox.push({
			message: {
				kind: 'chat-history',
				entries: result.state.chatLog
					.filter(e => PlayerChatLogic.isVisibleTo(e, clientID))
					.map(e => PlayerChatLogic.forReader(e, clientID, knows))
			},
			to: from
		});
		PlayerHostLogic.sendHeroes(result, world, from, clientID);
		PlayerHostLogic.sendHero(result, world, from, clientID, true);
	};

	/**
	 * A player wants to put one of their own heroes into the campaign: check it, add it to the director's heroes, and give it to them.
	 * Returns why it was refused (an empty list if it was accepted).
	 */
	private static submitHero = (result: HostResult, world: HostWorld, player: ConnectedPlayer, hero: Hero): string[] => {
		const state = result.state;
		const campaign = world.campaign;
		if (!campaign) {
			return [ 'The director isn\'t running a campaign.' ];
		}
		if (!hero || (typeof hero.id !== 'string') || !Array.isArray(hero.sourcebookIDs)) {
			return [ 'That isn\'t a hero.' ];
		}

		// The campaign's rules are checked when a hero joins the party; after that, the player's changes to it only need to avoid conflicts
		const playing = (state.claims[player.clientID]?.heroID === hero.id) && world.campaignHeroes.some(h => h.id === hero.id);
		const problems = playing ? [] : HeroSubmitLogic.getProblems(hero, HeroSubmitLogic.getRules(campaign), world.sourcebooks);
		const conflict = HeroSubmitLogic.getConflict(hero.id, player.clientID, world.heroes, campaign, state.claims);
		if (conflict) {
			problems.push(conflict);
		}
		if (problems.length > 0) {
			return problems;
		}

		const prepared = HeroSubmitLogic.prepare(hero, campaign);
		const party = [ ...world.campaignHeroes.filter(h => h.id !== prepared.id), prepared ];
		const next = HeroClaimLogic.claim(state.claims, player.clientID, player.name, prepared.id, party);
		if (!next) {
			return [ 'This hero couldn\'t be claimed.' ];
		}

		// The change goes wherever the hero is live: the encounter's copy if it's in one, otherwise the hero list
		const live = HeroLiveLogic.getLiveHero(prepared.id, world.heroes, world.session, world.selectedElementID);
		if (!live || (HeroSyncLogic.getKey(live) !== HeroSyncLogic.getKey(prepared))) {
			const session = HeroLiveLogic.setLiveEncounterHero(prepared, world.session, world.selectedElementID);
			result.saves.push(session ? { kind: 'session', session: session } : { kind: 'hero', hero: prepared });
		}
		// The claim is kept even before the hero list catches up, so it isn't tidied away meanwhile
		result.state = { ...state, claims: next };
		return [];
	};

	/**
	 * A player wants to move a mini: allowed only on the map being shared, and only for a mini showing the hero they're playing.
	 */
	private static receiveMiniMove = (result: HostResult, world: HostWorld, player: ConnectedPlayer, mapID: unknown, miniID: unknown, x: unknown, y: unknown) => {
		if ((typeof mapID !== 'string') || (typeof miniID !== 'string') || !Number.isInteger(x) || !Number.isInteger(y)) {
			return;
		}
		if (world.session.playerViewID !== mapID) {
			return;
		}
		const mapIndex = world.session.tacticalMaps.findIndex(tm => tm.id === mapID);
		if (mapIndex === -1) {
			return;
		}
		const map = world.session.tacticalMaps[mapIndex];
		if (!TacticalMapLogic.getMovableMiniIDs(map, result.state.claims[player.clientID]?.heroID, world.session.encounters).includes(miniID)) {
			return;
		}
		const items = map.items.map(item => ((item.id === miniID) && (item.type === 'mini')) ? { ...item, position: { ...item.position, x: x as number, y: y as number } } : item);
		if (JSON.stringify(items) === JSON.stringify(map.items)) {
			return;
		}
		const tacticalMaps = [ ...world.session.tacticalMaps ];
		tacticalMaps[mapIndex] = { ...map, items: items };
		result.saves.push({ kind: 'session', session: { ...world.session, tacticalMaps: tacticalMaps } });
	};

	/**
	 * A player pings a square: allowed only on the map being shared, and not more than once a second.
	 */
	private static receiveMapPing = (result: HostResult, world: HostWorld, player: ConnectedPlayer, mapID: unknown, x: unknown, y: unknown) => {
		const last = result.state.pingTimes[player.clientID];
		if ((last !== undefined) && (world.now - last < PING_INTERVAL)) {
			return;
		}
		const label = PlayerHostLogic.getPlayerHero(result.state, world, player.clientID)?.name || player.name;
		if (PlayerHostLogic.ping(result, world, player.clientID, label, mapID, x, y)) {
			result.state = { ...result.state, pingTimes: { ...result.state.pingTimes, [player.clientID]: world.now } };
		}
	};

	/**
	 * Sends a ping to every player, and shows it on the director's own screens. Returns false if it isn't a ping on the shared map.
	 */
	private static ping = (result: HostResult, world: HostWorld, senderID: string, label: string, mapID: unknown, x: unknown, y: unknown) => {
		if ((typeof mapID !== 'string') || (world.session.playerViewID !== mapID) || !world.session.tacticalMaps.some(tm => tm.id === mapID)) {
			return false;
		}
		if (!Number.isInteger(x) || !Number.isInteger(y)) {
			return false;
		}
		const ping: MapPing = {
			id: `${senderID}-${world.now}`,
			mapID: mapID,
			x: x as number,
			y: y as number,
			label: label,
			color: PlayerHostLogic.getPingColor(senderID)
		};
		const peers = Object.keys(result.state.players);
		if (peers.length > 0) {
			result.outbox.push({ message: { kind: 'map-ping', ping: ping }, to: peers });
		}
		result.pings.push(ping);
		return true;
	};

	/**
	 * Each sender always gets the same colour.
	 */
	static getPingColor = (senderID: string) => {
		let hash = 0;
		for (let i = 0; i < senderID.length; i++) {
			hash = ((hash * 31) + senderID.charCodeAt(i)) >>> 0;
		}
		return EncounterGroupColors[hash % EncounterGroupColors.length].value;
	};

	private static receiveChat = (result: HostResult, world: HostWorld, player: ConnectedPlayer, to: string | null, text: string, asHero: boolean | undefined, language: string | null | undefined) => {
		const state = result.state;
		// Said as their hero: they must be playing one, and a language must be one it knows
		let voice: { hero: string, language: string | null } | null = null;
		if (asHero) {
			const hero = PlayerHostLogic.getPlayerHero(state, world, player.clientID);
			if (!hero) {
				return;
			}
			const lang = language || null;
			if (lang && !PlayerHostLogic.getPlayerLanguages(state, world, player.clientID).includes(lang)) {
				return;
			}
			voice = { hero: hero.name || 'Unnamed Hero', language: lang };
		}
		const participants = PlayerHostLogic.getParticipants(state.players, state.claims, world.campaignHeroes);
		const self = participants.find(p => p.id === player.clientID) ?? { id: player.clientID, name: player.name };
		const entry = PlayerChatLogic.createEntry(self, to, text, participants, world.now, voice);
		if (entry) {
			PlayerHostLogic.deliver(result, world, entry, false);
		}
	};

	private static receiveRoll = (result: HostResult, world: HostWorld, player: ConnectedPlayer, spec: unknown, characteristic: unknown, rollState: unknown, modifier: unknown, requestID: string | null) => {
		const state = result.state;
		const hero = PlayerHostLogic.getPlayerHero(state, world, player.clientID);
		const heroName = hero ? (hero.name || 'Unnamed Hero') : null;
		const participants = PlayerHostLogic.getParticipants(state.players, state.claims, world.campaignHeroes);
		const self = participants.find(p => p.id === player.clientID) ?? { id: player.clientID, name: player.name };
		const checkedState = PlayerRollLogic.sanitizeRollState(rollState);
		const checkedModifier = PlayerRollLogic.sanitizeModifier(modifier);

		if (requestID) {
			// Answering a request: roll what was asked for, once, and add it to the request
			const requestEntry = PlayerRollLogic.findPendingEntry(state.chatLog, requestID, player.clientID);
			if (!requestEntry || !requestEntry.request) {
				return;
			}
			const chosen = PlayerRollLogic.chooseCharacteristic(requestEntry.request.spec, characteristic);
			const roll = PlayerRollLogic.roll(requestEntry.request.spec, chosen, checkedState, checkedModifier, hero, world.rng);
			PlayerHostLogic.deliver(result, world, PlayerRollLogic.addResult(requestEntry, self, heroName, roll), true);
		} else {
			// A roll nobody asked for
			const checked = PlayerRollLogic.sanitize(spec);
			if (!checked) {
				return;
			}
			const chosen = PlayerRollLogic.chooseCharacteristic(checked, characteristic);
			const roll = PlayerRollLogic.roll(checked, chosen, checkedState, checkedModifier, hero, world.rng);
			PlayerHostLogic.deliver(result, world, PlayerRollLogic.createRollEntry(self, roll, heroName, world.now), false);
		}
	};

	/**
	 * A device has gone.
	 */
	static peerLeft = (state: HostState, peerID: string): HostState => {
		const players = { ...state.players };
		delete players[peerID];
		const peerAssets = { ...state.peerAssets };
		delete peerAssets[peerID];
		return { ...state, players: players, peerAssets: peerAssets };
	};

	// #endregion

	// #region What the director does

	/**
	 * The director removes a player: they're told, they can't come back, and their hero is free for someone else.
	 */
	static removePlayer = (state: HostState, peerID: string): HostResult => {
		const player = state.players[peerID];
		if (!player) {
			return PlayerHostLogic.result(state);
		}
		const claims = { ...state.claims };
		delete claims[player.clientID];
		const result = PlayerHostLogic.result({
			...PlayerHostLogic.peerLeft(state, peerID),
			claims: claims,
			blockedClientIDs: [ ...state.blockedClientIDs, player.clientID ]
		});
		result.outbox.push({ message: { kind: 'removed' }, to: peerID });
		return result;
	};

	/**
	 * The director pings a square on the shared map.
	 */
	static sendPing = (state: HostState, world: HostWorld, mapID: string, x: number, y: number): HostResult => {
		const result = PlayerHostLogic.result(state);
		PlayerHostLogic.ping(result, world, DIRECTOR_CHAT_ID, 'Director', mapID, x, y);
		return result;
	};

	/**
	 * The director says something, to everyone (null) or to one player (by client ID).
	 */
	static sendChat = (state: HostState, world: HostWorld, to: string | null, text: string): HostResult => {
		const result = PlayerHostLogic.result(state);
		const participants = PlayerHostLogic.getParticipants(state.players, state.claims, world.campaignHeroes);
		const entry = PlayerChatLogic.createEntry(DIRECTOR_PARTICIPANT, to, text, participants, world.now);
		if (entry) {
			PlayerHostLogic.deliver(result, world, entry, false);
		}
		return result;
	};

	/**
	 * The director makes a roll; they have no hero, so no characteristic is added.
	 */
	static sendRoll = (state: HostState, world: HostWorld, spec: RollSpec, rollState: RollState, modifier: number): HostResult => {
		const result = PlayerHostLogic.result(state);
		const checked = PlayerRollLogic.sanitize(spec);
		if (checked) {
			const roll = PlayerRollLogic.roll(checked, null, PlayerRollLogic.sanitizeRollState(rollState), PlayerRollLogic.sanitizeModifier(modifier), null, world.rng);
			PlayerHostLogic.deliver(result, world, PlayerRollLogic.createRollEntry(DIRECTOR_PARTICIPANT, roll, null, world.now), false);
		}
		return result;
	};

	/**
	 * The director asks some players (by client ID) for a roll, which has these edges or banes.
	 */
	static requestRoll = (state: HostState, world: HostWorld, spec: RollSpec, rollState: RollState, playerIDs: string[]): HostResult => {
		const result = PlayerHostLogic.result(state);
		const checked = PlayerRollLogic.sanitize(spec);
		if (checked) {
			const participants = PlayerHostLogic.getParticipants(state.players, state.claims, world.campaignHeroes);
			const entry = PlayerRollLogic.createRequestEntry(DIRECTOR_PARTICIPANT, checked, PlayerRollLogic.sanitizeRollState(rollState), playerIDs, participants, world.now);
			if (entry) {
				PlayerHostLogic.deliver(result, world, entry, false);
			}
		}
		return result;
	};

	// #endregion

	// #region When the director's data changes

	/**
	 * Tell every player which heroes they can claim (after the claims, the campaign or the players change).
	 */
	static sendHeroesToAll = (state: HostState, world: HostWorld): HostResult => {
		const result = PlayerHostLogic.result(state);
		Object.values(state.players).forEach(p => PlayerHostLogic.sendHeroes(result, world, p.peerID, p.clientID));
		return result;
	};

	/**
	 * Send every player their hero, if it has changed since they were last sent it.
	 */
	static sendHeroToAll = (state: HostState, world: HostWorld): HostResult => {
		const result = PlayerHostLogic.result(state);
		Object.values(state.players).forEach(p => PlayerHostLogic.sendHero(result, world, p.peerID, p.clientID, false));
		return result;
	};

	/**
	 * What players see of the session has changed: send them any new assets, then the changes (or, if that's not much smaller, all of it).
	 * Pass the shared session with its assets taken out.
	 */
	static updateShared = (state: HostState, shared: { value: Session, assets: Record<string, string> }): HostResult => {
		const previous = state.sync;
		const operations = PlayerSyncLogic.diff(previous.value, shared.value);
		if (operations.length === 0) {
			return PlayerHostLogic.result(state);
		}

		const next: HostSyncState = { revision: previous.revision + 1, value: shared.value, assets: shared.assets };
		const result = PlayerHostLogic.result({ ...state, sync: next });
		const peerIDs = Object.keys(state.players);
		if (peerIDs.length === 0) {
			return result;
		}

		peerIDs.forEach(peerID => PlayerHostLogic.sendAssets(result, next.assets, peerID, Object.keys(next.assets)));
		const patchSize = JSON.stringify(operations).length;
		const snapshotSize = JSON.stringify(next.value).length;
		result.outbox.push({
			message: patchSize < snapshotSize * PATCH_SIZE_LIMIT ?
				{ kind: 'session-patch', baseRevision: previous.revision, revision: next.revision, operations: operations }
				: { kind: 'session-snapshot', session: next.value, revision: next.revision },
			to: peerIDs
		});
		return result;
	};

	/**
	 * While a campaign is hosted, its heroes are the ones that could be played, and a hero is in the party (active)
	 * exactly when a player has claimed it. Returns the heroes whose active flag needs changing, changed.
	 */
	static getActiveChanges = (campaignHeroes: Hero[], claims: HeroClaims): Hero[] => {
		const claimed = new Set(Object.values(claims).map(c => c.heroID));
		return campaignHeroes
			.filter(h => h.isActive !== claimed.has(h.id))
			.map(h => ({ ...h, isActive: claimed.has(h.id) }));
	};

	/**
	 * Drop claims on heroes that have left the campaign (moved to another folder, deleted, or the campaign changed).
	 */
	static tidyClaims = (state: HostState, campaignHeroes: Hero[]): HostState => {
		const tidied = HeroClaimLogic.tidy(state.claims, campaignHeroes);
		return Object.keys(tidied).length === Object.keys(state.claims).length ? state : { ...state, claims: tidied };
	};

	/**
	 * A key that changes whenever players need telling again which heroes they can claim.
	 */
	static getHeroesKey = (claims: HeroClaims, players: Record<string, ConnectedPlayer>, campaignHeroes: Hero[], campaign: Campaign | null) => {
		return JSON.stringify([
			claims,
			campaignHeroes.map(h => [ h.id, h.name, HeroLogic.getHeroDescription(h) ]),
			Object.keys(players),
			campaign ? HeroSubmitLogic.getRules(campaign) : null
		]);
	};

	// #endregion
}
