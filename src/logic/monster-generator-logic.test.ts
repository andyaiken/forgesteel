import { MonsterGeneratorLogic, MonsterSource } from '@/logic/monster-generator-logic';
import { describe, expect, test } from 'vitest';
import { Characteristic } from '@/enums/characteristic';
import { FactoryLogic } from '@/logic/factory-logic';
import { FeatureType } from '@/enums/feature-type';
import { MonsterGroup } from '@/models/monster-group';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { Random } from '@/utils/random';
import { core } from '@/data/sourcebooks/official/core';
import { orc } from '@/data/monsters/orc';

const candidates: MonsterSource[] = core.monsterGroups.flatMap(g => g.monsters.map(m => ({ monster: m, group: g })));

const createGroup = (name: string) => {
	const group: MonsterGroup = FactoryLogic.createMonsterGroup();
	group.name = name;
	return group;
};

describe('MonsterGeneratorLogic.generate', () => {
	test('generates from monsters of the same level, organization and role', () => {
		const result = MonsterGeneratorLogic.generate(createGroup('Plorn'), { level: 3, organization: MonsterOrganizationType.Platoon, role: MonsterRoleType.Harrier }, candidates, Random.getSeededRNG('plorn'))!;

		expect(result.match).toBe('level 3 platoon harriers');
		expect(result.rescaled).toBe(false);
		expect(result.sources.map(s => s.monster.name)).toContain('Orc Bloodrunner');

		const monster = result.monster;
		expect(monster.name).toBe('Plorn Harrier');
		expect(monster.level).toBe(3);
		expect(monster.role.organization).toBe(MonsterOrganizationType.Platoon);
		expect(monster.role.type).toBe(MonsterRoleType.Harrier);

		const stats = MonsterLogic.getSuggestedStats(monster);
		expect(monster.encounterValue).toBe(stats.ev);
		expect(monster.stamina).toBe(stats.stamina);
		expect(monster.freeStrikeDamage).toBe(stats.freeStrikeDamage);
		expect(Math.max(...monster.characteristics.map(ch => ch.value))).toBe(stats.highestCharacteristic);

		expect(monster.features.some(f => (f.type === FeatureType.Ability) && (f.data.ability.cost === 'signature'))).toBe(true);
	});

	test('gives features new IDs', () => {
		const result = MonsterGeneratorLogic.generate(createGroup('Plorn'), { level: 3, organization: MonsterOrganizationType.Platoon, role: MonsterRoleType.Harrier }, candidates, Random.getSeededRNG('ids'))!;
		const sourceIDs = result.sources.flatMap(s => s.monster.features.map(f => f.id));
		result.monster.features.forEach(f => expect(sourceIDs).not.toContain(f.id));
	});

	test('loosens the match when there are too few monsters', () => {
		// There are no level 10 platoon mounts
		const request = { level: 10, organization: MonsterOrganizationType.Platoon, role: MonsterRoleType.Mount };
		const result = MonsterGeneratorLogic.generate(createGroup('Plorn'), request, candidates, Random.getSeededRNG('loose'))!;
		expect(result).not.toBeNull();
		expect(result.match).not.toBe('level 10 platoon mounts');
		expect(result.monster.level).toBe(10);
		expect(result.monster.role.type).toBe(MonsterRoleType.Mount);
	});

	test('keeps minions to minions', () => {
		const sources = MonsterGeneratorLogic.findSources({ level: 9, organization: MonsterOrganizationType.Minion, role: MonsterRoleType.Mount }, candidates)!;
		expect(sources.sources.every(s => s.monster.role.organization === MonsterOrganizationType.Minion)).toBe(true);
	});

	test('does not draw on the group\'s own monsters', () => {
		const result = MonsterGeneratorLogic.generate(orc, { level: 3, organization: MonsterOrganizationType.Platoon, role: MonsterRoleType.Harrier }, candidates, Random.getSeededRNG('own'))!;
		expect(result.sources.every(s => s.group.id !== orc.id)).toBe(true);
	});

	test('takes keywords from the group, not the sources', () => {
		const group = createGroup('Plorn');
		const member = FactoryLogic.createMonster({
			id: 'plorn-1',
			name: 'Plorn Grunt',
			level: 1,
			role: FactoryLogic.createMonsterRole(MonsterOrganizationType.Platoon, MonsterRoleType.Brute),
			keywords: [ 'Plorn', 'Beast' ],
			encounterValue: 6,
			size: FactoryLogic.createSize(1, 'M'),
			speed: FactoryLogic.createSpeed(5),
			stamina: 20,
			stability: 0,
			freeStrikeDamage: 2,
			characteristics: FactoryLogic.createCharacteristics(2, 0, 0, 0, 0),
			features: []
		});
		group.monsters.push(member);

		const result = MonsterGeneratorLogic.generate(group, { level: 3, organization: MonsterOrganizationType.Platoon, role: MonsterRoleType.Harrier }, candidates, Random.getSeededRNG('kw'))!;
		expect(result.monster.keywords).toEqual([ 'Beast', 'Plorn' ]);
	});

	test('returns null with nothing to generate from', () => {
		expect(MonsterGeneratorLogic.generate(createGroup('Plorn'), { level: 3, organization: MonsterOrganizationType.Platoon, role: MonsterRoleType.Harrier }, [])).toBeNull();
	});
});

