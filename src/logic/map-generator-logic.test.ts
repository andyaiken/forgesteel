import { MapFurniture, MapTile } from '@/models/tactical-map';
import { MapGeneratorLogic, MapGeneratorType, WildernessSetting } from '@/logic/map-generator-logic';
import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { TacticalMapLogic } from '@/logic/tactical-map-logic';

const generate = (type: MapGeneratorType, size: number, variant?: string) => {
	const map = FactoryLogic.createTacticalMap();
	MapGeneratorLogic.generate(type, size, map, variant);
	return map;
};

const footprint = (f: MapFurniture) => {
	const cells: string[] = [];
	for (let x = f.position.x; x < f.position.x + f.dimensions.width; ++x) {
		for (let y = f.position.y; y < f.position.y + f.dimensions.height; ++y) {
			cells.push(`${x},${y}`);
		}
	}
	return cells;
};

const newTypes: MapGeneratorType[] = [ 'building', 'streets', 'harbour', 'sewers', 'temple', 'graveyard', 'war-camp', 'ship', 'mine', 'fortress', 'ruins', 'farmstead', 'wilderness', 'starship' ];

describe('MapGeneratorLogic', () => {
	test('every generator is listed once', () => {
		const types = MapGeneratorLogic.generators.map(g => g.type);
		expect(new Set(types).size).toBe(types.length);
		expect(types).toEqual(expect.arrayContaining([ 'dungeon', 'cavern', ...newTypes ]));
	});

	describe.each(newTypes)('%s', type => {
		test.each([ 1, 3, 6, 10 ])('size %i makes a map with no blocking furniture overlapping', size => {
			for (let run = 0; run < 10; ++run) {
				const map = generate(type, size);

				expect(map.items.filter(i => i.type === 'tile').length).toBeGreaterThan(0);

				const blocking = map.items.filter(i => i.type === 'furniture').filter(f => f.blocksMovement);
				const cells = blocking.flatMap(footprint);
				expect(new Set(cells).size).toBe(cells.length);

				// Walls run along grid lines, or (curved) between grid corners, and either way block only grid edges
				map.items.filter(i => i.type === 'wall').forEach(wall => {
					if (TacticalMapLogic.isSteppedWall(wall)) {
						[ wall.pointA.x, wall.pointA.y, wall.pointB.x, wall.pointB.y ].forEach(n => expect(Number.isInteger(n)).toBe(true));
					} else {
						expect([ 'vertical', 'horizontal' ]).toContain(TacticalMapLogic.getWallOrientation(wall));
						expect(TacticalMapLogic.getWallLength(wall)).toBeGreaterThan(0);
					}
					const edges = TacticalMapLogic.getWallEdges(wall);
					expect(edges.length).toBeGreaterThan(0);
					edges.forEach(e => {
						expect((e.a.x === e.b.x) || (e.a.y === e.b.y)).toBe(true);
						[ e.a.x, e.a.y, e.b.x, e.b.y ].forEach(n => expect(Number.isInteger(n)).toBe(true));
					});
				});
			}
		});
	});

	test.each([ 'building', 'streets', 'harbour', 'temple', 'graveyard', 'war-camp', 'fortress', 'farmstead', 'starship' ] as MapGeneratorType[])('%s has doors, and no furniture in a doorway', type => {
		for (let run = 0; run < 10; ++run) {
			const map = generate(type, 5);
			const doors = map.items.filter(i => i.type === 'wall').filter(w => TacticalMapLogic.isDoor(w.texture));
			expect(doors.length).toBeGreaterThan(0);

			// The squares either side of each door are clear
			const blocked = new Set(map.items.filter(i => i.type === 'furniture').filter(f => f.blocksMovement).flatMap(footprint));
			doors.forEach(door => {
				const sides = TacticalMapLogic.getWallOrientation(door) === 'horizontal'
					? [ `${door.pointA.x},${door.pointA.y - 1}`, `${door.pointA.x},${door.pointA.y}` ]
					: [ `${door.pointA.x - 1},${door.pointA.y}`, `${door.pointA.x},${door.pointA.y}` ];
				sides.forEach(cell => expect(blocked.has(cell)).toBe(false));
			});
		}
	});

	test('caverns grow crystals on open floor, without overlapping or blocking passages', () => {
		for (let i = 0; i < 10; ++i) {
			const map = FactoryLogic.createTacticalMap();
			MapGeneratorLogic.generate('cavern', 3, map);
			const floor = new Set<string>();
			map.items.filter(i => i.type === 'tile').forEach(t => {
				for (let x = t.position.x; x < t.position.x + t.dimensions.width; ++x) {
					for (let y = t.position.y; y < t.position.y + t.dimensions.height; ++y) {
						floor.add(`${x},${y}`);
					}
				}
			});
			const crystals = map.items.filter(i => i.type === 'furniture').filter(f => (f as MapFurniture).kind === 'crystal');
			expect(crystals.length).toBeGreaterThan(0);
			// One colour per cavern
			expect(new Set(crystals.map(c => (c as MapFurniture).color)).size).toBe(1);
			const covered = new Set<string>();
			crystals.forEach(c => {
				for (let x = c.position.x - 1; x <= c.position.x + c.dimensions.width; ++x) {
					for (let y = c.position.y - 1; y <= c.position.y + c.dimensions.height; ++y) {
						// Every crystal, and the ring of squares around it, is on the cave floor
						expect(floor.has(`${x},${y}`)).toBe(true);
					}
				}
				for (let x = c.position.x; x < c.position.x + c.dimensions.width; ++x) {
					for (let y = c.position.y; y < c.position.y + c.dimensions.height; ++y) {
						expect(covered.has(`${x},${y}`)).toBe(false);
						covered.add(`${x},${y}`);
					}
				}
			});
		}
	});

	test('a graveyard has a mausoleum, graves and at least one open grave', () => {
		for (let i = 0; i < 10; ++i) {
			const map = generate('graveyard', 3);
			const kinds = map.items.filter(i => i.type === 'furniture').map(f => (f as MapFurniture).kind);
			expect(kinds).toContain('gravestone');
			expect(kinds).toContain('coffin');
			expect(kinds).toContain('stairs');
			expect(map.items.some(i => (i.type === 'wall') && (i.texture === 'iron-fence'))).toBe(true);
		}
	});

	test('a war camp has a command tent inside a palisade', () => {
		const map = generate('war-camp', 4);
		const furniture = map.items.filter(i => i.type === 'furniture') as MapFurniture[];
		expect(furniture.filter(f => f.notes === 'Command tent')).toHaveLength(1);
		expect(furniture.filter(f => f.kind === 'tent').length).toBeGreaterThan(3);
		expect(map.items.some(i => (i.type === 'wall') && (i.texture === 'palisade'))).toBe(true);
	});

	test('a ship has the wheel, masts and cannon, and grows with its size', () => {
		const small = generate('ship', 1);
		const large = generate('ship', 8);
		const count = (m: typeof small, kind: string) => m.items.filter(i => i.type === 'furniture').filter(f => (f as MapFurniture).kind === kind).length;
		expect(count(small, 'ships-wheel')).toBe(1);
		expect(count(small, 'mast')).toBeGreaterThanOrEqual(2);
		expect(count(large, 'cannon')).toBeGreaterThan(count(small, 'cannon'));
		expect(small.items.filter(i => i.type === 'wall').every(w => w.texture === 'railing')).toBe(true);
	});

	test('a ship\'s hull curves to a bow, and its deck and railing keep to the grid', () => {
		for (let size = 1; size <= 8; ++size) {
			const map = generate('ship', size);
			const tiles = map.items.filter(i => i.type === 'tile');
			const decks = tiles.filter(t => (t.notes === 'Main deck') || (t.notes === 'Quarterdeck (raised)'));
			expect(decks).toHaveLength(2);
			expect(decks.every(t => !!t.shape)).toBe(true);
			const onDeck = (x: number, y: number) => decks.some(t => TacticalMapLogic.tileCoversSquare(t, x, y));

			// The bow narrows to a point
			const main = decks.find(t => t.notes === 'Main deck')!;
			const across = (x: number) => [ 0, 1, 2, 3, 4, 5, 6, 7 ].filter(y => onDeck(x, y)).length;
			const bowEnd = main.position.x + main.dimensions.width - 1;
			expect(across(bowEnd)).toBeLessThan(across(main.position.x + 2));
			expect(across(bowEnd - 3)).toBeLessThan(8);

			// Everything on deck stands on deck squares
			map.items.filter(i => i.type === 'furniture').forEach(f => {
				const item = f as MapFurniture;
				footprint(item).forEach(k => {
					const [ x, y ] = k.split(',').map(n => parseInt(n));
					expect(onDeck(x, y)).toBe(true);
				});
			});

			// Every grid edge the railing blocks has deck on one side and sea on the other, or divides the quarterdeck from the main deck
			const walls = map.items.filter(i => i.type === 'wall');
			expect(walls.some(w => !!w.control)).toBe(true);
			const blocked = new Set<string>();
			walls.flatMap(w => TacticalMapLogic.getWallEdges(w)).forEach(e => {
				const horizontal = e.a.y === e.b.y;
				const from = horizontal ? Math.min(e.a.x, e.b.x) : Math.min(e.a.y, e.b.y);
				const to = horizontal ? Math.max(e.a.x, e.b.x) : Math.max(e.a.y, e.b.y);
				for (let n = from; n < to; ++n) {
					blocked.add(horizontal ? `h:${n},${e.a.y}` : `v:${e.a.x},${n}`);
					const sides = horizontal ? [ { x: n, y: e.a.y - 1 }, { x: n, y: e.a.y } ] : [ { x: e.a.x - 1, y: n }, { x: e.a.x, y: n } ];
					const deckSides = sides.filter(c => onDeck(c.x, c.y)).length;
					expect((deckSides === 1) || (!horizontal && (e.a.x === 4))).toBe(true);
				}
			});

			// And the railing goes all the way round: every edge between deck and sea is blocked
			decks.flatMap(t => TacticalMapLogic.getTileSquares(t)).forEach(sq => {
				[
					{ edge: `h:${sq.x},${sq.y}`, x: sq.x, y: sq.y - 1 },
					{ edge: `h:${sq.x},${sq.y + 1}`, x: sq.x, y: sq.y + 1 },
					{ edge: `v:${sq.x},${sq.y}`, x: sq.x - 1, y: sq.y },
					{ edge: `v:${sq.x + 1},${sq.y}`, x: sq.x + 1, y: sq.y }
				]
					.filter(n => !onDeck(n.x, n.y))
					.forEach(n => expect(blocked.has(n.edge)).toBe(true));
			});
		}
	});

	// For each map: which tiles are its building (or cave); which are solid rock within it; and which are open ground beside it,
	// which needn't be walled off from it (the way into a mine)
	const curvedMaps: { type: MapGeneratorType, inside: (t: MapTile, n: number) => boolean, solid?: string[], open?: string[] }[] = [
		// The ground, sea or space everything stands on, the path up to the door, and a ship's rowing boat are outside
		...([ 'ship', 'starship', 'fortress', 'temple' ] as MapGeneratorType[]).map(type => ({ type: type, inside: (t: MapTile, n: number) => (n > 0) && ![ '', 'Approach', 'Rowing boat' ].includes(t.notes) })),
		{ type: 'cavern', inside: t => t.notes !== 'Rock pillar', solid: [ 'Rock pillar' ] },
		{ type: 'mine', inside: t => t.notes !== 'Mine entrance', open: [ 'Mine entrance' ] }
	];

	test('a house\'s hall may have a bay window bowing out of it, and a temple an apse with the altar in it', () => {
		let bays = 0;
		let apses = 0;
		for (let run = 0; run < 30; ++run) {
			const house = generate('building', 4);
			const bay = house.items.filter(i => i.type === 'wall').find(w => !!w.control);
			if (bay) {
				bays += 1;
				expect(bay.texture).toBe('window');
				// It bows out from a grid line, and the hall's floor goes out past that line with it
				expect(bay.pointA.y).toBe(bay.pointB.y);
				const hall = house.items.filter(i => i.type === 'tile').find(t => !!t.shape)!;
				const rows = TacticalMapLogic.getTileSquares(hall).map(sq => sq.y);
				expect(rows.some(y => y < bay.pointA.y)).toBe(true);
				expect(rows.some(y => y >= bay.pointA.y)).toBe(true);
			}

			const temple = generate('temple', 4);
			const nave = temple.items.filter(i => i.type === 'tile').find(t => (t.notes === 'Nave') && !!t.shape);
			if (nave) {
				apses += 1;
				const altar = temple.items.filter(i => i.type === 'furniture').find(f => f.notes === 'High altar')!;
				expect(altar.position.y).toBeLessThan(nave.position.y + (nave.dimensions.width / 2));
				expect(TacticalMapLogic.tileCoversSquare(nave, altar.position.x, altar.position.y)).toBe(true);
			}
		}
		expect(bays).toBeGreaterThan(0);
		expect(apses).toBeGreaterThan(0);
	});

	describe.each(curvedMaps)('$type: curves keep to the grid', ({ type, inside: isPart, solid = [], open = [] }) => {
		const layout = (map: ReturnType<typeof generate>) => {
			const tiles = map.items.filter(i => i.type === 'tile');
			const inside = tiles.filter(isPart);
			const covers = (names: string[], x: number, y: number) => tiles.filter(t => names.includes(t.notes)).some(t => TacticalMapLogic.tileCoversSquare(t, x, y));
			const isInside = (x: number, y: number) => (inside.some(t => TacticalMapLogic.tileCoversSquare(t, x, y)) && !covers(solid, x, y)) || covers(open, x, y);
			const blocked = new Set<string>();
			map.items.filter(i => i.type === 'wall').flatMap(w => TacticalMapLogic.getWallEdges(w)).forEach(e => {
				const horizontal = e.a.y === e.b.y;
				const from = horizontal ? Math.min(e.a.x, e.b.x) : Math.min(e.a.y, e.b.y);
				const to = horizontal ? Math.max(e.a.x, e.b.x) : Math.max(e.a.y, e.b.y);
				for (let n = from; n < to; ++n) {
					blocked.add(horizontal ? `h:${n},${e.a.y}` : `v:${e.a.x},${n}`);
				}
			});
			return { tiles, inside, isInside, blocked };
		};

		test('it has curved walls, which run between grid corners', () => {
			for (let run = 0; run < 5; ++run) {
				const map = generate(type, 4);
				const curved = map.items.filter(i => i.type === 'wall').filter(w => !!w.control);
				expect(curved.length).toBeGreaterThan(0);
				curved.forEach(w => [ w.pointA.x, w.pointA.y, w.pointB.x, w.pointB.y ].forEach(n => expect(Number.isInteger(n)).toBe(true)));
				expect(map.items.filter(i => i.type === 'tile').some(t => !!t.shape)).toBe(true);
			}
		});

		test('every edge between the building and the outside is walled', () => {
			for (let run = 0; run < 5; ++run) {
				const map = generate(type, 4);
				const { inside, isInside, blocked } = layout(map);
				inside.flatMap(t => TacticalMapLogic.getTileSquares(t)).filter(sq => isInside(sq.x, sq.y)).forEach(sq => {
					[
						{ edge: `h:${sq.x},${sq.y}`, x: sq.x, y: sq.y - 1 },
						{ edge: `h:${sq.x},${sq.y + 1}`, x: sq.x, y: sq.y + 1 },
						{ edge: `v:${sq.x},${sq.y}`, x: sq.x - 1, y: sq.y },
						{ edge: `v:${sq.x + 1},${sq.y}`, x: sq.x + 1, y: sq.y }
					]
						.filter(n => !isInside(n.x, n.y))
						.forEach(n => expect(blocked.has(n.edge), `${type}: ${n.edge}`).toBe(true));
				});
			}
		});

		test('furniture stands only on squares the building covers', () => {
			for (let run = 0; run < 5; ++run) {
				const map = generate(type, 4);
				const { isInside } = layout(map);
				map.items.filter(i => i.type === 'furniture').forEach(f => {
					footprint(f as MapFurniture).forEach(k => {
						const [ x, y ] = k.split(',').map(n => parseInt(n));
						expect(isInside(x, y), `${type}: ${(f as MapFurniture).kind} at ${k}`).toBe(true);
					});
				});
			}
		});
	});

	test('a cavern is one rounded cave, with no squares touching only at their corners', () => {
		for (let run = 0; run < 5; ++run) {
			const map = generate('cavern', 3);
			const tiles = map.items.filter(i => i.type === 'tile');
			const cave = tiles.filter(t => (t.content.type === 'texture') && (t.content.texture === 'cave') && (t.notes !== 'Rock pillar'));
			expect(cave).toHaveLength(1);
			expect(cave[0].shape!.points.some(p => p.control)).toBe(true);
			const floor = new Set(TacticalMapLogic.getTileSquares(cave[0]).map(sq => `${sq.x},${sq.y}`));
			tiles.filter(t => t.notes === 'Rock pillar').forEach(t => TacticalMapLogic.getTileSquares(t).forEach(sq => floor.delete(`${sq.x},${sq.y}`)));
			floor.forEach(k => {
				const [ x, y ] = k.split(',').map(n => parseInt(n));
				[ -1, 1 ].forEach(dx => {
					if (floor.has(`${x + dx},${y + 1}`)) {
						expect(floor.has(`${x + dx},${y}`) || floor.has(`${x},${y + 1}`), `${k} pinches`).toBe(true);
					}
				});
			});
		}
	});

	test('a wilderness river and path bend smoothly, and still run right across the map', () => {
		for (let run = 0; run < 5; ++run) {
			const map = generate('wilderness', 4);
			const ground = map.items.filter(i => i.type === 'tile')[0];
			const river = map.items.filter(i => i.type === 'tile').find(t => t.notes === 'River')!;
			const path = map.items.filter(i => i.type === 'tile').find(t => t.notes === 'Path')!;
			// (The path may happen to run dead straight, so only the river is sure to bend)
			expect(river.shape!.points.some(p => p.control)).toBe(true);
			// Every row has a run of river at least two squares wide, and every column has some path
			const water = new Set(TacticalMapLogic.getTileSquares(river).map(sq => `${sq.x},${sq.y}`));
			for (let y = 0; y < ground.dimensions.height; ++y) {
				const xs = [ ...water ].map(k => k.split(',').map(n => parseInt(n))).filter(([ , wy ]) => wy === y).map(([ x ]) => x);
				expect(xs.length, `row ${y}`).toBeGreaterThanOrEqual(2);
				expect(Math.max(...xs) - Math.min(...xs) + 1, `row ${y} is one run`).toBe(xs.length);
			}
			const track = TacticalMapLogic.getTileSquares(path);
			for (let x = 0; x < ground.dimensions.width; ++x) {
				expect(track.some(sq => sq.x === x), `column ${x}`).toBe(true);
			}
		}
	});

	test('a fortress\'s round towers stand out past the curtain wall, each with a door into the courtyard', () => {
		for (let run = 0; run < 5; ++run) {
			const map = generate('fortress', 3);
			const courtyard = map.items.filter(i => i.type === 'tile').find(t => t.notes === 'Courtyard')!;
			const towers = map.items.filter(i => i.type === 'tile').filter(t => t.notes === 'Tower');
			expect(towers).toHaveLength(4);
			const inCourtyard = (x: number, y: number) => (x >= courtyard.position.x) && (x < courtyard.position.x + courtyard.dimensions.width) && (y >= courtyard.position.y) && (y < courtyard.position.y + courtyard.dimensions.height);
			const doors = map.items.filter(i => i.type === 'wall').filter(w => w.texture === 'door');
			towers.forEach(t => {
				const squares = TacticalMapLogic.getTileSquares(t);
				// Some of it is outside the courtyard, and it's round: its bounding square's outer corner isn't part of it
				expect(squares.some(sq => !inCourtyard(sq.x, sq.y))).toBe(true);
				expect(squares.length).toBeLessThan(t.dimensions.width * t.dimensions.height);
				// A door in a straight wall between the tower and the courtyard
				const own = new Set(squares.map(sq => `${sq.x},${sq.y}`));
				expect(doors.some(d => (d.pointA.y === d.pointB.y) && own.has(`${d.pointA.x},${d.pointA.y - 1}`) !== own.has(`${d.pointA.x},${d.pointA.y}`) && [ d.pointA.y - 1, d.pointA.y ].every(y => inCourtyard(d.pointA.x, y)))).toBe(true);
			});
		}
	});

	test('a harbour\'s boats are pointed', () => {
		for (let run = 0; run < 5; ++run) {
			const map = generate('harbour', 4);
			const boats = map.items.filter(i => i.type === 'tile').filter(t => t.notes.startsWith('Boat') || (t.notes === 'Rowing boat'));
			expect(boats.every(t => !!t.shape)).toBe(true);
			// A boat's furniture stays on the squares its hull covers
			map.items.filter(i => i.type === 'furniture').forEach(f => {
				const onBoat = boats.filter(t => (f.position.x >= t.position.x) && (f.position.x < t.position.x + t.dimensions.width) && (f.position.y >= t.position.y) && (f.position.y < t.position.y + t.dimensions.height));
				onBoat.forEach(t => expect(TacticalMapLogic.tileCoversSquare(t, f.position.x, f.position.y)).toBe(true));
			});
		}
	});

	test('a mine has one chamber per size, and rails in from the entrance', () => {
		for (let size = 1; size <= 6; ++size) {
			const map = generate('mine', size);
			const tiles = map.items.filter(i => i.type === 'tile');
			expect(tiles.filter(t => t.notes === 'Tunnel')).toHaveLength(size);
			expect(map.items.filter(i => i.type === 'furniture').some(f => (f as MapFurniture).kind === 'rails')).toBe(true);
		}
	});

	test('a fortress has a battlemented wall, a portcullis gate and a throne', () => {
		const map = generate('fortress', 3);
		const walls = map.items.filter(i => i.type === 'wall');
		expect(walls.some(w => w.texture === 'battlement')).toBe(true);
		expect(walls.filter(w => w.texture === 'portcullis').length).toBeGreaterThanOrEqual(2);
		expect(map.items.filter(i => i.type === 'furniture').some(f => (f as MapFurniture).kind === 'throne')).toBe(true);
	});

	test('ruins have breached walls with fallen masonry', () => {
		for (let i = 0; i < 10; ++i) {
			const map = generate('ruins', 3);
			expect(map.items.some(i => (i.type === 'wall') && (i.texture === 'masonry'))).toBe(true);
			expect(map.items.filter(i => i.type === 'furniture').some(f => [ 'rubble-pile', 'fallen-column' ].includes((f as MapFurniture).kind))).toBe(true);
			expect(map.items.some(i => i.type === 'light')).toBe(false);
		}
	});

	test('a farmstead has one fenced field per size, and no lights', () => {
		for (let size = 1; size <= 10; ++size) {
			const map = generate('farmstead', size);
			const fields = map.items.filter(i => i.type === 'tile').filter(t => (t.notes === 'Field') || (t.notes === 'Fallow field'));
			expect(fields).toHaveLength(size);
			expect(map.items.some(i => (i.type === 'wall') && (i.texture === 'fence'))).toBe(true);
			expect(map.items.some(i => i.type === 'light')).toBe(false);
		}
	});

	test('a cavern chasm never has crystals in it', () => {
		for (let i = 0; i < 10; ++i) {
			const map = FactoryLogic.createTacticalMap();
			MapGeneratorLogic.generate('cavern', 3, map);
			const chasms = map.items.filter(i => i.type === 'tile').filter(t => t.notes === 'Chasm');
			const crystals = map.items.filter(i => i.type === 'furniture').filter(f => (f as MapFurniture).kind === 'crystal');
			chasms.forEach(c => {
				crystals.forEach(x => {
					const overlaps = (x.position.x < c.position.x + c.dimensions.width) && (x.position.x + x.dimensions.width > c.position.x)
						&& (x.position.y < c.position.y + c.dimensions.height) && (x.position.y + x.dimensions.height > c.position.y);
					expect(overlaps).toBe(false);
				});
			});
		}
	});

	test('a temple has stained glass that can be seen through', () => {
		const map = FactoryLogic.createTacticalMap();
		MapGeneratorLogic.generate('temple', 2, map);
		const glass = map.items.filter(i => i.type === 'wall').filter(w => w.texture === 'stained-glass');
		expect(glass.length).toBeGreaterThan(0);
		glass.forEach(w => {
			expect(w.blocksLineOfSight).toBe(false);
			expect(w.blocksMovement).toBe(true);
		});
	});

	test('every sewer manhole has a ladder up to the street', () => {
		for (let i = 0; i < 10; ++i) {
			const map = FactoryLogic.createTacticalMap();
			MapGeneratorLogic.generate('sewers', 4, map);
			const manholes = map.items.filter(i => i.type === 'tile').filter(t => t.notes === 'Manhole');
			const ladders = map.items.filter(i => i.type === 'furniture').filter(f => (f as MapFurniture).kind === 'ladder');
			expect(ladders).toHaveLength(manholes.length);
		}
	});

	test('a building has the number of rooms asked for, plus its hallway', () => {
		for (let run = 0; run < 10; ++run) {
			const map = generate('building', 7);
			const rooms = map.items.filter(i => i.type === 'tile').filter(t => t.content.type === 'texture').filter(t => ![ 'grass', 'dirt' ].includes((t.content as { texture: string }).texture));
			expect(rooms.filter(r => r.notes === 'Hallway')).toHaveLength(1);
			expect(rooms.filter(r => r.notes !== 'Hallway')).toHaveLength(7);
			expect(rooms.some(r => r.notes === 'Hall')).toBe(true);
		}
	});

	test('windows do not block line of sight', () => {
		const map = generate('building', 8);
		map.items.filter(i => i.type === 'wall').filter(w => w.texture === 'window').forEach(w => {
			expect(w.blocksLineOfSight).toBe(false);
			expect(w.blocksMovement).toBe(true);
		});
	});

	test('the wilderness has a river with a bridge over it', () => {
		for (let run = 0; run < 10; ++run) {
			const map = generate('wilderness', 4);
			const tiles = map.items.filter(i => i.type === 'tile');
			expect(tiles.some(t => t.notes === 'River')).toBe(true);
			expect(tiles.filter(t => t.notes === 'Bridge')).toHaveLength(1);
		}
	});

	test('a harbour has one pier per pier asked for, each reached from the quay', () => {
		for (let run = 0; run < 10; ++run) {
			const map = generate('harbour', 4);
			const tiles = map.items.filter(i => i.type === 'tile');
			const quay = tiles.find(t => t.notes === 'Quay')!;
			const piers = tiles.filter(t => t.notes === 'Pier');
			expect(piers).toHaveLength(4);
			piers.forEach(pier => {
				expect(pier.position.y).toBe(quay.position.y + quay.dimensions.height);
				// Nothing blocks the quay squares leading onto the pier
				const blocked = map.items.filter(i => i.type === 'furniture').filter(f => f.blocksMovement)
					.some(f => (f.position.x < pier.position.x + pier.dimensions.width) && (f.position.x + f.dimensions.width > pier.position.x) && (f.position.y >= quay.position.y) && (f.position.y < pier.position.y));
				expect(blocked).toBe(false);
			});
			// Every boat is moored right up against a pier, so it can be boarded
			tiles.filter(t => t.notes.startsWith('Boat')).forEach(boat => {
				const touching = piers.some(p => (boat.position.x + boat.dimensions.width === p.position.x) || (p.position.x + p.dimensions.width === boat.position.x));
				expect(touching).toBe(true);
			});
		}
	});

	describe.each([ 'forest', 'snow', 'desert', 'swamp', 'volcanic' ] as WildernessSetting[])('wilderness: %s', setting => {
		const style = MapGeneratorLogic.wildernessStyles[setting];

		test('uses the setting\'s ground, and has a river and bridge only if the setting has one', () => {
			for (let run = 0; run < 10; ++run) {
				const map = generate('wilderness', 4, setting);
				const tiles = map.items.filter(i => i.type === 'tile');
				expect(tiles[0].content).toEqual({ type: 'texture', texture: style.ground });
				expect(tiles.some(t => t.notes === style.path.notes)).toBe(true);
				if (style.river) {
					expect(tiles.some(t => (t.notes === style.river!.notes) && (t.content.type === 'texture') && (t.content.texture === style.river!.liquid))).toBe(true);
					expect(tiles.filter(t => t.notes === style.river!.bridge.notes)).toHaveLength(1);
				} else {
					expect(tiles.some(t => t.notes.includes('river') || t.notes.includes('River') || t.notes.includes('Bridge'))).toBe(false);
				}

				const blocking = map.items.filter(i => i.type === 'furniture').filter(f => f.blocksMovement);
				const cells = blocking.flatMap(footprint);
				expect(new Set(cells).size).toBe(cells.length);

				// Outdoor maps stay in daylight
				expect(map.items.some(i => i.type === 'light')).toBe(false);
			}
		});
	});

	test('the wilderness setting defaults to forest', () => {
		const map = generate('wilderness', 3);
		const tiles = map.items.filter(i => i.type === 'tile');
		expect(tiles[0].content).toEqual({ type: 'texture', texture: 'grass' });
	});

	test('sewers have channels, a barred outflow, and furniture kept out of the water', () => {
		for (let run = 0; run < 10; ++run) {
			const map = generate('sewers', 5);
			const tiles = map.items.filter(i => i.type === 'tile');
			const channels = tiles.filter(t => t.notes === 'Sewage channel');
			expect(channels.length).toBeGreaterThan(0);
			expect(map.items.filter(i => i.type === 'wall').some(w => w.texture === 'bars')).toBe(true);

			const bridges = tiles.filter(t => t.notes === 'Bridge');
			const isWater = (x: number, y: number) =>
				channels.some(c => (x >= c.position.x) && (x < c.position.x + c.dimensions.width) && (y >= c.position.y) && (y < c.position.y + c.dimensions.height)) &&
				!bridges.some(c => (x >= c.position.x) && (x < c.position.x + c.dimensions.width) && (y >= c.position.y) && (y < c.position.y + c.dimensions.height));
			map.items.filter(i => i.type === 'furniture').flatMap(footprint).forEach(cell => {
				const [ x, y ] = cell.split(',').map(n => parseInt(n));
				expect(isWater(x, y)).toBe(false);
			});

			// Every side room has a door
			const rooms = tiles.filter(t => [ 'Maintenance room', 'Lair', 'Hidden shrine' ].includes(t.notes));
			const doors = map.items.filter(i => i.type === 'wall').filter(w => w.texture === 'metal-door');
			expect(doors).toHaveLength(rooms.length);
		}
	});

	describe.each([ 'intact', 'derelict' ])('starship: %s', variant => {
		test('has a bridge, an engine room with its reactor, airlocks, and every room opening onto the corridor', () => {
			for (let run = 0; run < 10; ++run) {
				const map = generate('starship', 6, variant);
				const tiles = map.items.filter(i => i.type === 'tile');
				expect(tiles.some(t => t.notes === 'Bridge')).toBe(true);
				expect(tiles.some(t => t.notes === 'Engine room')).toBe(true);
				expect(tiles.filter(t => t.notes === 'Airlock')).toHaveLength(2);
				expect(map.items.filter(i => i.type === 'furniture').some(f => f.notes === 'Reactor core')).toBe(true);
				const kinds = map.items.filter(i => i.type === 'furniture').map(f => (f as MapFurniture).kind);
				expect(kinds).toContain('reactor');
				expect(kinds).toContain('console');
				expect(kinds).not.toContain('pool');
				expect(map.items.filter(i => i.type === 'wall').some(w => w.texture === 'window')).toBe(true);
				expect(map.items.filter(i => i.type === 'wall').every(w => [ 'metal', 'metal-door', 'window' ].includes(w.texture))).toBe(true);

				// Six side rooms each have one door to the corridor (a derelict may have lost some), and the airlocks one more to space
				const doors = map.items.filter(i => i.type === 'wall').filter(w => w.texture === 'metal-door');
				if (variant === 'intact') {
					expect(doors.length).toBe(6 + 2 + 4);
				} else {
					expect(doors.length).toBeLessThanOrEqual(6 + 2 + 4);
					expect(map.items.some(i => i.type === 'sticker')).toBe(true);
				}
			}
		});
	});
});
