import { MapTexture, MapTile, MapWallTexture } from '@/models/tactical-map';
import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { MonsterData } from '@/data/monster-data';
import { TacticalMapLogic } from '@/logic/tactical-map-logic';

const texturedTile = (texture: MapTexture, x = 0, y = 0, width = 3, height = 3): MapTile => {
	const tile = FactoryLogic.createMapTile();
	tile.position = { x: x, y: y, z: 0 };
	tile.dimensions = { width: width, height: height, depth: 1 };
	tile.content = { type: 'texture', texture: texture };
	return tile;
};

describe('TacticalMapLogic.getMovableMiniIDs', () => {
	test('a player can move the minis showing their hero, and the monsters their hero controls, and nothing else', () => {
		// Keth controls a wolf in this encounter; the goblin is the director's
		const encounter = FactoryLogic.createEncounter();
		const keth = FactoryLogic.createHero();
		keth.id = 'keth';
		const wolf = { ...MonsterData.angulotl.monsters[0], id: 'wolf' };
		const goblin = { ...MonsterData.angulotl.monsters[0], id: 'goblin' };
		keth.state.controlledSlots = [ { ...FactoryLogic.createEncounterSlot('w'), monsters: [ wolf ] } ];
		encounter.heroes.push(keth);
		encounter.groups.push({ ...FactoryLogic.createEncounterGroup(), slots: [ { ...FactoryLogic.createEncounterSlot('g'), monsters: [ goblin ] } ] });

		const map = FactoryLogic.createTacticalMap();
		const mini = (id: string, type: 'hero' | 'monster', contentID: string, encounterID = encounter.id) => ({ ...FactoryLogic.createMapMini(), id: id, content: { type: type, encounterID: encounterID, id: contentID } });
		map.items.push(
			mini('a', 'hero', 'keth'),
			mini('b', 'hero', 'lliarion'),
			mini('c', 'monster', 'wolf'),
			mini('d', 'monster', 'goblin'),
			// The wolf's ID, but in an encounter Keth isn't in
			mini('e', 'monster', 'wolf', 'elsewhere'),
			FactoryLogic.createMapMini()
		);
		expect(TacticalMapLogic.getMovableMiniIDs(map, 'keth', [ encounter ])).toEqual([ 'a', 'c' ]);
		expect(TacticalMapLogic.getMovableMiniIDs(map, null, [ encounter ])).toEqual([]);
	});
});

