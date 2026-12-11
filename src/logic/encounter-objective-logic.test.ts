import { Encounter, EncounterGroup, EncounterSlot } from '@/models/encounter';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { EncounterDifficultyLogic } from '@/logic/encounter-difficulty-logic';
import { EncounterLogic } from '@/logic/encounter-logic';
import { EncounterObjectiveData } from '@/data/encounter-objective-data';
import { EncounterObjectiveLogic } from '@/logic/encounter-objective-logic';
import { FactionType } from '@/enums/faction-type';
import { FactoryLogic } from '@/logic/factory-logic';
import { Hero } from '@/models/hero';
import { Monster } from '@/models/monster';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { SessionLogic } from '@/logic/session-logic';

// Monster IDs are their EV, so tests can say what they want
const monster = (id: string): Monster => ({
	id: id,
	name: id,
	level: Number(id.split('-')[1] || 1),
	encounterValue: Number(id.split('-')[0]),
	role: { organization: MonsterOrganizationType.Platoon }
} as unknown as Monster);

const slot = (id: string, monsterID: string, count = 1): EncounterSlot => {
	const s = FactoryLogic.createEncounterSlot(monsterID);
	s.id = id;
	s.count = count;
	return s;
};

const group = (slots: EncounterSlot[], faction = FactionType.Enemy, arrivesInRound?: number): EncounterGroup => ({
	...FactoryLogic.createEncounterGroup(),
	faction: faction,
	slots: slots,
	arrivesInRound: arrivesInRound
});

const encounter = (groups: EncounterGroup[], objectiveID?: string): Encounter => ({
	...FactoryLogic.createEncounter(),
	groups: groups,
	objective: objectiveID ? EncounterObjectiveLogic.createSetup(objectiveID) : null
});

const party = { count: 4, level: 1, victories: 0 };

