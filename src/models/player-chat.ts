import { Characteristic } from '@/enums/characteristic';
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
	/** For a power roll: the characteristic to add (from the roller's hero), or null for none */
	characteristic: Characteristic | null;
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
	/** The director's request this answers, if any */
	requestID: string | null;
}

/**
 * The director asking some players for a roll.
 */
export interface ChatRollRequest {
	id: string;
	spec: RollSpec;
	/** The players asked */
	players: ChatParticipant[];
}

/**
 * How a player says something as their hero: in one of the hero's languages, or null for one anyone can understand.
 */
export interface ChatVoice {
	language: string | null;
}
