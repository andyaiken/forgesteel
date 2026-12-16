import { ConditionEndType, ConditionType } from '@/enums/condition-type';
import { Ability } from '@/models/ability';
import { Characteristic } from '@/enums/characteristic';
import { Item } from '@/models/item';
import { RollState } from '@/enums/roll-state';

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
	/** If this is the director asking for a roll: what, and from whom */
	request?: ChatRollRequest | null;
	/** If this is a hero using an ability: which, and how its power roll came out */
	ability?: ChatAbility | null;
	/** If this is something that happened in the game (such as a hero ending their turn), rather than something someone said: what */
	notice?: string | null;
	/** If this is the director asking for initiative to be rolled: for which encounter, and (once someone has) how it came out */
	initiative?: ChatInitiative | null;
	/** If this is the director asking players a question: the question, its answers, and how players have answered */
	poll?: ChatPoll | null;
	/** If this is the director offering items to players: the items, and who has taken which */
	offer?: ChatItemOffer | null;
}

/**
 * The director offering some items to players, such as three healing potions found in a chest: each player asked can take
 * one at a time, while any are left, and it goes into their hero's inventory.
 * It ends when every item has been taken, or when the director ends it.
 */
export interface ChatItemOffer {
	lots: ChatItemLot[];
	/** The players who can take them */
	players: ChatParticipant[];
	/** What's been taken so far, in the order it was taken */
	takes: ChatItemTake[];
	closed: boolean;
}

/**
 * One kind of item on offer, and how many of it.
 */
export interface ChatItemLot {
	id: string;
	item: Item;
	count: number;
}

/**
 * One item taken from an offer (by lot ID), and by whom.
 */
export interface ChatItemTake {
	lotID: string;
	player: ChatParticipant;
}

/**
 * The director asking some players a question with a few answers to choose from: each player asked chooses one, once.
 * It ends when everyone asked has answered, or when the director ends it.
 */
export interface ChatPoll {
	question: string;
	options: string[];
	/** If true, nobody is shown who chose what: only how many chose each answer */
	anonymous: boolean;
	/** The players asked */
	players: ChatParticipant[];
	/**
	 * The answers so far. In an anonymous poll, players are sent every answer but their own without who gave it
	 * (player is null), in the order of the options rather than the order they came in.
	 */
	votes: ChatPollVote[];
	closed: boolean;
}

/**
 * One player's answer to a poll: the index of the option they chose.
 */
export interface ChatPollVote {
	player: ChatParticipant | null;
	option: number;
}

/**
 * The director asking for initiative to be rolled for an encounter: anyone can roll it, once.
 */
export interface ChatInitiative {
	encounterID: string;
	encounterName: string;
	/** The d10, once someone has rolled it */
	roll: ChatRoll | null;
	/** Who rolled it (with the hero they're playing, if any) */
	roller: ChatParticipant | null;
	/** Which side acts first: the heroes, on 6 or more */
	side: 'heroes' | 'monsters' | null;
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
	/** If it costs heroic resource: what it cost, and whether the hero had enough to pay it */
	cost?: ChatAbilityCost | null;
	/** What it does to each of its targets, worked out by the director's app, for the director to apply */
	outcomes?: ChatOutcome[];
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
	/** The heroic resource it's paid in, such as Ferocity */
	resource: string;
	amount: number;
	/** How much the hero had before */
	before: number;
	/** True if it was paid; false if the hero didn't have enough (and the resource can't go below zero), so nothing was spent */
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
 * One player's answer to a request for a roll.
 */
export interface ChatRollResult {
	/** The player who rolled */
	player: ChatParticipant;
	/** The hero they rolled for, if they're playing one */
	hero: string | null;
	roll: ChatRoll;
}

/**
 * The director asking some players for a roll; their results are added to it as they roll.
 */
export interface ChatRollRequest {
	id: string;
	spec: RollSpec;
	/** The edges or banes the director said the roll has (each player can change this) */
	rollState: RollState;
	/** The players asked */
	players: ChatParticipant[];
	/** The rolls made so far, in the order they were made */
	results: ChatRollResult[];
}

/**
 * How a player says something as their hero: in one of the hero's languages, or null for one anyone can understand.
 */
export interface ChatVoice {
	language: string | null;
}
