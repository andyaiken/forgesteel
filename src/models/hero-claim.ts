/**
 * A player's claim on one of the campaign's heroes, held by the director's app while hosting.
 * It's kept by client ID, so a player who disconnects keeps their hero when they come back.
 */
export interface HeroClaim {
	heroID: string;
	/** The player's name, as they last gave it */
	playerName: string;
}

/**
 * One of the campaign's heroes, as a player sees it when choosing.
 */
export interface ClaimableHero {
	id: string;
	name: string;
	/** A one-line summary, such as "Level 1 Dwarf Fury" */
	description: string;
	/** Who has claimed it, if anyone else has */
	claimedBy: string | null;
	/** Whether this player has claimed it */
	yours: boolean;
}
