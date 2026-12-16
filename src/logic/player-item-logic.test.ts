import { TableActor, TableHero } from '@/models/table';
import { describe, expect, test } from 'vitest';
import { ConsumableData } from '@/data/items/consumable-data';
import { FactoryLogic } from '@/logic/factory-logic';
import { PlayerItemLogic } from '@/logic/player-item-logic';
import { TableLogic } from '@/logic/table-logic';

const keth: TableHero = { id: 'keth', name: 'Keth' };
const lliarion: TableHero = { id: 'lliarion', name: 'Lliarion' };
const ann: TableActor = { heroID: 'keth', heroName: 'Keth', playerName: 'Ann' };
const bob: TableActor = { heroID: 'lliarion', heroName: 'Lliarion', playerName: 'Bob' };
const director = TableLogic.DIRECTOR_ACTOR;

const potions = [ { item: ConsumableData.healingPotion, count: 3 } ];

describe('PlayerItemLogic', () => {
	test('counts are whole numbers within limits, and there have to be some items and some heroes to take them', () => {
		const lots = PlayerItemLogic.sanitizeLots([ { item: ConsumableData.healingPotion, count: 0 }, { item: ConsumableData.buzzBalm, count: 99.4 } ]);
		expect(lots.map(l => l.count)).toEqual([ 1, PlayerItemLogic.MAX_COUNT ]);

		expect(PlayerItemLogic.createOfferItem(director, '', [], [ keth ])).toBeNull();
		expect(PlayerItemLogic.createOfferItem(director, '', potions, [])).toBeNull();

		const item = PlayerItemLogic.createOfferItem(director, '  In the chest  ', potions, [ keth, lliarion ])!;
		expect(item.offer!.note).toBe('In the chest');
		expect(item.heroes.map(h => h.id)).toEqual([ 'keth', 'lliarion' ]);
	});

	test('heroes offered take one at a time while any are left, and it\'s finished when they\'re gone', () => {
		const item = PlayerItemLogic.createOfferItem(director, '', potions, [ keth, lliarion ])!;
		const lotID = item.offer!.lots[0].id;
		expect(PlayerItemLogic.addTake(item, director, lotID)).toBeNull();
		expect(PlayerItemLogic.addTake(item, { heroID: 'cat', heroName: 'Cat', playerName: 'Cy' }, lotID)).toBeNull();
		expect(PlayerItemLogic.addTake(item, ann, 'nope')).toBeNull();

		const one = PlayerItemLogic.addTake(item, ann, lotID)!;
		const two = PlayerItemLogic.addTake(one, ann, lotID)!;
		expect(PlayerItemLogic.getRemaining(two.offer!, lotID)).toBe(1);
		expect(PlayerItemLogic.isFinished(two)).toBe(false);

		const three = PlayerItemLogic.addTake(two, bob, lotID)!;
		expect(PlayerItemLogic.isFinished(three)).toBe(true);
		expect(PlayerItemLogic.addTake(three, bob, lotID)).toBeNull();
	});

	test('once ended, nothing more can be taken', () => {
		const item = TableLogic.close(PlayerItemLogic.createOfferItem(director, '', potions, [ keth ])!);
		expect(PlayerItemLogic.canTake(item, 'keth')).toBe(false);
	});

	test('an item given to a hero is a new copy in their inventory', () => {
		const hero = FactoryLogic.createHero();
		const given = PlayerItemLogic.giveItem(PlayerItemLogic.giveItem(hero, ConsumableData.healingPotion), ConsumableData.healingPotion);
		expect(hero.state.inventory).toHaveLength(0);
		expect(given.state.inventory.map(i => i.name)).toEqual([ 'Healing Potion', 'Healing Potion' ]);
		expect(new Set(given.state.inventory.map(i => i.id)).size).toBe(2);
	});
});
