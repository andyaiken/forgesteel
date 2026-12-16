import { TableActor, TableHero, TableItem, TableItemLot, TableItemOffer } from '@/models/table';
import { Hero } from '@/models/hero';
import { Item } from '@/models/item';
import { Utils } from '@/utils/utils';

/**
 * Item offers: the director offering some items to heroes, who take them one at a time into their inventories.
 */
export class PlayerItemLogic {
	static readonly MAX_NOTE_LENGTH = 200;
	static readonly MAX_LOTS = 10;
	static readonly MAX_COUNT = 20;

	/**
	 * The items as they'll be offered: each a copy with how many of it (a whole number from 1 to MAX_COUNT),
	 * with anything that isn't an item dropped, and at most MAX_LOTS of them.
	 */
	static sanitizeLots = (lots: { item: Item, count: number }[]): TableItemLot[] => {
		if (!Array.isArray(lots)) {
			return [];
		}
		return lots
			.filter(l => l && l.item && (typeof l.item.name === 'string') && Number.isFinite(l.count))
			.map(l => ({
				id: Utils.guid(),
				item: Utils.copy(l.item),
				count: Math.min(PlayerItemLogic.MAX_COUNT, Math.max(1, Math.round(l.count)))
			}))
			.slice(0, PlayerItemLogic.MAX_LOTS);
	};

	/**
	 * A table item for the director offering items to some heroes, with a note (such as where they were found);
	 * null if there are no items, or no heroes to take them.
	 */
	static createOfferItem = (from: TableActor, note: string, lots: { item: Item, count: number }[], heroes: TableHero[], now = Date.now()): TableItem | null => {
		const checked = PlayerItemLogic.sanitizeLots(lots);
		if ((checked.length === 0) || (heroes.length === 0)) {
			return null;
		}
		return {
			id: Utils.guid(),
			createdAt: now,
			from: { ...from },
			heroes: heroes.map(h => ({ ...h })),
			offer: {
				note: (typeof note === 'string') ? note.trim().slice(0, PlayerItemLogic.MAX_NOTE_LENGTH) : '',
				lots: checked,
				takes: [],
				closed: false
			}
		};
	};

	/**
	 * How many of a lot are left to take.
	 */
	static getRemaining = (offer: TableItemOffer, lotID: string) => {
		const lot = offer.lots.find(l => l.id === lotID);
		return lot ? Math.max(0, lot.count - offer.takes.filter(t => t.lotID === lotID).length) : 0;
	};

	/**
	 * Whether a hero can take one of a lot (or, without a lot, any of the offer): it's still open, it's for them,
	 * and there are some left.
	 */
	static canTake = (item: TableItem, heroID: string | null, lotID: string | null = null) => {
		const offer = item.offer;
		if (!offer || !heroID || offer.closed || !item.heroes.some(h => h.id === heroID)) {
			return false;
		}
		const lots = lotID ? offer.lots.filter(l => l.id === lotID) : offer.lots;
		return lots.some(l => PlayerItemLogic.getRemaining(offer, l.id) > 0);
	};

	/**
	 * Whether everything on offer has been taken.
	 */
	static isFinished = (item: TableItem) => {
		return !!item.offer && item.offer.lots.every(l => PlayerItemLogic.getRemaining(item.offer!, l.id) === 0);
	};

	/**
	 * The offer with one of a lot taken by a hero; null if they can't take it
	 * (it's ended, it isn't for them, there's no such lot, or none of it is left).
	 */
	static addTake = (item: TableItem, actor: TableActor, lotID: unknown): TableItem | null => {
		const offer = item.offer;
		if (!offer || (typeof lotID !== 'string') || !PlayerItemLogic.canTake(item, actor.heroID, lotID)) {
			return null;
		}
		return { ...item, offer: { ...offer, takes: [ ...offer.takes, { lotID: lotID, actor: { ...actor } } ] } };
	};

	/**
	 * A copy of a hero with one of an item added to their inventory (which is what makes it theirs to use).
	 */
	static giveItem = (hero: Hero, item: Item): Hero => {
		const copy = Utils.copy(hero);
		const itemCopy = Utils.copy(item);
		itemCopy.id = Utils.guid();
		copy.state.inventory.push(itemCopy);
		return copy;
	};
}
