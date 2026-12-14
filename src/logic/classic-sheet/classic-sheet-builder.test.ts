import { afterEach, describe, expect, test, vi } from 'vitest';
import { angryBeehive, corrosivePool, frozenPond } from '@/data/terrain/environmental-hazards';
import { Ability } from '@/models/ability';
import { AbilityData } from '@/data/ability-data';
import { AbilityLogic } from '@/logic/ability-logic';
import { ArtifactData } from '@/data/items/artifact-data';
import { Characteristic } from '@/enums/characteristic';
import { ClassicSheetBuilder } from '@/logic/classic-sheet/classic-sheet-builder';
import { FactoryLogic } from '@/logic/factory-logic';
import { FeatureAbility } from '@/models/feature';
import { FeatureField } from '@/enums/feature-field';
import { HeroLogic } from '@/logic/hero-logic';
import { Monster } from '@/models/monster';
import { Options } from '@/models/options';
import { PowerRollSection } from '@/models/classic-sheets/ability-sheet';
import { ajax } from '@/data/monsters/ajax';
import { creation } from '@/data/domains/creation';
import { giant } from '@/data/monsters/giant';
import { goblin } from '@/data/monsters/goblin';
import { retainer } from '@/data/monsters/retainer';

describe('buildCharacteristicsSheet', () => {
	test('builds sheet when nothing is passed in', () => {
		const sheet = ClassicSheetBuilder.buildCharacteristicsSheet(undefined);
		expect(sheet.might).toBe(0);
		expect(sheet.agility).toBe(0);
		expect(sheet.reason).toBe(0);
		expect(sheet.intuition).toBe(0);
		expect(sheet.presence).toBe(0);
	});

	test('builds sheets for Monsters as expected', () => {
		const monster = goblin.monsters.find(m => m.id === 'goblin-1');// Goblin Runner

		const sheet = ClassicSheetBuilder.buildCharacteristicsSheet(monster);
		expect(sheet.might).toBe(-2);
		expect(sheet.agility).toBe(2);
		expect(sheet.reason).toBe(0);
		expect(sheet.intuition).toBe(0);
		expect(sheet.presence).toBe(-1);
	});
});

describe('buildItemSheet', () => {
	test('builds artifact sheets correctly', () => {
		const artifact = ArtifactData.bladeOfAThousandYears;
		const hero = FactoryLogic.createHero();
		const options = {} as Options;

		const result = ClassicSheetBuilder.buildItemSheet(artifact, hero, options);
		expect(result.effect).toContain('**Suited for Victory**');
		expect(result.effect).toContain('**Turn the Tide**');
	});
});

