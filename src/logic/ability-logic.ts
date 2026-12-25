import { Ability, AbilityDistance } from '@/models/ability';
import { AbilityDistanceType } from '@/enums/ability-distance-type';
import { AbilityKeyword } from '@/enums/ability-keyword';
import { AbilityUsage } from '@/enums/ability-usage';
import { Characteristic } from '@/enums/characteristic';
import { Collections } from '@/utils/collections';
import { ConditionType } from '@/enums/condition-type';
import { CreatureLogic } from '@/logic/creature-logic';
import { DamageType } from '@/enums/damage-type';
import { FeatureType } from '@/enums/feature-type';
import { FormatLogic } from '@/logic/format-logic';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { KitArmor } from '@/enums/kit-armor';
import { KitWeapon } from '@/enums/kit-weapon';
import { Monster } from '@/models/monster';
import { MonsterLogic } from '@/logic/monster-logic';
import { PowerRoll } from '@/models/power-roll';
import { Utils } from '@/utils/utils';

export class AbilityLogic {
	static getAllKeywords = () => {
		return [
			AbilityKeyword.Animal,
			AbilityKeyword.Animapathy,
			AbilityKeyword.Area,
			AbilityKeyword.Arms,
			AbilityKeyword.Charge,
			AbilityKeyword.Chronopathy,
			AbilityKeyword.Cryokinesis,
			AbilityKeyword.Earth,
			AbilityKeyword.Feet,
			AbilityKeyword.Fire,
			AbilityKeyword.Green,
			AbilityKeyword.Hands,
			AbilityKeyword.Head,
			AbilityKeyword.Implement,
			AbilityKeyword.Magic,
			AbilityKeyword.Melee,
			AbilityKeyword.Metamorphosis,
			AbilityKeyword.Neck,
			AbilityKeyword.Oil,
			AbilityKeyword.Orb,
			AbilityKeyword.Performance,
			AbilityKeyword.Persistent,
			AbilityKeyword.Potion,
			AbilityKeyword.Psionic,
			AbilityKeyword.Pyrokinesis,
			AbilityKeyword.Ranged,
			AbilityKeyword.Resistance,
			AbilityKeyword.Resopathy,
			AbilityKeyword.Ring,
			AbilityKeyword.Rot,
			AbilityKeyword.Scroll,
			AbilityKeyword.Strike,
			AbilityKeyword.Telekinesis,
			AbilityKeyword.Telepathy,
			AbilityKeyword.Void,
			AbilityKeyword.Waist,
			AbilityKeyword.Wand,
			AbilityKeyword.Weapon,
			KitArmor.Heavy,
			KitArmor.Light,
			KitArmor.Medium,
			KitArmor.Shield,
			KitWeapon.Bow,
			KitWeapon.Ensnaring,
			KitWeapon.Heavy,
			KitWeapon.Light,
			KitWeapon.Medium,
			KitWeapon.Polearm,
			KitWeapon.Unarmed,
			KitWeapon.Whip
		].sort();
	};

	static getTargets = () => {
		return Collections.sort([
			'Self',
			'Each creature and object in the area',
			'Each creature in the area',
			'Each enemy in the area',
			'Each ally in the area',
			'One creature or object',
			'One creature',
			'One enemy',
			'One ally',
			'Two creatures or objects',
			'Two creatures',
			'Two enemies',
			'Two allies',
			'One creature or object per minion',
			'One creature per minion'
		], a => a);
	};

	static getPanelWidth = (ability: Ability) => {
		const descLength = Math.round(ability.description.split(' ').length / 10);
		const textLength = Collections.sum(ability.sections.filter(s => s.type === 'text'), s => Math.round(s.text.split(' ').length / 10));
		const fieldLength = Collections.sum(ability.sections.filter(s => s.type === 'field'), s => Math.round(s.effect.split(' ').length / 10));
		const rollLength = ability.sections.filter(s => s.type === 'roll').length * 6;

		const length = descLength + textLength + fieldLength + rollLength;
		return Math.max(1, Math.round(length / 12));
	};

