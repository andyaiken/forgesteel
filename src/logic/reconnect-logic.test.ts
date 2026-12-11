import { describe, expect, test } from 'vitest';
import { ReconnectLogic } from '@/logic/reconnect-logic';

describe('ReconnectLogic', () => {
	test('getDelay doubles with each failure', () => {
		expect(ReconnectLogic.getDelay(0, 1000, 60000, 0.5)).toBe(1000);
		expect(ReconnectLogic.getDelay(1, 1000, 60000, 0.5)).toBe(2000);
		expect(ReconnectLogic.getDelay(3, 1000, 60000, 0.5)).toBe(8000);
	});

	test('getDelay stops at the maximum', () => {
		expect(ReconnectLogic.getDelay(20, 1000, 60000, 0.5)).toBe(60000);
	});

	test('getDelay spreads the delay by up to a fifth either way', () => {
		expect(ReconnectLogic.getDelay(0, 1000, 60000, 0)).toBe(800);
		expect(ReconnectLogic.getDelay(0, 1000, 60000, 1)).toBe(1200);
	});

	test('getDelay treats negative failures as none', () => {
		expect(ReconnectLogic.getDelay(-1, 1000, 60000, 0.5)).toBe(1000);
	});
});
