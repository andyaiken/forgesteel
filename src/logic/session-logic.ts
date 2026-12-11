import { Encounter, EncounterParty } from '@/models/encounter';
import { Collections } from '@/utils/collections';
import { Counter } from '@/models/counter';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { EncounterDifficultyLogic } from '@/logic/encounter-difficulty-logic';
import { EncounterLogic } from '@/logic/encounter-logic';
import { EncounterObjectiveLogic } from '@/logic/encounter-objective-logic';
import { FactionType } from '@/enums/faction-type';
import { FactoryLogic } from '@/logic/factory-logic';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { Monster } from '@/models/monster';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { Montage } from '@/models/montage';
import { Negotiation } from '@/models/negotiation';
import { Options } from '@/models/options';
import { OptionsLogic } from '@/logic/options-logic';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { TacticalMap } from '@/models/tactical-map';
import { Utils } from '@/utils/utils';

export class SessionLogic {
	static startEncounter = (encounter: Encounter, sourcebooks: Sourcebook[], heroes: Hero[], options: Options) => {
		const copy = Utils.copy(encounter);
		copy.id = Utils.guid();
		copy.round = 0;
		if (copy.objective) {
			copy.objective.progress = EncounterObjectiveLogic.createProgress();
		}

		const activeEncounterHeroes = options.party !== ''
			? HeroLogic.getPartyHeroes(heroes, options.party)
			: heroes.filter(h => h.isActive);
		const activeHeroCount = activeEncounterHeroes.length;

		SessionLogic.populateMonsters(copy, sourcebooks, activeHeroCount);

		if (options.party !== '') {
			activeEncounterHeroes
				.forEach(h => {
					h.state.controlledSlots = [];
					HeroLogic.getCompanions(h).forEach(monster => {
						if (!h.state.controlledSlots.some(slot => slot.monsters.some(m => m.name === monster.name))) {
							h.state.controlledSlots.push(FactoryLogic.createEncounterSlotFromMonster(monster));
						}
					});
					copy.heroes.push(h);
				});
		}

		copy.terrain.forEach(slot => {
			const terrain = SourcebookLogic.getTerrains(sourcebooks).find(t => t.id === slot.terrainID);
			if (terrain) {
				const name = terrain.name || 'Unnamed Terrain';
				const count = slot.count;
				for (let n = 1; n <= count; ++n) {
					const terrainCopy = Utils.copy(terrain);
					terrainCopy.id = Utils.guid();
					terrainCopy.name = name;
					slot.terrain.push(terrainCopy);
				}
			}
		});

		return copy;
	};

	/**
	 * Makes the monster copies for each slot of an encounter that is being started.
	 */
	static populateMonsters = (copy: Encounter, sourcebooks: Sourcebook[], activeHeroCount: number) => {
		const monsterInfo: { monsterID: string, monster: Monster, name: string, count: number, added: number }[] = [];
		copy.groups
			.filter(g => {
				const minHeroes = g.minHeroCount || activeHeroCount;
				return activeHeroCount >= minHeroes;
			})
			.flatMap(g => g.slots)
			.forEach(slot => {
				const monster = EncounterLogic.getCustomizedMonster(slot.monsterID, slot.customization, sourcebooks);
				const monsterGroup = SourcebookLogic.getMonsterGroup(sourcebooks, slot.monsterID);
				if (monster && monsterGroup) {
					const count = (slot.count * MonsterLogic.getRoleMultiplier(monster.role.organization)) + slot.customization.minionCountAdjustment;
					const current = monsterInfo.find(info => info.monsterID === slot.monsterID);
					if (current) {
						current.count += count;
					} else {
						monsterInfo.push({
							monsterID: slot.monsterID,
							monster: monster,
							name: MonsterLogic.getMonsterName(monster, monsterGroup),
							count: count,
							added: 0
						});
					}
				}
			});

		copy.groups
			.filter(g => {
				const minHeroes = g.minHeroCount || activeHeroCount;
				return activeHeroCount >= minHeroes;
			})
			.flatMap(g => g.slots)
			.forEach(slot => {
				const info = monsterInfo.find(info => info.monsterID === slot.monsterID);
				if (info) {
					const isMinion = info.monster.role.organization === MonsterOrganizationType.Minion;
					const count = (slot.count * MonsterLogic.getRoleMultiplier(info.monster.role.organization)) + slot.customization.minionCountAdjustment;
					for (let n = 1; n <= count; ++n) {
						const monsterCopy = Utils.copy(info.monster);
						monsterCopy.id = Utils.guid();
						monsterCopy.name = info.count === 1 ? info.name : `${info.name} ${info.added + 1}`;
						if (!isMinion) {
							monsterCopy.state.staminaDamage = slot.customization.staminaDamage;
							monsterCopy.state.staminaTemp = slot.customization.staminaTemp;
							monsterCopy.state.conditions = slot.customization.conditions.map(c => ({ ...c, id: Utils.guid() }));
						}
						slot.monsters.push(monsterCopy);
						info.added += 1;
					}
					if (isMinion) {
						slot.state.staminaDamage = slot.customization.staminaDamage;
						slot.state.conditions = slot.customization.conditions.map(c => ({ ...c, id: Utils.guid() }));
					}
				}
			});

		copy.groups
			.filter(g => {
				const minHeroes = g.minHeroCount || activeHeroCount;
				return activeHeroCount >= minHeroes;
			})
			.forEach(g => {
				const minions = g.slots.filter(s => {
					const info = monsterInfo.find(info => info.monsterID === s.monsterID);
					return info && (info.monster.role.organization === MonsterOrganizationType.Minion);
				});
				const nonMinions = g.slots.filter(s => {
					const info = monsterInfo.find(info => info.monsterID === s.monsterID);
					return info && (info.monster.role.organization !== MonsterOrganizationType.Minion);
				});
				if ((minions.length > 0) && (nonMinions.length > 0)) {
					minions.forEach(s => s.state.captainID = nonMinions[0].monsters[0].id);
				}
			});
	};

