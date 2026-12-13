import { Campaign } from '@/models/campaign';
import { Hero } from '@/models/hero';
import { HeroClaims } from '@/logic/hero-claim-logic';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { Utils } from '@/utils/utils';

/**
 * What a player needs to know to pick one of their own heroes for the hosted campaign.
 * Sent with the list of heroes they can claim.
 */
export interface CampaignRules {
	name: string;
	heroLevel: number;
	sourcebookIDs: string[];
}

export class HeroSubmitLogic {
	static getRules = (campaign: Campaign): CampaignRules => {
		return {
			name: campaign.name,
			heroLevel: campaign.heroLevel,
			sourcebookIDs: campaign.sourcebookIDs
		};
	};

	/**
	 * Why this hero can't join the campaign (an empty list if it can).
	 * The player's device checks this before offering the hero; the director's app checks it again, and its answer is the one that counts.
	 * Sourcebooks are those this device knows about: one the hero uses that isn't known here (someone else's homebrew) can't be allowed.
	 */
	static getProblems = (hero: Hero, rules: CampaignRules, sourcebooks: Sourcebook[]): string[] => {
		const problems: string[] = [];

		if (!hero.ancestry || !hero.class) {
			problems.push('It isn\'t finished: it needs an ancestry and a class.');
		} else if (hero.class.level !== rules.heroLevel) {
			problems.push(`It's level ${hero.class.level}; heroes in this campaign are level ${rules.heroLevel}.`);
		}

		hero.sourcebookIDs
			// Some heroes list a blank ID, which isn't a sourcebook
			.filter(id => !!id)
			.filter(id => !rules.sourcebookIDs.includes(id))
			.forEach(id => {
				const sourcebook = sourcebooks.find(sb => sb.id === id);
				if (!sourcebook) {
					problems.push('It uses a homebrew sourcebook the director doesn\'t have.');
				} else if (SourcebookLogic.getElements(sourcebook).length > 0) {
					// A sourcebook with nothing in it can't have contributed anything
					problems.push(`It uses ${sourcebook.name || 'an unnamed sourcebook'}, which this campaign doesn't allow.`);
				}
			});

		return Array.from(new Set(problems));
	};

	/**
	 * Whether a player (by client ID) may put this hero into the campaign, given the director's heroes:
	 * a new hero is added; a hero already in the campaign may be replaced only by the player playing it
	 * (anyone else picks it from the party instead); a hero the director has outside the campaign is left alone.
	 */
	static getConflict = (heroID: string, clientID: string, directorHeroes: Hero[], campaign: Campaign, claims: HeroClaims): string | null => {
		const existing = directorHeroes.find(h => h.id === heroID);
		if (!existing) {
			return null;
		}

		if (existing.folder !== campaign.party) {
			return 'The director already has this hero, outside this campaign.';
		}

		if (claims[clientID]?.heroID === heroID) {
			return null;
		}

		const claimant = Object.values(claims).find(claim => claim.heroID === heroID);
		if (claimant) {
			return `${claimant.playerName || 'Another player'} is playing this hero.`;
		}

		return 'This hero is already in the party; choose it from the party instead.';
	};

	/**
	 * The hero as the director's app keeps it: a copy, in the campaign's party.
	 */
	static prepare = (hero: Hero, campaign: Campaign): Hero => {
		const copy = Utils.copy(hero);
		copy.folder = campaign.party;
		// It's being played, so it's in the party (see PlayerHostLogic.getActiveChanges)
		copy.isActive = true;
		return copy;
	};
}
