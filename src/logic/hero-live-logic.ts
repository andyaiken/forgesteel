import { Encounter } from '@/models/encounter';
import { Hero } from '@/models/hero';
import { Session } from '@/models/session';

export class HeroLiveLogic {
	/**
	 * The started encounter a hero is live in, if any.
	 * If the hero is in more than one, the one the director has selected wins; otherwise, the most recently started one.
	 */
	static getLiveEncounter = (heroID: string, session: Session, selectedElementID: string | null = null): Encounter | null => {
		const encounters = session.encounters.filter(e => e.heroes.some(h => h.id === heroID));
		const selected = encounters.find(e => e.id === selectedElementID);
		if (selected) {
			return selected;
		}
		// Encounters are added to the session as they start
		return encounters.length > 0 ? encounters[encounters.length - 1] : null;
	};

	/**
	 * Where a hero is live right now: a hero in a started encounter is played from the encounter's copy
	 * (which is written back to the hero list when the encounter finishes); otherwise, the hero in the hero list.
	 */
	static getLiveHero = (heroID: string, heroes: Hero[], session: Session, selectedElementID: string | null = null): Hero | null => {
		const encounter = HeroLiveLogic.getLiveEncounter(heroID, session, selectedElementID);
		if (encounter) {
			return encounter.heroes.find(h => h.id === heroID) ?? null;
		}

		return heroes.find(h => h.id === heroID) ?? null;
	};

	/**
	 * A copy of the session with the hero's live encounter copy replaced; null if the hero isn't in an encounter.
	 */
	static setLiveEncounterHero = (hero: Hero, session: Session, selectedElementID: string | null = null): Session | null => {
		const encounter = HeroLiveLogic.getLiveEncounter(hero.id, session, selectedElementID);
		if (!encounter) {
			return null;
		}

		return {
			...session,
			encounters: session.encounters.map(e => e.id === encounter.id ? { ...e, heroes: e.heroes.map(h => h.id === hero.id ? hero : h) } : e)
		};
	};
}
