import { MusterGroup, MusterLogic } from '@/logic/muster-logic';
import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { Size } from '@/models/size';

const createGroup = (id: string, sizes: Size[], reinforcements = false): MusterGroup => ({
	id: id,
	label: id,
	color: null,
	reinforcements: reinforcements,
	minis: sizes.map((size, n) => ({ id: `${id}-${n}`, name: id, initials: 'X', picture: null, role: MonsterRoleType.Brute, size: size }))
});

const medium = FactoryLogic.createSize(1, 'M');
const huge = FactoryLogic.createSize(3);

const overlaps = (a: { x: number, z: number, width: number, depth: number }, b: { x: number, z: number, width: number, depth: number }) => {
	return (a.x < b.x + b.width) && (b.x < a.x + a.width) && (a.z < b.z + b.depth) && (b.z < a.z + a.depth);
};

const getSpaces = (layout: ReturnType<typeof MusterLogic.getLayout>) => layout.places.map(p => {
	const squares = MusterLogic.getSquares(p.mini.size);
	return { x: p.x - (squares / 2), z: p.z - (squares / 2), width: squares, depth: squares };
});

describe('getGroups', () => {
	const createSourcebook = () => {
		const create = (id: string, organization: MonsterOrganizationType) => FactoryLogic.createMonster({
			id: id,
			name: id,
			level: 1,
			role: FactoryLogic.createMonsterRole(organization, MonsterRoleType.Brute),
			keywords: [],
			encounterValue: 3,
			size: medium,
			speed: FactoryLogic.createSpeed(5),
			stamina: 5,
			stability: 0,
			freeStrikeDamage: 1,
			characteristics: FactoryLogic.createCharacteristics(0, 0, 0, 0, 0),
			features: []
		});
		const sourcebook = FactoryLogic.createSourcebook();
		const monsterGroup = FactoryLogic.createMonsterGroup();
		monsterGroup.monsters = [ create('minion', MonsterOrganizationType.Minion), create('leader', MonsterOrganizationType.Leader) ];
		sourcebook.monsterGroups = [ monsterGroup ];
		return sourcebook;
	};

	const createEncounterGroup = (monsterID: string, count: number) => {
		const group = FactoryLogic.createEncounterGroup();
		const slot = FactoryLogic.createEncounterSlot(monsterID);
		slot.count = count;
		group.slots = [ slot ];
		return group;
	};

	test('has a mini for each minion in a squad', () => {
		const encounter = FactoryLogic.createEncounter();
		encounter.groups = [ createEncounterGroup('minion', 2), createEncounterGroup('leader', 1) ];
		encounter.groups[0].slots[0].customization.minionCountAdjustment = -1;

		expect(MusterLogic.getGroups(encounter, [ createSourcebook() ], 5).map(g => g.minis.length)).toEqual([ 7, 1 ]);
	});

	test('leaves out groups the party is too small for, and empty ones, without renumbering the rest', () => {
		const encounter = FactoryLogic.createEncounter();
		encounter.groups = [ createEncounterGroup('leader', 1), FactoryLogic.createEncounterGroup(), createEncounterGroup('leader', 1) ];
		encounter.groups[0].minHeroCount = 6;
		encounter.groups[2].arrivesInRound = 3;

		const groups = MusterLogic.getGroups(encounter, [ createSourcebook() ], 5);
		expect(groups.map(g => g.label)).toEqual([ 'Group 3 · Round 3' ]);
		expect(groups[0].reinforcements).toBe(true);
	});
});

describe('getLayout', () => {
	const groups = [
		createGroup('a', [ medium, medium, medium, medium, medium, medium, medium, medium ]),
		createGroup('b', [ medium, huge, medium ]),
		createGroup('c', [ medium ]),
		createGroup('d', [ huge, huge ])
	];

	test('gives every mini room of its own, on its own mat, on the table', () => {
		[ 0.7, 1.5, 3 ].forEach(aspect => {
			const layout = MusterLogic.getLayout(groups, aspect);
			const spaces = getSpaces(layout);
			expect(spaces).toHaveLength(14);
			spaces.forEach((space, n) => {
				spaces.slice(n + 1).forEach(other => expect(overlaps(space, other)).toBe(false));
				const mat = layout.mats.find(m => m.group.minis.some(x => x.id === layout.places[n].mini.id))!;
				expect(space.x).toBeGreaterThanOrEqual(mat.x);
				expect(space.x + space.width).toBeLessThanOrEqual(mat.x + mat.width);
				expect(space.z).toBeGreaterThanOrEqual(mat.z);
				expect(space.z + space.depth).toBeLessThan(mat.z + mat.depth);
			});
			layout.mats.forEach((mat, n) => {
				layout.mats.slice(n + 1).forEach(other => expect(overlaps(mat, other)).toBe(false));
				expect(mat.x + mat.width).toBeLessThanOrEqual(layout.table!.width);
				expect(mat.z + mat.depth).toBeLessThanOrEqual(layout.table!.depth);
			});
		});
	});

	test('stands the biggest of a group at the back', () => {
		const layout = MusterLogic.getLayout([ createGroup('b', [ medium, medium, medium, huge ]) ], 1.5);
		const big = layout.places.find(p => p.mini.size.value === 3)!;
		layout.places.filter(p => p !== big).forEach(p => expect(p.z).toBeGreaterThan(big.z));
	});

	test('stands a squad of minions as tightly as it can', () => {
		const getFormation = (count: number, others: Size[] = []) => {
			const group = createGroup('squad', [ ...Array.from({ length: count }, () => medium), ...others ]);
			group.minis.slice(0, count).forEach(mini => mini.squad = 'squad');
			const layout = MusterLogic.getLayout([ group ], 1.5);
			const spaces = getSpaces(layout).filter((_, n) => layout.places[n].mini.squad);
			expect(spaces).toHaveLength(count);
			spaces.forEach((space, n) => spaces.slice(n + 1).forEach(other => expect(overlaps(space, other)).toBe(false)));
			const across = Math.max(...spaces.map(s => s.x)) - Math.min(...spaces.map(s => s.x)) + 1;
			const deep = Math.max(...spaces.map(s => s.z)) - Math.min(...spaces.map(s => s.z)) + 1;
			return [ across, deep ];
		};

		expect(getFormation(4)).toEqual([ 2, 2 ]);
		expect(getFormation(4, [ medium, huge ])).toEqual([ 2, 2 ]);
		expect(getFormation(3)).toEqual([ 3, 1 ]);
		expect(getFormation(5)).toEqual([ 3, 2 ]);
		expect(getFormation(8)).toEqual([ 4, 2 ]);
		expect(getFormation(9)).toEqual([ 3, 3 ]);
	});

	test('keeps reinforcements off the table', () => {
		const layout = MusterLogic.getLayout([ createGroup('late', [ medium, huge ], true), ...groups ], 1.5);
		const late = layout.mats.find(m => m.group.id === 'late')!;
		expect(late.x).toBeGreaterThan(layout.table!.width);
	});

	test('has no table when there is nobody to stand on it', () => {
		expect(MusterLogic.getLayout([], 1.5)).toEqual({ table: null, mats: [], places: [] });
		expect(MusterLogic.getLayout([ createGroup('late', [ medium ], true) ], 1.5).table).toBeNull();
	});
});
