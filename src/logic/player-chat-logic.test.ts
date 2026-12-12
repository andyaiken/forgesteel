import { ChatEntry, ChatParticipant, ChatRoll, DIRECTOR_CHAT_ID } from '@/models/player-chat';
import { describe, expect, test } from 'vitest';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { RollState } from '@/enums/roll-state';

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

	test('trimming never drops a request someone hasn\'t answered, however old', () => {
		const spec = { kind: 'power' as const, characteristics: [], count: 2, sides: 10 };
		const request = (id: string, answered: boolean): ChatEntry => ({
			...entry(id, 0, director, null),
			request: {
				id: id,
				spec: spec,
				rollState: RollState.Standard,
				players: [ ann ],
				results: answered ? [ { player: ann, hero: null, roll: {} as ChatRoll } ] : []
			}
		});
		let log = [ request('open', false), request('done', true) ];
		for (let n = 1; n <= PlayerChatLogic.MAX_ENTRIES; n++) {
			log = PlayerChatLogic.addEntry(log, entry(`e${n}`, n, ann, null));
		}
		// The finished request has gone; the open one stays, at the start
		expect(log).toHaveLength(PlayerChatLogic.MAX_ENTRIES + 1);
		expect(log[0].id).toBe('open');
		expect(log.some(e => e.id === 'done')).toBe(false);

		// Once answered, it counts like anything else, and as the oldest, it goes
		const answered = PlayerChatLogic.replaceEntry(log, request('open', true));
		expect(answered).toHaveLength(PlayerChatLogic.MAX_ENTRIES);
		expect(answered.some(e => e.id === 'open')).toBe(false);

		// The same goes for history sent on reconnecting
		expect(PlayerChatLogic.mergeEntries([], log)[0].id).toBe('open');
	});

	test('mergeEntries removes duplicates and sorts by time', () => {
		const merged = PlayerChatLogic.mergeEntries([ entry('b', 2, ann, null) ], [ entry('a', 1, bob, null), entry('b', 2, ann, null) ]);
		expect(merged.map(e => e.id)).toEqual([ 'a', 'b' ]);
	});

	test('getRecipients leaves out yourself and puts the director first', () => {
		expect(PlayerChatLogic.getRecipients([ bob, ann, director ], 'bob').map(p => p.id)).toEqual([ DIRECTOR_CHAT_ID, 'ann' ]);
	});
});

describe('PlayerChatLogic languages', () => {
	const ann = { id: 'ann', name: 'Ann', heroName: 'Keth' };
	const bob = { id: 'bob', name: 'Bob' };
	const entry = PlayerChatLogic.createEntry(ann, null, 'Hello there, friend!', [ ann, bob ], 0, { hero: 'Keth', language: 'Zaliac' })!;

	test('records the hero and language a message was said as', () => {
		expect(entry).toMatchObject({ hero: 'Keth', language: 'Zaliac' });
		expect(PlayerChatLogic.createEntry(ann, null, 'Hi', [ ann, bob ])).toMatchObject({ hero: null, language: null });
	});

	test('can be read by the sender, and by those who know the language', () => {
		expect(PlayerChatLogic.canRead(entry, 'ann', () => false)).toBe(true);
		expect(PlayerChatLogic.canRead(entry, 'bob', l => l === 'Zaliac')).toBe(true);
		expect(PlayerChatLogic.canRead(entry, 'bob', () => false)).toBe(false);
	});

	test('is garbled for those who can\'t read it, keeping its shape', () => {
		const garbled = PlayerChatLogic.forReader(entry, 'bob', () => false);
		expect(garbled.garbled).toBe(true);
		expect(garbled.text).not.toBe(entry.text);
		expect(garbled.text.replace(/[a-z]/g, 'x').replace(/[A-Z]/g, 'X')).toBe('Xxxxx xxxxx, xxxxxx!');
		expect(PlayerChatLogic.forReader(entry, 'bob', () => false).text).toBe(garbled.text);
		expect(PlayerChatLogic.forReader(entry, 'bob', () => true)).toBe(entry);
	});

	test('a message in no particular language can be read by anyone', () => {
		const plain = PlayerChatLogic.createEntry(ann, null, 'Hi', [ ann, bob ])!;
		expect(PlayerChatLogic.canRead(plain, 'bob', () => false)).toBe(true);
	});

	test('replaceEntry puts a changed entry in its place, or adds it', () => {
		const first: ChatEntry = { id: 'a', sentAt: 1, from: ann, to: null, text: 'a' };
		const second: ChatEntry = { id: 'b', sentAt: 2, from: bob, to: null, text: 'b' };
		const changed = { ...first, text: 'changed' };
		expect(PlayerChatLogic.replaceEntry([ first, second ], changed).map(e => e.text)).toEqual([ 'changed', 'b' ]);
		expect(PlayerChatLogic.replaceEntry([ first ], second).map(e => e.id)).toEqual([ 'a', 'b' ]);
	});
});
