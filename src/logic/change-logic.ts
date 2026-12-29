import { Encounter, EncounterSlot } from '@/models/encounter';
import { Condition } from '@/models/condition';
import { ConditionLogic } from '@/logic/condition-logic';
import { EncounterLogic } from '@/logic/encounter-logic';
import { Format } from '@/utils/format';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { Monster } from '@/models/monster';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { Session } from '@/models/session';

/** How a creature is doing. (Being hurt but not yet winded isn't told apart from being unhurt) */
export type Health = 'healthy' | 'winded' | 'dying' | 'dead';

// From best to worst
const HEALTH: Health[] = [ 'healthy', 'winded', 'dying', 'dead' ];

/** What a creature, or a minion squad, has a number of; for recoveries, that's the ones it has left */
export type ChangeCounter = 'stamina' | 'temporary stamina' | 'recoveries' | 'surges' | 'victories';

/**
 * One thing that happened between an old state and a new one.
 * The ID is whoever it happened to: a hero, a monster or a minion squad's slot; a group, for a turn; or the encounter itself.
 */
export type Change = { id: string } & (
	// The amount is what was gained, so a loss is less than 0
	| { type: 'count', counter: ChangeCounter, amount: number }
	| { type: 'resource', name: string, amount: number }
	| { type: 'health', from: Health, to: Health }
	| { type: 'defeated', value: boolean }
	| { type: 'condition', condition: Condition, gained: boolean }
	| { type: 'turn', from: 'ready' | 'current' | 'finished', to: 'ready' | 'current' | 'finished' }
	// These happen to the encounter
	| { type: 'malice', amount: number }
	| { type: 'round', from: number, to: number }
	| { type: 'victory', winner: 'heroes' | 'monsters' | null }
	// A solo monster that's had a turn has another to come this round
	| { type: 'extra turn' }
	// Something about them is different, but nothing that's told apart here
	| { type: 'other' }
);

/** What brought a change about, which the change itself can't tell: a correction and an attack look the same */
export type ChangeCause = 'undo' | 'player' | 'turn';

// The parts of a state that everyone in an encounter has
interface CommonState {
	staminaDamage: number;
	staminaTemp: number;
	recoveriesUsed: number;
	conditions: Condition[];
	defeated: boolean;
}

const different = (a: unknown, b: unknown) => (a !== b) && (JSON.stringify(a) !== JSON.stringify(b));

/**
 * Compares an old state with a new one, and says what happened in between.
 * It doesn't matter how it came about (a click, an undo or redo, a connected player), so whatever shows changes can do it the same way for all of them.
 */
export class ChangeLogic {
	/** What happened in a session's encounters. (An encounter that wasn't there before is new, not changed) */
	static getSessionChanges = (before: Session, after: Session): Change[] => {
		return after.encounters.flatMap(encounter => {
			const was = before.encounters.find(e => e.id === encounter.id);
			return was ? ChangeLogic.getEncounterChanges(was, encounter) : [];
		});
	};

	/** What happened in an encounter, and to everyone who was already in it */
	static getEncounterChanges = (before: Encounter, after: Encounter): Change[] => {
		if (before === after) {
			return [];
		}

		const changes: Change[] = [];

		if (before.round !== after.round) {
			changes.push({ id: after.id, type: 'round', from: before.round, to: after.round });
		}
		if (before.malice !== after.malice) {
			changes.push({ id: after.id, type: 'malice', amount: after.malice - before.malice });
		}
		const winner = EncounterLogic.getEncounterVictory(after);
		if (EncounterLogic.getEncounterVictory(before) !== winner) {
			changes.push({ id: after.id, type: 'victory', winner: winner });
		}

		after.heroes.forEach(hero => {
			const was = before.heroes.find(h => h.id === hero.id);
			if (was) {
				changes.push(...ChangeLogic.getHeroChanges(was, hero));
			}
		});

		after.groups.forEach(group => {
			const was = before.groups.find(g => g.id === group.id);
			if (was && (was.encounterState !== group.encounterState)) {
				changes.push({ id: group.id, type: 'turn', from: was.encounterState, to: group.encounterState });
			}
		});

		after.groups
			.filter(g => (g.encounterState === 'ready') && after.additionalTurnsTaken.includes(g.id) && !before.additionalTurnsTaken.includes(g.id))
			.flatMap(g => g.slots)
			.flatMap(s => s.monsters)
			.filter(m => (m.role.organization === MonsterOrganizationType.Solo) && !m.state.defeated)
			.forEach(m => changes.push({ id: m.id, type: 'extra turn' }));

		changes.push(...ChangeLogic.getSlotChanges(before.groups.flatMap(g => g.slots), after.groups.flatMap(g => g.slots)));

		return changes;
	};

