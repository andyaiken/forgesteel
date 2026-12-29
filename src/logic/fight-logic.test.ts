import { describe, expect, test } from 'vitest';
import { Encounter } from '@/models/encounter';
import { FactoryLogic } from '@/logic/factory-logic';
import { FightLogic } from '@/logic/fight-logic';
import { PlayerViewLogic } from '@/logic/player-view-logic';
import { Session } from '@/models/session';
import { Utils } from '@/utils/utils';

const createEncounter = () => {
	const encounter = FactoryLogic.createEncounter();
	encounter.id = 'encounter';
	encounter.heroes = [ { ...FactoryLogic.createHero(), id: 'keth' } ];
	const group = FactoryLogic.createEncounterGroup();
	group.id = 'group';
	encounter.groups = [ group ];
	return encounter;
};

// What's announced when something is done to that encounter
const getMoment = (act: (encounter: Encounter) => void) => {
	const before = createEncounter();
	const after = Utils.copy(before);
	act(after);
	return FightLogic.getMoment([ FightLogic.getFight(before) ], [ FightLogic.getFight(after) ]);
};

const setInitiative = (e: Encounter) => {
	e.initiative = 'heroes';
};
const loseHeroes = (e: Encounter) => {
	e.heroes[0].state.defeated = true;
};

describe('FightLogic', () => {
	test('says whose turn it is, and whether they have already had one', () => {
		const encounter = createEncounter();
		expect(FightLogic.getFight(encounter).acting).toBeNull();
		encounter.groups[0].encounterState = 'current';
		expect(FightLogic.getFight(encounter).acting).toEqual({ id: 'group', side: 'monsters', name: '', again: false });
		encounter.additionalTurnsTaken = [ 'group' ];
		expect(FightLogic.getFight(encounter).acting).toEqual({ id: 'group', side: 'monsters', name: '', again: true });

		const hero = createEncounter();
		hero.heroes[0].name = 'Keth';
		hero.heroes[0].state.encounterState = 'current';
		expect(FightLogic.getFight(hero).acting).toEqual({ id: 'keth', side: 'hero', name: 'Keth', again: false });
	});

	test('initiative and the end of the fight are announced, and the end comes first', () => {
		expect(getMoment(() => undefined)).toBeNull();
		expect(getMoment(setInitiative)).toEqual({ type: 'initiative', text: 'The heroes act first' });
		expect(getMoment(loseHeroes)).toEqual({ type: 'defeat', text: 'Defeat' });
		expect(getMoment(e => {
			setInitiative(e);
			loseHeroes(e);
		})!.type).toBe('defeat');
	});

	test('a fight that has only just come into view is not announced', () => {
		const encounter = createEncounter();
		setInitiative(encounter);
		expect(FightLogic.getMoment([], [ FightLogic.getFight(encounter) ])).toBeNull();
	});

	test('an undo or a redo is not announced, and what is done by hand afterwards is', () => {
		const before = createEncounter();
		const after = Utils.copy(before);
		loseHeroes(after);
		const was = [ FightLogic.getFight(before) ];

		FightLogic.markStepped(after);
		expect(FightLogic.getMoment(was, [ FightLogic.getFight(after) ])).toBeNull();
		FightLogic.clearStepped(after);
		expect(FightLogic.getMoment(was, [ FightLogic.getFight(after) ])!.type).toBe('defeat');

		// The undo left it as it was before; losing again after that is news
		FightLogic.markStepped(before);
		expect(FightLogic.getMoment(was, [ FightLogic.getFight(after) ])!.type).toBe('defeat');
		FightLogic.clearStepped(before);
	});
});

describe('PlayerViewLogic.getFights', () => {
	test('players follow the fights the party is in, and no others', () => {
		const other = createEncounter();
		other.id = 'other';
		other.heroes[0].id = 'bob';
		const session = { encounters: [ createEncounter(), other ], tacticalMaps: [], playerViewID: null } as unknown as Session;
		const party = { name: '', heroes: [ { ...FactoryLogic.createHero(), id: 'keth' } ] };
		expect(PlayerViewLogic.getFights(session, party).map(f => f.id)).toEqual([ 'encounter' ]);
		expect(PlayerViewLogic.getFights(session, null)).toEqual([]);
	});
});
