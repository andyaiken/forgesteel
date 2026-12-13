import { describe, expect, test } from 'vitest';
import { Config } from '@/utils/config';

describe('Config', () => {
	test('reads the relay server, with several addresses', () => {
		expect(Config.getRelayServer({
			VITE_TURN_URLS: 'turn:relay.example.com:3478, turn:relay.example.com:3478?transport=tcp',
			VITE_TURN_USERNAME: 'user',
			VITE_TURN_CREDENTIAL: 'secret='
		})).toEqual({
			urls: [ 'turn:relay.example.com:3478', 'turn:relay.example.com:3478?transport=tcp' ],
			username: 'user',
			credential: 'secret='
		});
	});

	test('has no relay server unless all of it is set', () => {
		expect(Config.getRelayServer({})).toBeNull();
		expect(Config.getRelayServer({ VITE_TURN_URLS: 'turn:relay.example.com:3478', VITE_TURN_USERNAME: 'user' })).toBeNull();
		expect(Config.getRelayServer({ VITE_TURN_URLS: ' , ', VITE_TURN_USERNAME: 'user', VITE_TURN_CREDENTIAL: 'secret' })).toBeNull();
	});

	test('treats a setting the live site\'s container didn\'t provide (still its placeholder) as not set', () => {
		expect(Config.getRelayServer({
			VITE_TURN_URLS: 'FORGESTEEL_TURN_URLS',
			VITE_TURN_USERNAME: 'FORGESTEEL_TURN_USERNAME',
			VITE_TURN_CREDENTIAL: 'FORGESTEEL_TURN_CREDENTIAL'
		})).toBeNull();
	});
});
