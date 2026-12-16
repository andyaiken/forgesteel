import { ChatOutcome, ChatRoll, RollSpec } from '@/models/player-chat';
import { Item } from '@/models/item';
import { RollState } from '@/enums/roll-state';

/**
 * A hero something on the table is for, with their name as it was when it was put there.
 */
export interface TableHero {
	id: string;
	name: string;
}

/**
 * Whoever did something with an item on the table: a hero (and the player playing them), or the director.
 * Kept by hero rather than by device, so it still means the same next session.
 */
export interface TableActor {
	/** The hero, or null for the director (or a player who isn't playing a hero) */
	heroID: string | null;
	heroName: string | null;
	playerName: string;
}

/**
 * Something in play: on the table, in front of everyone, until it's dealt with.
 * The table is saved with the session; each player is sent what of it they can see.
 */
export interface TableItem {
	id: string;
	createdAt: number;
	/** Who put it there */
	from: TableActor;
	/** The heroes it's for (who can answer it); empty if anyone can (such as initiative) */
	heroes: TableHero[];
	/** True for something only the director sees, such as what an ability did, to apply */
	directorOnly?: boolean;
	/** If this is the director asking for a roll: what, and the rolls made so far */
	request?: TableRollRequest | null;
	/** If this is the director asking for initiative to be rolled: for which encounter, and (once someone has) how it came out */
	initiative?: TableInitiative | null;
	/** If this is the director asking a question: its answers, and how heroes have answered */
	poll?: TablePoll | null;
	/** If this is the director offering items: the items, and who has taken which */
	offer?: TableItemOffer | null;
	/** If this is what an ability did to its targets: each part, for the director to apply or skip */
	outcomes?: TableOutcomes | null;
}

/**
 * The director asking some heroes for a roll; their results are added as they roll.
 */
export interface TableRollRequest {
	spec: RollSpec;
	/** The edges or banes the director said the roll has (each player can change this) */
	rollState: RollState;
	/** The rolls made so far, in the order they were made */
	results: TableRollResult[];
}

/**
 * One hero's answer to a request for a roll.
 */
export interface TableRollResult {
	actor: TableActor;
	roll: ChatRoll;
}

/**
 * The director asking for initiative to be rolled for an encounter: anyone can roll it, once.
 */
export interface TableInitiative {
	encounterID: string;
	encounterName: string;
	/** The d10, once someone has rolled it */
	roll: ChatRoll | null;
	/** Who rolled it */
	roller: TableActor | null;
	/** Which side acts first: the heroes, on 6 or more */
	side: 'heroes' | 'monsters' | null;
}

/**
 * The director asking some heroes a question with a few answers to choose from: each chooses one, once.
 * It ends when every hero asked has answered, or when the director ends it.
 */
export interface TablePoll {
	question: string;
	options: string[];
	/** If true, nobody is shown who chose what: only how many chose each answer */
	anonymous: boolean;
	/**
	 * The answers so far. In an anonymous poll, players are sent every answer but their own without who gave it
	 * (actor is null), in the order of the options rather than the order they came in.
	 */
	votes: TablePollVote[];
	/** True once it has ended (as kept in the log) */
	closed: boolean;
}

/**
 * One hero's answer to a poll: the index of the option they chose.
 */
export interface TablePollVote {
	actor: TableActor | null;
	option: number;
}

/**
 * The director offering some items to heroes, such as three healing potions found in a chest: each hero can take
 * one at a time, while any are left, and it goes into their inventory.
 * It ends when every item has been taken, or when the director ends it.
 */
export interface TableItemOffer {
	/** What the director said about them, such as where they were found */
	note: string;
	lots: TableItemLot[];
	/** What's been taken so far, in the order it was taken */
	takes: TableItemTake[];
	/** True once it has ended (as kept in the log) */
	closed: boolean;
}

/**
 * One kind of item on offer, and how many of it.
 */
export interface TableItemLot {
	id: string;
	item: Item;
	count: number;
}

/**
 * One item taken from an offer (by lot ID), and by whom.
 */
export interface TableItemTake {
	lotID: string;
	actor: TableActor;
}

/**
 * What an ability did to its targets, for the director to apply.
 */
export interface TableOutcomes {
	/** The ability's entry in the log */
	entryID: string;
	abilityName: string;
	/** Who used it */
	actorName: string;
	outcomes: ChatOutcome[];
}
