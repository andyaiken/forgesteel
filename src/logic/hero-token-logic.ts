import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { Utils } from '@/utils/utils';

/**
 * What a hero can spend the party's hero tokens on.
 */
export type HeroTokenSpend = 'surges' | 'save' | 'reroll' | 'stamina';

export const HERO_TOKEN_SPENDS: HeroTokenSpend[] = [ 'surges', 'save', 'reroll', 'stamina' ];

/**
 * The party's hero tokens: a pool any hero can spend from.
 */
export class HeroTokenLogic {
	static readonly MAX_TOKENS = 99;

	/**
	 * Whether something is a kind of spend.
	 */
	static isSpend = (value: unknown): value is HeroTokenSpend => HERO_TOKEN_SPENDS.includes(value as HeroTokenSpend);

	/**
	 * How many tokens a spend costs.
	 */
	static getCost = (spend: HeroTokenSpend) => spend === 'stamina' ? 2 : 1;

	/**
	 * A count of tokens, as a whole number within limits.
	 */
	static sanitizeCount = (value: unknown) => {
		const n = Math.round(Number(value));
		return Number.isFinite(n) ? Math.min(Math.max(n, 0), HeroTokenLogic.MAX_TOKENS) : 0;
	};

	/**
	 * What a spend does, as the rules put it.
	 */
	static describe = (spend: HeroTokenSpend) => {
		switch (spend) {
			case 'surges':
				return 'Gain 2 surges.';
			case 'save':
				return 'Succeed on a saving throw you failed.';
			case 'reroll':
				return 'Reroll a test, and use the new roll.';
			case 'stamina':
				return 'On your turn, or when you take damage, regain stamina equal to your recovery value (before taking the damage).';
		}
	};

	/**
	 * What a spend did, for the log, such as "Keth spent a hero token: 2 surges".
	 */
	static describeSpent = (heroName: string, spend: HeroTokenSpend, hero: Hero | null = null) => {
		const cost = HeroTokenLogic.getCost(spend);
		const spent = `${heroName} spent ${cost === 1 ? 'a hero token' : `${cost} hero tokens`}`;
		switch (spend) {
			case 'surges':
				return `${spent}: 2 surges`;
			case 'save':
				return `${spent} to succeed on a saving throw`;
			case 'reroll':
				return `${spent} to reroll a test`;
			case 'stamina':
				return hero ? `${spent}: ${HeroLogic.getRecoveryValue(hero)} stamina` : `${spent} to regain stamina`;
		}
	};

	/**
	 * Whether a hero can make a spend: the pool has enough, and (to regain stamina) the hero has lost some.
	 */
	static canSpend = (pool: number, spend: HeroTokenSpend, hero: Hero | null = null) => {
		if (pool < HeroTokenLogic.getCost(spend)) {
			return false;
		}
		return (spend !== 'stamina') || !hero || (hero.state.staminaDamage > 0);
	};

	/**
	 * The hero after a spend: 2 more surges, or stamina regained; a saving throw or a reroll doesn't change the hero.
	 */
	static apply = (hero: Hero, spend: HeroTokenSpend): Hero => {
		switch (spend) {
			case 'surges': {
				const copy = Utils.copy(hero);
				copy.state.surges += 2;
				return copy;
			}
			case 'stamina': {
				const copy = Utils.copy(hero);
				copy.state.staminaDamage = Math.max(copy.state.staminaDamage - HeroLogic.getRecoveryValue(copy), 0);
				return copy;
			}
			default:
				return hero;
		}
	};
}