describe('MonsterGeneratorLogic renaming', () => {
	const bloodrunner = orc.monsters.find(m => m.name === 'Orc Bloodrunner')!;
	const source = { monster: bloodrunner, group: orc };
	const target = FactoryLogic.createMonster({
		id: 'target',
		name: 'Plorn Harrier',
		level: 3,
		role: FactoryLogic.createMonsterRole(MonsterOrganizationType.Platoon, MonsterRoleType.Harrier),
		keywords: [],
		encounterValue: 10,
		size: FactoryLogic.createSize(1, 'M'),
		speed: FactoryLogic.createSpeed(5),
		stamina: 50,
		stability: 0,
		freeStrikeDamage: 5,
		characteristics: FactoryLogic.createCharacteristics(2, 2, 0, 1, 1),
		features: []
	});
	const rename = MonsterGeneratorLogic.getRenamer(source, target, MonsterGeneratorLogic.getGroupNames('Plorn'));

	test('replaces the monster\'s own name, keeping case', () => {
		expect(rename('The bloodrunner moves. Then the bloodrunner’s ally acts.')).toBe('The harrier moves. Then the harrier’s ally acts.');
	});

	test('replaces the full name and the group name', () => {
		expect(rename('Orc Bloodrunner and two orcs, or one orc')).toBe('Plorn Harrier and two plorns, or one plorn');
	});

	test('leaves partial words alone', () => {
		expect(rename('The orchard is scorched.')).toBe('The orchard is scorched.');
	});

	test('leaves bold monster names alone', () => {
		expect(rename('It summons an **orc bloodrunner**, like the bloodrunner.')).toBe('It summons an **orc bloodrunner**, like the harrier.');
	});

	test('renames the features it copies, including trigger text', () => {
		const features = bloodrunner.features.map(f => MonsterGeneratorLogic.adaptFeature(f, source, target, MonsterGeneratorLogic.getGroupNames('Plorn')));
		const text = JSON.stringify(features).toLowerCase();
		expect(text).not.toContain('bloodrunner');
		expect(text).toContain('the harrier');
	});

	test('names groups in the singular and plural', () => {
		expect(MonsterGeneratorLogic.getGroupNames('Orc')).toEqual({ singular: 'Orc', plural: 'Orcs' });
		expect(MonsterGeneratorLogic.getGroupNames('Elves')).toEqual({ singular: 'Elf', plural: 'Elves' });
		expect(MonsterGeneratorLogic.getGroupNames('Harpies')).toEqual({ singular: 'Harpy', plural: 'Harpies' });
	});
});

describe('MonsterGeneratorLogic scaling', () => {
	test('scales damage of any type', () => {
		expect(MonsterGeneratorLogic.scaleDamage('6 damage; 4 fire damage; push 2', 1.5)).toBe('9 damage; 6 fire damage; push 2');
	});

	test('leaves text alone at a ratio of 1', () => {
		expect(MonsterGeneratorLogic.scaleDamage('6 damage', 1)).toBe('6 damage');
	});

	test('shifts potencies, not below 0', () => {
		expect(MonsterGeneratorLogic.shiftPotencies('M<2 slowed; A < 1 prone', 1)).toBe('M<3 slowed; A < 2 prone');
		expect(MonsterGeneratorLogic.shiftPotencies('M<1 slowed', -2)).toBe('M<0 slowed');
	});

	test('rescales features taken from a monster of a different level', () => {
		const bloodrunner = orc.monsters.find(m => m.name === 'Orc Bloodrunner')!;
		const target = { ...bloodrunner, id: 'target', name: 'Plorn Harrier', level: 9, characteristics: FactoryLogic.createCharacteristics(4, 4, 0, 1, 1) };
		const shieldBash = bloodrunner.features.find(f => f.name === 'Shield Bash')!;
		const adapted = MonsterGeneratorLogic.adaptFeature(shieldBash, { monster: bloodrunner, group: orc }, target, MonsterGeneratorLogic.getGroupNames('Plorn'));
		if (adapted.type !== FeatureType.Ability) {
			throw new Error('Expected an ability');
		}

		const roll = adapted.data.ability.sections.find(s => s.type === 'roll');
		if (!roll || (roll.type !== 'roll')) {
			throw new Error('Expected a power roll');
		}
		expect(parseInt(roll.roll.tier1, 10)).toBeGreaterThan(7);
		expect(roll.roll.bonus).toBe(4);
		expect(MonsterLogic.getCharacteristic(target, Characteristic.Might)).toBe(4);
	});
});

describe('MonsterGeneratorLogic renaming a one-word monster', () => {
	test('calls it by the new monster\'s own name', () => {
		const group = FactoryLogic.createMonsterGroup();
		group.name = 'Undead';
		const haunt = { ...orc.monsters[0], name: 'Haunt' };
		const target = { ...orc.monsters[0], name: 'Plorn Controller' };
		const rename = MonsterGeneratorLogic.getRenamer({ monster: haunt, group: group }, target, MonsterGeneratorLogic.getGroupNames('Plorn'));
		expect(rename('While the haunt is winded')).toBe('While the controller is winded');
	});
});
