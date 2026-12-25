import { Encounter, EncounterGroup, EncounterSlot, EncounterSlotCustomization } from '@/models/encounter';
import { Collections } from '@/utils/collections';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { EncounterDifficultyLogic } from '@/logic/encounter-difficulty-logic';
import { EncounterObjectiveLogic } from '@/logic/encounter-objective-logic';
import { FactionType } from '@/enums/faction-type';
import { FactoryLogic } from '@/logic/factory-logic';
import { Feature } from '@/models/feature';
import { FeatureType } from '@/enums/feature-type';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { Item } from '@/models/item';
import { Monster } from '@/models/monster';
import { MonsterData } from '@/data/monster-data';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { ResourceGainFrequency } from '@/enums/resource-gain-frequency';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { Utils } from '@/utils/utils';

export interface EncounterGenerationParams {
	heroCount: number;
	heroLevel: number;
	keywords: string[];
	/** The encounter's strength should end up at least this high */
	minStrength: number;
	/** ... and ideally no higher than this */
	maxStrength: number;
	maxLevel: number;
	rng?: () => number;
}

export class EncounterLogic {
	/**
	 * Adds a hero to an encounter. They bring their companions with them, each in a squad the hero controls,
	 * so a companion is linked to its hero from the start. (Retainers and summons join the hero's squads when the director adds them.)
	 */
	static addHero = (encounter: Encounter, hero: Hero) => {
		hero.state.controlledSlots = [];
		HeroLogic.getCompanions(hero).forEach(monster => {
			if (!hero.state.controlledSlots.some(slot => slot.monsters.some(m => m.name === monster.name))) {
				hero.state.controlledSlots.push(FactoryLogic.createEncounterSlotFromMonster(monster));
			}
		});
		encounter.heroes.push(hero);
	};

	/**
	 * The hero in an encounter who controls a monster (their companion, retainer or summon), if any.
	 */
	static getController = (encounter: Encounter, monsterID: string): Hero | null => {
		return encounter.heroes.find(h => h.state.controlledSlots.some(slot => slot.monsters.some(m => m.id === monsterID))) ?? null;
	};

	/**
	 * Whether the fighting has started: the first round begins when someone takes the first turn.
	 * Until then, minis being set out on the map isn't movement.
	 */
	static isUnderway = (encounter: Encounter) => {
		return encounter.round > 0;
	};

	/**
	 * The hero or monster in an encounter with this ID: a hero, a monster in one of the groups,
	 * or a monster a hero controls (their companion, retainer or summon).
	 */
	static getCombatant = (encounter: Encounter, id: string): Hero | Monster | null => {
		const hero = encounter.heroes.find(h => h.id === id);
		if (hero) {
			return hero;
		}
		return [ ...encounter.groups.flatMap(g => g.slots), ...encounter.heroes.flatMap(h => h.state.controlledSlots) ]
			.flatMap(s => s.monsters)
			.find(m => m.id === id) ?? null;
	};

	/**
	 * Adds to the squares a hero or monster has moved this turn; returns whether there was anyone to add them to.
	 */
	static addSquaresMoved = (encounter: Encounter, id: string, squares: number) => {
		const combatant = EncounterLogic.getCombatant(encounter, id);
		if (!combatant || (squares <= 0)) {
			return false;
		}
		combatant.state.squaresMoved = (combatant.state.squaresMoved ?? 0) + squares;
		return true;
	};

	/**
	 * Marks whether a hero or monster (a minion included) has taken their triggered action this round;
	 * returns whether there was anyone to mark.
	 */
	static setReactionUsed = (encounter: Encounter, id: string, value: boolean) => {
		const combatant = EncounterLogic.getCombatant(encounter, id);
		if (!combatant) {
			return false;
		}
		combatant.state.reactionUsed = value;
		return true;
	};