	/**
	 * The party actually in a running encounter, counted the way the builder counts a folder of
	 * heroes (a hero with retainers counts as two). Null if no heroes have joined yet.
	 */
	static getPlayingParty = (encounter: Encounter): EncounterParty | null => {
		const playing = encounter.heroes;
		if (playing.length === 0) {
			return null;
		}

		return {
			count: playing.length + playing.filter(h => HeroLogic.getRetainers(h).length > 0).length,
			level: Math.round(Collections.mean(playing, h => h.class ? h.class.level : 1)),
			victories: Math.round(Collections.mean(playing, h => h.state.victories))
		};
	};

	/**
	 * Says whether an encounter that has been started, but not yet begun, was built for a
	 * different party from the heroes now in it - different enough to change its difficulty, or
	 * the level its monsters were picked for. Returns null if it wasn't, or if we can't tell.
	 */
	static getRescaleSuggestion = (encounter: Encounter, sourcebooks: Sourcebook[], options: Options, heroes: Hero[]) => {
		if ((encounter.round > 0) || encounter.initiative || (encounter.heroes.length === 0)) {
			return null;
		}

		const hasEnemies = encounter.groups.some(g => (g.faction === FactionType.Enemy) && g.slots.some(s => s.monsters.length > 0));
		if (!hasEnemies) {
			return null;
		}

		// The party the encounter was built for, as the builder saw it
		const built = OptionsLogic.forEncounter(options, encounter);
		const from: EncounterParty = {
			count: OptionsLogic.getHeroCount(built, heroes),
			level: OptionsLogic.getHeroLevel(built, heroes),
			victories: OptionsLogic.getHeroVictories(built, heroes)
		};

		// The heroes actually in the fight
		const to = SessionLogic.getPlayingParty(encounter)!;

		// Compare difficulty after the objective's adjustment, as the builder shows it
		const fromAssessment = EncounterDifficultyLogic.assess(encounter, sourcebooks, from);
		const fromStrength = fromAssessment.strength;
		const fromDifficulty = fromAssessment.difficulty;
		const toDifficulty = EncounterDifficultyLogic.assess(encounter, sourcebooks, to).difficulty;

		const rescalable = [ EncounterDifficulty.Trivial, EncounterDifficulty.Easy, EncounterDifficulty.Standard, EncounterDifficulty.Hard, EncounterDifficulty.Extreme ];
		if ((fromStrength <= 0) || !rescalable.includes(fromDifficulty)) {
			return null;
		}

		if ((fromDifficulty === toDifficulty) && (from.level === to.level)) {
			return null;
		}

		return { from: from, to: to, fromDifficulty: fromDifficulty, toDifficulty: toDifficulty };
	};

	/**
	 * Rescales an encounter which has been started but not yet begun, for the party actually
	 * playing it. The monster copies are made again; where a slot keeps some of its monsters,
	 * they keep their IDs, so minis already placed on a map still point at them.
	 */
	static rescaleStartedEncounter = (encounter: Encounter, sourcebooks: Sourcebook[], from: EncounterParty, to: EncounterParty, difficulty: EncounterDifficulty) => {
		const copy = Utils.copy(encounter);

		const oldIDs = new Map<string, string[]>();
		copy.groups.flatMap(g => g.slots).forEach(slot => {
			oldIDs.set(slot.id, slot.monsters.map(m => m.id));
			slot.monsters = [];
		});

		EncounterLogic.rescaleEncounter(copy, sourcebooks, from, to, difficulty);
		copy.party = { count: to.count, level: to.level, victories: to.victories };

		SessionLogic.populateMonsters(copy, sourcebooks, copy.heroes.length);

		copy.groups.flatMap(g => g.slots).forEach(slot => {
			const ids = oldIDs.get(slot.id) || [];
			slot.monsters.forEach((m, n) => {
				if (n < ids.length) {
					m.id = ids[n];
				}
			});
		});

		return copy;
	};

	static startMontage = (montage: Montage) => {
		const copy = Utils.copy(montage);
		copy.id = Utils.guid();

		return copy;
	};

	static startNegotiation = (negotiation: Negotiation) => {
		const copy = Utils.copy(negotiation);
		copy.id = Utils.guid();

		return copy;
	};

	static startMap = (map: TacticalMap) => {
		const copy = Utils.copy(map);
		copy.id = Utils.guid();

		return copy;
	};

	static startCounter = (counter: Counter) => {
		const copy = Utils.copy(counter);
		copy.id = Utils.guid();

		return copy;
	};
}
