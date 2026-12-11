import { ChatEntry, ChatParticipant, DIRECTOR_CHAT_ID } from '@/models/player-chat';
import { describe, expect, test } from 'vitest';
import { PlayerChatLogic } from '@/logic/player-chat-logic';

const director: ChatParticipant = { id: DIRECTOR_CHAT_ID, name: 'Director' };
const ann: ChatParticipant = { id: 'ann', name: 'Ann' };
const bob: ChatParticipant = { id: 'bob', name: 'Bob' };
const participants = [ director, ann, bob ];

const entry = (id: string, sentAt: number, from: ChatParticipant, to: ChatParticipant | null): ChatEntry => ({ id: id, sentAt: sentAt, from: from, to: to, text: id });

describe('PlayerChatLogic', () => {
	test('createEntry makes an entry to everyone', () => {
		const result = PlayerChatLogic.createEntry(ann, null, '  hello  ', participants, 100);
		expect(result).toMatchObject({ sentAt: 100, from: ann, to: null, text: 'hello' });
	});

	test('createEntry finds the recipient by ID', () => {
		expect(PlayerChatLogic.createEntry(ann, 'bob', 'hi', participants)?.to).toEqual(bob);
		expect(PlayerChatLogic.createEntry(ann, DIRECTOR_CHAT_ID, 'hi', participants)?.to).toEqual(director);
	});

	test('createEntry drops empty messages, unknown recipients and messages to yourself', () => {
		expect(PlayerChatLogic.createEntry(ann, null, '   ', participants)).toBeNull();
		expect(PlayerChatLogic.createEntry(ann, 'carl', 'hi', participants)).toBeNull();
		expect(PlayerChatLogic.createEntry(ann, 'ann', 'hi', participants)).toBeNull();
	});

	test('createEntry shortens long messages', () => {
		const result = PlayerChatLogic.createEntry(ann, null, 'x'.repeat(PlayerChatLogic.MAX_LENGTH + 50), participants);
		expect(result?.text.length).toBe(PlayerChatLogic.MAX_LENGTH);
	});

	test('isVisibleTo shows messages to everyone, to you and from you', () => {
		const toAll = entry('a', 1, ann, null);
		const annToBob = entry('b', 2, ann, bob);
		const annToDirector = entry('c', 3, ann, director);

		expect(PlayerChatLogic.isVisibleTo(toAll, 'bob')).toBe(true);
		expect(PlayerChatLogic.isVisibleTo(annToBob, 'bob')).toBe(true);
		expect(PlayerChatLogic.isVisibleTo(annToBob, 'ann')).toBe(true);
		expect(PlayerChatLogic.isVisibleTo(annToBob, DIRECTOR_CHAT_ID)).toBe(false);
		expect(PlayerChatLogic.isVisibleTo(annToDirector, DIRECTOR_CHAT_ID)).toBe(true);
		expect(PlayerChatLogic.isVisibleTo(annToDirector, 'bob')).toBe(false);
	});

	test('addEntry ignores duplicates and keeps the most recent entries', () => {
		const first = entry('a', 1, ann, null);
		expect(PlayerChatLogic.addEntry([ first ], first)).toHaveLength(1);

		let log: ChatEntry[] = [];
		for (let n = 0; n < PlayerChatLogic.MAX_ENTRIES + 5; n++) {
			log = PlayerChatLogic.addEntry(log, entry(`e${n}`, n, ann, null));
		}
		expect(log).toHaveLength(PlayerChatLogic.MAX_ENTRIES);
		expect(log[0].id).toBe('e5');
	});

	test('mergeEntries removes duplicates and sorts by time', () => {
		const merged = PlayerChatLogic.mergeEntries([ entry('b', 2, ann, null) ], [ entry('a', 1, bob, null), entry('b', 2, ann, null) ]);
		expect(merged.map(e => e.id)).toEqual([ 'a', 'b' ]);
	});

	test('getRecipients leaves out yourself and puts the director first', () => {
		expect(PlayerChatLogic.getRecipients([ bob, ann, director ], 'bob').map(p => p.id)).toEqual([ DIRECTOR_CHAT_ID, 'ann' ]);
	});
});
