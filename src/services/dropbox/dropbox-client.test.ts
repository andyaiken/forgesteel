import { afterEach, describe, expect, test, vi } from 'vitest';
import { DropboxAuth } from '@/services/dropbox/dropbox-auth';
import { DropboxClient } from '@/services/dropbox/dropbox-client';
import { DropboxNetworkError } from '@/services/dropbox/dropbox-fetch';

vi.mock('@/services/dropbox/dropbox-auth', () => ({
	DropboxAuth: {
		getAccessToken: vi.fn(async () => 'token')
	}
}));

const respond = (status: number, body: object = {}, headers: Record<string, string> = {}) => {
	return new Response(JSON.stringify(body), { status: status, headers: headers });
};

afterEach(() => {
	vi.unstubAllGlobals();
	vi.mocked(DropboxAuth.getAccessToken).mockClear();
});

describe('DropboxClient', () => {
	test('after an expired token, refreshes it once, not on every later retry', async () => {
		const responses = [
			respond(401),
			respond(429, {}, { 'Retry-After': '0.001' }),
			respond(429, {}, { 'Retry-After': '0.001' }),
			respond(200, { entries: [], cursor: '', has_more: false })
		];
		vi.stubGlobal('fetch', vi.fn(async () => responses.shift()!));

		await new DropboxClient().listFiles('/heroes');

		expect(vi.mocked(DropboxAuth.getAccessToken).mock.calls.map(call => call[0])).toEqual([ false, true, false, false ]);
	});

	test('a request that cannot be made throws a network error', async () => {
		vi.stubGlobal('fetch', vi.fn(async () => {
			throw new TypeError('Failed to fetch');
		}));

		await expect(new DropboxClient().listFiles('/heroes')).rejects.toBeInstanceOf(DropboxNetworkError);
	});
});
