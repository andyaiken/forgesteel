import { DropboxClient, DropboxError, DropboxWriteMode } from '@/services/dropbox/dropbox-client';
import { DropboxConflict, DropboxEvents, DropboxStatus } from '@/services/dropbox/dropbox-events';
import { DropboxPaths, DropboxService, isUnreachable } from '@/services/storage/dropbox-service';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DropboxAuth } from '@/services/dropbox/dropbox-auth';
import { DropboxNetworkError } from '@/services/dropbox/dropbox-fetch';
import { Hero } from '@/models/hero';
import { MemoryDropboxCache } from '@/services/dropbox/dropbox-cache';

vi.mock('@/services/dropbox/dropbox-auth', () => ({
	DropboxAuth: {
		getAccessToken: vi.fn(async () => 'token'),
		isSignedIn: vi.fn(async () => true)
	}
}));

// An in-memory stand-in for Dropbox, which keeps revisions and refuses conflicting uploads as Dropbox does; an upload can be
// held back, to see what happens to writes made while it's going on, and it can be made unreachable
class FakeClient {
	files = new Map<string, string>();
	revs = new Map<string, string>();
	uploads: string[] = [];
	hold: Promise<void> | null = null;
	offline = false;
	private nextRev = 1;

	private reach = () => {
		if (this.offline) {
			// What the client throws with no connection
			throw new DropboxNetworkError(new TypeError('Failed to fetch'));
		}
	};

	// A change made somewhere else - by the app on another device, say
	changeElsewhere = (path: string, text: string) => {
		this.files.set(path, text);
		this.revs.set(path, `r${this.nextRev++}`);
	};

	private revOf = (path: string) => this.revs.get(path) ?? 'r0';

	listFiles = vi.fn(async (folder: string) => {
		this.reach();
		return Array.from(this.files.keys())
			.filter(path => path.startsWith(`${folder}/`))
			.map(path => ({ name: path.split('/').pop()!, path: path, rev: this.revOf(path) }));
	});

	download = vi.fn(async (path: string) => {
		this.reach();
		const text = this.files.get(path);
		return (text === undefined) ? null : { text: text, rev: this.revOf(path) };
	});

	upload = vi.fn(async (path: string, text: string, mode: DropboxWriteMode = { kind: 'overwrite' }) => {
		if (this.hold) {
			await this.hold;
		}
		this.reach();
		const conflict = ((mode.kind === 'add') && this.files.has(path))
			|| ((mode.kind === 'update') && (mode.rev !== this.revOf(path)));
		if (conflict) {
			throw new DropboxError(409, 'path/conflict/file/..');
		}
		this.uploads.push(text);
		this.changeElsewhere(path, text);
		return this.revOf(path);
	});

	delete = vi.fn(async (path: string) => {
		this.reach();
		this.files.delete(path);
		this.revs.delete(path);
	});
}

// The browser cache is shared by every service a test creates, as it would be by every load of the app
let cache = new MemoryDropboxCache();

const createService = (client = new FakeClient()) => {
	// Retrying is left to the tests, which call sync
	const service = new DropboxService(client as unknown as DropboxClient, cache, 60 * 60 * 1000);
	return { client, service };
};

const hero = (id: string, name: string) => ({ id: id, name: name } as Hero);

// What's reported during a test
let conflicts: DropboxConflict[] = [];
let status: DropboxStatus = { offline: false, pending: 0 };

beforeEach(() => {
	cache = new MemoryDropboxCache();
	DropboxEvents.reset();
	conflicts = [];
	DropboxEvents.subscribeToConflicts(c => conflicts.push(c));
	DropboxEvents.subscribeToStatus(s => status = s);
});

afterEach(() => {
	vi.restoreAllMocks();
});

const nameIn = (client: FakeClient, path: string) => JSON.parse(client.files.get(path)!).name;

