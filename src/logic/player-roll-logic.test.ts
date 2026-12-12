import { ChatParticipant, RollSpec } from '@/models/player-chat';
import { describe, expect, test } from 'vitest';
import { AbilityData } from '@/data/ability-data';
import { Characteristic } from '@/enums/characteristic';
import { FactoryLogic } from '@/logic/factory-logic';
import { FeatureHeroicResource } from '@/models/feature';
import { FeatureType } from '@/enums/feature-type';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { RollState } from '@/enums/roll-state';

// Dice that come up with these values, in turn (for ten-sided dice)
const fixed = (...values: number[]) => {
	let n = 0;
	return () => (values[n++ % values.length] - 1) / 10;
};

const power = (...characteristics: Characteristic[]): RollSpec => ({ kind: 'power', characteristics: characteristics, count: 2, sides: 10 });
const save: RollSpec = { kind: 'save', characteristics: [], count: 1, sides: 10 };

const director: ChatParticipant = { id: 'director', name: 'Director' };
const ann: ChatParticipant = { id: 'ann', name: 'Ann', heroName: 'Keth' };
const bob: ChatParticipant = { id: 'bob', name: 'Bob' };

describe('PlayerRollLogic', () => {
	test('describe names the roll', () => {
		expect(PlayerRollLogic.describe(power(Characteristic.Might))).toBe('Power roll + Might');
		expect(PlayerRollLogic.describe(power(Characteristic.Reason, Characteristic.Intuition))).toBe('Power roll + Reason or Intuition');
		expect(PlayerRollLogic.describe(power())).toBe('Power roll');
		expect(PlayerRollLogic.describe(save)).toBe('Saving throw');
		expect(PlayerRollLogic.describe({ kind: 'dice', characteristics: [], count: 2, sides: 6 })).toBe('2d6');
	});

	test('sanitize accepts rolls that can be made, and tidies them', () => {
		expect(PlayerRollLogic.sanitize({ kind: 'power', characteristics: [ 'Intuition', 'Luck', 'Reason', 'Reason' ], count: 9, sides: 4 })).toEqual(power(Characteristic.Reason, Characteristic.Intuition));
		expect(PlayerRollLogic.sanitize({ kind: 'power' })).toEqual(power());
		expect(PlayerRollLogic.sanitize({ kind: 'dice', count: 3, sides: 6 })).toEqual({ kind: 'dice', characteristics: [], count: 3, sides: 6 });
		expect(PlayerRollLogic.sanitize({ kind: 'dice', count: 0, sides: 6 })).toBeNull();
		expect(PlayerRollLogic.sanitize({ kind: 'dice', count: 50, sides: 6 })).toBeNull();
		expect(PlayerRollLogic.sanitize({ kind: 'dice', count: 1, sides: 7 })).toBeNull();
		expect(PlayerRollLogic.sanitize({ kind: 'cheat' })).toBeNull();
		expect(PlayerRollLogic.sanitize(null)).toBeNull();
	});

	test('sanitizeModifier and sanitizeRollState keep within limits', () => {
		expect(PlayerRollLogic.sanitizeModifier(3)).toBe(3);
		expect(PlayerRollLogic.sanitizeModifier(500)).toBe(PlayerRollLogic.MAX_MODIFIER);
		expect(PlayerRollLogic.sanitizeModifier('x')).toBe(0);
		expect(PlayerRollLogic.sanitizeRollState(RollState.Edge)).toBe(RollState.Edge);
		expect(PlayerRollLogic.sanitizeRollState('Super Edge')).toBe(RollState.Standard);
	});

	test('chooseCharacteristic only allows what the roll allows', () => {
		const spec = power(Characteristic.Reason, Characteristic.Intuition);
		expect(PlayerRollLogic.chooseCharacteristic(spec, Characteristic.Intuition)).toBe(Characteristic.Intuition);
		expect(PlayerRollLogic.chooseCharacteristic(spec, Characteristic.Might)).toBe(Characteristic.Reason);
		expect(PlayerRollLogic.chooseCharacteristic(power(), Characteristic.Might)).toBeNull();
		expect(PlayerRollLogic.chooseCharacteristic(save, Characteristic.Might)).toBeNull();
	});

	test('getBestCharacteristic picks what the hero is best at', () => {
		const spec = power(Characteristic.Reason, Characteristic.Intuition);
		expect(PlayerRollLogic.getBestCharacteristic(spec, { Reason: 1, Intuition: 2 })).toBe(Characteristic.Intuition);
		expect(PlayerRollLogic.getBestCharacteristic(spec, { Reason: 2, Intuition: 2 })).toBe(Characteristic.Reason);
		expect(PlayerRollLogic.getBestCharacteristic(spec, null)).toBe(Characteristic.Reason);
		expect(PlayerRollLogic.getBestCharacteristic(power(), { Might: 2 })).toBeNull();
	});

	test('getTier goes by the total, moved by a double edge or bane', () => {
		expect(PlayerRollLogic.getTier(11, RollState.Standard)).toBe(1);
		expect(PlayerRollLogic.getTier(12, RollState.Standard)).toBe(2);
		expect(PlayerRollLogic.getTier(17, RollState.Standard)).toBe(3);
		expect(PlayerRollLogic.getTier(11, RollState.DoubleEdge)).toBe(2);
		expect(PlayerRollLogic.getTier(17, RollState.DoubleBane)).toBe(2);
		expect(PlayerRollLogic.getTier(5, RollState.DoubleBane)).toBe(1);
	});

	test('a power roll adds edges and modifiers, and finds the tier', () => {
		const roll = PlayerRollLogic.roll(power(), null, RollState.Edge, 1, null, fixed(4, 5));
		expect(roll.dice).toEqual([ 4, 5 ]);
		expect(roll.bonuses).toEqual([ { label: 'Edge', value: 2 }, { label: 'Modifier', value: 1 } ]);
		expect(roll.total).toBe(12);
		expect(roll.tier).toBe(2);
		expect(roll.critical).toBe(false);
	});

	test('a power roll of 19 or 20 on the dice is a critical', () => {
		const roll = PlayerRollLogic.roll(power(), null, RollState.Bane, 0, null, fixed(9, 10));
		expect(roll.critical).toBe(true);
		expect(roll.tier).toBe(3);
	});

	test('a power roll records the characteristic chosen, but with no hero adds nothing for it', () => {
		const roll = PlayerRollLogic.roll(power(Characteristic.Reason, Characteristic.Intuition), Characteristic.Intuition, RollState.Standard, 0, null, fixed(3, 3));
		expect(roll.characteristic).toBe(Characteristic.Intuition);
		expect(roll.bonuses).toEqual([]);
		expect(roll.total).toBe(6);
	});

	test('a saving throw succeeds on 6 or more, and ignores edges', () => {
		const pass = PlayerRollLogic.roll(save, null, RollState.DoubleEdge, 0, null, fixed(6));
		expect(pass.success).toBe(true);
		expect(pass.rollState).toBe(RollState.Standard);
		expect(pass.tier).toBeNull();
		const fail = PlayerRollLogic.roll(save, null, RollState.Standard, 0, FactoryLogic.createHero(), fixed(5));
		expect(fail.success).toBe(false);
	});

	test('plain dice are added up', () => {
		const roll = PlayerRollLogic.roll({ kind: 'dice', characteristics: [], count: 3, sides: 6 }, null, RollState.Edge, -1, null, () => 0.99);
		expect(roll.dice).toEqual([ 6, 6, 6 ]);
		expect(roll.total).toBe(17);
		expect(roll.tier).toBeNull();
	});

	test('a request only asks players who are connected, and not the asker', () => {
		const entry = PlayerRollLogic.createRequestEntry(director, power(), RollState.Edge, [ 'ann', 'carl', 'director' ], [ director, ann, bob ]);
		expect(entry?.request?.players.map(p => p.id)).toEqual([ 'ann' ]);
		expect(entry?.request?.rollState).toBe(RollState.Edge);
		expect(entry?.request?.results).toEqual([]);
		expect(entry?.to).toBeNull();
		expect(PlayerRollLogic.createRequestEntry(director, power(), RollState.Standard, [ 'carl' ], [ director, ann, bob ])).toBeNull();
	});

	test('a request for anything but a power roll has no edges or banes', () => {
		const entry = PlayerRollLogic.createRequestEntry(director, save, RollState.Edge, [ 'ann' ], [ director, ann ]);
		expect(entry?.request?.rollState).toBe(RollState.Standard);
	});

	test('results are added to the request, and it stays pending for each player until they answer it', () => {
		const request = PlayerRollLogic.createRequestEntry(director, save, RollState.Standard, [ 'ann', 'bob' ], [ director, ann, bob ])!;
		const requestID = request.request!.id;
		expect(PlayerRollLogic.findPendingEntry([ request ], requestID, 'ann')).toBe(request);

		const answered = PlayerRollLogic.addResult(request, ann, 'Keth', PlayerRollLogic.roll(save, null, RollState.Standard, 0, null));
		expect(answered.id).toBe(request.id);
		expect(answered.request!.results.map(r => [ r.player.id, r.hero ])).toEqual([ [ 'ann', 'Keth' ] ]);
		expect(request.request!.results).toEqual([]);

		const entries = [ answered ];
		expect(PlayerRollLogic.getPending(entries, 'ann')).toEqual([]);
		expect(PlayerRollLogic.getPending(entries, 'bob').map(r => r.id)).toEqual([ requestID ]);
		expect(PlayerRollLogic.getPending(entries, 'carl')).toEqual([]);
		expect(PlayerRollLogic.findPendingEntry(entries, requestID, 'ann')).toBeNull();
		expect(PlayerRollLogic.findPendingEntry(entries, requestID, 'bob')).toBe(answered);
		expect(PlayerRollLogic.hasAnswered(answered.request!, 'ann')).toBe(true);
	});
});

