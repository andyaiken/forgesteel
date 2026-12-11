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
	static createEntry = (from: ChatParticipant, to: string | null, text: string, participants: ChatParticipant[], now = Date.now()): ChatEntry | null => {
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
			text: trimmed
		};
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
				return a.name.localeCompare(b.name);
			});
	};
}