	/**
	 * Moves the encounter to a round. Going from the start of the encounter (round 0) to its first round starts the fight for the heroes:
	 * their heroic resource is set to their victories, and all their resource and surge gains are freed up.
	 * Going on to a later round frees up their once-per-round gains.
	 * Any new round frees up everyone's triggered action (a creature can take one each round).
	 * Going back a round (correcting a mistake) changes nothing else.
	 */
	static setRound = (encounter: Encounter, round: number) => {
		const from = encounter.round;
		encounter.round = round;
		if ((from === 0) && (round > 0)) {
			encounter.heroes.forEach(h => HeroLogic.startEncounter(h));
		} else if (round > from) {
			encounter.heroes.forEach(h => HeroLogic.resetGains(h, ResourceGainFrequency.OncePerRound));
		}
		if (round > from) {
			encounter.heroes.forEach(h => h.state.reactionUsed = false);
			[ ...encounter.groups.flatMap(g => g.slots), ...encounter.heroes.flatMap(h => h.state.controlledSlots) ]
				.flatMap(s => s.monsters)
				.forEach(m => m.state.reactionUsed = false);
		}
	};

	/**
	 * Starts a hero's or a group's turn. Whoever's turn it is has moved no squares yet:
	 * for a hero, that goes for the companions, retainers and summons who act with them too.
	 */
	static startTurn = (encounter: Encounter, combatantID: string) => {
		encounter.groups
			.filter(g => g.id === combatantID)
			.forEach(g => {
				g.encounterState = 'current';
				g.slots.flatMap(s => s.monsters).forEach(m => delete m.state.squaresMoved);
			});
		encounter.heroes
			.filter(h => h.id === combatantID)
			.forEach(h => {
				h.state.encounterState = 'current';
				delete h.state.squaresMoved;
				h.state.controlledSlots.flatMap(s => s.monsters).forEach(m => delete m.state.squaresMoved);
			});
	};

	static getMonsterCount = (encounter: Encounter, sourcebooks: Sourcebook[]) => {
		let total = 0;

		encounter.groups.forEach(g => {
			g.slots.forEach(s => {
				let count = s.count;

				const monster = SourcebookLogic.getMonster(sourcebooks, s.monsterID);
				if (monster) {
					count *= MonsterLogic.getRoleMultiplier(monster.role.organization);
					count += s.customization.minionCountAdjustment;
				}

				total += count;
			});
		});

		return total;
	};

	static getGroupName = (group: EncounterGroup, encounter: Encounter) => {
		const names = group.slots.flatMap(s => s.monsters).map(m => m.name);
		if (names.length === 0) {
			const index = encounter.groups.findIndex(g => g.id === group.id);
			return `Group ${index + 1}`;
		}
		if (names.length === 1) {
			return names[0];
		}
		return `${names[0]} (and ${names.length > 2 ? `${names.length - 1} others` : '1 other'})`;
	};

	static getSlotName = (slot: EncounterSlot) => {
		const names = slot.monsters.map(m => m.name);
		if (names.length === 0) {
			return 'Slot';
		}
		if (names.length === 1) {
			return names[0];
		}
		return `${names[0]} (and ${names.length > 2 ? `${names.length - 1} others` : '1 other'})`;
	};

	static getMonsterData = (encounter: Encounter) => {
		const list: {
			key: string;
			monsterID: string;
			customization: EncounterSlotCustomization;
		}[] = [];

		encounter.groups.flatMap(g => g.slots).forEach(s => {
			// Slots share a stat block only if every customization that changes the stat block is the same
			const key = JSON.stringify([
				s.monsterID,
				s.customization.addOnIDs,
				s.customization.itemIDs,
				s.customization.levelAdjustment,
				s.customization.staminaAdjustment,
				s.customization.convertToSolo
			]);
			const item = list.find(i => i.key === key);
			if (!item) {
				list.push({
					key: key,
					monsterID: s.monsterID,
					customization: {
						addOnIDs: [ ...s.customization.addOnIDs ],
						itemIDs: [ ...s.customization.itemIDs ],
						levelAdjustment: s.customization.levelAdjustment,
						staminaAdjustment: s.customization.staminaAdjustment,
						minionCountAdjustment: s.customization.minionCountAdjustment,
						convertToSolo: s.customization.convertToSolo,
						staminaDamage: s.customization.staminaDamage,
						staminaTemp: s.customization.staminaTemp,
						conditions: [ ...s.customization.conditions ]
					}
				});
			}
		});

		return list;
	};

