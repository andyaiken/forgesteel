import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { Hero } from '@/models/hero';
import { Options } from '@/models/options';
import { OptionsLogic } from '@/logic/options-logic';

const createPartyHero = (folder: string, level = 1, victories = 0, isActive = true) => {
	const hero = FactoryLogic.createHero();
	hero.folder = folder;
	hero.isActive = isActive;
	hero.class = FactoryLogic.createClass();
	hero.class.level = level;
	hero.state.victories = victories;
	return hero;
};

describe('getHeroCount', () => {
	test('returns the correct hero count when defined in options', () => {
		const options = {
			heroCount: 4
		} as Options;

		expect(OptionsLogic.getHeroCount(options, [])).toBe(4);
	});

	test('returns the correct hero count when a party is defined', () => {
		const heroes: Hero[] = [
			createPartyHero('test'),
			createPartyHero('test'),
			createPartyHero('test'),
			createPartyHero('test'),
			createPartyHero('asdf')
		];
		const options = {
			heroParty: 'test'
		} as Options;

		expect(OptionsLogic.getHeroCount(options, heroes)).toBe(4);
	});

	test('excludes inactive heroes when a party is defined', () => {
		const heroes: Hero[] = [
			createPartyHero('party'),
			createPartyHero('party'),
			createPartyHero('party', 1, 0, false)
		];
		const options = { heroParty: 'party' } as Options;

		expect(OptionsLogic.getHeroCount(options, heroes)).toBe(2);
	});
});

describe('getHeroLevel', () => {
	test('excludes inactive heroes when a party is defined', () => {
		const heroes: Hero[] = [
			createPartyHero('party', 2),
			createPartyHero('party', 4),
			createPartyHero('party', 10, 0, false)
		];
		const options = { heroParty: 'party' } as Options;

		expect(OptionsLogic.getHeroLevel(options, heroes)).toBe(3);
	});
});

describe('getHeroVictories', () => {
	test('excludes inactive heroes when a party is defined', () => {
		const heroes: Hero[] = [
			createPartyHero('party', 1, 2),
			createPartyHero('party', 1, 4),
			createPartyHero('party', 1, 10, false)
		];
		const options = { heroParty: 'party' } as Options;

		expect(OptionsLogic.getHeroVictories(options, heroes)).toBe(3);
	});
});

describe('forEncounter', () => {
	test('returns the settings unchanged when the encounter has no party of its own', () => {
		const options = { heroParty: '', heroCount: 4, heroLevel: 1, heroVictories: 0 } as Options;
		const encounter = FactoryLogic.createEncounter();

		expect(OptionsLogic.forEncounter(options, encounter)).toBe(options);
	});

	test('uses the encounter party in place of the settings party', () => {
		const heroes: Hero[] = [
			createPartyHero('test', 3, 2),
			createPartyHero('test', 3, 2)
		];
		const options = { heroParty: 'test', heroCount: 4, heroLevel: 1, heroVictories: 0 } as Options;
		const encounter = FactoryLogic.createEncounter();
		encounter.party = { count: 6, level: 5, victories: 4 };

		const result = OptionsLogic.forEncounter(options, encounter);
		expect(OptionsLogic.getHeroCount(result, heroes)).toBe(6);
		expect(OptionsLogic.getHeroLevel(result, heroes)).toBe(5);
		expect(OptionsLogic.getHeroVictories(result, heroes)).toBe(4);
		expect(options.heroParty).toBe('test');
	});

	test('uses the heroes in the encounter party folder', () => {
		const heroes: Hero[] = [
			createPartyHero('table-a', 2, 0),
			createPartyHero('table-b', 6, 4),
			createPartyHero('table-b', 6, 4),
			createPartyHero('table-b', 6, 4, false)
		];
		const options = { heroParty: 'table-a', heroCount: 4, heroLevel: 1, heroVictories: 0 } as Options;
		const encounter = FactoryLogic.createEncounter();
		encounter.party = { heroFolder: 'table-b', count: 9, level: 9, victories: 9 };

		const result = OptionsLogic.forEncounter(options, encounter);
		expect(OptionsLogic.getHeroCount(result, heroes)).toBe(2);
		expect(OptionsLogic.getHeroLevel(result, heroes)).toBe(6);
		expect(OptionsLogic.getHeroVictories(result, heroes)).toBe(4);
	});
});
