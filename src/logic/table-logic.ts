import { ChatEntry, ChatParticipant, DIRECTOR_CHAT_ID } from '@/models/player-chat';
import { TableActor, TableItem } from '@/models/table';
import { AbilityOutcomeLogic } from '@/logic/ability-outcome-logic';
import { PlayerItemLogic } from '@/logic/player-item-logic';
import { PlayerPollLogic } from '@/logic/player-poll-logic';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { Utils } from '@/utils/utils';

/**
 * Who's looking at the table: the director (who sees everything), or a player (playing a hero, or not yet).
 */
export type TableViewer = { director: true } | { director: false, heroID: string | null };

export const DIRECTOR_VIEWER: TableViewer = { director: true };

/**
 * The table: what's in play, until it's dealt with.
 */
export class TableLogic {
	static readonly DIRECTOR_ACTOR: TableActor = { heroID: null, heroName: null, playerName: 'Director' };

	private static readonly DIRECTOR: ChatParticipant = { id: DIRECTOR_CHAT_ID, name: 'Director' };

	/**
	 * How someone who did something is named to whoever's looking: "You", "Keth (Ann)", "Ann", or "Director".
	 */
	static getActorName = (actor: TableActor, viewer: TableViewer) => {
		if (actor.heroID && !viewer.director && (viewer.heroID === actor.heroID)) {
			return 'You';
		}
		if (!actor.heroID && viewer.director && (actor.playerName === TableLogic.DIRECTOR_ACTOR.playerName)) {
			return 'You';
		}
		return actor.heroName ? `${actor.heroName} (${actor.playerName})` : actor.playerName;
	};

	/**
	 * How a hero an item is for is named to whoever's looking.
	 */
	static getHeroName = (hero: { id: string, name: string }, viewer: TableViewer) => {
		return !viewer.director && (viewer.heroID === hero.id) ? 'You' : hero.name;
	};

	/**
	 * Whether an item has been dealt with, and should leave the table.
	 */
	static isFinished = (item: TableItem) => {
		if (item.request) {
			return PlayerRollLogic.isFinished(item);
		}
		if (item.initiative) {
			return !!item.initiative.roll;
		}
		if (item.poll) {
			return PlayerPollLogic.isFinished(item);
		}
		if (item.offer) {
			return PlayerItemLogic.isFinished(item);
		}
		if (item.outcomes) {
			return AbilityOutcomeLogic.getPendingCount(item.outcomes.outcomes) === 0;
		}
		return false;
	};

	/**
	 * Whether an item is waiting on whoever's looking: a hero it asks something of who hasn't answered, anyone for initiative,
	 * or the director for what an ability did.
	 */
	static isWaitingOn = (item: TableItem, viewer: TableViewer) => {
		if (viewer.director) {
			return !!item.outcomes || !!item.initiative;
		}
		if (item.initiative) {
			return !item.initiative.roll;
		}
		if (item.request) {
			return PlayerRollLogic.canAnswer(item, viewer.heroID);
		}
		if (item.poll) {
			return PlayerPollLogic.canVote(item, viewer.heroID);
		}
		if (item.offer) {
			return PlayerItemLogic.canTake(item, viewer.heroID);
		}
		return false;
	};

	/**
	 * What of the table someone can see: the director sees everything, and players everything not kept for the director.
	 */
	static getVisible = (table: TableItem[], viewer: TableViewer) => {
		return viewer.director ? table : table.filter(item => !item.directorOnly);
	};

	/**
	 * An item as someone is sent it (an anonymous poll doesn't say who answered what).
	 */
	static forReader = (item: TableItem, viewer: TableViewer): TableItem => {
		if (item.poll && !viewer.director) {
			return { ...item, poll: PlayerPollLogic.forReader(item.poll, viewer.heroID) };
		}
		return item;
	};

	/**
	 * The table as a player is sent it: what they can see, as they can see it.
	 */
	static getForPlayer = (table: TableItem[], heroID: string | null): TableItem[] => {
		const viewer: TableViewer = { director: false, heroID: heroID };
		return TableLogic.getVisible(table, viewer).map(item => TableLogic.forReader(item, viewer));
	};

	/**
	 * The items in the order to show them: what's waiting on whoever's looking first, then the rest; each oldest first.
	 */
	static sort = (items: TableItem[], viewer: TableViewer) => {
		const waiting = items.filter(i => TableLogic.isWaitingOn(i, viewer));
		const rest = items.filter(i => !TableLogic.isWaitingOn(i, viewer));
		const byAge = (a: TableItem, b: TableItem) => a.createdAt - b.createdAt;
		return [ ...waiting.sort(byAge), ...rest.sort(byAge) ];
	};

	/**
	 * How many items are waiting on whoever's looking.
	 */
	static getWaitingCount = (items: TableItem[], viewer: TableViewer) => {
		return items.filter(i => TableLogic.isWaitingOn(i, viewer)).length;
	};

	/**
	 * The table with an item added.
	 */
	static add = (table: TableItem[], item: TableItem) => [ ...table, item ];

	/**
	 * The table with an item replaced by a new version of it.
	 */
	static replace = (table: TableItem[], item: TableItem) => table.map(i => i.id === item.id ? item : i);

	/**
	 * The item as it ended: closed, if it can be.
	 */
	static close = (item: TableItem): TableItem => {
		if (item.poll) {
			return { ...item, poll: { ...item.poll, closed: true } };
		}
		if (item.offer) {
			return { ...item, offer: { ...item.offer, closed: true } };
		}
		return item;
	};

	/**
	 * Take an item off the table, as it ended: returns the table without it, and its record for the log
	 * (only the director's log, for something only the director could see).
	 */
	static finish = (table: TableItem[], item: TableItem, now = Date.now()): { table: TableItem[], record: ChatEntry } => {
		return {
			table: table.filter(i => i.id !== item.id),
			record: {
				id: Utils.guid(),
				sentAt: now,
				from: { ...TableLogic.DIRECTOR },
				to: item.directorOnly ? { ...TableLogic.DIRECTOR } : null,
				text: '',
				record: TableLogic.close(item)
			}
		};
	};

	/**
	 * What to say in the log when an item is put on the table; null if there's nothing to say (the log already shows it).
	 */
	static describe = (item: TableItem): string | null => {
		const heroes = item.heroes.map(h => h.name).join(', ');
		if (item.request) {
			return `The director asked ${heroes} for a roll: ${PlayerRollLogic.describe(item.request.spec)}`;
		}
		if (item.initiative) {
			return `The director asked for initiative to be rolled for ${item.initiative.encounterName}`;
		}
		if (item.poll) {
			return `The director asked ${heroes}: ${item.poll.question}`;
		}
		if (item.offer) {
			const lots = item.offer.lots.map(l => l.count > 1 ? `${l.item.name} ×${l.count}` : l.item.name).join(', ');
			return `The director offered ${heroes}: ${lots}`;
		}
		return null;
	};
}
