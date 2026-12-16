import { ChatEntry, ChatParticipant, DIRECTOR_CHAT_ID } from '@/models/player-chat';
import { PlayerPollLogic } from '@/logic/player-poll-logic';
import { Utils } from '@/utils/utils';

export class PlayerChatLogic {
	/**
	 * When a message was sent, as the chat shows it.
	 */
	static formatTime = (time: number) => new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

	/**
	 * Someone in the chat, as the user (by participant ID) sees them: "You", or their hero with them in brackets.
	 */
	static getName = (participant: ChatParticipant, selfID: string) => {
		if (participant.id === selfID) {
			return 'You';
		}
		return participant.heroName ? `${participant.heroName} (${participant.name})` : participant.name;
	};

	/**
	 * Who said or did something, as the user (by participant ID) sees them: the hero, if it was said in character; otherwise just the player.
	 */
	static getSpeaker = (entry: ChatEntry, selfID: string) => {
		if (entry.hero) {
			return entry.from.id === selfID ? `${entry.hero} (you)` : `${entry.hero} (${entry.from.name})`;
		}
		return entry.from.id === selfID ? 'You' : entry.from.name;
	};

	/** The longest chat message accepted, in characters */
	static readonly MAX_LENGTH = 1000;
	/** How many finished chat messages are kept (anything still open, such as an unanswered request for a roll, is kept as well) */
	static readonly MAX_ENTRIES = 200;

	/**
	 * Whether this participant can see a chat message: it's to everyone, to them, or from them.
	 * Messages between two players are private to them; the director passes them on but doesn't see them.
	 */
	static isVisibleTo = (entry: ChatEntry, participantID: string) => {
		return (entry.to === null) || (entry.to.id === participantID) || (entry.from.id === participantID);
	};

	/**
	 * A chat entry saying something happened in the game (such as a hero ending their turn), for everyone.
	 */
	static createNotice = (from: ChatParticipant, notice: string, now = Date.now()): ChatEntry => {
		return { id: Utils.guid(), sentAt: now, from: { ...from }, to: null, text: '', notice: notice };
	};

	/**
	 * Check a chat message and make an entry of it, or return null if it should be dropped:
	 * it's empty, or it's for someone who isn't (or is no longer) connected, or for the sender themselves.
	 *
	 * @param participants everyone connected, including the director
	 */
	static createEntry = (from: ChatParticipant, to: string | null, text: string, participants: ChatParticipant[], now = Date.now(), voice: { hero: string, language: string | null } | null = null): ChatEntry | null => {
		const trimmed = text.trim().slice(0, PlayerChatLogic.MAX_LENGTH);
		if (!trimmed) {
			return null;
		}

		let recipient: ChatParticipant | null = null;
		if (to !== null) {
			recipient = participants.find(p => p.id === to) ?? null;
			if (!recipient || (recipient.id === from.id)) {
				return null;
			}
		}

		return {
			id: Utils.guid(),
			sentAt: now,
			from: { ...from },
			to: recipient ? { ...recipient } : null,
			text: trimmed,
			hero: voice ? voice.hero : null,
			language: voice ? voice.language : null
		};
	};

	/**
	 * Whether someone can understand a message: it isn't in a particular language, they sent it, or they know the language.
	 *
	 * @param knows whether this reader knows a language (the director knows them all; a player knows what their hero knows)
	 */
	static canRead = (entry: ChatEntry, readerID: string, knows: (language: string) => boolean) => {
		return !entry.language || (entry.from.id === readerID) || knows(entry.language);
	};

	/**
	 * The message as this reader gets it: as it is if they can understand it, otherwise garbled.
	 */
	static forReader = (entry: ChatEntry, readerID: string, knows: (language: string) => boolean): ChatEntry => {
		if (entry.poll) {
			return { ...entry, poll: PlayerPollLogic.forReader(entry.poll, readerID) };
		}
		if (PlayerChatLogic.canRead(entry, readerID, knows)) {
			return entry;
		}
		return { ...entry, text: PlayerChatLogic.garble(entry.text, entry.id), garbled: true };
	};

