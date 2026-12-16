import { TEST_ORIGIN, type TestServer, startTestServer } from './test-support.ts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { describeRefusal, hiddenIdsForPlayer, hiddenIdsToStore, newlyAdded, parseDisabledSourcebooks } from './sourcebook-rules.ts';
import { WebSocket } from 'ws';
import { gunzipSync } from 'node:zlib';

// Sourcebooks the GM turns off for players (sourcebook-rules.ts)

const ECHOES = { id: 'steel-echoes', name: 'Steel Echoes' };
const SCION = { id: 'scion-full', name: 'The Scion Full' };

describe('the rules', () => {
	it('accept a list of sourcebooks, without repeats', () => {
		expect(parseDisabledSourcebooks([ ECHOES, { id: ' steel-echoes ', name: 'Again' }, SCION ])).toEqual([ ECHOES, SCION ]);
		expect(parseDisabledSourcebooks([])).toEqual([]);
	});

	it('refuse anything else', () => {
		expect(parseDisabledSourcebooks(null)).toBeNull();
		expect(parseDisabledSourcebooks([ 'steel-echoes' ])).toBeNull();
		expect(parseDisabledSourcebooks([ { id: '', name: 'Blank' } ])).toBeNull();
		expect(parseDisabledSourcebooks([ { id: 'x'.repeat(201), name: 'Long' } ])).toBeNull();
		expect(parseDisabledSourcebooks(Array.from({ length: 101 }, (_, n) => ({ id: `book-${n}`, name: '' })))).toBeNull();
	});

	it('only count a turned-off sourcebook the hero didn\'t have before', () => {
		const hero = { sourcebookIDs: [ 'core', 'steel-echoes', 'scion-full' ] };

		expect(newlyAdded([ ECHOES, SCION ], hero, undefined)).toEqual([ ECHOES, SCION ]);
		expect(newlyAdded([ ECHOES, SCION ], hero, { sourcebookIDs: [ 'core', 'steel-echoes' ] })).toEqual([ SCION ]);
		expect(newlyAdded([ ECHOES ], { sourcebookIDs: 'not a list' }, undefined)).toEqual([]);
	});

	it('hide turned-off sourcebooks for a player, and keep only the player\'s own when it saves them', () => {
		expect(hiddenIdsForPlayer([ 'mine' ], [ ECHOES ])).toEqual([ 'mine', 'steel-echoes' ]);
		expect(hiddenIdsForPlayer(null, [ ECHOES ])).toEqual([ 'steel-echoes' ]);

		expect(hiddenIdsToStore([ 'mine', 'steel-echoes', 'new' ], [ 'mine' ], [ ECHOES ])).toEqual([ 'mine', 'new' ]);
		// Hidden by the player before the GM turned it off
		expect(hiddenIdsToStore([ 'steel-echoes' ], [ 'steel-echoes' ], [ ECHOES ])).toEqual([ 'steel-echoes' ]);
		expect(hiddenIdsToStore(null, [], [ ECHOES ])).toBeNull();
	});

	it('name the sourcebooks when they refuse a save', () => {
		expect(describeRefusal([ ECHOES ])).toBe('This hero wasn\'t saved to the room, because it uses Steel Echoes, which your GM has turned off. Turn it off in the hero\'s Sourcebooks settings, or ask your GM.');
		expect(describeRefusal([ ECHOES, SCION, { id: 'x', name: '' } ])).toContain('uses Steel Echoes, The Scion Full and a sourcebook, which');
	});
});

let t: TestServer;
let room: Awaited<ReturnType<TestServer['createRoom']>>;
let gm: string;

beforeEach(async () => {
	t = await startTestServer();
	room = await t.createRoom('Thursday group');
	gm = (await t.connect(room.deviceToken)).access_token;
});

afterEach(async () => {
	await t.close();
});

const player = async (name: string) => {
	const joined = await t.join({ code: room.joinCode, newSeatName: name });
	return { seat: joined.seat, deviceToken: joined.deviceToken, access: (await t.connect(joined.deviceToken)).access_token };
};

const turnOff = (token: string, disabled: unknown) => {
	return t.call('/gm/sourcebooks', token, { method: 'PUT', body: JSON.stringify({ disabled: disabled }) });
};

