import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroTokenLogic } from '@/logic/hero-token-logic';

describe('HeroTokenLogic', () => {
	test('regaining stamina costs 2 tokens, everything else 1', () => {
		expect(HeroTokenLogic.getCost('surges')).toBe(1);
		expect(HeroTokenLogic.getCost('save')).toBe(1);
		expect(HeroTokenLogic.getCost('reroll')).toBe(1);
		expect(HeroTokenLogic.getCost('stamina')).toBe(2);
	});

	test('a spend needs enough tokens, and (to regain stamina) a hero who has lost some', () => {
		const hero = FactoryLogic.createHero();
		expect(HeroTokenLogic.canSpend(1, 'surges', hero)).toBe(true);
		expect(HeroTokenLogic.canSpend(0, 'surges', hero)).toBe(false);
		expect(HeroTokenLogic.canSpend(1, 'stamina')).toBe(false);
		expect(HeroTokenLogic.canSpend(2, 'stamina', hero)).toBe(false);
		hero.state.staminaDamage = 5;
		expect(HeroTokenLogic.canSpend(2, 'stamina', hero)).toBe(true);
	});

	test('a spend gives the hero 2 surges or regained stamina; a save or reroll doesn\'t change the hero', () => {
		const hero = FactoryLogic.createHero();
		hero.state.staminaDamage = 100;
		expect(HeroTokenLogic.apply(hero, 'surges').state.surges).toBe(hero.state.surges + 2);
		expect(HeroTokenLogic.apply(hero, 'stamina').state.staminaDamage).toBe(100 - HeroLogic.getRecoveryValue(hero));
		expect(HeroTokenLogic.apply(hero, 'save')).toBe(hero);
		expect(hero.state.surges).toBe(0);
	});

	test('counts are whole numbers within limits', () => {
		expect(HeroTokenLogic.sanitizeCount(-3)).toBe(0);
		expect(HeroTokenLogic.sanitizeCount(2.4)).toBe(2);
		expect(HeroTokenLogic.sanitizeCount('x')).toBe(0);
		expect(HeroTokenLogic.sanitizeCount(1000)).toBe(HeroTokenLogic.MAX_TOKENS);
		expect(HeroTokenLogic.isSpend('surges')).toBe(true);
		expect(HeroTokenLogic.isSpend('gold')).toBe(false);
	});
});
