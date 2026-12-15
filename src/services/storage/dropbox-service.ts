import { DropboxCache, DropboxCacheStore } from '@/services/dropbox/dropbox-cache';
import { DropboxClient, DropboxError, DropboxFile, DropboxWriteMode } from '@/services/dropbox/dropbox-client';
import { DropboxAuth } from '@/services/dropbox/dropbox-auth';
import { DropboxEvents } from '@/services/dropbox/dropbox-events';
import { DropboxNetworkError } from '@/services/dropbox/dropbox-fetch';
import { Hero } from '@/models/hero';
import { Session } from '@/models/session';
import { Sourcebook } from '@/models/sourcebook';
import { StorageService } from '@/services/storage/storage-service';

// Data is kept in the app's folder in the user's Dropbox, one file per hero and per homebrew sourcebook, in the same format
// as the app's own exports - so the files can also be imported by hand.
//
//   /heroes/<id>.ds-hero
//   /sourcebooks/<id>.ds-sourcebook
//   /session.json
//   /hidden-sourcebooks.json
//
// Every file's Dropbox revision is remembered when it's read or written, and a save only goes ahead if the file is still at
// that revision. If it isn't, something else (the app on another device, say) has changed it since; rather than write over
// that, the save is held back and the conflict is reported (see DropboxEvents) for the user to decide.
//
// A copy of every file is kept in this browser (see DropboxCache). Loading only downloads files that have changed since they
// were cached, and if Dropbox can't be reached, loads what's cached. Every save is kept there first, so a save made while
// Dropbox can't be reached isn't lost; it's sent when Dropbox can be reached again - by this app, or the next time it loads.

// Dropbox ignores case in paths, and lists them in lower case, so they're kept in lower case here too
export const DropboxPaths = {
	heroesFolder: '/heroes',
	sourcebooksFolder: '/sourcebooks',
	hero: (id: string) => `/heroes/${id}.ds-hero`.toLowerCase(),
	sourcebook: (id: string) => `/sourcebooks/${id}.ds-sourcebook`.toLowerCase(),
	session: '/session.json',
	hiddenSourcebookIDs: '/hidden-sourcebooks.json'
};

// How many files are downloaded at once when loading
const DOWNLOAD_CONCURRENCY = 6;

// How long to wait before trying Dropbox again after it couldn't be reached
const RETRY_DELAY_MS = 30 * 1000;

/**
 * Whether an error means Dropbox couldn't be reached (no connection, or Dropbox having trouble), rather than that it refused
 */
export const isUnreachable = (error: unknown) => {
	if (error instanceof DropboxError) {
		// 507 is Dropbox saying the user's Dropbox is full, which waiting won't fix
		return ((error.status >= 500) && (error.status !== 507)) || (error.status === 429);
	}
	return error instanceof DropboxNetworkError;
};

// Only one sync runs at a time, however many services there are (the transfer page has its own, say)
let syncing: Promise<void> | null = null;

interface PathWrites {
	// What the file should end up holding; null means it should be deleted
	latest: string | null;
	// What was last written to it; undefined if nothing has been yet
	written: string | null | undefined;
	// Whether the last save found the file changed elsewhere; until the user decides, saves to it are held back
	conflicted: boolean;
	chain: Promise<void>;
}

export class DropboxService implements StorageService {
	private readonly client: DropboxClient;

	// Loading heroes downloads every hero file, and the loader then asks for each hero again; these keep it to one download
	private readonly heroes = new Map<string, Hero>();
	private readonly sourcebooks = new Map<string, Sourcebook>();

	private readonly cache: DropboxCacheStore;
	private readonly retryDelayMs: number;

	private readonly writes = new Map<string, PathWrites>();
	// The revision of each file as this copy of the app last read or wrote it; null if it wasn't in Dropbox then. This is
	// what a save is checked against - not the cache's revision, which other tabs in this browser also update, and which
	// would let one tab save over another's change without noticing
	private readonly revs = new Map<string, string | null>();
	// Files with changes kept here that haven't reached Dropbox yet
	private readonly pending = new Set<string>();
	private offline = false;
	private retryTimer: ReturnType<typeof setTimeout> | null = null;

	private static shared: DropboxService | null = null;

	/**
	 * The one service the app uses. Everything that reads or saves Dropbox data in this tab (the app itself, the transfer
	 * page) goes through it, so they share the same record of what's been read and saved, what's waiting to be sent, and
	 * whether Dropbox can be reached.
	 */
	static getShared = () => {
		if (!DropboxService.shared) {
			DropboxService.shared = new DropboxService();
		}
		return DropboxService.shared;
	};

