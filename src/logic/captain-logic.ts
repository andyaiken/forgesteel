import { Encounter, EncounterSlot } from '@/models/encounter';
import { Ability } from '@/models/ability';
import { AbilityDistanceType } from '@/enums/ability-distance-type';
import { AbilityKeyword } from '@/enums/ability-keyword';
import { CaptainBonus } from '@/models/captain-bonus';
import { CaptainBonusType } from '@/enums/captain-bonus-type';
import { CreatureLogic } from '@/logic/creature-logic';
import { FactoryLogic } from '@/logic/factory-logic';
import { FeatureType } from '@/enums/feature-type';
import { Hero } from '@/models/hero';
import { Monster } from '@/models/monster';
import { RollState } from '@/enums/roll-state';
import { Utils } from '@/utils/utils';

export class CaptainLogic {
	// The types whose bonus is a number
	static hasValue = (type: CaptainBonusType) => {
		return ![ CaptainBonusType.Edge, CaptainBonusType.DoubleEdge, CaptainBonusType.Text ].includes(type);
	};

	// Reads a 'With Captain' line (as written in a stat block, eg '+4 bonus to Stamina') as a bonus
	static parse = (text: string): CaptainBonus | null => {
		const str = (text || '').trim();
		if (!str) {
			return null;
		}

		const lower = str.toLowerCase();
		const match = lower.match(/\+\s*(\d+)/);
		const value = match ? parseInt(match[1]) : 0;

		if (lower.includes('double edge')) {
			return FactoryLogic.createCaptainBonus(CaptainBonusType.DoubleEdge);
		}
		if (/\bedge\b/.test(lower) && lower.includes('strike')) {
			return FactoryLogic.createCaptainBonus(CaptainBonusType.Edge);
		}

		if (value > 0) {
			if (lower.includes('forced movement')) {
				return FactoryLogic.createCaptainBonus(CaptainBonusType.ForcedMovement, value);
			}
			if (lower.includes('stamina')) {
				return FactoryLogic.createCaptainBonus(CaptainBonusType.Stamina, value);
			}
			if (lower.includes('speed')) {
				return FactoryLogic.createCaptainBonus(CaptainBonusType.Speed, value);
			}
			if (lower.includes('ranged distance')) {
				return FactoryLogic.createCaptainBonus(CaptainBonusType.RangedDistance, value);
			}
			if (lower.includes('melee distance')) {
				return FactoryLogic.createCaptainBonus(CaptainBonusType.MeleeDistance, value);
			}
			if (lower.includes('strike') && lower.includes('damage')) {
				return FactoryLogic.createCaptainBonus(CaptainBonusType.StrikeDamage, value);
			}
			if (/^\+\s*\d+\s+bonus\s+to\s+strikes$/.test(lower)) {
				return FactoryLogic.createCaptainBonus(CaptainBonusType.StrikeRoll, value);
			}
		}

		return FactoryLogic.createCaptainBonus(CaptainBonusType.Text, 0, str);
	};

	static format = (bonus: CaptainBonus) => {
		switch (bonus.type) {
			case CaptainBonusType.Stamina:
				return `+${bonus.value} bonus to Stamina`;
			case CaptainBonusType.Speed:
				return `+${bonus.value} bonus to speed`;
			case CaptainBonusType.StrikeDamage:
				return `+${bonus.value} damage bonus to strikes`;
			case CaptainBonusType.StrikeRoll:
				return `+${bonus.value} bonus to strikes`;
			case CaptainBonusType.Edge:
				return 'Gain an edge on strikes';
			case CaptainBonusType.DoubleEdge:
				return 'Gain a double edge on strikes';
			case CaptainBonusType.MeleeDistance:
				return `+${bonus.value} bonus to melee distance`;
			case CaptainBonusType.RangedDistance:
				return `+${bonus.value} bonus to ranged distance`;
			case CaptainBonusType.ForcedMovement:
				return `+${bonus.value} bonus to forced movement distance`;
			case CaptainBonusType.Text:
				return bonus.text;
		}
	};

	// Whether the squad this monster is in has a captain
	static hasCaptain = (slots: EncounterSlot[], monster: Monster) => {
		const slot = slots.find(s => s.monsters.some(m => m.id === monster.id));
		return !!slot && !!slot.state.captainID && !!monster.withCaptain;
	};

	// Whether the squad this monster is in, in any of these encounters, has a captain
	static hasCaptainInEncounters = (encounters: Encounter[], monster: Monster) => {
		return CaptainLogic.hasCaptain(encounters.flatMap(e => e.groups).flatMap(g => g.slots), monster);
	};