	static getMonsterGroups = (encounter: Encounter, sourcebooks: Sourcebook[]) => {
		const groups = this.getMonsterData(encounter)
			.map(data => SourcebookLogic.getMonsterGroup(sourcebooks, data.monsterID))
			.filter(group => !!group);
		return Collections.distinct(groups, item => item.id);
	};

	/**
	 * The items carried by monsters in this encounter, with the names of the monsters that carry each one.
	 */
	static getCarriedItems = (encounter: Encounter, sourcebooks: Sourcebook[]) => {
		const items = SourcebookLogic.getItems(sourcebooks);
		const list: { item: Item, carriers: string[] }[] = [];

		encounter.groups.flatMap(g => g.slots).forEach(s => {
			const monsterName = SourcebookLogic.getMonster(sourcebooks, s.monsterID)?.name || 'Unknown monster';
			s.customization.itemIDs.forEach(id => {
				const item = items.find(i => i.id === id);
				if (!item) {
					return;
				}

				let entry = list.find(e => e.item.id === id);
				if (!entry) {
					entry = { item: item, carriers: [] };
					list.push(entry);
				}
				if (!entry.carriers.includes(monsterName)) {
					entry.carriers.push(monsterName);
				}
			});
		});

		return list;
	};

	static getContentIDs = (encounter: Encounter, sourcebooks: Sourcebook[]) => {
		const ids: string[] = [];

		encounter.groups.forEach(g => {
			g.slots.forEach(s => {
				const monsterGroup = SourcebookLogic.getMonsterGroup(sourcebooks, s.monsterID);
				if (monsterGroup) {
					if (!ids.includes(monsterGroup.id)) {
						ids.push(monsterGroup.id);
					}
				}
				s.customization.itemIDs.forEach(id => {
					if (!ids.includes(id)) {
						ids.push(id);
					}
				});
			});
		});

		encounter.terrain.forEach(ts => {
			if (!ids.includes(ts.terrainID)) {
				ids.push(ts.terrainID);
			}
		});

		return ids;
	};

