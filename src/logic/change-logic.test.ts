import { Change, ChangeLogic } from '@/logic/change-logic';
import { ConditionEndType, ConditionType } from '@/enums/condition-type';
import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { HeroLogic } from '@/logic/hero-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { Session } from '@/models/session';
import { Utils } from '@/utils/utils';
import { fury } from '@/data/classes/fury/fury';

const createMonster = (id: string, organization = MonsterOrganizationType.Horde) => FactoryLogic.createMonster({
	id: id,
	name: 'Goblin',
	level: 1,
	role: FactoryLogic.createMonsterRole(organization, MonsterRoleType.Brute),
	keywords: [],
	encounterValue: 3,
	size: FactoryLogic.createSize(1, 'M'),
	speed: FactoryLogic.createSpeed(5),
	stamina: 10,
	stability: 0,
	freeStrikeDamage: 2,
	characteristics: FactoryLogic.createCharacteristics(2, 1, 0, 0, 0),
	features: []
});

// Two heroes (one a fury), and two goblins in a slot
const createEncounter = () => {
	const encounter = FactoryLogic.createEncounter();
	encounter.id = 'encounter';
	const keth = { ...FactoryLogic.createHero(), id: 'keth', class: Utils.copy(fury) };
	keth.class.level = 1;
	encounter.heroes = [ keth, { ...FactoryLogic.createHero(), id: 'bob' } ];
	const slot = FactoryLogic.createEncounterSlot('goblin');
	slot.id = 'slot';
	slot.monsters = [ createMonster('goblin-1'), createMonster('goblin-2') ];
	const group = FactoryLogic.createEncounterGroup();
	group.id = 'group';
	group.slots = [ slot ];
	encounter.groups = [ group ];
	return encounter;
};

// What happens to that encounter when something is done to it
const getChanges = (act: (encounter: ReturnType<typeof createEncounter>) => void, prepare: (encounter: ReturnType<typeof createEncounter>) => void = () => undefined) => {
	const before = createEncounter();
	prepare(before);
	const after = Utils.copy(before);
	act(after);
	return ChangeLogic.getEncounterChanges(before, after);
};

const prone = { id: 'prone', type: ConditionType.Prone, text: '', ends: ConditionEndType.UntilRemoved };

describe('ChangeLogic.getEncounterChanges', () => {
	test('nothing happened in a copy', () => {
		expect(getChanges(() => undefined)).toEqual([]);
	});

	test('damage to a monster is Stamina lost, and says when it becomes winded or dies', () => {
		const damage = (value: number) => getChanges(e => e.groups[0].slots[0].monsters[1].state.staminaDamage = value);
		expect(damage(4)).toEqual([ { id: 'goblin-2', type: 'count', counter: 'stamina', amount: -4 } ]);
		expect(damage(6)).toEqual([
			{ id: 'goblin-2', type: 'count', counter: 'stamina', amount: -6 },
			{ id: 'goblin-2', type: 'health', from: 'healthy', to: 'winded' }
		]);
		expect(damage(10)).toContainEqual({ id: 'goblin-2', type: 'health', from: 'healthy', to: 'dead' });
	});

	test('a squad\'s Stamina is its slot\'s', () => {
		expect(getChanges(e => e.groups[0].slots[0].state.staminaDamage = 2)).toEqual([ { id: 'slot', type: 'count', counter: 'stamina', amount: -2 } ]);
	});

	test('a hero can be dying before they\'re dead', () => {
		const max = HeroLogic.getStamina(createEncounter().heroes[0]);
		expect(max).toBeGreaterThan(0);
		expect(getChanges(e => e.heroes[0].state.staminaDamage = max)).toContainEqual({ id: 'keth', type: 'health', from: 'healthy', to: 'dying' });
	});

	test('recoveries are counted as the ones left', () => {
		expect(getChanges(e => e.heroes[0].state.recoveriesUsed = 1)).toEqual([ { id: 'keth', type: 'count', counter: 'recoveries', amount: -1 } ]);
	});

	test('a heroic resource is noticed, though it isn\'t in the hero\'s state', () => {
		const changes = getChanges(e => HeroLogic.getFeatures(e.heroes[0]).map(f => f.feature).forEach(f => {
			if ((f.type === 'Heroic Resource') && (f.data.type === 'heroic')) {
				f.data.value += 2;
			}
		}));
		expect(changes).toEqual([ { id: 'keth', type: 'resource', name: 'Ferocity', amount: 2 } ]);
	});

	test('conditions come and go', () => {
		expect(getChanges(e => e.heroes[1].state.conditions = [ prone ])).toEqual([ { id: 'bob', type: 'condition', condition: prone, gained: true } ]);
		expect(getChanges(e => e.heroes[1].state.conditions = [], e => e.heroes[1].state.conditions = [ prone ])).toEqual([ { id: 'bob', type: 'condition', condition: prone, gained: false } ]);
		// One that's edited is a change, but it neither came nor went
		expect(getChanges(e => e.heroes[1].state.conditions[0].ends = ConditionEndType.EndOfTurn, e => e.heroes[1].state.conditions = [ prone ])).toEqual([ { id: 'bob', type: 'other' } ]);
	});

	test('turns, the round, malice and the end of the fight', () => {
		expect(getChanges(e => {
			e.round = 2;
			e.malice = 5;
			e.heroes[0].state.encounterState = 'finished';
			e.groups[0].encounterState = 'current';
		}, e => {
			e.round = 1;
			e.malice = 7;
			e.heroes[0].state.encounterState = 'current';
		})).toEqual([
			{ id: 'encounter', type: 'round', from: 1, to: 2 },
			{ id: 'encounter', type: 'malice', amount: -2 },
			{ id: 'keth', type: 'turn', from: 'current', to: 'finished' },
			{ id: 'group', type: 'turn', from: 'ready', to: 'current' }
		]);
		expect(getChanges(e => e.groups[0].slots[0].monsters.forEach(m => m.state.defeated = true))).toEqual([
			{ id: 'encounter', type: 'victory', winner: 'heroes' },
			{ id: 'goblin-1', type: 'defeated', value: true },
			{ id: 'goblin-2', type: 'defeated', value: true }
		]);
	});

	test('a solo monster that ends its first turn has another to come', () => {
		const solo = (e: ReturnType<typeof createEncounter>) => {
			e.groups[0].slots[0].monsters = [ createMonster('dragon', MonsterOrganizationType.Solo) ];
			e.groups[0].encounterState = 'current';
		};
		expect(getChanges(e => {
			e.groups[0].encounterState = 'ready';
			e.additionalTurnsTaken = [ 'group' ];
		}, solo)).toContainEqual({ id: 'dragon', type: 'extra turn' });
		expect(getChanges(e => {
			e.groups[0].encounterState = 'finished';
		}, solo)).toEqual([ { id: 'group', type: 'turn', from: 'current', to: 'finished' } ]);
		expect(ChangeLogic.describe([ { id: 'dragon', type: 'extra turn' } ])).toEqual([ 'One more turn' ]);
	});

	test('anything else about someone is still a change, once', () => {
		expect(getChanges(e => {
			e.heroes[0].state.squaresMoved = 3;
			e.heroes[0].state.notes = 'Lost a boot';
		})).toEqual([ { id: 'keth', type: 'other' } ]);
	});

	test('a creature a hero controls has changes of its own', () => {
		const changes = getChanges(e => e.heroes[1].state.controlledSlots[0].monsters[0].state.staminaDamage = 3, e => {
			const slot = FactoryLogic.createEncounterSlot('wolf');
			slot.monsters = [ createMonster('wolf') ];
			e.heroes[1].state.controlledSlots = [ slot ];
		});
		expect(changes).toEqual([ { id: 'bob', type: 'other' }, { id: 'wolf', type: 'count', counter: 'stamina', amount: -3 } ]);
	});
});