const putJson = (path: string, token: string, body: unknown) => t.call(path, token, { method: 'PUT', body: JSON.stringify(body) });

const getData = async (path: string, token: string) => (await (await t.call(path, token)).json()).data;

describe('turning sourcebooks off', () => {
	it('is for the GM only, and checks the list', async () => {
		const alice = await player('Alice');

		expect((await turnOff(alice.access, [ ECHOES ])).status).toBe(403);
		expect((await turnOff(gm, 'steel-echoes')).status).toBe(400);

		const response = await turnOff(gm, [ ECHOES, SCION ]);

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ disabled: [ ECHOES, SCION ] });
		const info = await (await t.call('/gm/room', gm)).json();
		expect(info.room.disabledSourcebooks).toEqual([ ECHOES, SCION ]);
		const audit = await (await t.call('/gm/audit', gm)).json();
		expect(audit.data[0]).toMatchObject({ action: 'sourcebooks.changed', detail: { disabled: [ 'Steel Echoes', 'The Scion Full' ] } });
	});

	it('stops sending a turned-off homebrew sourcebook to players, but not to the GM', async () => {
		const alice = await player('Alice');
		await putJson('/data/forgesteel-homebrew-settings/scion-full', gm, { id: 'scion-full', name: 'The Scion Full' });
		await putJson('/data/forgesteel-homebrew-settings/other', gm, { id: 'other', name: 'Other' });
		await turnOff(gm, [ SCION ]);

		expect((await getData('/data/forgesteel-homebrew-settings', alice.access)).map((book: { id: string }) => book.id)).toEqual([ 'other' ]);
		expect((await t.call('/data/forgesteel-homebrew-settings/scion-full', alice.access)).status).toBe(404);
		expect((await t.call('/data/forgesteel-homebrew-settings/scion-full', alice.access, { method: 'DELETE' })).status).toBe(404);
		expect((await getData('/data/forgesteel-homebrew-settings', gm)).map((book: { id: string }) => book.id)).toEqual([ 'scion-full', 'other' ]);

		await turnOff(gm, []);

		expect((await getData('/data/forgesteel-homebrew-settings', alice.access)).map((book: { id: string }) => book.id)).toEqual([ 'scion-full', 'other' ]);
	});

	it('hides turned-off sourcebooks in a player\'s app without storing them as the player\'s own', async () => {
		const alice = await player('Alice');
		await putJson('/data/forgesteel-hidden-setting-ids', alice.access, [ 'mine' ]);
		await turnOff(gm, [ ECHOES ]);

		const hidden = await getData('/data/forgesteel-hidden-setting-ids', alice.access);
		expect(hidden).toEqual([ 'mine', 'steel-echoes' ]);
		expect(await getData('/data/forgesteel-hidden-setting-ids', gm)).toBeNull();

		// The app saves back what it read, plus a change
		await putJson('/data/forgesteel-hidden-setting-ids', alice.access, [ ...hidden, 'another' ]);
		await turnOff(gm, []);

		expect(await getData('/data/forgesteel-hidden-setting-ids', alice.access)).toEqual([ 'mine', 'another' ]);
	});
});

