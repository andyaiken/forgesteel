import { ChatEntry, ChatItemLot, ChatItemOffer, ChatParticipant } from '@/models/player-chat';
import { Hero } from '@/models/hero';
import { Item } from '@/models/item';
import { Utils } from '@/utils/utils';

/**
 * Item offers: the director offering some items to players, who take them one at a time into their heroes' inventories.
 */
export class PlayerItemLogic {
	static readonly MAX_NOTE_LENGTH = 200;
	static readonly MAX_LOTS = 10;
	static readonly MAX_COUNT = 20;

	/**
	 * The items as they'll be offered: each a copy with how many of it (a whole number from 1 to MAX_COUNT),
	 * with anything that isn't an item dropped, and at most MAX_LOTS of them.
	 */
	static sanitizeLots = (lots: { item: Item, count: number }[]): ChatItemLot[] => {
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
	 * A chat entry for the director offering items, said to everyone, with a note (such as where they were found);
	 * null if there are no items, or no one connected is asked.
	 *
	 * @param participants everyone connected
	 */
	static createOfferEntry = (from: ChatParticipant, note: string, lots: { item: Item, count: number }[], playerIDs: string[], participants: ChatParticipant[], now = Date.now()): ChatEntry | null => {
		const checked = PlayerItemLogic.sanitizeLots(lots);
		const players = participants.filter(p => playerIDs.includes(p.id) && (p.id !== from.id));
		if ((checked.length === 0) || (players.length === 0)) {
			return null;
		}
		const offer: ChatItemOffer = {
			lots: checked,
			players: players.map(p => ({ ...p })),
			takes: [],
			closed: false
		};
		return {
			id: Utils.guid(),
			sentAt: now,
			from: { ...from },
			to: null,
			text: (typeof note === 'string') ? note.trim().slice(0, PlayerItemLogic.MAX_NOTE_LENGTH) : '',
			hero: null,
			language: null,
			offer: offer
		};
	};

	/**
	 * How many of a lot are left to take.
	 */
	static getRemaining = (offer: ChatItemOffer, lotID: string) => {
		const lot = offer.lots.find(l => l.id === lotID);
		return lot ? Math.max(0, lot.count - offer.takes.filter(t => t.lotID === lotID).length) : 0;
	};

	/**
	 * Whether a participant can take one of a lot (or, without a lot, any of the offer): it's still open,
	 * they were asked, and there are some left.
	 */
	static canTake = (offer: ChatItemOffer, participantID: string, lotID: string | null = null) => {
		if (offer.closed || !offer.players.some(p => p.id === participantID)) {
			return false;
		}
		const lots = lotID ? offer.lots.filter(l => l.id === lotID) : offer.lots;
		return lots.some(l => PlayerItemLogic.getRemaining(offer, l.id) > 0);
	};

	/**
	 * The offer's entry with one of a lot taken by a player, ended once nothing is left;
	 * null if they can't take it (it's ended, they weren't asked, there's no such lot, or none of it is left).
	 */
	static addTake = (entry: ChatEntry, player: ChatParticipant, lotID: unknown): ChatEntry | null => {
		const offer = entry.offer;
		if (!offer || (typeof lotID !== 'string') || !PlayerItemLogic.canTake(offer, player.id, lotID)) {
			return null;
		}
		const next: ChatItemOffer = { ...offer, takes: [ ...offer.takes, { lotID: lotID, player: { ...player } } ] };
		next.closed = next.lots.every(l => PlayerItemLogic.getRemaining(next, l.id) === 0);
		return { ...entry, offer: next };
	};

	/**
	 * The offer's entry, ended: nothing more can be taken.
	 */
	static close = (entry: ChatEntry): ChatEntry => {
		return entry.offer ? { ...entry, offer: { ...entry.offer, closed: true } } : entry;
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
