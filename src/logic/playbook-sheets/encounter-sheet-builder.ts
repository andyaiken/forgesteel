import { Encounter, EncounterGroup, TerrainSlot } from '@/models/encounter';
import { EncounterGroupSheet, EncounterSheet, EncounterSlotSheet, TerrainSlotSheet } from '@/models/classic-sheets/encounter-sheet';
import { ClassicSheetBuilder } from '@/logic/classic-sheet/classic-sheet-builder';
import { CreatureLogic } from '@/logic/creature-logic';
import { EncounterDifficultyLogic } from '@/logic/encounter-difficulty-logic';
import { EncounterLogic } from '@/logic/encounter-logic';
import { EncounterObjectiveLogic } from '@/logic/encounter-objective-logic';
import { EncounterSlot } from '@/models/encounter';
import { FactionType } from '@/enums/faction-type';
import { FeatureType } from '@/enums/feature-type';
import { Hero } from '@/models/hero';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { Options } from '@/models/options';
import { OptionsLogic } from '@/logic/options-logic';
import { SheetFormatter } from '@/logic/classic-sheet/sheet-formatter';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { Utils } from '@/utils/utils';
import { getEncounterGroupColor } from '@/data/encounter-group-colors';

export class EncounterSheetBuilder {
	static buildEncounterSheet = (encounter: Encounter, sourcebooks: Sourcebook[], heroes: Hero[], settings: Options): EncounterSheet => {
		const options = OptionsLogic.forEncounter(settings, encounter);
		const heroCount = OptionsLogic.getHeroCount(options, heroes);
		const assessment = EncounterDifficultyLogic.assessForOptions(encounter, sourcebooks, options, heroes);
		const strength = assessment.strength;
		const difficulty = assessment.difficulty;
		const victories = assessment.victories;

		const sheet: EncounterSheet = {
			id: encounter.id,
			name: encounter.name,
			description: encounter.description,
			heroCount: heroCount,
			heroLvl: OptionsLogic.getHeroLevel(options, heroes),
			heroVictories: OptionsLogic.getHeroVictories(options, heroes),
			difficulty: difficulty.toString(),
			encounterVictories: victories,
			encounterEv: strength
		};

		sheet.notes = encounter.notes.map(note => {
			const description = SheetFormatter.enhanceMarkdown(note.description);
			return `### ${note.name}\n${description}`;
		}).join('\n\n');

		const objective = encounter.objective ? EncounterObjectiveLogic.getObjective(encounter.objective.objectiveID) : null;
		sheet.objective = EncounterObjectiveLogic.getSummary(encounter) || undefined;
		sheet.successCondition = objective?.successCondition;
		sheet.failureCondition = objective?.failureCondition;

		sheet.groups = encounter.groups.map(g => this.buildEncounterGroupSheet(g, sourcebooks));

		const terrainSlots = encounter.terrain
			.map(slot => this.buildTerrainSlotSheet(slot, sourcebooks))
			.filter(t => !!t);
		sheet.terrainSlots = terrainSlots;
		sheet.terrain = terrainSlots
			.flatMap(slot => slot.terrain)
			.filter((t, i, arr) => arr.indexOf(t) === i);

		const encounterMonsters = EncounterLogic.getMonsterData(encounter)
			.map(data => EncounterLogic.getCustomizedMonster(data.monsterID, data.customization, sourcebooks))
			.filter(m => !!m);
		sheet.monsters = encounterMonsters.map(m => ClassicSheetBuilder.buildMonsterSheet(m));

		const seenMalice = new Set<string>();
		const possibleMalice = EncounterLogic.getAllMaliceFeatures(encounter, sourcebooks);
		sheet.malice = possibleMalice
			.map(groupMalice => {
				const maxLvl = encounterMonsters.reduce((maxLvl, monster) => Math.max(maxLvl, monster.level), 0);
				const echelon = CreatureLogic.getEchelon(maxLvl);
				const usableMalice = groupMalice.features
					.filter(m => {
						let e = 1;
						switch (m.type) {
							case FeatureType.Malice:
							case FeatureType.MaliceAbility:
								e = m.data.echelon;
								break;
						}
						return e <= echelon;
					})
					.filter(m => !encounter.hiddenMaliceFeatures.includes(m.id))
					.filter(m => seenMalice.has(m.id) ? false : seenMalice.add(m.id));
				return ({ monster: groupMalice.group, malice: usableMalice });
			})
			.filter(mg => mg.malice.length);

		return sheet;
	};

	static buildTerrainSlotSheet = (slot: TerrainSlot, sourcebooks: Sourcebook[]): TerrainSlotSheet | null => {
		const terrain = SourcebookLogic.getTerrains(sourcebooks).find(t => t.id === slot.terrainID);
		if (terrain) {
			const sheet = ClassicSheetBuilder.buildTerrainSheet(terrain, slot.upgradeIDs);

			const ev = Number.parseInt(sheet.encounterValue.replace(/(^\d+)(.*$)/i, '$1'));

			const slotSheet: TerrainSlotSheet = {
				id: slot.id,
				terrain: sheet,
				count: slot.count,
				slotEv: slot.count * ev
			};

			return slotSheet;
		}
		return null;
	};

	static buildEncounterGroupSheet = (group: EncounterGroup, sourcebooks: Sourcebook[]): EncounterGroupSheet => {
		const slots = group.slots.map(s => this.buildEncounterSlotSheet(s, sourcebooks)).filter(s => !!s);
		const adjustedSlots: EncounterSlotSheet[] = [];
		slots.forEach(slot => {
			const existingMinion = adjustedSlots.filter(s => s.isMinion).find(s => s.monster.id === slot.monster.id);
			if (existingMinion) {
				existingMinion.count += slot.count;
			} else {
				if (slot.isMinion) {
					adjustedSlots.push(slot);
				} else {
					for (let i = 0; i < slot.count; ++i) {
						const split = Utils.copy(slot);
						split.count = 1;
						adjustedSlots.push(split);
					}
				}
			}
		});

		adjustedSlots.sort((a, b) => {
			if (a.isMinion && !b.isMinion) {
				return 1;
			} else if (b.isMinion && !a.isMinion) {
				return -1;
			} else {
				return a.monster.name.localeCompare(b.monster.name);
			}
		});

		const groupEv = EncounterDifficultyLogic.getGroupStrength(group, sourcebooks);

		const sheet: EncounterGroupSheet = {
			id: group.id,
			name: group.name,
			faction: group.faction,
			slots: adjustedSlots,
			groupEv: group.faction === FactionType.Ally ? -groupEv : groupEv
		};

		const color = getEncounterGroupColor(group.color);
		if (color) {
			sheet.color = { name: color.name, value: color.value };
		}
		if (group.arrivesInRound) {
			sheet.arrivesInRound = group.arrivesInRound;
		}

		return sheet;
	};

	static buildEncounterSlotSheet = (slot: EncounterSlot, sourcebooks: Sourcebook[]): EncounterSlotSheet | null => {
		const monster = EncounterLogic.getCustomizedMonster(slot.monsterID, slot.customization, sourcebooks);
		if (!monster) {
			console.error('Failed to get monster for encounter slot:', slot);
			return null;
		}
		const roleMult = MonsterLogic.getRoleMultiplier(monster.role.organization);
		const sheet: EncounterSlotSheet = {
			id: slot.id,
			monster: monster,
			isMinion: monster.role.organization === MonsterOrganizationType.Minion,
			count: roleMult * slot.count
		};

		if (sheet.isMinion) {
			sheet.count += slot.customization.minionCountAdjustment;
		}

		return sheet;
	};
}