	static getKeywords = (ability: Ability, hero?: Hero) => {
		let keywords = [ ...ability.keywords ];

		if (hero) {
			HeroLogic.getFeatures(hero)
				.map(f => f.feature)
				.filter(f => f.type === FeatureType.AbilityKeyword)
				.filter(f => f.data.keywords.every(kw => keywords.includes(kw)))
				.forEach(f => {
					f.data.toRemove.forEach(ak => keywords = keywords.filter(k => k !== ak));
					f.data.toAdd.forEach(ak => keywords.push(ak));
				});
		}

		return keywords;
	};

	/**
	 * A short lowercase word for the kind of action an ability is, used to pick its colour
	 * (main, maneuver, trigger, move, villain, champion, perform); empty for no action.
	 */
	static getUsageMonogram = (ability: Ability, hero?: Hero) => {
		if (AbilityLogic.getKeywords(ability, hero).includes(AbilityKeyword.Performance)) {
			return 'perform';
		}

		switch (ability.type.usage) {
			case AbilityUsage.MainAction:
				return 'main';
			case AbilityUsage.Maneuver:
				return 'maneuver';
			case AbilityUsage.Trigger:
				return 'trigger';
			case AbilityUsage.Move:
				return 'move';
			case AbilityUsage.VillainAction:
				return 'villain';
			case AbilityUsage.ChampionAction:
				return 'champion';
		}

		return '';
	};

	static getDistance = (distance: AbilityDistance, ability?: Ability, hero?: Hero) => {
		if (distance.type === AbilityDistanceType.Self) {
			if (distance.qualifier) {
				return `Self (${distance.qualifier})`;
			} else {
				return 'Self';
			}
		}

		if (distance.type === AbilityDistanceType.Summoner) {
			if (hero) {
				return `Summoner Range (${5 + HeroLogic.getCharacteristic(hero, Characteristic.Reason)})`;
			}

			return 'Summoner Range';
		}

		if (distance.type === AbilityDistanceType.Special) {
			return distance.special || 'Special';
		}

		let bonus = 0;
		if (hero && ability) {
			const abilityCopy = Utils.copy(ability);
			switch (distance.type) {
				case AbilityDistanceType.Melee:
					// The ability if being used as Melee
					// Make sure the ability does not also have the Ranged keyword
					abilityCopy.keywords = abilityCopy.keywords.filter(kw => kw !== AbilityKeyword.Ranged);
					break;
				case AbilityDistanceType.Ranged:
					// The ability if being used as Ranged
					// Make sure the ability does not also have the Melee keyword
					abilityCopy.keywords = abilityCopy.keywords.filter(kw => kw !== AbilityKeyword.Melee);
					break;
			}
			bonus = HeroLogic.getDistanceBonus(hero, abilityCopy);
		}

		const sections: string[] = [];
		switch (distance.type) {
			case AbilityDistanceType.Melee:
			case AbilityDistanceType.Ranged:
				sections.push(`${distance.type} ${distance.value + bonus}`);
				break;
			case AbilityDistanceType.Line:
				sections.push(`${Math.max(distance.value, distance.value2)} x ${Math.min(distance.value, distance.value2)} ${distance.type}`);
				break;
			case AbilityDistanceType.Burst:
			case AbilityDistanceType.Cube:
				sections.push(`${distance.value} ${distance.type}`);
				break;
			default:
				sections.push(`${distance.type} ${distance.value}`);
				break;
		}
		if (distance.within > 0) {
			sections.push(`within ${distance.within + bonus}`);
		}
		if (distance.qualifier) {
			sections.push(`(${distance.qualifier})`);
		}
		return sections.filter(x => !!x).join(' ');
	};

	static getDistanceCreature = (distance: AbilityDistance, ability?: Ability, creature?: Hero | Monster) => {
		if (CreatureLogic.isMonster(creature)) {
			return AbilityLogic.getDistance(distance, ability, undefined);
		} else {
			return AbilityLogic.getDistance(distance, ability, creature);
		}
	};

