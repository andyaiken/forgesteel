import { describe, expect, test } from 'vitest';
import { PlayerProtocolLogic } from '@/logic/player-protocol-logic';

describe('PlayerProtocolLogic', () => {
	test('the same version matches', () => {
		expect(PlayerProtocolLogic.compare(PlayerProtocolLogic.VERSION)).toBe('same');
	});

	test('a lower version is older, a higher one newer', () => {
		expect(PlayerProtocolLogic.compare(PlayerProtocolLogic.VERSION - 1)).toBe('older');
		expect(PlayerProtocolLogic.compare(PlayerProtocolLogic.VERSION + 1)).toBe('newer');
	});

	test('an app that sends no version is older', () => {
		expect(PlayerProtocolLogic.compare(undefined)).toBe('older');
	});
});
