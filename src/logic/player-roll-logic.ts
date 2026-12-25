import { Ability, AbilitySectionField } from '@/models/ability';
import { AbilitySpend, ChatAbility, ChatAbilityCost, ChatAbilityRider, ChatAbilitySurges, ChatEntry, ChatParticipant, ChatRoll, RollSpec } from '@/models/player-chat';
import { TableActor, TableHero, TableItem, TableRollRequest } from '@/models/table';
import { AbilityData } from '@/data/ability-data';
import { AbilityLogic } from '@/logic/ability-logic';
import { Characteristic } from '@/enums/characteristic';
import { Collections } from '@/utils/collections';
import { CreatureLogic } from '@/logic/creature-logic';
import { FeatureField } from '@/enums/feature-field';
import { FeatureHeroicResource } from '@/models/feature';
import { FeatureType } from '@/enums/feature-type';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { Monster } from '@/models/monster';
import { MonsterLogic } from '@/logic/monster-logic';
import { Random } from '@/utils/random';
import { RollLogic } from '@/logic/roll-logic';
import { RollState } from '@/enums/roll-state';
import { Sourcebook } from '@/models/sourcebook';
import { Utils } from '@/utils/utils';

export class PlayerRollLogic {
	/** The dice that can be rolled as plain dice */
	static readonly SIDES = [ 3, 6, 10 ];
	/** The most plain dice that can be rolled at once */
	static readonly MAX_COUNT = 10;
	/** The largest modifier a roller can add (either way) */
	static readonly MAX_MODIFIER = 20;
	/** The saving throw needed when there's no hero to say otherwise */
	static readonly DEFAULT_SAVE = 6;

	/**
	 * A roll as it is described: "Power roll + Might", "Power roll + Reason or Intuition", "Saving throw", "2d6".
	 */
	static describe = (spec: RollSpec) => {
		switch (spec.kind) {
			case 'power': {
				const characteristics = spec.characteristics ?? [];
				return characteristics.length > 0 ? `Power roll + ${characteristics.join(' or ')}` : 'Power roll';
			}
			case 'save':
				return 'Saving throw';
			case 'dice':
				return `${spec.count}d${spec.sides}`;
		}
	};

	/**
	 * How a roll came out, as a sum: (3 + 1) + 2 Might = 6 - the dice in brackets, if there's more than one and anything is added to them.
	 */
	static formatRoll = (roll: ChatRoll) => {
		const dice = roll.dice.join(' + ');
		if ((roll.dice.length === 1) && (roll.bonuses.length === 0)) {
			return dice;
		}
		const formatBonus = (value: number) => value >= 0 ? `+ ${value}` : `- ${-value}`;
		const parts = [
			(roll.dice.length > 1) && (roll.bonuses.length > 0) ? `(${dice})` : dice,
			...roll.bonuses.map(b => `${formatBonus(b.value)} ${b.label}`)
		];
		return `${parts.join(' ')} = ${roll.total}`;
	};

	/**
	 * Check a roll someone sent; returns a tidy copy, or null if it isn't one that can be rolled.
	 */
	static sanitize = (spec: unknown): RollSpec | null => {
		if (!spec || (typeof spec !== 'object')) {
			return null;
		}
		const s = spec as Partial<RollSpec>;
		switch (s.kind) {
			case 'power': {
				const given = Array.isArray(s.characteristics) ? s.characteristics : [];
				// In the usual order, each once
				const characteristics = Object.values(Characteristic).filter(ch => given.includes(ch));
				return { kind: 'power', characteristics: characteristics, count: 2, sides: 10 };
			}
			case 'save':
				return { kind: 'save', characteristics: [], count: 1, sides: 10 };
			case 'dice': {
				const count = Number(s.count);
				const sides = Number(s.sides);
				if (!Number.isInteger(count) || (count < 1) || (count > PlayerRollLogic.MAX_COUNT) || !PlayerRollLogic.SIDES.includes(sides)) {
					return null;
				}
				return { kind: 'dice', characteristics: [], count: count, sides: sides };
			}
		}
		return null;
	};

