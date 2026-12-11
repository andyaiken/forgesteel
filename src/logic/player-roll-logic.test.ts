import { describe, expect, test } from 'vitest';
import { Characteristic } from '@/enums/characteristic';
import { ChatParticipant } from '@/models/player-chat';
import { FactoryLogic } from '@/logic/factory-logic';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { RollState } from '@/enums/roll-state';

// Dice that come up with these values, in turn (for ten-sided dice)
const fixed = (...values: number[]) => {
	let n = 0;
	return () => (values[n++ % values.length] - 1) / 10;
};

const director: ChatParticipant = { id: 'director', name: 'Director' };
const ann: ChatParticipant = { id: 'ann', name: 'Ann', heroName: 'Keth' };
const bob: ChatParticipant = { id: 'bob', name: 'Bob' };

describe('PlayerRollLogic', () => {
	test('describe names the roll', () => {
		expect(PlayerRollLogic.describe({ kind: 'power', characteristic: Characteristic.Might, count: 2, sides: 10 })).toBe('Power roll + Might');
		expect(PlayerRollLogic.describe({ kind: 'power', characteristic: null, count: 2, sides: 10 })).toBe('Power roll');
		expect(PlayerRollLogic.describe({ kind: 'save', characteristic: null, count: 1, sides: 10 })).toBe('Saving throw');
		expect(PlayerRollLogic.describe({ kind: 'dice', characteristic: null, count: 2, sides: 6 })).toBe('2d6');
	});

	test('sanitize accepts rolls that can be made, and tidies them', () => {
		expect(PlayerRollLogic.sanitize({ kind: 'power', characteristic: 'Might', count: 9, sides: 4 })).toEqual({ kind: 'power', characteristic: Characteristic.Might, count: 2, sides: 10 });
		expect(PlayerRollLogic.sanitize({ kind: 'power', characteristic: 'Luck' })?.characteristic).toBeNull();
		expect(PlayerRollLogic.sanitize({ kind: 'dice', count: 3, sides: 6 })).toEqual({ kind: 'dice', characteristic: null, count: 3, sides: 6 });
		expect(PlayerRollLogic.sanitize({ kind: 'dice', count: 0, sides: 6 })).toBeNull();
		expect(PlayerRollLogic.sanitize({ kind: 'dice', count: 50, sides: 6 })).toBeNull();
		expect(PlayerRollLogic.sanitize({ kind: 'dice', count: 1, sides: 7 })).toBeNull();
		expect(PlayerRollLogic.sanitize({ kind: 'cheat' })).toBeNull();
		expect(PlayerRollLogic.sanitize(null)).toBeNull();
	});

	test('sanitizeModifier and sanitizeRollState keep within limits', () => {
		expect(PlayerRollLogic.sanitizeModifier(3)).toBe(3);
		expect(PlayerRollLogic.sanitizeModifier(500)).toBe(PlayerRollLogic.MAX_MODIFIER);
		expect(PlayerRollLogic.sanitizeModifier('x')).toBe(0);
		expect(PlayerRollLogic.sanitizeRollState(RollState.Edge)).toBe(RollState.Edge);
		expect(PlayerRollLogic.sanitizeRollState('Super Edge')).toBe(RollState.Standard);
	});

	test('getTier goes by the total, moved by a double edge or bane', () => {
		expect(PlayerRollLogic.getTier(11, RollState.Standard)).toBe(1);
		expect(PlayerRollLogic.getTier(12, RollState.Standard)).toBe(2);
		expect(PlayerRollLogic.getTier(17, RollState.Standard)).toBe(3);
		expect(PlayerRollLogic.getTier(11, RollState.DoubleEdge)).toBe(2);
		expect(PlayerRollLogic.getTier(17, RollState.DoubleBane)).toBe(2);
		expect(PlayerRollLogic.getTier(5, RollState.DoubleBane)).toBe(1);
	});

	test('a power roll adds edges and modifiers, and finds the tier', () => {
		const roll = PlayerRollLogic.roll({ kind: 'power', characteristic: null, count: 2, sides: 10 }, RollState.Edge, 1, null, 'req', fixed(4, 5));
		expect(roll.dice).toEqual([ 4, 5 ]);
		expect(roll.bonuses).toEqual([ { label: 'Edge', value: 2 }, { label: 'Modifier', value: 1 } ]);
		expect(roll.total).toBe(12);
		expect(roll.tier).toBe(2);
		expect(roll.critical).toBe(false);
		expect(roll.requestID).toBe('req');
	});

	test('a power roll of 19 or 20 on the dice is a critical', () => {
		const roll = PlayerRollLogic.roll({ kind: 'power', characteristic: null, count: 2, sides: 10 }, RollState.Bane, 0, null, null, fixed(9, 10));
		expect(roll.critical).toBe(true);
		expect(roll.tier).toBe(3);
	});

	test('a power roll with no hero adds no characteristic', () => {
		const roll = PlayerRollLogic.roll({ kind: 'power', characteristic: Characteristic.Might, count: 2, sides: 10 }, RollState.Standard, 0, null, null, fixed(3, 3));
		expect(roll.bonuses).toEqual([]);
		expect(roll.total).toBe(6);
	});

	test('a saving throw succeeds on 6 or more, and ignores edges', () => {
		const pass = PlayerRollLogic.roll({ kind: 'save', characteristic: null, count: 1, sides: 10 }, RollState.DoubleEdge, 0, null, null, fixed(6));
		expect(pass.success).toBe(true);
		expect(pass.rollState).toBe(RollState.Standard);
		expect(pass.tier).toBeNull();
		const fail = PlayerRollLogic.roll({ kind: 'save', characteristic: null, count: 1, sides: 10 }, RollState.Standard, 0, FactoryLogic.createHero(), null, fixed(5));
		expect(fail.success).toBe(false);
	});

	test('plain dice are added up', () => {
		const roll = PlayerRollLogic.roll({ kind: 'dice', characteristic: null, count: 3, sides: 6 }, RollState.Edge, -1, null, null, () => 0.99);
		expect(roll.dice).toEqual([ 6, 6, 6 ]);
		expect(roll.total).toBe(17);
		expect(roll.tier).toBeNull();
	});

	test('a request only asks players who are connected, and not the asker', () => {
		const spec = { kind: 'save' as const, characteristic: null, count: 1, sides: 10 };
		const entry = PlayerRollLogic.createRequestEntry(director, spec, [ 'ann', 'carl', 'director' ], [ director, ann, bob ]);
		expect(entry?.request?.players.map(p => p.id)).toEqual([ 'ann' ]);
		expect(entry?.to).toBeNull();
		expect(PlayerRollLogic.createRequestEntry(director, spec, [ 'carl' ], [ director, ann, bob ])).toBeNull();
	});

	test('a request is pending for each player asked until they answer it', () => {
		const spec = { kind: 'save' as const, characteristic: null, count: 1, sides: 10 };
		const request = PlayerRollLogic.createRequestEntry(director, spec, [ 'ann', 'bob' ], [ director, ann, bob ])!;
		const requestID = request.request!.id;
		const answer = PlayerRollLogic.createRollEntry(ann, PlayerRollLogic.roll(spec, RollState.Standard, 0, null, requestID), 'Keth');
		const entries = [ request, answer ];

		expect(PlayerRollLogic.getPending(entries, 'ann')).toEqual([]);
		expect(PlayerRollLogic.getPending(entries, 'bob').map(r => r.id)).toEqual([ requestID ]);
		expect(PlayerRollLogic.getPending(entries, 'carl')).toEqual([]);
		expect(PlayerRollLogic.findPending(entries, requestID, 'bob')?.spec).toEqual(spec);
		expect(PlayerRollLogic.findPending(entries, requestID, 'ann')).toBeNull();
		expect(PlayerRollLogic.hasAnswered(entries, requestID, 'ann')).toBe(true);
	});
});
