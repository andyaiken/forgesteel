import { AbilitySpend, ChatEntry, ChatParticipant, RollSpec } from '@/models/player-chat';
import { MapMeasure, SharedMapMeasure } from '@/models/map-measure';
import { CampaignRules } from '@/logic/hero-submit-logic';
import { Characteristic } from '@/enums/characteristic';
import { ClaimableHero } from '@/models/hero-claim';
import { Hero } from '@/models/hero';
import { HeroTokenSpend } from '@/logic/hero-token-logic';
import { MapPing } from '@/models/map-ping';
import { RollState } from '@/enums/roll-state';
import { Session } from '@/models/session';
import { TableItem } from '@/models/table';

/**
 * Messages exchanged between the director's app and player views.
 *
 * These describe what is said, not how it travels: any PlayerTransport can carry them.
 */
export type PlayerMessage =
	| SnapshotRequestMessage
	| SessionSnapshotMessage
	| SessionPatchMessage
	| AssetMessage
	| AssetRequestMessage
	| HelloMessage
	| PingMessage
	| PongMessage
	| RemovedMessage
	| VersionMismatchMessage
	| HostingStoppedMessage
	| DirectorAwayMessage
	| ChatSendMessage
	| RollSendMessage
	| AbilityUseMessage
	| EndTurnMessage
	| InitiativeRollMessage
	| PollVoteMessage
	| ItemTakeMessage
	| MiniMoveMessage
	| MapPingSendMessage
	| MapPingMessage
	| MapMeasureSendMessage
	| MapMeasureMessage
	| SetColorMessage
	| XCardMessage
	| ChatMessage
	| ChatUpdateMessage
	| TableMessage
	| HeroTokenSpendMessage
	| ChatHistoryMessage
	| ParticipantsMessage
	| HeroesMessage
	| ClaimHeroMessage
	| SubmitHeroMessage
	| SubmitHeroResultMessage
	| YourHeroMessage
	| SecondScreenOpenMessage
	| SecondScreenClosedMessage;

/**
 * Sent by a player view when it opens or wakes up, asking the director for the current state.
 */
export interface SnapshotRequestMessage {
	kind: 'snapshot-request';
}

/**
 * Sent by the director: what the players can see of the session, as it now stands.
 *
 * Between devices, large embedded files (such as map images) are replaced by references, and sent as AssetMessages.
 */
export interface SessionSnapshotMessage {
	kind: 'session-snapshot';
	session: Session;
	/** Counts up with each change; between devices, later changes say which revision they apply to */
	revision?: number;
}

/**
 * One change: set the value at a path (a list of object keys and array indexes), or remove it.
 * An empty path means the whole value.
 */
export interface PatchOperation {
	path: (string | number)[];
	value?: unknown;
	remove?: true;
}

/**
 * Sent by the director: the changes since the last snapshot or patch.
 * A player whose revision isn't baseRevision has missed something, and asks for a snapshot instead.
 */
export interface SessionPatchMessage {
	kind: 'session-patch';
	baseRevision: number;
	revision: number;
	operations: PatchOperation[];
}

/**
 * Sent by the director: a large embedded file, such as a map image, sent once and then referred to by ID.
 */
export interface AssetMessage {
	kind: 'asset';
	id: string;
	data: string;
}

/**
 * Sent by a player who has a reference to an asset they don't have.
 */
export interface AssetRequestMessage {
	kind: 'asset-request';
	ids: string[];
}

/**
 * Sent by a player when they join or reconnect.
 * The client ID stays the same on that device, so the director can recognise a player who reconnects.
 */
export interface HelloMessage {
	kind: 'hello';
	/** Which version of these messages the player's app speaks (see PlayerProtocolLogic); older apps don't send one */
	version?: number;
	clientID: string;
	name: string;
	/** The assets this player already has, so the director doesn't send them again */
	assetIDs: string[];
}

/**
 * Sent by a player every few seconds, so both sides know the connection is alive.
 * Players send these rather than the director, because the director's tab is often in the background, where browsers slow timers down.
 */
export interface PingMessage {
	kind: 'ping';
	sentAt: number;
}

/**
 * The director's reply to a ping.
 */
export interface PongMessage {
	kind: 'pong';
	sentAt: number;
}

/**
 * Sent by the director to a player they have removed from the session.
 */
export interface RemovedMessage {
	kind: 'removed';
}

/**
 * The director's answer to a hello from an app that speaks a different version of these messages:
 * the player can't join, and is told whose app needs refreshing.
 */
