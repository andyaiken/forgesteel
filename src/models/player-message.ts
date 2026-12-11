import { Session } from '@/models/session';

/**
 * Messages exchanged between the director's app and a player view.
 *
 * These describe what is said, not how it travels: any PlayerTransport can carry them.
 */
export type PlayerMessage =
	| SnapshotRequestMessage
	| SessionSnapshotMessage;

/**
 * Sent by a player view when it opens, asking the director for the current state.
 */
export interface SnapshotRequestMessage {
	kind: 'snapshot-request';
}

/**
 * Sent by the director: the whole session, as it now stands.
 */
export interface SessionSnapshotMessage {
	kind: 'session-snapshot';
	session: Session;
}
