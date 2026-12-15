import localforage from 'localforage';

// A copy, in this browser, of the files in the user's Dropbox app folder. It lets the app load when Dropbox can't be reached,
// skip downloading files that haven't changed, and keep changes made while offline until they can be sent.
//
// It's kept apart from the app's ordinary (local) storage, which is left as it was when the user started using Dropbox, and
// which the app goes back to if they stop.

export interface DropboxCacheEntry {
	// The file's content, as this app has it; null if this app has deleted it
	text: string | null;
	// Dropbox's revision of the file when this app last read or wrote it there; null if it wasn't in Dropbox then
	rev: string | null;
	// Whether the content has changed since then - that is, there's a change still to be sent to Dropbox
	dirty: boolean;
}

export interface DropboxCacheStore {
	get(path: string): Promise<DropboxCacheEntry | null>;
	set(path: string, entry: DropboxCacheEntry): Promise<void>;
	remove(path: string): Promise<void>;
	paths(): Promise<string[]>;
	clear(): Promise<void>;
}

export class DropboxCache implements DropboxCacheStore {
	private readonly store = localforage.createInstance({ name: 'forgesteel', storeName: 'dropbox-cache' });

	async get(path: string) {
		return this.store.getItem<DropboxCacheEntry>(path);
	}

	async set(path: string, entry: DropboxCacheEntry) {
		await this.store.setItem<DropboxCacheEntry>(path, entry);
	}

	async remove(path: string) {
		await this.store.removeItem(path);
	}

	async paths() {
		return this.store.keys();
	}

	async clear() {
		await this.store.clear();
	}
};

/**
 * An in-memory cache, for tests
 */
export class MemoryDropboxCache implements DropboxCacheStore {
	readonly entries = new Map<string, DropboxCacheEntry>();

	async get(path: string) {
		const entry = this.entries.get(path);
		return entry ? { ...entry } : null;
	}

	async set(path: string, entry: DropboxCacheEntry) {
		this.entries.set(path, { ...entry });
	}

	async remove(path: string) {
		this.entries.delete(path);
	}

	async paths() {
		return Array.from(this.entries.keys());
	}

	async clear() {
		this.entries.clear();
	}
};