export interface VersionMismatchMessage {
	kind: 'version-mismatch';
	/** The version the director's app speaks */
	version: number;
}

/**
 * Sent by the director to everyone when they stop hosting: the session has ended.
 */
export interface HostingStoppedMessage {
	kind: 'hosting-stopped';
}

/**
 * Sent by the director to everyone as their app closes (or reloads) while still hosting:
 * the session carries on when they open it again, so players wait for them.
 */
export interface DirectorAwayMessage {
	kind: 'director-away';
}

/**
 * Sent regularly by a second screen (a window in the director's own browser) while it is open,
 * so the director's app knows there is something to share to.
 */
export interface SecondScreenOpenMessage {
	kind: 'second-screen-open';
	windowID: string;
}

/**
 * Sent by a second screen as its window closes.
 */
export interface SecondScreenClosedMessage {
	kind: 'second-screen-closed';
	windowID: string;
}

/**
 * Sent by a player to the director: a chat message to pass on to everyone (to = null), one player (their client ID), or the director.
 * The director's app checks it and passes it on as a ChatMessage; players never send chat to each other directly.
 */
export interface ChatSendMessage {
	kind: 'chat-send';
	to: string | null;
	text: string;
	/** Say it as the hero this player is playing (in character) */
	asHero?: boolean;
	/** When said as their hero: a language the hero knows, or null for one anyone can understand */
	language?: string | null;
}

/**
 * Sent by a player to the director: move one of my minis (see TacticalMapLogic.getMovableMiniIDs) to this square on the shared map.
 * The director's app checks the player may move it, moves it, and everyone sees the change in the next session update.
 */
export interface MiniMoveMessage {
	kind: 'mini-move';
	mapID: string;
	miniID: string;
	x: number;
	y: number;
	// Only when taking stairs or a ladder to another level: the level (missing, for older apps, is the mini's own level)
	z?: number;
	// Only when the mini was dragged: every square it went through, from where it was to (x, y), so it can go round corners
	// and the squares count towards how far the hero has moved (missing, for older apps, is the shortest way there)
	path?: { x: number, y: number }[];
	// When Shift was held: the move doesn't count towards how far the hero has moved (missing, for older apps, is not free)
	free?: boolean;
}

/**
 * Sent by a player to the director: ping this square on the shared map (or, on a regional map, this spot).
 */
export interface MapPingSendMessage {
	kind: 'map-ping-send';
	mapID: string;
	// On a regional map, fractions (0 to 1) of the picture's width and height
	x: number;
	y: number;
	// The level (missing, from older apps, shows on every level)
	z?: number;
}

/**
 * Sent by the director (to players, and to second screens): someone has pinged a square on the shared map.
 */
export interface MapPingMessage {
	kind: 'map-ping';
	ping: MapPing;
}

/**
 * Sent by a player to the director, whenever it changes: what they're measuring on the shared map (null when they stop).
 */
export interface MapMeasureSendMessage {
	kind: 'map-measure-send';
	measure: MapMeasure | null;
}

/**
 * Sent by a player to the director: an X-card, asking to move on from what's happening in the game.
 * It's anonymous: the director's app tells the director that someone sent one, never who.
 */
export interface XCardMessage {
	kind: 'x-card';
}

/**
 * Sent by a player to the director: they'd like this colour (an EncounterGroupColors key) on the shared map.
 * They only get it if no other player has it; everyone finds out through the next ParticipantsMessage.
 */
export interface SetColorMessage {
	kind: 'set-color';
	color: string;
}

/**
 * Sent by the director (to players, and to second screens): what someone is measuring on the shared map
 * (measure is null when they stop).
 */
export interface MapMeasureMessage {
	kind: 'map-measure';
	senderID: string;
	measure: SharedMapMeasure | null;
}

/**
 * Sent by a player to the director: make a roll for them, and tell everyone how it came out.
 * The director's app makes the roll (adding anything from the player's hero), and passes it on as a ChatMessage.
 */
export interface RollSendMessage {
	kind: 'roll-send';
	/** What to roll; ignored when answering a request, which says what to roll */
	spec: RollSpec;
	/** For a power roll: which of the roll's characteristics to add */
	characteristic: Characteristic | null;
	/** For a power roll: edges and banes */
	rollState: RollState;
	/** Anything else the player adds */
	modifier: number;
	/** The director's request on the table (by item ID) this answers, if any */
	itemID: string | null;
}

