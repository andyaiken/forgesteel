import { Encounter, EncounterGroup, TerrainSlot } from '@/models/encounter';
import { Collections } from '@/utils/collections';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { EncounterLogic } from '@/logic/encounter-logic';
import { EncounterObjectiveLogic } from '@/logic/encounter-objective-logic';
import { FactionType } from '@/enums/faction-type';
import { Hero } from '@/models/hero';
import { MonsterLogic } from './monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { Options } from '@/models/options';
import { OptionsLogic } from './options-logic';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';

export class EncounterDifficultyLogic {
	static getStrength = (encounter: Encounter, sourcebooks: Sourcebook[], heroCount: number) => {
		const groups = encounter.groups.filter(g => {
			const minHeroes = g.minHeroCount || heroCount;
			return heroCount >= minHeroes;
		}).filter(g => !EncounterObjectiveLogic.isGroupExcluded(encounter, g));

		const monsters = Collections.sum(groups, g => {
			// Wards and allies to be saved don't count toward the encounter's strength
			const counted = { ...g, slots: g.slots.filter(s => !EncounterObjectiveLogic.isSlotExcluded(encounter, s.id)) };
			const groupStrength = EncounterDifficultyLogic.getGroupStrength(counted, sourcebooks);
			return g.faction === FactionType.Ally ? -groupStrength : groupStrength;
		});
		const terrain = Collections.sum(encounter.terrain, t => EncounterDifficultyLogic.getTerrainStrength(t, sourcebooks));
		return Math.floor(monsters + terrain);
	};

	static getGroupStrength = (group: EncounterGroup, sourcebooks: Sourcebook[]) => {
		return Collections.sum(group.slots, slot => {
			const monster = EncounterLogic.getCustomizedMonster(slot.monsterID, slot.customization, sourcebooks);

			if (monster) {
				let count = slot.count;
				if (monster.role.organization === MonsterOrganizationType.Minion) {
					count += slot.customization.minionCountAdjustment / MonsterLogic.getRoleMultiplier(monster.role.organization);
				}

				return monster.encounterValue * count;
			}
			return 0;
		});
	};

	static getTerrainStrength = (slot: TerrainSlot, sourcebooks: Sourcebook[]) => {
		const terrain = SourcebookLogic.getTerrains(sourcebooks).find(t => t.id === slot.terrainID);
		const upgrades = terrain ? terrain.upgrades.filter(a => slot.upgradeIDs.includes(a.id)) : [];
		const upgradeCost = Collections.sum(upgrades, a => a.cost);
		return terrain ? (terrain.encounterValue + upgradeCost) * slot.count : 0;
	};

	static getHeroValue = (level: number) => {
		return 4 + (2 * level);
	};

	static getBudgets = (options: Options, heroes: Hero[]) => {
		const heroCount = OptionsLogic.getHeroCount(options, heroes);
		const heroLevel = OptionsLogic.getHeroLevel(options, heroes);
		const heroVictories = OptionsLogic.getHeroVictories(options, heroes);

		return EncounterDifficultyLogic.getBudgetsForParty(heroCount, heroLevel, heroVictories);
	};

	static getBudgetsForParty = (heroCount: number, heroLevel: number, heroVictories: number) => {
		const effectiveHeroCount = heroCount + Math.floor(heroVictories / 2);
		const heroValue = EncounterDifficultyLogic.getHeroValue(heroLevel);

		return {
			maxTrivial: ((effectiveHeroCount - 1) * heroValue) - 1,
			maxEasy: (effectiveHeroCount * heroValue) - 1,
			maxStandard: (effectiveHeroCount + 1) * heroValue,
			maxHard: (effectiveHeroCount + 3) * heroValue
		};
	};

	/** The range of encounter strength that gives the requested difficulty */
	static getStrengthRange = (budgets: { maxTrivial: number, maxEasy: number, maxStandard: number, maxHard: number }, difficulty: EncounterDifficulty) => {
		switch (difficulty) {
			case EncounterDifficulty.Trivial:
				return { min: 1, max: budgets.maxTrivial };
			case EncounterDifficulty.Easy:
				return { min: budgets.maxTrivial + 1, max: budgets.maxEasy };
			case EncounterDifficulty.Hard:
				return { min: budgets.maxStandard + 1, max: budgets.maxHard };
			case EncounterDifficulty.Extreme:
				return { min: budgets.maxHard + 1, max: Math.round(budgets.maxHard * 1.25) };
		}
		return { min: budgets.maxEasy + 1, max: budgets.maxStandard };
	};

