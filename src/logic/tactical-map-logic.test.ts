import { MapMini, MapTexture, MapTile, MapWallTexture, TacticalMap } from '@/models/tactical-map';
import { ScatterToken, TacticalMapLogic } from '@/logic/tactical-map-logic';
import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { MonsterData } from '@/data/monster-data';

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

describe('levels', () => {
	// A ground floor at 0 and an upper floor at 3, each with a wall around one side
	const levelledMap = () => {
		const map = FactoryLogic.createTacticalMap();
		const upper = texturedTile('wood', 0, 0, 3, 3);
		upper.position.z = 3;
		const groundWall = FactoryLogic.createMapWall();
		groundWall.pointA = { x: 1, y: 0, z: 0 };
		groundWall.pointB = { x: 1, y: 3, z: 0 };
		groundWall.blocksMovement = true;
		const mini = (id: string, z: number) => ({ ...FactoryLogic.createMapMini(), id: id, position: { x: 0, y: 0, z: z } });
		map.items.push(texturedTile('flagstone'), upper, groundWall, mini('standing', 0), mini('flying', 2), mini('upstairs', 3), mini('soaring', 5));
		return map;
	};

	test('the levels are the heights of everything but minis', () => {
		expect(TacticalMapLogic.getLevels(levelledMap())).toEqual([ 0, 3 ]);
		expect(TacticalMapLogic.getLevels(FactoryLogic.createTacticalMap())).toEqual([ 0 ]);
	});

	test('a mini shows on the highest level at or below it', () => {
		const ids = (level: number) => TacticalMapLogic.getLevelMap(levelledMap(), level).items.filter(i => i.type === 'mini').map(i => i.id);
		expect(ids(0)).toEqual([ 'standing', 'flying' ]);
		expect(ids(3)).toEqual([ 'upstairs', 'soaring' ]);
		expect(TacticalMapLogic.getFloorLevel(levelledMap(), 2)).toBe(0);
		expect(TacticalMapLogic.getFloorLevel(levelledMap(), -1)).toBeNull();
	});

	test('a player can take stairs to a level that is hidden from them', () => {
		const map = levelledMap();
		const stairs = { ...FactoryLogic.createMapFurniture('stairs'), position: { x: 0, y: 0, z: 0 }, dimensions: { width: 1, height: 2, depth: 1 }, toLevel: 3 };
		map.items.push(stairs);
		TacticalMapLogic.setLevelHidden(map, 3, true);

		// Only the ground floor to look at, but the stairs are still there to take
		expect(TacticalMapLogic.getPlayerLevels(map, [ 'standing' ])).toEqual([ 0 ]);
		const taken = TacticalMapLogic.getPlayerStairs(map, [ 'standing' ]);
		expect(taken.map(s => [ s.mini.id, s.to ])).toEqual([ [ 'standing', 3 ] ]);

		// Not for other people's minis, or with no stairs underfoot
		expect(TacticalMapLogic.getPlayerStairs(map, [])).toEqual([]);
		expect(TacticalMapLogic.getPlayerStairs(levelledMap(), [ 'standing' ])).toEqual([]);
	});

	test('a level with no lights of its own is not dark, even when light reaches it from another level', () => {
		const map = levelledMap();
		const torch = { ...FactoryLogic.createMapLight(), position: { x: 1, y: 1, z: 0 }, radius: 6 };
		map.items.push(torch);

		expect(TacticalMapLogic.getLightFromOtherLevels(map, 3).length).toBe(1);
		expect(TacticalMapLogic.isLevelDark(TacticalMapLogic.getLevelMap(map, 3))).toBe(false);
		expect(TacticalMapLogic.isLevelDark(TacticalMapLogic.getLevelMap(map, 0))).toBe(true);
	});

	test('stairs lead between their own level and the one they go to, from either end', () => {
		const map = levelledMap();
		const stairs = { ...FactoryLogic.createMapFurniture('stairs'), position: { x: 0, y: 0, z: 0 }, dimensions: { width: 1, height: 2, depth: 1 }, toLevel: 3 };
		map.items.push(stairs);
		const mini = (x: number, y: number, z: number) => ({ ...FactoryLogic.createMapMini(), position: { x: x, y: y, z: z } });
		expect(TacticalMapLogic.getStairsDestination(map, mini(0, 1, 0))).toBe(3);
		expect(TacticalMapLogic.getStairsDestination(map, mini(0, 1, 3))).toBe(0);
		expect(TacticalMapLogic.getStairsDestination(map, mini(2, 2, 0))).toBeNull();
		// A table isn't a way up, however it's set
		stairs.kind = 'table';
		expect(TacticalMapLogic.getStairsDestination(map, mini(0, 1, 0))).toBeNull();
	});

	test('the level stairs lead to is a level, and their top counts as floor there', () => {
		const map = FactoryLogic.createTacticalMap();
		const stairs = { ...FactoryLogic.createMapFurniture('ladder'), position: { x: 0, y: 0, z: 0 }, dimensions: { width: 1, height: 1, depth: 1 }, toLevel: 4 };
		map.items.push(texturedTile('flagstone'), stairs);
		expect(TacticalMapLogic.getLevels(map)).toEqual([ 0, 4 ]);
		const climber = { ...FactoryLogic.createMapMini(), position: { x: 0, y: 0, z: 4 } };
		expect(TacticalMapLogic.canPlayerMoveMini(map, climber, { x: 0, y: 0 }, { x: 0, y: 0 })).toBe(true);
		expect(TacticalMapLogic.canPlayerMoveMini(map, climber, { x: 0, y: 0 }, { x: 1, y: 0 })).toBe(false);
	});

	test('light from a level above loses as much reach as it comes down, and only floors in between stop it', () => {
		const map = levelledMap();
		const lamp = { ...FactoryLogic.createMapLight(), position: { x: 1, y: 1, z: 3 }, radius: 5 };
		const candle = { ...FactoryLogic.createMapLight(), position: { x: 1, y: 1, z: 3 }, radius: 2 };
		const groundLight = { ...FactoryLogic.createMapLight(), position: { x: 1, y: 1, z: 0 }, radius: 5 };
		map.items.push(lamp, candle, groundLight);

		const above = TacticalMapLogic.getLightFromAbove(map, 0);
		// The candle can't reach that far down, and lights on this level aren't from above
		expect(above.map(a => a.light.id)).toEqual([ lamp.id ]);
		expect(above[0].light.radius).toBe(4);
		// The upper floor stops it; the ground floor (and the ground floor's wall) don't come into it
		expect(above[0].floors.map(t => t.position.z)).toEqual([ 3 ]);
		expect(above[0].walls).toEqual([]);
		expect(TacticalMapLogic.getLightFromAbove(map, 3)).toEqual([]);
	});

	test('light from a level below comes up through the floors in between, this level\'s included', () => {
		const map = levelledMap();
		const brazier = { ...FactoryLogic.createMapLight(), position: { x: 1, y: 1, z: 0 }, radius: 5 };
		const lamp = { ...FactoryLogic.createMapLight(), position: { x: 1, y: 1, z: 3 }, radius: 5 };
		map.items.push(brazier, lamp);

		const below = TacticalMapLogic.getLightFromBelow(map, 3);
		expect(below.map(b => [ b.light.id, b.light.radius, b.fromBelow ])).toEqual([ [ brazier.id, 4, true ] ]);
		// The upper floor is what it has to get through; the ground floor (under it) doesn't come into it
		expect(below[0].floors.map(t => t.position.z)).toEqual([ 3 ]);
		// The ground floor's wall casts its shadows
		expect(below[0].walls).toHaveLength(1);
		expect(TacticalMapLogic.getLightFromOtherLevels(map, 0).map(l => [ l.light.id, l.fromBelow ])).toEqual([ [ lamp.id, false ] ]);
	});

	test('a level can be added and named before anything is on it', () => {
		const map = levelledMap();
		TacticalMapLogic.setLevelName(map, 6, 'Tower');
		expect(TacticalMapLogic.getLevels(map)).toEqual([ 0, 3, 6 ]);
		expect(TacticalMapLogic.getLevelName(map, 6)).toBe('Tower');
		expect(TacticalMapLogic.getLevelName(map, 3)).toBe('Level 3');
	});

	test('moving a level takes everything on it, its flying minis and the stairs that lead to it', () => {
		const map = levelledMap();
		const stairs = { ...FactoryLogic.createMapFurniture('stairs'), position: { x: 0, y: 0, z: 0 }, toLevel: 3 };
		map.items.push(stairs);
		TacticalMapLogic.setLevelName(map, 3, 'Attic');
		TacticalMapLogic.moveLevels(map, new Map([ [ 3, 5 ] ]));

		const z = (id: string) => TacticalMapLogic.getItemZ(map.items.find(i => i.id === id)!);
		expect(TacticalMapLogic.getLevels(map)).toEqual([ 0, 5 ]);
		expect([ z('standing'), z('flying'), z('upstairs'), z('soaring') ]).toEqual([ 0, 2, 5, 7 ]);
		expect(stairs.toLevel).toBe(5);
		expect(TacticalMapLogic.getLevelName(map, 5)).toBe('Attic');
	});

	test('swapping levels swaps everything on them', () => {
		const map = levelledMap();
		TacticalMapLogic.swapLevels(map, 0, 3);
		const z = (id: string) => TacticalMapLogic.getItemZ(map.items.find(i => i.id === id)!);
		expect([ z('standing'), z('flying'), z('upstairs'), z('soaring') ]).toEqual([ 3, 5, 0, 2 ]);
		const walls = map.items.filter(i => i.type === 'wall');
		expect(walls.map(w => [ w.pointA.z, w.pointB.z ])).toEqual([ [ 3, 3 ] ]);
	});

	test('deleting a level removes everything on it, and stairs to it lead nowhere', () => {
		const map = levelledMap();
		const stairs = { ...FactoryLogic.createMapFurniture('stairs'), position: { x: 0, y: 0, z: 0 }, toLevel: 3 };
		map.items.push(stairs);
		TacticalMapLogic.setLevelName(map, 3, 'Attic');
		TacticalMapLogic.deleteLevel(map, 3);
		expect(TacticalMapLogic.getLevels(map)).toEqual([ 0 ]);
		expect(map.items.filter(i => i.type === 'mini').map(i => i.id)).toEqual([ 'standing', 'flying' ]);
		expect(stairs.toLevel).toBeUndefined();
		expect(map.levels).toEqual([]);
	});

	test('players can\'t see hidden levels, unless one of their minis is on it', () => {
		const map = levelledMap();
		TacticalMapLogic.setLevelName(map, 3, 'Vault');
		TacticalMapLogic.setLevelHidden(map, 3, true);
		expect(TacticalMapLogic.getLevelName(map, 3)).toBe('Vault');
		expect(TacticalMapLogic.getPlayerLevels(map, [ 'standing' ])).toEqual([ 0 ]);
		expect(TacticalMapLogic.getPlayerLevels(map, [ 'standing', 'upstairs' ])).toEqual([ 0, 3 ]);
		// Renaming it doesn't show it again
		TacticalMapLogic.setLevelName(map, 3, 'Secret Vault');
		expect(TacticalMapLogic.isLevelHidden(map, 3)).toBe(true);
	});

	test('only the walls on a mini\'s own level block it', () => {
		const map = levelledMap();
		const mini = (id: string) => map.items.find(i => i.id === id) as MapMini;
		// The ground floor wall at x = 1 is in the way downstairs, but not upstairs
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini('standing'), { x: 0, y: 0 }, { x: 2, y: 0 })).toBe(false);
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini('upstairs'), { x: 0, y: 0 }, { x: 2, y: 0 })).toBe(true);
	});
});

