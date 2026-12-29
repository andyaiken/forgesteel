import { describe, expect, test } from 'vitest';
import { AttitudeType } from '@/enums/attitude-type';
import { FactoryLogic } from '@/logic/factory-logic';
import { NegotiationLogic } from '@/logic/negotiation-logic';

const make = (interest: number, patience: number) => ({
	...FactoryLogic.createNegotiation(),
	attitude: AttitudeType.Neutral,
	interest,
	patience
});

describe('getResult', () => {
	test('says where an action would leave things, without going past either end', () => {
		expect(NegotiationLogic.getResult(make(2, 3), NegotiationLogic.motivationActions[1])).toEqual({ interest: 3, patience: 2 });
		expect(NegotiationLogic.getResult(make(5, 3), NegotiationLogic.motivationActions[2])).toEqual({ interest: 5, patience: 3 });
		expect(NegotiationLogic.getResult(make(0, 0), NegotiationLogic.noMotivationActions[0])).toEqual({ interest: 0, patience: 0 });
	});
});

describe('applyAction', () => {
	test('applies the rule table result and logs it', () => {
		const result = NegotiationLogic.applyAction(make(2, 3), NegotiationLogic.motivationActions[1]);
		expect(result.interest).toBe(3);
		expect(result.patience).toBe(2);
		expect(result.argumentLog).toHaveLength(1);
		expect(result.initialInterest).toBe(2);
		expect(result.initialPatience).toBe(3);
	});

	test('clamps to 0-5 and logs the change actually made', () => {
		const pitfall = NegotiationLogic.otherActions.find(a => a.id === 'pitfall')!;
		const result = NegotiationLogic.applyAction(make(0, 3), pitfall);
		expect(result.interest).toBe(0);
		expect(result.argumentLog![0].interest).toBe(0);
		expect(result.argumentLog![0].patience).toBe(-1);

		const nat = NegotiationLogic.noMotivationActions[3];
		expect(NegotiationLogic.applyAction(make(5, 3), nat).interest).toBe(5);
	});
});

describe('isOver', () => {
	test('is over when patience is 0 or manually ended', () => {
		expect(NegotiationLogic.isOver(make(3, 0))).toBe(true);
		expect(NegotiationLogic.isOver(make(3, 1))).toBe(false);
		expect(NegotiationLogic.isOver({ ...make(3, 1), ended: true })).toBe(true);
	});
});
