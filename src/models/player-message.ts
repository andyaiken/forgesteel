import { ChatEntry, ChatParticipant } from '@/models/player-chat';
import { Session } from '@/models/session';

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
	| HostingStoppedMessage
	| ChatSendMessage
	| ChatMessage
	| ChatHistoryMessage
	| ParticipantsMessage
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
 * Sent by the director to everyone when they stop hosting.
 */
export interface HostingStoppedMessage {
	kind: 'hosting-stopped';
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