describe('addLights', () => {
	test('a room\'s torch goes in the middle of any of its four walls, and corridors get none', () => {
		const seen = new Set<string>();
		for (let n = 0; n < 200; ++n) {
			const map = FactoryLogic.createTacticalMap();
			map.items.push(texturedTile('flagstone', 10, 20, 5, 7), texturedTile('flagstone', 0, 0, 1, 6));
			TacticalMapLogic.addLights(map);
			map.items.filter(i => i.type === 'light').forEach(l => seen.add(`${l.position.x},${l.position.y}`));
		}
		expect([ ...seen ].sort()).toEqual([ '10,23', '12,20', '12,26', '14,23' ]);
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

describe('TacticalMapLogic.getVisibleSquares', () => {
	const wall = (ax: number, ay: number, bx: number, by: number, texture: MapWallTexture = 'masonry', z = 0) => {
		const w = FactoryLogic.createMapWall();
		w.pointA = { x: ax, y: ay, z: z };
		w.pointB = { x: bx, y: by, z: z };
		w.texture = texture;
		w.blocksLineOfSight = TacticalMapLogic.wallBlocksLineOfSight(texture);
		w.blocksMovement = TacticalMapLogic.wallBlocksMovement(texture);
		return w;
	};

	// A 7x3 room, with a mini in it
	const setup = (x: number, y: number) => {
		const map = FactoryLogic.createTacticalMap();
		map.items.push(texturedTile('flagstone', 0, 0, 7, 3));
		const mini = { ...FactoryLogic.createMapMini(), position: { x: x, y: y, z: 0 }, dimensions: { width: 1, height: 1, depth: 1 } };
		map.items.push(mini);
		const boundaries = { minX: 0, maxX: 6, minY: 0, maxY: 2, minZ: 0, maxZ: 0 };
		return { map, mini, boundaries };
	};

	const sees = (squares: Set<string>, x: number, y: number) => squares.has(TacticalMapLogic.getSquareKey(x, y));

	test('with nothing in the way, a mini sees every square', () => {
		const { map, mini, boundaries } = setup(1, 1);
		expect(TacticalMapLogic.getVisibleSquares(map, mini, boundaries).size).toBe(21);
	});

	test('a wall that blocks line of sight hides what\'s behind it, and one that can be seen through doesn\'t', () => {
		const masonry = setup(1, 1);
		masonry.map.items.push(wall(3, 0, 3, 3));
		const squares = TacticalMapLogic.getVisibleSquares(masonry.map, masonry.mini, masonry.boundaries);
		expect(sees(squares, 2, 0)).toBe(true);
		expect(sees(squares, 3, 1)).toBe(false);
		expect(sees(squares, 6, 2)).toBe(false);

		const glass = setup(1, 1);
		glass.map.items.push(wall(3, 0, 3, 3, 'window'));
		expect(TacticalMapLogic.getVisibleSquares(glass.map, glass.mini, glass.boundaries).size).toBe(21);
	});

	test('a mini can see through a doorway', () => {
		const { map, mini, boundaries } = setup(1, 1);
		map.items.push(wall(3, 0, 3, 1), wall(3, 2, 3, 3));
		const squares = TacticalMapLogic.getVisibleSquares(map, mini, boundaries);
		expect(sees(squares, 4, 1)).toBe(true);
		expect(sees(squares, 6, 1)).toBe(true);
	});

	test('a mini can\'t see through the point where two walls meet', () => {
		// (3, 0) is walled off on its left and bottom; the mini at (2, 1) is diagonally across the corner
		const { map, mini, boundaries } = setup(2, 1);
		map.items.push(wall(3, 0, 3, 1), wall(3, 1, 4, 1));
		const squares = TacticalMapLogic.getVisibleSquares(map, mini, boundaries);
		expect(sees(squares, 3, 0)).toBe(false);
		expect(sees(squares, 3, 1)).toBe(true);
		expect(sees(squares, 2, 0)).toBe(true);
	});

	test('furniture that blocks line of sight hides what\'s behind it, but not itself, and not from a mini in it', () => {
		const { map, mini, boundaries } = setup(1, 1);
		const pillar = FactoryLogic.createMapFurniture('pillar');
		pillar.position = { x: 3, y: 1, z: 0 };
		map.items.push(pillar);
		const squares = TacticalMapLogic.getVisibleSquares(map, mini, boundaries);
		expect(sees(squares, 3, 1)).toBe(true);
		expect(sees(squares, 5, 1)).toBe(false);
		expect(sees(squares, 5, 0)).toBe(true);

		mini.position = { x: 3, y: 1, z: 0 };
		expect(sees(TacticalMapLogic.getVisibleSquares(map, mini, boundaries), 5, 1)).toBe(true);
	});

	test('walls on another level don\'t get in the way', () => {
		const { map, mini, boundaries } = setup(1, 1);
		map.items.push(wall(3, 0, 3, 3, 'masonry', 1));
		expect(TacticalMapLogic.getVisibleSquares(map, mini, boundaries).size).toBe(21);
	});

	test('sight can be worked out from where a mini is being moved to', () => {
		const { map, mini, boundaries } = setup(1, 1);
		map.items.push(wall(3, 0, 3, 3));
		const squares = TacticalMapLogic.getVisibleSquares(map, mini, boundaries, { x: 5, y: 1 });
		expect(sees(squares, 6, 2)).toBe(true);
		expect(sees(squares, 1, 1)).toBe(false);
	});
});

describe('TacticalMapLogic.scatterCombatants', () => {
	// Two 10x10 rooms side by side, with a wall between them along x = 10
	const setup = () => {
		const map = FactoryLogic.createTacticalMap();
		map.items.push(texturedTile('flagstone', 0, 0, 10, 10), texturedTile('flagstone', 10, 0, 10, 10));
		const wall = FactoryLogic.createMapWall();
		wall.pointA = { x: 10, y: 0, z: 0 };
		wall.pointB = { x: 10, y: 10, z: 0 };
		wall.blocksMovement = true;
		map.items.push(wall);
		return map;
	};

	const token = (id: string, group?: string, size = 1): ScatterToken => ({ type: 'monster', encounterID: 'e', id: id, size: size, group: group });
	const minis = (map: TacticalMap) => map.items.filter(i => i.type === 'mini');
	const gap = (a: MapMini, b: MapMini) => Math.max(
		0,
		b.position.x - (a.position.x + a.dimensions.width), a.position.x - (b.position.x + b.dimensions.width),
		b.position.y - (a.position.y + a.dimensions.height), a.position.y - (b.position.y + b.dimensions.height)
	);
	const side = (mini: MapMini) => mini.position.x < 10 ? 'left' : 'right';

	test('every mini in a group is within a square of another, on the same side of a wall', () => {
		for (let n = 0; n < 20; ++n) {
			const map = setup();
			TacticalMapLogic.scatterCombatants(map, [ token('a', 'squad'), token('b', 'squad'), token('c', 'squad'), token('d', 'squad'), token('e', 'squad', 2) ]);
			const placed = minis(map);
			expect(placed).toHaveLength(5);
			placed.forEach(mini => {
				expect(placed.some(other => (other !== mini) && (gap(mini, other) <= 1))).toBe(true);
			});
			expect(new Set(placed.map(side)).size).toBe(1);
		}
	});

	test('a group\'s minis needn\'t be next to each other in the list', () => {
		for (let n = 0; n < 20; ++n) {
			const map = setup();
			TacticalMapLogic.scatterCombatants(map, [ token('a', 'one'), token('x'), token('b', 'two'), token('c', 'one'), token('d', 'two') ]);
			const byID = (id: string) => minis(map).find(m => m.content?.id === id)!;
			expect(gap(byID('a'), byID('c'))).toBeLessThanOrEqual(1);
			expect(gap(byID('b'), byID('d'))).toBeLessThanOrEqual(1);
		}
	});

	test('a mini is put near the rest of its group that is already on the map', () => {
		for (let n = 0; n < 20; ++n) {
			const map = setup();
			const hero = { ...FactoryLogic.createMapMini(), position: { x: 15, y: 5, z: 0 }, dimensions: { width: 1, height: 1, depth: 1 }, content: { type: 'hero' as const, encounterID: '', id: 'hero' } };
			map.items.push(hero);
			TacticalMapLogic.scatterCombatants(map, [ token('wolf', 'hero hero') ], { hero: 'hero hero', wolf: 'hero hero' });
			const wolf = minis(map).find(m => m.content?.id === 'wolf')!;
			expect(gap(hero, wolf)).toBeLessThanOrEqual(1);
			expect(side(wolf)).toBe('right');
		}
	});

	test('if there\'s no room within a square, a mini still goes as close as it can', () => {
		// Two single squares, far apart: whichever the first goblin takes, the second has to take the other
		const map = FactoryLogic.createTacticalMap();
		map.items.push(texturedTile('flagstone', 0, 0, 1, 1), texturedTile('flagstone', 5, 0, 1, 1));
		TacticalMapLogic.scatterCombatants(map, [ token('a', 'squad'), token('b', 'squad') ]);
		expect(minis(map).map(m => m.position.x).sort()).toEqual([ 0, 5 ]);
	});
});

describe('TacticalMapLogic.destroyTileSquares', () => {
	const squaresOf = (map: TacticalMap) => {
		const squares: string[] = [];
		map.items.forEach(i => {
			if (i.type === 'tile') {
				for (let x = i.position.x; x < i.position.x + i.dimensions.width; ++x) {
					for (let y = i.position.y; y < i.position.y + i.dimensions.height; ++y) {
						squares.push(`${x},${y}`);
					}
				}
			}
		});
		return squares.sort();
	};

	test('a square knocked out of the middle leaves four pieces covering everything else', () => {
		const map = FactoryLogic.createTacticalMap();
		const tile = texturedTile('flagstone', 0, 0, 3, 3);
		map.items.push(tile);

		expect(TacticalMapLogic.destroyTileSquares(map, 0, 1, 1, 1, 1)).toBe(true);
		const tiles = map.items.filter(i => i.type === 'tile');
		expect(tiles).toHaveLength(4);
		expect(squaresOf(map)).toHaveLength(8);
		expect(squaresOf(map)).not.toContain('1,1');
		// The first piece keeps the tile's ID, and every piece keeps its floor
		expect(tiles[0].id).toBe(tile.id);
		expect(new Set(tiles.map(i => i.id)).size).toBe(4);
		expect(tiles.every(i => (i.content.type === 'texture') && (i.content.texture === 'flagstone'))).toBe(true);
		// The hole is left with rubble in it
		expect(map.items.filter(i => i.type === 'sticker').map(i => [ i.kind, i.position ])).toEqual([ [ 'rubble', { x: 1.5, y: 1.5, z: 0 } ] ]);
	});

	test('a dragged area can take a whole tile, or bite a corner off one', () => {
		const map = FactoryLogic.createTacticalMap();
		map.items.push(texturedTile('wood', 0, 0, 2, 2), texturedTile('dirt', 5, 0, 3, 3));

		expect(TacticalMapLogic.destroyTileSquares(map, 0, -1, -1, 5, 0)).toBe(true);
		// The wooden floor's top row is gone, and the dirt floor's top-left square
		expect(squaresOf(map)).toEqual([ '0,1', '1,1', '5,1', '5,2', '6,0', '6,1', '6,2', '7,0', '7,1', '7,2' ]);

		expect(TacticalMapLogic.destroyTileSquares(map, 0, 0, 0, 10, 10)).toBe(true);
		expect(map.items.filter(i => i.type === 'tile')).toEqual([]);
		// Rubble in every square that had floor: three from the first go, and ten from this one
		expect(map.items.filter(i => (i.type === 'sticker') && (i.kind === 'rubble'))).toHaveLength(13);
	});

	test('floors on other levels, pictures and round floors are left alone', () => {
		const map = FactoryLogic.createTacticalMap();
		const upstairs = { ...texturedTile('flagstone'), position: { x: 0, y: 0, z: 1 } };
		const picture: MapTile = { ...texturedTile('flagstone'), content: { type: 'image', imageData: '' } };
		const round: MapTile = { ...texturedTile('flagstone'), corners: 'circle' };
		map.items.push(upstairs, picture, round);

		expect(TacticalMapLogic.destroyTileSquares(map, 0, 0, 0, 2, 2)).toBe(false);
		expect(map.items).toEqual([ upstairs, picture, round ]);
	});
});

describe('TacticalMapLogic.destroyWallSegment', () => {
	const createWall = (x1: number, y1: number, x2: number, y2: number) => ({ ...FactoryLogic.createMapWall(), pointA: { x: x1, y: y1, z: 0 }, pointB: { x: x2, y: y2, z: 0 } });

	test('a square\'s length out of the middle leaves a wall either side of the gap', () => {
		const map = FactoryLogic.createTacticalMap();
		const wall = { ...createWall(2, 0, 2, 5), texture: 'brick' as MapWallTexture };
		map.items.push(wall);

		expect(TacticalMapLogic.destroyWallSegment(map, wall.id, 2)).toBe(true);
		const walls = map.items.filter(i => i.type === 'wall');
		expect(walls.map(w => [ w.pointA.y, w.pointB.y ])).toEqual([ [ 0, 2 ], [ 3, 5 ] ]);
		expect(walls[0].id).toBe(wall.id);
		expect(walls.every(w => (w.pointA.x === 2) && (w.pointB.x === 2) && (w.texture === 'brick'))).toBe(true);
		// Rubble in the gap
		expect(map.items.filter(i => i.type === 'sticker').map(i => [ i.kind, i.position ])).toEqual([ [ 'rubble', { x: 2, y: 2.5, z: 0 } ] ]);
	});

	test('a broken window leaves broken glass rather than rubble', () => {
		const map = FactoryLogic.createTacticalMap();
		const wall = { ...createWall(0, 3, 4, 3), texture: 'window' as MapWallTexture };
		map.items.push(wall);

		expect(TacticalMapLogic.destroyWallSegment(map, wall.id, 1)).toBe(true);
		expect(map.items.filter(i => i.type === 'sticker').map(i => [ i.kind, i.position ])).toEqual([ [ 'broken-glass', { x: 1.5, y: 3, z: 0 } ] ]);
	});

	test('the end of a wall leaves one piece, and a one-square wall goes completely', () => {
		const map = FactoryLogic.createTacticalMap();
		const long = createWall(0, 0, 3, 0);
		const short = createWall(0, 4, 1, 4);
		map.items.push(long, short);

		expect(TacticalMapLogic.destroyWallSegment(map, long.id, 0)).toBe(true);
		expect(TacticalMapLogic.destroyWallSegment(map, short.id, 0)).toBe(true);
		const walls = map.items.filter(i => i.type === 'wall');
		expect(walls.map(w => [ w.pointA.x, w.pointB.x ])).toEqual([ [ 1, 3 ] ]);
	});

	test('nothing happens off the end of a wall, or for a wall that isn\'t there', () => {
		const map = FactoryLogic.createTacticalMap();
		const wall = createWall(0, 0, 3, 0);
		map.items.push(wall);

		expect(TacticalMapLogic.destroyWallSegment(map, wall.id, 3)).toBe(false);
		expect(TacticalMapLogic.destroyWallSegment(map, wall.id, -1)).toBe(false);
		expect(TacticalMapLogic.destroyWallSegment(map, 'nothing', 0)).toBe(false);
		expect(map.items).toEqual([ wall ]);
	});
});

describe('TacticalMapLogic.getDistanceToSquare', () => {
	const mini = (width: number, z = 0): MapMini => ({ ...FactoryLogic.createMapMini(), position: { x: 5, y: 5, z: z }, dimensions: { width: width, height: width, depth: 1 } });
	const distance = (m: MapMini, x: number, y: number, z = 0) => TacticalMapLogic.getDistanceToSquare(m, m.position, { x: x, y: y, z: z });

	test('counts squares in a straight line, a diagonal counting as one', () => {
		expect(distance(mini(1), 5, 5)).toBe(0);
		expect(distance(mini(1), 8, 5)).toBe(3);
		expect(distance(mini(1), 2, 5)).toBe(3);
		expect(distance(mini(1), 8, 8)).toBe(3);
		expect(distance(mini(1), 6, 9)).toBe(4);
	});

	test('a bigger mini measures from its nearest square', () => {
		// A 2x2 mini covers 5-6 across and down
		expect(distance(mini(2), 6, 6)).toBe(0);
		expect(distance(mini(2), 7, 5)).toBe(1);
		expect(distance(mini(2), 4, 4)).toBe(1);
		expect(distance(mini(2), 9, 6)).toBe(3);
	});

	test('a mini flying above the floor is that much further away', () => {
		expect(distance(mini(1, 3), 5, 5)).toBe(3);
		expect(distance(mini(1, 3), 6, 5)).toBe(3);
		expect(distance(mini(1, 3), 10, 5)).toBe(5);
		// Measured from the square it's moved to, not where it stands
		expect(TacticalMapLogic.getDistanceToSquare(mini(1), { x: 0, y: 0 }, { x: 2, y: 0, z: 0 })).toBe(2);
	});
});

describe('TacticalMapLogic.getRoutes', () => {
	// A 10x10 floor, with the mini at 1,4
	const setup = (wall?: { ax: number, ay: number, bx: number, by: number }, size = 1) => {
		const map = FactoryLogic.createTacticalMap();
		map.items.push(texturedTile('flagstone', 0, 0, 10, 10));
		if (wall) {
			map.items.push({ ...FactoryLogic.createMapWall(), pointA: { x: wall.ax, y: wall.ay, z: 0 }, pointB: { x: wall.bx, y: wall.by, z: 0 }, blocksMovement: true });
		}
		const mini: MapMini = { ...FactoryLogic.createMapMini(), position: { x: 1, y: 4, z: 0 }, dimensions: { width: size, height: size, depth: 1 } };
		map.items.push(mini);
		const routes = TacticalMapLogic.getRoutes(map, mini, mini.position, TacticalMapLogic.getMapBoundaries(map)!);
		return { map: map, mini: mini, route: (x: number, y: number) => TacticalMapLogic.getRoute(routes, mini, { x: x, y: y, z: 0 }) };
	};

	test('on open floor, the route is as long as the straight line', () => {
		const { mini, route } = setup();
		const r = route(5, 6)!;
		expect(r.distance).toBe(TacticalMapLogic.getDistanceToSquare(mini, mini.position, { x: 5, y: 6, z: 0 }));
		expect(r.path[0]).toEqual({ x: 1, y: 4 });
		expect(r.path[r.path.length - 1]).toEqual({ x: 5, y: 6 });
		expect(r.path).toHaveLength(5);
		expect(route(1, 4)!.distance).toBe(0);
	});

	test('the route goes round the end of a wall, and every step is one a player could take', () => {
		// A wall between columns 4 and 5, from the top down to row 6
		const { map, mini, route } = setup({ ax: 5, ay: 0, bx: 5, by: 6 });
		const r = route(6, 1)!;
		// Down to row 6, across the gap, and back up: further than in a straight line
		expect(r.distance).toBeGreaterThan(TacticalMapLogic.getDistanceToSquare(mini, mini.position, { x: 6, y: 1, z: 0 }));
		expect(r.path.some(p => p.y === 6)).toBe(true);
		r.path.slice(1).forEach((p, n) => expect(TacticalMapLogic.canPlayerMoveMini(map, mini, r.path[n], p)).toBe(true));
	});

	test('there is no route through a wall with no way round, or off the floor', () => {
		const { route } = setup({ ax: 5, ay: 0, bx: 5, by: 10 });
		expect(route(7, 4)).toBeNull();
		expect(route(3, 4)!.distance).toBe(2);
		expect(route(12, 4)).toBeNull();
	});

	test('a bigger mini only needs to cover the square, and has to fit where it goes', () => {
		const { route } = setup(undefined, 2);
		// A 2x2 mini at 1,4 covers 1-2 across, 4-5 down
		expect(route(2, 5)!.distance).toBe(0);
		expect(route(4, 4)!.distance).toBe(2);
		// The bottom row is floor, but a 2x2 mini can't put its corner there
		expect(route(5, 9)!.path.slice(-1)[0].y).toBe(8);
	});
});

describe('putting encounters on maps', () => {
	const createEncounterWithHero = (heroID: string) => {
		const encounter = FactoryLogic.createEncounter();
		const hero = FactoryLogic.createHero();
		hero.id = heroID;
		encounter.heroes.push(hero);
		return encounter;
	};
	const heroMini = (heroID: string, encounterID: string, x = 0): MapMini => ({ ...FactoryLogic.createMapMini(), position: { x: x, y: 0, z: 0 }, content: { type: 'hero', encounterID: encounterID, id: heroID } });

	test('linkHeroMinis links minis put down outside any encounter, or for one that has gone, and no others', () => {
		const encounter = createEncounterWithHero('keth');
		encounter.heroes.push({ ...FactoryLogic.createHero(), id: 'bob' });
		encounter.heroes.push({ ...FactoryLogic.createHero(), id: 'ana' });
		const earlier = createEncounterWithHero('ana');
		const map = FactoryLogic.createTacticalMap();
		map.items.push(heroMini('keth', ''), heroMini('bob', 'finished'), heroMini('ana', earlier.id), heroMini('zed', ''));

		const linked = TacticalMapLogic.linkHeroMinis(map, encounter, [ earlier ])!;

		expect((linked.items as MapMini[]).map(m => m.content!.encounterID)).toEqual([ encounter.id, encounter.id, earlier.id, '' ]);
		expect((map.items as MapMini[])[0].content!.encounterID).toBe('');
	});

	test('linkHeroMinis returns null when there is nothing to link', () => {
		const encounter = createEncounterWithHero('keth');
		const map = FactoryLogic.createTacticalMap();
		map.items.push(heroMini('keth', encounter.id));

		expect(TacticalMapLogic.linkHeroMinis(map, encounter, [ encounter ])).toBeNull();
	});

	test('placeEncounter keeps heroes already on the map where they are, and scatters everyone else', () => {
		const encounter = createEncounterWithHero('keth');
		encounter.heroes.push({ ...FactoryLogic.createHero(), id: 'bob' });
		const goblin = { ...MonsterData.angulotl.monsters[0], id: 'goblin' };
		encounter.groups.push({ ...FactoryLogic.createEncounterGroup(), slots: [ { ...FactoryLogic.createEncounterSlot('g'), monsters: [ goblin ] } ] });
		const map = FactoryLogic.createTacticalMap();
		map.items.push(texturedTile('grass', 0, 0, 10, 10), heroMini('keth', '', 3));

		const placed = TacticalMapLogic.placeEncounter(map, encounter, [])!;
		const minis = placed.items.filter(i => i.type === 'mini');

		expect(minis.map(m => m.content!.id).sort()).toEqual([ 'bob', 'goblin', 'keth' ]);
		expect(minis.every(m => m.content!.encounterID === encounter.id)).toBe(true);
		expect(minis.find(m => m.content!.id === 'keth')!.position.x).toBe(3);
	});

	test('placeEncounter keeps the heroes together, next to any already on the map', () => {
		for (let run = 0; run < 20; ++run) {
			const encounter = createEncounterWithHero('a');
			[ 'b', 'c', 'd' ].forEach(id => encounter.heroes.push({ ...FactoryLogic.createHero(), id: id }));
			const map = FactoryLogic.createTacticalMap();
			map.items.push(texturedTile('grass', 0, 0, 30, 30), heroMini('a', '', 15));

			const placed = TacticalMapLogic.placeEncounter(map, encounter, [])!;
			const heroes = placed.items.filter(i => i.type === 'mini').map(m => m.position);

			expect(heroes).toHaveLength(4);
			// Each hero is within a square of another
			heroes.forEach(p => {
				expect(heroes.some(q => (q !== p) && (Math.abs(q.x - p.x) <= 2) && (Math.abs(q.y - p.y) <= 2))).toBe(true);
			});
			// And they're all close to the one already there
			heroes.forEach(p => expect(Math.max(Math.abs(p.x - 15), Math.abs(p.y))).toBeLessThanOrEqual(6));
		}
	});

	test('placeEncounter returns null when everyone is already on the map', () => {
		const encounter = createEncounterWithHero('keth');
		const map = FactoryLogic.createTacticalMap();
		map.items.push(texturedTile('grass', 0, 0, 10, 10), heroMini('keth', encounter.id));

		expect(TacticalMapLogic.placeEncounter(map, encounter, [ encounter ])).toBeNull();
	});

	test('getListHeroes gives the list heroes that minis outside any encounter stand for', () => {
		const encounter = createEncounterWithHero('keth');
		const keth = { ...FactoryLogic.createHero(), id: 'keth' };
		const bob = { ...FactoryLogic.createHero(), id: 'bob' };
		const ana = { ...FactoryLogic.createHero(), id: 'ana' };
		const map = FactoryLogic.createTacticalMap();
		map.items.push(heroMini('keth', encounter.id), heroMini('bob', ''));

		expect(TacticalMapLogic.getListHeroes(map, [ encounter ], [ keth, bob, ana ]).map(h => h.id)).toEqual([ 'bob' ]);
	});
});

describe('shaped tiles', () => {
	// A 3x3 room with its top left corner cut off on the diagonal, from (0, 1) to (1, 0): that corner square is only half inside
	const chamfered = () => {
		const tile = texturedTile('flagstone', 0, 0, 3, 3);
		tile.shape = { points: [ { x: 1, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 3 }, { x: 0, y: 3 }, { x: 0, y: 1 } ] };
		return tile;
	};

	test('a square is part of the tile only if more than half of it is inside the outline', () => {
		const tile = chamfered();
		expect(TacticalMapLogic.getTileSquares(tile)).toHaveLength(8);
		expect(TacticalMapLogic.tileCoversSquare(tile, 0, 0)).toBe(false);
		expect(TacticalMapLogic.tileCoversSquare(tile, 1, 0)).toBe(true);
		expect(TacticalMapLogic.tileCoversSquare(tile, 0, 1)).toBe(true);

		// Cut a little further in, and the corner square is mostly outside; cut less, and it's mostly inside
		tile.shape = { points: [ { x: 1.2, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 3 }, { x: 0, y: 3 }, { x: 0, y: 1.2 } ] };
		expect(TacticalMapLogic.tileCoversSquare(tile, 0, 0)).toBe(false);
		tile.shape = { points: [ { x: 0.8, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 3 }, { x: 0, y: 3 }, { x: 0, y: 0.8 } ] };
		expect(TacticalMapLogic.tileCoversSquare(tile, 0, 0)).toBe(true);
	});

	test('a curve bulges towards its control point', () => {
		const tile = texturedTile('flagstone', 0, 0, 2, 2);
		// Straight, the diagonal from (2, 0) to (0, 2) leaves only the top left square more than half inside;
		// curving out towards (2, 2), it takes in the squares either side of it too
		tile.shape = { points: [ { x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 2 } ] };
		expect(TacticalMapLogic.getTileSquares(tile)).toHaveLength(1);
		tile.shape = { points: [ { x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 2, control: { x: 2, y: 2 } } ] };
		expect(TacticalMapLogic.getTileSquares(tile)).toEqual([ { x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 0 } ]);
	});

	test('only the squares the tile covers can be moved onto, or count towards its size', () => {
		const map = FactoryLogic.createTacticalMap();
		map.items.push(chamfered());
		const mini = { ...FactoryLogic.createMapMini(), position: { x: 1, y: 1, z: 0 }, dimensions: { width: 1, height: 1, depth: 1 } };
		map.items.push(mini);
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini, mini.position, { x: 0, y: 0 })).toBe(false);
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini, mini.position, { x: 0, y: 1 })).toBe(true);
		expect(TacticalMapLogic.itemsAt(map, 0, 0).some(i => i.type === 'tile')).toBe(false);
		expect(TacticalMapLogic.getMapSize(map)).toBe(8);
	});

	test('a shaped tile turns with the map', () => {
		const map = FactoryLogic.createTacticalMap();
		const tile = chamfered();
		map.items.push(tile);
		TacticalMapLogic.rotateMap(map);
		// A quarter turn clockwise: the tile now runs from x = -2 to x = 0, and the cut corner is at its top right
		expect(tile.position).toEqual({ x: -2, y: 0, z: 0 });
		expect(TacticalMapLogic.getTileSquares(tile)).toHaveLength(8);
		expect(TacticalMapLogic.tileCoversSquare(tile, 0, 0)).toBe(false);
		expect(TacticalMapLogic.tileCoversSquare(tile, -2, 0)).toBe(true);
	});

	test('its outline stretches when it is resized', () => {
		const shape = TacticalMapLogic.resizeShape(chamfered().shape!, 3, 3, 6, 3);
		expect(shape.points[0]).toEqual({ x: 2, y: 0 });
		expect(shape.points[1]).toEqual({ x: 6, y: 0 });
	});

	test('its walls run round the squares it covers, not its outline', () => {
		const map = FactoryLogic.createTacticalMap();
		map.items.push(chamfered());
		TacticalMapLogic.addWalls(map, true, false);
		const walls = map.items.filter(i => i.type === 'wall');
		// The eight squares have twelve edges on the outside
		expect(walls.reduce((total, w) => total + TacticalMapLogic.getWallLength(w), 0)).toBe(12);
		expect(walls.some(w => (w.pointA.y === 1) && (w.pointB.y === 1) && (Math.min(w.pointA.x, w.pointB.x) === 0))).toBe(true);
		expect(walls.some(w => (w.pointA.x === 1) && (w.pointB.x === 1) && (Math.min(w.pointA.y, w.pointB.y) === 0))).toBe(true);
	});

	test('it can\'t be knocked apart', () => {
		expect(TacticalMapLogic.canDestroyTile(chamfered())).toBe(false);
	});
});

