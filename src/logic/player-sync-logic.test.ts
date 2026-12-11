import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { MapMini } from '@/models/tactical-map';
import { PlayerSyncLogic } from '@/logic/player-sync-logic';
import { Utils } from '@/utils/utils';

const image = (fill: string) => `data:image/png;base64,${fill.repeat(2000)}`;

const createMapSession = () => {
	const session = FactoryLogic.createSession();
	const map = FactoryLogic.createTacticalMap();

	const tileA = FactoryLogic.createMapTile();
	tileA.content = { type: 'image', imageData: image('A') };
	const tileB = FactoryLogic.createMapTile();
	tileB.content = { type: 'image', imageData: image('A') };
	const tileC = FactoryLogic.createMapTile();
	tileC.content = { type: 'video', videoData: image('C') };
	const mini = FactoryLogic.createMapMini();

	map.items.push(tileA, tileB, tileC, mini);
	session.tacticalMaps.push(map);
	session.playerViewID = map.id;
	return session;
};

describe('PlayerSyncLogic assets', () => {
	test('replaces large data URLs with references, once per distinct file', () => {
		const session = createMapSession();
		const { value, assets } = PlayerSyncLogic.extractAssets(session);

		expect(Object.keys(assets)).toHaveLength(2);
		expect(JSON.stringify(value)).not.toContain('data:image');
		expect(JSON.stringify(value).length).toBeLessThan(JSON.stringify(session).length / 5);
	});

	test('leaves short strings alone', () => {
		const value = { color: '#ff0000', small: 'data:image/png;base64,AAAA' };
		expect(PlayerSyncLogic.extractAssets(value)).toEqual({ value: value, assets: {} });
	});

	test('restores the original value', () => {
		const session = createMapSession();
		const { value, assets } = PlayerSyncLogic.extractAssets(session);
		const restored = PlayerSyncLogic.restoreAssets(value, id => assets[id]);

		expect(restored.missing).toEqual([]);
		expect(restored.value).toEqual(session);
	});

	test('reports missing assets', () => {
		const { value, assets } = PlayerSyncLogic.extractAssets(createMapSession());
		const [ first, second ] = Object.keys(assets);
		const restored = PlayerSyncLogic.restoreAssets(value, id => (id === first) ? assets[id] : undefined);

		expect(restored.missing).toEqual([ second ]);
	});

	test('does not change the value passed in', () => {
		const session = createMapSession();
		const before = JSON.stringify(session);
		PlayerSyncLogic.extractAssets(session);
		expect(JSON.stringify(session)).toBe(before);
	});
});

describe('PlayerSyncLogic diff and patch', () => {
	test('finds no changes between equal values', () => {
		const session = createMapSession();
		expect(PlayerSyncLogic.diff(session, Utils.copy(session))).toEqual([]);
	});

	test('a moved mini is one small change', () => {
		const before = PlayerSyncLogic.extractAssets(createMapSession()).value;
		const after = Utils.copy(before);
		(after.tacticalMaps[0].items[3] as MapMini).position.x = 7;

		const operations = PlayerSyncLogic.diff(before, after);
		expect(operations).toEqual([ { path: [ 'tacticalMaps', 0, 'items', 3, 'position', 'x' ], value: 7 } ]);
		expect(PlayerSyncLogic.applyPatch(before, operations)).toEqual(after);
	});

	test('handles added, removed and changed keys, and arrays that change length', () => {
		const before = { a: 1, b: { c: 'x', d: [ 1, 2 ] }, e: [ 1, 2, 3 ], f: 'gone' };
		const after = { a: 2, b: { c: 'x', d: [ 1, 3 ], g: true }, e: [ 1, 2 ], h: null };

		const operations = PlayerSyncLogic.diff(before, after);
		expect(PlayerSyncLogic.applyPatch(before, operations)).toEqual(after);
	});

	test('treats undefined keys as missing, as JSON does', () => {
		const before: Record<string, unknown> = { a: 1, b: undefined };
		const after: Record<string, unknown> = { a: 1, c: undefined };
		expect(PlayerSyncLogic.diff(before, after)).toEqual([]);
	});

	test('replaces the whole value when its type changes', () => {
		const operations = PlayerSyncLogic.diff({ a: 1 }, [ 1 ]);
		expect(operations).toEqual([ { path: [], value: [ 1 ] } ]);
		expect(PlayerSyncLogic.applyPatch({ a: 1 }, operations)).toEqual([ 1 ]);
	});

	test('does not change the value passed in', () => {
		const before = { a: { b: 1 } };
		PlayerSyncLogic.applyPatch(before, [ { path: [ 'a', 'b' ], value: 2 } ]);
		expect(before).toEqual({ a: { b: 1 } });
	});

	test('survives being sent as JSON', () => {
		const before = PlayerSyncLogic.extractAssets(createMapSession()).value;
		const after = Utils.copy(before);
		after.tacticalMaps[0].items.pop();
		after.tacticalMaps[0].name = 'Renamed';

		const operations = JSON.parse(JSON.stringify(PlayerSyncLogic.diff(before, after)));
		expect(PlayerSyncLogic.applyPatch(before, operations)).toEqual(after);
	});
});
