import { Hero } from '@/models/hero';

/**
 * What to do about the copy of a hero on a player's own device, compared with the director's copy
 * (wherever the hero is live: the encounter's copy if it's in one, otherwise the director's hero list).
 * - none: nothing (they match, or a copy is missing)
 * - take: store the director's copy on the player's device
 * - send: send the player's copy to the director
 * - conflict: both have changed since they last matched; the director's copy is taken, and the player is told
 */
export type HeroSyncAction = 'none' | 'take' | 'send' | 'conflict';

export class HeroSyncLogic {
	/**
	 * A short fingerprint of a hero, for telling whether two copies match.
	 * The folder is left out, because the director keeps the hero in the campaign's party while the player keeps it wherever they like.
	 */
	static getKey = (hero: Hero): string => {
		const json = JSON.stringify({ ...hero, folder: '' });
		// djb2
		let hash = 5381;
		for (let i = 0; i < json.length; i++) {
			hash = ((hash * 33) ^ json.charCodeAt(i)) >>> 0;
		}
		return `${json.length.toString(36)}-${hash.toString(36)}`;
	};

	/**
	 * Decide what to do, given the player's copy, the director's copy, and the key of the version both last had (null if unknown).
	 * With no known shared version, the director's copy is taken.
	 */
	static getAction = (own: Hero | null, director: Hero | null, base: string | null): HeroSyncAction => {
		if (!own || !director) {
			return 'none';
		}

		const ownKey = HeroSyncLogic.getKey(own);
		const directorKey = HeroSyncLogic.getKey(director);
		if (ownKey === directorKey) {
			return 'none';
		}
		if ((base === null) || (ownKey === base)) {
			return 'take';
		}
		if (directorKey === base) {
			return 'send';
		}
		return 'conflict';
	};

	/**
	 * Decide how to keep a hero's encounter copy and its copy in the director's hero list in step
	 * (given the key of the version both last had, or null if unknown):
	 * - none: they match
	 * - to-list: the encounter's copy goes to the hero list (the encounter changed it, both did, or nothing is known: the encounter's copy wins)
	 * - to-encounter: the hero list's copy goes to the encounter (only the hero list changed it)
	 */
	static getEncounterAction = (encounterHero: Hero, listHero: Hero, base: string | null): 'none' | 'to-list' | 'to-encounter' => {
		const action = HeroSyncLogic.getAction(listHero, encounterHero, base);
		switch (action) {
			case 'none':
				return 'none';
			case 'send':
				return 'to-encounter';
			default:
				return 'to-list';
		}
	};

	/**
	 * The director's copy, as the player keeps it: in the player's own folder.
	 */
	static toOwnCopy = (director: Hero, own: Hero): Hero => {
		return { ...director, folder: own.folder };
	};
}