describe('curved walls', () => {
	// A wall rounding off the top left corner of a room: from (0, 2) to (2, 0), bending towards the corner (0, 0)
	const rounded = () => {
		const wall = FactoryLogic.createMapWall();
		wall.pointA = { x: 0, y: 2, z: 0 };
		wall.pointB = { x: 2, y: 0, z: 0 };
		wall.control = { x: 0, y: 0 };
		return wall;
	};
	const edgeKeys = (edges: { a: { x: number, y: number }, b: { x: number, y: number } }[]) => edges
		.map(e => `${Math.min(e.a.x, e.b.x)},${Math.min(e.a.y, e.b.y)}-${Math.max(e.a.x, e.b.x)},${Math.max(e.a.y, e.b.y)}`)
		.sort();

	test('it blocks the grid edges that step along beside it', () => {
		// The corner square is mostly outside the curve; the steps go round it
		expect(edgeKeys(TacticalMapLogic.getWallEdges(rounded()))).toEqual([ '0,1-0,2', '0,1-1,1', '1,0-1,1', '1,0-2,0' ]);
	});

	test('a straight wall at an angle steps too', () => {
		const wall = FactoryLogic.createMapWall();
		wall.pointA = { x: 0, y: 0, z: 0 };
		wall.pointB = { x: 2, y: 2, z: 0 };
		const edges = TacticalMapLogic.getWallEdges(wall);
		// Four unit edges make a staircase from one end to the other
		expect(edges).toHaveLength(4);
		expect(edges.every(e => (e.a.x === e.b.x) || (e.a.y === e.b.y))).toBe(true);
	});

	const bulgingWall = () => {
		const wall = FactoryLogic.createMapWall();
		wall.pointA = { x: 0, y: 3, z: 0 };
		wall.pointB = { x: 4, y: 3, z: 0 };
		// Bulges up by one square at its middle
		wall.control = { x: 2, y: 1 };
		return wall;
	};

	test('a wall along a grid line without a control point is just that line', () => {
		const wall = bulgingWall();
		delete wall.control;
		expect(TacticalMapLogic.isSteppedWall(wall)).toBe(false);
		expect(TacticalMapLogic.getWallEdges(wall)).toEqual([ { a: wall.pointA, b: wall.pointB } ]);
		expect(TacticalMapLogic.getWallPath(wall)).toHaveLength(2);
	});

	test('a wall along a grid line can bulge, blocking the outline of the squares mostly inside the bulge', () => {
		const wall = bulgingWall();
		expect(TacticalMapLogic.isSteppedWall(wall)).toBe(true);
		expect(TacticalMapLogic.getWallPath(wall).length).toBeGreaterThan(2);
		// The middle two squares of the row above are mostly inside; the end ones aren't
		expect(edgeKeys(TacticalMapLogic.getWallEdges(wall))).toEqual(edgeKeys([
			{ a: { x: 0, y: 3 }, b: { x: 1, y: 3 } },
			{ a: { x: 1, y: 3 }, b: { x: 1, y: 2 } },
			{ a: { x: 1, y: 2 }, b: { x: 2, y: 2 } },
			{ a: { x: 2, y: 2 }, b: { x: 3, y: 2 } },
			{ a: { x: 3, y: 2 }, b: { x: 3, y: 3 } },
			{ a: { x: 3, y: 3 }, b: { x: 4, y: 3 } }
		]));
	});

	test('a bulge that is turned the other way blocks the mirror image', () => {
		const wall = bulgingWall();
		TacticalMapLogic.flipWallCurve(wall);
		expect(wall.control).toEqual({ x: 2, y: 5 });
		expect(edgeKeys(TacticalMapLogic.getWallEdges(wall))).toEqual(edgeKeys([
			{ a: { x: 0, y: 3 }, b: { x: 1, y: 3 } },
			{ a: { x: 1, y: 3 }, b: { x: 1, y: 4 } },
			{ a: { x: 1, y: 4 }, b: { x: 3, y: 4 } },
			{ a: { x: 3, y: 4 }, b: { x: 3, y: 3 } },
			{ a: { x: 3, y: 3 }, b: { x: 4, y: 3 } }
		].flatMap(e => e.a.x + 2 === e.b.x ? [ { a: e.a, b: { x: e.a.x + 1, y: e.a.y } }, { a: { x: e.a.x + 1, y: e.a.y }, b: e.b } ] : [ e ])));
	});

	test('an upright wall bulges the same way, turned', () => {
		const map = FactoryLogic.createTacticalMap();
		const wall = bulgingWall();
		map.items.push(wall);
		const before = TacticalMapLogic.getWallEdges(wall).length;
		TacticalMapLogic.rotateMap(map);
		expect(wall.pointA.x).toBe(wall.pointB.x);
		expect(TacticalMapLogic.isSteppedWall(wall)).toBe(true);
		expect(TacticalMapLogic.getWallEdges(wall)).toHaveLength(before);
	});

	test('curving a wall along a grid line bulges it from its middle, by a quarter of its length, and can be straightened', () => {
		const wall = bulgingWall();
		delete wall.control;
		TacticalMapLogic.setWallCurved(wall, true);
		expect(wall.control).toEqual({ x: 2, y: 1 });
		TacticalMapLogic.setWallCurved(wall, false);
		expect(wall.control).toBeUndefined();
	});

	test('a bulging wall\'s handle stays between its ends, and bulges by no more than half its length', () => {
		const wall = bulgingWall();
		expect(TacticalMapLogic.snapWallControl(wall, 9, -9)).toEqual({ x: 4, y: -1 });
		expect(TacticalMapLogic.snapWallControl(wall, 1.3, 4.8)).toEqual({ x: 1.5, y: 5 });
	});

	test('a bulging wall can\'t have pieces knocked out of it', () => {
		const map = FactoryLogic.createTacticalMap();
		const wall = bulgingWall();
		map.items.push(wall);
		expect(TacticalMapLogic.destroyWallSegment(map, wall.id, 1)).toBe(false);
	});

	test('it stops movement along its steps, and nowhere else', () => {
		const map = FactoryLogic.createTacticalMap();
		map.items.push(texturedTile('flagstone', 0, 0, 3, 3), rounded());
		const mini = { ...FactoryLogic.createMapMini(), position: { x: 1, y: 1, z: 0 }, dimensions: { width: 1, height: 1, depth: 1 } };
		map.items.push(mini);
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini, mini.position, { x: 0, y: 0 })).toBe(false);
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini, mini.position, { x: 0, y: 1 })).toBe(true);
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini, mini.position, { x: 1, y: 0 })).toBe(true);
		expect(TacticalMapLogic.canPlayerMoveMini(map, mini, mini.position, { x: 2, y: 2 })).toBe(true);
	});

	test('it hides what is behind its steps', () => {
		const map = FactoryLogic.createTacticalMap();
		map.items.push(texturedTile('flagstone', 0, 0, 3, 3), rounded());
		const mini = { ...FactoryLogic.createMapMini(), position: { x: 2, y: 2, z: 0 }, dimensions: { width: 1, height: 1, depth: 1 } };
		map.items.push(mini);
		const visible = TacticalMapLogic.getVisibleSquares(map, mini, TacticalMapLogic.getMapBoundaries(map)!);
		expect(visible.has('0,0')).toBe(false);
		expect(visible.has('1,1')).toBe(true);
	});

	test('it turns with the map, and still blocks the same steps', () => {
		const map = FactoryLogic.createTacticalMap();
		const wall = rounded();
		map.items.push(wall);
		TacticalMapLogic.rotateMap(map);
		// A quarter turn clockwise takes the grid corner (x, y) to (1 - y, x)
		expect(wall.pointA).toEqual({ x: -1, y: 0, z: 0 });
		expect(wall.pointB).toEqual({ x: 1, y: 2, z: 0 });
		expect(wall.control).toEqual({ x: 1, y: 0 });
		expect(edgeKeys(TacticalMapLogic.getWallEdges(wall))).toEqual([ '-1,0-0,0', '0,0-0,1', '0,1-1,1', '1,1-1,2' ]);
	});

	test('it can\'t have a piece knocked out of it', () => {
		const map = FactoryLogic.createTacticalMap();
		const wall = rounded();
		map.items.push(wall);
		expect(TacticalMapLogic.destroyWallSegment(map, wall.id, 0)).toBe(false);
	});
});