describe('DropboxService', () => {
	test('stores each hero in its own file, in the export format', async () => {
		const { client, service } = createService();

		await service.putHero(hero('a', 'Alpha'));
		await service.putHero(hero('b', 'Beta'));

		expect(Array.from(client.files.keys()).sort()).toEqual([ '/heroes/a.ds-hero', '/heroes/b.ds-hero' ]);
		expect(JSON.parse(client.files.get(DropboxPaths.hero('a'))!)).toEqual({ id: 'a', name: 'Alpha' });
	});

	test('loads every hero, and then serves them without downloading again', async () => {
		const { client, service } = createService();
		client.files.set(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Alpha')));
		client.files.set(DropboxPaths.hero('b'), JSON.stringify(hero('b', 'Beta')));

		const heroes = await service.getHeroes();
		expect(heroes.map(h => h.name).sort()).toEqual([ 'Alpha', 'Beta' ]);
		expect(client.download).toHaveBeenCalledTimes(2);

		expect((await service.getHero('a'))?.name).toBe('Alpha');
		expect(client.download).toHaveBeenCalledTimes(2);
	});

	test('skips a file it cannot read, rather than failing to load', async () => {
		const { client, service } = createService();
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		client.files.set(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Alpha')));
		client.files.set(DropboxPaths.hero('b'), '{ not json');

		const heroes = await service.getHeroes();
		expect(heroes.map(h => h.name)).toEqual([ 'Alpha' ]);
	});

	test('deletes a hero\'s file', async () => {
		const { client, service } = createService();
		await service.putHero(hero('a', 'Alpha'));

		await service.deleteHero('a');

		expect(client.files.size).toBe(0);
		expect(await service.getHero('a')).toBeNull();
	});

	test('returns null for a session that has never been saved', async () => {
		const { service } = createService();

		expect(await service.getSession()).toBeNull();
		expect(await service.getHiddenSourcebookIDs()).toBeNull();
	});

	test('sends only the latest of several writes made while one is going on', async () => {
		const { client, service } = createService();

		let release = () => {};
		client.hold = new Promise<void>(resolve => release = resolve);

		const first = service.putHero(hero('a', 'One'));
		// Let the first upload start, so the others queue behind it
		await vi.waitFor(() => expect(client.upload).toHaveBeenCalled());
		const second = service.putHero(hero('a', 'Two'));
		const third = service.putHero(hero('a', 'Three'));

		release();
		await Promise.all([ first, second, third ]);

		expect(client.uploads.map(text => JSON.parse(text).name)).toEqual([ 'One', 'Three' ]);
		expect(JSON.parse(client.files.get(DropboxPaths.hero('a'))!).name).toBe('Three');
	});

	test('a failed write does not stop the next one', async () => {
		const { client, service } = createService();
		client.upload.mockRejectedValueOnce(new Error('offline'));

		await expect(service.putHero(hero('a', 'One'))).rejects.toThrow('offline');
		await service.putHero(hero('a', 'Two'));

		expect(JSON.parse(client.files.get(DropboxPaths.hero('a'))!).name).toBe('Two');
	});

	describe('conflicts', () => {
		test('using the Dropbox version drops the one kept here', async () => {
			const { client, service } = createService();
			client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Alpha')));
			await service.getHeroes();
			client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Changed on my phone')));
			await service.putHero(hero('a', 'Changed here'));

			await conflicts[0].useTheirs();

			// As when the app reloads
			const { service: reloaded } = createService(client);
			expect((await reloaded.getHeroes()).map(h => h.name)).toEqual([ 'Changed on my phone' ]);
			await reloaded.sync();
			expect(nameIn(client, DropboxPaths.hero('a'))).toBe('Changed on my phone');
		});

		test('a save over a file that is unchanged since it was loaded goes ahead', async () => {
			const { client, service } = createService();
			client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Alpha')));
			await service.getHeroes();

			await service.putHero(hero('a', 'Alpha II'));
			await service.putHero(hero('a', 'Alpha III'));

			expect(nameIn(client, DropboxPaths.hero('a'))).toBe('Alpha III');
			expect(conflicts).toEqual([]);
		});

		test('a save over a file changed elsewhere is held back, and reported once', async () => {
			const { client, service } = createService();
			client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Alpha')));
			await service.getHeroes();
			client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Changed on my phone')));

			// Nothing is lost, so the save doesn't fail
			await expect(service.putHero(hero('a', 'Changed here'))).resolves.toBeDefined();
			await service.putHero(hero('a', 'Changed here again'));

			expect(nameIn(client, DropboxPaths.hero('a'))).toBe('Changed on my phone');
			expect(conflicts.map(c => [ c.path, c.label ])).toEqual([ [ DropboxPaths.hero('a'), 'Changed here' ] ]);
		});

		test('keeping this version writes the latest of it over the other', async () => {
			const { client, service } = createService();
			client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Alpha')));
			await service.getHeroes();
			client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Changed on my phone')));
			await service.putHero(hero('a', 'Changed here'));
			await service.putHero(hero('a', 'Changed here again'));

			await conflicts[0].keepMine();
			expect(nameIn(client, DropboxPaths.hero('a'))).toBe('Changed here again');

			// Saving carries on as normal afterwards
			await service.putHero(hero('a', 'And again'));
			expect(nameIn(client, DropboxPaths.hero('a'))).toBe('And again');
			expect(conflicts.length).toBe(1);
		});

		test('a new file that has meanwhile been created elsewhere is a conflict', async () => {
			const { client, service } = createService();
			expect(await service.getSession()).toBeNull();
			client.changeElsewhere(DropboxPaths.session, '{ "from": "elsewhere" }');

			await service.putSession({ encounters: [] } as never);

			expect(client.files.get(DropboxPaths.session)).toBe('{ "from": "elsewhere" }');
			expect(conflicts.map(c => c.label)).toEqual([ 'your session' ]);
		});

		test('deleting a file ends a conflict on it', async () => {
			const { client, service } = createService();
			client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Alpha')));
			await service.getHeroes();
			client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Changed on my phone')));
			await service.putHero(hero('a', 'Changed here'));

			await service.deleteHero('a');
			expect(client.files.has(DropboxPaths.hero('a'))).toBe(false);

			await service.putHero(hero('a', 'Back again'));
			expect(nameIn(client, DropboxPaths.hero('a'))).toBe('Back again');
		});

		test('other errors still fail the save', async () => {
			const { client, service } = createService();
			client.upload.mockRejectedValueOnce(new DropboxError(507, 'insufficient_space'));

			await expect(service.putHero(hero('a', 'One'))).rejects.toThrow('insufficient_space');
			expect(conflicts).toEqual([]);
		});
	});

	describe('offline', () => {
		test('a second load only downloads files that have changed', async () => {
			const client = new FakeClient();
			client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Alpha')));
			client.changeElsewhere(DropboxPaths.hero('b'), JSON.stringify(hero('b', 'Beta')));
			await createService(client).service.getHeroes();
			client.changeElsewhere(DropboxPaths.hero('b'), JSON.stringify(hero('b', 'Beta II')));
			client.download.mockClear();

			const heroes = await createService(client).service.getHeroes();

			expect(heroes.map(h => h.name).sort()).toEqual([ 'Alpha', 'Beta II' ]);
			expect(client.download.mock.calls.map(call => call[0])).toEqual([ DropboxPaths.hero('b') ]);
		});

		test('loads what was cached when Dropbox cannot be reached', async () => {
			const client = new FakeClient();
			client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Alpha')));
			client.changeElsewhere(DropboxPaths.session, '{ "encounters": [] }');
			const { service: first } = createService(client);
			await first.getHeroes();
			await first.getSession();

			client.offline = true;
			const { service } = createService(client);

			expect((await service.getHeroes()).map(h => h.name)).toEqual([ 'Alpha' ]);
			expect(await service.getSession()).toEqual({ encounters: [] });
			expect(status.offline).toBe(true);
		});

		test('starts offline, rather than failing, if signed in but Dropbox cannot be reached', async () => {
			vi.mocked(DropboxAuth.getAccessToken).mockRejectedValueOnce(new DropboxNetworkError(new TypeError('Failed to fetch')));
			const { service } = createService();

			await expect(service.initialize()).resolves.toBe(true);
			expect(status.offline).toBe(true);
		});

		test('still fails to start if Dropbox refuses access', async () => {
			vi.mocked(DropboxAuth.getAccessToken).mockRejectedValueOnce(new Error('Dropbox sign-in failed (400): invalid_grant'));
			const { service } = createService();

			await expect(service.initialize()).rejects.toThrow('invalid_grant');
		});

		test('keeps a save made offline, and sends it when Dropbox can be reached again', async () => {
			const client = new FakeClient();
			client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Alpha')));
			const { service } = createService(client);
			await service.getHeroes();

			client.offline = true;
			await expect(service.putHero(hero('a', 'Changed offline'))).resolves.toBeDefined();
			await service.putHero(hero('b', 'Created offline'));
			await service.deleteHero('a');
			await service.putHero(hero('a', 'Changed offline again'));

			expect(status).toEqual({ offline: true, pending: 2 });
			expect(nameIn(client, DropboxPaths.hero('a'))).toBe('Alpha');

			client.offline = false;
			await service.sync();

			expect(nameIn(client, DropboxPaths.hero('a'))).toBe('Changed offline again');
			expect(nameIn(client, DropboxPaths.hero('b'))).toBe('Created offline');
			expect(status).toEqual({ offline: false, pending: 0 });
			expect(conflicts).toEqual([]);
		});

		test('shows changes made offline when the app next loads, and sends them', async () => {
			const client = new FakeClient();
			client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Alpha')));
			client.changeElsewhere(DropboxPaths.hero('gone'), JSON.stringify(hero('gone', 'Deleted elsewhere')));
			const { service: before } = createService(client);
			await before.getHeroes();
			client.offline = true;
			await before.putHero(hero('a', 'Changed offline'));
			await before.putHero(hero('b', 'Created offline'));

			// Meanwhile, on another device
			client.offline = false;
			client.files.delete(DropboxPaths.hero('gone'));

			const { service } = createService(client);
			const heroes = await service.getHeroes();
			expect(heroes.map(h => h.name).sort()).toEqual([ 'Changed offline', 'Created offline' ]);

			await service.initialize();
			await service.sync();
			expect(nameIn(client, DropboxPaths.hero('a'))).toBe('Changed offline');
			expect(nameIn(client, DropboxPaths.hero('b'))).toBe('Created offline');
		});

		test('a change made offline to a file changed elsewhere meanwhile is a conflict when sent', async () => {
			const client = new FakeClient();
			client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Alpha')));
			const { service } = createService(client);
			await service.getHeroes();
			client.offline = true;
			await service.putHero(hero('a', 'Changed offline'));

			client.offline = false;
			client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Changed on my phone')));
			await service.sync();

			expect(nameIn(client, DropboxPaths.hero('a'))).toBe('Changed on my phone');
			expect(conflicts.map(c => c.label)).toEqual([ 'Changed offline' ]);
			expect(status.pending).toBe(1);
		});
	});

	test('loads heroes in order of name, however their downloads finish', async () => {
		const { client, service } = createService();
		client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Zed')));
		client.changeElsewhere(DropboxPaths.hero('b'), JSON.stringify(hero('b', 'alpha')));
		client.changeElsewhere(DropboxPaths.hero('c'), JSON.stringify(hero('c', 'Mid')));
		// The first file listed is the slowest to download
		const download = client.download.getMockImplementation()!;
		client.download.mockImplementation(async (path: string) => {
			if (path === DropboxPaths.hero('a')) {
				await new Promise(resolve => setTimeout(resolve, 20));
			}
			return download(path);
		});

		const heroes = await service.getHeroes();
		expect(heroes.map(h => h.name)).toEqual([ 'alpha', 'Mid', 'Zed' ]);
	});

	test('a save in one tab is not lost to a later save from another tab that had the older version', async () => {
		const client = new FakeClient();
		client.changeElsewhere(DropboxPaths.hero('a'), JSON.stringify(hero('a', 'Alpha')));
		// Two tabs in the same browser share the cache
		const { service: tab1 } = createService(client);
		const { service: tab2 } = createService(client);
		await tab1.getHeroes();
		await tab2.getHeroes();

		await tab1.putHero(hero('a', 'Alpha (tab 1)'));
		await tab2.putHero(hero('a', 'Alpha (tab 2)'));

		expect(nameIn(client, DropboxPaths.hero('a'))).toBe('Alpha (tab 1)');
		expect(conflicts.map(c => c.label)).toEqual([ 'Alpha (tab 2)' ]);
	});

	test('only a failure to reach Dropbox counts as being offline', () => {
		expect(isUnreachable(new DropboxNetworkError(new TypeError('Failed to fetch')))).toBe(true);
		expect(isUnreachable(new DropboxError(503, 'unavailable'))).toBe(true);
		expect(isUnreachable(new DropboxError(507, 'insufficient_space'))).toBe(false);
		expect(isUnreachable(new TypeError('Cannot read properties of undefined'))).toBe(false);
	});

	test('the app shares one service', () => {
		expect(DropboxService.getShared()).toBe(DropboxService.getShared());
	});
});
