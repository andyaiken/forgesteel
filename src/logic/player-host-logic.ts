import { AbilitySpend, ChatAbilityCost, ChatEntry, ChatParticipant, DIRECTOR_CHAT_ID, RollSpec } from '@/models/player-chat';
import { HeroClaimLogic, HeroClaims } from '@/logic/hero-claim-logic';
import { HeroTokenLogic, HeroTokenSpend } from '@/logic/hero-token-logic';
import { MapMeasure, SharedMapMeasure } from '@/models/map-measure';
import { TableActor, TableHero, TableItem } from '@/models/table';
import { Ability } from '@/models/ability';
import { AbilityLogic } from '@/logic/ability-logic';
import { AbilityOutcomeLogic } from '@/logic/ability-outcome-logic';
import { Campaign } from '@/models/campaign';
import { CaptainLogic } from '@/logic/captain-logic';
import { Collections } from '@/utils/collections';
import { CreatureLogic } from '@/logic/creature-logic';
import { EncounterGroupColors } from '@/data/encounter-group-colors';
import { EncounterLogic } from '@/logic/encounter-logic';
import { Hero } from '@/models/hero';
import { HeroLiveLogic } from '@/logic/hero-live-logic';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroSubmitLogic } from '@/logic/hero-submit-logic';
import { HeroSyncLogic } from '@/logic/hero-sync-logic';
import { Item } from '@/models/item';
import { MapMini } from '@/models/tactical-map';
import { MapPing } from '@/models/map-ping';
import { Monster } from '@/models/monster';
import { MonsterLogic } from '@/logic/monster-logic';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerItemLogic } from '@/logic/player-item-logic';
import { PlayerMessage } from '@/models/player-message';
import { PlayerPollLogic } from '@/logic/player-poll-logic';
import { PlayerProtocolLogic } from '@/logic/player-protocol-logic';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { PlayerSyncLogic } from '@/logic/player-sync-logic';
import { RollState } from '@/enums/roll-state';
import { Session } from '@/models/session';
import { Sourcebook } from '@/models/sourcebook';
import { TableLogic } from '@/logic/table-logic';
import { TacticalMapLogic } from '@/logic/tactical-map-logic';
import { Utils } from '@/utils/utils';

export const DIRECTOR_PARTICIPANT: ChatParticipant = { id: DIRECTOR_CHAT_ID, name: 'Director' };

// Send a session change as a patch only if it's smaller than this fraction of a full snapshot
const PATCH_SIZE_LIMIT = 0.5;

export interface ConnectedPlayer {
	peerID: string;
	clientID: string;
	name: string;
	/** Their colour on the shared map (an EncounterGroupColors key) */
	color: string;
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
	/** What each player (by client ID) was last sent of the table, so it's only sent again when it changes */
	sentTables: Record<string, string>;
	/** Large files from the heroes sent (such as portraits), in case a player asks for them again */
	heroAssets: Record<string, string>;
	/** What players were last sent of the session */
	sync: HostSyncState;
	/** When each player (by client ID) last pinged the map, so nobody can flood it */
	pingTimes: Record<string, number>;
	/** The colour each player (by client ID) was last given, so they keep it if they drop out and come back */
	playerColors: Record<string, string>;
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
	/** What people are measuring, to show on the director's own screens (null when someone stops) */
	measures: { senderID: string, measure: SharedMapMeasure | null }[];
	/** Whether a player has sent an X-card, to show the director (who sent it is deliberately not kept) */
	xCard: boolean;
}

/**
 * The longest route anyone can share, in squares
 */
const MAX_MEASURE_PATH = 1000;

