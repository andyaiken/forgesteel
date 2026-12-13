import { MapGeneratorLogic, MapGeneratorType, WildernessSetting } from '@/logic/map-generator-logic';
import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { MapFurniture } from '@/models/tactical-map';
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

				map.items.filter(i => i.type === 'wall').forEach(wall => {
					expect([ 'vertical', 'horizontal' ]).toContain(TacticalMapLogic.getWallOrientation(wall));
					expect(TacticalMapLogic.getWallLength(wall)).toBeGreaterThan(0);
				});
			}
		});
	});

	test.each([ 'building', 'streets', 'harbour', 'temple', 'graveyard', 'war-camp', 'fortress', 'farmstead', 'starship' ] as MapGeneratorType[])('%s has doors, and no furniture in a doorway', type => {
		for (let run = 0; run < 10; ++run) {
			const map = generate(type, 5);
			const doors = map.items.filter(i => i.type === 'wall').filter(w => TacticalMapLogic.isDoor(w.texture));
			expect(doors.length).toBeGreaterThan(0);
			doors.forEach(door => expect(door.isOpenable).toBe(true));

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
