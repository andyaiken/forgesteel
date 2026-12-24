import { Collections } from '@/utils/collections';
import { DieType } from '@/enums/die-type';
import { RollModifierType } from '@/enums/roll-modifier-type';
import { RollState } from '@/enums/roll-state';

export class RollLogic {
	// What a roll is made with when several edges and banes apply to it at once.
	// More than two edges are a double edge, and more than two banes a double bane; then each bane cancels an edge.
	// So an edge and a bane leave nothing, as do a double edge and a double bane, and a double edge and a bane leave an edge.
	static combineModifiers = (modifiers: RollModifierType[]): RollModifierType | null => {
		const count = (single: RollModifierType, double: RollModifierType) => {
			const total = modifiers.filter(m => m === single).length + (2 * modifiers.filter(m => m === double).length);
			return Math.min(total, 2);
		};

		const net = count(RollModifierType.Edge, RollModifierType.DoubleEdge) - count(RollModifierType.Bane, RollModifierType.DoubleBane);
		switch (net) {
			case 2:
				return RollModifierType.DoubleEdge;
			case 1:
				return RollModifierType.Edge;
			case -1:
				return RollModifierType.Bane;
			case -2:
				return RollModifierType.DoubleBane;
		}

		return null;
	};

	static getOdds = (modifiers: number[], rollState: RollState, rollType: string = 'Power Roll') => {
		const results = [];

		for (let a = 1; a <= 10; ++a) {
			for (let b = 1; b <= 10; ++b) {
				const total = Collections.sum([ a, b, ...modifiers, RollLogic.getBonus(rollState, rollType) ], r => r);
				if ((rollType === 'Power Roll') && (a + b >= 19)) {
					// A critical is always tier 3, whatever is taken off the roll and even with a double bane
					results.push(3);
				} else if (total >= 17) {
					// Tier 3
					switch (rollState) {
						case RollState.DoubleBane:
							results.push(2);
							break;
						default:
							results.push(3);
							break;
					}
				} else if (total >= 12) {
					// Tier 2
					switch (rollState) {
						case RollState.DoubleBane:
							results.push(1);
							break;
						case RollState.DoubleEdge:
							results.push(3);
							break;
						default:
							results.push(2);
							break;
					}
				} else {
					// Tier 1
					switch (rollState) {
						case RollState.DoubleEdge:
							results.push(2);
							break;
						default:
							results.push(1);
							break;
					}
				}
			}
		}

		return results;
	};

	// The 3D dice tray can show these; anything else is rolled without dice
	static getDieType = (sides: number) => {
		switch (sides) {
			case 3:
				return DieType.D3;
			case 6:
				return DieType.D6;
			case 10:
				return DieType.D10;
		}

		return null;
	};

	static getBonus = (rollState: RollState, type: string = 'Power Roll') => {
		if (type == 'Saving Throw') {
			return 0;
		}

		switch (rollState) {
			case RollState.Edge:
				return 2;
			case RollState.Bane:
				return -2;
		}

		return 0;
	};
}
