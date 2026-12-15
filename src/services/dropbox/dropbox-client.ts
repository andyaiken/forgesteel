import { DropboxAuth } from '@/services/dropbox/dropbox-auth';
import { dropboxFetch } from '@/services/dropbox/dropbox-fetch';

// A minimal client for the few Dropbox calls the app needs. The app's Dropbox access is limited to its own app folder
// (Apps/<app name>/ in the user's Dropbox), so every path here is relative to that, starting with '/'.

const API_URL = 'https://api.dropboxapi.com/2';
const CONTENT_URL = 'https://content.dropboxapi.com/2';

// How many times a request is retried when Dropbox says it's being sent too many
const MAX_RATE_LIMIT_RETRIES = 3;

export interface DropboxFile {
	name: string;
	path: string;
	// Dropbox's revision of the file, which changes every time it's written
	rev: string;
}

export interface DropboxDownload {
	text: string;
	rev: string;
}

/**
 * How an upload treats a file that's already there:
 * - add: only if there isn't one
 * - update: only if it's still at this revision - that is, nobody else has written it since it was last read
 * - overwrite: whatever is there
 */
export type DropboxWriteMode = { kind: 'add' } | { kind: 'update', rev: string } | { kind: 'overwrite' };

interface ListFolderEntry {
	'.tag': 'file' | 'folder' | 'deleted';
	'name': string;
	'path_lower': string;
	'rev': string;
}

interface ListFolderResult {
	entries: ListFolderEntry[];
	cursor: string;
	has_more: boolean;
}

/**
 * The Dropbox-API-Arg header carries JSON, but a header can only hold ASCII, so anything else is escaped.
 */
export const toHeaderJson = (value: unknown) => {
	return JSON.stringify(value).replace(/[\u007f-￿]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
};

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export class DropboxError extends Error {
	readonly status: number;
	readonly summary: string;

	constructor(status: number, summary: string) {
		super(`Dropbox error (${status}): ${summary}`);
		this.status = status;
		this.summary = summary;
	}

	get isNotFound() {
		return (this.status === 409) && this.summary.includes('not_found');
	}

	/**
	 * An upload that didn't happen because the file had changed (or, adding, already existed)
	 */
	get isConflict() {
		return (this.status === 409) && this.summary.includes('conflict');
	}
}

export class DropboxClient {
	/**
	 * Lists the files in a folder; an empty list if the folder doesn't exist.
	 */
	listFiles = async (folder: string): Promise<DropboxFile[]> => {
		const files: DropboxFile[] = [];
		try {
			let result = await this.rpc<ListFolderResult>('files/list_folder', { path: folder, recursive: false });
			for (;;) {
				result.entries
					.filter(e => e['.tag'] === 'file')
					.forEach(e => files.push({ name: e.name, path: e.path_lower, rev: e.rev }));
				if (!result.has_more) {
					break;
				}
				result = await this.rpc<ListFolderResult>('files/list_folder/continue', { cursor: result.cursor });
			}
		} catch (error) {
			if ((error instanceof DropboxError) && error.isNotFound) {
				return [];
			}
			throw error;
		}
		return files;
	};

	/**
	 * Reads a file as text, with its revision; null if it doesn't exist.
	 */
	download = async (path: string): Promise<DropboxDownload | null> => {
		try {
			const response = await this.send(`${CONTENT_URL}/files/download`, {
				'Dropbox-API-Arg': toHeaderJson({ path: path })
			});
			// The file's details come back in a header, alongside its content
			const result = JSON.parse(response.headers.get('Dropbox-API-Result') ?? '{}');
			return { text: await response.text(), rev: result.rev ?? '' };
		} catch (error) {
			if ((error instanceof DropboxError) && error.isNotFound) {
				return null;
			}
			throw error;
		}
	};

	/**
	 * Writes a file, creating any folders it's in as needed, and returns its new revision.
	 * Throws a DropboxError that isConflict if the mode doesn't allow writing over what's there.
	 */
	upload = async (path: string, text: string, mode: DropboxWriteMode = { kind: 'overwrite' }): Promise<string> => {
		const apiMode = (mode.kind === 'update') ? { '.tag': 'update', 'update': mode.rev } : mode.kind;
		const response = await this.send(
			`${CONTENT_URL}/files/upload`,
			{
				'Dropbox-API-Arg': toHeaderJson({ path: path, mode: apiMode, autorename: false, mute: true }),
				'Content-Type': 'application/octet-stream'
			},
			text
		);
		const result = await response.json();
		return result.rev;
	};

	/**
	 * Deletes a file; does nothing if it doesn't exist.
	 */
	delete = async (path: string): Promise<void> => {
		try {
			await this.rpc('files/delete_v2', { path: path });
		} catch (error) {
			if ((error instanceof DropboxError) && error.isNotFound) {
				return;
			}
			throw error;
		}
	};

	private rpc = async <T>(endpoint: string, args: unknown): Promise<T> => {
		const response = await this.send(
			`${API_URL}/${endpoint}`,
			{ 'Content-Type': 'application/json' },
			JSON.stringify(args)
		);
		return response.json();
	};

	private send = async (url: string, headers: Record<string, string>, body?: string): Promise<Response> => {
		let refreshed = false;
		let forceRefresh = false;
		let retries = 0;
		for (;;) {
			const token = await DropboxAuth.getAccessToken(forceRefresh);
			forceRefresh = false;
			const response = await dropboxFetch(url, {
				method: 'POST',
				headers: { ...headers, Authorization: `Bearer ${token}` },
				body: body
			});

			if (response.ok) {
				return response;
			}

			// The access token can stop working before it was due to expire; refresh it and try once more
			if ((response.status === 401) && !refreshed) {
				refreshed = true;
				forceRefresh = true;
				continue;
			}

			if ((response.status === 429) && (retries < MAX_RATE_LIMIT_RETRIES)) {
				retries += 1;
				const seconds = Number(response.headers.get('Retry-After')) || retries;
				await wait(seconds * 1000);
				continue;
			}

			let summary = response.statusText;
			try {
				const text = await response.text();
				try {
					summary = JSON.parse(text).error_summary ?? text;
				} catch {
					summary = text;
				}
			} catch {
				// Keep the status text
			}
			throw new DropboxError(response.status, summary);
		}
	};
};