describe('PlayerRollLogic abilities', () => {
	const grab = AbilityData.standardAbilities.find(a => a.id === 'grab')!;
	const charge = AbilityData.standardAbilities.find(a => a.id === 'charge')!;

	test('an ability\'s power roll adds the characteristic it allows, or the one the hero chose for it', () => {
		const hero = FactoryLogic.createHero();
		expect(PlayerRollLogic.getAbilitySpec(grab, hero)?.characteristics).toEqual([ Characteristic.Might ]);
		expect(PlayerRollLogic.getAbilitySpec(charge, hero)).toBeNull();
		expect(PlayerRollLogic.rollAbility(charge, hero, RollState.Standard)).toBeNull();

		hero.abilityCustomizations.push({ abilityID: 'grab', name: 'Bear Hug', description: '', notes: '', costModifier: 0, distanceBonus: 0, damageBonus: 0, characteristic: Characteristic.Agility });
		expect(PlayerRollLogic.getAbilitySpec(grab, hero)?.characteristics).toEqual([ Characteristic.Agility ]);
		const roll = PlayerRollLogic.rollAbility(grab, hero, RollState.Standard, () => 0)!;
		expect(roll.dice).toEqual([ 1, 1 ]);
		expect(roll.characteristic).toBe(Characteristic.Agility);
		expect(roll.tier).toBe(1);

		// In chat it has the name the hero gave it, and says what it did at that tier
		const entry = PlayerRollLogic.createAbilityEntry({ id: 'ann', name: 'Ann' }, grab, hero, roll, [], null, 5);
		expect(entry.ability?.ability.name).toBe('Bear Hug');
		expect(grab.name).toBe('Grab');
		const section = grab.sections.find(s => s.type === 'roll')!;
		expect(PlayerRollLogic.getTierEffect(grab, roll)).toBe(section.roll.tier1);
		expect(entry.ability?.effect).toBe(PlayerRollLogic.getTierEffect(grab, roll, hero));
		expect(PlayerRollLogic.getTierEffect(charge, null)).toBe('');
	});
});

