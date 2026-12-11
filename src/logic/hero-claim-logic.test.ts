import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { Hero } from '@/models/hero';
import { HeroClaimLogic } from '@/logic/hero-claim-logic';

const createHero = (id: string, name: string, folder: string) => {
	return { id: id, name: name, folder: folder } as Hero;
};

const keth = createHero('keth', 'Keth', 'Party');
const lliarion = createHero('lliarion', 'Lliarion', 'Party');
const other = createHero('other', 'Other', 'Elsewhere');
const campaign = FactoryLogic.createCampaign('Party', []);
const campaignHeroes = HeroClaimLogic.getCampaignHeroes([ keth, lliarion, other ], campaign);

describe('HeroClaimLogic', () => {
	test('getCampaignHeroes is the party folder, by name', () => {
		expect(campaignHeroes.map(h => h.id)).toEqual([ 'keth', 'lliarion' ]);
		expect(HeroClaimLogic.getCampaignHeroes([ keth ], null)).toEqual([]);
	});

	test('claim lets a player claim a free hero', () => {
		expect(HeroClaimLogic.claim({}, 'ann', 'Ann', 'keth', campaignHeroes)).toEqual({ ann: { heroID: 'keth', playerName: 'Ann' } });
	});

	test('claim refuses a hero someone else has, or one not in the campaign', () => {
		const claims = { ann: { heroID: 'keth', playerName: 'Ann' } };
		expect(HeroClaimLogic.claim(claims, 'bob', 'Bob', 'keth', campaignHeroes)).toBeNull();
		expect(HeroClaimLogic.claim(claims, 'bob', 'Bob', 'other', campaignHeroes)).toBeNull();
	});

	test('claim swaps a player to another hero, or releases theirs', () => {
		const claims = { ann: { heroID: 'keth', playerName: 'Ann' } };
		expect(HeroClaimLogic.claim(claims, 'ann', 'Ann', 'lliarion', campaignHeroes)).toEqual({ ann: { heroID: 'lliarion', playerName: 'Ann' } });
		expect(HeroClaimLogic.claim(claims, 'ann', 'Ann', null, campaignHeroes)).toEqual({});
	});

	test('tidy drops claims on heroes no longer in the campaign', () => {
		const claims = { ann: { heroID: 'keth', playerName: 'Ann' }, bob: { heroID: 'other', playerName: 'Bob' } };
		expect(Object.keys(HeroClaimLogic.tidy(claims, campaignHeroes))).toEqual([ 'ann' ]);
	});

	test('getClaimableHeroes shows who has each hero', () => {
		const claims = { ann: { heroID: 'keth', playerName: 'Ann' } };
		expect(HeroClaimLogic.getClaimableHeroes(campaignHeroes, claims, 'ann')).toEqual([
			{ id: 'keth', name: 'Keth', description: 'Hero', claimedBy: null, yours: true },
			{ id: 'lliarion', name: 'Lliarion', description: 'Hero', claimedBy: null, yours: false }
		]);
		expect(HeroClaimLogic.getClaimableHeroes(campaignHeroes, claims, 'bob')[0]).toEqual({ id: 'keth', name: 'Keth', description: 'Hero', claimedBy: 'Ann', yours: false });
	});
});
