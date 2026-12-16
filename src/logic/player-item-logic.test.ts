import { describe, expect, test } from 'vitest';
import { ChatParticipant } from '@/models/player-chat';
import { ConsumableData } from '@/data/items/consumable-data';
import { FactoryLogic } from '@/logic/factory-logic';
import { PlayerItemLogic } from '@/logic/player-item-logic';

const director: ChatParticipant = { id: 'director', name: 'Director' };
const ann: ChatParticipant = { id: 'ann', name: 'Ann', heroName: 'Keth' };
const bob: ChatParticipant = { id: 'bob', name: 'Bob', heroName: 'Lliarion' };

const potions = [ { item: ConsumableData.healingPotion, count: 3 } ];

describe('PlayerItemLogic', () => {
	test('counts are whole numbers within limits, and there have to be some items and someone to take them', () => {
		const lots = PlayerItemLogic.sanitizeLots([ { item: ConsumableData.healingPotion, count: 0 }, { item: ConsumableData.buzzBalm, count: 99.4 } ]);
		expect(lots.map(l => l.count)).toEqual([ 1, PlayerItemLogic.MAX_COUNT ]);

		expect(PlayerItemLogic.createOfferEntry(director, '', [], [ 'ann' ], [ director, ann ])).toBeNull();
		expect(PlayerItemLogic.createOfferEntry(director, '', potions, [ 'carl', 'director' ], [ director, ann ])).toBeNull();

		const entry = PlayerItemLogic.createOfferEntry(director, '  In the chest  ', potions, [ 'ann', 'bob' ], [ director, ann, bob ])!;
		expect(entry.text).toBe('In the chest');
		expect(entry.offer?.players.map(p => p.id)).toEqual([ 'ann', 'bob' ]);
	});

	test('players asked take one at a time while any are left, and the offer ends when they\'re gone', () => {
		const entry = PlayerItemLogic.createOfferEntry(director, '', potions, [ 'ann', 'bob' ], [ director, ann, bob ])!;
		const lotID = entry.offer!.lots[0].id;
		expect(PlayerItemLogic.addTake(entry, director, lotID)).toBeNull();
		expect(PlayerItemLogic.addTake(entry, ann, 'nope')).toBeNull();

		const one = PlayerItemLogic.addTake(entry, ann, lotID)!;
		const two = PlayerItemLogic.addTake(one, ann, lotID)!;
		expect(PlayerItemLogic.getRemaining(two.offer!, lotID)).toBe(1);
		expect(two.offer!.closed).toBe(false);

		const three = PlayerItemLogic.addTake(two, bob, lotID)!;
		expect(three.offer!.closed).toBe(true);
		expect(PlayerItemLogic.addTake(three, bob, lotID)).toBeNull();
	});

	test('once ended, nothing more can be taken', () => {
		const entry = PlayerItemLogic.close(PlayerItemLogic.createOfferEntry(director, '', potions, [ 'ann' ], [ director, ann ])!);
		expect(PlayerItemLogic.canTake(entry.offer!, 'ann')).toBe(false);
	});

	test('an item given to a hero is a new copy in their inventory', () => {
		const hero = FactoryLogic.createHero();
		const given = PlayerItemLogic.giveItem(PlayerItemLogic.giveItem(hero, ConsumableData.healingPotion), ConsumableData.healingPotion);
		expect(hero.state.inventory).toHaveLength(0);
		expect(given.state.inventory.map(i => i.name)).toEqual([ 'Healing Potion', 'Healing Potion' ]);
		expect(new Set(given.state.inventory.map(i => i.id)).size).toBe(2);
	});
});