// The director's colour on the shared map: a slate grey, unlike any player's
const DIRECTOR_COLOR = '#55657a';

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
			sentTables: {},
			heroAssets: {},
			sync: sync,
			pingTimes: {},
			playerColors: {}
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
			byClient.set(p.clientID, { id: p.clientID, name: p.name, heroName: hero ? (hero.name || 'Unnamed Hero') : null, color: PlayerHostLogic.getColorValue(p.color) });
		});
		return [ DIRECTOR_PARTICIPANT, ...byClient.values() ];
	};

	// #endregion

	// #region Building results

	private static result = (state: HostState): HostResult => ({ state: state, outbox: [], saves: [], pings: [], measures: [], xCard: false });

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
				const forReader = PlayerChatLogic.forReader(entry, p.clientID, PlayerHostLogic.getKnows(result.state, world, p.clientID), result.state.claims[p.clientID]?.heroID ?? null);
				result.outbox.push({ message: replace ? { kind: 'chat-update', entry: forReader } : { kind: 'chat', entry: forReader }, to: p.peerID });
			});
	};

	/**
	 * Send a player what they can see of the table, if it has changed since they were last sent it (or always, with force).
	 */
	private static sendTable = (result: HostResult, world: HostWorld, peerID: string, clientID: string, force: boolean) => {
		const items = TableLogic.getForPlayer(world.session.table, result.state.claims[clientID]?.heroID ?? null);
		const heroTokens = world.session.heroTokens;
		const json = JSON.stringify({ items, heroTokens });
		if (!force && (result.state.sentTables[clientID] === json)) {
			return;
		}
		result.state = { ...result.state, sentTables: { ...result.state.sentTables, [clientID]: json } };
		result.outbox.push({ message: { kind: 'table', items: items, heroTokens: heroTokens }, to: peerID });
	};

	/**
	 * The session as this result leaves it: with any change it has already made, so further changes build on it.
	 */
	private static getSession = (result: HostResult, world: HostWorld): Session => {
		const saved = result.saves.filter(s => s.kind === 'session').pop();
		return saved && (saved.kind === 'session') ? saved.session : world.session;
	};

	/**
	 * Save the session, in place of any change this result has already made to it.
	 */
	private static setSession = (result: HostResult, session: Session) => {
		result.saves = [ ...result.saves.filter(s => s.kind !== 'session'), { kind: 'session', session: session } ];
	};

	/**
	 * Save a change to a hero wherever it's live: the encounter's copy if it's in one, otherwise the hero list.
	 */
	private static saveHero = (result: HostResult, world: HostWorld, hero: Hero) => {
		const session = HeroLiveLogic.setLiveEncounterHero(hero, PlayerHostLogic.getSession(result, world), world.selectedElementID);
		if (session) {
			PlayerHostLogic.setSession(result, session);
		} else {
			result.saves.push({ kind: 'hero', hero: hero });
		}
	};

	/**
	 * An item on the table (by ID), as this result leaves it.
	 */
	private static getTableItem = (result: HostResult, world: HostWorld, itemID: unknown) => {
		return PlayerHostLogic.getSession(result, world).table.find(i => i.id === itemID) ?? null;
	};

	/**
	 * Put something on the table, and say so in the log.
	 */
	private static putOnTable = (result: HostResult, world: HostWorld, item: TableItem) => {
		const session = PlayerHostLogic.getSession(result, world);
		PlayerHostLogic.setSession(result, { ...session, table: TableLogic.add(session.table, item) });
		const notice = TableLogic.describe(item);
		if (notice) {
			PlayerHostLogic.deliver(result, world, PlayerChatLogic.createNotice(DIRECTOR_PARTICIPANT, notice, world.now), false);
		}
	};

	/**
	 * Put a changed item back on the table; or, if it's been dealt with, take it off and put its record in the log.
	 */
	private static updateOnTable = (result: HostResult, world: HostWorld, item: TableItem) => {
		if (TableLogic.isFinished(item)) {
			PlayerHostLogic.takeOffTable(result, world, item);
			return;
		}
		const session = PlayerHostLogic.getSession(result, world);
		PlayerHostLogic.setSession(result, { ...session, table: TableLogic.replace(session.table, item) });
	};

	/**
	 * Take an item off the table, as it is, and put its record in the log.
	 */
	private static takeOffTable = (result: HostResult, world: HostWorld, item: TableItem) => {
		const session = PlayerHostLogic.getSession(result, world);
		const finished = TableLogic.finish(session.table, item, world.now);
		PlayerHostLogic.setSession(result, { ...session, table: finished.table });
		PlayerHostLogic.deliver(result, world, finished.record, false);
	};

	/**
	 * Who a player is, as the table keeps it: the hero they're playing (if any), and their name.
	 */
	private static getActor = (state: HostState, world: HostWorld, player: ConnectedPlayer): TableActor => {
		const hero = PlayerHostLogic.getPlayerHero(state, world, player.clientID);
		return { heroID: hero ? hero.id : null, heroName: hero ? (hero.name || 'Unnamed Hero') : null, playerName: player.name };
	};

	/**
	 * The campaign's heroes with these IDs, as the table names them.
	 */
	private static getTableHeroes = (world: HostWorld, heroIDs: string[]): TableHero[] => {
		return world.campaignHeroes.filter(h => heroIDs.includes(h.id)).map(h => ({ id: h.id, name: h.name || 'Unnamed Hero' }));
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
				PlayerHostLogic.receiveRoll(result, world, player, message.spec, message.characteristic, message.rollState, message.modifier, message.itemID);
				break;
			case 'ability-use':
				PlayerHostLogic.receiveAbilityUse(result, world, player, message.abilityID, message.rollState, message.targetIDs, message.actorID, message.spend);
				break;
			case 'end-turn':
				PlayerHostLogic.receiveEndTurn(result, world, player);
				break;
			case 'hero-token-spend': {
				const hero = PlayerHostLogic.getPlayerHero(state, world, player.clientID);
				if (hero && HeroTokenLogic.isSpend(message.spend)) {
					PlayerHostLogic.spendTokens(result, world, hero.id, message.spend);
				}
				break;
			}
			case 'initiative-roll':
				PlayerHostLogic.rollForInitiative(result, world, message.itemID, PlayerHostLogic.getActor(state, world, player));
				break;
			case 'poll-vote': {
				const item = PlayerHostLogic.getTableItem(result, world, message.itemID);
				const voted = item ? PlayerPollLogic.addVote(item, PlayerHostLogic.getActor(state, world, player), message.option) : null;
				if (voted) {
					PlayerHostLogic.updateOnTable(result, world, voted);
				}
				break;
			}
			case 'item-take':
				PlayerHostLogic.takeItem(result, world, player, message.itemID, message.lotID);
				break;
			case 'mini-move':
				PlayerHostLogic.receiveMiniMove(result, world, player, message.mapID, message.miniID, message.x, message.y, message.z, message.path, message.free === true);
				break;
			case 'map-ping-send':
				PlayerHostLogic.receiveMapPing(result, world, player, message.mapID, message.x, message.y, message.z);
				break;
			case 'x-card':
				// Anonymous: nothing about who sent it goes any further
				result.xCard = true;
				break;
			case 'set-color':
				PlayerHostLogic.receiveSetColor(result, from, message.color);
				break;
			case 'map-measure-send': {
				const label = PlayerHostLogic.getPlayerHero(result.state, world, player.clientID)?.name || player.name;
				PlayerHostLogic.measure(result, world, player.clientID, label, message.measure, from);
				break;
			}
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
		const inUse = Object.values(players).map(p => p.color);
		// A player who drops out and comes back keeps their colour, if it's still free
		const playerColor = PlayerHostLogic.chooseColor(inUse, state.playerColors[clientID]);
		players[from] = { peerID: from, clientID: clientID, name: name, color: playerColor, joinedAt: existing?.joinedAt ?? world.now, lastHeardAt: world.now };
		const peerAssets = Object.fromEntries(Object.entries(state.peerAssets).filter(([ peerID ]) => peerID !== existing?.peerID));
		peerAssets[from] = Array.isArray(assetIDs) ? assetIDs : [];
		result.state = { ...state, players: players, peerAssets: peerAssets, playerColors: { ...state.playerColors, [clientID]: playerColor } };

		PlayerHostLogic.sendSnapshot(result, from);
		const knows = PlayerHostLogic.getKnows(result.state, world, clientID);
		result.outbox.push({
			message: {
				kind: 'chat-history',
				entries: result.state.chatLog
					.filter(e => PlayerChatLogic.isVisibleTo(e, clientID))
					.map(e => PlayerChatLogic.forReader(e, clientID, knows, result.state.claims[clientID]?.heroID ?? null))
			},
			to: from
		});
		PlayerHostLogic.sendHeroes(result, world, from, clientID);
		PlayerHostLogic.sendHero(result, world, from, clientID, true);
		PlayerHostLogic.sendTable(result, world, from, clientID, true);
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
	 * A player takes one of the items the director offered: it goes into the inventory of the hero they're playing,
	 * wherever that hero is live, and everyone sees who took it. A player who isn't playing a hero can't take anything.
	 */
	private static takeItem = (result: HostResult, world: HostWorld, player: ConnectedPlayer, itemID: unknown, lotID: unknown) => {
		const item = PlayerHostLogic.getTableItem(result, world, itemID);
		const hero = PlayerHostLogic.getPlayerHero(result.state, world, player.clientID);
		if (!item || !hero) {
			return;
		}
		const taken = PlayerItemLogic.addTake(item, PlayerHostLogic.getActor(result.state, world, player), lotID);
		const lot = item.offer?.lots.find(l => l.id === lotID);
		if (!taken || !lot) {
			return;
		}
		PlayerHostLogic.saveHero(result, world, PlayerItemLogic.giveItem(hero, lot.item));
		PlayerHostLogic.updateOnTable(result, world, taken);
	};

	/**
	 * A player wants to move a mini: allowed only on the map being shared, only for a mini showing the hero they're playing,
	 * and only onto tiles, without going through a wall that blocks movement.
	 */
	private static receiveMiniMove = (result: HostResult, world: HostWorld, player: ConnectedPlayer, mapID: unknown, miniID: unknown, x: unknown, y: unknown, z?: unknown, path?: unknown, free = false) => {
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
		// Players have to stay on the map's tiles, and can't go through walls that block movement
		const mini = map.items.find(item => (item.id === miniID) && (item.type === 'mini'));
		if (!mini || (mini.type !== 'mini')) {
			return;
		}
		let position = { ...mini.position, x: x as number, y: y as number };
		// A dragged mini says every square it went through; that has to start where the mini is and end where it's going
		// (if it doesn't start there, the player dragged it again before seeing their last move land, so it's taken as the shortest way)
		const route = PlayerHostLogic.getMiniPath(path, mini.position, position);
		let squares: number | undefined = undefined;
		if ((z !== undefined) && (z !== mini.position.z)) {
			// Changing level: only by taking the stairs or ladder the mini is on, without moving across the map
			if (!Number.isInteger(z) || (x !== mini.position.x) || (y !== mini.position.y) || (TacticalMapLogic.getStairsDestination(map, mini) !== z)) {
				return;
			}
			position = { ...mini.position, z: z as number };
		} else if (route) {
			if (!TacticalMapLogic.canPlayerMoveMiniAlong(map, mini, route)) {
				return;
			}
			squares = route.length - 1;
		} else if (!TacticalMapLogic.canPlayerMoveMini(map, mini, mini.position, { x: x as number, y: y as number })) {
			return;
		}
		const items = map.items.map(item => ((item.id === miniID) && (item.type === 'mini')) ? { ...item, position: position } : item);
		if (JSON.stringify(items) === JSON.stringify(map.items)) {
			return;
		}
		const tacticalMaps = [ ...world.session.tacticalMaps ];
		tacticalMaps[mapIndex] = { ...map, items: items };
		// The move counts towards the squares the hero (or their companion) has moved this turn
		// A free move (Shift was held) doesn't count at all
		const encounter = free ? null : TacticalMapLogic.countMiniMove(world.session.encounters, mini, mini.position, position, squares);
		const encounters = encounter ? world.session.encounters.map(e => e.id === encounter.id ? encounter : e) : world.session.encounters;
		result.saves.push({ kind: 'session', session: { ...world.session, tacticalMaps: tacticalMaps, encounters: encounters } });
	};

	/**
	 * The squares a player says their mini was dragged through, if they make sense: whole squares, not too many of them,
	 * from where the mini is to where it's going. Null otherwise.
	 */
	private static getMiniPath = (path: unknown, from: { x: number, y: number }, to: { x: number, y: number }): { x: number, y: number }[] | null => {
		if (!Array.isArray(path) || (path.length < 2) || (path.length > 200)) {
			return null;
		}
		const squares: { x: number, y: number }[] = [];
		for (const square of path) {
			if (!square || !Number.isInteger(square.x) || !Number.isInteger(square.y)) {
				return null;
			}
			squares.push({ x: square.x, y: square.y });
		}
		const first = squares[0];
		const last = squares[squares.length - 1];
		if ((first.x !== from.x) || (first.y !== from.y) || (last.x !== to.x) || (last.y !== to.y)) {
			return null;
		}
		return squares;
	};

	/**
	 * A player pings a square (or, on a regional map, a spot): allowed only on the map being shared, and not more than once a second.
	 */
	private static receiveMapPing = (result: HostResult, world: HostWorld, player: ConnectedPlayer, mapID: unknown, x: unknown, y: unknown, z?: unknown) => {
		const last = result.state.pingTimes[player.clientID];
		if ((last !== undefined) && (world.now - last < PING_INTERVAL)) {
			return;
		}
		const label = PlayerHostLogic.getPlayerHero(result.state, world, player.clientID)?.name || player.name;
		if (PlayerHostLogic.ping(result, world, player.clientID, label, mapID, x, y, z)) {
			result.state = { ...result.state, pingTimes: { ...result.state.pingTimes, [player.clientID]: world.now } };
		}
	};

	/**
	 * Sends a ping to every player, and shows it on the director's own screens. Returns false if it isn't a ping on the shared map.
	 */
	private static ping = (result: HostResult, world: HostWorld, senderID: string, label: string, mapID: unknown, x: unknown, y: unknown, z?: unknown) => {
		if ((typeof mapID !== 'string') || (world.session.playerViewID !== mapID)) {
			return false;
		}
		if (world.session.tacticalMaps.some(tm => tm.id === mapID)) {
			// On a tactical map, a ping is on a square (and a level)
			if (!Number.isInteger(x) || !Number.isInteger(y) || ((z !== undefined) && !Number.isInteger(z))) {
				return false;
			}
		} else if ((world.session.regionMaps ?? []).some(rm => rm.id === mapID)) {
			// On a regional map, a ping is anywhere on the picture, as fractions of its width and height
			const isFraction = (value: unknown) => (typeof value === 'number') && Number.isFinite(value) && (value >= 0) && (value <= 1);
			if (!isFraction(x) || !isFraction(y) || (z !== undefined)) {
				return false;
			}
		} else {
			return false;
		}
		const ping: MapPing = {
			id: `${senderID}-${world.now}`,
			mapID: mapID,
			x: x as number,
			y: y as number,
			label: label,
			color: PlayerHostLogic.getSenderColor(result.state, senderID)
		};
		if (z !== undefined) {
			ping.z = z as number;
		}
		const peers = Object.keys(result.state.players);
		if (peers.length > 0) {
			result.outbox.push({ message: { kind: 'map-ping', ping: ping }, to: peers });
		}
		result.pings.push(ping);
		return true;
	};

	/**
	 * Passes on what someone is measuring (or that they've stopped) to every player but them, and to the director's own screens.
	 * Anything that isn't a measure on the shared map is taken as them stopping.
	 */
	private static measure = (result: HostResult, world: HostWorld, senderID: string, label: string, raw: unknown, fromPeer?: string) => {
		const checked = PlayerHostLogic.checkMeasure(world, raw);
		const shared: SharedMapMeasure | null = checked ? { ...checked, senderID: senderID, label: label, color: PlayerHostLogic.getSenderColor(result.state, senderID) } : null;
		const peers = Object.keys(result.state.players).filter(peer => peer !== fromPeer);
		if (peers.length > 0) {
			result.outbox.push({ message: { kind: 'map-measure', senderID: senderID, measure: shared }, to: peers });
		}
		result.measures.push({ senderID: senderID, measure: shared });
	};

	/**
	 * A measure as it was sent, if it's a sound one, for a mini on the shared map; otherwise null.
	 */
	static checkMeasure = (world: HostWorld, raw: unknown): MapMeasure | null => {
		if (!raw || (typeof raw !== 'object')) {
			return null;
		}
		const m = raw as Record<string, unknown>;
		const isPoint = (p: unknown): p is { x: number, y: number } => !!p && (typeof p === 'object') && Number.isInteger((p as { x: unknown }).x) && Number.isInteger((p as { y: unknown }).y);

		if ((typeof m.mapID !== 'string') || (world.session.playerViewID !== m.mapID)) {
			return null;
		}
		const map = world.session.tacticalMaps.find(tm => tm.id === m.mapID);
		if (!map || (typeof m.miniID !== 'string') || !map.items.some(i => (i.type === 'mini') && (i.id === m.miniID))) {
			return null;
		}
		if ((m.mode !== 'distance') && (m.mode !== 'route')) {
			return null;
		}
		if (!isPoint(m.from) || !isPoint(m.square) || !Number.isInteger((m.square as unknown as { z: unknown }).z)) {
			return null;
		}
		if ((m.distance !== null) && (!Number.isInteger(m.distance) || ((m.distance as number) < 0))) {
			return null;
		}
		let path: { x: number, y: number }[] | null = null;
		if (m.mode === 'route') {
			if (m.path !== null) {
				if (!Array.isArray(m.path) || (m.path.length === 0) || (m.path.length > MAX_MEASURE_PATH) || !m.path.every(isPoint)) {
					return null;
				}
				path = m.path.map(p => ({ x: p.x, y: p.y }));
			}
			// A route either has its squares and its length, or neither
			if ((path === null) !== (m.distance === null)) {
				return null;
			}
		} else if (m.distance === null) {
			return null;
		}

		const square = m.square as { x: number, y: number, z: number };
		return {
			mapID: m.mapID,
			miniID: m.miniID,
			mode: m.mode,
			from: { x: m.from.x, y: m.from.y },
			square: { x: square.x, y: square.y, z: square.z },
			path: path,
			distance: m.distance as number | null
		};
	};

	/**
	 * A player changes their colour: only to a colour, and only to one no other player has.
	 */
	private static receiveSetColor = (result: HostResult, from: string, color: unknown) => {
		const state = result.state;
		const player = state.players[from];
		if (!player || (typeof color !== 'string') || !EncounterGroupColors.some(c => c.key === color)) {
			return;
		}
		if (Object.values(state.players).some(p => (p.peerID !== from) && (p.color === color))) {
			return;
		}
		result.state = {
			...state,
			players: { ...state.players, [from]: { ...player, color: color } },
			playerColors: { ...state.playerColors, [player.clientID]: color }
		};
	};

	/**
	 * The colour (a CSS colour) someone's pings and measures are shown in: the director's own, or the player's (by client ID).
	 */
	static getSenderColor = (state: HostState, senderID: string) => {
		if (senderID === DIRECTOR_CHAT_ID) {
			return DIRECTOR_COLOR;
		}
		const player = Object.values(state.players).find(p => p.clientID === senderID);
		return PlayerHostLogic.getColorValue(player?.color ?? state.playerColors[senderID]);
	};

	static getColorValue = (key: string | undefined) => (EncounterGroupColors.find(c => c.key === key) ?? EncounterGroupColors[0]).value;

	/**
	 * The colour (an EncounterGroupColors key) for a player joining: the one they had before, if they had one and nobody else has it now;
	 * otherwise the free colour least like those in use (so everyone's colours stay as easy to tell apart as they can be);
	 * and once every colour is taken, one of the least used. Players don't choose, so nobody asks for a colour and gets another.
	 */
	static chooseColor = (inUse: string[], previous?: string) => {
		if (previous && EncounterGroupColors.some(c => c.key === previous) && !inUse.includes(previous)) {
			return previous;
		}

		const count = (key: string) => inUse.filter(k => k === key).length;
		const fewest = Math.min(...EncounterGroupColors.map(c => count(c.key)));
		const candidates = EncounterGroupColors.filter(c => count(c.key) === fewest);
		const used = EncounterGroupColors.filter(c => inUse.includes(c.key));
		if (used.length === 0) {
			return candidates[0].key;
		}

		// How far round the colour wheel each candidate is from the nearest colour in use; the furthest wins (the earlier, on a tie)
		const hue = (hex: string) => {
			const [ r, g, b ] = [ 1, 3, 5 ].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
			const max = Math.max(r, g, b);
			const d = max - Math.min(r, g, b);
			if (d === 0) {
				return 0;
			}
			const h = (max === r) ? ((g - b) / d) % 6 : (max === g) ? ((b - r) / d) + 2 : ((r - g) / d) + 4;
			return (h * 60 + 360) % 360;
		};
		const gap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
		const score = (c: { value: string }) => Math.min(...used.map(u => gap(hue(c.value), hue(u.value))));
		return candidates.reduce((best, c) => (score(c) > score(best) ? c : best)).key;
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

	/** The most targets a player can choose for an ability */
	static readonly MAX_TARGETS = 20;

	/**
	 * The creatures a player chose as targets: minis on the shared map that players can see, each once; with their names.
	 * The director can instead choose them on any map (by ID), hidden ones included.
	 */
	static getTargets = (world: HostWorld, targetIDs: unknown, directorMapID?: string) => {
		const map = world.session.tacticalMaps.find(m => m.id === (directorMapID ?? world.session.playerViewID));
		if (!map || !Array.isArray(targetIDs)) {
			return [];
		}
		return Collections.distinct(targetIDs.filter(id => typeof id === 'string'), id => id)
			.slice(0, PlayerHostLogic.MAX_TARGETS)
			.map(id => map.items.find(i => (i.id === id) && (i.type === 'mini')) as MapMini | undefined)
			.filter(mini => !!mini && (!!directorMapID || TacticalMapLogic.isMiniVisibleToPlayers(mini, world.session.encounters, world.heroes)))
			.map(mini => ({ miniID: mini!.id, creature: TacticalMapLogic.getMiniCreature(mini!, world.session.encounters, world.heroes) }))
			.filter(target => !!target.creature)
			.map(target => {
				const creature = target.creature!;
				return { miniID: target.miniID, creature: creature, name: CreatureLogic.isHero(creature) ? (creature.name || 'Unnamed Hero') : MonsterLogic.getMonsterName(creature as Monster) };
			});
	};

	/**
	 * The names of the creatures a player chose as targets (see getTargets).
	 */
	static getTargetNames = (world: HostWorld, targetIDs: unknown) => PlayerHostLogic.getTargets(world, targetIDs).map(t => t.name);

	private static receiveAbilityUse = (result: HostResult, world: HostWorld, player: ConnectedPlayer, abilityID: unknown, rollState: unknown, targetIDs: unknown, actorID?: unknown, spend?: unknown) => {
		const state = result.state;
		const hero = PlayerHostLogic.getPlayerHero(state, world, player.clientID);
		if (!hero) {
			return;
		}
		// Who's using it: the hero, or a creature the hero controls (no one else)
		const actor = (actorID === undefined) || (actorID === hero.id) ? hero : PlayerRollLogic.getActors(hero).find(a => a.id === actorID);
		if (!actor) {
			return;
		}
		// Only an ability they have (for a hero, any of the standard ones too, whichever their player shows, or a free strike)
		// A minion in a squad with a captain uses its abilities with its captain bonus applied
		const acting = CreatureLogic.isMonster(actor) ? CaptainLogic.getActingMonster(world.session.encounters, actor) : actor;
		const ability = PlayerRollLogic.getUsableAbilities(acting, world.sourcebooks)
			.map(a => a.ability)
			.find(a => a.id === abilityID);
		if (!ability) {
			return;
		}
		const participants = PlayerHostLogic.getParticipants(state.players, state.claims, world.campaignHeroes);
		const self = participants.find(p => p.id === player.clientID) ?? { id: player.clientID, name: player.name };
		// A hero's ability is paid for from their heroic resource; a creature they control doesn't pay for its abilities
		PlayerHostLogic.applyAbility(result, world, self, ability, actor, actor === hero ? hero : null, rollState, targetIDs, spend);
	};

	/**
	 * Someone uses an ability as a hero or monster: it's rolled, paid for (by the hero given, from their heroic resource), and said to everyone,
	 * with what it does to each target for the director to apply.
	 * A triggered action (but not a free one) takes the creature's reaction for the round, in the encounter they're in.
	 */
	private static applyAbility = (result: HostResult, world: HostWorld, self: ChatParticipant, ability: Ability, actor: Hero | Monster, payer: Hero | null, rollState: unknown, targetIDs: unknown, spend?: unknown, directorMapID?: string, payMalice: boolean = false) => {
		const roll = PlayerRollLogic.rollAbility(ability, actor, PlayerRollLogic.sanitizeRollState(rollState), world.rng);
		const targets = PlayerHostLogic.getTargets(world, targetIDs, directorMapID);
		const chosen = PlayerRollLogic.sanitizeSpend(spend, ability);
		let cost: ChatAbilityCost | null = null;
		let session: Session | null = null;

		// Paid for wherever the hero is live (the encounter's copy if it's in one, otherwise the hero list)
		// The ability is one of the payer's usable abilities, which already has their customization of it
		const payment = payer ? PlayerRollLogic.payForAbility(ability, payer, true, chosen) : null;
		if (payment) {
			cost = payment.cost;
		}
		// Surges are spent whether or not there was enough to pay for it: they go on the roll, if what it did at the tier it reached can use them
		const paidHero = payment && payment.cost.paid ? payment.hero : null;
		const surged = payer ? PlayerRollLogic.spendSurges(paidHero ?? payer, chosen, targets.length > 0 ? targets[0].name : null, PlayerRollLogic.getTierEffect(ability, roll, actor)) : null;
		const changedHero = surged ? surged.hero : paidHero;
		if (changedHero) {
			session = HeroLiveLogic.setLiveEncounterHero(changedHero, world.session, world.selectedElementID);
			if (!session) {
				result.saves.push({ kind: 'hero', hero: changedHero });
			}
		}

		// One of the director's monsters pays from the malice of the encounter it's in (the selected one, if it's in more than one; otherwise the most recently started)
		if (payMalice && CreatureLogic.isMonster(actor)) {
			const current = session ?? world.session;
			const encounters = current.encounters.filter(e => e.groups.flatMap(g => g.slots).flatMap(sl => sl.monsters).some(m => m.id === actor.id));
			const encounter = encounters.find(e => e.id === world.selectedElementID) ?? encounters[encounters.length - 1];
			const spent = encounter ? PlayerRollLogic.payMalice(ability, actor, encounter.malice, chosen) : null;
			if (encounter && spent) {
				cost = spent.cost;
				if (spent.cost.paid) {
					session = { ...current, encounters: current.encounters.map(e => e.id === encounter.id ? { ...e, malice: spent.malice } : e) };
				}
			}
		}

		if (AbilityLogic.usesReaction(ability)) {
			session = PlayerHostLogic.setReactionUsed(session ?? world.session, actor.id, world.selectedElementID) ?? session;
		}
		if (session) {
			PlayerHostLogic.setSession(result, session);
		}

		const entry = PlayerRollLogic.createAbilityEntry(self, ability, actor, roll, targets.map(t => t.name), cost, world.now, surged ? surged.surges : null);
		PlayerHostLogic.deliver(result, world, entry, false);

		// What it does to each target goes on the table, for the director to apply
		if (entry.ability && entry.ability.effect) {
			const effect = entry.ability.effect;
			// Surges are for one target: the first one chosen gets the extra damage and the higher potency
			const surgedEffect = surged ? AbilityLogic.addSurges(effect, surged.surges.damage * surged.surges.each, surged.surges.potency ? 1 : 0) : effect;
			const outcomes = targets.map((t, n) => AbilityOutcomeLogic.getOutcome(n === 0 ? surgedEffect : effect, t.creature, t.miniID, t.name));
			if (AbilityOutcomeLogic.getPendingCount(outcomes) > 0) {
				PlayerHostLogic.putOnTable(result, world, {
					id: Utils.guid(),
					createdAt: world.now,
					from: { ...TableLogic.DIRECTOR_ACTOR },
					heroes: [],
					directorOnly: true,
					outcomes: { entryID: entry.id, abilityName: entry.ability.ability.name, actorName: entry.hero ?? PlayerRollLogic.getActorName(actor), outcomes: outcomes }
				});
			}
		}
	};

	/**
	 * A copy of the session in which this hero or monster has used their reaction, in the encounter they're live in
	 * (the selected one, if they're in more than one; otherwise the most recently started);
	 * null if they aren't in an encounter, or have already used it.
	 */
	static setReactionUsed = (session: Session, combatantID: string, selectedElementID: string | null): Session | null => {
		const encounters = session.encounters.filter(e => !!EncounterLogic.getCombatant(e, combatantID));
		const encounter = encounters.find(e => e.id === selectedElementID) ?? encounters[encounters.length - 1];
		if (!encounter || EncounterLogic.getCombatant(encounter, combatantID)!.state.reactionUsed) {
			return null;
		}

		const copy = Utils.copy(encounter);
		EncounterLogic.setReactionUsed(copy, combatantID, true);
		return {
			...session,
			encounters: session.encounters.map(e => e.id === copy.id ? copy : e)
		};
	};

	/**
	 * A player says their hero's turn is over: only if it's that hero's turn in the encounter. Who goes next is still the director's choice.
	 */
	private static receiveEndTurn = (result: HostResult, world: HostWorld, player: ConnectedPlayer) => {
		const claim = result.state.claims[player.clientID];
		const encounter = claim ? HeroLiveLogic.getLiveEncounter(claim.heroID, world.session, world.selectedElementID) : null;
		const hero = encounter ? encounter.heroes.find(h => h.id === claim!.heroID) : undefined;
		if (!encounter || !hero || (hero.state.encounterState !== 'current')) {
			return;
		}

		const session = Utils.copy(world.session);
		session.encounters
			.filter(e => e.id === encounter.id)
			.flatMap(e => e.heroes)
			.filter(h => h.id === hero.id)
			.forEach(h => h.state.encounterState = 'finished');
		result.saves.push({ kind: 'session', session: session });

		const participants = PlayerHostLogic.getParticipants(result.state.players, result.state.claims, world.campaignHeroes);
		const self = participants.find(p => p.id === player.clientID) ?? { id: player.clientID, name: player.name };
		PlayerHostLogic.deliver(result, world, PlayerChatLogic.createNotice(self, `${hero.name || 'Unnamed Hero'} ended their turn`, world.now), false);
	};

	private static receiveRoll = (result: HostResult, world: HostWorld, player: ConnectedPlayer, spec: unknown, characteristic: unknown, rollState: unknown, modifier: unknown, itemID: string | null | undefined) => {
		const state = result.state;
		const hero = PlayerHostLogic.getPlayerHero(state, world, player.clientID);
		const heroName = hero ? (hero.name || 'Unnamed Hero') : null;
		const participants = PlayerHostLogic.getParticipants(state.players, state.claims, world.campaignHeroes);
		const self = participants.find(p => p.id === player.clientID) ?? { id: player.clientID, name: player.name };
		const checkedState = PlayerRollLogic.sanitizeRollState(rollState);
		const checkedModifier = PlayerRollLogic.sanitizeModifier(modifier);

		if (itemID) {
			// Answering a request: roll what was asked for, once, by a hero it asks
			const item = PlayerHostLogic.getTableItem(result, world, itemID);
			if (!item || !item.request || !PlayerRollLogic.canAnswer(item, hero ? hero.id : null)) {
				return;
			}
			const chosen = PlayerRollLogic.chooseCharacteristic(item.request.spec, characteristic);
			const roll = PlayerRollLogic.roll(item.request.spec, chosen, checkedState, checkedModifier, hero, world.rng);
			PlayerHostLogic.updateOnTable(result, world, PlayerRollLogic.addResult(item, PlayerHostLogic.getActor(state, world, player), roll));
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
	/**
	 * A player has gone: as peerLeft, and anything they were measuring is taken down.
	 */
	static leave = (state: HostState, peerID: string): HostResult => {
		const player = state.players[peerID];
		const result = PlayerHostLogic.result(PlayerHostLogic.peerLeft(state, peerID));
		if (player) {
			const peers = Object.keys(result.state.players);
			if (peers.length > 0) {
				result.outbox.push({ message: { kind: 'map-measure', senderID: player.clientID, measure: null }, to: peers });
			}
			result.measures.push({ senderID: player.clientID, measure: null });
		}
		return result;
	};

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
	 * The director measures from a mini on the shared map (or, with null, stops).
	 */
	static sendMeasure = (state: HostState, world: HostWorld, measure: MapMeasure | null): HostResult => {
		const result = PlayerHostLogic.result(state);
		PlayerHostLogic.measure(result, world, DIRECTOR_CHAT_ID, 'Director', measure);
		return result;
	};

	/**
	 * The director pings a square on the shared map.
	 */
	static sendPing = (state: HostState, world: HostWorld, mapID: string, x: number, y: number, z?: number): HostResult => {
		const result = PlayerHostLogic.result(state);
		PlayerHostLogic.ping(result, world, DIRECTOR_CHAT_ID, 'Director', mapID, x, y, z);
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
	 * The director uses an ability as any hero or monster in the session's encounters (their monsters, or a hero they're playing for a missing player):
	 * it's rolled with that creature's numbers, a hero pays for it from their heroic resource and one of the director's monsters from its encounter's malice, and it's said to everyone.
	 * Its targets are minis on the map the director chose them on.
	 */
	static directorUseAbility = (state: HostState, world: HostWorld, actorID: string, abilityID: string, rollState: RollState, mapID: string, targetIDs: string[], spend?: AbilitySpend): HostResult => {
		const result = PlayerHostLogic.result(state);
		const combatant = world.session.encounters.map(e => EncounterLogic.getCombatant(e, actorID)).find(c => !!c) ?? world.heroes.find(h => h.id === actorID) ?? null;
		// A hero is played from wherever they're live
		const actor = combatant && CreatureLogic.isHero(combatant) ? (HeroLiveLogic.getLiveHero(combatant.id, world.heroes, world.session, world.selectedElementID) ?? combatant) : combatant;
		if (!actor) {
			return result;
		}
		// A minion in a squad with a captain uses its abilities with its captain bonus applied
		const acting = CreatureLogic.isMonster(actor) ? CaptainLogic.getActingMonster(world.session.encounters, actor) : actor;
		const ability = PlayerRollLogic.getUsableAbilities(acting, world.sourcebooks)
			.map(a => a.ability)
			.find(a => a.id === abilityID);
		if (ability) {
			PlayerHostLogic.applyAbility(result, world, DIRECTOR_PARTICIPANT, ability, actor, CreatureLogic.isHero(actor) ? actor : null, rollState, targetIDs, spend, mapID, true);
		}
		return result;
	};

	/**
	 * The director asks some heroes (by ID) for a roll, which has these edges or banes.
	 */
	static requestRoll = (state: HostState, world: HostWorld, spec: RollSpec, rollState: RollState, heroIDs: string[]): HostResult => {
		const result = PlayerHostLogic.result(state);
		const checked = PlayerRollLogic.sanitize(spec);
		const item = checked ? PlayerRollLogic.createRequestItem(TableLogic.DIRECTOR_ACTOR, checked, PlayerRollLogic.sanitizeRollState(rollState), PlayerHostLogic.getTableHeroes(world, heroIDs), world.now) : null;
		if (item) {
			PlayerHostLogic.putOnTable(result, world, item);
		}
		return result;
	};

	/**
	 * The director asks some heroes (by ID) a question, with options to choose from.
	 */
	static requestPoll = (state: HostState, world: HostWorld, question: string, options: string[], anonymous: boolean, heroIDs: string[]): HostResult => {
		const result = PlayerHostLogic.result(state);
		const item = PlayerPollLogic.createPollItem(TableLogic.DIRECTOR_ACTOR, question, options, anonymous, PlayerHostLogic.getTableHeroes(world, heroIDs), world.now);
		if (item) {
			PlayerHostLogic.putOnTable(result, world, item);
		}
		return result;
	};

	/**
	 * The director offers some items to some heroes (by ID), with a note; each hero can take them one at a time.
	 */
	static offerItems = (state: HostState, world: HostWorld, note: string, lots: { item: Item, count: number }[], heroIDs: string[]): HostResult => {
		const result = PlayerHostLogic.result(state);
		const item = PlayerItemLogic.createOfferItem(TableLogic.DIRECTOR_ACTOR, note, lots, PlayerHostLogic.getTableHeroes(world, heroIDs), world.now);
		if (item) {
			PlayerHostLogic.putOnTable(result, world, item);
		}
		return result;
	};

	/**
	 * The director takes something off the table (by ID), as it is: a poll ends, an offer ends, a request stops waiting.
	 * Its record goes in the log.
	 */
	static removeTableItem = (state: HostState, world: HostWorld, itemID: string): HostResult => {
		const result = PlayerHostLogic.result(state);
		const item = PlayerHostLogic.getTableItem(result, world, itemID);
		if (item) {
			PlayerHostLogic.takeOffTable(result, world, item);
		}
		return result;
	};

	/**
	 * The director deals with what an ability did to its targets (by table item): one part of one target's (with miniID and part),
	 * all of one target's (with miniID), or all of them (see AbilityOutcomeLogic.resolve). Once everything is dealt with, it leaves the table.
	 */
	static resolveOutcome = (state: HostState, world: HostWorld, itemID: string, miniID: string | null, part: number | null, accept: boolean): HostResult => {
		const result = PlayerHostLogic.result(state);
		const item = PlayerHostLogic.getTableItem(result, world, itemID);
		if (!item || !item.outcomes) {
			return result;
		}
		const resolved = AbilityOutcomeLogic.resolve(item.outcomes.outcomes, miniID, part, accept, world.session, world.heroes);
		if (!resolved) {
			return result;
		}
		if (resolved.session) {
			PlayerHostLogic.setSession(result, resolved.session);
		}
		resolved.heroes.forEach(hero => result.saves.push({ kind: 'hero', hero: hero }));
		PlayerHostLogic.updateOnTable(result, world, { ...item, outcomes: { ...item.outcomes, outcomes: resolved.outcomes } });
		return result;
	};

	/**
	 * A hero (by ID) spends some of the party's hero tokens: if there are enough, they're taken, the hero gains what they bought
	 * (wherever it's live), and everyone is told. The director can spend them for any hero.
	 */
	static spendHeroTokens = (state: HostState, world: HostWorld, heroID: string, spend: HeroTokenSpend): HostResult => {
		const result = PlayerHostLogic.result(state);
		PlayerHostLogic.spendTokens(result, world, heroID, spend);
		return result;
	};

	private static spendTokens = (result: HostResult, world: HostWorld, heroID: string, spend: HeroTokenSpend) => {
		const hero = HeroLiveLogic.getLiveHero(heroID, world.heroes, PlayerHostLogic.getSession(result, world), world.selectedElementID);
		if (!hero || !HeroTokenLogic.canSpend(PlayerHostLogic.getSession(result, world).heroTokens, spend, hero)) {
			return;
		}
		const changed = HeroTokenLogic.apply(hero, spend);
		if (changed !== hero) {
			PlayerHostLogic.saveHero(result, world, changed);
		}
		const session = PlayerHostLogic.getSession(result, world);
		PlayerHostLogic.setSession(result, { ...session, heroTokens: session.heroTokens - HeroTokenLogic.getCost(spend) });
		PlayerHostLogic.deliver(result, world, PlayerChatLogic.createNotice(DIRECTOR_PARTICIPANT, HeroTokenLogic.describeSpent(hero.name || 'Unnamed Hero', spend, hero), world.now), false);
	};

	/**
	 * The director sets how many hero tokens the party has. Refreshing them (to one per hero, as at the start of a game session) says so in the log.
	 */
	static setHeroTokens = (state: HostState, world: HostWorld, count: number, refreshed = false): HostResult => {
		const result = PlayerHostLogic.result(state);
		const heroTokens = HeroTokenLogic.sanitizeCount(count);
		PlayerHostLogic.setSession(result, { ...world.session, heroTokens: heroTokens });
		if (refreshed) {
			const text = `The party's hero tokens were refreshed: ${heroTokens === 1 ? '1 token' : `${heroTokens} tokens`}`;
			PlayerHostLogic.deliver(result, world, PlayerChatLogic.createNotice(DIRECTOR_PARTICIPANT, text, world.now), false);
		}
		return result;
	};

	/** The die rolled for initiative */
	static readonly INITIATIVE_ROLL: RollSpec = { kind: 'dice', characteristics: [], count: 1, sides: 10 };

	/**
	 * The director asks for initiative to be rolled for an encounter; anyone can roll it (the first roll counts).
	 */
	static requestInitiative = (state: HostState, world: HostWorld, encounterID: string): HostResult => {
		const result = PlayerHostLogic.result(state);
		const encounter = world.session.encounters.find(e => e.id === encounterID);
		if (encounter) {
			PlayerHostLogic.putOnTable(result, world, {
				id: Utils.guid(),
				createdAt: world.now,
				from: { ...TableLogic.DIRECTOR_ACTOR },
				heroes: [],
				initiative: { encounterID: encounter.id, encounterName: encounter.name || 'Unnamed Encounter', roll: null, roller: null, side: null }
			});
		}
		return result;
	};

	/**
	 * The director rolls the initiative they asked for (by table item) themselves.
	 */
	static rollInitiative = (state: HostState, world: HostWorld, itemID: string): HostResult => {
		const result = PlayerHostLogic.result(state);
		PlayerHostLogic.rollForInitiative(result, world, itemID, TableLogic.DIRECTOR_ACTOR);
		return result;
	};

	// Roll a d10 for initiative, if no one has yet: on 6 or more the heroes act first, otherwise the monsters; the encounter is set to match
	private static rollForInitiative = (result: HostResult, world: HostWorld, itemID: unknown, roller: TableActor) => {
		const item = PlayerHostLogic.getTableItem(result, world, itemID);
		if (!item || !item.initiative || item.initiative.roll) {
			return;
		}
		const roll = PlayerRollLogic.roll(PlayerHostLogic.INITIATIVE_ROLL, null, RollState.Standard, 0, null, world.rng);
		const side = roll.total >= 6 ? 'heroes' : 'monsters';

		// As when the director chooses on the encounter's turn screen: everyone is ready for the first round
		const session = Utils.copy(PlayerHostLogic.getSession(result, world));
		const encounter = session.encounters.find(e => e.id === item.initiative!.encounterID);
		if (encounter) {
			encounter.initiative = side;
			encounter.groups.forEach(g => g.encounterState = 'ready');
			encounter.heroes.forEach(h => h.state.encounterState = 'ready');
			PlayerHostLogic.setSession(result, session);
		}

		PlayerHostLogic.updateOnTable(result, world, { ...item, initiative: { ...item.initiative, roll: roll, roller: { ...roller }, side: side } });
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
	 * Send every player what they can see of the table, if it has changed since they were last sent it.
	 */
	static sendTableToAll = (state: HostState, world: HostWorld): HostResult => {
		const result = PlayerHostLogic.result(state);
		Object.values(state.players).forEach(p => PlayerHostLogic.sendTable(result, world, p.peerID, p.clientID, false));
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