	/** What happened to a hero, and to the creatures they control */
	static getHeroChanges = (before: Hero, after: Hero): Change[] => {
		if (before === after) {
			return [];
		}

		const id = after.id;
		const changes: Change[] = [];
		const from = before.state;
		const to = after.state;

		if (different(from, to)) {
			changes.push(...ChangeLogic.getCommonChanges(id, from, to, () => [ ChangeLogic.getHealth(HeroLogic.getCombatState(before)), ChangeLogic.getHealth(HeroLogic.getCombatState(after)) ]));
			ChangeLogic.addCount(changes, id, 'surges', to.surges - from.surges);
			ChangeLogic.addCount(changes, id, 'victories', to.victories - from.victories);
			if (from.encounterState !== to.encounterState) {
				changes.push({ id: id, type: 'turn', from: from.encounterState, to: to.encounterState });
			}
			if (different({ ...from, ...ChangeLogic.getTold(to), surges: to.surges, victories: to.victories, encounterState: to.encounterState }, to)) {
				changes.push({ id: id, type: 'other' });
			}
			changes.push(...ChangeLogic.getSlotChanges(from.controlledSlots, to.controlledSlots));
		}

		// Heroic resources are kept with the features they come from, not in the hero's state
		if (different({ ...before, state: null }, { ...after, state: null })) {
			const resources = HeroLogic.getHeroicResources(before);
			HeroLogic.getHeroicResources(after).forEach(resource => {
				const was = resources.find(r => r.id === resource.id);
				if (was && (was.value !== resource.value)) {
					changes.push({ id: id, type: 'resource', name: resource.name, amount: resource.value - was.value });
				}
			});
		}

		return changes;
	};

	/** What happened to a monster. (A minion's Stamina is its squad's: see getSlotChanges) */
	static getMonsterChanges = (before: Monster, after: Monster): Change[] => {
		if (!different(before.state, after.state)) {
			return [];
		}

		const changes = ChangeLogic.getCommonChanges(after.id, before.state, after.state, () => [ ChangeLogic.getHealth(MonsterLogic.getCombatState(before)), ChangeLogic.getHealth(MonsterLogic.getCombatState(after)) ]);
		if (different({ ...before.state, ...ChangeLogic.getTold(after.state) }, after.state)) {
			changes.push({ id: after.id, type: 'other' });
		}
		return changes;
	};

	/** What happened to the squads and monsters in some slots */
	static getSlotChanges = (before: EncounterSlot[], after: EncounterSlot[]): Change[] => {
		return after.flatMap(slot => {
			const was = before.find(s => s.id === slot.id);
			if (!was || (was === slot)) {
				return [];
			}

			const changes: Change[] = [];
			if (different(was.state, slot.state)) {
				changes.push(...ChangeLogic.getCommonChanges(slot.id, was.state, slot.state, null));
				if (different({ ...was.state, ...ChangeLogic.getTold(slot.state) }, slot.state)) {
					changes.push({ id: slot.id, type: 'other' });
				}
			}
			slot.monsters.forEach(monster => {
				const old = was.monsters.find(m => m.id === monster.id);
				if (old) {
					changes.push(...ChangeLogic.getMonsterChanges(old, monster));
				}
			});
			return changes;
		});
	};

	/** Several lots of changes to one creature, oldest first, as if they'd happened all at once: what's been done and undone again isn't there */
	static combine = (changes: Change[]): Change[] => {
		const combined: Change[] = [];
		changes.forEach(change => {
			const index = combined.findIndex(c => {
				if ((c.id !== change.id) || (c.type !== change.type)) {
					return false;
				}
				if ((c.type === 'count') && (change.type === 'count')) {
					return c.counter === change.counter;
				}
				if ((c.type === 'resource') && (change.type === 'resource')) {
					return c.name === change.name;
				}
				if ((c.type === 'condition') && (change.type === 'condition')) {
					return c.condition.id === change.condition.id;
				}
				return true;
			});
			if (index === -1) {
				combined.push(change);
				return;
			}

			const old = combined[index];
			let merged: Change | null = change;
			if (((old.type === 'count') && (change.type === 'count')) || ((old.type === 'resource') && (change.type === 'resource')) || ((old.type === 'malice') && (change.type === 'malice'))) {
				const amount = old.amount + change.amount;
				merged = amount !== 0 ? { ...change, amount: amount } : null;
			} else if ((old.type === 'health') && (change.type === 'health')) {
				merged = old.from !== change.to ? { ...change, from: old.from } : null;
			} else if ((old.type === 'turn') && (change.type === 'turn')) {
				merged = old.from !== change.to ? { ...change, from: old.from } : null;
			} else if ((old.type === 'round') && (change.type === 'round')) {
				merged = old.from !== change.to ? { ...change, from: old.from } : null;
			} else if ((old.type === 'defeated') && (change.type === 'defeated')) {
				merged = old.value === change.value ? change : null;
			} else if ((old.type === 'condition') && (change.type === 'condition')) {
				merged = old.gained === change.gained ? change : null;
			}
			combined.splice(index, 1, ...(merged ? [ merged ] : []));
		});
		return combined;
	};

