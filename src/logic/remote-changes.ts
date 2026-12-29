import { Change, ChangeCause, ChangeLogic } from '@/logic/change-logic';
import { Collections } from '@/utils/collections';

interface Mark {
	// How many times they've been changed
	count: number;
	cause: ChangeCause;
	// The colour to show the last in (a player's own; null for the usual one)
	color: string | null;
}

// Changes to someone in an encounter that the director didn't make by hand just now: a connected player's, or an undo or redo.
// (And one that comes of ending a turn, which the director may not expect: a solo monster having another to come)
// It isn't part of the session. It's for whatever shows that combatant (a hero, a monster, or a minion squad's slot) to say that it changed,
// since the director didn't change it and may not be looking
const marks: Record<string, Mark> = {};
let key = '{}';
// What happened to each, the last few times: `count` is what their mark's count became
const MAX_LOG = 30;
const logs: Record<string, { count: number, changes: Change[] }[]> = {};
// When each was last begun to be shown, and the count it's shown from: everything since then is shown together
const showing: Record<string, { at: number, from: number }> = {};
const SHOWING_TIME = 2600;
const listeners = new Set<() => void>();

/**
 * Tells whatever shows a combatant that they've been changed by something other than the director's own hand.
 * What changed is worked out by ChangeLogic; this passes it on, and remembers it for long enough to be seen.
 */
export class RemoteChanges {
	static mark = (changes: Change[], cause: ChangeCause, color: string | null = null) => {
		if (changes.length === 0) {
			return;
		}
		Collections.distinct(changes.map(c => c.id), id => id).forEach(id => {
			const count = (marks[id]?.count || 0) + 1;
			marks[id] = { count: count, cause: cause, color: color };
			logs[id] = [ ...(logs[id] || []), { count: count, changes: changes.filter(c => c.id === id) } ].slice(-MAX_LOG);
			// (What shows it may be drawn afresh in the same breath, when an undo moves a row at once)
			showing[id] = { at: performance.now(), from: RemoteChanges.getShowing(id)?.from ?? (count - 1) };
		});
		key = JSON.stringify(marks);
		listeners.forEach(listener => listener());
	};

	/**
	 * What has happened to someone since their mark had this count, all together.
	 */
	static getChanges = (id: string, from: number, to: number) => {
		return ChangeLogic.combine((logs[id] || []).filter(entry => (entry.count > from) && (entry.count <= to)).flatMap(entry => entry.changes));
	};

	/**
	 * Says that the changes since a count are being shown now. What shows them may be drawn afresh a moment later (a row that moves to another section of a list is),
	 * and would otherwise not know there was anything to show.
	 */
	static showing = (id: string, from: number) => {
		showing[id] = { at: performance.now(), from: from };
	};

	static getTime = () => performance.now();

	/**
	 * Whether something that began to be shown at this time still is.
	 */
	static isShowing = (at: number) => performance.now() - at < SHOWING_TIME;

	/**
	 * How long ago (in ms) a change began to be shown, and the count it's shown from: for something drawn afresh to carry on from there, not start again.
	 */
	static getShowing = (id: string) => {
		return showing[id] && RemoteChanges.isShowing(showing[id].at) ? { time: Math.max(performance.now() - showing[id].at, 0), from: showing[id].from } : null;
	};

	static subscribe = (listener: () => void) => {
		listeners.add(listener);
		return () => {
			listeners.delete(listener);
		};
	};

	static getKey = () => key;
}

/** The marks there are, from RemoteChanges.getKey, by who they're for */
export type RemoteMarks = Record<string, Mark | undefined>;
