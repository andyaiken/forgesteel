import { TableActor, TableHero, TableItem, TablePoll } from '@/models/table';
import { Utils } from '@/utils/utils';

/**
 * Polls: the director asking some heroes a question, with a few answers to choose from.
 */
export class PlayerPollLogic {
	static readonly MAX_QUESTION_LENGTH = 200;
	static readonly MAX_OPTION_LENGTH = 100;
	static readonly MIN_OPTIONS = 2;
	static readonly MAX_OPTIONS = 8;

	/**
	 * The question and options as they'll be asked: trimmed, cut to length, empty options dropped, and repeats dropped;
	 * null if there's no question, or fewer than two options are left.
	 */
	static sanitize = (question: unknown, options: unknown): { question: string, options: string[] } | null => {
		if ((typeof question !== 'string') || !Array.isArray(options)) {
			return null;
		}
		const q = question.trim().slice(0, PlayerPollLogic.MAX_QUESTION_LENGTH);
		const opts: string[] = [];
		options.forEach(o => {
			if (typeof o !== 'string') {
				return;
			}
			const text = o.trim().slice(0, PlayerPollLogic.MAX_OPTION_LENGTH);
			if (text && !opts.some(existing => existing.toLowerCase() === text.toLowerCase())) {
				opts.push(text);
			}
		});
		if (!q || (opts.length < PlayerPollLogic.MIN_OPTIONS)) {
			return null;
		}
		return { question: q, options: opts.slice(0, PlayerPollLogic.MAX_OPTIONS) };
	};

	/**
	 * A table item for the director asking some heroes a question; null if no heroes are asked, or the poll isn't valid.
	 */
	static createPollItem = (from: TableActor, question: string, options: string[], anonymous: boolean, heroes: TableHero[], now = Date.now()): TableItem | null => {
		const checked = PlayerPollLogic.sanitize(question, options);
		if (!checked || (heroes.length === 0)) {
			return null;
		}
		return {
			id: Utils.guid(),
			createdAt: now,
			from: { ...from },
			heroes: heroes.map(h => ({ ...h })),
			poll: {
				question: checked.question,
				options: checked.options,
				anonymous: anonymous,
				votes: [],
				closed: false
			}
		};
	};

	/**
	 * Whether a hero has answered a poll.
	 */
	static hasVoted = (poll: TablePoll, heroID: string) => {
		return poll.votes.some(v => v.actor?.heroID === heroID);
	};

	/**
	 * Whether a hero has been asked a poll that's still open, and hasn't answered it yet.
	 */
	static canVote = (item: TableItem, heroID: string | null) => {
		return !!item.poll && !!heroID && !item.poll.closed && item.heroes.some(h => h.id === heroID) && !PlayerPollLogic.hasVoted(item.poll, heroID);
	};

	/**
	 * Whether every hero asked has answered.
	 */
	static isFinished = (item: TableItem) => {
		return !!item.poll && item.heroes.every(h => PlayerPollLogic.hasVoted(item.poll!, h.id));
	};

	/**
	 * The poll with a hero's answer added to it; null if they can't answer it
	 * (it's closed, they weren't asked, they've already answered, or there's no such option).
	 */
	static addVote = (item: TableItem, actor: TableActor, option: unknown): TableItem | null => {
		const poll = item.poll;
		if (!poll || !PlayerPollLogic.canVote(item, actor.heroID) || !Number.isInteger(option) || ((option as number) < 0) || ((option as number) >= poll.options.length)) {
			return null;
		}
		return { ...item, poll: { ...poll, votes: [ ...poll.votes, { actor: { ...actor }, option: option as number } ] } };
	};

	/**
	 * How many heroes chose each option (as far as whoever has this copy of the poll knows).
	 */
	static getTally = (poll: TablePoll) => {
		return poll.options.map((_, n) => poll.votes.filter(v => v.option === n).length);
	};

	/**
	 * A poll as one hero's player is sent it (or anyone else, with no hero): in an anonymous poll, every answer but their own
	 * loses who gave it, and the answers are put in the order of the options, so the order they came in gives nothing away.
	 * Until it ends, they aren't told what anyone else chose either (option is -1), so they can't work it out from when the count changes.
	 */
	static forReader = (poll: TablePoll, heroID: string | null): TablePoll => {
		if (!poll.anonymous) {
			return poll;
		}
		const votes = poll.votes
			.map(v => (heroID && (v.actor?.heroID === heroID)) ? v : { actor: null, option: poll.closed ? v.option : -1 })
			.sort((a, b) => a.option - b.option);
		return { ...poll, votes: votes };
	};
}
