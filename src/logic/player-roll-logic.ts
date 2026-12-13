import { ChatAbilityCost, ChatEntry, ChatParticipant, ChatRoll, ChatRollRequest, RollSpec } from '@/models/player-chat';
import { Ability } from '@/models/ability';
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
			tier = PlayerRollLogic.getTier(total, state);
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
	 * A hero: their own, the standard ones (those given), and their free strikes. A creature they control: its own abilities.
	 */
	static getUsableAbilities = (creature: Hero | Monster, sourcebooks: Sourcebook[], standardAbilityIDs: string[]): { ability: Ability, source: string }[] => {
		if (!CreatureLogic.isHero(creature)) {
			return MonsterLogic.getFeatures(creature)
				.filter(f => f.type === FeatureType.Ability)
				.map(f => ({ ability: f.data.ability, source: '' }));
		}
		const hero = creature;
		return [
			...HeroLogic.getAbilities(hero, sourcebooks, standardAbilityIDs).map(a => ({ ability: a.ability, source: a.source })),
			{ ability: AbilityData.freeStrikeMelee, source: 'Standard' },
			{ ability: AbilityData.freeStrikeRanged, source: 'Standard' }
		];
	};

	/**
	 * What an ability costs a hero in heroic resource, as their sheet works it out: its cost, changed by the hero's own
	 * customization of it and by any of their features that change the cost of abilities like it (though never below 1); 0 for none.
	 */
	static getAbilityCost = (ability: Ability, creature: Hero | Monster) => {
		// A creature a hero controls has no heroic resource to pay with
		if (!CreatureLogic.isHero(creature)) {
			return 0;
		}
		const hero = creature;
		const customized = HeroLogic.applyAbilityCustomization(hero, ability);
		if ((customized.cost === 'signature') || (customized.cost <= 0)) {
			return 0;
		}
		const keywords = AbilityLogic.getKeywords(ability, hero);
		const modifier = HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.AbilityCost)
			.filter(f => f.data.keywords.every(k => keywords.includes(k)))
			.reduce((sum, f) => sum + f.data.modifier, 0);
		return Math.max(customized.cost + modifier, 1);
	};

	/**
	 * Pay for a hero's ability from their heroic resource: returns a copy of the hero with it spent, and what it cost;
	 * or null if it costs nothing (or the hero has no heroic resource). A hero without enough isn't charged, unless their resource can go below zero.
	 */
	static payForAbility = (ability: Ability, hero: Hero): { hero: Hero, cost: ChatAbilityCost } | null => {
		const amount = PlayerRollLogic.getAbilityCost(ability, hero);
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
		return { hero: copy, cost: { resource: resource.name, amount: amount, before: resource.value, paid: paid } };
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
	static createAbilityEntry = (from: ChatParticipant, ability: Ability, hero: Hero | Monster, roll: ChatRoll | null, targets: string[], cost: ChatAbilityCost | null, now = Date.now()): ChatEntry => {
		return {
			id: Utils.guid(),
			sentAt: now,
			from: { ...from },
			to: null,
			text: '',
			hero: PlayerRollLogic.getActorName(hero),
			language: null,
			ability: { ability: CreatureLogic.isHero(hero) ? PlayerRollLogic.getCustomizedAbility(ability, hero) : Utils.copy(ability), heroID: hero.id, roll: roll, effect: PlayerRollLogic.getTierEffect(ability, roll, hero), targets: targets, cost: cost }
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
	 * A chat entry for the director asking players for a roll, said to everyone; null if no one connected is asked.
	 *
	 * @param participants everyone connected
	 */
	static createRequestEntry = (from: ChatParticipant, spec: RollSpec, rollState: RollState, playerIDs: string[], participants: ChatParticipant[], now = Date.now()): ChatEntry | null => {
		const players = participants.filter(p => playerIDs.includes(p.id) && (p.id !== from.id));
		if (players.length === 0) {
			return null;
		}
		const request: ChatRollRequest = {
			id: Utils.guid(),
			spec: spec,
			rollState: spec.kind === 'power' ? rollState : RollState.Standard,
			players: players.map(p => ({ ...p })),
			results: []
		};
		return {
			id: Utils.guid(),
			sentAt: now,
			from: { ...from },
			to: null,
			text: '',
			hero: null,
			language: null,
			request: request
		};
	};

	/**
	 * Whether a player has answered a request for a roll.
	 */
	static hasAnswered = (request: ChatRollRequest, participantID: string) => {
		return (request.results ?? []).some(r => r.player.id === participantID);
	};

	/**
	 * The requests for a roll a participant has been asked and not yet answered, oldest first.
	 */
	static getPending = (entries: ChatEntry[], participantID: string) => {
		return entries
			.map(e => e.request)
			.filter((r): r is ChatRollRequest => !!r && r.players.some(p => p.id === participantID) && !PlayerRollLogic.hasAnswered(r, participantID));
	};

	/**
	 * The chat entry holding a request this participant has been asked and not yet answered; null if there isn't one.
	 */
	static findPendingEntry = (entries: ChatEntry[], requestID: string, participantID: string) => {
		return entries.find(e => e.request && (e.request.id === requestID) && e.request.players.some(p => p.id === participantID) && !PlayerRollLogic.hasAnswered(e.request, participantID)) ?? null;
	};

	/**
	 * The request's entry with a player's roll added to it.
	 */
	static addResult = (entry: ChatEntry, player: ChatParticipant, hero: string | null, roll: ChatRoll): ChatEntry => {
		if (!entry.request) {
			return entry;
		}
		return {
			...entry,
			request: {
				...entry.request,
				results: [ ...(entry.request.results ?? []), { player: { ...player }, hero: hero, roll: roll } ]
			}
		};
	};
}
