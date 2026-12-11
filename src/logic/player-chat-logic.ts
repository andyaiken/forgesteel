import { ChatEntry, ChatParticipant, DIRECTOR_CHAT_ID } from '@/models/player-chat';
import { Utils } from '@/utils/utils';

export class PlayerChatLogic {
	/** The longest chat message accepted, in characters */
	static readonly MAX_LENGTH = 1000;
	/** How many chat messages are kept */
	static readonly MAX_ENTRIES = 200;

	/**
	 * Whether this participant can see a chat message: it's to everyone, to them, or from them.
	 * Messages between two players are private to them; the director passes them on but doesn't see them.
	 */
	static isVisibleTo = (entry: ChatEntry, participantID: string) => {
		return (entry.to === null) || (entry.to.id === participantID) || (entry.from.id === participantID);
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
	 * Add an entry to the log, keeping only the most recent ones.
	 * An entry already in the log (by ID) isn't added again.
	 */
	static addEntry = (entries: ChatEntry[], entry: ChatEntry) => {
		if (entries.some(e => e.id === entry.id)) {
			return entries;
		}
		return [ ...entries, entry ].slice(-PlayerChatLogic.MAX_ENTRIES);
	};

	/**
	 * Merge entries (such as history sent on reconnecting) into the log, in the order they were sent.
	 */
	static mergeEntries = (entries: ChatEntry[], incoming: ChatEntry[]) => {
		const byID = new Map<string, ChatEntry>();
		[ ...entries, ...incoming ].forEach(e => byID.set(e.id, e));
		return [ ...byID.values() ].sort((a, b) => a.sentAt - b.sentAt).slice(-PlayerChatLogic.MAX_ENTRIES);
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