	// The monster as it acts in these encounters: with its captain bonus applied, if its squad has a captain
	static getActingMonster = (encounters: Encounter[], monster: Monster) => {
		return CaptainLogic.hasCaptainInEncounters(encounters, monster) ? CaptainLogic.applyBonus(monster) : monster;
	};

	// The roll state a creature's ability starts at, when it's used in these encounters
	static getStartingRollState = (encounters: Encounter[], creature: Hero | Monster, ability: Ability) => {
		if (CreatureLogic.isMonster(creature) && CaptainLogic.hasCaptainInEncounters(encounters, creature)) {
			return CaptainLogic.getRollState(creature, ability);
		}
		return RollState.Standard;
	};

	static getStaminaBonus = (monster: Monster) => {
		return (monster.withCaptain && (monster.withCaptain.type === CaptainBonusType.Stamina)) ? monster.withCaptain.value : 0;
	};

	// The roll state a strike starts at, for a minion with a captain
	static getRollState = (monster: Monster, ability: Ability) => {
		if (!monster.withCaptain || !CaptainLogic.isStrike(ability)) {
			return RollState.Standard;
		}

		switch (monster.withCaptain.type) {
			case CaptainBonusType.Edge:
				return RollState.Edge;
			case CaptainBonusType.DoubleEdge:
				return RollState.DoubleEdge;
		}

		return RollState.Standard;
	};

	static isStrike = (ability: Ability) => {
		return ability.keywords.includes(AbilityKeyword.Strike);
	};

	/**
	 * A copy of the monster as it is while its squad has a captain, for display:
	 * its captain bonus is added to its Stamina, speed, free strike, and the abilities it affects.
	 * Edges can't be written into the stat block, so they're applied when a strike is rolled (see getRollState).
	 */
	static applyBonus = (monster: Monster): Monster => {
		const copy = Utils.copy(monster);
		const bonus = copy.withCaptain;
		if (!bonus) {
			return copy;
		}

		const abilities = copy.features
			.filter(f => f.type === FeatureType.Ability)
			.map(f => f.data.ability);
		const strikes = abilities.filter(CaptainLogic.isStrike);

		const forEachTier = (list: Ability[], fn: (text: string) => string) => {
			list.forEach(a => {
				a.sections.forEach(s => {
					if (s.type === 'roll') {
						s.roll.tier1 = fn(s.roll.tier1);
						s.roll.tier2 = fn(s.roll.tier2);
						s.roll.tier3 = fn(s.roll.tier3);
					}
				});
			});
		};

		const addDistance = (type: AbilityDistanceType) => {
			abilities.forEach(a => {
				a.distance
					.filter(d => d.type === type)
					.forEach(d => d.value += bonus.value);
			});
		};

		switch (bonus.type) {
			case CaptainBonusType.Stamina:
				copy.stamina += bonus.value;
				break;
			case CaptainBonusType.Speed:
				copy.speed.value += bonus.value;
				break;
			case CaptainBonusType.StrikeDamage:
				copy.freeStrikeDamage += bonus.value;
				forEachTier(strikes, text => CaptainLogic.addToDamage(text, bonus.value));
				break;
			case CaptainBonusType.StrikeRoll:
				strikes.forEach(a => {
					a.sections.forEach(s => {
						if (s.type === 'roll') {
							s.roll.bonus += bonus.value;
						}
					});
				});
				break;
			case CaptainBonusType.MeleeDistance:
				addDistance(AbilityDistanceType.Melee);
				break;
			case CaptainBonusType.RangedDistance:
				addDistance(AbilityDistanceType.Ranged);
				break;
			case CaptainBonusType.ForcedMovement:
				forEachTier(abilities, text => CaptainLogic.addToForcedMovement(text, bonus.value));
				break;
		}

		return copy;
	};

	// Adds to the first amount of damage in a tier's effect (eg '5 fire damage; push 2' becomes '7 fire damage; push 2')
	static addToDamage = (text: string, value: number) => {
		return text.replace(/\b(\d+)(\s+(?:[a-z]+\s+)?damage\b)/i, (_match, n: string, rest: string) => `${parseInt(n) + value}${rest}`);
	};

	// Adds to each push, pull, or slide in a tier's effect
	static addToForcedMovement = (text: string, value: number) => {
		return text.replace(/\b(push|pull|slide)\s+(\d+)/gi, (_match, kind: string, n: string) => `${kind} ${parseInt(n) + value}`);
	};
}