describe('buildAbilitySheet', () => {
	afterEach(() => {
		vi.resetAllMocks();
	});

	test('when showPowerRollCalc is false, uses characteristics', () => {
		const ability = AbilityData.escapeGrab;
		const hero = FactoryLogic.createHero();

		const options = {
			showPowerRollCalculation: false
		} as Options;

		const result = ClassicSheetBuilder.buildAbilitySheet(ability, hero, undefined, options);
		const powerRoll = result.sections[1] as PowerRollSection;
		expect(powerRoll.rollPower).toBe('M or A');
	});

	test('when showPowerRollCalc is true, calculates value', () => {
		const ability = AbilityData.escapeGrab;
		const hero = FactoryLogic.createHero();
		vi.spyOn(HeroLogic, 'getCharacteristic').mockReturnValue(4);

		const options = {
			showPowerRollCalculation: true
		} as Options;

		const result = ClassicSheetBuilder.buildAbilitySheet(ability, hero, undefined, options);
		const powerRoll = result.sections[1] as PowerRollSection;
		expect(powerRoll.rollPower).toBe('4');
	});

	test.each([
		[ AbilityData.advance, true ],
		[ AbilityData.freeStrikeMelee, false ],
		[ AbilityData.escapeGrab, false ]
	])('properly sets isNotTrueAbility for non-ability abilities', (ability: Ability, expected: boolean) => {
		const hero = FactoryLogic.createHero();
		const options = {} as Options;

		const result = ClassicSheetBuilder.buildAbilitySheet(ability, hero, undefined, options);
		expect(result.isNotTrueAbility).toBe(expected);
	});

	test('power roll is displayed properly', () => {
		const ability = AbilityData.escapeGrab;
		vi.spyOn(AbilityLogic, 'getPowerRollCharacteristics').mockReturnValue([
			Characteristic.Reason,
			Characteristic.Presence
		]);
		const hero = FactoryLogic.createHero();
		const options = {
			showPowerRollCalculation: false
		} as Options;

		const result = ClassicSheetBuilder.buildAbilitySheet(ability, hero, undefined, options);
		const powerRoll = result.sections[1] as PowerRollSection;
		expect(powerRoll.rollPower).toBe('R or P');
	});

	test('if a power roll can use any characteristic, clean up the text', () => {
		const ability = AbilityData.escapeGrab;
		vi.spyOn(AbilityLogic, 'getPowerRollCharacteristics').mockReturnValue([
			Characteristic.Reason,
			Characteristic.Intuition,
			Characteristic.Presence,
			Characteristic.Agility,
			Characteristic.Might
		]);
		const hero = FactoryLogic.createHero();
		const options = {
			showPowerRollCalculation: false
		} as Options;

		const result = ClassicSheetBuilder.buildAbilitySheet(ability, hero, undefined, options);
		const powerRoll = result.sections[1] as PowerRollSection;
		expect(powerRoll.rollPower).toBe('Highest Characteristic');
	});

	test('if a Hero does NOT has multiple kits that apply, rollBonuses is empty', () => {
		const hero = FactoryLogic.createHero();
		const options = {} as Options;

		const result = ClassicSheetBuilder.buildAbilitySheet(AbilityData.escapeGrab, hero, undefined, options);
		const powerRoll = result.sections[1] as PowerRollSection;
		expect(powerRoll.rollBonuses).toBeNullable();
	});

	test('if a Hero has multiple kit damage options, rollBonuses stays empty', () => {
		const hero = FactoryLogic.createHero();
		const kitFeature = FactoryLogic.feature.createKitChoice({ id: 'test-kit' });
		const firstKit = FactoryLogic.createKit();
		firstKit.name = 'First';
		firstKit.meleeDamage = { tier1: 1, tier2: 1, tier3: 1 };
		const secondKit = FactoryLogic.createKit();
		secondKit.name = 'Second';
		secondKit.meleeDamage = { tier1: 0, tier2: 0, tier3: 4 };
		kitFeature.data.selected = [ firstKit, secondKit ];
		hero.features.push(kitFeature);
		const options = {} as Options;

		const result = ClassicSheetBuilder.buildAbilitySheet(AbilityData.freeStrikeMelee, hero, undefined, options);
		const powerRoll = result.sections[0] as PowerRollSection;
		expect(powerRoll.rollBonuses).toBeNullable();
	});

	test('if a Hero has multiple ranged kit damage options, rollBonuses stays empty', () => {
		const hero = FactoryLogic.createHero();
		const kitFeature = FactoryLogic.feature.createKitChoice({ id: 'test-kit' });
		const firstKit = FactoryLogic.createKit();
		firstKit.name = 'First';
		firstKit.rangedDamage = { tier1: 1, tier2: 1, tier3: 1 };
		const secondKit = FactoryLogic.createKit();
		secondKit.name = 'Second';
		secondKit.rangedDamage = { tier1: 0, tier2: 0, tier3: 4 };
		kitFeature.data.selected = [ firstKit, secondKit ];
		hero.features.push(kitFeature);
		const options = {} as Options;

		const result = ClassicSheetBuilder.buildAbilitySheet(AbilityData.freeStrikeRanged, hero, undefined, options);
		const powerRoll = result.sections[0] as PowerRollSection;
		expect(powerRoll.rollBonuses).toBeNullable();
	});

	test('Ability sections are displayed in the same order as in the data', () => {
		const divineDragon = creation.featuresByLevel
			.find(lvlFeatures => lvlFeatures.level === 9)?.features
			.find(feature => feature.name === 'Divine Dragon') as FeatureAbility;

		const hero = FactoryLogic.createHero();
		const options = {} as Options;

		const result = ClassicSheetBuilder.buildAbilitySheet(divineDragon.data.ability, hero, undefined, options);
		expect(result).not.toBe(undefined);
	});

	// test('Grab and Knockback mention Intuition instead of Might for Null')
});

describe('buildMonsterSheet', () => {
	test.each([
		[ goblin.monsters[4], 'Lvl 1 Horde Ambusher' ], // Goblin Assassin
		[ goblin.monsters[0], 'Lvl 1 Minion Harrier' ], // Goblin Runner
		[ ajax.monsters[0], 'Lvl 11 Solo' ]
	])('sets type correctly', (monster, expectedType) => {
		const result = ClassicSheetBuilder.buildMonsterSheet(monster);
		expect(result.type).toBe(expectedType);
	});

	test('includes stability bonuses from features', () => {
		const monster = FactoryLogic.createMonster({
			id: 'test-monster',
			name: 'Test Monster',
			description: '',
			level: 1,
			role: goblin.monsters[0].role,
			keywords: [],
			encounterValue: 0,
			size: goblin.monsters[0].size,
			speed: goblin.monsters[0].speed,
			stamina: 5,
			stability: 1,
			freeStrikeDamage: 1,
			characteristics: goblin.monsters[0].characteristics,
			features: [
				FactoryLogic.feature.createBonus({ id: 'test-bonus', field: FeatureField.Stability, value: 1 })
			]
		});
		expect(ClassicSheetBuilder.buildMonsterSheet(monster).stability).toBe(2);
	});

	const getRollPower = (monster: Monster, abilityName: string) => {
		const sheet = ClassicSheetBuilder.buildMonsterSheet(monster);
		const ability = sheet.abilities?.find(a => a.name === abilityName);
		const section = ability?.sections?.find(s => typeof s !== 'string' && 'rollPower' in s) as PowerRollSection;
		return section?.rollPower;
	};

	test('uses the stated bonus for a power roll the monster makes', () => {
		const ajaxTheInvincible = ajax.monsters.find(m => m.name === 'Ajax the Invincible') as Monster;
		expect(getRollPower(ajaxTheInvincible, 'Blade of the Gol King')).toBe('5');
	});

	test.each([
		[ 'Fire Giant Red Fist', 'Heat and Pressure', 'M' ],
		[ 'Hill Giant Clobberer', 'Hill Quake', 'M or A' ],
		[ 'Fire Giant Chief', 'Roiling Fist', 'A or I' ]
	])('shows what the target rolls when the power roll names characteristics (%s)', (monsterName, abilityName, expected) => {
		// These abilities are tests made by the target, so there's no monster bonus to show
		const monster = giant.monsters.find(m => m.name === monsterName) as Monster;
		expect(getRollPower(monster, abilityName)).toBe(expected);
	});

	test('works out the bonus for a retainer, which rolls its own characteristics', () => {
		const commando = retainer.monsters.find(m => m.name === 'Bugbear Commando') as Monster;
		expect(commando.retainer).toBeDefined();
		expect(getRollPower(commando, 'Bear Hug')).toBe('2');
	});
});

