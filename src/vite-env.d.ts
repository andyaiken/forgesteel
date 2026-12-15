/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
	// API Configuration
	readonly VITE_PATREON_TOKEN_HANDLER_HOST: string;
	// Connected players: the relay (TURN) server devices fall back on when they can't connect directly; addresses separated by commas
	readonly VITE_TURN_URLS?: string;
	readonly VITE_TURN_USERNAME?: string;
	readonly VITE_TURN_CREDENTIAL?: string;
	// The app key of the Dropbox app used to store data in users' Dropboxes, if any
	readonly VITE_DROPBOX_CLIENT_ID?: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