/**
 * Sent by a player to the director: their hero uses one of its abilities.
 * The director's app checks the hero has it, makes its power roll (if it has one), and tells everyone, as a ChatMessage.
 */
export interface AbilityUseMessage {
	kind: 'ability-use';
	abilityID: string;
	/** For its power roll: edges and banes */
	rollState: RollState;
	/** The minis the player chose as its targets, on the shared map */
	targetIDs: string[];
	/** Who's using it, when it isn't the player's hero: the ID of a creature their hero controls (a companion, retainer or summon) */
	actorID?: string;
	/** What the hero spends on it beyond its own cost: extra costs, and surges (older apps don't send one) */
	spend?: AbilitySpend;
}

/**
 * Sent by a player: their hero has finished their turn in the encounter.
 */
export interface EndTurnMessage {
	kind: 'end-turn';
}

/**
 * Sent by a player: they roll the initiative the director asked for (by its table item).
 */
export interface InitiativeRollMessage {
	kind: 'initiative-roll';
	itemID: string;
}

/**
 * Sent by a player: they take one of the items (by lot ID) the director offered (by its table item), for their hero.
 */
export interface ItemTakeMessage {
	kind: 'item-take';
	itemID: string;
	lotID: string;
}

/**
 * Sent by a player: their hero's answer (an option, by index) to a poll the director asked (by its table item).
 */
export interface PollVoteMessage {
	kind: 'poll-vote';
	itemID: string;
	option: number;
}

/**
 * Sent by the director: what this player can see of the table, whenever it changes.
 */
export interface TableMessage {
	kind: 'table';
	items: TableItem[];
	/** The party's hero tokens */
	heroTokens: number;
}

/**
 * A player spends some of the party's hero tokens for the hero they're playing.
 */
export interface HeroTokenSpendMessage {
	kind: 'hero-token-spend';
	spend: HeroTokenSpend;
}

/**
 * Sent by the director: a chat message this player already has has changed (such as a request for a roll that another player has answered).
 */
export interface ChatUpdateMessage {
	kind: 'chat-update';
	entry: ChatEntry;
}

/**
 * Sent by the director: a chat message for this player (to everyone, to them, or one they sent).
 */
export interface ChatMessage {
	kind: 'chat';
	entry: ChatEntry;
}

/**
 * Sent by the director to a player when they join or reconnect: the chat so far that they can see.
 */
export interface ChatHistoryMessage {
	kind: 'chat-history';
	entries: ChatEntry[];
}

/**
 * Sent by the director to everyone whenever someone joins or leaves: who players can send chat to.
 */
export interface ParticipantsMessage {
	kind: 'participants';
	participants: ChatParticipant[];
}

/**
 * Sent by the director to each player: the campaign's heroes they can choose from, and which (if any) is theirs.
 * Sent when they join, and whenever a claim, the party or the campaign changes.
 */
export interface HeroesMessage {
	kind: 'heroes';
	heroes: ClaimableHero[];
	/** What a hero needs to join the hosted campaign, so a player can pick one of their own; null when there's no campaign */
	rules: CampaignRules | null;
}

/**
 * Sent by a player to the director: claim one of the campaign's heroes, or (heroID = null) give theirs up.
 * The director's app checks it, and answers everyone with a HeroesMessage.
 */
export interface ClaimHeroMessage {
	kind: 'claim-hero';
	heroID: string | null;
}

/**
 * Sent by the director to a player who has claimed a hero: that hero as it stands now (the encounter's copy, if they're in one),
 * or null if they have no hero. Sent when they join or claim, and whenever the hero changes; the player's device keeps its own copy in step with it.
 * Between devices, large embedded files (such as portraits) are replaced by references, and sent as AssetMessages.
 */
export interface YourHeroMessage {
	kind: 'your-hero';
	hero: Hero | null;
}

/**
 * Sent by a player to the director: put one of their own heroes into the hosted campaign, and play it.
 * The director's app checks it (finished, at the campaign's level, using only allowed sourcebooks; not someone else's hero)
 * and answers with a SubmitHeroResultMessage.
 */
export interface SubmitHeroMessage {
	kind: 'submit-hero';
	hero: Hero;
	/** True when this is the player's own copy of the hero they're playing, sent because they changed it */
	update: boolean;
}

/**
 * Sent by the director to the player who submitted a hero: whether it was accepted (no problems), and if not, why.
 */
export interface SubmitHeroResultMessage {
	kind: 'submit-hero-result';
	heroName: string;
	update: boolean;
	problems: string[];
}