	/**
	 * Check a roll state someone sent; anything unknown counts as a standard roll.
	 */
	static sanitizeRollState = (rollState: unknown) => {
		return Object.values(RollState).includes(rollState as RollState) ? rollState as RollState : RollState.Standard;
	};

	/**
	 * Check a modifier someone sent; it's a whole number, within limits.
	 */
	static sanitizeModifier = (modifier: unknown) => {
		const value = Math.round(Number(modifier));
		if (!Number.isFinite(value)) {
			return 0;
		}
		return Math.max(-PlayerRollLogic.MAX_MODIFIER, Math.min(PlayerRollLogic.MAX_MODIFIER, value));
	};

	/**
	 * The characteristic a roller chose, if it's one the roll allows; otherwise the first one it allows (or none).
	 */
	static chooseCharacteristic = (spec: RollSpec, chosen: unknown): Characteristic | null => {
		if (spec.kind !== 'power') {
			return null;
		}
		const allowed = spec.characteristics ?? [];
		return allowed.includes(chosen as Characteristic) ? chosen as Characteristic : (allowed[0] ?? null);
	};

	/**
	 * Of the characteristics a roll allows, the one a hero is best at (the first, if there's no hero, or a tie).
	 */
	static getBestCharacteristic = (spec: RollSpec, values: Partial<Record<Characteristic, number>> | null) => {
		const allowed = spec.characteristics ?? [];
		if (allowed.length === 0) {
			return null;
		}
		return allowed.reduce((best, ch) => ((values?.[ch] ?? 0) > (values?.[best] ?? 0)) ? ch : best, allowed[0]);
	};

	/**
	 * The tier a power roll reaches: by its total, then moved up for a double edge or down for a double bane.
	 */
	static getTier = (total: number, rollState: RollState) => {
		let tier = total <= 11 ? 1 : (total <= 16 ? 2 : 3);
		switch (rollState) {
			case RollState.DoubleEdge:
				tier = Math.min(3, tier + 1);
				break;
			case RollState.DoubleBane:
				tier = Math.max(1, tier - 1);
				break;
		}
		return tier;
	};

	/**
	 * Make a roll.
	 *
	 * @param characteristic for a power roll, the characteristic the roller chose (it must be one the roll allows)
	 * @param hero the roller's hero, if they're playing one (or the creature they control that's rolling); its characteristic or save bonus is added
	 */
	static roll = (spec: RollSpec, characteristic: Characteristic | null, rollState: RollState, modifier: number, hero: Hero | Monster | null, rng: () => number = Math.random): ChatRoll => {
		const bonuses: { label: string, value: number }[] = [];
		let dice: number[] = [];
		let tier: number | null = null;
		let critical = false;
		let success: boolean | null = null;
		const state = spec.kind === 'power' ? rollState : RollState.Standard;
		const chosen = PlayerRollLogic.chooseCharacteristic(spec, characteristic);

		switch (spec.kind) {
			case 'power': {
				dice = [ Random.die(10, rng), Random.die(10, rng) ];
				if (chosen && hero) {
					bonuses.push({ label: chosen, value: CreatureLogic.getCharacteristic(hero, chosen) });
				}
				const edge = RollLogic.getBonus(state);
				if (edge !== 0) {
					bonuses.push({ label: edge > 0 ? 'Edge' : 'Bane', value: edge });
				}
				critical = Collections.sum(dice, d => d) >= 19;
				break;
			}
			case 'save':
				dice = [ Random.die(10, rng) ];
				if (hero) {
					bonuses.push({ label: 'Save', value: CreatureLogic.getField(hero, FeatureField.Save) });
				}
				break;
			case 'dice':
				for (let n = 0; n < spec.count; ++n) {
					dice.push(Random.die(spec.sides, rng));
				}
				break;
		}

		if (modifier !== 0) {
			bonuses.push({ label: 'Modifier', value: modifier });
		}

		const shown = bonuses.filter(b => b.value !== 0);
		const total = Collections.sum(dice, d => d) + Collections.sum(shown, b => b.value);
		if (spec.kind === 'power') {
			// A critical is always tier 3, whatever is taken off the roll and even with a double bane
			tier = critical ? 3 : PlayerRollLogic.getTier(total, state);
		}
		if (spec.kind === 'save') {
			const threshold = hero ? CreatureLogic.getSaveThreshold(hero) : PlayerRollLogic.DEFAULT_SAVE;
			success = total >= (threshold || PlayerRollLogic.DEFAULT_SAVE);
		}

		return {
			spec: spec,
			characteristic: chosen,
			rollState: state,
			dice: dice,
			bonuses: shown,
			total: total,
			tier: tier,
			critical: critical,
			success: success
		};
	};