describe('PlayerRollLogic paying for abilities', () => {
	// A hero whose class gives them a heroic resource, holding this much of it
	const createHero = (value: number, canBeNegative = false) => {
		const hero = FactoryLogic.createHero();
		hero.class = FactoryLogic.createClass();
		hero.class.featuresByLevel
			.flatMap(lvl => lvl.features)
			.filter(f => f.type === FeatureType.HeroicResource)
			.forEach(f => {
				f.name = 'Ferocity';
				(f as FeatureHeroicResource).data.value = value;
				(f as FeatureHeroicResource).data.canBeNegative = canBeNegative;
			});
		return hero;
	};
	const grab = AbilityData.standardAbilities.find(a => a.id === 'grab')!;
	const costly = { ...grab, cost: 3 };
	const ferocity = (hero: Hero) => HeroLogic.getHeroicResources(hero).find(r => r.name === 'Ferocity')!.value;

	test('an ability\'s cost comes from the hero\'s heroic resource; one that costs nothing isn\'t paid for', () => {
		const hero = createHero(5);
		const payment = PlayerRollLogic.payForAbility(costly, hero)!;
		expect(payment.cost).toEqual({ resource: 'Ferocity', amount: 3, before: 5, paid: true });
		expect(ferocity(payment.hero)).toBe(2);
		// The hero it was given is left as it was
		expect(ferocity(hero)).toBe(5);

		expect(PlayerRollLogic.payForAbility(grab, hero)).toBeNull();
		// A hero with no heroic resource pays nothing
		expect(PlayerRollLogic.payForAbility(costly, FactoryLogic.createHero())).toBeNull();
	});

	test('a hero without enough isn\'t charged, unless their resource can go below zero', () => {
		const short = PlayerRollLogic.payForAbility(costly, createHero(1))!;
		expect(short.cost).toEqual({ resource: 'Ferocity', amount: 3, before: 1, paid: false });
		expect(ferocity(short.hero)).toBe(1);

		const negative = PlayerRollLogic.payForAbility(costly, createHero(1, true))!;
		expect(negative.cost.paid).toBe(true);
		expect(ferocity(negative.hero)).toBe(-2);
	});

	test('the cost is changed by the hero\'s customization, and by their features that change costs, but never below 1', () => {
		const hero = createHero(5);
		hero.abilityCustomizations.push({ abilityID: 'grab', name: '', description: '', notes: '', costModifier: 1, distanceBonus: 0, damageBonus: 0, characteristic: null });
		expect(PlayerRollLogic.getAbilityCost(costly, hero)).toBe(4);

		hero.class!.featuresByLevel[0].features.push(FactoryLogic.feature.createAbilityCost({ id: 'cheaper', keywords: [], modifier: -10 }));
		expect(PlayerRollLogic.getAbilityCost(costly, hero)).toBe(1);
	});
});
