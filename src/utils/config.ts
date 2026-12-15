import { Utils } from '@/utils/utils';

export interface RelayServer {
	urls: string[];
	username: string;
	credential: string;
}

export class Config {
	static getTokenHandlerHost = (): string => {
		const envVal = import.meta.env.VITE_PATREON_TOKEN_HANDLER_HOST;
		return Utils.valueOrDefault(envVal, 'https://warehouse.forgesteel.net');
	};

	static getPatreonWarehouseHost = (): string => {
		const envVal = import.meta.env.VITE_PATREON_TOKEN_HANDLER_HOST;
		return Utils.valueOrDefault(envVal, 'https://warehouse.forgesteel.net');
	};

	/**
	 * The app key of the Dropbox app that users' data is stored through, from VITE_DROPBOX_CLIENT_ID;
	 * if there isn't one, storing data in Dropbox isn't offered.
	 */
	static getDropboxClientID = (env: Record<string, string | undefined> = import.meta.env): string => {
		const value = env.VITE_DROPBOX_CLIENT_ID;
		// In the live site, a setting the container doesn't provide is left as its placeholder (see .env.production)
		return (value && !value.startsWith('FORGESTEEL_')) ? value.trim() : '';
	};

	/**
	 * The relay (TURN) server that connected players' devices fall back on when they can't connect directly, if one is set up;
	 * from VITE_TURN_URLS (several addresses can be separated by commas), VITE_TURN_USERNAME and VITE_TURN_CREDENTIAL.
	 */
	static getRelayServer = (env: Record<string, string | undefined> = import.meta.env): RelayServer | null => {
		// In the live site, a setting the container doesn't provide is left as its placeholder (see .env.production)
		const read = (value: string | undefined) => (value && !value.startsWith('FORGESTEEL_')) ? value.trim() : '';
		const urls = read(env.VITE_TURN_URLS).split(',').map(u => u.trim()).filter(u => u.length > 0);
		const username = read(env.VITE_TURN_USERNAME);
		const credential = read(env.VITE_TURN_CREDENTIAL);
		if ((urls.length === 0) || !username || !credential) {
			return null;
		}
		return { urls: urls, username: username, credential: credential };
	};
};