	/**
	 * Whether using this ability takes the creature's triggered action for the round:
	 * a triggered action does, but a free triggered action costs nothing.
	 */
	static usesReaction = (ability: Ability) => {
		return (ability.type.usage === AbilityUsage.Trigger) && !ability.type.free;
	};

	static usesDamage = (ability: Ability) => {
		return ability.sections
			.filter(s => s.type === 'roll')
			.flatMap(s => [ s.roll.tier1, s.roll.tier2, s.roll.tier3 ])
			.some(tier => tier.includes('damage') || tier.includes('dmg'));
	};

	static usesPotency = (powerRoll: PowerRoll) => {
		const match = (tier: string) => {
			// As it's written in an ability ('M < [weak]'), or without the brackets
			return /(<|>|=)\s*[[({]?(weak|average|avg|strong)/i.test(tier);
		};

		return [ powerRoll.tier1, powerRoll.tier2, powerRoll.tier3 ].some(tier => match(tier));
	};

	static getPowerRollBonusValue = (ability: Ability, creature: Hero | Monster | undefined): number => {
		const rollCharacteristics = this.getPowerRollCharacteristics(ability, creature);
		if (rollCharacteristics.length) {
			return Math.max(...rollCharacteristics
				.map(c => CreatureLogic.getCharacteristic(creature, c)));
		}

		// A roll with no characteristic states its bonus directly - that's how most monster abilities are written
		const rollSection = ability.sections.find(s => s.type === 'roll');
		if (rollSection?.roll.bonus) {
			return rollSection.roll.bonus;
		}

		// Where a monster doesn't state one, its power roll bonus is its highest characteristic
		if (CreatureLogic.isMonster(creature)) {
			return Math.max(...Object.values(Characteristic)
				.map(c => CreatureLogic.getCharacteristic(creature, c)));
		}

		// Otherwise infer the bonus from the potency values, which match it on a well-formed stat block
		let rollPowerAmount = 2;// echelon 1 always at least 2
		if (rollSection) {
			[ rollSection.roll.tier1, rollSection.roll.tier2, rollSection.roll.tier3 ].forEach(tier => {
				const potency = tier.match(/[MmAaRrIiPp]\s*<\s*(\d)/);
				if (potency && potency[1]) {
					rollPowerAmount = Math.max(rollPowerAmount, Number.parseInt(potency[1]));
				}
			});
		}
		return rollPowerAmount;
	};

	static getPowerRollCharacteristics = (ability: Ability, creature: Hero | Monster | undefined): Characteristic[] => {
		const rollSections = ability.sections.filter(s => s.type === 'roll');
		if (rollSections.length) {
			const rollSection = rollSections[0];
			let rollCharacteristics = rollSection.roll.characteristic;
			// Specific check for Grab/Knockback + Psionic Martial Arts override
			if (CreatureLogic.isHero(creature)
				&& ([ 'grab', 'knockback' ].includes(ability.id))
				&& HeroLogic.getFeatures(creature as Hero).find(f => f.feature.id === 'null-1-8')) { // Psionic Martial Arts id
				rollCharacteristics = [ Characteristic.Intuition ];
			}
			return rollCharacteristics;
		}
		return [];
	};

	// The ways a characteristic can be written in ability text: in full, abbreviated, or HC for the highest characteristic
	static characteristicPattern = 'might|agility|reason|intuition|presence|hc|m|a|r|i|p';

	// Parses a token such as 'm', 'might,', '2m', '2might', or 'hc' (an attached multiplier collapsed by the caller)
	// into the characteristic(s) it refers to, with an optional leading multiplier (defaults to x1);
	// where a token refers to more than one characteristic (HC), the highest of them is used
	static getCharacteristicReference = (token: string) => {
		const match = token.trim().replace(/,$/, '').match(new RegExp(`^(\\d+)?(${AbilityLogic.characteristicPattern})$`, 'i'));
		if (!match) {
			return null;
		}

		let characteristics = [ Characteristic.Might ];
		switch (match[2].toLowerCase()) {
			case 'agility':
			case 'a':
				characteristics = [ Characteristic.Agility ];
				break;
			case 'reason':
			case 'r':
				characteristics = [ Characteristic.Reason ];
				break;
			case 'intuition':
			case 'i':
				characteristics = [ Characteristic.Intuition ];
				break;
			case 'presence':
			case 'p':
				characteristics = [ Characteristic.Presence ];
				break;
			case 'hc':
				characteristics = [ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ];
				break;
		}

		return {
			characteristics: characteristics,
			multiplier: match[1] ? parseInt(match[1]) : 1
		};
	};

	static isDamageSection = (section: string) => {
		const text = section.trim().toLowerCase();
		if (!/(damage|dmg)$/.test(text)) {
			return false;
		}

		return new RegExp(`^([+-]|\\d|(${AbilityLogic.characteristicPattern})\\s*([<>,+]|or\\b|damage$|dmg$))`).test(text);
	};

	// Splits a damage section that lists several separate amounts of damage (eg '3 acid damage, 3 lightning damage')
	// into its individual damage expressions, each with the text that separates it from the next one;
	// anything else (including a single expression such as '3 + M, R, I, or P damage') is returned as a single part
	static getDamageParts = (section: string) => {
		const matches = [ ...section.matchAll(/(.*?\b(?:damage|dmg))(\s*,\s*(?:(?:and|plus)\s+)?|\s+(?:and|plus)\s+|$)/gi) ];
		const parts = matches.map(m => ({ text: m[1], separator: m[2] }));

		const isList = (parts.length > 1)
			&& (matches.map(m => m[0]).join('') === section)
			&& parts.every(p => AbilityLogic.isDamageSection(p.text));

		return isList ? parts : [ { text: section, separator: '' } ];
	};

	static getTierEffect = (value: string, tier: number, ability: Ability, distance: AbilityDistanceType | undefined, hero: Hero | undefined) => {
		const keywords = AbilityLogic.getKeywords(ability, hero);

		// Tokenizes a single 'damage'-ending section into its value / dice / damage type(s), without any
		// kit or feature bonus (that's only ever applied once, to the primary damage section - see below)
		const parseDamageTokens = (section: string) => {
			let value = 0;
			let sign = '+';
			const dice: string[] = [];
			const characteristics: { characteristic: Characteristic; multiplier: number }[] = [];
			const types: string[] = [];

			// Collapse 'N x Characteristic' / 'N × Characteristic' into a single 'NCharacteristic' token,
			// so (for example) '2 x Might' and '2Might' are both recognized as a x2 characteristic multiplier below
			const tokenSource = section
				.toLowerCase()
				.replace(new RegExp(`(\\d+)\\s*(?:x|×|\\*)\\s*(${AbilityLogic.characteristicPattern})\\b`, 'g'), '$1$2');

			tokenSource.split(/\s+/).forEach(token => {
				const charRef = AbilityLogic.getCharacteristicReference(token);

				if ((token === 'damage') || (token === 'dmg')) {
					// Damage; ignore
				} else if (token === 'or') {
					// Ignore
				} else if (/\d+d\d+/.test(token)) {
					dice.push(token);
				} else if (charRef) {
					charRef.characteristics.forEach(ch => characteristics.push({ characteristic: ch, multiplier: charRef.multiplier }));
				} else if (!isNaN(parseInt(token))) {
					value += parseInt(token);
				} else if ((token === '+') || (token === '-')) {
					sign = token;
				} else {
					types.push(token);
				}
			});

			const charValues = characteristics.map(c => (hero ? HeroLogic.getCharacteristic(hero, c.characteristic) : 0) * c.multiplier);
			const maxCharValue = Collections.max(charValues, n => n) || 0;
			const total = sign === '+' ? value + maxCharValue : value - maxCharValue;

			return { total: total, dice: dice, types: types };
		};

		const sections = value.split(';').map(section => section.trim());

		// Additional damage sections later in the same tier text get folded into the primary (first) damage
		// section when they don't introduce a conflicting damage type (eg an untyped '+4 damage' bonus, or a
		// repeated '+4 fire damage' clause) - their indices are recorded here so they're dropped from the output
		const mergedIndices = new Set<number>();

		const results = sections.map((section, n) => {
			if (hero && (n === 0) && AbilityLogic.isDamageSection(section)) {
				let isMelee = keywords.includes(AbilityKeyword.Melee) && keywords.includes(AbilityKeyword.Weapon);
				let isRanged = keywords.includes(AbilityKeyword.Ranged) && keywords.includes(AbilityKeyword.Weapon);
				if (distance) {
					isMelee = (distance === AbilityDistanceType.Melee) && keywords.includes(AbilityKeyword.Weapon);
					isRanged = (distance === AbilityDistanceType.Ranged) && keywords.includes(AbilityKeyword.Weapon);
				}

				let bonus = 0;
				if (isMelee !== isRanged) {
					const kitBonus = HeroLogic.getKitDamageBonus(hero, isMelee ? 'melee' : 'ranged');
					if (kitBonus) {
						switch (tier) {
							case 1:
								bonus += kitBonus.tier1;
								break;
							case 2:
								bonus += kitBonus.tier2;
								break;
							case 3:
								bonus += kitBonus.tier3;
								break;
						}
					}
				}

				// Untyped feature bonuses add to the primary damage; typed ones (eg +1 psychic damage) are handled below
				const dmgFeatures = HeroLogic.getFeatureDamageBonuses(hero, ability, distance);
				const typedFeatures = dmgFeatures.filter(x => !!x.type && (x.type !== DamageType.Damage));
				bonus += Collections.sum(dmgFeatures.filter(x => !typedFeatures.includes(x)), x => x.value);
				bonus += HeroLogic.getRolledDamageBonus(hero);

				// The section may list several separate amounts of damage (eg '3 acid damage, 3 lightning damage');
				// the bonus only applies to the first (primary) one
				const parts = AbilityLogic.getDamageParts(section).map(part => ({ ...parseDamageTokens(part.text), separator: part.separator }));
				parts[0].total += bonus;

				// A typed bonus adds to an amount that already deals only that type of damage; otherwise it's listed separately
				typedFeatures.forEach(feature => {
					const type = feature.type.toLowerCase();
					const target = parts.find(p => (p.types.length === 1) && (p.types[0] === type));
					if (target) {
						target.total += feature.value;
					} else {
						parts[parts.length - 1].separator = ', ';
						parts.push({ total: feature.value, dice: [], types: [ type ], separator: '' });
					}
				});

				for (let m = n + 1; m < sections.length; m++) {
					if (AbilityLogic.isDamageSection(sections[m])) {
						const extra = parseDamageTokens(sections[m]);
						const target = (extra.types.length === 0) ? parts[0] : parts.find(p => (p.types.length === extra.types.length) && extra.types.every(t => p.types.includes(t)));
						if (target) {
							target.total += extra.total;
							target.dice.push(...extra.dice);
							mergedIndices.add(m);
						}
					}
				}

				return parts.map(part => {
					let totalDisplay: number | string = part.total;
					if (part.dice.length > 0) {
						totalDisplay = `${part.dice.join(' + ')} + ${part.total}`;
					}

					const damage = [ part.types.join(' or '), 'damage' ].filter(s => s).join(' ');

					return `${totalDisplay} ${damage}${part.separator}`;
				}).join('');
			}

			if (mergedIndices.has(n)) {
				return null;
			}

			return AbilityLogic.getTextEffect(section, hero);
		});

		return results.filter((s): s is string => s !== null).join('; ');
	};

	static getTierEffectRetainer = (value: string, tier: number, ability: Ability, retainer: Monster | undefined) => {
		// Tokenizes a single 'damage'-ending section into its flat value and damage type(s), without any
		// signature bonus (that's only ever applied once, to the primary damage section - see below)
		const parseDamageTokens = (section: string) => {
			let value = 0;
			const types: string[] = [];

			section.toLowerCase().split(/\s+/).forEach(token => {
				const charRef = AbilityLogic.getCharacteristicReference(token);

				if ((token === 'damage') || (token === 'dmg')) {
					// Damage; ignore
				} else if (token === 'or' || token === '+') {
					// Ignore
				} else if (charRef) {
					value += retainer ? Math.max(...charRef.characteristics.map(ch => CreatureLogic.getCharacteristic(retainer, ch))) * charRef.multiplier : 0;
				} else if (!isNaN(parseInt(token))) {
					value += parseInt(token);
				} else {
					types.push(token);
				}
			});

			return { value: value, types: types };
		};

		const sections = value.split(';').map(section => section.trim());

		// Additional damage sections later in the same tier text get folded into the primary (first) damage
		// section when they don't introduce a conflicting damage type (eg an untyped '+4 damage' bonus, or a
		// repeated '+4 fire damage' clause) - their indices are recorded here so they're dropped from the output
		const mergedIndices = new Set<number>();

		const results = sections.map((section, n) => {
			if (retainer && (n === 0) && AbilityLogic.isDamageSection(section)) {
				let bonus = 0;

				const isSignature = (ability.cost === 'signature');
				const signatureBonus = MonsterLogic.getSignatureDamageBonus(retainer);

				if (isSignature && signatureBonus) {
					switch (tier) {
						case 1:
							bonus += signatureBonus.tier1;
							break;
						case 2:
							bonus += signatureBonus.tier2;
							break;
						case 3:
							bonus += signatureBonus.tier3;
							break;
					}
				}

				// The section may list several separate amounts of damage (eg '3 acid damage, 3 lightning damage');
				// the signature bonus only applies to the first (primary) one
				const parts = AbilityLogic.getDamageParts(section).map(part => ({ ...parseDamageTokens(part.text), separator: part.separator }));
				parts[0].value += bonus;

				for (let m = n + 1; m < sections.length; m++) {
					if (AbilityLogic.isDamageSection(sections[m])) {
						const extra = parseDamageTokens(sections[m]);
						const target = (extra.types.length === 0) ? parts[0] : parts.find(p => (p.types.length === extra.types.length) && extra.types.every(t => p.types.includes(t)));
						if (target) {
							target.value += extra.value;
							mergedIndices.add(m);
						}
					}
				}

				return parts.map(part => {
					const damage = [ part.types.sort().join(' or '), 'damage' ].filter(s => s).join(' ');

					return `${part.value} ${damage}${part.separator}`;
				}).join('');
			}

			if (mergedIndices.has(n)) {
				return null;
			}

			return AbilityLogic.getTextEffect(section, undefined);
		});

		return results.filter((s): s is string => s !== null).join('; ');
	};

	static getTierEffectCreature = (value: string, tier: number, ability: Ability, distance: AbilityDistanceType | undefined, creature: Hero | Monster | undefined): string => {
		if (CreatureLogic.isMonster(creature)) {
			return AbilityLogic.getTierEffectRetainer(value, tier, ability, creature);
		} else {
			return AbilityLogic.getTierEffect(value, tier, ability, distance, creature);
		}
	};

	/**
	 * A tier's effect, once it's been worked out for a hero (see getTierEffect), with surges spent on it:
	 * extra damage is added to the damage it deals, and its potencies are raised.
	 */
	static addSurges = (text: string, damage: number, potency: number) => {
		if (damage > 0) {
			// The first damage it deals: '5 damage', '5 fire damage', '5 fire or lightning damage', '5 cold, fire, or sonic damage', '1d6 + 5 damage';
			// a die alone ('1d6 damage') has it added on. Damage that whoever uses it takes themself ('you take 3 damage') isn't what it deals
			const types = Object.values(DamageType).filter(t => t !== DamageType.Damage).join('|');
			const regex = new RegExp(`(\\d*d\\d+|-?\\d+)(\\s+(?:(?:${types}),?\\s+(?:(?:or|and)\\s+)?)*(?:damage|dmg)\\b)`, 'gi');
			let done = false;
			text = text.replace(regex, (match: string, value: string, rest: string, offset: number, whole: string) => {
				if (done || /\btakes?\s+$/i.test(whole.substring(0, offset))) {
					return match;
				}
				done = true;
				return /d/i.test(value) ? `${value} + ${damage}${rest}` : `${Number(value) + damage}${rest}`;
			});
		}
		if (potency > 0) {
			text = text.replace(/([MARIP]\s*<\s*)(-?\d+)/gi, (_match: string, start: string, value: string) => `${start}${Number(value) + potency}`);
		}
		return text;
	};

	static getTextEffect = (text: string, hero: Hero | undefined) => {
		// Potency: [weak | average | strong]
		if (hero) {
			text = text
				.replace(/<\s*[[({]?weak[\])}]?/gi, `< ${HeroLogic.getPotency(hero, 'weak')}`)
				.replace(/<\s*[[({]?average[\])}]?/gi, `< ${HeroLogic.getPotency(hero, 'average')}`)
				.replace(/<\s*[[({]?avg[\])}]?/gi, `< ${HeroLogic.getPotency(hero, 'average')}`)
				.replace(/<\s*[[({]?strong[\])}]?/gi, `< ${HeroLogic.getPotency(hero, 'strong')}`);
		}

		// Adds a characteristic value to N; if N is a die roll (eg '1d10'), the value is appended to it instead
		const addCharacteristic = (value: string, ch: number) => /d/i.test(value) ? `${value} + ${ch}` : `${Number(value) + ch}`;

		// N + [Characteristic], optionally with a multiplier on the characteristic (eg 'N + 2M' / 'N + 2 x Might')
		if (hero) {
			text = text.replace(new RegExp(`(\\d+)\\s*(?:x|×|\\*)\\s*(${AbilityLogic.characteristicPattern})\\b`, 'gi'), '$1$2');

			const regex = new RegExp(`\\b(\\d*d\\d+|\\d+)\\s*\\+\\s*(\\d*(?:${AbilityLogic.characteristicPattern}))\\b`, 'gi');
			text = text.replace(regex, (match, value, characteristicToken) => {
				const charRef = AbilityLogic.getCharacteristicReference(characteristicToken);
				if (!charRef) {
					return match;
				}

				return addCharacteristic(value, Math.max(...charRef.characteristics.map(ch => HeroLogic.getCharacteristic(hero, ch))) * charRef.multiplier);
			});
		}

		// N + your [Characteristic] score
		if (hero) {
			const regex = /\b(\d*d\d+|\d+)\s*(\+|plus)\s*your\s*(Might|Agility|Reason|Intuition|Presence)\s*score/gi;
			text = text.replace(regex, (_match, value, _plus, characteristic) => {
				let ch = 0;
				switch (characteristic.toLowerCase()) {
					case 'might':
						ch = HeroLogic.getCharacteristic(hero, Characteristic.Might);
						break;
					case 'agility':
						ch = HeroLogic.getCharacteristic(hero, Characteristic.Agility);
						break;
					case 'reason':
						ch = HeroLogic.getCharacteristic(hero, Characteristic.Reason);
						break;
					case 'intuition':
						ch = HeroLogic.getCharacteristic(hero, Characteristic.Intuition);
						break;
					case 'presence':
						ch = HeroLogic.getCharacteristic(hero, Characteristic.Presence);
						break;
				}
				return addCharacteristic(value, ch);
			});
		}

		// Equal to [N times] your [Characteristic(s)] score
		if (hero) {
			const charRegex = /(equal to(?: or (?:greater|less) than)?)[^,.;:]*? your ([^,.;:]*) score/gi;
			[ ...text.matchAll(charRegex) ].forEach(match => {
				const options: number[] = [];
				[
					Characteristic.Might,
					Characteristic.Agility,
					Characteristic.Reason,
					Characteristic.Intuition,
					Characteristic.Presence
				].forEach(ch => {
					if (match[2].toLowerCase() == 'highest characteristic' || match[2].toLowerCase().includes(ch.toLowerCase())) {
						options.push(HeroLogic.getCharacteristic(hero, ch));
					}
				});
				if (options.length > 0) {
					const value = Math.max(...options);

					const dice = FormatLogic.getDice(match[0]);
					const constant = FormatLogic.getConstant(match[0]);
					const multiplier = FormatLogic.getMultiplier(match[0]);

					if (dice) {
						text = text.replace(match[0], `${match[1]} ${dice} + ${constant + (value * multiplier)}`);
					} else {
						text = text.replace(match[0], `${match[1]} ${constant + (value * multiplier)}`);
					}
				}
			});
		}

		// Equal to [N times] your level
		if (hero) {
			const lvlRegex = /equal to[^,.;:]*your level/gi;
			[ ...text.matchAll(lvlRegex) ].map(r => r[0]).forEach(str => {
				const dice = FormatLogic.getDice(str);
				const constant = FormatLogic.getConstant(str);
				const value = hero.class ? hero.class.level : 1;
				const multiplier = FormatLogic.getMultiplier(str);
				if (dice) {
					text = text.replace(str, `equal to ${dice} + ${constant + (value * multiplier)}`);
				} else {
					text = text.replace(str, `equal to ${constant + (value * multiplier)}`);
				}
			});
		}

		// Equal to [N times] your recovery value
		if (hero) {
			const recRegex = /equal to[^,.;:]*your recovery value/gi;
			[ ...text.matchAll(recRegex) ].map(r => r[0]).forEach(str => {
				const dice = FormatLogic.getDice(str);
				const constant = FormatLogic.getConstant(str);
				const value = HeroLogic.getRecoveryValue(hero);
				const multiplier = FormatLogic.getMultiplier(str);
				if (dice) {
					text = text.replace(str, `equal to ${dice} + ${constant + (value * multiplier)}`);
				} else {
					text = text.replace(str, `equal to ${constant + (value * multiplier)}`);
				}
			});
		}

		// Up to [N times] your speed
		if (hero) {
			text = text.replace('a number of squares equal to your speed', 'up to your speed');
			text = text.replace('a number of squares up to your speed', 'up to your speed');
			const speedRegex = /up to[^,.;:]*your speed/gi;
			[ ...text.matchAll(speedRegex) ].map(r => r[0]).forEach(str => {
				const dice = FormatLogic.getDice(str);
				const constant = FormatLogic.getConstant(str);
				const value = HeroLogic.getSpeed(hero).value;
				const multiplier = FormatLogic.getMultiplier(str);
				if (dice) {
					text = text.replace(str, `up to ${dice} + ${constant + (Math.floor(value * multiplier))} squares`);
				} else {
					text = text.replace(str, `up to ${constant + (Math.floor(value * multiplier))} squares`);
				}
			});
		}

		// Handle [pull / push / slide] N, including past / third-person forms (pushed, pushes, pulled, pulls, slides, slid)
		if (hero) {
			const forcedMovementRegex = /(pushed|pushes|push|pulled|pulls|pull|slides|slide|slid)\s+(\d+)/gi;
			text = text.replace(forcedMovementRegex, (_match, verb, value) => {
				const lower = verb.toLowerCase();
				const type = lower.startsWith('push') ? 'push' : lower.startsWith('pull') ? 'pull' : 'slide';
				const bonus = HeroLogic.getForcedMovementBonus(hero, type);
				const total = Number(value) + bonus;
				return `${verb} ${total}`;
			});
		}

		// Potencies
		const potencyRegex = /[MARIP]\s*<\s*\[?(-?\d+|weak|average|avg|strong)\]?,?/gi;
		text = text.replace(potencyRegex, (match: string, _value: string, offset: number, whole: string) => {
			if (whole[offset - 1] === '`') {
				return match;
			}
			const x = match.endsWith(',') ? match.substring(0, match.length - 1) : match;
			return `\`${x}\``;
		});

		// Condition names
		const conditionNames = Object.values(ConditionType).filter(c => (c !== ConditionType.Custom) && (c !== ConditionType.Quick));
		const conditionRegex = new RegExp(`\\b(${conditionNames.join('|')})\\b`, 'gi');
		text = text.replace(conditionRegex, (match: string, name: string, offset: number, whole: string) => {
			if (whole.substring(offset - 2, offset) === '**') {
				return match;
			}
			return `**${name}**`;
		});

		return text;
	};
}