describe('TacticalMapLogic.canPlayerMoveMini', () => {
	// Two 3x3 rooms side by side, with a wall between them along x = 3
	const setup = (texture: MapWallTexture = 'masonry') => {
		const map = FactoryLogic.createTacticalMap();
		map.items.push(texturedTile('flagstone', 0, 0), texturedTile('flagstone', 3, 0));
		const wall = FactoryLogic.createMapWall();
		wall.pointA = { x: 3, y: 0, z: 0 };
		wall.pointB = { x: 3, y: 3, z: 0 };
		wall.texture = texture;
		wall.blocksLineOfSight = TacticalMapLogic.wallBlocksLineOfSight(texture);
		wall.blocksMovement = TacticalMapLogic.wallBlocksMovement(texture);
		map.items.push(wall);
		const mini = { ...FactoryLogic.createMapMini(), position: { x: 1, y: 1, z: 0 }, dimensions: { width: 1, height: 1, depth: 1 } };
		map.items.push(mini);
		return { map, mini, wall };
	};

	test('a mini can move anywhere on the tiles that doesn\'t mean going through a wall', () => {
		const { map, mini } = setup();
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini, mini.position, { x: 0, y: 0 })).toBe(true);
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini, mini.position, { x: 2, y: 2 })).toBe(true);
	});

	test('a mini can\'t move off the tiles', () => {
		const { map, mini } = setup();
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini, mini.position, { x: -1, y: 1 })).toBe(false);
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini, mini.position, { x: 1, y: 3 })).toBe(false);
	});

	test('a large mini has to fit on the tiles', () => {
		const { map, mini } = setup('curtain');
		mini.dimensions = { width: 2, height: 2, depth: 1 };
		mini.position = { x: 0, y: 0, z: 0 };
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini, mini.position, { x: 1, y: 1 })).toBe(true);
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini, mini.position, { x: 1, y: 2 })).toBe(false);
	});

	test('a mini can\'t go through a wall that blocks movement, including a closed door or one that can be seen through', () => {
		const masonry = setup('masonry');
		expect(TacticalMapLogic.canPlayerMoveMini(masonry.map, masonry.mini, { x: 2, y: 1 }, { x: 3, y: 1 })).toBe(false);
		const door = setup('door');
		expect(TacticalMapLogic.canPlayerMoveMini(door.map, door.mini, { x: 2, y: 1 }, { x: 4, y: 1 })).toBe(false);
		const glass = setup('window');
		expect(TacticalMapLogic.canPlayerMoveMini(glass.map, glass.mini, { x: 2, y: 1 }, { x: 3, y: 1 })).toBe(false);
	});

	test('a mini can go through a wall that doesn\'t block movement, even one that blocks line of sight', () => {
		const curtain = setup('curtain');
		expect(curtain.wall.blocksLineOfSight).toBe(true);
		expect(TacticalMapLogic.canPlayerMoveMini(curtain.map, curtain.mini, { x: 2, y: 1 }, { x: 3, y: 1 })).toBe(true);
		const masonry = setup('masonry');
		masonry.wall.blocksMovement = false;
		expect(TacticalMapLogic.canPlayerMoveMini(masonry.map, masonry.mini, { x: 2, y: 1 }, { x: 3, y: 1 })).toBe(true);
	});

	test('a mini can\'t slip diagonally past the end of a wall', () => {
		// A short wall along x = 3 from y = 0 to y = 1: moving from (2, 0) to (3, 1) passes through its end
		const { map, mini, wall } = setup();
		wall.pointB = { x: 3, y: 1, z: 0 };
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini, { x: 2, y: 0 }, { x: 3, y: 1 })).toBe(false);
		// Going round it is fine
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini, { x: 2, y: 1 }, { x: 3, y: 1 })).toBe(true);
	});
});

describe('getMatchingWallTexture', () => {
	test.each<[ MapTexture, MapWallTexture ]>([
		[ 'flagstone', 'masonry' ],
		[ 'brick', 'brick' ],
		[ 'wood', 'wood' ],
		[ 'cave', 'rock' ],
		[ 'dirt', 'earth' ],
		[ 'mud', 'earth' ],
		[ 'sand', 'earth' ],
		[ 'grass', 'hedge' ],
		[ 'undergrowth', 'hedge' ],
		[ 'snow', 'ice' ],
		[ 'water', 'masonry' ],
		[ 'lava', 'rock' ],
		[ 'metal', 'metal' ],
		[ 'cobblestone', 'masonry' ],
		[ 'marble', 'masonry' ],
		[ 'ice', 'ice' ],
		[ 'grating', 'metal' ],
		[ 'gravel', 'earth' ],
		[ 'acid', 'masonry' ],
		[ 'straw', 'wood' ],
		[ 'chasm', 'rock' ],
		[ 'crops', 'fence' ]
	])('a %s floor gets %s walls', (floor, wall) => {
		expect(TacticalMapLogic.getMatchingWallTexture(texturedTile(floor))).toBe(wall);
	});

	test('a colour tile gets masonry walls', () => {
		const tile = FactoryLogic.createMapTile();
		tile.content = { type: 'color', color: 'C8C8C8FF' };
		expect(TacticalMapLogic.getMatchingWallTexture(tile)).toBe('masonry');
	});
});