	static getCustomizedMonster = (monsterID: string, customization: EncounterSlotCustomization, sourcebooks: Sourcebook[]) => {
		const monster = SourcebookLogic.getMonster(sourcebooks, monsterID);
		const monsterGroup = SourcebookLogic.getMonsterGroup(sourcebooks, monsterID);

		if (monster && monsterGroup) {
			const copy = Utils.copy(monster);
			copy.id = Utils.guid();

			let points = 0;
			customization.addOnIDs.forEach(id => {
				const addOn = monsterGroup.addOns.find(a => a.id === id);
				if (addOn) {
					const addOnCopy = Utils.copy(addOn);
					addOnCopy.id = Utils.guid();
					copy.features.push(addOnCopy);
					points += addOn.data.cost;
				}
			});
			if (points > 4) {
				copy.encounterValue += (points - 4) * 2;
			}

			customization.itemIDs.forEach(id => {
				const item = SourcebookLogic.getItems(sourcebooks).find(i => i.id === id);
				if (item) {
					// Label everything the item grants, so it's clear it comes from the item and isn't native to the monster
					if (item.effect) {
						copy.features.push(FactoryLogic.feature.create({
							id: item.id,
							name: `${item.name} (item)`,
							description: item.effect
						}));
					}
					item.featuresByLevel
						.filter(lvl => lvl.level <= copy.level)
						.flatMap(lvl => lvl.features)
						.forEach(f => {
							const featureCopy = Utils.copy(f);
							featureCopy.name = `${f.name} (${item.name})`;
							if (featureCopy.type === FeatureType.Ability) {
								featureCopy.data.ability.name = `${featureCopy.data.ability.name} (${item.name})`;
							}
							copy.features.push(featureCopy);
						});
				}
			});

			if (customization.levelAdjustment !== 0) {
				const suggestedBefore = MonsterLogic.getSuggestedStats(copy);
				copy.level += customization.levelAdjustment;
				const suggestedAfter = MonsterLogic.getSuggestedStats(copy);

				const characteristicMod = suggestedAfter.highestCharacteristic - suggestedBefore.highestCharacteristic;
				const evMod = suggestedAfter.ev - suggestedBefore.ev;
				const staminaMod = suggestedAfter.stamina - suggestedBefore.stamina;
				const freeStrikeDamageMod = suggestedAfter.freeStrikeDamage - suggestedBefore.freeStrikeDamage;
				const tier1Mod = suggestedAfter.damage.tier1 - suggestedBefore.damage.tier1;
				const tier2Mod = suggestedAfter.damage.tier2 - suggestedBefore.damage.tier2;
				const tier3Mod = suggestedAfter.damage.tier3 - suggestedBefore.damage.tier3;

				const max = Collections.max(copy.characteristics.map(c => c.value), v => v);
				copy.characteristics.filter(c => c.value === max).forEach(c => c.value += characteristicMod);

				copy.encounterValue += evMod;
				copy.stamina += staminaMod;
				copy.freeStrikeDamage += freeStrikeDamageMod;

				copy.features
					.filter(f => f.type === FeatureType.Ability)
					.map(f => f.data.ability)
					.flatMap(a => a.sections)
					.filter(s => s.type === 'roll')
					.forEach(s => {
						if (s.roll.bonus > 0) {
							s.roll.bonus += characteristicMod;
						}
						if (tier1Mod !== 0 && s.roll.tier1.includes('damage')) {
							s.roll.tier1 = `${s.roll.tier1}; ${tier1Mod > 0 ? '+' : ''}${tier1Mod} damage`;
						}
						if (tier2Mod !== 0 && s.roll.tier2.includes('damage')) {
							s.roll.tier2 = `${s.roll.tier2}; ${tier2Mod > 0 ? '+' : ''}${tier2Mod} damage`;
						}
						if (tier3Mod !== 0 && s.roll.tier3.includes('damage')) {
							s.roll.tier3 = `${s.roll.tier3}; ${tier3Mod > 0 ? '+' : ''}${tier3Mod} damage`;
						}
					});
			}

			if (customization.convertToSolo) {
				copy.role.organization = MonsterOrganizationType.Solo;
				copy.encounterValue *= 3;
				copy.stamina *= 2.5;

				copy.features.push(FactoryLogic.feature.create({
					id: 'custom-solo-turn',
					name: 'Solo Turns',
					description: 'The creature can take two turns each round. They can’t take turns consecutively.'
				}));

				copy.features.push(FactoryLogic.feature.create({
					id: 'custom-solo-action',
					name: 'Solo Action',
					description: '(5 Malice) The creature takes an additional main action on their turn. They can use this feature even if they are dazed.'
				}));

				if (!copy.features.some(f => f.name === 'End Effect')) {
					copy.features.push(FactoryLogic.feature.create({
						id: 'custom-end-effect',
						name: 'End Effect',
						description: 'At the end of each of their turns, the creature can take 10 damage to end one effect on them that can be ended by a saving throw. This damage can’t be reduced in any way.'
					}));
				}
			}

			if (customization.staminaAdjustment !== 0) {
				copy.stamina = Math.max(1, copy.stamina + customization.staminaAdjustment);
			}

			return copy;
		}

		return null;
	};

	static getMaliceGained = (encounter: Encounter) => {
		return Collections.sum(EncounterLogic.getMaliceGainedParts(encounter), part => part.value);
	};

