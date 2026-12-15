import { Config } from '@/utils/config';
import { DropboxCache } from '@/services/dropbox/dropbox-cache';
import { dropboxFetch } from '@/services/dropbox/dropbox-fetch';
import localforage from 'localforage';

// Signing in to Dropbox uses the authorization code flow with PKCE, which needs no client secret, so it can run entirely
// in the browser. Asking for 'offline' access gets a refresh token, which keeps the user signed in until they disconnect
// (or revoke access in their Dropbox account settings), so they only have to sign in once.

const TOKENS_KEY = 'forgesteel-dropbox-tokens';
// The sign-in leaves the app and comes back, so what's needed to finish it is kept in session storage, which survives that
const PENDING_KEY = 'forgesteel-dropbox-pending-sign-in';

const AUTHORIZE_URL = 'https://www.dropbox.com/oauth2/authorize';
const TOKEN_URL = 'https://api.dropboxapi.com/oauth2/token';
const REVOKE_URL = 'https://api.dropboxapi.com/2/auth/token/revoke';

// Refresh a little before the access token actually expires, so a request doesn't go out with one that's about to
const EXPIRY_MARGIN_MS = 60 * 1000;

export interface DropboxTokens {
	accessToken: string;
	refreshToken: string;
	expiresAt: number;
	accountID: string;
}

interface PendingSignIn {
	verifier: string;
	state: string;
	redirectUri: string;
}

interface TokenResponse {
	access_token: string;
	expires_in: number;
	refresh_token?: string;
	account_id?: string;
}

export type DropboxSignInResult = 'none' | 'success' | 'cancelled';

