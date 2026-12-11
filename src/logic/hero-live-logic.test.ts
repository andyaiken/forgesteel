import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { Hero } from '@/models/hero';
import { HeroLiveLogic } from '@/logic/hero-live-logic';

const createHero = (stamina: number) => ({ id: 'keth', name: 'Keth', state: { staminaDamage: stamina } } as unknown as Hero);

describe('HeroLiveLogic.getLiveHero', () => {
	test('is the hero in the hero list when not in an encounter', () => {
		const listed = createHero(0);
		expect(HeroLiveLogic.getLiveHero('keth', [ listed ], FactoryLogic.createSession())).toBe(listed);
	});

	test('is the encounter copy when the hero is in a started encounter', () => {
		const session = FactoryLogic.createSession();
		const encounter = FactoryLogic.createEncounter();
		const copy = createHero(5);
		encounter.heroes.push(copy);
		session.encounters.push(encounter);
		expect(HeroLiveLogic.getLiveHero('keth', [ createHero(0) ], session)).toBe(copy);
	});

	test('is the copy in the most recently started encounter', () => {
		const session = FactoryLogic.createSession();
		const first = FactoryLogic.createEncounter();
		const second = FactoryLogic.createEncounter();
		first.heroes.push(createHero(1));
		const latest = createHero(2);
		second.heroes.push(latest);
		session.encounters.push(first, second);
		expect(HeroLiveLogic.getLiveHero('keth', [], session)).toBe(latest);
	});

	test('is the copy in the encounter the director has selected, if the hero is in it', () => {
		const session = FactoryLogic.createSession();
		const first = FactoryLogic.createEncounter();
		const second = FactoryLogic.createEncounter();
		const selected = createHero(1);
		first.heroes.push(selected);
		second.heroes.push(createHero(2));
		session.encounters.push(first, second);
		expect(HeroLiveLogic.getLiveHero('keth', [], session, first.id)).toBe(selected);
		expect(HeroLiveLogic.getLiveHero('keth', [], session, 'something-else')?.state.staminaDamage).toBe(2);
	});

	test('can replace the copy in the live encounter, leaving others alone', () => {
		const session = FactoryLogic.createSession();
		const first = FactoryLogic.createEncounter();
		const second = FactoryLogic.createEncounter();
		first.heroes.push(createHero(1));
		second.heroes.push(createHero(2));
		session.encounters.push(first, second);

		const updated = HeroLiveLogic.setLiveEncounterHero(createHero(9), session, first.id);
		expect(updated?.encounters[0].heroes[0].state.staminaDamage).toBe(9);
		expect(updated?.encounters[1].heroes[0].state.staminaDamage).toBe(2);
		expect(session.encounters[0].heroes[0].state.staminaDamage).toBe(1);
		expect(HeroLiveLogic.setLiveEncounterHero(createHero(9), FactoryLogic.createSession())).toBeNull();
	});

	test('is null for a hero that isn\'t anywhere', () => {
		expect(HeroLiveLogic.getLiveHero('nobody', [], FactoryLogic.createSession())).toBeNull();
	});
});
