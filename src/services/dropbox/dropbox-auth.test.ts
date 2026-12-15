import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DropboxAuth } from '@/services/dropbox/dropbox-auth';
import localforage from 'localforage';

vi.mock('@/utils/config', () => ({
	Config: { getDropboxClientID: () => 'test-app-key' }
}));

vi.mock('localforage', () => {
	const store = new Map<string, unknown>();
	return {
		default: {
			getItem: vi.fn(async (key: string) => store.get(key) ?? null),
			setItem: vi.fn(async (key: string, value: unknown) => {
				store.set(key, value);
				return value;
			}),
			removeItem: vi.fn(async (key: string) => {
				store.delete(key);
			}),
			// The Dropbox cache, which signing in clears
			createInstance: vi.fn(() => ({ clear: vi.fn(async () => undefined) }))
		}
	};
});

const PENDING_KEY = 'forgesteel-dropbox-pending-sign-in';

// The tests run without a browser, so the address bar and session storage are stood in for
const location = new URL('http://localhost/');
const fakeWindow = {
	location: location,
	history: {
		replaceState: (_data: unknown, _unused: string, url: string) => {
			const next = new URL(url, location.href);
			location.search = next.search;
			location.hash = next.hash;
		}
	}
};
const session = new Map<string, string>();
const fakeSessionStorage = {
	getItem: (key: string) => session.get(key) ?? null,
	setItem: (key: string, value: string) => session.set(key, value),
	removeItem: (key: string) => session.delete(key),
	clear: () => session.clear()
};

const setAddress = (search: string) => {
	fakeWindow.history.replaceState(null, '', `/${search}#/heroes`);
};

const tokenResponse = (body: object) => new Response(JSON.stringify(body), { status: 200 });

describe('DropboxAuth', () => {
	beforeEach(async () => {
		vi.stubGlobal('window', fakeWindow);
		vi.stubGlobal('sessionStorage', fakeSessionStorage);
		sessionStorage.clear();
		await localforage.removeItem('forgesteel-dropbox-tokens');
	});

	afterEach(() => {
		setAddress('');
		vi.unstubAllGlobals();
	});

	test('creates the PKCE challenge from the RFC 7636 example', async () => {
		const challenge = await DropboxAuth.createChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk');
		expect(challenge).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
	});

	test('does nothing when the app was not opened by a sign-in', async () => {
		setAddress('?code=abc&state=xyz');
		expect(await DropboxAuth.completeSignIn()).toBe('none');
	});

	test('ignores a sign-in whose state does not match', async () => {
		sessionStorage.setItem(PENDING_KEY, JSON.stringify({ verifier: 'v', state: 'expected', redirectUri: 'http://localhost/' }));
		setAddress('?code=abc&state=other');

		expect(await DropboxAuth.completeSignIn()).toBe('none');
		expect(sessionStorage.getItem(PENDING_KEY)).not.toBeNull();
	});

	test('reports a sign-in the user cancelled, and tidies the address', async () => {
		sessionStorage.setItem(PENDING_KEY, JSON.stringify({ verifier: 'v', state: 's', redirectUri: 'http://localhost/' }));
		setAddress('?error=access_denied&state=s');

		expect(await DropboxAuth.completeSignIn()).toBe('cancelled');
		expect(location.search).toBe('');
		expect(location.hash).toBe('#/heroes');
		expect(await DropboxAuth.isSignedIn()).toBe(false);
	});

	test('exchanges the code for tokens and stores them', async () => {
		sessionStorage.setItem(PENDING_KEY, JSON.stringify({ verifier: 'the-verifier', state: 's', redirectUri: 'http://localhost/' }));
		setAddress('?code=the-code&state=s');
		const fetchMock = vi.fn(async () => tokenResponse({ access_token: 'access', expires_in: 14400, refresh_token: 'refresh', account_id: 'acc' }));
		vi.stubGlobal('fetch', fetchMock);

		expect(await DropboxAuth.completeSignIn()).toBe('success');

		const body = (fetchMock.mock.calls[0] as unknown as [ string, RequestInit ])[1].body as URLSearchParams;
		expect(body.get('code')).toBe('the-code');
		expect(body.get('code_verifier')).toBe('the-verifier');
		expect(body.get('client_id')).toBe('test-app-key');
		expect(location.search).toBe('');
		expect(await DropboxAuth.getAccessToken()).toBe('access');
	});

	test('gives a second load that starts during the sign-in the same result', async () => {
		sessionStorage.setItem(PENDING_KEY, JSON.stringify({ verifier: 'v', state: 'twice', redirectUri: 'http://localhost/' }));
		setAddress('?code=c&state=twice');
		const fetchMock = vi.fn(async () => tokenResponse({ access_token: 'access', expires_in: 14400, refresh_token: 'refresh' }));
		vi.stubGlobal('fetch', fetchMock);

		const first = DropboxAuth.completeSignIn();
		// By now the first has tidied the address, so the second has nothing to go on but the sign-in under way
		const second = DropboxAuth.completeSignIn();

		expect(await Promise.all([ first, second ])).toEqual([ 'success', 'success' ]);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		// Once it's done, a later load isn't treated as a sign-in
		expect(await DropboxAuth.completeSignIn()).toBe('none');
	});

	test('refreshes an expired access token, once for several callers', async () => {
		await DropboxAuth.saveTokens({ accessToken: 'old', refreshToken: 'refresh', expiresAt: Date.now() - 1000, accountID: 'acc' });
		const fetchMock = vi.fn(async () => tokenResponse({ access_token: 'new', expires_in: 14400 }));
		vi.stubGlobal('fetch', fetchMock);

		const tokens = await Promise.all([ DropboxAuth.getAccessToken(), DropboxAuth.getAccessToken() ]);

		expect(tokens).toEqual([ 'new', 'new' ]);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect((await DropboxAuth.getTokens())?.refreshToken).toBe('refresh');
	});

	test('fails to get a token when not signed in', async () => {
		await expect(DropboxAuth.getAccessToken()).rejects.toThrow('Not signed in to Dropbox');
	});
});
