import { describe, expect, test } from 'vitest';
import { Hero } from '@/models/hero';
import { HeroSyncLogic } from '@/logic/hero-sync-logic';

const createHero = (stamina: number, folder = 'Mine') => ({ id: 'keth', name: 'Keth', folder: folder, state: { staminaDamage: stamina } } as unknown as Hero);

const original = createHero(0);
const base = HeroSyncLogic.getKey(original);

describe('HeroSyncLogic.getKey', () => {
	test('ignores the folder and whether it\'s active, but not anything else', () => {
		expect(HeroSyncLogic.getKey(createHero(0, 'Party'))).toBe(base);
		// Otherwise the director's hero list (active when claimed) and an encounter's copy would keep overwriting each other
		expect(HeroSyncLogic.getKey({ ...original, isActive: true })).toBe(base);
		expect(HeroSyncLogic.getKey({ ...original, isActive: false })).toBe(base);
		expect(HeroSyncLogic.getKey(createHero(1))).not.toBe(base);
	});
});

describe('HeroSyncLogic.getAction', () => {
	test('does nothing when they match, or the director has no copy', () => {
		expect(HeroSyncLogic.getAction(original, createHero(0, 'Party'), base)).toBe('none');
		expect(HeroSyncLogic.getAction(original, null, base)).toBe('none');
		expect(HeroSyncLogic.getAction(null, null, base)).toBe('none');
	});

	test('takes the director\'s copy when the player has none', () => {
		expect(HeroSyncLogic.getAction(null, original, base)).toBe('take');
		expect(HeroSyncLogic.getAction(null, original, null)).toBe('take');
	});

	test('takes the director\'s copy when only the director changed it, or nothing is known', () => {
		expect(HeroSyncLogic.getAction(original, createHero(3), base)).toBe('take');
		expect(HeroSyncLogic.getAction(createHero(1), createHero(3), null)).toBe('take');
	});

	test('sends the player\'s copy when only the player changed it', () => {
		expect(HeroSyncLogic.getAction(createHero(1), original, base)).toBe('send');
	});

	test('is a conflict when both changed it', () => {
		expect(HeroSyncLogic.getAction(createHero(1), createHero(2), base)).toBe('conflict');
	});
});

describe('HeroSyncLogic.toOwnCopy', () => {
	test('keeps the player\'s folder', () => {
		expect(HeroSyncLogic.toOwnCopy(createHero(2, 'Party'), original)).toMatchObject({ folder: 'Mine', state: { staminaDamage: 2 } });
	});

	test('keeps the director\'s folder when the player has no copy yet', () => {
		expect(HeroSyncLogic.toOwnCopy(createHero(2, 'Party'), null)).toMatchObject({ folder: 'Party', state: { staminaDamage: 2 } });
	});
});

describe('HeroSyncLogic.getEncounterAction', () => {
	test('does nothing when the encounter and the hero list match', () => {
		expect(HeroSyncLogic.getEncounterAction(createHero(0, 'Party'), original, base)).toBe('none');
	});

	test('sends the encounter\'s changes to the hero list, and the hero list\'s to the encounter', () => {
		expect(HeroSyncLogic.getEncounterAction(createHero(4), original, base)).toBe('to-list');
		expect(HeroSyncLogic.getEncounterAction(original, createHero(4), base)).toBe('to-encounter');
	});

	test('lets the encounter win when both changed, or nothing is known', () => {
		expect(HeroSyncLogic.getEncounterAction(createHero(4), createHero(5), base)).toBe('to-list');
		expect(HeroSyncLogic.getEncounterAction(original, createHero(5), null)).toBe('to-list');
	});
});
