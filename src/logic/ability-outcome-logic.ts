import { ChatOutcome, ChatOutcomeCondition, ChatOutcomeDamage, ChatOutcomePart } from '@/models/player-chat';
import { ConditionEndType, ConditionType } from '@/enums/condition-type';
import { Encounter, EncounterSlot } from '@/models/encounter';
import { AbilityLogic } from '@/logic/ability-logic';
import { CreatureLogic } from '@/logic/creature-logic';
import { DamageModifierType } from '@/enums/damage-modifier-type';
import { DamageType } from '@/enums/damage-type';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { MapMini } from '@/models/tactical-map';
import { Monster } from '@/models/monster';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { Session } from '@/models/session';
import { Utils } from '@/utils/utils';

// The conditions an ability can give, by name
const CONDITIONS = Object.values(ConditionType).filter(c => (c !== ConditionType.Custom) && (c !== ConditionType.Quick));

// Words that can sit around conditions without changing what they mean ('knocked prone', 'slowed and weakened')
const FILLER = /\b(and|knocked|the target is|is|are)\b|,/gi;

/**
 * Works out what an ability does to each of its targets, and applies it.
 *
 * It works from the tier's effect text, with the hero's numbers already worked out ('8 fire damage; `M < 2` **grabbed**; push 3').
 * Only plain damage and conditions are applied; anything else (forced movement, effects with conditions of their own) is left
 * for the director, as text.
 */