	/**
	 * A chat entry for a roll nobody asked for, said to everyone.
	 *
	 * @param hero the name of the hero who rolled, if the roller is playing one
	 */
	static createRollEntry = (from: ChatParticipant, roll: ChatRoll, hero: string | null, now = Date.now()): ChatEntry => {
		return {
			id: Utils.guid(),
			sentAt: now,
			from: { ...from },
			to: null,
			text: '',
			hero: hero,
			language: null,
			roll: roll
		};
	};

	/**
	 * The creatures a player can act as: their hero, then the creatures their hero controls (companions, retainers, summons).
	 */
	static getActors = (hero: Hero): (Hero | Monster)[] => {
		return [ hero, ...hero.state.controlledSlots.flatMap(slot => slot.monsters) ];
	};

	/**
	 * The name of a creature a player acts as, for showing them and for the chat.
	 */
	static getActorName = (creature: Hero | Monster) => {
		return CreatureLogic.isHero(creature) ? (creature.name || 'Unnamed Hero') : MonsterLogic.getMonsterName(creature);
	};

	/**
	 * The abilities a creature can use at the table.
	 * A hero: their own, all the standard ones, and their free strikes. A creature they control: its own abilities.
	 * A hero's abilities come with the hero's customizations already applied.
	 */
	static getUsableAbilities = (creature: Hero | Monster, sourcebooks: Sourcebook[]): { ability: Ability, source: string }[] => {
		if (!CreatureLogic.isHero(creature)) {
			return MonsterLogic.getFeatures(creature)
				.filter(f => f.type === FeatureType.Ability)
				.map(f => ({ ability: f.data.ability, source: '' }));
		}
		const hero = creature;
		return [
			...HeroLogic.getAbilities(hero, sourcebooks, AbilityData.standardAbilities.map(a => a.id)).map(a => ({ ability: a.ability, source: a.source })),
			{ ability: HeroLogic.applyAbilityCustomization(hero, AbilityData.freeStrikeMelee), source: 'Standard' },
			{ ability: HeroLogic.applyAbilityCustomization(hero, AbilityData.freeStrikeRanged), source: 'Standard' }
		];
	};

