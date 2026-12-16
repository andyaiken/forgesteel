import { ChatEntry, ChatParticipant, ChatPoll } from '@/models/player-chat';
import { Utils } from '@/utils/utils';

/**
 * Polls: the director asking some players a question, with a few answers to choose from.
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
	 * A chat entry for the director asking players a question, said to everyone; null if no one connected is asked, or the poll isn't valid.
	 *
	 * @param participants everyone connected
	 */
	static createPollEntry = (from: ChatParticipant, question: string, options: string[], anonymous: boolean, playerIDs: string[], participants: ChatParticipant[], now = Date.now()): ChatEntry | null => {
		const checked = PlayerPollLogic.sanitize(question, options);
		const players = participants.filter(p => playerIDs.includes(p.id) && (p.id !== from.id));
		if (!checked || (players.length === 0)) {
			return null;
		}
		const poll: ChatPoll = {
			question: checked.question,
			options: checked.options,
			anonymous: anonymous,
			players: players.map(p => ({ ...p })),
			votes: [],
			closed: false
		};
		return {
			id: Utils.guid(),
			sentAt: now,
			from: { ...from },
			to: null,
			text: '',
			hero: null,
			language: null,
			poll: poll
		};
	};

	/**
	 * Whether a participant has answered a poll.
	 */
	static hasVoted = (poll: ChatPoll, participantID: string) => {
		return poll.votes.some(v => v.player?.id === participantID);
	};

	/**
	 * Whether a participant has been asked a poll that's still open, and hasn't answered it yet.
	 */
	static canVote = (poll: ChatPoll, participantID: string) => {
		return !poll.closed && poll.players.some(p => p.id === participantID) && !PlayerPollLogic.hasVoted(poll, participantID);
	};

	/**
	 * The chat entries holding polls a participant has been asked and not yet answered, oldest first.
	 */
	static getPending = (entries: ChatEntry[], participantID: string) => {
		return entries.filter(e => !!e.poll && PlayerPollLogic.canVote(e.poll, participantID));
	};

	/**
	 * The poll's entry with a player's answer added to it, closed once everyone asked has answered;
	 * null if they can't answer it (it's closed, they weren't asked, they've already answered, or there's no such option).
	 */
	static addVote = (entry: ChatEntry, player: ChatParticipant, option: unknown): ChatEntry | null => {
		const poll = entry.poll;
		if (!poll || !PlayerPollLogic.canVote(poll, player.id) || !Number.isInteger(option) || ((option as number) < 0) || ((option as number) >= poll.options.length)) {
			return null;
		}
		const votes = [ ...poll.votes, { player: { ...player }, option: option as number } ];
		const closed = poll.players.every(p => votes.some(v => v.player?.id === p.id));
		return { ...entry, poll: { ...poll, votes: votes, closed: closed } };
	};

	/**
	 * The poll's entry, ended: no more answers.
	 */
	static close = (entry: ChatEntry): ChatEntry => {
		return entry.poll ? { ...entry, poll: { ...entry.poll, closed: true } } : entry;
	};

	/**
	 * How many players chose each option (as far as whoever has this copy of the poll knows).
	 */
	static getTally = (poll: ChatPoll) => {
		return poll.options.map((_, n) => poll.votes.filter(v => v.option === n).length);
	};

	/**
	 * A poll as one player is sent it: in an anonymous poll, every answer but their own loses who gave it,
	 * and the answers are put in the order of the options, so the order they came in gives nothing away.
	 * Until it ends, they aren't told what anyone else chose either (option is -1), so they can't work it out from when the count changes.
	 */
	static forReader = (poll: ChatPoll, readerID: string): ChatPoll => {
		if (!poll.anonymous) {
			return poll;
		}
		const votes = poll.votes
			.map(v => (v.player?.id === readerID) ? v : { player: null, option: poll.closed ? v.option : -1 })
			.sort((a, b) => a.option - b.option);
		return { ...poll, votes: votes };
	};
}