	static getDifficulty = (encounterStrength: number, options: Options, heroes: Hero[]) => {
		const budgets = EncounterDifficultyLogic.getBudgets(options, heroes);

		if (budgets.maxHard > 30) {
			if (encounterStrength > budgets.maxHard * 500) {
				return EncounterDifficulty.Death;
			}

			if (encounterStrength > budgets.maxHard * 400) {
				return EncounterDifficulty.BlackGods;
			}

			if (encounterStrength > budgets.maxHard * 300) {
				return EncounterDifficulty.Annihilation;
			}

			if (encounterStrength > budgets.maxHard * 200) {
				return EncounterDifficulty.Silly;
			}

			if (encounterStrength > budgets.maxHard * 100) {
				return EncounterDifficulty.SuperExtreme;
			}
		}

		if (encounterStrength > budgets.maxHard) {
			return EncounterDifficulty.Extreme;
		}

		if (encounterStrength > budgets.maxStandard) {
			return EncounterDifficulty.Hard;
		}

		if (encounterStrength > budgets.maxEasy) {
			return EncounterDifficulty.Standard;
		}

		if (encounterStrength > budgets.maxTrivial) {
			return EncounterDifficulty.Easy;
		}

		if (encounterStrength > 0) {
			return EncounterDifficulty.Trivial;
		}

		return EncounterDifficulty.Empty;
	};

	static getDifficultyForParty = (encounterStrength: number, heroCount: number, heroLevel: number, heroVictories: number) => {
		const budgets = EncounterDifficultyLogic.getBudgetsForParty(heroCount, heroLevel, heroVictories);

		if (budgets.maxHard > 30) {
			if (encounterStrength > budgets.maxHard * 500) {
				return EncounterDifficulty.Death;
			}

			if (encounterStrength > budgets.maxHard * 400) {
				return EncounterDifficulty.BlackGods;
			}

			if (encounterStrength > budgets.maxHard * 300) {
				return EncounterDifficulty.Annihilation;
			}

			if (encounterStrength > budgets.maxHard * 200) {
				return EncounterDifficulty.Silly;
			}

			if (encounterStrength > budgets.maxHard * 100) {
				return EncounterDifficulty.SuperExtreme;
			}
		}

		if (encounterStrength > budgets.maxHard) {
			return EncounterDifficulty.Extreme;
		}

		if (encounterStrength > budgets.maxStandard) {
			return EncounterDifficulty.Hard;
		}

		if (encounterStrength > budgets.maxEasy) {
			return EncounterDifficulty.Standard;
		}

		if (encounterStrength > budgets.maxTrivial) {
			return EncounterDifficulty.Easy;
		}

		if (encounterStrength > 0) {
			return EncounterDifficulty.Trivial;
		}

		return EncounterDifficulty.Empty;
	};

	static getVictories = (difficulty: EncounterDifficulty) => {
		switch (difficulty) {
			case EncounterDifficulty.Empty:
			case EncounterDifficulty.Trivial:
				return 0;
			case EncounterDifficulty.Easy:
			case EncounterDifficulty.Standard:
				return 1;
		}

		return 2;
	};

	/**
	 * The encounter's difficulty for a party, taking its objective into account.
	 * baseDifficulty is what the monsters alone make it; difficulty is after the objective's steps.
	 */
	static assess = (encounter: Encounter, sourcebooks: Sourcebook[], party: { count: number, level: number, victories: number }) => {
		const strength = EncounterDifficultyLogic.getStrength(encounter, sourcebooks, party.count);
		const adjustment = EncounterObjectiveLogic.getAdjustment(encounter, sourcebooks, party.count, party.level);
		const effectiveCount = party.count + adjustment.extraHeroes;
		const budgets = EncounterDifficultyLogic.getBudgetsForParty(effectiveCount, party.level, party.victories);
		const baseDifficulty = EncounterDifficultyLogic.getDifficultyForParty(strength, effectiveCount, party.level, party.victories);
		const steps = EncounterObjectiveLogic.getTotalSteps(adjustment);
		const difficulty = EncounterObjectiveLogic.shiftDifficulty(baseDifficulty, steps);

		return {
			strength: strength,
			budgets: budgets,
			adjustment: adjustment,
			steps: steps,
			baseDifficulty: baseDifficulty,
			difficulty: difficulty,
			victories: EncounterObjectiveLogic.getVictories(encounter, difficulty)
		};
	};

	/** As assess, for the party in these options (Settings, or the encounter's own party) */
	static assessForOptions = (encounter: Encounter, sourcebooks: Sourcebook[], options: Options, heroes: Hero[]) => {
		return EncounterDifficultyLogic.assess(encounter, sourcebooks, {
			count: OptionsLogic.getHeroCount(options, heroes),
			level: OptionsLogic.getHeroLevel(options, heroes),
			victories: OptionsLogic.getHeroVictories(options, heroes)
		});
	};
}
