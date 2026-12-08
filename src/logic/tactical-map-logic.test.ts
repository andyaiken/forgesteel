import { MapTexture, MapTile, MapWallTexture } from '@/models/tactical-map';
import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { TacticalMapLogic } from '@/logic/tactical-map-logic';

const texturedTile = (texture: MapTexture, x = 0, y = 0, width = 3, height = 3): MapTile => {
	const tile = FactoryLogic.createMapTile();
	tile.position = { x: x, y: y, z: 0 };
	tile.dimensions = { width: width, height: height, depth: 1 };
	tile.content = { type: 'texture', texture: texture };
	return tile;
};

describe('getMatchingWallTexture', () => {
	test.each<[ MapTexture, MapWallTexture ]>([
		[ 'flagstone', 'masonry' ],
		[ 'wood', 'wood' ],
		[ 'cave', 'rock' ],
		[ 'dirt', 'earth' ],
		[ 'grass', 'hedge' ],
		[ 'snow', 'ice' ],
		[ 'water', 'masonry' ],
		[ 'metal', 'metal' ]
	])('a %s floor gets %s walls', (floor, wall) => {
		expect(TacticalMapLogic.getMatchingWallTexture(texturedTile(floor))).toBe(wall);
	});

	test('a colour tile gets masonry walls', () => {
		const tile = FactoryLogic.createMapTile();
		tile.content = { type: 'color', color: 'C8C8C8FF' };
		expect(TacticalMapLogic.getMatchingWallTexture(tile)).toBe('masonry');
	});
});

describe('addWalls', () => {
	test('surrounds a room with walls that match its floor', () => {
		const map = FactoryLogic.createTacticalMap();
		map.items.push(texturedTile('grass'));
		TacticalMapLogic.addWalls(map, true, false);

		const walls = map.items.filter(i => i.type === 'wall');
		expect(walls.length).toBe(4);
		walls.forEach(wall => expect(wall.texture).toBe('hedge'));
	});

	test('puts metal doors between metal rooms, and wooden doors between other rooms', () => {
		const map = FactoryLogic.createTacticalMap();
		// Doors only go in openings of two squares or less
		map.items.push(texturedTile('metal', 0, 0, 2, 2));
		map.items.push(texturedTile('metal', 0, 2, 2, 2));
		map.items.push(texturedTile('wood', 10, 0, 2, 2));
		map.items.push(texturedTile('wood', 10, 2, 2, 2));
		TacticalMapLogic.addWalls(map, true, true);

		const doors = map.items.filter(i => i.type === 'wall').filter(w => TacticalMapLogic.isDoor(w.texture));
		expect(doors.length).toBe(2);
		doors.forEach(door => expect(door.isOpenable).toBe(true));
		expect(doors.find(d => d.pointA.x === 0)!.texture).toBe('metal-door');
		expect(doors.find(d => d.pointA.x === 10)!.texture).toBe('door');
	});
});
