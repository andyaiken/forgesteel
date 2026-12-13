import { describe, expect, test, vi } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { Hero } from '@/models/hero';
import { HeroSubmitLogic } from '@/logic/hero-submit-logic';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';

const createHero = (level: number, sourcebookIDs: string[]) => {
	const hero = FactoryLogic.createHero();
	hero.id = 'mine';
	hero.sourcebookIDs = sourcebookIDs;
	hero.folder = 'My Heroes';
	hero.ancestry = FactoryLogic.createAncestry();
	hero.class = FactoryLogic.createClass();
	hero.class.level = level;
	return hero;
};

const full = { id: 'full', name: 'Full' } as Sourcebook;
const empty = { id: 'empty', name: 'Empty' } as Sourcebook;
// Only the 'full' sourcebook has anything in it
vi.spyOn(SourcebookLogic, 'getElements').mockImplementation(sb => (sb.id === 'full' ? [ {} ] : []) as ReturnType<typeof SourcebookLogic.getElements>);

const campaign = FactoryLogic.createCampaign('Party', [ 'core' ]);
const rules = HeroSubmitLogic.getRules(campaign);

describe('HeroSubmitLogic.getProblems', () => {
	test('accepts a finished hero at the campaign level, from allowed sourcebooks', () => {
		expect(HeroSubmitLogic.getProblems(createHero(1, [ 'core' ]), rules, [])).toEqual([]);
	});

	test('rejects an unfinished hero', () => {
		const hero = createHero(1, [ 'core' ]);
		hero.class = null;
		expect(HeroSubmitLogic.getProblems(hero, rules, [])).toHaveLength(1);
	});

	test('rejects a hero at another level', () => {
		expect(HeroSubmitLogic.getProblems(createHero(2, [ 'core' ]), rules, [])[0]).toContain('level 2');
	});

	test('rejects sourcebooks the campaign doesn\'t allow, unless they\'re empty', () => {
		expect(HeroSubmitLogic.getProblems(createHero(1, [ 'core', 'full' ]), rules, [ full ])[0]).toContain('Full');
		expect(HeroSubmitLogic.getProblems(createHero(1, [ 'core', 'empty' ]), rules, [ empty ])).toEqual([]);
		expect(HeroSubmitLogic.getProblems(createHero(1, [ 'core', 'unknown' ]), rules, [])[0]).toContain('doesn\'t have');
		expect(HeroSubmitLogic.getProblems(createHero(1, [ 'core', '' ]), rules, [])).toEqual([]);
	});
});

describe('HeroSubmitLogic.getConflict', () => {
	const inParty = { id: 'mine', folder: 'Party' } as Hero;
	const elsewhere = { id: 'mine', folder: 'Elsewhere' } as Hero;

	test('allows a new hero', () => {
		expect(HeroSubmitLogic.getConflict('mine', 'ann', [], campaign, {})).toBeNull();
	});

	test('allows replacing a campaign hero that only this player is playing', () => {
		expect(HeroSubmitLogic.getConflict('mine', 'ann', [ inParty ], campaign, { ann: { heroID: 'mine', playerName: 'Ann' } })).toBeNull();
	});

	test('refuses a campaign hero nobody is playing (it can be chosen instead)', () => {
		expect(HeroSubmitLogic.getConflict('mine', 'ann', [ inParty ], campaign, {})).toContain('choose it');
	});

	test('refuses a hero someone else is playing, or one outside the campaign', () => {
		expect(HeroSubmitLogic.getConflict('mine', 'ann', [ inParty ], campaign, { bob: { heroID: 'mine', playerName: 'Bob' } })).toContain('Bob');
		expect(HeroSubmitLogic.getConflict('mine', 'ann', [ elsewhere ], campaign, {})).toContain('outside');
	});
});

describe('HeroSubmitLogic.prepare', () => {
	test('puts a copy in the campaign\'s party, as active (it\'s being played)', () => {
		const hero = { ...createHero(1, []), isActive: false };
		const prepared = HeroSubmitLogic.prepare(hero, campaign);
		expect(prepared.folder).toBe('Party');
		expect(prepared.isActive).toBe(true);
		expect(hero.folder).toBe('My Heroes');
		expect(hero.isActive).toBe(false);
	});
});