	/**
	 * What the malice gained as the next round starts is made up of.
	 */
	static getMaliceGainedParts = (encounter: Encounter): { label: string, value: number }[] => {
		if (encounter.heroes.length === 0) {
			return [];
		}

		const parts: { label: string, value: number }[] = [];

		if (encounter.round === 0) {
			// Gain malice equal to the average number of victories per hero
			parts.push({ label: 'victories', value: Math.round(Collections.mean(encounter.heroes, h => h.state.victories)) });
		}

		// Gain malice equal to the number of active heroes plus the number of the round that's starting
		parts.push({ label: 'heroes', value: encounter.heroes.filter(h => !h.state.defeated).length });
		parts.push({ label: 'round', value: encounter.round + 1 });

		return parts.filter(part => part.value > 0);
	};

	static getAllMaliceFeatures = (encounter: Encounter, sourcebooks: Sourcebook[]): { group: string, features: Feature[] }[] => {
		const monsterGroups = this.getMonsterGroups(encounter, sourcebooks);
		const result: { group: string, features: Feature[] }[] = [
			{ group: 'Basic', features: MonsterData.malice }
		];
		monsterGroups.filter(group => group.malice.length > 0)
			.forEach(group => {
				result.push(
					{ group: group.name, features: group.malice }
				);
			});
		return result;
	};

	// Removes a monster from a slot
	// A minion squad's Stamina is the total of its minions' Stamina, so if the monster had been defeated, the damage that
	// defeated it goes too - otherwise the squad's remaining Stamina would no longer match the minions left standing
	static removeMonsterFromSlot = (slot: EncounterSlot, monsterID: string) => {
		const monster = slot.monsters.find(m => m.id === monsterID);
		if (!monster) {
			return;
		}

		if (monster.state.defeated) {
			slot.state.staminaDamage = Math.max(slot.state.staminaDamage - MonsterLogic.getMinionStamina(slot, monster), 0);
		}

		slot.monsters = slot.monsters.filter(m => m.id !== monsterID);
	};

	/**
	 * Adds a fresh copy of a monster to its slot, straight after the original, and returns it.
	 * The copy starts unharmed, with no conditions, and is numbered after the other monsters with the same name.
	 * In a minion squad, the squad's Stamina pool grows by the copy's Stamina.
	 */
	static duplicateMonsterInSlot = (encounter: Encounter, slot: EncounterSlot, monsterID: string) => {
		const index = slot.monsters.findIndex(m => m.id === monsterID);
		if (index === -1) {
			return null;
		}

		const original = slot.monsters[index];
		const copy = Utils.copy(original);
		copy.id = Utils.guid();
		copy.state = FactoryLogic.createMonsterState();

		// 'Goblin' counts as number 1, so a copy of a lone 'Goblin' is 'Goblin 2'
		const baseName = original.name.replace(/ \d+$/, '');
		const numbers = [
			...encounter.groups.flatMap(g => g.slots),
			...encounter.heroes.flatMap(h => h.state.controlledSlots)
		]
			.flatMap(s => s.monsters)
			.map(m => {
				if (m.name === baseName) {
					return 1;
				}
				const match = m.name.match(/ (\d+)$/);
				return match && (m.name.slice(0, -match[0].length) === baseName) ? parseInt(match[1]) : 0;
			});
		copy.name = `${baseName} ${Math.max(1, ...numbers) + 1}`;

		slot.monsters.splice(index + 1, 0, copy);
		return copy;
	};

	/**
	 * Any squad led by this monster loses its captain; call this when the monster leaves the encounter.
	 */
	static clearCaptain = (encounter: Encounter, monsterID: string) => {
		[
			...encounter.groups.flatMap(g => g.slots),
			...encounter.heroes.flatMap(h => h.state.controlledSlots)
		]
			.filter(s => s.state.captainID === monsterID)
			.forEach(s => s.state.captainID = undefined);
	};

