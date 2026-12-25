import { Encounter } from '@/models/encounter';
import { Session } from '@/models/session';

// Changes to someone in an encounter that the director didn't make by hand just now: a connected player's, or an undo or redo.
// How many to each (a hero, a monster, or a minion squad's slot), and the colour to show the last in (a player's own; null for the accent).
// It isn't part of the session. It's for whatever shows that combatant to say that it changed, since the director didn't change it and may not be looking
const changes: Record<string, { count: number, color: string | null }> = {};
let key = '{}';
// When each was last begun to be shown
const showingAt: Record<string, number> = {};
const SHOWING_TIME = 1200;
const listeners = new Set<() => void>();

export class RemoteChanges {
	static mark = (ids: string[], color: string | null) => {
		if (ids.length === 0) {
			return;
		}
		ids.forEach(id => {
			changes[id] = { count: (changes[id]?.count || 0) + 1, color: color };
			// (What shows it may be drawn afresh in the same breath, when an undo moves a row at once)
			showingAt[id] = performance.now();
		});
		key = JSON.stringify(changes);
		listeners.forEach(listener => listener());
	};

	/**
	 * Who in a session's encounters is different after a change: the IDs of the heroes, monsters and slots.
	 * (An encounter that wasn't there before has nobody who changed.)
	 */
	static getDifferences = (before: Session, after: Session) => {
		return after.encounters.flatMap(encounter => {
			const old = before.encounters.find(e => e.id === encounter.id);
			return old ? RemoteChanges.getEncounterDifferences(old, encounter) : [];
		});
	};

	/**
	 * Who in an encounter is different after a change: the IDs of the heroes, monsters and slots.
	 */
	static getEncounterDifferences = (old: Encounter, encounter: Encounter) => {
		const ids: string[] = [];
		if (old === encounter) {
			return ids;
		}
		const different = (a: unknown, b: unknown) => (a !== b) && (JSON.stringify(a) !== JSON.stringify(b));
		encounter.heroes.forEach(hero => {
			const was = old.heroes.find(h => h.id === hero.id);
			if (was && different(was.state, hero.state)) {
				ids.push(hero.id);
			}
		});
		const oldSlots = old.groups.flatMap(g => g.slots);
		encounter.groups.flatMap(g => g.slots).forEach(slot => {
			const was = oldSlots.find(s => s.id === slot.id);
			if (!was) {
				return;
			}
			if (different(was.state, slot.state)) {
				ids.push(slot.id);
			}
			slot.monsters.forEach(monster => {
				const before = was.monsters.find(m => m.id === monster.id);
				if (before && different(before.state, monster.state)) {
					ids.push(monster.id);
				}
			});
		});
		return ids;
	};

	/**
	 * Says that a change is being shown now. What shows it may be drawn afresh a moment later (a row that moves to another section of a list is),
	 * and would otherwise not know there was anything to show.
	 */
	static showing = (id: string) => {
		showingAt[id] = performance.now();
	};

	/**
	 * Whether a change began to be shown within the last moment: for something drawn afresh, to carry on showing it.
	 */
	static wasShowing = (id: string) => {
		return (showingAt[id] !== undefined) && (performance.now() - showingAt[id] < SHOWING_TIME);
	};

	/**
	 * How long ago (in ms) a change began to be shown: for something drawn afresh to carry on from there, not start again.
	 */
	static getShowingTime = (id: string) => {
		return showingAt[id] !== undefined ? Math.max(performance.now() - showingAt[id], 0) : 0;
	};

	static subscribe = (listener: () => void) => {
		listeners.add(listener);
		return () => {
			listeners.delete(listener);
		};
	};

	static getKey = () => key;
}
