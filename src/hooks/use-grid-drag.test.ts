import { GridOffset, extendGridPath } from '@/hooks/use-grid-drag';
import { describe, expect, test } from 'vitest';

const drag = (...squares: [ number, number ][]) => squares.reduce<GridOffset[]>((path, [ x, y ]) => extendGridPath(path, { x: x, y: y }), [ { x: 0, y: 0 } ]);

describe('extendGridPath', () => {
	test('each square dragged over is added, diagonals included', () => {
		expect(drag([ 1, 0 ], [ 2, 1 ], [ 2, 2 ])).toEqual([ { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 1 }, { x: 2, y: 2 } ]);
	});

	test('staying on a square adds nothing', () => {
		expect(drag([ 1, 0 ], [ 1, 0 ], [ 1, 0 ])).toHaveLength(2);
	});

	test('squares skipped by a quick drag are filled in, going diagonally first', () => {
		expect(drag([ 3, 1 ])).toEqual([ { x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 } ]);
	});

	test('going back to the square just left undoes the step', () => {
		expect(drag([ 1, 0 ], [ 2, 0 ], [ 1, 0 ])).toEqual([ { x: 0, y: 0 }, { x: 1, y: 0 } ]);
	});

	test('coming back to any earlier square cuts the loop out', () => {
		expect(drag([ 1, 0 ], [ 2, 0 ], [ 2, 1 ], [ 1, 1 ], [ 1, 0 ])).toEqual([ { x: 0, y: 0 }, { x: 1, y: 0 } ]);
		// All the way back to the start is no move at all
		expect(drag([ 1, 0 ], [ 2, 0 ], [ 0, 0 ])).toEqual([ { x: 0, y: 0 } ]);
	});
});