	/**
	 * Adapts an encounter built for one party to another, keeping it at the given difficulty (after its objective's adjustment).
	 * Enemy monsters move up or down by the difference in hero level, then the number of non-leader, non-solo monsters is adjusted
	 * until the encounter's strength is as close as possible to where it sat in the old party's budget.
	 */
	static rescaleEncounter = (encounter: Encounter, sourcebooks: Sourcebook[], from: { count: number, level: number, victories: number }, to: { count: number, level: number, victories: number }, difficulty: EncounterDifficulty) => {
		const enemySlots = encounter.groups
			.filter(g => g.faction === FactionType.Enemy)
			.flatMap(g => g.slots);

		// The difficulty asked for is after the objective's adjustment; work back to what the monsters alone should be
		const before = EncounterDifficultyLogic.assess(encounter, sourcebooks, from);
		const oldStrength = before.strength;
		const oldBudgets = before.budgets;
		const toAdjustment = EncounterObjectiveLogic.getAdjustment(encounter, sourcebooks, to.count, to.level);
		const newBudgets = EncounterDifficultyLogic.getBudgetsForParty(to.count + toAdjustment.extraHeroes, to.level, to.victories);
		const baseDifficulty = EncounterObjectiveLogic.shiftDifficulty(difficulty, -EncounterObjectiveLogic.getTotalSteps(toAdjustment));

		// Move monsters up or down with the heroes
		const levelDelta = to.level - from.level;
		if (levelDelta !== 0) {
			enemySlots.forEach(slot => {
				const monster = SourcebookLogic.getMonster(sourcebooks, slot.monsterID);
				if (monster) {
					const level = Math.min(10, Math.max(1, monster.level + slot.customization.levelAdjustment + levelDelta));
					slot.customization.levelAdjustment = level - monster.level;
				}
			});
		}

		// Aim for the same place in the new budget as in the old one, but within the chosen difficulty
		const range = EncounterDifficultyLogic.getStrengthRange(newBudgets, baseDifficulty);
		const scaled = Math.round(oldStrength * (newBudgets.maxStandard / Math.max(oldBudgets.maxStandard, 1)));
		const target = Math.min(range.max, Math.max(range.min, scaled));

		// Only rank-and-file monsters change in number; leaders and solos stay as they are, as does anything the objective points at
		const targetIDs = encounter.objective ? encounter.objective.targetSlotIDs : [];
		const scalable = enemySlots
			.filter(slot => !targetIDs.includes(slot.id))
			.map(slot => ({ slot: slot, monster: EncounterLogic.getCustomizedMonster(slot.monsterID, slot.customization, sourcebooks) }))
			.filter(x => !!x.monster && !x.slot.customization.convertToSolo)
			.filter(x => (x.monster!.role.organization !== MonsterOrganizationType.Leader) && (x.monster!.role.organization !== MonsterOrganizationType.Solo))
			.filter(x => x.monster!.encounterValue > 0);

		// Being inside the difficulty band matters most; after that, get as close to the target as possible
		const score = (value: number) => {
			const outside = value < range.min ? range.min - value : (value > range.max ? value - range.max : 0);
			return (outside * 1000) + Math.abs(value - target);
		};

		let strength = EncounterDifficultyLogic.getStrength(encounter, sourcebooks, to.count);
		for (let n = 0; n < 200; ++n) {
			let best: { slot: EncounterSlot, change: number, score: number } | null = null;
			scalable.forEach(x => {
				[ 1, -1 ].forEach(change => {
					// A slot can be dropped entirely, as long as something is left in the encounter
					if ((x.slot.count + change < 0) || ((x.slot.count + change === 0) && (scalable.filter(y => y.slot.count > 0).length <= 1))) {
						return;
					}
					const value = score(strength + (change * x.monster!.encounterValue));
					if (!best || (value < best.score)) {
						best = { slot: x.slot, change: change, score: value };
					}
				});
			});

			const chosen = best as { slot: EncounterSlot, change: number, score: number } | null;
			if (!chosen || (chosen.score >= score(strength))) {
				break;
			}

			chosen.slot.count += chosen.change;
			strength = EncounterDifficultyLogic.getStrength(encounter, sourcebooks, to.count);
		}

		// Remove anything that was scaled down to nothing
		const emptied = new Set<string>();
		encounter.groups.forEach(g => {
			if (g.slots.some(s => s.count === 0)) {
				g.slots = g.slots.filter(s => s.count > 0);
				if (g.slots.length === 0) {
					emptied.add(g.id);
				}
			}
		});
		encounter.groups = encounter.groups.filter(g => !emptied.has(g.id));
	};