describe('drawing shaped tiles', () => {
	const outline = (...points: [ number, number ][]) => ({ points: points.map(([ x, y ]) => ({ x: x, y: y })) });

	test('an outline needs three corners and something inside it', () => {
		expect(TacticalMapLogic.isValidOutline(outline([ 0, 0 ], [ 2, 0 ]))).toBe(false);
		expect(TacticalMapLogic.isValidOutline(outline([ 0, 0 ], [ 1, 1 ], [ 2, 2 ]))).toBe(false);
		expect(TacticalMapLogic.isValidOutline(outline([ 0, 0 ], [ 2, 0 ], [ 0, 2 ]))).toBe(true);
	});

	test('a tile fits the squares its outline spans, wherever it\'s drawn', () => {
		const tile = FactoryLogic.createMapTile();
		TacticalMapLogic.setTileOutline(tile, outline([ 3, 5 ], [ 7, 5 ], [ 3, 8 ]));
		expect(tile.position).toMatchObject({ x: 3, y: 5 });
		expect(tile.dimensions).toMatchObject({ width: 4, height: 3 });
		expect(tile.shape!.points).toEqual([ { x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 3 } ]);
		expect(TacticalMapLogic.tileCoversSquare(tile, 3, 5)).toBe(true);
		expect(TacticalMapLogic.tileCoversSquare(tile, 6, 7)).toBe(false);
	});

	test('a curve bulging past the corners makes the tile bigger', () => {
		const tile = FactoryLogic.createMapTile();
		const o = outline([ 0, 0 ], [ 4, 0 ], [ 4, 2 ], [ 0, 2 ]);
		// The bottom side bows down, halfway to a control point 4 below it: 2 squares
		o.points[3] = { x: 0, y: 2, control: { x: 2, y: 6 } } as typeof o.points[number];
		TacticalMapLogic.setTileOutline(tile, o);
		expect(tile.dimensions).toMatchObject({ width: 4, height: 4 });
		expect(TacticalMapLogic.tileCoversSquare(tile, 1, 3)).toBe(true);
	});

	test('an outline that\'s just a rectangle makes a plain tile', () => {
		const tile = FactoryLogic.createMapTile();
		TacticalMapLogic.setTileOutline(tile, outline([ 1, 1 ], [ 1, 3 ], [ 4, 3 ], [ 4, 1 ]));
		expect(tile.shape).toBeUndefined();
		expect(tile.position).toMatchObject({ x: 1, y: 1 });
		expect(tile.dimensions).toMatchObject({ width: 3, height: 2 });
	});

	test('a plain tile\'s outline is its rectangle, and a shaped tile\'s is its shape moved to where it is', () => {
		const tile = FactoryLogic.createMapTile();
		tile.position = { x: 2, y: 3, z: 0 };
		tile.dimensions = { width: 2, height: 1, depth: 1 };
		expect(TacticalMapLogic.getTileOutline(tile).points).toEqual([ { x: 2, y: 3 }, { x: 4, y: 3 }, { x: 4, y: 4 }, { x: 2, y: 4 } ]);

		const shaped = FactoryLogic.createMapTile();
		const drawn = outline([ 5, 5 ], [ 8, 5 ], [ 5, 7 ]);
		TacticalMapLogic.setTileOutline(shaped, drawn);
		expect(TacticalMapLogic.getTileOutline(shaped)).toEqual(drawn);
	});
});

