/**
 * A campaign: a party of heroes played together, with the rules for joining it.
 * Kept in the session; used when hosting, so players can claim (or bring) a hero.
 */
export interface Campaign {
	id: string;
	name: string;
	/** The party: the hero folder whose heroes are in this campaign ('' for heroes in no folder) */
	party: string;
	/** The sourcebooks (built-in and homebrew) heroes in this campaign may use */
	sourcebookIDs: string[];
	/** The level heroes in this campaign are at */
	heroLevel: number;
}