	/** Reinforcements that haven't joined the fight yet */
	static isGroupPending = (group: EncounterGroup, encounter: Encounter) => {
		return !!group.arrivesInRound && (encounter.round < group.arrivesInRound);
	};

	/** Reinforcements that joined at the start of the current round */
	static getArrivingGroups = (encounter: Encounter) => {
		return encounter.groups.filter(g => !!g.arrivesInRound && (g.arrivesInRound === encounter.round) && (g.slots.length > 0));
	};

	static isGroupDefeated = (group: EncounterGroup) => {
		return group.slots.every(s => s.state.defeated) || group.slots.flatMap(s => s.monsters).every(m => m.state.defeated);
	};

	static getCombatants = (encounter: Encounter) => {
		const combatants: { type: 'group' | 'hero', id: string, section: 'ready' | 'current' | 'finished' | 'defeated' | 'reinforcements' }[] = [];

		encounter.groups
			.filter(g => g.slots.length > 0)
			.forEach(g => {
				let section: 'ready' | 'current' | 'finished' | 'defeated' | 'reinforcements' = g.encounterState;
				if (EncounterLogic.isGroupDefeated(g)) {
					section = 'defeated';
				} else if (EncounterLogic.isGroupPending(g, encounter)) {
					section = 'reinforcements';
				}
				combatants.push({ type: 'group', id: g.id, section: section });
			});

		encounter.heroes.forEach(h => {
			const section = h.state.defeated ? 'defeated' : h.state.encounterState;
			combatants.push({ type: 'hero', id: h.id, section: section });
		});

		return combatants;
	};

	static getEncounterVictory = (encounter: Encounter) => {
		// An objective decides for itself when the encounter is won or lost
		if (encounter.objective && EncounterObjectiveLogic.getObjective(encounter.objective.objectiveID)) {
			return EncounterObjectiveLogic.getStatus(encounter).outcome;
		}

		const enemyGroups = encounter.groups.filter(g => (g.faction === FactionType.Enemy) && (g.slots.length > 0));
		const activeEnemyGroups = enemyGroups.filter(g => !EncounterLogic.isGroupDefeated(g));
		const activeHeroes = encounter.heroes.filter(h => !h.state.defeated);

		if ((enemyGroups.length > 0) && (activeEnemyGroups.length === 0)) {
			return 'heroes';
		}

		if ((encounter.heroes.length > 0) && (activeHeroes.length === 0)) {
			return 'monsters';
		}

		return null;
	};