describe('ChangeLogic.getSessionChanges', () => {
	test('an encounter that wasn\'t there before hasn\'t changed', () => {
		const session = { encounters: [ createEncounter() ] } as unknown as Session;
		const after = Utils.copy(session);
		after.encounters[0].heroes[1].state.surges = 3;
		expect(ChangeLogic.getSessionChanges(session, after)).toEqual([ { id: 'bob', type: 'count', counter: 'surges', amount: 3 } ]);
		expect(ChangeLogic.getSessionChanges({ encounters: [] } as unknown as Session, after)).toEqual([]);
	});
});

describe('ChangeLogic.combine', () => {
	const stamina = (amount: number): Change => ({ id: 'bob', type: 'count', counter: 'stamina', amount: amount });

	test('amounts add up, and what cancels out is gone', () => {
		expect(ChangeLogic.combine([ stamina(-1), stamina(-1), { id: 'bob', type: 'count', counter: 'surges', amount: 1 } ])).toEqual([ stamina(-2), { id: 'bob', type: 'count', counter: 'surges', amount: 1 } ]);
		expect(ChangeLogic.combine([ stamina(-5), stamina(5) ])).toEqual([]);
		expect(ChangeLogic.combine([ { id: 'bob', type: 'condition', condition: prone, gained: true }, { id: 'bob', type: 'condition', condition: prone, gained: false } ])).toEqual([]);
	});

	test('health goes from where it was first to where it is last', () => {
		expect(ChangeLogic.combine([ { id: 'bob', type: 'health', from: 'healthy', to: 'winded' }, { id: 'bob', type: 'health', from: 'winded', to: 'dying' } ])).toEqual([ { id: 'bob', type: 'health', from: 'healthy', to: 'dying' } ]);
	});
});

describe('ChangeLogic.describe', () => {
	test('says what happened in a few words', () => {
		expect(ChangeLogic.describe([
			{ id: 'bob', type: 'count', counter: 'stamina', amount: -20 },
			{ id: 'bob', type: 'health', from: 'healthy', to: 'winded' },
			{ id: 'bob', type: 'count', counter: 'temporary stamina', amount: 5 },
			{ id: 'bob', type: 'resource', name: 'Focus', amount: 2 },
			{ id: 'bob', type: 'condition', condition: prone, gained: true },
			{ id: 'bob', type: 'other' }
		])).toEqual([ 'Stamina −20', 'Winded', 'Temporary Stamina +5', 'Focus +2', 'Prone' ]);
	});

	test('doing better goes without saying', () => {
		expect(ChangeLogic.describe([ { id: 'bob', type: 'count', counter: 'stamina', amount: 14 }, { id: 'bob', type: 'health', from: 'winded', to: 'healthy' } ])).toEqual([ 'Stamina +14' ]);
		expect(ChangeLogic.describe([ { id: 'bob', type: 'health', from: 'dying', to: 'winded' } ])).toEqual([]);
	});

	test('someone who\'s defeated isn\'t called dead too', () => {
		expect(ChangeLogic.describe([ { id: 'bob', type: 'health', from: 'winded', to: 'dead' }, { id: 'bob', type: 'defeated', value: true } ])).toEqual([ 'Defeated' ]);
	});
});
