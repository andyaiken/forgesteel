import { describe, expect, test } from 'vitest';
import { AbilityKeyword } from '@/enums/ability-keyword';
import { CaptainBonus } from '@/models/captain-bonus';
import { CaptainBonusType } from '@/enums/captain-bonus-type';
import { CaptainLogic } from '@/logic/captain-logic';
import { FactoryLogic } from '@/logic/factory-logic';
import { FeatureType } from '@/enums/feature-type';
import { Monster } from '@/models/monster';
import { MonsterData } from '@/data/monster-data';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { RollState } from '@/enums/roll-state';
import { UpdateLogic } from '@/logic/update/update-logic';
import { Utils } from '@/utils/utils';

const createMinion = (withCaptain: CaptainBonus) => {
	return FactoryLogic.createMonster({
		id: 'minion',
		name: 'Minion',
		level: 1,
		role: FactoryLogic.createMonsterRole(MonsterOrganizationType.Minion, MonsterRoleType.Brute),
		keywords: [],
		encounterValue: 3,
		size: FactoryLogic.createSize(1, 'M'),
		speed: FactoryLogic.createSpeed(5),
		stamina: 9,
		stability: 0,
		freeStrikeDamage: 2,
		characteristics: FactoryLogic.createCharacteristics(2, 1, 0, 0, 0),
		withCaptain: withCaptain,
		features: [
			FactoryLogic.feature.createAbility({
				ability: FactoryLogic.createAbility({
					id: 'strike',
					name: 'Strike',
					type: FactoryLogic.type.createMain(),
					keywords: [ AbilityKeyword.Melee, AbilityKeyword.Ranged, AbilityKeyword.Strike, AbilityKeyword.Weapon ],
					distance: [ FactoryLogic.distance.createMelee(1), FactoryLogic.distance.createRanged(5) ],
					target: 'One creature',
					cost: 'signature',
					sections: [
						FactoryLogic.createAbilitySectionRoll(FactoryLogic.createPowerRoll({
							bonus: 2,
							tier1: '2 damage',
							tier2: '4 fire damage; push 1',
							tier3: '5 damage; slide 2'
						}))
					]
				})
			})
		]
	});
};

const getStrike = (monster: Monster) => {
	const feature = monster.features.find(f => f.type === FeatureType.Ability);
	if (!feature || (feature.type !== FeatureType.Ability)) {
		throw new Error('No strike');
	}
	return feature.data.ability;
};

const getRoll = (monster: Monster) => {
	const section = getStrike(monster).sections[0];
	if (section.type !== 'roll') {
		throw new Error('No roll');
	}
	return section.roll;
};

describe('parse', () => {
	test.each([
		[ '+4 bonus to Stamina', CaptainBonusType.Stamina, 4 ],
		[ '+2 bonus to speed', CaptainBonusType.Speed, 2 ],
		[ 'Speed +2', CaptainBonusType.Speed, 2 ],
		[ '+2 to Speed', CaptainBonusType.Speed, 2 ],
		[ '+2 damage bonus to strikes', CaptainBonusType.StrikeDamage, 2 ],
		[ 'Strike damage +1', CaptainBonusType.StrikeDamage, 1 ],
		[ '+1 bonus to strikes', CaptainBonusType.StrikeRoll, 1 ],
		[ '+5 bonus to ranged distance', CaptainBonusType.RangedDistance, 5 ],
		[ 'Melee distance +2', CaptainBonusType.MeleeDistance, 2 ],
		[ '+2 bonus to forced movement distance', CaptainBonusType.ForcedMovement, 2 ],
		[ 'Gain an edge on strikes', CaptainBonusType.Edge, 0 ],
		[ 'Have a double edge on strikes', CaptainBonusType.DoubleEdge, 0 ]
	])('reads "%s"', (text, type, value) => {
		const bonus = CaptainLogic.parse(text);
		expect(bonus?.type).toBe(type);
		expect(bonus?.value).toBe(value);
	});

	test('keeps anything else as text', () => {
		expect(CaptainLogic.parse('Lightning Spread increases by 1 square')).toEqual(FactoryLogic.createCaptainBonus(CaptainBonusType.Text, 0, 'Lightning Spread increases by 1 square'));
	});

	test('reads nothing as no bonus', () => {
		expect(CaptainLogic.parse('')).toBeNull();
	});

	test('formats each type so it reads back the same', () => {
		Object.values(CaptainBonusType)
			.filter(type => type !== CaptainBonusType.Text)
			.forEach(type => {
				const bonus = FactoryLogic.createCaptainBonus(type, CaptainLogic.hasValue(type) ? 3 : 0);
				expect(CaptainLogic.parse(CaptainLogic.format(bonus))).toEqual(bonus);
			});
	});
});