describe('wall rules', () => {
	test('doors and portcullises open; nothing else does', () => {
		expect(TacticalMapLogic.isDoor('door')).toBe(true);
		expect(TacticalMapLogic.isDoor('metal-door')).toBe(true);
		expect(TacticalMapLogic.isDoor('portcullis')).toBe(true);
		expect(TacticalMapLogic.isDoor('railing')).toBe(false);
		expect(TacticalMapLogic.isDoor('masonry')).toBe(false);
	});

	test('windows and stained glass can be broken; nothing else can', () => {
		expect(TacticalMapLogic.isBreakable('window')).toBe(true);
		expect(TacticalMapLogic.isBreakable('stained-glass')).toBe(true);
		expect(TacticalMapLogic.isBreakable('door')).toBe(false);
		expect(TacticalMapLogic.isBreakable('bars')).toBe(false);
		expect(TacticalMapLogic.isBreakable('masonry')).toBe(false);
	});

	test.each<[ MapWallTexture, boolean ]>([
		[ 'masonry', true ],
		[ 'palisade', true ],
		[ 'curtain', true ],
		[ 'door', true ],
		[ 'window', false ],
		[ 'bars', false ],
		[ 'railing', false ],
		[ 'iron-fence', false ],
		[ 'portcullis', false ],
		[ 'stained-glass', false ],
		[ 'force-field', false ],
		[ 'fence', false ],
		[ 'battlement', true ]
	])('%s blocks line of sight: %s', (texture, blocks) => {
		expect(TacticalMapLogic.wallBlocksLineOfSight(texture)).toBe(blocks);
	});

	test('only a curtain can be walked through', () => {
		expect(TacticalMapLogic.wallBlocksMovement('curtain')).toBe(false);
		expect(TacticalMapLogic.wallBlocksMovement('railing')).toBe(true);
		expect(TacticalMapLogic.wallBlocksMovement('force-field')).toBe(true);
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
		expect(doors.find(d => d.pointA.x === 0)!.texture).toBe('metal-door');
		expect(doors.find(d => d.pointA.x === 10)!.texture).toBe('door');
	});
});

describe('stickers', () => {
	test('only the square holding the centre counts towards the map boundaries', () => {
		const map = FactoryLogic.createTacticalMap();
		map.items.push(texturedTile('flagstone', 0, 0, 2, 2));
		const sticker = FactoryLogic.createMapSticker('sigil');
		sticker.position = { x: 1.7, y: 0.3, z: 0 };
		sticker.size = 8;
		map.items.push(sticker);

		const boundaries = TacticalMapLogic.getMapBoundaries(map)!;
		expect([ boundaries.minX, boundaries.maxX, boundaries.minY, boundaries.maxY ]).toEqual([ 0, 1, 0, 1 ]);
	});

	test('rotating the map turns stickers with it', () => {
		const map = FactoryLogic.createTacticalMap();
		map.items.push(texturedTile('flagstone', 0, 0, 4, 2));
		const sticker = FactoryLogic.createMapSticker('portal');
		sticker.position = { x: 3.5, y: 0.5, z: 0 };
		sticker.rotation = 300;
		map.items.push(sticker);

		TacticalMapLogic.rotateMap(map);

		// The tile covers x -1..0, y 0..3 after rotating, and the sticker must stay on the same spot of it
		expect(sticker.position.x).toBeCloseTo(0.5);
		expect(sticker.position.y).toBeCloseTo(3.5);
		expect(sticker.rotation).toBe(30);
	});
});

describe('furniture', () => {
	test('blocking furniture stops minis being placed, but a rug does not', () => {
		const map = FactoryLogic.createTacticalMap();
		map.items.push(texturedTile('flagstone', 0, 0, 4, 4));
		const table = FactoryLogic.createMapFurniture('table');
		table.position = { x: 1, y: 1, z: 0 };
		const rug = FactoryLogic.createMapFurniture('rug');
		rug.position = { x: 0, y: 3, z: 0 };
		rug.dimensions = { width: 2, height: 1, depth: 1 };
		map.items.push(table, rug);

		expect(TacticalMapLogic.isBlocked(map, 2, 1)).toBe(true);
		expect(TacticalMapLogic.isBlocked(map, 3, 1)).toBe(false);
		expect(TacticalMapLogic.canAddMonsterHere(map, 1, 1, 1)).toBe(false);
		expect(TacticalMapLogic.canAddMonsterHere(map, 0, 3, 1)).toBe(true);
	});

	test('rotating the map turns furniture with it', () => {
		const map = FactoryLogic.createTacticalMap();
		const bed = FactoryLogic.createMapFurniture('bed');
		bed.position = { x: 2, y: 0, z: 0 };
		bed.dimensions = { width: 1, height: 2, depth: 1 };
		map.items.push(bed);

		TacticalMapLogic.rotateMap(map);

		expect(bed.position).toEqual({ x: -1, y: 2, z: 0 });
		expect(bed.dimensions).toEqual({ width: 2, height: 1, depth: 1 });
		expect(bed.rotation).toBe(90);
	});
});