	constructor(client: DropboxClient = new DropboxClient(), cache: DropboxCacheStore = new DropboxCache(), retryDelayMs = RETRY_DELAY_MS) {
		this.client = client;
		this.cache = cache;
		this.retryDelayMs = retryDelayMs;

		if (typeof window !== 'undefined') {
			window.addEventListener('online', () => this.retry());
		}
	}

	async initialize(): Promise<boolean> {
		try {
			await DropboxAuth.getAccessToken();
		} catch (error) {
			// Fails if the user isn't signed in, or if Dropbox won't renew their access; but if it just can't be reached,
			// carry on with what's cached
			if (!isUnreachable(error) || !(await DropboxAuth.isSignedIn())) {
				throw error;
			}
			this.setOffline(true);
		}

		// Send any changes made while Dropbox couldn't be reached, last time the app was used
		this.sync();
		return true;
	}

	// #region Heroes
	async getHeroes(): Promise<Hero[]> {
		const heroes = await this.readFolder<Hero>(DropboxPaths.heroesFolder);
		this.heroes.clear();
		heroes.forEach(h => this.heroes.set(h.id, h));
		return heroes;
	}

	async getHero(id: string): Promise<Hero | null> {
		const cached = this.heroes.get(id);
		if (cached) {
			return cached;
		}
		return this.readFile<Hero>(DropboxPaths.hero(id));
	}

	async putHero(hero: Hero): Promise<Hero> {
		this.heroes.set(hero.id, hero);
		await this.write(DropboxPaths.hero(hero.id), JSON.stringify(hero, null, '\t'));
		return hero;
	}

	async deleteHero(id: string): Promise<void> {
		this.heroes.delete(id);
		await this.write(DropboxPaths.hero(id), null);
	}
	// #endregion

	// #region Sourcebooks
	async getSourcebooks(): Promise<Sourcebook[]> {
		const sourcebooks = await this.readFolder<Sourcebook>(DropboxPaths.sourcebooksFolder);
		this.sourcebooks.clear();
		sourcebooks.forEach(s => this.sourcebooks.set(s.id, s));
		return sourcebooks;
	}

	async getSourcebook(id: string): Promise<Sourcebook | null> {
		const cached = this.sourcebooks.get(id);
		if (cached) {
			return cached;
		}
		return this.readFile<Sourcebook>(DropboxPaths.sourcebook(id));
	}

	async putSourcebook(sourcebook: Sourcebook): Promise<Sourcebook> {
		this.sourcebooks.set(sourcebook.id, sourcebook);
		await this.write(DropboxPaths.sourcebook(sourcebook.id), JSON.stringify(sourcebook, null, '\t'));
		return sourcebook;
	}

	async deleteSourcebook(id: string): Promise<void> {
		this.sourcebooks.delete(id);
		await this.write(DropboxPaths.sourcebook(id), null);
	}
	// #endregion

	getSession(): Promise<Session | null> {
		return this.readFile<Session>(DropboxPaths.session);
	}

	async putSession(session: Session): Promise<Session> {
		await this.write(DropboxPaths.session, JSON.stringify(session));
		return session;
	}

	getHiddenSourcebookIDs(): Promise<string[] | null> {
		return this.readFile<string[]>(DropboxPaths.hiddenSourcebookIDs);
	}

	async putHiddenSourcebookIDs(ids: string[]): Promise<string[]> {
		await this.write(DropboxPaths.hiddenSourcebookIDs, JSON.stringify(ids));
		return ids;
	}

	private readFile = async <T>(path: string): Promise<T | null> => {
		const cached = await this.cache.get(path);
		if (cached?.dirty) {
			// A change made here that hasn't been sent yet is the latest this app knows of
			this.revs.set(path, cached.rev);
			return this.parse<T>(path, cached.text);
		}

		try {
			const file = await this.client.download(path);
			this.setOffline(false);
			if (file === null) {
				this.revs.set(path, null);
				await this.cache.remove(path);
				return null;
			}
			this.revs.set(path, file.rev);
			await this.cache.set(path, { text: file.text, rev: file.rev, dirty: false });
			return this.parse<T>(path, file.text);
		} catch (error) {
			if (!isUnreachable(error)) {
				throw error;
			}
			this.setOffline(true);
			if (cached) {
				this.revs.set(path, cached.rev);
			}
			return this.parse<T>(path, cached?.text ?? null);
		}
	};