describe('applyBonus', () => {
	test('adds to Stamina', () => {
		const minion = CaptainLogic.applyBonus(createMinion(FactoryLogic.createCaptainBonus(CaptainBonusType.Stamina, 4)));
		expect(MonsterLogic.getStamina(minion)).toBe(13);
	});

	test('adds to speed', () => {
		const minion = CaptainLogic.applyBonus(createMinion(FactoryLogic.createCaptainBonus(CaptainBonusType.Speed, 2)));
		expect(MonsterLogic.getSpeed(minion).value).toBe(7);
	});

	test('adds strike damage to the first damage in each tier, and to free strikes', () => {
		const minion = CaptainLogic.applyBonus(createMinion(FactoryLogic.createCaptainBonus(CaptainBonusType.StrikeDamage, 2)));
		const roll = getRoll(minion);
		expect([ roll.tier1, roll.tier2, roll.tier3 ]).toEqual([ '4 damage', '6 fire damage; push 1', '7 damage; slide 2' ]);
		expect(MonsterLogic.getFreeStrikeDamage(minion)).toBe(4);
	});

	test('adds to the power roll of strikes', () => {
		const minion = CaptainLogic.applyBonus(createMinion(FactoryLogic.createCaptainBonus(CaptainBonusType.StrikeRoll, 1)));
		expect(getRoll(minion).bonus).toBe(3);
	});

	test('adds to melee or ranged distance', () => {
		const melee = CaptainLogic.applyBonus(createMinion(FactoryLogic.createCaptainBonus(CaptainBonusType.MeleeDistance, 2)));
		expect(getStrike(melee).distance.map(d => d.value)).toEqual([ 3, 5 ]);

		const ranged = CaptainLogic.applyBonus(createMinion(FactoryLogic.createCaptainBonus(CaptainBonusType.RangedDistance, 5)));
		expect(getStrike(ranged).distance.map(d => d.value)).toEqual([ 1, 10 ]);
	});

	test('adds to forced movement', () => {
		const minion = CaptainLogic.applyBonus(createMinion(FactoryLogic.createCaptainBonus(CaptainBonusType.ForcedMovement, 2)));
		const roll = getRoll(minion);
		expect([ roll.tier1, roll.tier2, roll.tier3 ]).toEqual([ '2 damage', '4 fire damage; push 3', '5 damage; slide 4' ]);
	});

	test('does not change the original monster', () => {
		const original = createMinion(FactoryLogic.createCaptainBonus(CaptainBonusType.StrikeDamage, 2));
		const copy = Utils.copy(original);
		CaptainLogic.applyBonus(original);
		expect(original).toEqual(copy);
	});

	test('gives strikes an edge', () => {
		const edge = createMinion(FactoryLogic.createCaptainBonus(CaptainBonusType.Edge));
		expect(CaptainLogic.getRollState(edge, getStrike(edge))).toBe(RollState.Edge);

		const doubleEdge = createMinion(FactoryLogic.createCaptainBonus(CaptainBonusType.DoubleEdge));
		expect(CaptainLogic.getRollState(doubleEdge, getStrike(doubleEdge))).toBe(RollState.DoubleEdge);
	});
});

describe('minion squads', () => {
	const recruit = MonsterData.hobgoblin.monsters.find(m => m.name === 'Hobgoblin Recruit')!;

	test('a hobgoblin recruit has +4 Stamina with a captain', () => {
		expect(recruit.withCaptain).toEqual(FactoryLogic.createCaptainBonus(CaptainBonusType.Stamina, 4));
	});

	test('a squad with a captain has its minions\' captain Stamina', () => {
		const slot = FactoryLogic.createEncounterSlotFromMonster(recruit);
		slot.monsters = [ 1, 2, 3, 4 ].map(n => ({ ...Utils.copy(recruit), id: `recruit-${n}` }));
		expect(MonsterLogic.getMinionSquadStamina(slot)).toBe(36);
		expect(CaptainLogic.hasCaptain([ slot ], slot.monsters[0])).toBe(false);

		slot.state.captainID = 'captain';
		expect(MonsterLogic.getMinionSquadStamina(slot)).toBe(52);
		expect(MonsterLogic.getMinionStaminaDescription(slot)).toBe('52');
		expect(CaptainLogic.hasCaptain([ slot ], slot.monsters[0])).toBe(true);

		// 13 damage takes out exactly one 13-Stamina recruit
		slot.state.staminaDamage = 13;
		expect(MonsterLogic.getExpectedMinionCount(slot)).toBe(3);
	});
});

describe('update', () => {
	test('turns old text into a bonus', () => {
		const monster = createMinion(FactoryLogic.createCaptainBonus(CaptainBonusType.Stamina, 4));
		(monster as unknown as { withCaptain: string }).withCaptain = '+2 bonus to speed';
		UpdateLogic.updateMonster(monster);
		expect(monster.withCaptain).toEqual(FactoryLogic.createCaptainBonus(CaptainBonusType.Speed, 2));

		(monster as unknown as { withCaptain: string }).withCaptain = '';
		UpdateLogic.updateMonster(monster);
		expect(monster.withCaptain).toBeNull();
	});
});
