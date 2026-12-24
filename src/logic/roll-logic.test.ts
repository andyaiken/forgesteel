import { describe, expect, test } from 'vitest';
import { RollLogic } from '@/logic/roll-logic';
import { RollModifierType } from '@/enums/roll-modifier-type';
import { RollState } from '@/enums/roll-state';

const { Edge, DoubleEdge, Bane, DoubleBane } = RollModifierType;

describe('RollLogic.combineModifiers', () => {
	test.each<[ string, RollModifierType[], RollModifierType | null ]>([
		[ 'nothing', [], null ],
		[ 'an edge', [ Edge ], Edge ],
		[ 'a bane', [ Bane ], Bane ],
		[ 'a double edge', [ DoubleEdge ], DoubleEdge ],
		[ 'a double bane', [ DoubleBane ], DoubleBane ],
		[ 'two edges', [ Edge, Edge ], DoubleEdge ],
		[ 'two banes', [ Bane, Bane ], DoubleBane ],
		[ 'three edges', [ Edge, Edge, Edge ], DoubleEdge ],
		[ 'a double edge and an edge', [ DoubleEdge, Edge ], DoubleEdge ],
		[ 'three banes', [ Bane, Bane, Bane ], DoubleBane ],
		[ 'an edge and a bane', [ Edge, Bane ], null ],
		[ 'a double edge and a double bane', [ DoubleEdge, DoubleBane ], null ],
		[ 'a double edge and a bane', [ DoubleEdge, Bane ], Edge ],
		[ 'a bane and a double edge', [ Bane, DoubleEdge ], Edge ],
		[ 'a double bane and an edge', [ DoubleBane, Edge ], Bane ],
		[ 'three edges and a bane', [ Edge, Edge, Edge, Bane ], Edge ],
		[ 'three edges and three banes', [ Edge, Edge, Edge, Bane, Bane, Bane ], null ],
		[ 'two edges and two banes', [ Edge, Bane, Edge, Bane ], null ]
	])('%s', (_name, modifiers, expected) => {
		expect(RollLogic.combineModifiers(modifiers)).toBe(expected);
	});
});

describe('RollLogic.getOdds', () => {
	test('a critical is always tier 3, even with a double bane', () => {
		const odds = RollLogic.getOdds([ 0 ], RollState.DoubleBane);
		// 19 on the dice two ways and 20 one way, of 100
		expect(odds.filter(tier => tier === 3).length).toBe(3);
	});

	test('a critical is tier 3 however much is taken off the roll', () => {
		const odds = RollLogic.getOdds([ -10 ], RollState.Standard);
		expect(odds.filter(tier => tier === 3).length).toBe(3);
	});
});
