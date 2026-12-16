import { Hero } from '@/models/hero';
import { HeroClaims } from '@/logic/hero-claim-logic';
import { HeroLiveLogic } from '@/logic/hero-live-logic';
import { HeroSyncLogic } from '@/logic/hero-sync-logic';
import { Session } from '@/models/session';
import { Utils } from '@/utils/utils';

/**
 * What the director's app has, as the sync sees it each time it runs.
 */
export interface CampaignHeroSyncInput {
	/** The hosted campaign's heroes, from the director's hero list */
	campaignHeroes: Hero[];
	claims: HeroClaims;
	session: Session;
	selectedElementID: string | null;
}

/**
 * What to save: heroes for the director's hero list, and the session (null if it hasn't changed).
 */
export interface CampaignHeroSyncSaves {
	heroes: Hero[];
	session: Session | null;
}

/**
 * While hosting a campaign:
 * - its heroes are the ones that could be played, and a hero is in the party (active) exactly when a player has claimed it;
 *   this changes the director's heroes, and stays as it was left when hosting stops
 * - each of its heroes' encounter copy and hero-list copy are kept in step, both ways (the encounter's copy wins if both changed);
 *   Finish still writes the encounter's copy, with rewards, to the hero list
 *
 * This is the only thing that writes campaign heroes while hosting, so one change can't overwrite another, and it saves each hero at most once a run.
 * Its saves take a moment to come back as the heroes and session it's given; until they all have (see saved), it waits, rather than mistake
 * what it's given (the copies from before its saves) for changes someone else made, and copy them back.
 */
export class CampaignHeroSync {
	// For each hero: the encounter it was last kept in step with, and the version both copies last had
	private bases: Record<string, { encounterID: string, key: string }> = {};
	// How many of the last run's saves haven't come back yet
	private saving = 0;

	/**
	 * Forget everything (when hosting stops, or the campaign changes).
	 */
	reset = () => {
		this.bases = {};
	};

	/**
	 * Whether some of the last run's saves haven't come back yet.
	 */
	isSaving = () => this.saving > 0;

	/**
	 * Work out what to save, given what the director's app has now; null if there's nothing, or if it's still waiting for its last saves.
	 * Each save must be reported (with saved) once it has come back, whether or not it succeeded.
	 */
	run = (input: CampaignHeroSyncInput): CampaignHeroSyncSaves | null => {
		if (this.saving > 0) {
			return null;
		}

		const claimedIDs = new Set(Object.values(input.claims).map(c => c.heroID));
		const heroes: Hero[] = [];
		let session: Session | null = null;
		input.campaignHeroes.forEach(listHero => {
			const active = claimedIDs.has(listHero.id);
			// The hero list's copy, with only whether it's active changed, if that's all that needs saving
			const saveActive = () => {
				if (listHero.isActive !== active) {
					heroes.push({ ...listHero, isActive: active });
				}
			};

			const encounter = HeroLiveLogic.getLiveEncounter(listHero.id, session ?? input.session, input.selectedElementID);
			const encounterHero = encounter?.heroes.find(h => h.id === listHero.id);
			if (!encounter || !encounterHero) {
				delete this.bases[listHero.id];
				saveActive();
				return;
			}

			// When the hero's live encounter changes (the director selects another encounter it's in), that encounter's copy
			// may be out of date, so it's brought up to date from the hero list rather than the other way round
			const previous = this.bases[listHero.id];
			const base = previous ? (previous.encounterID === encounter.id ? previous.key : HeroSyncLogic.getKey(encounterHero)) : null;
			const setBase = (key: string) => this.bases[listHero.id] = { encounterID: encounter.id, key: key };

			switch (HeroSyncLogic.getEncounterAction(encounterHero, listHero, base)) {
				case 'none':
					setBase(HeroSyncLogic.getKey(listHero));
					saveActive();
					break;
				case 'to-list':
					setBase(HeroSyncLogic.getKey(encounterHero));
					heroes.push({ ...Utils.copy(encounterHero), folder: listHero.folder, isActive: active });
					break;
				case 'to-encounter':
					setBase(HeroSyncLogic.getKey(listHero));
					session = HeroLiveLogic.setLiveEncounterHero({ ...Utils.copy(listHero), folder: encounterHero.folder }, session ?? input.session, input.selectedElementID);
					saveActive();
					break;
			}
		});

		this.saving = heroes.length + (session ? 1 : 0);
		return this.saving > 0 ? { heroes: heroes, session: session } : null;
	};

	/**
	 * One of the last run's saves has come back. Returns true if that was the last of them, when it should run again
	 * (the saves will usually have changed what it's given, but may not have).
	 */
	saved = () => {
		this.saving = Math.max(0, this.saving - 1);
		return this.saving === 0;
	};
}