	/**
	 * What an ability costs a hero in heroic resource, as their sheet works it out: its cost, changed by the hero's own
	 * customization of it and by any of their features that change the cost of abilities like it (though never below 1); 0 for none.
	 * Say so if the ability already has the hero's customization applied (as their own list of abilities does), so that it isn't applied twice.
	 */
	static getAbilityCost = (ability: Ability, creature: Hero | Monster, customized: boolean = false) => {
		// A creature a hero controls has no heroic resource to pay with
		if (!CreatureLogic.isHero(creature)) {
			return 0;
		}
		const hero = creature;
		const cost = (customized ? ability : HeroLogic.applyAbilityCustomization(hero, ability)).cost;
		if ((cost === 'signature') || (cost <= 0)) {
			return 0;
		}
		const keywords = AbilityLogic.getKeywords(ability, hero);
		const modifier = HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.AbilityCost)
			.filter(f => f.data.keywords.every(k => keywords.includes(k)))
			.reduce((sum, f) => sum + f.data.modifier, 0);
		return Math.max(cost + modifier, 1);
	};

	/**
	 * Whether a hero can use an ability right now, as far as its cost goes: it costs nothing, or they have enough heroic resource
	 * (or their resource can go below zero, or they have none to pay with).
	 */
	static canAffordAbility = (ability: Ability, hero: Hero, customized: boolean = false) => {
		const amount = PlayerRollLogic.getAbilityCost(ability, hero, customized);
		const resource = HeroLogic.getHeroicResources(hero).find(r => r.type === 'heroic');
		if ((amount <= 0) || !resource) {
			return true;
		}
		return resource.canBeNegative || (resource.value >= amount);
	};

	// The most times a repeatable extra cost can be paid in one use
	static MAX_RIDER_TIMES = 10;

	/**
	 * Whether one of an ability's sections is an extra cost that can be paid as it's used.
	 * (What it costs to keep an ability going, 'Persist', is paid on later turns, not now.)
	 */
	static isExtraCost = (section: Ability['sections'][number]): section is AbilitySectionField => {
		return (section.type === 'field') && (section.value > 0) && !/^persist/i.test(section.name.trim());
	};

	/**
	 * Nothing spent on an ability beyond its own cost.
	 */
	static getNoSpend = (): AbilitySpend => ({ riders: [], surgeDamage: 0, surgePotency: false });

	/**
	 * Check what someone sent as their extra spending on an ability: only the extra costs the ability has (once each, unless it's repeatable),
	 * and only the surges its power roll can use (up to three on damage, if it deals any; two on potency, if it has one).
	 */
	static sanitizeSpend = (spend: unknown, ability: Ability): AbilitySpend => {
		const given = (spend && (typeof spend === 'object') ? spend : {}) as Partial<Record<keyof AbilitySpend, unknown>>;
		const whole = (value: unknown, max: number) => {
			const n = Math.floor(Number(value));
			return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
		};
		const riders = Array.isArray(given.riders) ? given.riders as unknown[] : [];
		const roll = ability.sections.find(s => s.type === 'roll');
		return {
			riders: ability.sections.map((s, n) => PlayerRollLogic.isExtraCost(s) ? whole(riders[n], s.repeatable ? PlayerRollLogic.MAX_RIDER_TIMES : 1) : 0),
			surgeDamage: roll && AbilityLogic.usesDamage(ability) ? whole(given.surgeDamage, 3) : 0,
			surgePotency: !!roll && AbilityLogic.usesPotency(roll.roll) && (given.surgePotency === true)
		};
	};

	/**
	 * The extra costs of an ability that were chosen.
	 */
	static getRiders = (ability: Ability, spend: AbilitySpend): ChatAbilityRider[] => {
		return ability.sections.flatMap((s, n) => PlayerRollLogic.isExtraCost(s) && ((spend.riders[n] || 0) > 0) ? [ { name: s.name, amount: s.value, times: spend.riders[n], effect: s.effect } ] : []);
	};

	/**
	 * Everything an ability costs whoever uses it, with the extra costs chosen: a hero pays in heroic resource (see getAbilityCost), a monster in malice.
	 */
	static getTotalCost = (ability: Ability, creature: Hero | Monster, spend: AbilitySpend, customized: boolean = false) => {
		const base = CreatureLogic.isHero(creature) ?
			PlayerRollLogic.getAbilityCost(ability, creature, customized)
			: ((ability.cost !== 'signature') && (ability.cost > 0) ? ability.cost : 0);
		return base + PlayerRollLogic.getRiders(ability, spend).reduce((sum, r) => sum + (r.amount * r.times), 0);
	};

	/**
	 * Pay for a hero's ability from their heroic resource, with any extra costs chosen: returns a copy of the hero with it spent, and what it cost;
	 * or null if it costs nothing (or the hero has no heroic resource). A hero without enough for all of it isn't charged, unless their resource can go below zero.
	 */
	static payForAbility = (ability: Ability, hero: Hero, customized: boolean = false, spend?: AbilitySpend): { hero: Hero, cost: ChatAbilityCost } | null => {
		const riders = spend ? PlayerRollLogic.getRiders(ability, spend) : [];
		const amount = PlayerRollLogic.getTotalCost(ability, hero, spend ?? PlayerRollLogic.getNoSpend(), customized);
		const resource = HeroLogic.getHeroicResources(hero).find(r => r.type === 'heroic');
		if ((amount <= 0) || !resource) {
			return null;
		}
		const paid = resource.canBeNegative || (resource.value >= amount);
		const copy = Utils.copy(hero);
		if (paid) {
			HeroLogic.getFeatures(copy, false)
				.map(f => f.feature)
				.filter(f => (f.type === FeatureType.HeroicResource) && (f.id === resource.id))
				.forEach(f => (f as FeatureHeroicResource).data.value -= amount);
		}
		const cost: ChatAbilityCost = { resource: resource.name, amount: amount, before: resource.value, paid: paid };
		if (riders.length > 0) {
			cost.riders = riders;
		}
		return { hero: copy, cost: cost };
	};

	/**
	 * Pay for a monster's ability from malice, with any extra costs chosen: what's left, and what it cost; or null if it costs nothing.
	 * If there isn't enough for all of it, nothing is spent.
	 */
	static payMalice = (ability: Ability, monster: Monster, malice: number, spend: AbilitySpend): { malice: number, cost: ChatAbilityCost } | null => {
		const riders = PlayerRollLogic.getRiders(ability, spend);
		const amount = PlayerRollLogic.getTotalCost(ability, monster, spend);
		if (amount <= 0) {
			return null;
		}
		const paid = malice >= amount;
		const cost: ChatAbilityCost = { resource: 'Malice', amount: amount, before: malice, paid: paid };
		if (riders.length > 0) {
			cost.riders = riders;
		}
		return { malice: paid ? malice - amount : malice, cost: cost };
	};

	/**
	 * How much damage each surge a hero spends on an ability adds: their highest characteristic.
	 */
	static getSurgeDamage = (hero: Hero) => HeroLogic.getPotency(hero, 'strong');

	/**
	 * Spend a hero's surges on an ability, as far as they have them (damage first) and as far as its effect can use them: a copy of the hero with them spent, and what they add;
	 * or null if none are spent.
	 */
	static spendSurges = (hero: Hero, spend: AbilitySpend, target: string | null, effect?: string): { hero: Hero, surges: ChatAbilitySurges } | null => {
		// Given what the ability did at the tier it reached, surges only go on what's there to add to: no damage, or no potency, and they're kept
		if (effect !== undefined) {
			spend = {
				...spend,
				surgeDamage: AbilityLogic.addSurges(effect, 1, 0) !== effect ? spend.surgeDamage : 0,
				surgePotency: spend.surgePotency && (AbilityLogic.addSurges(effect, 0, 1) !== effect)
			};
		}
		const before = hero.state.surges;
		const damage = Math.min(spend.surgeDamage, Math.max(before, 0));
		const potency = spend.surgePotency && ((before - damage) >= 2);
		if ((damage <= 0) && !potency) {
			return null;
		}
		const copy = Utils.copy(hero);
		copy.state.surges = before - damage - (potency ? 2 : 0);
		return { hero: copy, surges: { damage: damage, each: PlayerRollLogic.getSurgeDamage(hero), potency: potency, before: before, target: target } };
	};

	/**
	 * The power roll for a hero's ability, if it has one: with the characteristics it allows (the one the hero has chosen for it, if any).
	 */
	static getAbilitySpec = (ability: Ability, creature: Hero | Monster): RollSpec | null => {
		if (!ability.sections.some(s => s.type === 'roll')) {
			return null;
		}
		const chosen = CreatureLogic.isHero(creature) ? creature.abilityCustomizations.find(ac => ac.abilityID === ability.id)?.characteristic : undefined;
		return {
			kind: 'power',
			characteristics: chosen ? [ chosen ] : AbilityLogic.getPowerRollCharacteristics(ability, creature),
			count: 2,
			sides: 10
		};
	};

	/**
	 * Make the power roll for a hero's ability, adding the best characteristic it allows; null if it doesn't have one.
	 */
	static rollAbility = (ability: Ability, hero: Hero | Monster, rollState: RollState, rng: () => number = Math.random): ChatRoll | null => {
		const spec = PlayerRollLogic.getAbilitySpec(ability, hero);
		if (!spec) {
			return null;
		}
		const values = Object.fromEntries(spec.characteristics.map(ch => [ ch, CreatureLogic.getCharacteristic(hero, ch) ]));
		const characteristic = PlayerRollLogic.getBestCharacteristic(spec, values);
		// A roll with no characteristic states its bonus instead
		const bonus = spec.characteristics.length > 0 ? 0 : (ability.sections.find(s => s.type === 'roll')?.roll.bonus ?? 0);
		return PlayerRollLogic.roll(spec, characteristic, rollState, bonus, hero, rng);
	};

	/**
	 * A chat entry for a hero (or a creature they control) using an ability, said to everyone.
	 */
	static createAbilityEntry = (from: ChatParticipant, ability: Ability, hero: Hero | Monster, roll: ChatRoll | null, targets: string[], cost: ChatAbilityCost | null, now = Date.now(), surges: ChatAbilitySurges | null = null): ChatEntry => {
		const used: ChatAbility = { ability: CreatureLogic.isHero(hero) ? PlayerRollLogic.getCustomizedAbility(ability, hero) : Utils.copy(ability), heroID: hero.id, roll: roll, effect: PlayerRollLogic.getTierEffect(ability, roll, hero), targets: targets, cost: cost };
		if (surges) {
			used.surges = surges;
		}
		return {
			id: Utils.guid(),
			sentAt: now,
			from: { ...from },
			to: null,
			text: '',
			hero: PlayerRollLogic.getActorName(hero),
			language: null,
			ability: used
		};
	};

	/**
	 * A copy of an ability with the name the hero has given it, if any.
	 */
	static getCustomizedAbility = (ability: Ability, hero: Hero) => {
		const copy = Utils.copy(ability);
		const name = hero.abilityCustomizations.find(ac => ac.abilityID === ability.id)?.name;
		if (name) {
			copy.name = name;
		}
		return copy;
	};

	/**
	 * What an ability's power roll does at the tier it reached; empty if it has no power roll, or wasn't rolled.
	 *
	 * @param hero the hero who used it, to work out their numbers as their sheet does ("3 + M damage" becomes "5 damage");
	 * an ability that can be used at more than one distance (such as melee or ranged) is taken at its first
	 */
	static getTierEffect = (ability: Ability, roll: ChatRoll | null, hero?: Hero | Monster) => {
		const section = ability.sections.find(s => s.type === 'roll');
		if (!section || !roll || (roll.tier === null)) {
			return '';
		}
		const text = [ section.roll.tier1, section.roll.tier2, section.roll.tier3 ][roll.tier - 1] ?? '';
		if (!hero) {
			return text;
		}
		const distance = ability.distance.length > 1 ? ability.distance[0].type : undefined;
		return AbilityLogic.getTierEffectCreature(text, roll.tier, ability, distance, hero);
	};

	/**
	 * A table item for the director asking some heroes for a roll; null if no heroes are asked.
	 */
	static createRequestItem = (from: TableActor, spec: RollSpec, rollState: RollState, heroes: TableHero[], now = Date.now()): TableItem | null => {
		if (heroes.length === 0) {
			return null;
		}
		return {
			id: Utils.guid(),
			createdAt: now,
			from: { ...from },
			heroes: heroes.map(h => ({ ...h })),
			request: {
				spec: spec,
				rollState: spec.kind === 'power' ? rollState : RollState.Standard,
				results: []
			}
		};
	};

	/**
	 * Whether a hero has answered a request for a roll.
	 */
	static hasAnswered = (request: TableRollRequest, heroID: string) => {
		return request.results.some(r => r.actor.heroID === heroID);
	};

	/**
	 * Whether a hero has been asked for a roll, and hasn't made it yet.
	 */
	static canAnswer = (item: TableItem, heroID: string | null) => {
		return !!item.request && !!heroID && item.heroes.some(h => h.id === heroID) && !PlayerRollLogic.hasAnswered(item.request, heroID);
	};

	/**
	 * Whether every hero asked has rolled.
	 */
	static isFinished = (item: TableItem) => {
		return !!item.request && item.heroes.every(h => PlayerRollLogic.hasAnswered(item.request!, h.id));
	};

	/**
	 * The request with a hero's roll added to it.
	 */
	static addResult = (item: TableItem, actor: TableActor, roll: ChatRoll): TableItem => {
		if (!item.request) {
			return item;
		}
		return { ...item, request: { ...item.request, results: [ ...item.request.results, { actor: { ...actor }, roll: roll } ] } };
	};
}