	/**
	 * A few words for each change to a creature: 'Stamina −20', 'Winded'.
	 * There are none for a turn (the creature is seen to move to another part of the list), nor for a change that isn't told apart.
	 */
	static describe = (changes: Change[]): string[] => {
		const amount = (value: number) => value < 0 ? `−${-value}` : `+${value}`;
		const defeated = changes.some(c => (c.type === 'defeated') && c.value);

		return changes.flatMap(change => {
			switch (change.type) {
				case 'count':
					return [ `${Format.capitalize(change.counter === 'temporary stamina' ? 'temporary Stamina' : change.counter)} ${amount(change.amount)}` ];
				case 'resource':
					return [ `${change.name} ${amount(change.amount)}` ];
				case 'health':
					// Someone who's doing better has gained Stamina, which says enough
					if (HEALTH.indexOf(change.to) < HEALTH.indexOf(change.from)) {
						return [];
					}
					// Someone who's defeated and dead only needs one word for it
					return (change.to === 'dead') && defeated ? [] : [ Format.capitalize(change.to) ];
				case 'defeated':
					return [ change.value ? 'Defeated' : 'No longer defeated' ];
				case 'condition':
					return [ change.gained ? ConditionLogic.getName(change.condition) : `No longer ${ConditionLogic.getName(change.condition)}` ];
				case 'malice':
					return [ `Malice ${amount(change.amount)}` ];
				case 'round':
					return [ `Round ${change.to}` ];
				case 'victory':
					return change.winner ? [ `The ${change.winner} have won` ] : [];
				case 'extra turn':
					return [ 'One more turn' ];
				case 'turn':
				case 'other':
					return [];
			}
		});
	};

	private static getHealth = (state: string): Health => {
		return ((state === 'winded') || (state === 'dying') || (state === 'dead')) ? state : 'healthy';
	};

	private static addCount = (changes: Change[], id: string, counter: ChangeCounter, amount: number) => {
		if (amount !== 0) {
			changes.push({ id: id, type: 'count', counter: counter, amount: amount });
		}
	};

	// `getHealth` gives how the creature was doing and how it's doing now; a minion squad has neither
	private static getCommonChanges = (id: string, from: CommonState, to: CommonState, getHealth: (() => [ Health, Health ]) | null): Change[] => {
		const changes: Change[] = [];

		ChangeLogic.addCount(changes, id, 'stamina', from.staminaDamage - to.staminaDamage);
		ChangeLogic.addCount(changes, id, 'temporary stamina', to.staminaTemp - from.staminaTemp);
		if (getHealth && (from.staminaDamage !== to.staminaDamage)) {
			const [ was, is ] = getHealth();
			if (was !== is) {
				changes.push({ id: id, type: 'health', from: was, to: is });
			}
		}
		if (!!from.defeated !== !!to.defeated) {
			changes.push({ id: id, type: 'defeated', value: !!to.defeated });
		}
		ChangeLogic.addCount(changes, id, 'recoveries', from.recoveriesUsed - to.recoveriesUsed);
		to.conditions
			.filter(c => !from.conditions.some(old => old.id === c.id))
			.forEach(c => changes.push({ id: id, type: 'condition', condition: c, gained: true }));
		from.conditions
			.filter(c => !to.conditions.some(now => now.id === c.id))
			.forEach(c => changes.push({ id: id, type: 'condition', condition: c, gained: false }));
		if (to.conditions.some(c => from.conditions.some(old => (old.id === c.id) && different(old, c)))) {
			// One they already had has been edited
			changes.push({ id: id, type: 'other' });
		}

		return changes;
	};

	// The parts of a state that getCommonChanges tells apart: with these made the same, whatever is still different is something else
	private static getTold = (state: CommonState): CommonState => {
		return {
			staminaDamage: state.staminaDamage,
			staminaTemp: state.staminaTemp,
			recoveriesUsed: state.recoveriesUsed,
			conditions: state.conditions,
			defeated: state.defeated
		};
	};
}