	/**
	 * Adds monsters to the encounter until its strength falls within the given range.
	 * Monsters are organised into groups worth one to two heroes' worth of EV each (as the rules recommend),
	 * drawn from a single monster group unless keywords are given, with at most one leader and six stat blocks.
	 * Existing groups are left alone.
	 */
	static generateEncounter = (encounter: Encounter, sourcebooks: Sourcebook[], params: EncounterGenerationParams) => {
		const rng = params.rng || Math.random;
		const heroValue = EncounterDifficultyLogic.getHeroValue(params.heroLevel);
		const strength = () => EncounterDifficultyLogic.getStrength(encounter, sourcebooks, params.heroCount);

		const eligible = (minLevel: number) => sourcebooks
			.flatMap(sb => sb.monsterGroups)
			.flatMap(g => g.monsters.map(m => ({ monster: m, groupID: g.id })))
			.filter(x => (x.monster.role.organization !== MonsterOrganizationType.Retainer) && (x.monster.role.organization !== MonsterOrganizationType.Solo))
			// A monster worth more than a whole group's budget can't be placed sensibly
			.filter(x => (x.monster.encounterValue > 0) && (x.monster.encounterValue <= heroValue * 2))
			.filter(x => (params.keywords.length === 0) || params.keywords.some(k => x.monster.keywords.includes(k)))
			.filter(x => (x.monster.level >= minLevel) && (x.monster.level <= params.maxLevel));

		// If nothing is at the heroes' level, allow weaker monsters rather than generating nothing
		let pool = eligible(params.heroLevel);
		if (pool.length === 0) {
			pool = eligible(1);
		}
		if (pool.length === 0) {
			return;
		}

		// Without keywords, pick one monster group as a theme so the encounter hangs together
		if (params.keywords.length === 0) {
			const themes = Collections.distinct(pool.map(x => x.groupID), id => id)
				.filter(id => pool.filter(x => x.groupID === id).length >= 3);
			if (themes.length > 0) {
				const theme = Collections.draw(themes, rng);
				pool = pool.filter(x => x.groupID === theme);
			}
		}

		const target = params.minStrength + Math.floor(rng() * (Math.max(params.maxStrength - params.minStrength, 0) + 1));
		const statBlocks = new Set(encounter.groups.flatMap(g => g.slots).map(s => s.monsterID));
		let hasLeader = encounter.groups.flatMap(g => g.slots).some(s => SourcebookLogic.getMonster(sourcebooks, s.monsterID)?.role.organization === MonsterOrganizationType.Leader);
		const generated: { group: EncounterGroup, strength: number }[] = [];

		const draw = (budget: number) => {
			const candidates = pool
				.map(x => x.monster)
				.filter(m => m.encounterValue <= budget)
				.filter(m => statBlocks.has(m.id) || (statBlocks.size < 6))
				.filter(m => !hasLeader || (m.role.organization !== MonsterOrganizationType.Leader));
			if (candidates.length === 0) {
				return null;
			}

			// Lean towards stat blocks we haven't used yet, for variety
			const unused = candidates.filter(m => !statBlocks.has(m.id));
			return Collections.draw(((unused.length > 0) && (rng() < 0.6)) ? unused : candidates, rng);
		};

		const add = (entry: { group: EncounterGroup, strength: number }, monster: Monster) => {
			const existing = entry.group.slots.find(s => s.monsterID === monster.id);
			if (existing) {
				existing.count += 1;
			} else {
				// An empty slot: the monster copies are made when the encounter is started
				entry.group.slots.push(FactoryLogic.createEncounterSlot(monster.id));
			}
			entry.strength += monster.encounterValue;
			statBlocks.add(monster.id);
			if (monster.role.organization === MonsterOrganizationType.Leader) {
				hasLeader = true;
			}
		};

		for (let guard = 0; guard < 50; guard++) {
			const remaining = target - strength();
			const room = params.maxStrength - strength();
			if (remaining <= 0) {
				break;
			}

			if ((remaining < heroValue) && (generated.length > 0)) {
				// Too little left for a group of its own; top up the weakest group instead
				const weakest = [ ...generated ].sort((a, b) => a.strength - b.strength)[0];
				const monster = draw(Math.min((heroValue * 2) - weakest.strength, room));
				if (monster) {
					add(weakest, monster);
					continue;
				}
				// Every group is full, so fall through and start a small one
			}

			// Each group is worth between one and two heroes, as the rules recommend
			const cheapest = Math.min(...pool.map(x => x.monster.encounterValue));
			const groupBudget = Math.max(Math.min(heroValue + Math.floor(rng() * (heroValue + 1)), Math.max(remaining, heroValue), room), Math.min(cheapest, room));
			const entry = { group: FactoryLogic.createEncounterGroup(), strength: 0 };
			for (;;) {
				const monster = draw(groupBudget - entry.strength);
				if (!monster) {
					break;
				}
				add(entry, monster);
			}

			if (entry.group.slots.length === 0) {
				// Nothing fits what's left; the encounter is as close to the target as it can get
				break;
			}

			encounter.groups.push(entry.group);
			generated.push(entry);
		}
	};
}