export class AbilityOutcomeLogic {
	/**
	 * What an ability's effect does to a target, a part for each part of the effect: its damage (after the target's immunity
	 * and weakness), the conditions it gets (unless it beats the potency, or is immune), and anything else, for the director.
	 */
	static getOutcome = (effect: string, target: Hero | Monster, miniID: string, name: string): ChatOutcome => {
		const parts: ChatOutcomePart[] = [];
		const add = (kind: ChatOutcomePart['kind'], text: string, damage: ChatOutcomeDamage[] = [], conditions: ChatOutcomeCondition[] = []) => {
			parts.push({ text: text, kind: kind, damage: damage, conditions: conditions, status: (kind === 'resisted') ? 'none' : 'pending' });
		};

		const plain = effect.replace(/\*\*|`/g, '');
		plain.split(';')
			.map(section => section.trim())
			.filter(section => section.length > 0)
			.forEach(section => {
				const damage = AbilityOutcomeLogic.getDamage(section);
				if (damage) {
					const modified = damage.map(d => AbilityOutcomeLogic.modifyDamage(d.amount, d.type, target));
					add('auto', modified.map(AbilityOutcomeLogic.describeDamage).join(', '), modified);
					return;
				}

				// Potency: the target gets what follows only if its characteristic is below the value
				let text = section;
				const potency = section.match(/^([MARIP])\s*<\s*(-?\d+)\s*,?\s*(.*)$/i);
				if (potency) {
					const reference = AbilityLogic.getCharacteristicReference(potency[1]);
					text = potency[3];
					if (reference && (CreatureLogic.getCharacteristic(target, reference.characteristics[0]) >= Number(potency[2]))) {
						add('resisted', `resisted ${text}`);
						return;
					}
				}

				const conditions = AbilityOutcomeLogic.getConditions(text);
				if (!conditions) {
					add('manual', section);
					return;
				}
				const immunities = CreatureLogic.isHero(target) ? HeroLogic.getConditionImmunities(target) : MonsterLogic.getConditionImmunities(target);
				const given = conditions.filter(c => !immunities.includes(c.type));
				if (given.length > 0) {
					add('auto', given.map(AbilityOutcomeLogic.describeCondition).join(', '), [], given);
				}
				conditions
					.filter(c => immunities.includes(c.type))
					.forEach(c => add('resisted', `immune to ${c.type.toLowerCase()}`));
			});

		return { miniID: miniID, name: name, parts: parts };
	};

	static describeDamage = (damage: ChatOutcomeDamage) => {
		return `${damage.amount} ${damage.type ? `${damage.type} ` : ''}damage${damage.modifier ? ` (${damage.modifier})` : ''}`;
	};

	static describeCondition = (condition: ChatOutcomeCondition) => {
		const ends = (condition.ends === ConditionEndType.SaveEnds) ? ' (save ends)' : (condition.ends === ConditionEndType.EndOfTurn) ? ' (EoT)' : '';
		return `${condition.type.toLowerCase()}${ends}`;
	};

	/**
	 * How many parts of an ability's outcomes are waiting for the director.
	 */
	static getPendingCount = (outcomes: ChatOutcome[] | undefined) => {
		return (outcomes ?? []).flatMap(o => o.parts).filter(p => p.status === 'pending').length;
	};

	/**
	 * Whether the director has dealt with everything an ability did (and it did something to deal with).
	 */
	static isFinished = (outcomes: ChatOutcome[] | undefined) => {
		const parts = (outcomes ?? []).flatMap(o => o.parts);
		return parts.some(p => p.status !== 'none') && !parts.some(p => p.status === 'pending');
	};

	/**
	 * The director deals with some of an ability's outcomes: one part of one target's (with miniID and part), all of one
	 * target's (with miniID), or all of them.
	 * Accepting applies the damage and conditions of the chosen parts, and marks the chosen part done if it's one the director
	 * does themselves (only when it's chosen on its own: accepting several doesn't say the director did them all);
	 * not accepting skips them all.
	 * Returns the outcomes as they now are, with the changed session and heroes to save; null if nothing changed.
	 */
	static resolve = (outcomes: ChatOutcome[], miniID: string | null, part: number | null, accept: boolean, session: Session, heroes: Hero[]) => {
		let changedSession: Session | null = null;
		const changedHeroes: Hero[] = [];
		let changed = false;

		const next = outcomes.map(outcome => {
			if ((miniID !== null) && (outcome.miniID !== miniID)) {
				return outcome;
			}
			const chosen = outcome.parts
				.map((p, n) => ({ part: p, index: n }))
				.filter(x => (x.part.status === 'pending') && ((part === null) || (x.index === part)))
				.filter(x => !accept || (x.part.kind === 'auto') || (part !== null));
			if (chosen.length === 0) {
				return outcome;
			}

			if (accept) {
				const auto = chosen.filter(x => x.part.kind === 'auto').map(x => x.part);
				if (auto.length > 0) {
					const applied = AbilityOutcomeLogic.apply(outcome.miniID, auto.flatMap(p => p.damage), auto.flatMap(p => p.conditions), changedSession ?? session, heroes);
					if (!applied) {
						// The target isn't there any more; leave it for the director to skip
						return outcome;
					}
					if ('session' in applied) {
						changedSession = applied.session;
					} else {
						changedHeroes.push(applied.hero);
					}
				}
			}

			changed = true;
			const indices = chosen.map(x => x.index);
			const status: ChatOutcomePart['status'] = accept ? 'done' : 'dismissed';
			return { ...outcome, parts: outcome.parts.map((p, n) => indices.includes(n) ? { ...p, status: status } : p) };
		});

		return changed ? { outcomes: next, session: changedSession as Session | null, heroes: changedHeroes } : null;
	};

	/**
	 * The damage in a section of effect text ('8 damage', '5 fire damage', '3 acid damage, 3 lightning damage'); null if it isn't
	 * only damage (or it's damage the app can't work out, such as dice to roll).
	 */
	static getDamage = (section: string): { amount: number, type: string | null }[] | null => {
		if (!/(damage|dmg)$/i.test(section)) {
			return null;
		}
		const parts = AbilityLogic.getDamageParts(section).map(part => {
			const match = part.text.trim().match(/^(\d+)\s+([a-z ,]*?)\s*(?:damage|dmg)$/i);
			if (!match) {
				return null;
			}
			const types = match[2].split(/\s*,\s*(?:or\s+)?|\s+or\s+/).map(t => t.trim()).filter(t => (t.length > 0) && (t !== 'or'));
			return { amount: Number(match[1]), type: types.length > 0 ? types.join(' or ') : null };
		});
		return parts.every(p => !!p) ? parts as { amount: number, type: string | null }[] : null;
	};

	/**
	 * Damage after the target's immunity and weakness: those to all damage, and those to its type (if the type isn't the hero's choice).
	 */
	static modifyDamage = (amount: number, type: string | null, target: Hero | Monster): ChatOutcomeDamage => {
		const modifiers = (CreatureLogic.isHero(target) ? HeroLogic.getDamageModifiers(target) : MonsterLogic.getDamageModifiers(target))
			.filter(m => (m.damageType === DamageType.Damage) || (!!type && !type.includes(' or ') && (m.damageType.toLowerCase() === type.toLowerCase())));
		const immunity = Math.max(0, ...modifiers.filter(m => m.modifierType === DamageModifierType.Immunity).map(m => m.value));
		const weakness = Math.max(0, ...modifiers.filter(m => m.modifierType === DamageModifierType.Weakness).map(m => m.value));
		const notes = [ immunity > 0 ? `immunity ${immunity}` : null, weakness > 0 ? `weakness ${weakness}` : null ].filter(n => !!n);
		return {
			amount: Math.max(0, amount - immunity + weakness),
			type: type,
			modifier: notes.length > 0 ? notes.join(', ') : null
		};
	};

	/**
	 * The conditions in a section of effect text ('grabbed', 'slowed and weakened (save ends)', 'taunted (EoT)'); null if it says
	 * anything else as well, so it may not be that simple.
	 */
	static getConditions = (text: string): ChatOutcomeCondition[] | null => {
		let rest = text.toLowerCase();

		let ends = ConditionEndType.UntilRemoved;
		if (/\(save ends\)/.test(rest)) {
			ends = ConditionEndType.SaveEnds;
		} else if (/\((eot|end of (your|the target's|its) (next )?turn)\)/.test(rest)) {
			ends = ConditionEndType.EndOfTurn;
		}
		rest = rest.replace(/\([^)]*\)/g, '');

		const conditions: ChatOutcomeCondition[] = [];
		CONDITIONS.forEach(c => {
			const regex = new RegExp(`\\b${c.toLowerCase()}\\b`, 'g');
			if (regex.test(rest)) {
				conditions.push({ type: c, ends: ends });
				rest = rest.replace(regex, '');
			}
		});

		const leftover = rest.replace(FILLER, '').trim();
		return (conditions.length > 0) && (leftover.length === 0) ? conditions : null;
	};

	/**
	 * Apply damage and conditions to a target's creature in the session, wherever its mini is: in an encounter, or a hero in the hero list.
	 * Returns the changed session, or the changed hero (for a hero not in an encounter); null if the target can't be found.
	 */
	static apply = (miniID: string, damage: ChatOutcomeDamage[], conditions: ChatOutcomeCondition[], session: Session, heroes: Hero[]): { session: Session } | { hero: Hero } | null => {
		const mini = session.tacticalMaps
			.flatMap(m => m.items)
			.find(i => (i.id === miniID) && (i.type === 'mini')) as MapMini | undefined;
		const content = mini ? mini.content : null;
		if (!content) {
			return null;
		}

		const copy = Utils.copy(session);
		const encounter = copy.encounters.find(e => e.id === content.encounterID);
		if (encounter) {
			const hero = encounter.heroes.find(h => h.id === content.id);
			if (hero) {
				AbilityOutcomeLogic.applyToState(damage, conditions, hero.state, HeroLogic.getStamina(hero) - HeroLogic.getDeadThreshold(hero));
				return { session: copy };
			}
			const slot = AbilityOutcomeLogic.getSlot(encounter, content.id);
			const monster = slot ? slot.monsters.find(m => m.id === content.id) : undefined;
			if (slot && monster) {
				// Minions share their squad's stamina and conditions
				if (monster.role.organization === MonsterOrganizationType.Minion) {
					AbilityOutcomeLogic.applyToState(damage, conditions, slot.state, MonsterLogic.getMinionSquadStamina(slot));
				} else {
					AbilityOutcomeLogic.applyToState(damage, conditions, monster.state, MonsterLogic.getStamina(monster));
				}
				return { session: copy };
			}
		}

		const hero = heroes.find(h => h.id === content.id);
		if (hero) {
			const changed = Utils.copy(hero);
			AbilityOutcomeLogic.applyToState(damage, conditions, changed.state, HeroLogic.getStamina(changed) - HeroLogic.getDeadThreshold(changed));
			return { hero: changed };
		}
		return null;
	};

	private static getSlot = (encounter: Encounter, monsterID: string): EncounterSlot | undefined => {
		return [ ...encounter.groups.flatMap(g => g.slots), ...encounter.heroes.flatMap(h => h.state.controlledSlots) ]
			.find(s => s.monsters.some(m => m.id === monsterID));
	};

	// Damage comes off temporary stamina first, and stops at the most the creature can take (maxDamage; 0 for a creature with no Stamina worked out yet, which has no limit); a condition the creature already has isn't added again
	private static applyToState = (damage: ChatOutcomeDamage[], conditions: ChatOutcomeCondition[], state: { staminaDamage: number, staminaTemp: number, conditions: Hero['state']['conditions'] }, maxDamage: number) => {
		damage.forEach(d => {
			const toTemp = Math.min(d.amount, state.staminaTemp);
			state.staminaTemp -= toTemp;
			state.staminaDamage = (maxDamage > 0) ? Math.min(state.staminaDamage + d.amount - toTemp, Math.max(maxDamage, state.staminaDamage)) : state.staminaDamage + d.amount - toTemp;
		});
		conditions
			.filter(c => !state.conditions.some(existing => existing.type === c.type))
			.forEach(c => state.conditions.push({ id: Utils.guid(), type: c.type, text: '', ends: c.ends }));
	};
}