	private readFolder = async <T>(folder: string): Promise<T[]> => {
		const prefix = `${folder}/`;
		const cachedPaths = (await this.cache.paths()).filter(p => p.startsWith(prefix));

		let files: DropboxFile[];
		try {
			files = await this.client.listFiles(folder);
			this.setOffline(false);
		} catch (error) {
			if (!isUnreachable(error)) {
				throw error;
			}
			// Use everything as it was when Dropbox was last reached, with any changes made here since
			this.setOffline(true);
			const cached = await Promise.all(cachedPaths.map(async path => {
				const entry = await this.cache.get(path);
				if (entry) {
					this.revs.set(path, entry.rev);
				}
				return this.parse<T>(path, entry?.text ?? null);
			}));
			return this.inOrder(cached.filter(item => item !== null));
		}

		const results: T[] = [];
		const add = (path: string, rev: string | null, item: T | null) => {
			this.revs.set(path, rev);
			if (item !== null) {
				results.push(item);
			}
		};

		let next = 0;
		const worker = async () => {
			while (next < files.length) {
				const file = files[next];
				next += 1;
				const cached = await this.cache.get(file.path);
				if (cached?.dirty || (cached && (cached.rev === file.rev))) {
					// Either changed here and not sent yet, or unchanged in Dropbox since it was cached: no need to download it
					add(file.path, cached.rev, this.parse<T>(file.path, cached.text));
					continue;
				}
				try {
					const downloaded = await this.client.download(file.path);
					if (downloaded) {
						await this.cache.set(file.path, { text: downloaded.text, rev: downloaded.rev, dirty: false });
						add(file.path, downloaded.rev, this.parse<T>(file.path, downloaded.text));
					}
				} catch (error) {
					if (isUnreachable(error)) {
						this.setOffline(true);
						add(file.path, cached?.rev ?? null, this.parse<T>(file.path, cached?.text ?? null));
					} else {
						console.error(`Error reading ${file.path} from Dropbox`, error);
					}
				}
			}
		};
		await Promise.all(Array.from({ length: Math.min(DOWNLOAD_CONCURRENCY, files.length) }, worker));

		// Files cached here that aren't in Dropbox: either created here and not sent yet, or deleted elsewhere
		const inDropbox = new Set(files.map(f => f.path));
		for (const path of cachedPaths.filter(p => !inDropbox.has(p))) {
			const cached = await this.cache.get(path);
			if (cached?.dirty) {
				add(path, cached.rev, this.parse<T>(path, cached.text));
			} else {
				this.revs.set(path, null);
				await this.cache.remove(path);
			}
		}

		return this.inOrder(results);
	};

	/**
	 * Puts heroes or sourcebooks into a fixed order - by name - since files arrive in whatever order their downloads finish
	 */
	private inOrder = <T>(items: T[]) => {
		const key = (item: T) => {
			const named = item as { name?: string, id?: string };
			return [ (named.name ?? '').toLowerCase(), named.id ?? '' ];
		};
		return items.sort((a, b) => {
			const [ nameA, idA ] = key(a);
			const [ nameB, idB ] = key(b);
			return nameA.localeCompare(nameB) || idA.localeCompare(idB);
		});
	};

	/**
	 * Reads a file's content; null if there isn't any, or (logging it) if it can't be read - one bad file (edited by hand,
	 * say) shouldn't stop everything else loading
	 */
	private parse = <T>(path: string, text: string | null): T | null => {
		if (text === null) {
			return null;
		}
		try {
			return JSON.parse(text) as T;
		} catch (error) {
			console.error(`Error reading ${path} from Dropbox`, error);
			return null;
		}
	};

