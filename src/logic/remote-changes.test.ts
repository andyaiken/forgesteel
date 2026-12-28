import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Change } from '@/logic/change-logic';
import { RemoteChanges } from '@/logic/remote-changes';

describe('RemoteChanges', () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: [ 'performance' ] });
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	const stamina = (id: string, amount: number): Change => ({ id: id, type: 'count', counter: 'stamina', amount: amount });
	const getMark = (id: string) => (JSON.parse(RemoteChanges.getKey()) as Record<string, { count: number, cause: string, color: string | null }>)[id];

	test('everyone who was changed is marked once each time, however much happened to them', () => {
		const listener = vi.fn();
		const unsubscribe = RemoteChanges.subscribe(listener);
		RemoteChanges.mark([], 'undo');
		expect(listener).not.toHaveBeenCalled();

		RemoteChanges.mark([ stamina('keth', -3), { id: 'keth', type: 'other' }, stamina('bob', -1) ], 'player', 'red');
		unsubscribe();
		expect(listener).toHaveBeenCalledTimes(1);
		expect(getMark('keth')).toEqual({ count: 1, cause: 'player', color: 'red' });
		expect(getMark('bob')).toEqual({ count: 1, cause: 'player', color: 'red' });
		expect(RemoteChanges.getChanges('bob', 0, 1)).toEqual([ stamina('bob', -1) ]);
	});

	test('changes one after another are shown together, and later ones are not', () => {
		RemoteChanges.mark([ stamina('ana', -1) ], 'undo');
		vi.advanceTimersByTime(500);
		RemoteChanges.mark([ stamina('ana', -1) ], 'undo');
		expect(RemoteChanges.getShowing('ana')).toEqual({ time: 0, from: 0 });
		expect(RemoteChanges.getChanges('ana', 0, 2)).toEqual([ stamina('ana', -2) ]);

		vi.advanceTimersByTime(10000);
		expect(RemoteChanges.getShowing('ana')).toBeNull();
		RemoteChanges.mark([ stamina('ana', 4) ], 'undo');
		expect(RemoteChanges.getShowing('ana')).toEqual({ time: 0, from: 2 });
		expect(RemoteChanges.getChanges('ana', 2, 3)).toEqual([ stamina('ana', 4) ]);
	});
});
