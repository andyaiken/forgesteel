import { ClaimableHero, HeroClaim } from '@/models/hero-claim';
import { Campaign } from '@/models/campaign';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';

export type HeroClaims = Record<string, HeroClaim>;

export class HeroClaimLogic {
	/**
	 * The heroes players can claim in a campaign: every hero in its party folder.
	 */
	static getCampaignHeroes = (heroes: Hero[], campaign: Campaign | null) => {
		if (!campaign) {
			return [];
		}
		return heroes
			.filter(h => h.folder === campaign.party)
			.sort((a, b) => a.name.localeCompare(b.name));
	};

	/**
	 * The campaign's heroes that players have claimed: the heroes being played.
	 */
	static getClaimedHeroes = (campaignHeroes: Hero[], claims: HeroClaims) => {
		const claimed = new Set(Object.values(claims).map(c => c.heroID));
		return campaignHeroes.filter(h => claimed.has(h.id));
	};

	/**
	 * A player claims a hero, or gives theirs up (heroID = null).
	 * Returns the new claims, or null if the claim isn't allowed: the hero isn't in the campaign, or someone else has it.
	 * A player can only have one hero, so claiming another gives up the first.
	 */
	static claim = (claims: HeroClaims, clientID: string, playerName: string, heroID: string | null, campaignHeroes: Hero[]): HeroClaims | null => {
		const copy = { ...claims };

		if (heroID === null) {
			delete copy[clientID];
			return copy;
		}

		if (!campaignHeroes.some(h => h.id === heroID)) {
			return null;
		}

		const holder = Object.entries(claims).find(([ id, claim ]) => (claim.heroID === heroID) && (id !== clientID));
		if (holder) {
			return null;
		}

		copy[clientID] = { heroID: heroID, playerName: playerName };
		return copy;
	};

	/**
	 * Drop claims on heroes that are no longer in the campaign (moved to another folder, deleted, or the campaign changed).
	 */
	static tidy = (claims: HeroClaims, campaignHeroes: Hero[]): HeroClaims => {
		return Object.fromEntries(Object.entries(claims).filter(([ , claim ]) => campaignHeroes.some(h => h.id === claim.heroID)));
	};

	/**
	 * The campaign's heroes as one player sees them: who has each one, and which is theirs.
	 */
	static getClaimableHeroes = (campaignHeroes: Hero[], claims: HeroClaims, clientID: string): ClaimableHero[] => {
		return campaignHeroes.map(hero => {
			const holder = Object.entries(claims).find(([ , claim ]) => claim.heroID === hero.id);
			return {
				id: hero.id,
				name: hero.name || 'Unnamed Hero',
				description: HeroLogic.getHeroDescription(hero),
				claimedBy: (holder && (holder[0] !== clientID)) ? holder[1].playerName : null,
				yours: !!holder && (holder[0] === clientID)
			};
		});
	};
}