	/**
	 * Writes (or, given null, deletes) a file. Writes to the same file run one at a time, in order; if several are waiting,
	 * only the latest content is sent, since anything before it would just be overwritten.
	 *
	 * Each change is kept in this browser before it's sent. If Dropbox can't be reached, the write still resolves - the
	 * change is safe here - and it's sent later, by sync.
	 *
	 * Unless forced, a write only replaces the file if it hasn't changed since this app last read or wrote it. If it has, the
	 * write is held back - it still resolves, since nothing is lost - and the conflict is reported; later writes to that file
	 * are held back too, until the user keeps this version (which forces it) or takes the one in Dropbox.
	 */
	private write = (path: string, text: string | null, force = false): Promise<void> => {
		let entry = this.writes.get(path);
		if (!entry) {
			entry = { latest: text, written: undefined, conflicted: false, chain: Promise.resolve() };
			this.writes.set(path, entry);
		}
		entry.latest = text;

		const e = entry;
		const result = e.chain.then(async () => {
			const content = e.latest;
			// A deletion goes ahead whatever happened to the file elsewhere; the user has decided they don't want it
			const held = e.conflicted && !force && (content !== null);
			if (!held && !force && (content === e.written)) {
				return;
			}

			// Keep the change here first, so it isn't lost if it can't be sent
			// What this copy of the app last saw; or, for a change kept from an earlier visit, what was seen then
			const baseRev = this.revs.has(path) ? this.revs.get(path)! : ((await this.cache.get(path))?.rev ?? null);
			await this.cache.set(path, { text: content, rev: baseRev, dirty: true });
			this.pending.add(path);

			try {
				if (held) {
					return;
				}

				if (content === null) {
					await this.client.delete(path);
					this.revs.set(path, null);
					await this.cache.remove(path);
				} else {
					let mode: DropboxWriteMode = baseRev ? { kind: 'update', rev: baseRev } : { kind: 'add' };
					if (force) {
						mode = { kind: 'overwrite' };
					}
					const rev = await this.client.upload(path, content, mode);
					this.revs.set(path, rev);
					await this.cache.set(path, { text: content, rev: rev, dirty: false });
				}
				e.written = content;
				e.conflicted = false;
				this.pending.delete(path);
				this.setOffline(false);
			} catch (error) {
				if ((error instanceof DropboxError) && error.isConflict) {
					e.conflicted = true;
					DropboxEvents.reportConflict({
						path: path,
						label: this.describe(path, content!),
						keepMine: () => this.write(path, e.latest, true),
						useTheirs: async () => {
							this.revs.delete(path);
							await this.cache.remove(path);
							e.conflicted = false;
							e.written = undefined;
							this.pending.delete(path);
							this.reportStatus();
						}
					});
					return;
				}
				if (isUnreachable(error)) {
					this.setOffline(true);
					return;
				}
				throw error;
			} finally {
				this.reportStatus();
			}
		});
		// A failed write still has to let the ones queued behind it run
		e.chain = result.catch(() => undefined);
		return result;
	};

	/**
	 * Sends the changes kept here that haven't reached Dropbox yet: ones made while it couldn't be reached, now or the last
	 * time the app was used. Stops at the first one that still can't be sent.
	 */
	sync = (): Promise<void> => {
		if (!syncing) {
			syncing = (async () => {
				for (const path of await this.cache.paths()) {
					const cached = await this.cache.get(path);
					if (!cached?.dirty) {
						continue;
					}
					this.pending.add(path);
					const writes = this.writes.get(path);
					if (writes?.conflicted) {
						// Waiting for the user to choose a version
						continue;
					}
					await this.write(path, writes ? writes.latest : cached.text);
					if (this.offline) {
						break;
					}
				}
				this.reportStatus();
			})().finally(() => syncing = null);
		}
		return syncing;
	};

	/**
	 * Tries again to reach Dropbox, after it couldn't be: sends any changes waiting to go, or if there aren't any, just checks
	 * that it can be reached
	 */
	private retry = async () => {
		await this.sync();
		if (this.offline && (this.pending.size === 0)) {
			try {
				await this.client.listFiles(DropboxPaths.heroesFolder);
				this.setOffline(false);
			} catch (error) {
				if (isUnreachable(error)) {
					this.setOffline(true);
				}
			}
		}
	};

	private setOffline = (offline: boolean) => {
		this.offline = offline;
		if (offline && !this.retryTimer) {
			this.retryTimer = setTimeout(() => {
				this.retryTimer = null;
				this.retry();
			}, this.retryDelayMs);
		}
		this.reportStatus();
	};

	private reportStatus = () => {
		DropboxEvents.reportStatus({ offline: this.offline, pending: this.pending.size });
	};

	/**
	 * What a file holds, in words the user will recognise
	 */
	private describe = (path: string, content: string) => {
		if (path === DropboxPaths.session) {
			return 'your session';
		}
		if (path === DropboxPaths.hiddenSourcebookIDs) {
			return 'your hidden sourcebooks';
		}
		try {
			const name = JSON.parse(content).name;
			if (name) {
				return name as string;
			}
		} catch {
			// Fall through
		}
		return path.startsWith(DropboxPaths.heroesFolder) ? 'a hero' : 'a sourcebook';
	};
};
