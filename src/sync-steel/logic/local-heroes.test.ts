import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { Hero } from '@/models/hero';
import { SyncSteelLocalHeroes } from '@/sync-steel/logic/local-heroes';
import localforage from 'localforage';

vi.mock('localforage', () => ({ default: { getItem: vi.fn(), setItem: vi.fn() } }));

const buildHero = (id: string, name: string) => {
	const hero = FactoryLogic.createHero();
	hero.id = id;
	hero.name = name;
	return hero;
};

// What WarehouseService throws: its own error, with the axios error as the cause
const warehouseError = (status: number, message: string) => {
	const response = { status: status, statusText: '', headers: {}, config: { headers: new AxiosHeaders() }, data: {} };
	const cause = new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_REQUEST', response.config, null, response);
	return new Error(message, { cause: cause });
};

describe('SyncSteelLocalHeroes.readDeviceHeroes', () => {
	beforeEach(() => {
		vi.mocked(localforage.getItem).mockReset();
	});

	it('reads the browser\'s own hero list', async () => {
		const heroes = [ buildHero('a', 'Kalla') ];
		vi.mocked(localforage.getItem).mockResolvedValue(heroes);

		await expect(SyncSteelLocalHeroes.readDeviceHeroes()).resolves.toEqual(heroes);
		expect(localforage.getItem).toHaveBeenCalledWith('forgesteel-heroes');
	});

	it('gives an empty list when the browser has none', async () => {
		vi.mocked(localforage.getItem).mockResolvedValue(null);

		await expect(SyncSteelLocalHeroes.readDeviceHeroes()).resolves.toEqual([]);
	});
});

describe('SyncSteelLocalHeroes.notInRoom', () => {
	it('keeps only heroes the room doesn\'t have, in the browser\'s order', () => {
		const device = [ buildHero('c', 'Cora'), buildHero('a', 'Ash'), buildHero('b', 'Bram') ];
		const room = [ buildHero('a', 'Ash (room copy)'), buildHero('z', 'Someone else') ];

		expect(SyncSteelLocalHeroes.notInRoom(device, room).map(hero => hero.id)).toEqual([ 'c', 'b' ]);
	});
});

describe('SyncSteelLocalHeroes.bringIn', () => {
	it('saves an up-to-date copy of each hero, in order, without changing the browser\'s heroes', async () => {
		const old = buildHero('a', 'Ash');
		// Heroes from before pictures were added have no picture field; updating gives them one
		delete (old as Partial<Hero>).picture;
		const current = buildHero('b', 'Bram');
		const saved: Hero[] = [];

		const results = await SyncSteelLocalHeroes.bringIn([ old, current ], [], hero => {
			saved.push(hero);
			return Promise.resolve();
		});

		expect(saved.map(hero => hero.id)).toEqual([ 'a', 'b' ]);
		expect(saved[0].picture).toBeNull();
		expect(saved[0]).not.toBe(old);
		expect('picture' in old).toBe(false);
		expect(results).toEqual([ { hero: old, error: null }, { hero: current, error: null } ]);
	});

	it('keeps going after a failed save, and says which hero failed', async () => {
		const heroes = [ buildHero('a', 'Ash'), buildHero('b', 'Bram'), buildHero('c', 'Cora') ];
		const save = vi.fn((hero: Hero) => hero.id === 'b' ? Promise.reject(warehouseError(500, 'The server returned 500')) : Promise.resolve());

		const results = await SyncSteelLocalHeroes.bringIn(heroes, [], save);

		expect(save).toHaveBeenCalledTimes(3);
		expect(results.map(result => result.error)).toEqual([ null, 'The server returned 500', null ]);
	});
});

describe('SyncSteelLocalHeroes.describeError', () => {
	it('explains a hero that belongs to another seat', () => {
		expect(SyncSteelLocalHeroes.describeError(warehouseError(403, 'Forbidden'))).toMatch(/another player's seat/);
	});

	it('passes other errors through', () => {
		expect(SyncSteelLocalHeroes.describeError(new Error('Network Error'))).toBe('Network Error');
		expect(SyncSteelLocalHeroes.describeError('odd')).toBe('odd');
	});
});
