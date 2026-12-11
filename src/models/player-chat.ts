/**
 * The ID that stands for the director in chat, in place of a player's client ID.
 */
export const DIRECTOR_CHAT_ID = 'director';

/**
 * Someone who can send or receive chat: a connected player (by client ID), or the director.
 */
export interface ChatParticipant {
	id: string;
	name: string;
}

/**
 * One chat message, as the director's app has accepted it.
 */
export interface ChatEntry {
	id: string;
	sentAt: number;
	from: ChatParticipant;
	/** Who it's for: one participant, or null for everyone */
	to: ChatParticipant | null;
	text: string;
}