const base64Url = (bytes: Uint8Array) => {
	let binary = '';
	bytes.forEach(b => binary += String.fromCharCode(b));
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const randomString = (byteCount: number) => {
	const bytes = new Uint8Array(byteCount);
	crypto.getRandomValues(bytes);
	return base64Url(bytes);
};

export class DropboxAuth {
	static isAvailable = () => {
		return !!Config.getDropboxClientID();
	};

	/**
	 * Where Dropbox sends the user back to after they sign in; this has to be registered, exactly, in the Dropbox app's settings.
	 * The app uses hash routing, so the page itself is always the root, wherever the user started from.
	 */
	static getRedirectUri = () => {
		return `${window.location.origin}${window.location.pathname}`;
	};

	static createChallenge = async (verifier: string) => {
		const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
		return base64Url(new Uint8Array(digest));
	};

	/**
	 * Sends the user to Dropbox to sign in. When they're done, Dropbox sends them back to the app, which then calls completeSignIn.
	 */
	static startSignIn = async () => {
		const pending: PendingSignIn = {
			verifier: randomString(48),
			state: randomString(16),
			redirectUri: DropboxAuth.getRedirectUri()
		};
		sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));

		const params = new URLSearchParams({
			client_id: Config.getDropboxClientID(),
			response_type: 'code',
			redirect_uri: pending.redirectUri,
			code_challenge: await DropboxAuth.createChallenge(pending.verifier),
			code_challenge_method: 'S256',
			token_access_type: 'offline',
			state: pending.state
		});
		window.location.assign(`${AUTHORIZE_URL}?${params.toString()}`);
	};

	/**
	 * If the app has just been loaded by Dropbox sending the user back after signing in, this finishes the sign-in and stores
	 * the tokens. It removes Dropbox's parameters from the address either way, so a reload doesn't try again.
	 *
	 * @returns 'none' if this isn't a return from signing in, 'success' if the user is now signed in, or 'cancelled' if they
	 * didn't allow access; it throws if the sign-in couldn't be finished.
	 */
	static completeSignIn = (): Promise<DropboxSignInResult> => {
		// The app can start loading more than once at the same time (React runs effects twice in development); every load
		// has to wait for the same sign-in, or one carries on as if the user hadn't signed in. The first one has already
		// tidied the address by the time the others look, so they're given the sign-in that's under way.
		if (DropboxAuth.completing) {
			return DropboxAuth.completing;
		}

		const params = new URLSearchParams(window.location.search);
		const state = params.get('state');

		const json = sessionStorage.getItem(PENDING_KEY);
		if (!state || !json) {
			return Promise.resolve('none');
		}

		const pending = JSON.parse(json) as PendingSignIn;
		if (pending.state !== state) {
			// Not ours - another sign-in that uses the address, or a stale or forged one
			return Promise.resolve('none');
		}

		sessionStorage.removeItem(PENDING_KEY);
		window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);

		const result = DropboxAuth.exchangeCode(params.get('code'), pending)
			.finally(() => DropboxAuth.completing = null);
		DropboxAuth.completing = result;
		return result;
	};

	private static completing: Promise<DropboxSignInResult> | null = null;

	private static exchangeCode = async (code: string | null, pending: PendingSignIn): Promise<DropboxSignInResult> => {
		if (!code) {
			return 'cancelled';
		}

		const response = await DropboxAuth.requestTokens({
			grant_type: 'authorization_code',
			code: code,
			code_verifier: pending.verifier,
			client_id: Config.getDropboxClientID(),
			redirect_uri: pending.redirectUri
		});
		if (!response.refresh_token) {
			throw new Error('Dropbox did not provide a refresh token');
		}

		// Anything cached is from before - maybe from another Dropbox account
		await new DropboxCache().clear();
		await DropboxAuth.saveTokens({
			accessToken: response.access_token,
			refreshToken: response.refresh_token,
			expiresAt: Date.now() + (response.expires_in * 1000),
			accountID: response.account_id ?? ''
		});
		return 'success';
	};

	static getTokens = () => {
		return localforage.getItem<DropboxTokens>(TOKENS_KEY);
	};

	static saveTokens = (tokens: DropboxTokens) => {
		return localforage.setItem<DropboxTokens>(TOKENS_KEY, tokens);
	};

	static isSignedIn = async () => {
		return !!(await DropboxAuth.getTokens());
	};

	/**
	 * Gets an access token to call Dropbox with, refreshing it first if it has expired (or is about to).
	 * Throws if the user isn't signed in, or if Dropbox won't refresh the token (if they've revoked access, say).
	 */
	static getAccessToken = async (forceRefresh = false) => {
		const tokens = await DropboxAuth.getTokens();
		if (!tokens) {
			throw new Error('Not signed in to Dropbox');
		}

		if (!forceRefresh && (tokens.expiresAt - EXPIRY_MARGIN_MS > Date.now())) {
			return tokens.accessToken;
		}

		// Several requests can find the token has expired at once; they share one refresh
		if (!DropboxAuth.refreshing) {
			DropboxAuth.refreshing = DropboxAuth.requestTokens({
				grant_type: 'refresh_token',
				refresh_token: tokens.refreshToken,
				client_id: Config.getDropboxClientID()
			})
				.then(async response => {
					const updated: DropboxTokens = {
						...tokens,
						accessToken: response.access_token,
						expiresAt: Date.now() + (response.expires_in * 1000)
					};
					await DropboxAuth.saveTokens(updated);
					return updated.accessToken;
				})
				.finally(() => DropboxAuth.refreshing = null);
		}
		return DropboxAuth.refreshing;
	};

	/**
	 * Signs out: tells Dropbox to revoke the tokens (if it can be reached), and forgets them.
	 */
	static signOut = async () => {
		try {
			const token = await DropboxAuth.getAccessToken();
			await dropboxFetch(REVOKE_URL, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
		} catch (error) {
			// The tokens are forgotten anyway; at worst, the app stays listed in the user's Dropbox account settings
			console.error('Error revoking Dropbox access', error);
		}
		await localforage.removeItem(TOKENS_KEY);
		await new DropboxCache().clear();
	};

	private static refreshing: Promise<string> | null = null;

	private static requestTokens = async (body: Record<string, string>): Promise<TokenResponse> => {
		const response = await dropboxFetch(TOKEN_URL, {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams(body)
		});
		if (!response.ok) {
			const text = await response.text();
			throw new Error(`Dropbox sign-in failed (${response.status}): ${text}`);
		}
		return response.json();
	};
};
