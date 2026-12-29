import { describe, expect, test } from 'vitest';
import { StandeeLogic } from '@/logic/standee-logic';

const SIZE = 100;
const settings = { border: 5, tabWidth: 30, tabDepth: 10 };

const draw = (isSolid: (x: number, y: number) => boolean) => {
	return Array.from({ length: SIZE * SIZE }, (_, n) => (isSolid(n % SIZE, Math.floor(n / SIZE)) ? 255 : 0));
};

const inRect = (x: number, y: number, left: number, top: number, right: number, bottom: number) => (x >= left) && (x < right) && (y >= top) && (y < bottom);

const getOutline = (isSolid: (x: number, y: number) => boolean) => StandeeLogic.getOutline(draw(isSolid), SIZE, SIZE, settings);

const isInside = (points: [ number, number ][], x: number, y: number) => {
	let inside = false;
	points.forEach(([ ax, ay ], n) => {
		const [ bx, by ] = points[(n + 1) % points.length];
		if (((ay > y) !== (by > y)) && (x < (((bx - ax) * (y - ay)) / (by - ay)) + ax)) {
			inside = !inside;
		}
	});
	return inside;
};

describe('getOutline', () => {
	test('has nothing to cut out of an empty picture', () => {
		expect(getOutline(() => false)).toBeNull();
	});

	test('leaves a border round the picture, and a tab at its foot', () => {
		const outline = getOutline((x, y) => inRect(x, y, 30, 20, 70, 70))!;
		const xs = outline.points.map(p => p[0]);
		const ys = outline.points.map(p => p[1]);

		expect(Math.min(...xs)).toBeCloseTo(25, 0);
		expect(Math.max(...xs)).toBeCloseTo(75, 0);
		expect(Math.min(...ys)).toBeCloseTo(15, 0);
		expect(outline.footX).toBeCloseTo(50, 0);
		expect(outline.footY).toBe(75);
		expect(Math.max(...ys)).toBeCloseTo(85, 0);
		// The tab is narrower than the card
		expect(isInside(outline.points, 50, 80)).toBe(true);
		expect(isInside(outline.points, 30, 80)).toBe(false);
	});

	test('leaves gaps inside the picture as card', () => {
		const outline = getOutline((x, y) => inRect(x, y, 20, 20, 80, 70) && !inRect(x, y, 40, 35, 60, 55))!;
		expect(isInside(outline.points, 50, 45)).toBe(true);
	});

	test('joins pieces that do not touch', () => {
		const outline = getOutline((x, y) => inRect(x, y, 20, 50, 60, 70) || inRect(x, y, 35, 15, 45, 25))!;
		expect(isInside(outline.points, 40, 20)).toBe(true);
		expect(isInside(outline.points, 40, 37)).toBe(true);
		expect(isInside(outline.points, 40, 60)).toBe(true);
	});

	test('leaves out loose specks', () => {
		const outline = getOutline((x, y) => inRect(x, y, 30, 40, 70, 70) || inRect(x, y, 80, 15, 82, 17))!;
		expect(isInside(outline.points, 81, 16)).toBe(false);
	});
});