describe('buildTerrainSheet', () => {
	test.each([
		[ frozenPond, '5 to all damage except fire damage' ],
		[ corrosivePool, '20 to all damage except cold or fire damage' ],
		[ angryBeehive, '' ]
	])('pulls Immunity from sections correctly', (terrain, expectedImmunity) => {
		const result = ClassicSheetBuilder.buildTerrainSheet(terrain);
		expect(result.immunity).toBe(expectedImmunity);
	});

	test.each([
		[ frozenPond, 'The **Slippery Surface** ability.' ],
		[ corrosivePool, 'A creature or object takes' ],
		[ angryBeehive, 'The hive is removed' ]
	])('combines Activate and Effect into one section', (terrain, effectStart) => {
		const result = ClassicSheetBuilder.buildTerrainSheet(terrain);

		const sectionIds = result.sections.map(s => s.id);
		expect(sectionIds).toContain('activate-effect');
		expect(sectionIds).not.toContain('activate');
		expect(sectionIds).not.toContain('effect');

		const aeSection = result.sections.find(s => s.id === 'activate-effect');
		expect(aeSection?.description).toContain(`\n**Effect**: ${effectStart}`);
	});

	test('Does not create an Upgrades section if none are present', () => {
		const result = ClassicSheetBuilder.buildTerrainSheet(corrosivePool);
		const sectionIds = result.sections.map(s => s.id);
		expect(sectionIds).not.toContain('upgrades');
	});

	test.each([
		[ frozenPond, 'Upgrade' ],
		[ angryBeehive, 'Upgrades' ]
	])('label the Upgrade section according to the number of Upgrades', (terrain, expectedSectionName) => {
		const result = ClassicSheetBuilder.buildTerrainSheet(terrain);

		const upgradeSection = result.sections.find(s => s.id === 'upgrades');
		expect(upgradeSection?.name).toBe(expectedSectionName);
	});

	test.each([
		[ frozenPond, [ 'Thin Ice (+1 EV)' ] ],
		[ angryBeehive, [ 'Concealed Hive (+1 EV)', 'Killer Bees (+2 EV)' ] ]
	])('properly combines Upgrades into a single section', (terrain, expectedUpgrades) => {
		const result = ClassicSheetBuilder.buildTerrainSheet(terrain);

		const upgradeSection = result.sections.find(s => s.id === 'upgrades');
		expectedUpgrades.forEach(expectedUpgrade => {
			expect(upgradeSection?.description).toContain(expectedUpgrade);
		});
	});

	test.each([
		[ frozenPond ],
		[ angryBeehive ]
	])('includes Upgrades as a section when no upgradeIds are passed', terrain => {
		const result = ClassicSheetBuilder.buildTerrainSheet(terrain);

		const sectionIds = result.sections.map(s => s.id);
		expect(sectionIds).toContain('upgrades');
	});

	test.each([
		[ frozenPond, [ 'thin-ice' ] ],
		[ angryBeehive, [ 'killer-bees' ] ],
		[ angryBeehive, [ 'killer-bees', 'concealed-beehive' ] ]
	])('includes selected Upgrades as individual sections when passed to the builder', (terrain, upgradeIds) => {
		const result = ClassicSheetBuilder.buildTerrainSheet(terrain, upgradeIds);

		const sectionIds = result.sections.map(s => s.id);
		expect(sectionIds).not.toContain('upgrades');

		upgradeIds.forEach(upgradeId => {
			expect(sectionIds).toContain(upgradeId);
		});
	});

	test.each([
		[ frozenPond, [ 'thin-ice' ], '2 per 10 x 10 pond' ],
		[ angryBeehive, [ 'killer-bees' ], 4 ],
		[ angryBeehive, [ 'killer-bees', 'concealed-beehive' ], 5 ]
	])('selected upgrades increase the EV of the terrain by the correct amount', (terrain, upgradeIds, expectedEv) => {
		const result = ClassicSheetBuilder.buildTerrainSheet(terrain, upgradeIds);

		expect(result.encounterValue).toBe(expectedEv.toString());
	});
});
