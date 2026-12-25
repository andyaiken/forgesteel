import { ConditionEndType, ConditionType } from '@/enums/condition-type';
import { Ability } from '@/models/ability';
import { Characteristic } from '@/enums/characteristic';
import { RollState } from '@/enums/roll-state';
import { TableItem } from '@/models/table';

/**
 * The ID that stands for the director in chat, in place of a player's client ID.
 */
export const DIRECTOR_CHAT_ID = 'director';

/**
 * Someone who can send or receive chat: a connected player (by client ID), or the director.
 */
export interface ChatParticipant {
	id: string;
	name: string;
	/** The hero this player is playing, if any */
	heroName?: string | null;
	/** Their colour on the shared map, for pings and measures */
	color?: string;
}

/**
 * One chat message, as the director's app has accepted it.
 */
export interface ChatEntry {
	id: string;
	sentAt: number;
	from: ChatParticipant;
	/** Who it's for: one participant, or null for everyone */
	to: ChatParticipant | null;
	text: string;
	/** The hero the message was said as (in character), or null if the player said it themselves */
	hero?: string | null;
	/** The language it was said in, or null if anyone can understand it */
	language?: string | null;
	/** True if this copy's text is garbled, because whoever it was sent to doesn't know the language */
	garbled?: boolean;
	/** If this is a roll: what was rolled, and how it came out */
	roll?: ChatRoll | null;
	/** If this is a hero using an ability: which, and how its power roll came out */
	ability?: ChatAbility | null;
	/** If this is something that happened in the game (such as a hero ending their turn), rather than something someone said: what */
	notice?: string | null;
	/** If this is something that was on the table and has been dealt with: the item, as it ended */
	record?: TableItem | null;
}

/**
 * A hero using one of their abilities.
 */
export interface ChatAbility {
	/** The ability, as the hero has it */
	ability: Ability;
	/** The hero who used it (or the creature they control that used it, such as their companion) */
	heroID: string;
	/** Its power roll, as the director's app made it; null if it doesn't have one */
	roll: ChatRoll | null;
	/** What it does at the tier its power roll reached, with the hero's numbers worked out; empty if it has no power roll */
	effect: string;
	/** The names of the creatures the player chose as its targets, if any */
	targets: string[];
	/** If it costs heroic resource (or, for a monster, malice): what it cost, and whether there was enough to pay it */
	cost?: ChatAbilityCost | null;
	/** If the hero spent surges on it: how many, and what they added */
	surges?: ChatAbilitySurges | null;
}

/**
 * What someone chooses to spend on an ability, beyond its own cost.
 */
export interface AbilitySpend {
	/** How many times each of its extra costs is paid: one number for each of the ability's sections, in order (0 for a section that isn't an extra cost) */
	riders: number[];
	/** How many surges are spent on extra damage (up to 3) */
	surgeDamage: number;
	/** Whether two surges are spent to raise its potency by 1 */
	surgePotency: boolean;
}

/**
 * One of an ability's extra costs that was chosen.
 */
export interface ChatAbilityRider {
	name: string;
	/** What it costs each time */
	amount: number;
	times: number;
	effect: string;
}

/**
 * The surges a hero spent on an ability.
 */
export interface ChatAbilitySurges {
	/** How many went on extra damage, and how much damage each added */
	damage: number;
	each: number;
	/** Whether two more went on raising its potency by 1 */
	potency: boolean;
	/** How many the hero had before */
	before: number;
	/** The target that gets the extra (the first one chosen); null if no targets were chosen */
	target: string | null;
}

/**
 * What an ability does to one of its targets, as far as the director's app can work it out: a part for each part of its effect.
 */
export interface ChatOutcome {
	/** The target's mini, on the map that was shared when the ability was used */
	miniID: string;
	name: string;
	parts: ChatOutcomePart[];
}

/**
 * One part of what an ability does to a target, such as '5 fire damage', 'slowed (save ends)' or 'push 2'.
 */
export interface ChatOutcomePart {
	/** What it does, as shown */
	text: string;
	/**
	 * auto: the app applies it, when the director says so (damage and conditions)
	 * manual: the director does it themselves, and says when it's done (such as forced movement)
	 * resisted: nothing to do; the target beat the potency, or is immune
	 */
	kind: 'auto' | 'manual' | 'resisted';
	damage: ChatOutcomeDamage[];
	conditions: ChatOutcomeCondition[];
	/** Pending until the director applies it (or says it's done), or skips it; 'none' for one that's resisted */
	status: 'pending' | 'done' | 'dismissed' | 'none';
}

export interface ChatOutcomeDamage {
	/** After the target's immunity and weakness */
	amount: number;
	/** Its damage type, if it has one (or the types the hero chooses from) */
	type: string | null;
	/** How the target's immunity or weakness changed it, if it did */
	modifier: string | null;
}

export interface ChatOutcomeCondition {
	type: ConditionType;
	ends: ConditionEndType;
}

/**
 * What using an ability cost the hero.
 */
export interface ChatAbilityCost {
	/** What it's paid in: a heroic resource such as Ferocity, or Malice */
	resource: string;
	/** Everything it cost: its own cost, and any extra costs chosen */
	amount: number;
	/** The extra costs that were chosen, if any */
	riders?: ChatAbilityRider[];
	/** How much the hero had before */
	before: number;
	/** True if it was paid; false if there wasn't enough (and the resource can't go below zero), so nothing was spent and the extra costs don't apply */
	paid: boolean;
}

/**
 * What kind of roll: a power roll (2d10, used for tests and abilities), a saving throw (1d10), or plain dice.
 */
export type RollKind = 'power' | 'save' | 'dice';

/**
 * What to roll.
 */
export interface RollSpec {
	kind: RollKind;
	/** For a power roll: the characteristics the roller may add one of (from their hero); empty for none */
	characteristics: Characteristic[];
	/** For plain dice: how many to roll */
	count: number;
	/** For plain dice: how many sides each has */
	sides: number;
}

/**
 * A roll, as the director's app made it.
 */
export interface ChatRoll {
	spec: RollSpec;
	/** For a power roll: the characteristic the roller chose to add, if any */
	characteristic: Characteristic | null;
	/** For a power roll: edges and banes */
	rollState: RollState;
	/** What the dice showed */
	dice: number[];
	/** What was added to the dice, and why (a characteristic, an edge, a modifier the roller gave) */
	bonuses: { label: string, value: number }[];
	total: number;
	/** For a power roll: the tier it reached (after any double edge or bane) */
	tier: number | null;
	/** For a power roll: a natural 19 or 20 */
	critical: boolean;
	/** For a saving throw: whether it succeeded */
	success: boolean | null;
}

/**
 * How a player says something as their hero: in one of the hero's languages, or null for one anyone can understand.
 */
export interface ChatVoice {
	language: string | null;
}