describe('drawing curved walls', () => {
	const wall = (ax: number, ay: number, bx: number, by: number) => {
		const w = FactoryLogic.createMapWall();
		w.pointA = { x: ax, y: ay, z: 0 };
		w.pointB = { x: bx, y: by, z: 0 };
		return w;
	};

	test('a wall at an angle curves towards the corner level with its first end', () => {
		const w = wall(0, 2, 2, 0);
		TacticalMapLogic.setWallCurved(w, true);
		expect(w.control).toEqual({ x: 2, y: 2 });
		TacticalMapLogic.setWallCurved(w, false);
		expect(w.control).toBeUndefined();
	});

	test('an upright wall along a grid line curves out to the left', () => {
		const w = wall(2, 0, 2, 3);
		TacticalMapLogic.setWallCurved(w, true);
		expect(w.control).toEqual({ x: 0.5, y: 1.5 });
	});

	test('a curve keeps its bend when it\'s set curved again', () => {
		const w = wall(0, 2, 2, 0);
		w.control = { x: 0, y: 0 };
		TacticalMapLogic.setWallCurved(w, true);
		expect(w.control).toEqual({ x: 0, y: 0 });
	});

	test('flipping a curve bends it the other way, and flipping it back restores it', () => {
		const w = wall(0, 2, 2, 0);
		TacticalMapLogic.setWallCurved(w, true);
		const before = TacticalMapLogic.getWallEdges(w).map(e => `${e.a.x},${e.a.y}-${e.b.x},${e.b.y}`).sort();
		TacticalMapLogic.flipWallCurve(w);
		expect(w.control).toEqual({ x: 0, y: 0 });
		expect(TacticalMapLogic.getWallEdges(w).map(e => `${e.a.x},${e.a.y}-${e.b.x},${e.b.y}`).sort()).not.toEqual(before);
		TacticalMapLogic.flipWallCurve(w);
		expect(TacticalMapLogic.getWallEdges(w).map(e => `${e.a.x},${e.a.y}-${e.b.x},${e.b.y}`).sort()).toEqual(before);
	});

	test('a dragged handle snaps to half squares within the wall\'s rectangle', () => {
		const w = wall(1, 4, 5, 1);
		expect(TacticalMapLogic.snapWallControl(w, 2.3, 2.8)).toEqual({ x: 2.5, y: 3 });
		expect(TacticalMapLogic.snapWallControl(w, -3, 9)).toEqual({ x: 1, y: 4 });
		expect(TacticalMapLogic.snapWallControl(w, 7.2, -1)).toEqual({ x: 5, y: 1 });
	});
});
