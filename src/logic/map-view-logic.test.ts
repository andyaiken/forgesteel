import { describe, expect, test } from 'vitest';
import { MapViewLogic } from '@/logic/map-view-logic';

describe('MapViewLogic', () => {
	test('a map that hasn\'t been turned is as it is', () => {
		expect(MapViewLogic.isFlat({ rotation: 0 })).toBe(true);
		expect(MapViewLogic.isFlat({ rotation: 360 })).toBe(true);
		expect(MapViewLogic.isFlat({ rotation: 1 })).toBe(false);
		expect(MapViewLogic.getScreenSize(MapViewLogic.flat, 300, 200)).toEqual({ width: 300, height: 200 });
		expect(MapViewLogic.getMapPoint(MapViewLogic.flat, { left: 10, top: 20, width: 300, height: 200 }, 300, 200, 60, 45)).toEqual({ x: 50, y: 25 });
	});

	test('a quarter turn swaps the map\'s width and height on screen', () => {
		expect(MapViewLogic.getScreenSize({ rotation: 90 }, 300, 200)).toEqual({ width: 200, height: 300 });
		expect(MapViewLogic.getScreenSize({ rotation: 270 }, 300, 200)).toEqual({ width: 200, height: 300 });
	});

	test('dragging across the screen follows the turned map', () => {
		// Turned a quarter clockwise, the map's left edge is at the top of the screen: dragging down the screen goes across the map
		const moved = MapViewLogic.toMap({ rotation: 90 }, { x: 0, y: 50 });
		expect(moved.x).toBeCloseTo(50);
		expect(moved.y).toBeCloseTo(0);
	});

	test('a point on screen is found on the turned map', () => {
		// A 300 x 200 map turned a quarter clockwise takes up 200 x 300 on screen, and its top left corner is at the top right
		const screen = { left: 0, top: 0, width: 200, height: 300 };
		const corner = MapViewLogic.getMapPoint({ rotation: 90 }, screen, 300, 200, 200, 0);
		expect(corner.x).toBeCloseTo(0);
		expect(corner.y).toBeCloseTo(0);
		// The middle is always the middle
		const middle = MapViewLogic.getMapPoint({ rotation: 37 }, { left: 0, top: 0, width: 360, height: 340 }, 300, 200, 180, 170);
		expect(middle.x).toBeCloseTo(150);
		expect(middle.y).toBeCloseTo(100);
	});

	test('a step across the screen is the nearest step across the turned map', () => {
		expect(MapViewLogic.toMapStep(MapViewLogic.flat, { x: 1, y: -1 })).toEqual({ x: 1, y: -1 });
		expect(MapViewLogic.toMapStep({ rotation: 30 }, { x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
		// Turned half way round, up the screen is down the map
		expect(MapViewLogic.toMapStep({ rotation: 180 }, { x: 0, y: -1 })).toEqual({ x: 0, y: 1 });
		// Turned an eighth clockwise, up the screen is diagonally up and left across the map
		expect(MapViewLogic.toMapStep({ rotation: 45 }, { x: 0, y: -1 })).toEqual({ x: -1, y: -1 });
		// A small turn doesn't change which way a step goes
		expect(MapViewLogic.toMapStep({ rotation: 10 }, { x: 1, y: 0 })).toEqual({ x: 1, y: 0 });
	});

	test('the isometric view makes the map half as tall', () => {
		const view = { rotation: 0, tilt: MapViewLogic.isometricTilt };
		expect(MapViewLogic.isFlat(view)).toBe(false);
		expect(MapViewLogic.isTilted(view)).toBe(true);
		expect(MapViewLogic.getScreenSize(view, 300, 200)).toEqual({ width: 300, height: 100 });
		// Corner on, a square map is a diamond twice as wide as it's tall
		const diamond = MapViewLogic.getScreenSize({ rotation: 45, tilt: MapViewLogic.isometricTilt }, 100, 100);
		expect(diamond.width).toBeCloseTo(141.421);
		expect(diamond.height).toBeCloseTo(70.711);
	});

	test('dragging up the screen goes twice as far across a map in the isometric view', () => {
		const moved = MapViewLogic.toMap({ rotation: 0, tilt: MapViewLogic.isometricTilt }, { x: 10, y: 50 });
		expect(moved.x).toBeCloseTo(10);
		expect(moved.y).toBeCloseTo(100);
	});

	test('things nearer the bottom of the screen are nearer the viewer', () => {
		const view = { rotation: 45, tilt: MapViewLogic.isometricTilt };
		// Corner on, the map's bottom right corner is nearest and its top left furthest; the other two are level
		expect(MapViewLogic.getDepth(view, { x: 10, y: 10 })).toBeGreaterThan(MapViewLogic.getDepth(view, { x: 10, y: 0 }));
		expect(MapViewLogic.getDepth(view, { x: 10, y: 0 })).toBeGreaterThan(MapViewLogic.getDepth(view, { x: 0, y: 0 }));
		expect(MapViewLogic.getDepth(view, { x: 10, y: 0 })).toBeCloseTo(MapViewLogic.getDepth(view, { x: 0, y: 10 }));
	});

	test('turning there and back again changes nothing', () => {
		const view = { rotation: 213, tilt: 35 };
		const back = MapViewLogic.toMap(view, MapViewLogic.toScreen(view, { x: 12, y: -7 }));
		expect(back.x).toBeCloseTo(12);
		expect(back.y).toBeCloseTo(-7);
	});
});
