/**
 * Thrown when a request to Dropbox couldn't be made at all - no connection, typically - as opposed to Dropbox answering
 * with an error. Kept separate so that only this counts as "can't reach Dropbox", and not any other error that happens to
 * be a TypeError (which is what fetch throws).
 */
export class DropboxNetworkError extends Error {
	constructor(cause: unknown) {
		super(`Could not reach Dropbox: ${(cause instanceof Error) ? cause.message : String(cause)}`);
		this.name = 'DropboxNetworkError';
	}
};

/**
 * fetch, for requests to Dropbox: throws a DropboxNetworkError if the request couldn't be made
 */
export const dropboxFetch = async (url: string, init: RequestInit): Promise<Response> => {
	try {
		return await fetch(url, init);
	} catch (error) {
		throw new DropboxNetworkError(error);
	}
};