describe('EncounterObjectiveLogic', () => {
	beforeEach(() => {
		vi.spyOn(EncounterLogic, 'getCustomizedMonster').mockImplementation(id => monster(id));
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	test('shiftDifficulty stays on the ladder', () => {
		expect(EncounterObjectiveLogic.shiftDifficulty(EncounterDifficulty.Standard, -1)).toBe(EncounterDifficulty.Easy);
		expect(EncounterObjectiveLogic.shiftDifficulty(EncounterDifficulty.Trivial, -1)).toBe(EncounterDifficulty.Trivial);
		expect(EncounterObjectiveLogic.shiftDifficulty(EncounterDifficulty.Extreme, 1)).toBe(EncounterDifficulty.Extreme);
		expect(EncounterObjectiveLogic.shiftDifficulty(EncounterDifficulty.Empty, 1)).toBe(EncounterDifficulty.Empty);
	});

	test('with no objective, difficulty is unchanged', () => {
		const e = encounter([ group([ slot('a', '12', 2) ]) ]);
		const result = EncounterDifficultyLogic.assess(e, [], party);
		expect(result.steps).toBe(0);
		expect(result.difficulty).toBe(result.baseDifficulty);
	});

	test('Defeat a Specific Foe is easier when the foe is a third or less of the EV', () => {
		// 24 EV in all (standard for 4 level 1 heroes), the boss is 6 of it
		const e = encounter([ group([ slot('boss', '6'), slot('mooks', '6', 3) ]) ], EncounterObjectiveData.defeatFoe.id);
		e.objective!.targetSlotIDs = [ 'boss' ];
		const result = EncounterDifficultyLogic.assess(e, [], party);
		expect(result.baseDifficulty).toBe(EncounterDifficulty.Standard);
		expect(result.difficulty).toBe(EncounterDifficulty.Easy);

		// Now the boss is half the EV
		e.objective!.targetSlotIDs = [ 'boss', 'mooks' ];
		expect(EncounterDifficultyLogic.assess(e, [], party).difficulty).toBe(EncounterDifficulty.Standard);
	});

	test('Get the Thing is easier without a guard and harder when hidden', () => {
		const e = encounter([ group([ slot('guard', '12'), slot('mooks', '6', 2) ]) ], EncounterObjectiveData.getThing.id);
		expect(EncounterObjectiveLogic.getTotalSteps(EncounterObjectiveLogic.getAdjustment(e, [], 4, 1))).toBe(-1);

		e.objective!.targetSlotIDs = [ 'guard' ];
		expect(EncounterObjectiveLogic.getTotalSteps(EncounterObjectiveLogic.getAdjustment(e, [], 4, 1))).toBe(0);

		EncounterObjectiveLogic.setFlag(e.objective!, 'hidden', true);
		expect(EncounterObjectiveLogic.getTotalSteps(EncounterObjectiveLogic.getAdjustment(e, [], 4, 1))).toBe(1);

		// Hidden and held can't both be chosen
		EncounterObjectiveLogic.setFlag(e.objective!, 'held', true);
		expect(e.objective!.flags).toEqual([ 'held' ]);
	});

	test('Destroy the Thing counts its extra defenses', () => {
		const e = encounter([], EncounterObjectiveData.destroyThing.id);
		const steps = () => EncounterObjectiveLogic.getTotalSteps(EncounterObjectiveLogic.getAdjustment(e, [], 4, 1));
		expect(steps()).toBe(-1);
		e.objective!.flags = [ 'sturdy' ];
		expect(steps()).toBe(0);
		e.objective!.flags = [ 'sturdy', 'hidden' ];
		expect(steps()).toBe(1);
	});

	test('Hold Them Off ignores reinforcements and is harder for 5 rounds', () => {
		const e = encounter([ group([ slot('a', '12') ]), group([ slot('b', '12') ], FactionType.Enemy, 2) ], EncounterObjectiveData.holdThemOff.id);
		expect(EncounterDifficultyLogic.getStrength(e, [], 4)).toBe(12);

		e.objective!.duration = 5;
		expect(EncounterObjectiveLogic.getTotalSteps(EncounterObjectiveLogic.getAdjustment(e, [], 4, 1))).toBe(1);
		expect(EncounterObjectiveLogic.getVictories(e, EncounterDifficulty.Standard)).toBe(2);
	});

	test('Save Another adds willing allies of the heroes\' level as heroes, and takes them out of the EV', () => {
		const e = encounter([ group([ slot('enemies', '12', 2) ]), group([ slot('allies', '6-2', 2) ], FactionType.Ally) ], EncounterObjectiveData.saveAnother.id);
		e.objective!.targetSlotIDs = [ 'allies' ];
		expect(EncounterDifficultyLogic.getStrength(e, [], 4)).toBe(24);

		expect(EncounterObjectiveLogic.getAdjustment(e, [], 4, 1).extraHeroes).toBe(0);
		e.objective!.flags = [ 'willing' ];
		expect(EncounterObjectiveLogic.getAdjustment(e, [], 4, 1).extraHeroes).toBe(2);
		expect(EncounterObjectiveLogic.getAdjustment(e, [], 4, 3).extraHeroes).toBe(0);
	});

	test('Complete the Action can be easier and harder at once', () => {
		const e = encounter([], EncounterObjectiveData.completeAction.id);
		e.objective!.duration = 2;
		e.objective!.flags = [ 'tests' ];
		const adjustment = EncounterObjectiveLogic.getAdjustment(e, [], 4, 1);
		expect(adjustment.steps).toHaveLength(2);
		expect(EncounterObjectiveLogic.getTotalSteps(adjustment)).toBe(0);
	});

	test('rescaling keeps the adjusted difficulty', () => {
		// Easy after Defeat a Specific Foe (standard for its EV); rescale it for a bigger party
		const e = encounter([ group([ slot('boss', '6'), slot('mooks', '6', 3) ]) ], EncounterObjectiveData.defeatFoe.id);
		e.objective!.targetSlotIDs = [ 'boss' ];

		const bigger = { count: 6, level: 1, victories: 0 };
		EncounterLogic.rescaleEncounter(e, [], party, bigger, EncounterDifficulty.Easy);

		const result = EncounterDifficultyLogic.assess(e, [], bigger);
		expect(result.difficulty).toBe(EncounterDifficulty.Easy);
		// The designated foe is left alone
		expect(e.groups[0].slots.find(s => s.id === 'boss')!.count).toBe(1);
	});
});

describe('EncounterObjectiveLogic in a running encounter', () => {
	// A running slot, with a copy of the monster for each creature
	const running = (id: string, monsterID: string, count = 1, organization = MonsterOrganizationType.Platoon) => {
		const s = slot(id, monsterID, count);
		for (let n = 0; n < count; ++n) {
			s.monsters.push({ ...monster(monsterID), id: `${id}-${n}`, role: { organization: organization }, state: { defeated: false } } as unknown as Monster);
		}
		return s;
	};

	const heroes = (count: number) => Array.from({ length: count }, (_, n) => ({ id: `hero-${n}`, state: { defeated: false } } as unknown as Hero));

	const runningEncounter = (groups: EncounterGroup[], objectiveID?: string) => {
		const e = encounter(groups, objectiveID);
		e.heroes = heroes(4);
		e.round = 1;
		return e;
	};

	const defeat = (s: EncounterSlot, count: number) => s.monsters.slice(0, count).forEach(m => m.state.defeated = true);

	test('without an objective, the heroes win when every enemy is down', () => {
		const a = running('a', '6', 2);
		const e = runningEncounter([ group([ a ]) ]);
		expect(EncounterLogic.getEncounterVictory(e)).toBeNull();
		defeat(a, 2);
		expect(EncounterLogic.getEncounterVictory(e)).toBe('heroes');
	});

	test('Diminish Numbers at half strength ends when half the foes are down', () => {
		const a = running('a', '3', 6);
		const e = runningEncounter([ group([ a ]) ], EncounterObjectiveData.diminishNumbers.id);
		e.objective!.flags = [ 'half' ];
		defeat(a, 2);
		expect(EncounterObjectiveLogic.getStatus(e).progress).toContain('Foes left: 4 of 6');
		expect(EncounterLogic.getEncounterVictory(e)).toBeNull();
		defeat(a, 3);
		expect(EncounterLogic.getEncounterVictory(e)).toBe('heroes');
	});

	test('Diminish Numbers does not end while reinforcements are still to come', () => {
		const a = running('a', '3', 2);
		const e = runningEncounter([ group([ a ]), group([ running('b', '3', 2) ], FactionType.Enemy, 3) ], EncounterObjectiveData.diminishNumbers.id);
		defeat(a, 2);
		expect(EncounterLogic.getEncounterVictory(e)).toBeNull();
	});

	test('Defeat a Specific Foe is won when the designated foes are down, whoever is left', () => {
		const boss = running('boss', '12', 2);
		const e = runningEncounter([ group([ boss, running('mooks', '3', 4) ]) ], EncounterObjectiveData.defeatFoe.id);
		e.objective!.targetSlotIDs = [ 'boss' ];
		defeat(boss, 1);
		expect(EncounterObjectiveLogic.getStatus(e).progress).toContain('Designated foes: 1 of 2 standing');
		defeat(boss, 2);
		expect(EncounterLogic.getEncounterVictory(e)).toBe('heroes');
	});

	test('Escort fails when the ward goes down, and is won when the Director says so', () => {
		const ward = running('ward', '0');
		const e = runningEncounter([ group([ running('a', '6') ]), group([ ward ], FactionType.Ally) ], EncounterObjectiveData.escort.id);
		e.objective!.targetSlotIDs = [ 'ward' ];
		e.objective!.progress = { achieved: true, achievedInRound: 2, failed: false, tally: 0 };
		expect(EncounterLogic.getEncounterVictory(e)).toBe('heroes');

		// Reaching the destination in round 2 earns the bonus
		const bonuses = EncounterObjectiveLogic.getBonuses(e, EncounterDifficulty.Standard);
		expect(bonuses).toEqual([ expect.objectContaining({ id: 'quick', met: true }) ]);
		expect(EncounterObjectiveLogic.getAwardedVictories(e, EncounterDifficulty.Standard, 'heroes', [])).toBe(1);
		expect(EncounterObjectiveLogic.getAwardedVictories(e, EncounterDifficulty.Standard, 'heroes', [ 'quick' ])).toBe(2);

		defeat(ward, 1);
		expect(EncounterLogic.getEncounterVictory(e)).toBe('monsters');
	});

	test('Hold Them Off is won after the last round, and lost if too many get through', () => {
		const e = runningEncounter([ group([ running('a', '6') ]) ], EncounterObjectiveData.holdThemOff.id);
		e.objective!.duration = 3;
		e.round = 3;
		expect(EncounterLogic.getEncounterVictory(e)).toBeNull();
		e.round = 4;
		expect(EncounterLogic.getEncounterVictory(e)).toBe('heroes');

		e.objective!.progress = { achieved: false, failed: false, tally: 4 };
		expect(EncounterLogic.getEncounterVictory(e)).toBe('monsters');
	});

	test('Complete the Action counts failures', () => {
		const e = runningEncounter([ group([ running('a', '6') ]) ], EncounterObjectiveData.completeAction.id);
		e.objective!.duration = 3;
		e.round = 4;
		e.objective!.progress = { achieved: false, failed: false, tally: 1 };
		expect(EncounterLogic.getEncounterVictory(e)).toBe('heroes');
		expect(EncounterObjectiveLogic.getBonuses(e, EncounterDifficulty.Standard)[0].met).toBe(false);

		e.objective!.progress.tally = 2;
		expect(EncounterLogic.getEncounterVictory(e)).toBe('monsters');
	});

	test('a lost encounter is worth nothing, and an extreme one has no bonus to earn', () => {
		const e = runningEncounter([ group([ running('a', '6') ]) ], EncounterObjectiveData.getThing.id);
		expect(EncounterObjectiveLogic.getAwardedVictories(e, EncounterDifficulty.Hard, 'monsters', [ 'no-damage' ])).toBe(0);
		expect(EncounterObjectiveLogic.getBonuses(e, EncounterDifficulty.Extreme)).toEqual([]);
		expect(EncounterObjectiveLogic.getAwardedVictories(e, EncounterDifficulty.Hard, 'heroes', [])).toBe(1);
	});
});

describe('Hold Them Off reinforcements', () => {
	const running = (id: string, monsterID: string, count = 1) => {
		const s = slot(id, monsterID, count);
		for (let n = 0; n < count; ++n) {
			s.monsters.push({ ...monster(monsterID), id: `${id}-${n}`, state: { defeated: false } } as unknown as Monster);
		}
		return s;
	};

	const holdEncounter = () => {
		const a = running('a', '6', 3);
		const e = encounter([ group([ a ]) ], EncounterObjectiveData.holdThemOff.id);
		e.heroes = Array.from({ length: 4 }, (_, n) => ({ id: `hero-${n}`, class: { level: 1 }, state: { defeated: false } } as unknown as Hero));
		e.objective!.duration = 3;
		e.round = 1;
		vi.spyOn(SessionLogic, 'getPlayingParty').mockReturnValue({ count: 4, level: 1, victories: 0 });
		return { e, a };
	};

	afterEach(() => {
		vi.restoreAllMocks();
	});

	test('the budget is the EV killed plus a hero\'s worth each round, less what has been spent', () => {
		const { e, a } = holdEncounter();
		// Level 1 heroes are worth 6 EV each
		expect(EncounterObjectiveLogic.getReinforcementBudget(e)!.budget).toBe(6);

		a.monsters[0].state.defeated = true;
		expect(EncounterObjectiveLogic.getReinforcementBudget(e)!.budget).toBe(12);

		e.objective!.progress = { ...EncounterObjectiveLogic.createProgress(), reinforcementEV: 10 };
		e.round = 2;
		expect(EncounterObjectiveLogic.getReinforcementBudget(e)!.budget).toBe(8);
	});

	test('no reinforcements are due in the last round, or for other objectives', () => {
		const { e } = holdEncounter();
		e.round = 3;
		expect(EncounterObjectiveLogic.getReinforcementBudget(e)).toBeNull();

		e.round = 1;
		e.objective!.objectiveID = EncounterObjectiveData.escort.id;
		expect(EncounterObjectiveLogic.getReinforcementBudget(e)).toBeNull();
	});

	test('a planned group uses enemies already in the fight and stays within the budget', () => {
		vi.spyOn(EncounterLogic, 'getCustomizedMonster').mockImplementation(id => monster(id));
		const e = encounter([ group([ slot('big', '6'), slot('small', '2', 3) ]) ], EncounterObjectiveData.holdThemOff.id);

		const plan = EncounterObjectiveLogic.planReinforcements(e, [], 11)!;
		expect(plan.ev).toBeLessThanOrEqual(11);
		expect(plan.ev).toBe(10);
		expect(plan.group.slots.map(s => s.monsterID).sort()).toEqual([ '2', '6' ]);

		expect(EncounterObjectiveLogic.planReinforcements(e, [], 1)).toBeNull();
	});
});