describe('a player\'s hero save', () => {
	it('is refused when it adds a turned-off sourcebook, and the hero doesn\'t change', async () => {
		const alice = await player('Alice');
		await turnOff(gm, [ ECHOES ]);

		const refused = await t.putHero(alice.access, { id: 'kalla', name: 'Kalla', sourcebookIDs: [ 'core', 'steel-echoes' ] });

		expect(refused.status).toBe(403);
		expect((await refused.json()).message).toContain('it uses Steel Echoes, which your GM has turned off');
		expect((await t.call('/data/forgesteel-heroes/kalla', alice.access)).status).toBe(404);

		expect((await t.putHero(alice.access, { id: 'kalla', name: 'Kalla', sourcebookIDs: [ 'core' ] })).status).toBe(204);
		expect((await t.putHero(alice.access, { id: 'kalla', name: 'Kalla', sourcebookIDs: [ 'core', 'steel-echoes' ], _syncSteel: { rev: 1 } })).status).toBe(403);
		expect((await getData('/data/forgesteel-heroes/kalla', alice.access))._syncSteel).toEqual({ rev: 1 });
	});

	it('goes ahead for a hero that already used the sourcebook, which the GM sees', async () => {
		const alice = await player('Alice');
		await t.putHero(alice.access, { id: 'kalla', name: 'Kalla', sourcebookIDs: [ 'core', 'steel-echoes' ] });
		await turnOff(gm, [ ECHOES ]);

		expect((await t.putHero(alice.access, { id: 'kalla', name: 'Kalla the Bold', sourcebookIDs: [ 'core', 'steel-echoes' ], _syncSteel: { rev: 1 } })).status).toBe(204);
		const info = await (await t.call('/gm/room', gm)).json();
		expect(info.seats[1].heroes).toMatchObject([ { id: 'kalla', name: 'Kalla the Bold', rev: 2, disabledSourcebookIds: [ 'steel-echoes' ] } ]);
	});

	it('is checked after the merge, so a stale copy that still lists the sourcebook doesn\'t bring it back', async () => {
		const alice = await player('Alice');
		const laptop = alice.access;
		const phone = (await t.connect(alice.deviceToken)).access_token;
		await t.putHero(laptop, { id: 'kalla', name: 'Kalla', notes: '', sourcebookIDs: [ 'core', 'steel-echoes' ] });
		await turnOff(gm, [ ECHOES ]);
		await t.putHero(laptop, { id: 'kalla', name: 'Kalla', notes: '', sourcebookIDs: [ 'core' ], _syncSteel: { rev: 1 } });

		// The phone's copy is from rev 1: the merge keeps the laptop's removal
		const response = await t.putHero(phone, { id: 'kalla', name: 'Kalla', notes: 'Owes Bob', sourcebookIDs: [ 'core', 'steel-echoes' ], _syncSteel: { rev: 1 } });

		expect(response.status).toBe(204);
		expect(await getData('/data/forgesteel-heroes/kalla', laptop)).toMatchObject({ notes: 'Owes Bob', sourcebookIDs: [ 'core' ] });
	});

	it('isn\'t limited for the GM', async () => {
		await turnOff(gm, [ ECHOES ]);

		expect((await t.putHero(gm, { id: 'npc', name: 'Rival', sourcebookIDs: [ 'steel-echoes' ] })).status).toBe(204);
	});
});

describe('the live hub', () => {
	it('tells Forge Steel devices which sourcebooks are turned off, and when that changes', async () => {
		const alice = await player('Alice');
		await turnOff(gm, [ ECHOES ]);
		const ws = new WebSocket(`${t.base.replace('http', 'ws')}/live`, { headers: { Origin: TEST_ORIGIN } });
		const messages: { type: string, [key: string]: unknown }[] = [];
		ws.on('message', data => messages.push(JSON.parse(data.toString())));
		await new Promise(resolve => ws.on('open', resolve));
		ws.send(JSON.stringify({ type: 'hello', token: alice.deviceToken, heroes: {} }));
		const waitFor = async (type: string) => {
			for (let tries = 0; tries < 40; tries += 1) {
				const found = messages.find(message => message.type === type);
				if (found) {
					return found;
				}
				await new Promise(resolve => setTimeout(resolve, 25));
			}
			throw new Error(`No ${type} message; got ${JSON.stringify(messages)}`);
		};

		expect(await waitFor('welcome')).toMatchObject({ disabledSourcebooks: [ ECHOES ] });

		await turnOff(gm, [ ECHOES, SCION ]);

		expect(await waitFor('sourcebooks')).toEqual({ type: 'sourcebooks', disabledSourcebooks: [ ECHOES, SCION ] });
		ws.close();
	});
});

describe('a room export', () => {
	it('keeps the turned-off sourcebooks, and an import into a room without any brings them back', async () => {
		await turnOff(gm, [ ECHOES ]);
		const exported = JSON.parse(gunzipSync(Buffer.from(await (await t.call('/gm/export', gm)).arrayBuffer())).toString());
		expect(exported.room.disabledSourcebooks).toEqual([ ECHOES ]);

		const other = await t.createRoom('Friday group');
		const otherGm = (await t.connect(other.deviceToken)).access_token;
		const response = await t.post('/gm/import', exported, otherGm);

		expect(response.status).toBe(200);
		expect((await (await t.call('/gm/room', otherGm)).json()).room.disabledSourcebooks).toEqual([ ECHOES ]);
	});
});