	/**
	 * Replace the letters of a message with others, keeping its shape (word lengths, capitals, spaces, punctuation and digits).
	 * The same text and seed always give the same result, so a message looks the same each time it's shown.
	 */
	static garble = (text: string, seed: string) => {
		let state = 2166136261;
		for (let i = 0; i < seed.length; i++) {
			state = Math.imul(state ^ seed.charCodeAt(i), 16777619) >>> 0;
		}
		const next = () => {
			state = Math.imul(state ^ (state >>> 15), 2246822507) >>> 0;
			state = Math.imul(state ^ (state >>> 13), 3266489909) >>> 0;
			state = (state ^ (state >>> 16)) >>> 0;
			return state;
		};

		const vowels = 'aeiouy';
		const consonants = 'bcdfghjklmnprstvwz';
		return Array.from(text)
			.map(ch => {
				const lower = ch.toLowerCase();
				if (lower === ch.toUpperCase()) {
					// Not a letter
					return ch;
				}
				const pool = vowels.includes(lower) ? vowels : consonants;
				const replacement = pool[next() % pool.length];
				return ch === lower ? replacement : replacement.toUpperCase();
			})
			.join('');
	};

	/**
	 * Whether an entry is still in play: a request for a roll that someone it asked hasn't answered, initiative no one has rolled, or a poll or item offer that hasn't ended.
	 */
	static isOpen = (entry: ChatEntry) => {
		if (entry.initiative) {
			return !entry.initiative.roll;
		}
		if (entry.poll) {
			return !entry.poll.closed;
		}
		if (entry.offer) {
			return !entry.offer.closed;
		}
		const request = entry.request;
		return !!request && request.players.some(p => !(request.results ?? []).some(r => r.player.id === p.id));
	};

	/**
	 * Keep the most recent finished entries, and everything still open however old, in the order they were.
	 */
	static trim = (entries: ChatEntry[]) => {
		const finished = entries.filter(e => !PlayerChatLogic.isOpen(e));
		if (finished.length <= PlayerChatLogic.MAX_ENTRIES) {
			return entries;
		}
		const kept = new Set(finished.slice(-PlayerChatLogic.MAX_ENTRIES).map(e => e.id));
		return entries.filter(e => kept.has(e.id) || PlayerChatLogic.isOpen(e));
	};

	/**
	 * Add an entry to the log, keeping only the most recent ones (and anything still open).
	 * An entry already in the log (by ID) isn't added again.
	 */
	static addEntry = (entries: ChatEntry[], entry: ChatEntry) => {
		if (entries.some(e => e.id === entry.id)) {
			return entries;
		}
		return PlayerChatLogic.trim([ ...entries, entry ]);
	};

	/**
	 * Put a changed entry (such as a request for a roll with another result) in place of the one with its ID; add it if it isn't in the log.
	 */
	static replaceEntry = (entries: ChatEntry[], entry: ChatEntry) => {
		if (!entries.some(e => e.id === entry.id)) {
			return PlayerChatLogic.addEntry(entries, entry);
		}
		// Once a request is finished, it counts towards the limit like anything else
		return PlayerChatLogic.trim(entries.map(e => e.id === entry.id ? entry : e));
	};

	/**
	 * Merge entries (such as history sent on reconnecting) into the log, in the order they were sent.
	 */
	static mergeEntries = (entries: ChatEntry[], incoming: ChatEntry[]) => {
		const byID = new Map<string, ChatEntry>();
		[ ...entries, ...incoming ].forEach(e => byID.set(e.id, e));
		return PlayerChatLogic.trim([ ...byID.values() ].sort((a, b) => a.sentAt - b.sentAt));
	};

	/**
	 * Who a participant can send chat to: everyone else who's connected, with the director first.
	 */
	static getRecipients = (participants: ChatParticipant[], selfID: string) => {
		return participants
			.filter(p => p.id !== selfID)
			.sort((a, b) => {
				if (a.id === DIRECTOR_CHAT_ID) {
					return -1;
				}
				if (b.id === DIRECTOR_CHAT_ID) {
					return 1;
				}
				return (a.heroName || a.name).localeCompare(b.heroName || b.name);
			});
	};
}
