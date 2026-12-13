import { MapFurniture, MapFurnitureKind, MapStickerKind, MapTexture, MapTile, MapWallTexture, TacticalMap } from '@/models/tactical-map';
import { Collections } from '@/utils/collections';
import { FactoryLogic } from '@/logic/factory-logic';
import { Random } from '@/utils/random';
import { TacticalMapLogic } from '@/logic/tactical-map-logic';

export type MapGeneratorType = 'dungeon' | 'cavern' | 'building' | 'streets' | 'harbour' | 'sewers' | 'temple' | 'graveyard' | 'war-camp' | 'ship' | 'mine' | 'fortress' | 'ruins' | 'farmstead' | 'wilderness' | 'starship';

export type WildernessSetting = 'forest' | 'snow' | 'desert' | 'swamp' | 'volcanic';

export interface MapGenerator {
	type: MapGeneratorType;
	label: string;
	description: string;
	sizeLabel: string;
	// Optional flavours of the same generator; the first is the default
	variants?: { value: string, label: string }[];
	generate: (size: number, map: TacticalMap, variant?: string) => void;
}

interface Rect {
	x: number;
	y: number;
	width: number;
	height: number;
}

type Side = 'top' | 'right' | 'bottom' | 'left';

interface WildernessStyle {
	ground: MapTexture;
	scrub: { texture: MapTexture, per: number } | null;
	river: { liquid: MapTexture, bank: MapTexture | null, notes: string, bridge: { texture: MapTexture, railing: MapWallTexture | null, notes: string } } | null;
	path: { texture: MapTexture, notes: string };
	trees: { per: number, canopy: MapTexture | null, trunk: string, notes: string } | null;
	cacti?: number;
	boulders: { per: number, color: string, notes: string };
	pools: { texture: MapTexture, notes: string, count: (area: number) => number, oasis?: boolean };
	camp: boolean;
	stickers: { kinds: MapStickerKind[], per: number };
}

// A grid edge: an 'h' edge lies along line y, from x to x + 1, between cells (x, y - 1) and (x, y);
// a 'v' edge lies along line x, from y to y + 1, between cells (x - 1, y) and (x, y)
interface Edge {
	orientation: 'h' | 'v';
	x: number;
	y: number;
}

type RoomType = 'hall' | 'kitchen' | 'bedroom' | 'study' | 'storeroom' | 'chapel' | 'home' | 'shop' | 'tavern' | 'smithy' | 'warehouse';

const roomLabels: Record<RoomType, string> = {
	hall: 'Hall',
	kitchen: 'Kitchen',
	bedroom: 'Bedroom',
	study: 'Study',
	storeroom: 'Storeroom',
	chapel: 'Chapel',
	home: 'House',
	shop: 'Shop',
	tavern: 'Tavern',
	smithy: 'Smithy',
	warehouse: 'Warehouse'
};

const key = (x: number, y: number) => `${x},${y}`;
const edgeKey = (e: Edge) => `${e.orientation}:${e.x},${e.y}`;

const inside = (r: Rect, x: number, y: number) => (x >= r.x) && (x < r.x + r.width) && (y >= r.y) && (y < r.y + r.height);

const sideEdges = (r: Rect, side: Side): Edge[] => {
	const edges: Edge[] = [];
	switch (side) {
		case 'top':
			for (let x = r.x; x < r.x + r.width; ++x) {
				edges.push({ orientation: 'h', x: x, y: r.y });
			}
			break;
		case 'bottom':
			for (let x = r.x; x < r.x + r.width; ++x) {
				edges.push({ orientation: 'h', x: x, y: r.y + r.height });
			}
			break;
		case 'left':
			for (let y = r.y; y < r.y + r.height; ++y) {
				edges.push({ orientation: 'v', x: r.x, y: y });
			}
			break;
		case 'right':
			for (let y = r.y; y < r.y + r.height; ++y) {
				edges.push({ orientation: 'v', x: r.x + r.width, y: y });
			}
			break;
	}
	return edges;
};

// The two cells either side of an edge
const edgeCells = (e: Edge) => {
	return e.orientation === 'h'
		? [ { x: e.x, y: e.y - 1 }, { x: e.x, y: e.y } ]
		: [ { x: e.x - 1, y: e.y }, { x: e.x, y: e.y } ];
};

// The edges along which rect a touches rect b
const sharedEdges = (a: Rect, b: Rect): Edge[] => {
	const sides: Side[] = [ 'top', 'right', 'bottom', 'left' ];
	return sides.flatMap(side => sideEdges(a, side).filter(e => edgeCells(e).some(c => inside(b, c.x, c.y))));
};

// Pick an edge from a run, away from the ends where possible
const middleEdge = (edges: Edge[]) => {
	if (edges.length >= 3) {
		return edges[1 + Random.randomNumber(edges.length - 2)];
	}
	return Collections.draw(edges);
};

// Split a length into a number of parts, each at least min long
const partition = (length: number, count: number, min: number) => {
	const parts = Array.from({ length: count }, () => min);
	let remaining = length - (min * count);
	while (remaining > 0) {
		parts[Random.randomNumber(count)] += 1;
		remaining -= 1;
	}
	return parts;
};

const rotationForSide: Record<Side, number> = { top: 0, right: 90, bottom: 180, left: 270 };

/**
 * Accumulates the items of a generated map, tracks which region each square belongs to (so walls can be drawn between regions),
 * and which squares are taken (so furniture does not pile up or block doorways).
 */
class MapBuilder {
	map: TacticalMap;
	cells = new Map<string, string>();
	openings = new Map<string, MapWallTexture | null>();
	occupied = new Set<string>();

	constructor(map: TacticalMap) {
		this.map = map;
		this.map.items = [];
	}

	addTile = (r: Rect, texture: MapTexture, corners: MapTile['corners'] = 'square', notes = '') => {
		const tile = FactoryLogic.createMapTile();
		tile.position = { x: r.x, y: r.y, z: 0 };
		tile.dimensions = { width: r.width, height: r.height, depth: 1 };
		tile.corners = corners;
		tile.content = { type: 'texture', texture: texture };
		tile.notes = notes;
		this.map.items.push(tile);
		return tile;
	};

	addColorTile = (r: Rect, color: string, notes = '') => {
		const tile = this.addTile(r, 'metal', 'square', notes);
		tile.content = { type: 'color', color: color };
		return tile;
	};

	addRegion = (id: string, r: Rect) => {
		for (let x = r.x; x < r.x + r.width; ++x) {
			for (let y = r.y; y < r.y + r.height; ++y) {
				this.cells.set(key(x, y), id);
			}
		}
	};

	reserve = (r: Rect) => {
		for (let x = r.x; x < r.x + r.width; ++x) {
			for (let y = r.y; y < r.y + r.height; ++y) {
				this.occupied.add(key(x, y));
			}
		}
	};

	isFree = (r: Rect) => {
		for (let x = r.x; x < r.x + r.width; ++x) {
			for (let y = r.y; y < r.y + r.height; ++y) {
				if (this.occupied.has(key(x, y))) {
					return false;
				}
			}
		}
		return true;
	};

	// A door, window or gap in a wall; the squares either side are kept clear of furniture
	addOpening = (edge: Edge, texture: MapWallTexture | null) => {
		this.openings.set(edgeKey(edge), texture);
		if ((texture === null) || TacticalMapLogic.isDoor(texture)) {
			edgeCells(edge).forEach(c => this.occupied.add(key(c.x, c.y)));
		}
	};

	// Draws walls wherever two regions meet (a square in no region counts as the outside)
	addWalls = (getTexture: (a: string | undefined, b: string | undefined) => MapWallTexture | null) => {
		const edges = new Map<string, Edge>();
		this.cells.forEach((_, k) => {
			const [ x, y ] = k.split(',').map(n => parseInt(n));
			[
				{ orientation: 'h', x: x, y: y },
				{ orientation: 'h', x: x, y: y + 1 },
				{ orientation: 'v', x: x, y: y },
				{ orientation: 'v', x: x + 1, y: y }
			].forEach(e => edges.set(edgeKey(e as Edge), e as Edge));
		});

		const segments: { edge: Edge, texture: MapWallTexture }[] = [];
		edges.forEach((edge, k) => {
			const [ cellA, cellB ] = edgeCells(edge);
			const a = this.cells.get(key(cellA.x, cellA.y));
			const b = this.cells.get(key(cellB.x, cellB.y));
			if (a === b) {
				return;
			}
			const texture = this.openings.has(k) ? this.openings.get(k)! : getTexture(a, b);
			if (texture) {
				segments.push({ edge: edge, texture: texture });
			}
		});

		// Merge runs of plain wall into single long walls; doors and windows stay one square each
		const isSingle = (t: MapWallTexture) => TacticalMapLogic.isDoor(t) || (t === 'window') || (t === 'bars') || (t === 'stained-glass');
		const line = (s: { edge: Edge }) => s.edge.orientation === 'h' ? s.edge.y : s.edge.x;
		const pos = (s: { edge: Edge }) => s.edge.orientation === 'h' ? s.edge.x : s.edge.y;
		segments.sort((a, b) => (a.edge.orientation.localeCompare(b.edge.orientation)) || (line(a) - line(b)) || (pos(a) - pos(b)));

		let run: { edge: Edge, texture: MapWallTexture, length: number } | null = null;
		const flush = () => {
			if (run) {
				const wall = FactoryLogic.createMapWall();
				wall.texture = run.texture;
				wall.pointA = { x: run.edge.x, y: run.edge.y, z: 0 };
				wall.pointB = run.edge.orientation === 'h'
					? { x: run.edge.x + run.length, y: run.edge.y, z: 0 }
					: { x: run.edge.x, y: run.edge.y + run.length, z: 0 };
				wall.isOpenable = TacticalMapLogic.isDoor(run.texture);
				wall.blocksLineOfSight = TacticalMapLogic.wallBlocksLineOfSight(run.texture);
				wall.blocksMovement = TacticalMapLogic.wallBlocksMovement(run.texture);
				this.map.items.push(wall);
			}
			run = null;
		};
		segments.forEach(s => {
			if (run && !isSingle(s.texture) && (run.texture === s.texture) && (run.edge.orientation === s.edge.orientation) && (line(run) === line(s)) && (pos(run) + run.length === pos(s))) {
				run.length += 1;
			} else {
				flush();
				run = { edge: s.edge, texture: s.texture, length: 1 };
			}
		});
		flush();
	};

	/**
	 * Places furniture at a given spot, if the squares are free.
	 * The footprint is given after rotation; it defaults to the kind's own size.
	 */
	placeAt = (kind: MapFurnitureKind, x: number, y: number, rotation = 0, options: { width?: number, height?: number, occupy?: boolean, color?: string, notes?: string } = {}): MapFurniture | null => {
		const item = FactoryLogic.createMapFurniture(kind);
		const turned = (rotation === 90) || (rotation === 270);
		const width = options.width ?? (turned ? item.dimensions.height : item.dimensions.width);
		const height = options.height ?? (turned ? item.dimensions.width : item.dimensions.height);
		const occupy = options.occupy ?? item.blocksMovement;
		const footprint = { x: x, y: y, width: width, height: height };
		if (occupy && !this.isFree(footprint)) {
			return null;
		}
		item.position = { x: x, y: y, z: 0 };
		item.dimensions = { width: width, height: height, depth: 1 };
		item.rotation = rotation;
		item.color = options.color ?? '';
		item.notes = options.notes ?? '';
		this.map.items.push(item);
		if (occupy) {
			this.reserve(footprint);
		}
		return item;
	};

	/**
	 * Places furniture somewhere in an area: against a wall (facing into the area), near the centre, or anywhere.
	 */
	place = (kind: MapFurnitureKind, area: Rect, options: { wall?: boolean, center?: boolean, rotation?: number, color?: string, notes?: string } = {}) => {
		const base = FactoryLogic.createMapFurniture(kind);
		const candidates: { x: number, y: number, rotation: number }[] = [];
		const sides: Side[] = [ 'top', 'right', 'bottom', 'left' ];
		const rotations = options.rotation !== undefined ? [ options.rotation ] : (options.wall ? sides.map(s => rotationForSide[s]) : [ 0, 90 ]);
		rotations.forEach(rotation => {
			const turned = (rotation === 90) || (rotation === 270);
			const w = turned ? base.dimensions.height : base.dimensions.width;
			const h = turned ? base.dimensions.width : base.dimensions.height;
			for (let x = area.x; x <= area.x + area.width - w; ++x) {
				for (let y = area.y; y <= area.y + area.height - h; ++y) {
					if (options.wall) {
						// The back of the piece must be against the side it faces away from
						const touches =
							((rotation === 0) && (y === area.y)) ||
							((rotation === 90) && (x + w === area.x + area.width)) ||
							((rotation === 180) && (y + h === area.y + area.height)) ||
							((rotation === 270) && (x === area.x));
						if (!touches) {
							continue;
						}
					}
					if (this.isFree({ x: x, y: y, width: w, height: h })) {
						candidates.push({ x: x, y: y, rotation: rotation });
					}
				}
			}
		});
		if (candidates.length === 0) {
			return null;
		}

		let choice = Collections.draw(candidates);
		if (options.center) {
			const cx = area.x + (area.width / 2);
			const cy = area.y + (area.height / 2);
			const dist = (c: { x: number, y: number, rotation: number }) => {
				const turned = (c.rotation === 90) || (c.rotation === 270);
				const w = turned ? base.dimensions.height : base.dimensions.width;
				const h = turned ? base.dimensions.width : base.dimensions.height;
				return Math.abs(c.x + (w / 2) - cx) + Math.abs(c.y + (h / 2) - cy);
			};
			choice = Collections.min(candidates, dist) ?? choice;
		}
		return this.placeAt(kind, choice.x, choice.y, choice.rotation, { color: options.color, notes: options.notes });
	};

	addLight = (x: number, y: number, radius: number, options: { color?: string, flicker?: number } = {}) => {
		const light = FactoryLogic.createMapLight();
		light.position = { x: x, y: y, z: 0 };
		light.radius = radius;
		if (options.color) {
			light.color = options.color;
		}
		if (options.flicker) {
			light.flicker = options.flicker;
		}
		this.map.items.push(light);
		return light;
	};

	// Turned at random, unless a rotation is given
	addSticker = (kind: MapStickerKind, x: number, y: number, size: number, rotation?: number) => {
		const sticker = FactoryLogic.createMapSticker(kind);
		sticker.position = { x: x, y: y, z: 0 };
		sticker.size = size;
		sticker.rotation = rotation ?? Random.randomNumber(360);
		this.map.items.push(sticker);
		return sticker;
	};

	// A tree: a trunk, usually with a patch of undergrowth around it for its canopy
	addTree = (x: number, y: number, options: { canopy?: MapTexture | null, trunk?: string, notes?: string } = {}) => {
		if (!this.isFree({ x: x, y: y, width: 1, height: 1 })) {
			return false;
		}
		const canopy = options.canopy === undefined ? 'undergrowth' : options.canopy;
		if (canopy) {
			this.addTile({ x: x - 1, y: y - 1, width: 3, height: 3 }, canopy, 'circle');
		}
		this.placeAt('pillar', x, y, 0, { color: options.trunk ?? '5A3D22', notes: options.notes ?? 'Tree' });
		this.reserve({ x: x - 1, y: y - 1, width: 3, height: 3 });
		return true;
	};
}

export class MapGeneratorLogic {
	static generators: MapGenerator[] = [
		{
			type: 'dungeon',
			label: 'Dungeon',
			description: 'Rooms joined by corridors and doors.',
			sizeLabel: 'Rooms',
			generate: (size, map) => TacticalMapLogic.generateDungeon(size, map)
		},
		{
			type: 'cavern',
			label: 'Cavern',
			description: 'A sprawling natural cave, with crystals growing in it.',
			sizeLabel: 'Size',
			generate: (size, map) => {
				TacticalMapLogic.generateCavern(size * 50, map);
				MapGeneratorLogic.addCrystals(map);
			}
		},
		{
			type: 'building',
			label: 'Building',
			description: 'The floor plan of a house or manor, with furnished rooms off a central hallway.',
			sizeLabel: 'Rooms',
			generate: (size, map) => MapGeneratorLogic.generateBuilding(size, map)
		},
		{
			type: 'streets',
			label: 'Streets',
			description: 'A town district: city blocks of houses, shops and taverns, with a market square.',
			sizeLabel: 'Blocks',
			generate: (size, map) => MapGeneratorLogic.generateStreets(size, map)
		},
		{
			type: 'harbour',
			label: 'Harbour',
			description: 'A waterfront quay lined with warehouses and an inn, with piers running out over the water and boats moored alongside.',
			sizeLabel: 'Piers',
			generate: (size, map) => MapGeneratorLogic.generateHarbour(size, map)
		},
		{
			type: 'sewers',
			label: 'Sewers',
			description: 'Tunnels with sewage channels between narrow walkways, junction chambers, barred outflows and hidden side rooms.',
			sizeLabel: 'Size',
			generate: (size, map) => MapGeneratorLogic.generateSewers(size, map)
		},
		{
			type: 'temple',
			label: 'Temple',
			description: 'A pillared nave leading to an altar, with side chapels and a sacristy.',
			sizeLabel: 'Chapels',
			generate: (size, map) => MapGeneratorLogic.generateTemple(size, map)
		},
		{
			type: 'graveyard',
			label: 'Graveyard',
			description: 'Rows of graves inside an iron fence, some freshly dug or open, with a mausoleum over the crypt stairs.',
			sizeLabel: 'Size',
			generate: (size, map) => MapGeneratorLogic.generateGraveyard(size, map)
		},
		{
			type: 'war-camp',
			label: 'War Camp',
			description: 'Tents and campfires inside a palisade, with a command tent, armoury, forge, supplies and prisoners\' cages.',
			sizeLabel: 'Size',
			generate: (size, map) => MapGeneratorLogic.generateWarCamp(size, map)
		},
		{
			type: 'ship',
			label: 'Ship',
			description: 'A sailing ship at sea: masts, cannon along both rails, a cargo hatch, and the wheel on the raised quarterdeck.',
			sizeLabel: 'Length',
			generate: (size, map) => MapGeneratorLogic.generateShip(size, map)
		},
		{
			type: 'mine',
			label: 'Mine',
			description: 'A timbered shaft with rails running in from the entrance, and side tunnels to ore veins, cave-ins, shafts and flooded workings.',
			sizeLabel: 'Chambers',
			generate: (size, map) => MapGeneratorLogic.generateMine(size, map)
		},
		{
			type: 'fortress',
			label: 'Fortress',
			description: 'A castle: corner towers and a gatehouse in a battlemented wall, a keep with a great hall, and stables and barracks round the courtyard.',
			sizeLabel: 'Size',
			generate: (size, map) => MapGeneratorLogic.generateFortress(size, map)
		},
		{
			type: 'ruins',
			label: 'Ruins',
			description: 'Overgrown stone ruins with fallen walls, toppled columns and rubble, around a pillared hall.',
			sizeLabel: 'Size',
			generate: (size, map) => MapGeneratorLogic.generateRuins(size, map)
		},
		{
			type: 'farmstead',
			label: 'Farmstead',
			description: 'A farmhouse and barn around a yard with a well, with a paddock, a pig pen, and fenced fields of crops along the track.',
			sizeLabel: 'Fields',
			generate: (size, map) => MapGeneratorLogic.generateFarmstead(size, map)
		},
		{
			type: 'wilderness',
			label: 'Wilderness',
			description: 'Open country crossed by a path: forest, snowfield, desert, swamp or volcanic badlands.',
			sizeLabel: 'Size',
			variants: [
				{ value: 'forest', label: 'Forest' },
				{ value: 'snow', label: 'Snow' },
				{ value: 'desert', label: 'Desert' },
				{ value: 'swamp', label: 'Swamp' },
				{ value: 'volcanic', label: 'Volcanic' }
			],
			generate: (size, map, variant) => MapGeneratorLogic.generateWilderness(size, map, (variant ?? 'forest') as WildernessSetting)
		},
		{
			type: 'starship',
			label: 'Starship',
			description: 'A starship deck: a corridor from the bridge to the engine room, with crew quarters, a medbay, cargo hold and airlocks.',
			sizeLabel: 'Rooms',
			variants: [
				{ value: 'intact', label: 'Intact' },
				{ value: 'derelict', label: 'Derelict' }
			],
			generate: (size, map, variant) => MapGeneratorLogic.generateStarship(size, map, variant === 'derelict')
		}
	];

	static generate = (type: MapGeneratorType, size: number, map: TacticalMap, variant?: string) => {
		const generator = MapGeneratorLogic.generators.find(g => g.type === type);
		generator?.generate(Math.max(1, size), map, variant);
	};

	// #region Furnishing

	// Grows clusters of crystals in the open parts of a cave (one large crystal ringed by smaller ones, all the same colour),
	// sometimes around a chasm
	static addCrystals = (map: TacticalMap) => {
		const floor = new Set<string>();
		map.items.filter(i => i.type === 'tile').forEach(t => {
			for (let x = t.position.x; x < t.position.x + t.dimensions.width; ++x) {
				for (let y = t.position.y; y < t.position.y + t.dimensions.height; ++y) {
					floor.add(key(x, y));
				}
			}
		});
		const used = new Set<string>();
		// A square is open if it and everything around it is floor, so a crystal never plugs a passage
		const open = (x: number, y: number, size: number) => {
			for (let dx = -1; dx <= size; ++dx) {
				for (let dy = -1; dy <= size; ++dy) {
					if (!floor.has(key(x + dx, y + dy)) || used.has(key(x + dx, y + dy))) {
						return false;
					}
				}
			}
			return true;
		};
		const grow = (x: number, y: number, size: number, color: string) => {
			const crystal = FactoryLogic.createMapFurniture('crystal');
			crystal.position = { x: x, y: y, z: 0 };
			crystal.dimensions = { width: size, height: size, depth: 1 };
			crystal.color = color;
			crystal.notes = 'Crystal';
			map.items.push(crystal);
			for (let dx = 0; dx < size; ++dx) {
				for (let dy = 0; dy < size; ++dy) {
					used.add(key(x + dx, y + dy));
				}
			}
		};

		const cells = [ ...floor ].map(k => k.split(',').map(Number));

		// Perhaps a chasm in the widest part of the cave
		if (Random.randomNumber(10) < 6) {
			const spot = Collections.shuffle(cells).find(([ x, y ]) => open(x, y, 3));
			if (spot) {
				const chasm = FactoryLogic.createMapTile();
				chasm.position = { x: spot[0], y: spot[1], z: 0 };
				chasm.dimensions = { width: 3, height: 3, depth: 1 };
				chasm.corners = 'rounded';
				chasm.content = { type: 'texture', texture: 'chasm' };
				chasm.notes = 'Chasm';
				map.items.push(chasm);
				for (let dx = -1; dx <= 3; ++dx) {
					for (let dy = -1; dy <= 3; ++dy) {
						used.add(key(spot[0] + dx, spot[1] + dy));
					}
				}
			}
		}

		const color = Collections.draw([ '60B8FF', 'B070FF', '60E080', 'FF6070', 'FFC040' ]);
		const clusters = Math.max(2, Math.floor(cells.length / 90));
		for (let n = 0; n < clusters; ++n) {
			// A large crystal if there's room for one, otherwise a small one (a chasm can take the only wide spot)
			const big = Collections.shuffle(cells).find(([ x, y ]) => open(x, y, 2));
			if (!big) {
				const small = Collections.shuffle(cells).find(([ x, y ]) => open(x, y, 1));
				if (!small) {
					break;
				}
				grow(small[0], small[1], 1, color);
				continue;
			}
			grow(big[0], big[1], 2, color);
			const near = cells.filter(([ x, y ]) => (Math.abs(x - big[0]) <= 3) && (Math.abs(y - big[1]) <= 3));
			const satellites = 1 + Random.randomNumber(3);
			Collections.shuffle(near).filter(([ x, y ]) => open(x, y, 1)).slice(0, satellites).forEach(([ x, y ]) => {
				if (open(x, y, 1)) {
					grow(x, y, 1, color);
				}
			});
		}
	};

	static furnish = (b: MapBuilder, r: Rect, type: RoomType) => {
		const center = { x: r.x + Math.floor(r.width / 2), y: r.y + Math.floor(r.height / 2) };
		const addFire = () => {
			const fire = b.place('fireplace', r, { wall: true, notes: 'Hearth' });
			if (fire) {
				b.addLight(fire.position.x + Math.floor(fire.dimensions.width / 2), fire.position.y + Math.floor(fire.dimensions.height / 2), 6, { color: 'FF8A30', flicker: 0.4 });
			}
		};
		const addTables = (count: number) => {
			for (let n = 0; n < count; ++n) {
				const table = b.place('table', { x: r.x + 1, y: r.y + 1, width: r.width - 2, height: r.height - 2 });
				if (table) {
					// Chairs either side of the long edge
					const horizontal = table.dimensions.width > table.dimensions.height;
					const spots = horizontal
						? [ { x: table.position.x, y: table.position.y - 1 }, { x: table.position.x + 1, y: table.position.y + 1 } ]
						: [ { x: table.position.x - 1, y: table.position.y }, { x: table.position.x + 1, y: table.position.y + 1 } ];
					spots.forEach(s => {
						if (inside(r, s.x, s.y) && Random.randomBoolean()) {
							b.placeAt('chair', s.x, s.y, Random.randomNumber(4) * 90);
						}
					});
				}
			}
		};

		switch (type) {
			case 'hall':
			case 'tavern': {
				if ((r.width >= 5) && (r.height >= 5)) {
					b.placeAt('rug', r.x + 1, r.y + 1, 0, { width: r.width - 2, height: r.height - 2, occupy: false, color: type === 'tavern' ? '6B4A2B' : '' });
				}
				// A long table down the middle of the room
				const horizontal = r.width >= r.height;
				const length = Math.max(1, Math.floor((Math.min((horizontal ? r.width : r.height) - 4, 8)) / 2));
				if ((type === 'hall') && (Math.min(r.width, r.height) >= 4)) {
					for (let n = 0; n < length; ++n) {
						const x = horizontal ? r.x + Math.floor((r.width - (length * 2)) / 2) + (n * 2) : center.x;
						const y = horizontal ? center.y : r.y + Math.floor((r.height - (length * 2)) / 2) + (n * 2);
						if (b.placeAt('table', x, y, horizontal ? 0 : 90)) {
							for (let i = 0; i < 2; ++i) {
								if (horizontal) {
									b.placeAt('chair', x + i, y - 1, 180);
									b.placeAt('chair', x + i, y + 1, 0);
								} else {
									b.placeAt('chair', x - 1, y + i, 90);
									b.placeAt('chair', x + 1, y + i, 270);
								}
							}
						}
					}
				} else {
					addTables(Math.max(1, Math.floor((r.width * r.height) / 12)));
				}
				addFire();
				if ((type === 'hall') && Random.randomBoolean()) {
					b.place('grandfather-clock', r, { wall: true });
				}
				if (type === 'tavern') {
					b.place('bar-counter', r, { wall: true });
				}
				if ((type === 'hall') && Random.randomBoolean()) {
					const color = Collections.draw([ '7A1F2B', '2A3A7A', '2A5A2A' ]);
					b.place('banner', r, { wall: true, color: color });
					b.place('banner', r, { wall: true, color: color });
				}
				if ((type === 'tavern') && (Random.randomNumber(10) < 3)) {
					b.place('piano', r, { wall: true });
				}
				for (let n = 0; n < Random.die(3); ++n) {
					b.place('barrel', r, { wall: true });
				}
				break;
			}
			case 'kitchen':
				addFire();
				b.place('cauldron', r, { wall: true });
				b.place('table', r, { center: true });
				b.place('barrel', r, { wall: true });
				b.place('barrel', r, { wall: true });
				b.place('crate', r, { wall: true });
				if (Random.randomBoolean()) {
					b.place('bookshelf', r, { wall: true, notes: 'Pantry shelves' });
				}
				break;
			case 'bedroom':
			case 'home':
				b.place('bed', r, { wall: true });
				if ((type === 'home') || Random.randomBoolean()) {
					b.place('bed', r, { wall: true });
				}
				b.place('chest', r, { wall: true });
				if (r.width * r.height >= 16) {
					if (Random.randomBoolean()) {
						b.placeAt('rug', center.x - 1, center.y - 1, 0, { width: 2, height: 2, occupy: false });
					}
					b.place('chair', r, { wall: true });
				}
				if (type === 'home') {
					addTables(1);
					addFire();
					if ((r.width * r.height >= 16) && Random.randomBoolean()) {
						b.place('sofa', r, { wall: true });
					}
				}
				break;
			case 'study':
				b.place('bookshelf', r, { wall: true });
				b.place('bookshelf', r, { wall: true });
				if (b.place('table', r, { center: true })) {
					b.place('chair', r, { center: true });
				}
				if (Random.randomBoolean()) {
					b.place('alchemy-table', r, { wall: true });
				}
				if (Random.randomBoolean()) {
					b.place('orrery', r);
				}
				if (Random.randomNumber(10) < 3) {
					b.place('grandfather-clock', r, { wall: true });
				}
				if (Random.randomBoolean()) {
					b.place('chest', r, { wall: true });
				}
				break;
			case 'storeroom':
			case 'warehouse': {
				const count = Math.max(2, Math.floor((r.width * r.height) / 4));
				for (let n = 0; n < count; ++n) {
					b.place(Random.randomBoolean() ? 'crate' : 'barrel', r, { wall: n < count / 2 });
				}
				break;
			}
			case 'chapel':
				b.place('altar', r, { wall: true });
				b.place('statue', r, { wall: true });
				if ((r.width >= 4) && (r.height >= 4)) {
					b.placeAt('rug', center.x - 1, center.y, 0, { width: 2, height: 2, occupy: false, color: '5B3A7A' });
				}
				b.addLight(center.x, r.y, 4, { color: 'FFD080', flicker: 0.2 });
				break;
			case 'shop':
				// A counter facing the door, shelves behind it
				b.place('bookshelf', r, { wall: true, notes: 'Shelves' });
				b.place('bookshelf', r, { wall: true, notes: 'Shelves' });
				b.place('table', r, { center: true, notes: 'Counter' });
				b.place('crate', r, { wall: true });
				b.place('chest', r, { wall: true });
				break;
			case 'smithy': {
				const forge = b.place('brazier', r, { wall: true, notes: 'Forge' });
				if (forge) {
					b.addLight(forge.position.x, forge.position.y, 6, { color: 'FF6A20', flicker: 0.5 });
				}
				b.place('anvil', r, { center: true });
				b.place('workbench', r, { wall: true });
				if (Random.randomNumber(10) < 4) {
					b.place(Random.randomBoolean() ? 'clockwork' : 'tesla-coil', r, { wall: true, notes: 'Artificer\'s apparatus' });
				}
				b.place('barrel', r, { wall: true, notes: 'Quench barrel' });
				b.place('crate', r, { wall: true });
				b.place('crate', r, { wall: true });
				break;
			}
		}
	};

	// #endregion

	// #region Building

	/**
	 * A building plan: rooms either side of a central hallway, some with back rooms behind them,
	 * standing on open ground with a front door at one end of the hallway.
	 */
	static generateBuilding = (roomCount: number, map: TacticalMap) => {
		const b = new MapBuilder(map);

		const n = Math.max(2, roomCount);
		const backCount = n >= 4 ? Random.randomNumber(Math.floor(n / 4) + 1) : 0;
		const frontCount = n - backCount;
		const topCount = Math.ceil(frontCount / 2);
		const bottomCount = Math.max(1, frontCount - topCount);
		const topDepth = backCount > 0 ? 6 + Random.randomNumber(2) : 4 + Random.randomNumber(3);
		const bottomDepth = 4 + Random.randomNumber(3);

		const topWidths = Array.from({ length: topCount }, () => 3 + Random.randomNumber(4));
		const length = Collections.sum(topWidths, w => w);
		const bottomWidths = partition(length, bottomCount, 3);

		const stone = Random.randomNumber(3) === 0;
		const exterior: MapWallTexture = stone ? 'masonry' : Collections.draw([ 'brick', 'wood' ] as MapWallTexture[]);
		const interior: MapWallTexture = stone ? 'masonry' : 'wood';
		const floor: MapTexture = stone ? 'flagstone' : 'wood';

		const hallway: Rect = { x: 0, y: topDepth, width: length, height: 2 };
		const totalHeight = topDepth + 2 + bottomDepth;

		interface Room { id: string, rect: Rect, front: boolean, side: 'top' | 'bottom', type?: RoomType, parent?: Room }
		const rooms: Room[] = [];
		let x = 0;
		topWidths.forEach(w => {
			rooms.push({ id: `room-${rooms.length}`, rect: { x: x, y: 0, width: w, height: topDepth }, front: true, side: 'top' });
			x += w;
		});
		x = 0;
		bottomWidths.forEach(w => {
			rooms.push({ id: `room-${rooms.length}`, rect: { x: x, y: hallway.y + 2, width: w, height: bottomDepth }, front: true, side: 'bottom' });
			x += w;
		});

		// Split some of the deep rooms on the top side into a front room and a back room
		Collections.shuffle(rooms.filter(r => r.side === 'top')).slice(0, backCount).forEach(room => {
			const backDepth = 3 + Random.randomNumber(room.rect.height - 5);
			const back: Room = { id: `room-${rooms.length}`, rect: { ...room.rect, height: backDepth }, front: false, side: 'top', parent: room };
			room.rect = { ...room.rect, y: backDepth, height: room.rect.height - backDepth };
			rooms.push(back);
		});

		// Decide what each room is for: the biggest is the hall, and there is a kitchen if there is room for one
		const fronts = rooms.filter(r => r.front).sort((a, b) => (b.rect.width * b.rect.height) - (a.rect.width * a.rect.height));
		const uses: RoomType[] = [ 'kitchen', ...Collections.shuffle([ 'bedroom', 'bedroom', 'study', 'storeroom', 'bedroom', 'chapel', 'study', 'bedroom' ] as RoomType[]) ];
		fronts.forEach((room, i) => room.type = i === 0 ? 'hall' : uses[(i - 1) % uses.length]);
		rooms.filter(r => !r.front).forEach(room => room.type = Collections.draw([ 'storeroom', 'bedroom', 'study' ] as RoomType[]));

		// Ground and a path up to the front door
		b.addTile({ x: -4, y: -3, width: length + 7, height: totalHeight + 6 }, 'grass');
		b.addTile({ x: -4, y: hallway.y, width: 4, height: 2 }, 'dirt');

		b.addTile(hallway, 'flagstone', 'square', 'Hallway');
		b.addRegion('hallway', hallway);
		rooms.forEach(room => {
			const texture = (room.type === 'kitchen') || (room.type === 'storeroom') ? 'flagstone' : floor;
			b.addTile(room.rect, texture, 'square', roomLabels[room.type!]);
			b.addRegion(room.id, room.rect);
		});

		// Doors
		rooms.forEach(room => {
			const target = room.front ? hallway : room.parent!.rect;
			b.addOpening(middleEdge(sharedEdges(room.rect, target)), 'door');
		});
		// Some neighbouring rooms also open into each other
		rooms.filter(r => r.front).forEach(room => {
			const next = rooms.find(r => r.front && (r.side === room.side) && (r.rect.x === room.rect.x + room.rect.width));
			if (next && (Random.randomNumber(4) === 0)) {
				const edges = sharedEdges(room.rect, next.rect);
				if (edges.length > 0) {
					b.addOpening(middleEdge(edges), 'door');
				}
			}
		});
		// Front double door, and perhaps a back door
		sideEdges(hallway, 'left').forEach(e => b.addOpening(e, 'door'));
		if (Random.randomBoolean()) {
			b.addOpening(Collections.draw(sideEdges(hallway, 'right')), 'door');
		}

		// Windows on outside walls
		rooms.forEach(room => {
			([ 'top', 'right', 'bottom', 'left' ] as Side[]).forEach(side => {
				const edges = sideEdges(room.rect, side).filter(e => edgeCells(e).some(c => !b.cells.has(key(c.x, c.y))));
				if ((edges.length >= 3) && (Random.randomNumber(10) < 7)) {
					b.addOpening(middleEdge(edges), 'window');
				}
			});
		});

		// Furniture and lights
		rooms.forEach(room => MapGeneratorLogic.furnish(b, room.rect, room.type!));
		rooms
			.filter(room => !b.map.items.some(i => (i.type === 'light') && inside(room.rect, i.position.x, i.position.y)))
			.filter(() => Random.randomBoolean())
			.forEach(room => b.addLight(room.rect.x + Math.floor(room.rect.width / 2), room.rect.y + Math.floor(room.rect.height / 2), 4, { color: 'FFC070', flicker: 0.15 }));
		for (let lx = 2; lx < length; lx += 6) {
			b.addLight(lx, hallway.y, 4, { color: 'FFB060', flicker: 0.2 });
		}

		b.addWalls((a, c) => (!a || !c) ? exterior : interior);
	};

	// #endregion

	// #region Streets

	/**
	 * A town district: a grid of cobbled streets with blocks of buildings between them, plus a market square and perhaps a park.
	 */
	static generateStreets = (blockCount: number, map: TacticalMap) => {
		const b = new MapBuilder(map);

		const n = Math.max(1, blockCount);
		const cols = Math.ceil(Math.sqrt(n));
		const rows = Math.ceil(n / cols);

		const layout = (count: number, min: number, range: number) => {
			const streets: Rect[] = [];
			const blocks: { start: number, size: number }[] = [];
			let pos = 0;
			for (let i = 0; i <= count; ++i) {
				const width = (i === 0) || (i === count) ? 2 : 2 + Random.randomNumber(2);
				streets.push({ x: pos, y: 0, width: width, height: 0 });
				pos += width;
				if (i < count) {
					const size = min + Random.randomNumber(range);
					blocks.push({ start: pos, size: size });
					pos += size;
				}
			}
			return { streets: streets, blocks: blocks, total: pos };
		};
		const across = layout(cols, 11, 6);
		const down = layout(rows, 8, 5);

		// The cobbles go everywhere; blocks are drawn over them
		b.addTile({ x: 0, y: 0, width: across.total, height: down.total }, 'cobblestone', 'square', 'Street');

		const blocks: Rect[] = [];
		down.blocks.forEach(row => across.blocks.forEach(col => blocks.push({ x: col.start, y: row.start, width: col.size, height: row.size })));

		const shuffled = Collections.shuffle([ ...blocks ]);
		const plaza = blocks.length >= 3 ? shuffled.pop() : undefined;
		const park = blocks.length >= 6 ? shuffled.pop() : undefined;

		let hasTavern = false;
		let buildingIndex = 0;
		blocks.forEach(block => {
			if (block === plaza) {
				MapGeneratorLogic.addMarketSquare(b, block);
				return;
			}
			if (block === park) {
				MapGeneratorLogic.addPark(b, block);
				return;
			}

			b.addTile(block, Random.randomBoolean() ? 'dirt' : 'grass');

			// Back-to-back rows of lots, one facing the street above and one facing the street below
			const halves: { rect: Rect, facing: 'top' | 'bottom' }[] = [];
			const topDepth = Math.floor(block.height / 2);
			halves.push({ rect: { ...block, height: topDepth }, facing: 'top' });
			halves.push({ rect: { ...block, y: block.y + topDepth, height: block.height - topDepth }, facing: 'bottom' });

			halves.forEach(half => {
				const lots: number[] = [];
				let remaining = half.rect.width;
				while (remaining > 0) {
					let w = Math.min(remaining, 4 + Random.randomNumber(4));
					if (remaining - w < 4) {
						w = remaining;
					}
					lots.push(w);
					remaining -= w;
				}

				let lx = half.rect.x;
				lots.forEach(lotWidth => {
					const lot = { x: lx, y: half.rect.y, width: lotWidth, height: half.rect.height };
					lx += lotWidth;

					// Leave an alley or a back yard now and then
					const alley = (lotWidth >= 5) && (Random.randomNumber(3) === 0) ? 1 : 0;
					const yard = Math.min(Random.randomNumber(3), lot.height - 3);
					const depth = lot.height - yard;
					const rect: Rect = {
						x: lot.x + alley,
						y: half.facing === 'top' ? lot.y : lot.y + yard,
						width: lot.width - alley,
						height: depth
					};

					let type: RoomType = Collections.draw([ 'home', 'home', 'home', 'shop', 'shop', 'smithy', 'warehouse' ] as RoomType[]);
					if (!hasTavern && (rect.width >= 6) && (rect.height >= 4)) {
						type = 'tavern';
						hasTavern = true;
					}

					MapGeneratorLogic.addStreetBuilding(b, `building-${buildingIndex++}`, rect, half.facing, type);
				});
			});
		});

		// Lamps at the crossroads
		across.streets.forEach(vs => {
			down.streets.forEach(hs => {
				if (Random.randomNumber(10) < 7) {
					b.addLight(vs.x + Math.floor(vs.width / 2), hs.x + Math.floor(hs.width / 2), 6, { color: 'FFC060', flicker: 0.15 });
				}
			});
		});

		MapGeneratorLogic.addBuildingWalls(b);
	};

	// Walls for buildings made by addStreetBuilding: each building gets its own outside wall, with timber partitions inside
	static addBuildingWalls = (b: MapBuilder) => {
		const exteriors = new Map<string, MapWallTexture>();
		b.cells.forEach(region => {
			const building = region.split(':')[0];
			if (!exteriors.has(building)) {
				exteriors.set(building, Collections.draw([ 'brick', 'wood', 'masonry', 'wood' ] as MapWallTexture[]));
			}
		});
		b.addWalls((a, c) => {
			if (a && c && (a.split(':')[0] === c.split(':')[0])) {
				return 'wood';
			}
			return exteriors.get((a ?? c)!.split(':')[0])!;
		});
	};

	static addStreetBuilding = (b: MapBuilder, id: string, rect: Rect, facing: 'top' | 'bottom', type: RoomType) => {
		const floor: MapTexture = (type === 'smithy') || (type === 'warehouse') ? 'flagstone' : 'wood';

		// Wider houses get a second room; only the front one has a door to the street
		const rooms: { id: string, rect: Rect, type: RoomType }[] = [];
		if ((type === 'home') && (rect.width >= 7)) {
			const split = 3 + Random.randomNumber(rect.width - 6);
			rooms.push({ id: `${id}:a`, rect: { ...rect, width: split }, type: 'home' });
			rooms.push({ id: `${id}:b`, rect: { ...rect, x: rect.x + split, width: rect.width - split }, type: 'bedroom' });
		} else {
			rooms.push({ id: `${id}:a`, rect: rect, type: type });
		}

		rooms.forEach(room => {
			b.addTile(room.rect, floor, 'square', roomLabels[room.type]);
			b.addRegion(room.id, room.rect);
		});

		const front = rooms[0];
		const doorEdge = middleEdge(sideEdges(front.rect, facing));
		b.addOpening(doorEdge, 'door');
		rooms.forEach(room => {
			const windows = sideEdges(room.rect, facing).filter(e => (e.x !== doorEdge.x) && (Math.abs(e.x - doorEdge.x) > 1));
			if ((windows.length > 0) && (Random.randomNumber(4) !== 0)) {
				b.addOpening(Collections.draw(windows), 'window');
			}
		});
		if (rooms.length > 1) {
			b.addOpening(middleEdge(sharedEdges(rooms[0].rect, rooms[1].rect)), 'door');
		}

		rooms.forEach(room => MapGeneratorLogic.furnish(b, room.rect, room.type));

		// A barrel or crate out on the street, against the front wall
		if (Random.randomNumber(3) === 0) {
			const y = facing === 'top' ? rect.y - 1 : rect.y + rect.height;
			const spots = sideEdges(rect, facing).map(e => e.x).filter(x => Math.abs(x - doorEdge.x) > 1);
			if (spots.length > 0) {
				b.placeAt(Random.randomBoolean() ? 'barrel' : 'crate', Collections.draw(spots), y);
			}
		}
	};

	static addMarketSquare = (b: MapBuilder, block: Rect) => {
		b.addTile(block, 'flagstone', 'square', 'Market square');
		const cx = block.x + Math.floor(block.width / 2);
		const cy = block.y + Math.floor(block.height / 2);
		if (Random.randomBoolean()) {
			b.placeAt('pool', cx - 1, cy - 1, 0, { notes: 'Fountain' });
			b.placeAt('statue', cx, cy, 0, { color: '9AA7A0' });
			b.reserve({ x: cx - 1, y: cy - 1, width: 3, height: 3 });
		} else {
			b.placeAt('statue', cx, cy, 0, { notes: 'Statue' });
			b.reserve({ x: cx - 1, y: cy - 1, width: 3, height: 3 });
		}

		// Market stalls
		const stalls = Math.max(2, Math.floor((block.width * block.height) / 25));
		for (let n = 0; n < stalls; ++n) {
			const stall = b.place('market-stall', { x: block.x + 1, y: block.y + 1, width: block.width - 2, height: block.height - 2 }, { color: Collections.draw([ 'B03030', '2A5AA0', '2A7A3A', 'C08020' ]) });
			if (stall) {
				b.reserve({ x: stall.position.x - 1, y: stall.position.y - 1, width: stall.dimensions.width + 2, height: stall.dimensions.height + 2 });
				const crateX = stall.position.x + stall.dimensions.width;
				if (Random.randomBoolean() && inside(block, crateX, stall.position.y)) {
					b.placeAt(Random.randomBoolean() ? 'crate' : 'barrel', crateX, stall.position.y, 0, { occupy: false });
				}
			}
		}
		if (Random.randomBoolean()) {
			b.place('cart', { x: block.x + 1, y: block.y + 1, width: block.width - 2, height: block.height - 2 });
		}
		if (Random.randomBoolean()) {
			b.place('well', { x: block.x + 1, y: block.y + 1, width: block.width - 2, height: block.height - 2 });
		}
		b.addLight(cx, cy, 8, { color: 'FFD090' });
	};

	static addPark = (b: MapBuilder, block: Rect) => {
		b.addTile(block, 'grass', 'square', 'Park');
		if (Random.randomBoolean()) {
			const pond = { x: block.x + 2 + Random.randomNumber(Math.max(1, block.width - 8)), y: block.y + 2, width: 4, height: 3 };
			b.addTile(pond, 'water', 'circle', 'Pond');
			b.reserve({ x: pond.x - 1, y: pond.y - 1, width: pond.width + 2, height: pond.height + 2 });
		}
		const trees = Math.floor((block.width * block.height) / 14);
		for (let n = 0; n < trees * 3; ++n) {
			if (b.map.items.filter(i => (i.type === 'furniture') && (i.notes === 'Tree') && inside(block, i.position.x, i.position.y)).length >= trees) {
				break;
			}
			b.addTree(block.x + 1 + Random.randomNumber(block.width - 2), block.y + 1 + Random.randomNumber(block.height - 2));
		}
		for (let n = 0; n < 2; ++n) {
			b.place('chair', block, { notes: 'Bench' });
		}
		for (let n = 0; n < Math.floor((block.width * block.height) / 30); ++n) {
			b.addSticker('flowers', block.x + 1 + Random.randomNumber(block.width - 2), block.y + 1 + Random.randomNumber(block.height - 2), 2);
		}
	};

	// #endregion

	// #region Harbour

	/**
	 * A waterfront: a row of warehouses, shops and an inn facing a cobbled quay,
	 * with wooden piers running out over the water and boats moored alongside them.
	 */
	static generateHarbour = (pierCount: number, map: TacticalMap) => {
		const b = new MapBuilder(map);

		const n = Math.max(1, pierCount);
		const segment = 10;
		const width = (n * segment) + 4;
		const laneHeight = 2;
		const buildingDepth = 7;
		const quayY = laneHeight + buildingDepth;
		const quayHeight = 4;
		const waterY = quayY + quayHeight;
		const maxPier = 8 + Random.randomNumber(5);
		const waterHeight = maxPier + 5;

		// Land, then water; piers and boats go on top
		b.addTile({ x: 0, y: 0, width: width, height: laneHeight }, 'cobblestone', 'square', 'Back lane');
		b.addTile({ x: 0, y: laneHeight, width: width, height: buildingDepth }, 'dirt');
		b.addTile({ x: 0, y: quayY, width: width, height: quayHeight }, 'flagstone', 'square', 'Quay');
		b.addTile({ x: 0, y: waterY, width: width, height: waterHeight }, 'water', 'square', 'Harbour');

		// Piers, each with room in its stretch of water for a boat alongside
		interface Pier { rect: Rect, boatSide: 'left' | 'right' }
		const piers: Pier[] = [];
		for (let i = 0; i < n; ++i) {
			const pierWidth = 2 + Random.randomNumber(2);
			const boatSide = Random.randomBoolean() ? 'left' : 'right';
			const segX = 2 + (i * segment);
			const x = boatSide === 'left' ? segX + 5 + Random.randomNumber(segment - 5 - pierWidth) : segX + Random.randomNumber(segment - 5 - pierWidth);
			const length = Math.max(6, maxPier - Random.randomNumber(4));
			piers.push({ rect: { x: x, y: waterY, width: pierWidth, height: length }, boatSide: boatSide });
		}

		piers.forEach((pier, i) => {
			b.addTile(pier.rect, 'wood', 'square', 'Pier');

			// Some piers end in an L, turning away from the side the boat is moored on
			const end = pier.rect.y + pier.rect.height;
			if (Random.randomNumber(5) < 2) {
				const x = pier.boatSide === 'left' ? pier.rect.x : pier.rect.x - 2;
				b.addTile({ x: x, y: end - 2, width: pier.rect.width + 2, height: 2 }, 'wood', 'square', 'Pier head');
			}

			// Keep the way onto the pier clear, and light its end
			b.reserve({ x: pier.rect.x, y: quayY, width: pier.rect.width, height: quayHeight });
			b.addLight(pier.rect.x, end - 1, 4, { color: 'FFC060', flicker: 0.2 });
			if (Random.randomBoolean()) {
				b.place(Random.randomBoolean() ? 'crate' : 'barrel', { x: pier.rect.x, y: end - 2, width: pier.rect.width, height: 2 });
			}

			// A boat moored alongside
			if (Random.randomNumber(4) !== 0) {
				const boatWidth = 3;
				const boatLength = Math.min(pier.rect.height - 1, 5 + Random.randomNumber(3));
				const hull: Rect = {
					x: pier.boatSide === 'left' ? pier.rect.x - boatWidth : pier.rect.x + pier.rect.width,
					y: waterY + 1 + Random.randomNumber(Math.max(1, pier.rect.height - boatLength - 1)),
					width: boatWidth,
					height: boatLength
				};
				b.addTile(hull, 'wood', 'rounded', `Boat ${i + 1}`);
				b.placeAt('pillar', hull.x + 1, hull.y + Math.floor(boatLength / 2), 0, { color: '5A3D22', notes: 'Mast' });
				b.place(Random.randomBoolean() ? 'crate' : 'barrel', hull);
				if (Random.randomBoolean()) {
					b.place('barrel', hull);
				}
			}
		});

		// A rowing boat tied up somewhere along the quay
		if (Random.randomBoolean()) {
			const free = Array.from({ length: width - 3 }, (_, x) => x).filter(x => piers.every(p => (x + 2 < p.rect.x - 4) || (x > p.rect.x + p.rect.width + 4)));
			if (free.length > 0) {
				b.addTile({ x: Collections.draw(free), y: waterY + 1, width: 2, height: 3 }, 'wood', 'rounded', 'Rowing boat');
			}
		}

		// Buildings along the back of the quay, doors facing the water
		let lx = 0;
		let hasTavern = false;
		let index = 0;
		while (lx < width) {
			let w = Math.min(width - lx, 5 + Random.randomNumber(4));
			if (width - lx - w < 5) {
				w = width - lx;
			}
			const depth = 5 + Random.randomNumber(buildingDepth - 4);
			const rect: Rect = { x: lx, y: quayY - depth, width: w, height: depth };
			lx += w;

			let type: RoomType = Collections.draw([ 'warehouse', 'warehouse', 'warehouse', 'shop', 'home', 'smithy' ] as RoomType[]);
			if (!hasTavern && (w >= 6) && (Random.randomBoolean() || (lx >= width / 2))) {
				type = 'tavern';
				hasTavern = true;
			}
			MapGeneratorLogic.addStreetBuilding(b, `building-${index++}`, rect, 'bottom', type);
		}

		// Cargo, bollards and lamps along the quay
		for (let x = 2; x < width - 1; x += 4 + Random.randomNumber(3)) {
			b.placeAt('pillar', x, waterY - 1, 0, { color: '3A3A3A', notes: 'Bollard' });
		}
		const quayArea: Rect = { x: 0, y: quayY + 1, width: width, height: quayHeight - 2 };
		for (let c = 0; c < Math.max(2, Math.floor(width / 6)); ++c) {
			const item = b.place(Collections.draw([ 'crate', 'crate', 'barrel' ] as MapFurnitureKind[]), quayArea);
			if (item && Random.randomBoolean()) {
				b.placeAt(Random.randomBoolean() ? 'crate' : 'barrel', item.position.x + 1, item.position.y);
			}
		}
		for (let x = 4; x < width; x += 8) {
			b.addLight(x, quayY, 6, { color: 'FFC060', flicker: 0.15 });
		}
		if (Random.randomBoolean()) {
			b.addSticker('footprints', 3 + Random.randomNumber(width - 6) + 0.5, quayY + 2, 2);
		}

		MapGeneratorLogic.addBuildingWalls(b);
	};

	// #endregion

	// #region Sewers

	/**
	 * Sewers: a network of brick tunnels, each a sewage channel between walkways, meeting at junctions
	 * (some of them wide chambers), with bridges over the channels, barred outflows at the edge,
	 * manholes up to the street, and a few side rooms behind metal doors.
	 */
	static generateSewers = (size: number, map: TacticalMap) => {
		const b = new MapBuilder(map);

		const nx = 1 + Math.ceil(size / 2);
		const ny = 1 + Math.ceil(size / 3);
		const margin = 9;
		const xs: number[] = [];
		const ys: number[] = [];
		let pos = margin;
		for (let i = 0; i < nx; ++i) {
			xs.push(pos);
			pos += 12 + Random.randomNumber(5);
		}
		pos = margin;
		for (let j = 0; j < ny; ++j) {
			ys.push(pos);
			pos += 12 + Random.randomNumber(5);
		}
		const right = xs[nx - 1] + 2 + margin;
		const bottom = ys[ny - 1] + 2 + margin;

		// Join the junctions: a random spanning tree, so everywhere is reachable, plus a few loops
		interface Tunnel { from: { i: number, j: number }, to: { i: number, j: number }, walkway: number, outflow?: Side }
		const tunnels: Tunnel[] = [];
		const nodeKey = (i: number, j: number) => `${i},${j}`;
		const visited = new Set<string>([ nodeKey(0, 0) ]);
		const candidates: Tunnel[] = [];
		const addCandidates = (i: number, j: number) => {
			[ [ 1, 0 ], [ -1, 0 ], [ 0, 1 ], [ 0, -1 ] ].forEach(([ di, dj ]) => {
				const ti = i + di;
				const tj = j + dj;
				if ((ti >= 0) && (ti < nx) && (tj >= 0) && (tj < ny)) {
					candidates.push({ from: { i: i, j: j }, to: { i: ti, j: tj }, walkway: 1 });
				}
			});
		};
		addCandidates(0, 0);
		const unused: Tunnel[] = [];
		while (candidates.length > 0) {
			const index = Random.randomNumber(candidates.length);
			const t = candidates.splice(index, 1)[0];
			const k = nodeKey(t.to.i, t.to.j);
			if (visited.has(k)) {
				unused.push(t);
				continue;
			}
			visited.add(k);
			tunnels.push(t);
			addCandidates(t.to.i, t.to.j);
		}
		const same = (a: Tunnel, c: Tunnel) =>
			((a.from.i === c.from.i) && (a.from.j === c.from.j) && (a.to.i === c.to.i) && (a.to.j === c.to.j)) ||
			((a.from.i === c.to.i) && (a.from.j === c.to.j) && (a.to.i === c.from.i) && (a.to.j === c.from.j));
		unused.forEach(t => {
			if (!tunnels.some(existing => same(existing, t)) && (Random.randomNumber(10) < 3)) {
				tunnels.push(t);
			}
		});
		tunnels.forEach(t => t.walkway = Random.randomNumber(3) === 0 ? 2 : 1);

		// One or two outflows, running from an outer junction to the edge of the map
		const outflowCount = 1 + Random.randomNumber(2);
		const outer: Tunnel[] = [];
		for (let i = 0; i < nx; ++i) {
			outer.push({ from: { i: i, j: 0 }, to: { i: i, j: 0 }, walkway: 1, outflow: 'top' });
			outer.push({ from: { i: i, j: ny - 1 }, to: { i: i, j: ny - 1 }, walkway: 1, outflow: 'bottom' });
		}
		for (let j = 0; j < ny; ++j) {
			outer.push({ from: { i: 0, j: j }, to: { i: 0, j: j }, walkway: 1, outflow: 'left' });
			outer.push({ from: { i: nx - 1, j: j }, to: { i: nx - 1, j: j }, walkway: 1, outflow: 'right' });
		}
		const outflows = Collections.shuffle(outer).slice(0, outflowCount);

		// The shape of each tunnel: its full width (walkways and channel), and its channel
		const shape = (t: Tunnel) => {
			const ax = xs[t.from.i];
			const ay = ys[t.from.j];
			if (t.outflow) {
				switch (t.outflow) {
					case 'left':
						return { full: { x: 0, y: ay - t.walkway, width: ax + 2, height: 2 + (2 * t.walkway) }, channel: { x: 0, y: ay, width: ax + 2, height: 2 } };
					case 'right':
						return { full: { x: ax, y: ay - t.walkway, width: right - ax, height: 2 + (2 * t.walkway) }, channel: { x: ax, y: ay, width: right - ax, height: 2 } };
					case 'top':
						return { full: { x: ax - t.walkway, y: 0, width: 2 + (2 * t.walkway), height: ay + 2 }, channel: { x: ax, y: 0, width: 2, height: ay + 2 } };
					case 'bottom':
						return { full: { x: ax - t.walkway, y: ay, width: 2 + (2 * t.walkway), height: bottom - ay }, channel: { x: ax, y: ay, width: 2, height: bottom - ay } };
				}
			}
			const bx = xs[t.to.i];
			const by = ys[t.to.j];
			const x0 = Math.min(ax, bx);
			const y0 = Math.min(ay, by);
			if (ay === by) {
				const length = Math.abs(bx - ax) + 2;
				return { full: { x: x0, y: ay - t.walkway, width: length, height: 2 + (2 * t.walkway) }, channel: { x: x0, y: ay, width: length, height: 2 } };
			}
			const length = Math.abs(by - ay) + 2;
			return { full: { x: ax - t.walkway, y: y0, width: 2 + (2 * t.walkway), height: length }, channel: { x: ax, y: y0, width: 2, height: length } };
		};
		const all = [ ...tunnels, ...outflows ];

		// Each junction gets a pad joining the walkways of its tunnels; some are wide chambers
		const pads: { rect: Rect, chamber: boolean, i: number, j: number }[] = [];
		for (let i = 0; i < nx; ++i) {
			for (let j = 0; j < ny; ++j) {
				const incident = all.filter(t => ((t.from.i === i) && (t.from.j === j)) || ((t.to.i === i) && (t.to.j === j)));
				const chamber = (incident.length >= 3) && (Random.randomNumber(10) < 4);
				const reach = chamber ? 4 : Math.max(1, ...incident.map(t => t.walkway));
				pads.push({ rect: { x: xs[i] - reach, y: ys[j] - reach, width: 2 + (2 * reach), height: 2 + (2 * reach) }, chamber: chamber, i: i, j: j });
			}
		}

		// Floors first, then the channels over them, then bridges over the channels
		pads.forEach(pad => {
			b.addTile(pad.rect, 'flagstone', 'square', pad.chamber ? 'Junction chamber' : '');
			b.addRegion('sewer', pad.rect);
		});
		all.forEach(t => {
			const s = shape(t);
			b.addTile(s.full, 'flagstone', 'square', t.outflow ? 'Outflow tunnel' : 'Tunnel');
			b.addRegion('sewer', s.full);
		});
		all.forEach(t => {
			const s = shape(t);
			b.addTile(s.channel, 'water', 'square', 'Sewage channel');
			b.reserve(s.channel);
		});
		pads.forEach(pad => {
			const centre = { x: xs[pad.i], y: ys[pad.j], width: 2, height: 2 };
			b.addTile(centre, 'water', 'square', 'Sewage channel');
			b.reserve(centre);
		});
		tunnels.forEach(t => {
			const s = shape(t);
			const horizontal = s.channel.height === 2;
			const length = horizontal ? s.channel.width : s.channel.height;
			const count = length > 16 ? 2 : 1;
			for (let n = 1; n <= count; ++n) {
				const at = Math.floor((length * n) / (count + 1)) - 1;
				const bridge = horizontal
					? { x: s.channel.x + at, y: s.channel.y, width: 2, height: 2 }
					: { x: s.channel.x, y: s.channel.y + at, width: 2, height: 2 };
				b.addTile(bridge, 'grating', 'square', 'Bridge');
				b.reserve(bridge);
			}
		});

		// Grates where the outflows leave the map
		outflows.forEach(t => {
			const s = shape(t);
			const side = t.outflow!;
			sideEdges(s.channel, side).forEach(e => b.addOpening(e, 'bars'));
		});

		// Chambers: pillars, and some junk in the corners
		pads.filter(pad => pad.chamber).forEach(pad => {
			const r = pad.rect;
			[ { x: r.x + 1, y: r.y + 1 }, { x: r.x + r.width - 2, y: r.y + 1 }, { x: r.x + 1, y: r.y + r.height - 2 }, { x: r.x + r.width - 2, y: r.y + r.height - 2 } ].forEach(p => {
				const roll = Random.randomNumber(5);
				if (roll < 2) {
					b.placeAt('pillar', p.x, p.y, 0, { color: '6E5A4A' });
				} else if (roll === 2) {
					b.placeAt('rubble-pile', p.x, p.y, 0, { width: 1, height: 1, color: '7A6A5A', notes: 'Fallen masonry' });
				} else {
					b.placeAt(Collections.draw([ 'crate', 'barrel' ] as MapFurnitureKind[]), p.x, p.y);
				}
			});
			b.addSticker(Collections.draw([ 'rubble', 'bones', 'webbing' ] as MapStickerKind[]), r.x + 2, r.y + r.height - 2, 2);
		});

		// Side rooms off the tunnels, behind metal doors
		const roomCount = 1 + Math.floor(size / 2);
		let rooms = 0;
		for (let attempt = 0; (attempt < 60) && (rooms < roomCount); ++attempt) {
			const t = Collections.draw(tunnels);
			if (!t) {
				break;
			}
			const s = shape(t).full;
			const horizontal = shape(t).channel.height === 2;
			const w = 4 + Random.randomNumber(3);
			const h = 3 + Random.randomNumber(3);
			const along = horizontal ? s.x + 3 + Random.randomNumber(Math.max(1, s.width - w - 6)) : s.y + 3 + Random.randomNumber(Math.max(1, s.height - h - 6));
			const before = Random.randomBoolean();
			const room: Rect = horizontal
				? { x: along, y: before ? s.y - h : s.y + s.height, width: w, height: h }
				: { x: before ? s.x - w : s.x + s.width, y: along, width: w, height: h };
			const shared: Side = horizontal ? (before ? 'bottom' : 'top') : (before ? 'right' : 'left');

			// The room may only touch the sewer along the side it opens onto
			const ring = { x: room.x - 1, y: room.y - 1, width: room.width + 2, height: room.height + 2 };
			let ok = (room.x >= 0) && (room.y >= 0) && (room.x + room.width <= right) && (room.y + room.height <= bottom);
			for (let x = ring.x; ok && (x < ring.x + ring.width); ++x) {
				for (let y = ring.y; ok && (y < ring.y + ring.height); ++y) {
					const owner = b.cells.get(key(x, y));
					if (!owner) {
						continue;
					}
					const onSharedSide =
						((shared === 'bottom') && (y === room.y + room.height)) ||
						((shared === 'top') && (y === room.y - 1)) ||
						((shared === 'right') && (x === room.x + room.width)) ||
						((shared === 'left') && (x === room.x - 1));
					if (!(onSharedSide && (owner === 'sewer') && inside(s, x, y))) {
						ok = false;
					}
				}
			}
			// ... and must face the tunnel along the whole of that side, so the door opens onto a walkway
			ok = ok && sideEdges(room, shared).every(e => edgeCells(e).some(c => !inside(room, c.x, c.y) && (b.cells.get(key(c.x, c.y)) === 'sewer')));
			if (!ok) {
				continue;
			}

			const kind = Collections.draw([ 'store', 'store', 'lair', 'shrine' ]);
			const label = kind === 'store' ? 'Maintenance room' : (kind === 'lair' ? 'Lair' : 'Hidden shrine');
			b.addTile(room, kind === 'store' ? 'flagstone' : 'dirt', 'square', label);
			b.addRegion(`room-${rooms}`, room);
			b.addOpening(middleEdge(sideEdges(room, shared)), 'metal-door');
			switch (kind) {
				case 'store':
					b.place('boiler', room, { wall: true, notes: 'Pump boiler' });
					b.place('pipe', room, { wall: true });
					MapGeneratorLogic.furnish(b, room, 'storeroom');
					break;
				case 'lair':
					b.place('bed', room, { wall: true, notes: 'Filthy bedding', color: '5A4A3A' });
					b.place('chest', room, { wall: true });
					b.place('barrel', room, { wall: true });
					b.addSticker('bones', room.x + (room.width / 2), room.y + (room.height / 2), 1);
					break;
				case 'shrine': {
					b.place('altar', room, { wall: true });
					const fire = b.place('brazier', room, { wall: true });
					if (fire) {
						b.addLight(fire.position.x, fire.position.y, 4, { color: 'A0FF80', flicker: 0.4 });
					}
					b.addSticker('summoning-circle', room.x + (room.width / 2), room.y + (room.height / 2), Math.min(room.width, room.height) - 1);
					break;
				}
			}
			rooms += 1;
		}

		// Manholes: ladders up to the street, with a little light falling through
		const manholes = 2 + Random.randomNumber(2);
		for (let n = 0; n < manholes; ++n) {
			const t = Collections.draw(tunnels);
			if (!t) {
				break;
			}
			const s = shape(t);
			const horizontal = s.channel.height === 2;
			const spot = horizontal
				? { x: s.full.x + 3 + Random.randomNumber(Math.max(1, s.full.width - 6)), y: s.full.y }
				: { x: s.full.x, y: s.full.y + 3 + Random.randomNumber(Math.max(1, s.full.height - 6)) };
			if (b.isFree({ ...spot, width: 1, height: 1 })) {
				b.addTile({ ...spot, width: 1, height: 1 }, 'grating', 'square', 'Manhole');
				b.placeAt('ladder', spot.x, spot.y, 0, { occupy: false, notes: 'A ladder up to the street' });
				b.addLight(spot.x, spot.y, 3, { color: 'C8D4E8' });
			}
		}

		// Lanterns hung at most junctions, so the tunnels are not pitch black
		pads.filter(() => Random.randomNumber(10) < 7).forEach(pad => {
			b.addLight(xs[pad.i] - 1, ys[pad.j] - 1, pad.chamber ? 7 : 5, { color: 'D8B870', flicker: 0.25 });
		});

		// Grime
		for (let n = 0; n < size * 2; ++n) {
			const t = Collections.draw(all);
			const s = shape(t).full;
			b.addSticker(Collections.draw([ 'cracks', 'rubble', 'webbing', 'mushrooms', 'footprints' ] as MapStickerKind[]), s.x + Random.randomNumber(s.width) + 0.5, s.y + 0.5, 1);
		}

		b.addWalls(() => 'brick');
	};

	// #endregion

	// #region Starship

	/**
	 * A starship deck, floating in space: a central corridor with the engine room at the stern and the bridge in the bow,
	 * and matching rows of rooms either side, airlocks among them.
	 * A derelict ship is dimly lit, scorched and webbed, with some of its doors jammed open.
	 */
	static generateStarship = (roomCount: number, map: TacticalMap, derelict = false) => {
		const b = new MapBuilder(map);

		const pairs = Math.max(1, Math.ceil(Math.max(2, roomCount) / 2));
		const depth = 4 + Random.randomNumber(3);
		const widths = Array.from({ length: pairs }, () => 4 + Random.randomNumber(3));
		const engineWidth = 7 + Random.randomNumber(2);
		const length = Collections.sum(widths, w => w);
		const hullHeight = (depth * 2) + 2;
		const corridor: Rect = { x: engineWidth, y: depth, width: length, height: 2 };
		const engine: Rect = { x: 0, y: 0, width: engineWidth, height: hullHeight };
		const bridgeWidth = 6 + Random.randomNumber(2);
		const bridge: Rect = { x: engineWidth + length, y: 1, width: bridgeWidth, height: hullHeight - 2 };
		const nose: Rect = { x: bridge.x + bridge.width, y: depth - 1, width: 2, height: 4 };

		const metalLight = derelict ? 'FF5A40' : 'BFD8FF';
		const lightChance = derelict ? 4 : 10;
		const flicker = derelict ? 0.7 : 0.05;
		const door = (edge: Edge) => b.addOpening(edge, derelict && (Random.randomNumber(4) === 0) ? null : 'metal-door');

		// Space, then the hull
		b.addColorTile({ x: -6, y: -6, width: nose.x + nose.width + 12, height: hullHeight + 12 }, '070A14FF', 'Space');
		b.addTile(engine, 'metal', 'square', 'Engine room');
		b.addRegion('engine', engine);
		b.addTile(corridor, 'metal', 'square', 'Corridor');
		b.addRegion('corridor', corridor);
		b.addTile(bridge, 'metal', 'square', 'Bridge');
		b.addRegion('bridge', bridge);
		b.addTile(nose, 'metal', 'square', 'Bridge');
		b.addRegion('bridge', nose);

		// Matching rows of rooms; one of them, at least, is an airlock
		type ShipRoom = 'airlock' | 'quarters' | 'medbay' | 'cargo' | 'armoury' | 'galley' | 'lab' | 'teleporter';
		const shipLabels: Record<ShipRoom, string> = {
			airlock: 'Airlock',
			quarters: 'Crew quarters',
			medbay: 'Medbay',
			cargo: 'Cargo hold',
			armoury: 'Armoury',
			galley: 'Galley',
			lab: 'Laboratory',
			teleporter: 'Teleporter'
		};
		const slots: { rect: Rect, side: 'top' | 'bottom' }[] = [];
		let x = engineWidth;
		widths.forEach(w => {
			slots.push({ rect: { x: x, y: 0, width: w, height: depth }, side: 'top' });
			slots.push({ rect: { x: x, y: depth + 2, width: w, height: depth }, side: 'bottom' });
			x += w;
		});
		const pool: ShipRoom[] = Collections.shuffle([ 'medbay', 'cargo', 'armoury', 'galley', 'lab', 'teleporter', 'quarters', 'quarters', 'cargo', 'quarters' ] as ShipRoom[]);
		const airlocks = new Set(Collections.shuffle(slots.map((_, i) => i)).slice(0, slots.length >= 6 ? 2 : 1));
		const rooms = slots.map((slot, i) => ({ ...slot, id: `room-${i}`, type: airlocks.has(i) ? 'airlock' as ShipRoom : pool[i % pool.length] }));

		rooms.forEach(room => {
			b.addTile(room.rect, 'metal', 'square', shipLabels[room.type]);
			b.addRegion(room.id, room.rect);
			door(middleEdge(sharedEdges(room.rect, corridor)));
			if (room.type === 'airlock') {
				// The outer door, onto space
				b.addOpening(middleEdge(sideEdges(room.rect, room.side)), 'metal-door');
			}
		});

		// Doors at either end of the corridor
		sideEdges(corridor, 'left').forEach(e => door(e));
		sideEdges(corridor, 'right').forEach(e => door(e));

		// The bridge: viewports at the front, consoles along the walls, and the command chair
		sideEdges(nose, 'right').forEach(e => b.addOpening(e, 'window'));
		[ 'top', 'bottom' ].forEach(side => {
			const edges = sideEdges(bridge, side as Side);
			edges.slice(edges.length - 3).forEach(e => b.addOpening(e, 'window'));
		});
		for (let n = 0; n < 4; ++n) {
			b.place('console', bridge, { wall: true, color: derelict ? 'FF6040' : '', notes: 'Console' });
		}
		b.placeAt('chair', bridge.x + Math.floor(bridge.width / 2), corridor.y, 90, { color: '8A1F2B', notes: 'Command chair' });
		b.place('holo-table', bridge, { center: true, color: derelict ? 'FF6040' : '', notes: 'Tactical display' });
		b.place('chair', bridge, { center: true, color: '4A5568', notes: 'Helm' });

		// The engine room: the reactor, glowing, with conduits around it
		const core = { x: engine.x + Math.floor(engine.width / 2) - 1, y: corridor.y - 1 };
		b.placeAt('reactor', core.x, core.y, 0, { color: derelict ? 'FF6A30' : '', notes: 'Reactor core' });
		b.addLight(core.x + 1, core.y + 1, 7, { color: derelict ? 'FF7040' : '60E8FF', flicker: derelict ? 0.8 : 0.3 });
		b.reserve({ x: core.x - 1, y: core.y - 1, width: 5, height: 5 });
		[ { x: 1, y: 1 }, { x: engine.width - 2, y: 1 }, { x: 1, y: engine.height - 2 }, { x: engine.width - 2, y: engine.height - 2 } ].forEach(p => {
			b.placeAt('pillar', engine.x + p.x, engine.y + p.y, 0, { color: '5A6A7A', notes: 'Conduit' });
		});
		for (let n = 0; n < 2; ++n) {
			b.place('machinery', engine, { wall: true, notes: Random.randomBoolean() ? 'Generator' : 'Coolant pump' });
		}
		b.place('crate', engine, { wall: true, color: '6A7280', notes: 'Spare parts' });

		// Rooms
		rooms.forEach(room => {
			const r = room.rect;
			switch (room.type) {
				case 'airlock':
					b.addLight(r.x + Math.floor(r.width / 2), r.y + Math.floor(r.height / 2), 3, { color: 'FF4040', flicker: 0.2 });
					b.place('chest', r, { wall: true, color: 'C0C8D0', notes: 'Vacuum suits' });
					b.place('turret', r, { wall: true, notes: 'Security turret' });
					break;
				case 'quarters':
					for (let n = 0; n < 2 + Random.randomNumber(2); ++n) {
						b.place('bed', r, { wall: true, color: '4A5568', notes: 'Bunk' });
					}
					b.place('chest', r, { wall: true, color: '7A8A9A', notes: 'Locker' });
					break;
				case 'medbay':
					b.place('bed', r, { wall: true, color: 'E0E8F0', notes: 'Medical bed' });
					b.place('bed', r, { wall: true, color: 'E0E8F0', notes: 'Medical bed' });
					b.place('console', r, { wall: true, color: '50E090', notes: 'Diagnostic console' });
					b.place('cryo-pod', r, { wall: true, notes: 'Stasis pod' });
					b.place('chest', r, { wall: true, color: 'E0E8F0', notes: 'Medical supplies' });
					break;
				case 'cargo':
					for (let n = 0; n < Math.max(3, Math.floor((r.width * r.height) / 4)); ++n) {
						const kind = Collections.draw<MapFurnitureKind>([ 'cargo-container', 'cargo-container', 'crate', 'barrel' ]);
						const color = kind === 'cargo-container' ? Collections.draw([ 'B0603A', '3A6A9A', '5A7A3A', '8A8A8A' ]) : (Random.randomBoolean() ? 'C08A3A' : '6A7A8A');
						b.place(kind, r, { wall: n % 2 === 0, color: color, notes: 'Cargo' });
					}
					break;
				case 'armoury':
					b.place('bookshelf', r, { wall: true, color: '505A66', notes: 'Weapon rack' });
					b.place('bookshelf', r, { wall: true, color: '505A66', notes: 'Weapon rack' });
					b.place('chest', r, { wall: true, color: '505A66', notes: 'Ammunition' });
					break;
				case 'galley':
					b.place('table', r, { center: true, color: 'A0A8B0', notes: 'Mess table' });
					b.place('chair', r, { center: true, color: '4A5568' });
					b.place('chair', r, { center: true, color: '4A5568' });
					b.place('console', r, { wall: true, color: 'FFB040', notes: 'Food dispenser' });
					break;
				case 'lab':
					b.place('console', r, { wall: true, notes: 'Console' });
					b.place('cryo-pod', r, { wall: true, color: '70E0A0', notes: 'Specimen tank' });
					b.place('cryo-pod', r, { wall: true, color: '70E0A0', notes: 'Specimen tank' });
					b.place('table', r, { center: true, color: 'C0C8D0', notes: 'Workbench' });
					break;
				case 'teleporter':
					// The pad doesn't block movement, so reserve it by hand to keep the controls off it
					b.placeAt('teleport-pad', r.x + Math.floor(r.width / 2) - 1, r.y + Math.floor(r.height / 2) - 1, 0, { occupy: true, notes: 'Teleporter' });
					b.place('console', r, { wall: true, color: 'A070FF', notes: 'Teleporter controls' });
					b.addLight(r.x + Math.floor(r.width / 2), r.y + Math.floor(r.height / 2), 4, { color: 'A070FF', flicker: 0.4 });
					break;
			}
			if ((room.type !== 'airlock') && (room.type !== 'teleporter') && (Random.randomNumber(10) < lightChance)) {
				b.addLight(r.x + Math.floor(r.width / 2), r.y + Math.floor(r.height / 2), 5, { color: metalLight, flicker: flicker });
			}
		});

		// Corridor and bridge lighting
		for (let lx = corridor.x + 2; lx < corridor.x + corridor.width; lx += 6) {
			if (Random.randomNumber(10) < lightChance) {
				b.addLight(lx, corridor.y, 4, { color: metalLight, flicker: flicker });
			}
		}
		b.addLight(bridge.x + Math.floor(bridge.width / 2), bridge.y + 1, 6, { color: derelict ? 'FF5A40' : '9FE8FF', flicker: flicker });

		// Battle damage and worse
		if (derelict) {
			const marks: MapStickerKind[] = [ 'scorch', 'cracks', 'blood-smear', 'webbing', 'rubble', 'claw-marks', 'blood-splatter' ];
			const areas = [ corridor, engine, bridge, ...rooms.map(r => r.rect) ];
			// Kept out of the corridor, which it would block
			for (let n = 0; n < pairs + 1; ++n) {
				b.place('wreckage', Collections.draw([ engine, bridge, ...rooms.map(r => r.rect) ]), { color: '8A8E94', notes: 'Twisted wreckage' });
			}
			for (let n = 0; n < pairs * 4; ++n) {
				const a = Collections.draw(areas);
				b.addSticker(Collections.draw(marks), a.x + Random.randomNumber(a.width) + 0.5, a.y + Random.randomNumber(a.height) + 0.5, 1 + Random.randomNumber(2));
			}
		}

		b.addWalls(() => 'metal');
	};

	// #endregion

	// #region Temple

	/**
	 * A temple: an entrance hall, a long pillared nave lined with pews, side chapels opening off it through arches,
	 * an altar at the far end, and a sacristy behind.
	 */
	static generateTemple = (chapelCount: number, map: TacticalMap) => {
		const b = new MapBuilder(map);

		const pairs = Math.max(1, Math.ceil(chapelCount / 2));
		const width = Random.randomBoolean() ? 8 : 10;
		const mid = width / 2;
		const sacristy: Rect = { x: 1, y: 0, width: width - 2, height: 4 };
		const sanctuaryTop = sacristy.height;
		const sanctuaryHeight = 5;
		const bayTop = sanctuaryTop + sanctuaryHeight;
		const nave: Rect = { x: 0, y: sanctuaryTop, width: width, height: sanctuaryHeight + (pairs * 5) + 1 };
		const narthex: Rect = { x: 0, y: nave.y + nave.height, width: width, height: 3 };
		const ruined = Random.randomNumber(3) === 0;

		// Ground and approach
		b.addTile({ x: -8, y: -3, width: width + 16, height: narthex.y + narthex.height + 7 }, 'grass');
		b.addTile({ x: mid - 1, y: narthex.y + narthex.height, width: 2, height: 4 }, 'dirt');

		b.addTile(nave, 'flagstone', 'square', 'Nave');
		b.addTile({ x: 0, y: sanctuaryTop, width: width, height: sanctuaryHeight }, 'marble', 'square', 'Sanctuary');
		b.addRegion('nave', nave);
		b.addTile(narthex, 'flagstone', 'square', 'Entrance hall');
		b.addRegion('narthex', narthex);
		b.addTile(sacristy, 'wood', 'square', 'Sacristy');
		b.addRegion('sacristy', sacristy);

		// Doors: in through the entrance hall, and from the sanctuary into the sacristy
		sideEdges(narthex, 'bottom').filter(e => (e.x === mid - 1) || (e.x === mid)).forEach(e => b.addOpening(e, 'door'));
		sideEdges(narthex, 'top').filter(e => (e.x === mid - 1) || (e.x === mid)).forEach(e => b.addOpening(e, 'door'));
		// Stained glass either side of the sanctuary
		[ 'left', 'right' ].forEach(side => {
			sideEdges(nave, side as Side).filter(e => (e.y > sanctuaryTop) && (e.y < bayTop - 1)).forEach(e => b.addOpening(e, 'stained-glass'));
		});
		const sacristyDoorX = Random.randomBoolean() ? sacristy.x : sacristy.x + sacristy.width - 1;
		b.addOpening({ orientation: 'h', x: sacristyDoorX, y: sacristy.y + sacristy.height }, 'door');

		// The altar, flanked by braziers, with statues in the corners
		b.placeAt('altar', mid - 1, sanctuaryTop + 1, 0, { notes: 'High altar' });
		[ mid - 2, mid + 1 ].forEach(x => {
			if (b.placeAt('brazier', x, sanctuaryTop + 1)) {
				b.addLight(x, sanctuaryTop + 1, 6, { color: 'FF9A40', flicker: 0.35 });
			}
		});
		const statueColor = Collections.draw([ '', 'C9B27A', '6E7F7A' ]);
		b.placeAt('statue', 0, sanctuaryTop, 0, { color: statueColor });
		b.placeAt('statue', width - 1, sanctuaryTop, 0, { color: statueColor });
		const bannerColor = Collections.draw([ '7A1F2B', '2A3A7A', 'E8E0C8' ]);
		b.placeAt('banner', 1, sanctuaryTop, 0, { color: bannerColor });
		b.placeAt('banner', width - 2, sanctuaryTop, 0, { color: bannerColor });
		b.addSticker(Random.randomBoolean() ? 'sigil' : 'summoning-circle', mid, sanctuaryTop + 3.5, 2);
		b.reserve({ x: mid - 1, y: sanctuaryTop + 2, width: 2, height: 3 });

		// A runner down the aisle
		b.placeAt('rug', mid - 1, bayTop, 0, { width: 2, height: nave.y + nave.height - bayTop, occupy: false, color: '7A1F2B' });
		b.reserve({ x: mid - 1, y: bayTop, width: 2, height: nave.y + nave.height - bayTop });

		// Pillars down each side, and pews between them and the aisle
		for (let y = bayTop + 1; y < nave.y + nave.height - 1; y += 3) {
			b.placeAt('pillar', 1, y);
			b.placeAt('pillar', width - 2, y);
		}
		for (let y = bayTop + 1; y < nave.y + nave.height - 1; y += 2) {
			const left = { x: 2, width: mid - 3 };
			const right = { x: mid + 1, width: mid - 3 };
			[ left, right ].forEach(side => {
				if (side.width > 0) {
					b.placeAt('table', side.x, y, 0, { width: side.width, height: 1, notes: 'Pew', color: '6B4423' });
				}
			});
		}

		// Side chapels, in mirrored pairs, opening onto the nave through arches
		for (let i = 0; i < pairs; ++i) {
			const y = bayTop + (i * 5) + 1;
			const kind = Collections.draw([ 'shrine', 'tomb', 'statue' ]);
			[ { x: -4, facing: 'left' as Side }, { x: width, facing: 'right' as Side } ].forEach((side, s) => {
				const chapel: Rect = { x: side.x, y: y, width: 4, height: 4 };
				const id = `chapel-${i}-${s}`;
				b.addTile(chapel, 'flagstone', 'square', kind === 'tomb' ? 'Tomb' : 'Chapel');
				b.addRegion(id, chapel);
				sharedEdges(chapel, nave).filter(e => (e.y === y + 1) || (e.y === y + 2)).forEach(e => b.addOpening(e, null));

				const backX = side.facing === 'left' ? chapel.x : chapel.x + chapel.width - 1;
				const rotation = side.facing === 'left' ? 270 : 90;
				switch (kind) {
					case 'shrine':
						b.placeAt('altar', backX, y + 1, rotation);
						b.addLight(backX, y + 1, 3, { color: 'FFD080', flicker: 0.3 });
						break;
					case 'tomb':
						b.placeAt('sarcophagus', chapel.x + 1, y + 1, 90);
						b.addSticker('bones', chapel.x + 2.5, y + 3, 1);
						if (ruined || Random.randomBoolean()) {
							b.addSticker('webbing', backX + 0.5, y + 0.5, 2);
						}
						break;
					case 'statue':
						b.placeAt('statue', backX, y + 1, rotation, { color: statueColor });
						b.placeAt('brazier', backX, y + 2);
						b.addLight(backX, y + 2, 4, { color: 'FF9A40', flicker: 0.3 });
						break;
				}
			});
		}

		// The sacristy
		MapGeneratorLogic.furnish(b, sacristy, 'study');
		b.place('chest', sacristy, { wall: true });

		b.addLight(mid, narthex.y + 1, 4, { color: 'FFC070', flicker: 0.2 });
		if (ruined) {
			for (let n = 0; n < 1 + Random.randomNumber(pairs + 1); ++n) {
				b.place('rubble-pile', nave, { notes: 'Fallen masonry' });
			}
			const marks: MapStickerKind[] = [ 'rubble', 'cracks', 'rubble', 'webbing', 'roots' ];
			for (let n = 0; n < pairs + 3; ++n) {
				b.addSticker(Collections.draw(marks), Random.randomNumber(width) + 0.5, nave.y + Random.randomNumber(nave.height) + 0.5, 1 + Random.randomNumber(3));
			}
		}

		b.addWalls(() => 'masonry');
	};

	// #endregion

	// #region Graveyard

	/**
	 * A fenced graveyard: rows of graves either side of a gravel path, leading from an iron gate to a mausoleum
	 * with stairs down to the crypt. Some graves are fresh or dug open; yews stand outside the fence and fog drifts between the stones.
	 */
	static generateGraveyard = (size: number, map: TacticalMap) => {
		const b = new MapBuilder(map);

		const cols = 3 + Math.floor(size / 2);
		const rows = 2 + size;
		const sideWidth = cols * 2;
		const width = (sideWidth * 2) + 4;
		const mid = width / 2;
		const mausoleum: Rect = { x: mid - 3, y: 1, width: 6, height: 5 };
		const graveTop = mausoleum.y + mausoleum.height + 2;
		const height = graveTop + (rows * 3);
		const yard: Rect = { x: 0, y: 0, width: width, height: height };
		const path: Rect = { x: mid - 1, y: mausoleum.y + mausoleum.height, width: 2, height: height - mausoleum.y - mausoleum.height };

		b.addTile({ x: -4, y: -3, width: width + 8, height: height + 8 }, 'grass');
		b.addTile(yard, 'grass', 'square', 'Graveyard');
		b.addRegion('yard', yard);
		b.addTile(path, 'gravel', 'square', 'Path');
		b.addTile({ x: mid - 1, y: height, width: 2, height: 5 }, 'gravel');
		b.reserve(path);

		// The gate
		sideEdges(yard, 'bottom').filter(e => (e.x === mid - 1) || (e.x === mid)).forEach(e => b.addOpening(e, 'portcullis'));

		// The mausoleum, with sarcophagi either side of the stairs down
		b.addTile(mausoleum, 'marble', 'square', 'Mausoleum');
		b.addRegion('mausoleum', mausoleum);
		sideEdges(mausoleum, 'bottom').filter(e => (e.x === mid - 1) || (e.x === mid)).forEach(e => b.addOpening(e, 'door'));
		b.placeAt('stairs', mid - 1, mausoleum.y, 180, { width: 2, height: 2, occupy: true, notes: 'Stairs down to the crypt' });
		b.placeAt('sarcophagus', mausoleum.x, mausoleum.y + 1, 0);
		b.placeAt('sarcophagus', mausoleum.x + mausoleum.width - 1, mausoleum.y + 1, 0);
		if (Random.randomBoolean()) {
			b.placeAt('statue', mausoleum.x, mausoleum.y + mausoleum.height - 1, 0, { color: '9A9A94', notes: 'Weeping angel' });
		}

		// Rows of graves, headstone at the top of each plot
		const stoneColors = [ '8C8C86', '7A7A74', '9A968A', '6E6E6A' ];
		const lefts = Array.from({ length: cols }, (_, c) => 1 + (c * 2));
		const rights = Array.from({ length: cols }, (_, c) => sideWidth + 4 + (c * 2));
		let open = 0;
		for (let r = 0; r < rows; ++r) {
			const y = graveTop + (r * 3);
			[ ...lefts, ...rights ].forEach(x => {
				const roll = Random.randomNumber(20);
				// At least one grave is open: the last plot of the last row, if none has been dug yet
				const mustOpen = (open === 0) && (r === rows - 1) && (x === rights[rights.length - 1]);
				if ((roll < 3) && !mustOpen) {
					// An empty plot
					return;
				}
				if ((roll < 5) || mustOpen) {
					// Dug open, with a coffin in it
					b.addTile({ x: x, y: y, width: 1, height: 2 }, 'dirt', 'square', 'Open grave');
					b.placeAt('coffin', x, y, 0);
					b.addSticker('bones', x + 1.5, y + 1, 1);
					open += 1;
					return;
				}
				// A headstone, with the grave mound in front of it (bare earth if it's fresh)
				b.addTile({ x: x, y: y + 1, width: 1, height: 1 }, roll < 7 ? 'mud' : 'dirt', 'rounded', roll < 7 ? 'Fresh grave' : 'Grave');
				b.placeAt('gravestone', x, y, 0, { color: Collections.draw(stoneColors) });
				if (Random.randomNumber(6) === 0) {
					b.addSticker('flowers', x + 0.5, y + 1.5, 1);
				}
			});
		}

		// Yews outside the fence
		for (let n = 0; n < 2 + Random.randomNumber(3); ++n) {
			const left = Random.randomBoolean();
			b.addTree(left ? -2 : width + 1, 2 + Random.randomNumber(height - 4), { trunk: '3E2E1E', notes: 'Yew' });
		}

		// Fog drifting between the stones
		for (let n = 0; n < 2 + Math.floor(size / 2); ++n) {
			b.addSticker('fog', 1 + Random.randomNumber(width - 2), graveTop + Random.randomNumber(height - graveTop), 3 + Random.randomNumber(3));
		}

		// No lights: one lantern would plunge the rest of this outdoor map into darkness
		b.addWalls((a, c) => ((a === 'mausoleum') || (c === 'mausoleum') ? 'masonry' : 'iron-fence'));
	};

	// #endregion

	// #region War camp

	/**
	 * A camp inside a palisade: a command tent at the back, an avenue from the gate up to it,
	 * and tents, campfires, weapon racks, supplies, a forge and prisoners' cages on a grid either side.
	 */
	static generateWarCamp = (size: number, map: TacticalMap) => {
		const b = new MapBuilder(map);

		const cell = 4;
		let cols = 3 + Math.ceil(size / 2);
		if (cols % 2 === 0) {
			cols += 1;
		}
		const rows = 3 + Math.floor(size / 3);
		const camp: Rect = { x: 0, y: 0, width: (cols * cell) + 1, height: (rows * cell) + 1 };
		const midCol = Math.floor(cols / 2);
		const gateX = 1 + (midCol * cell) + 1;

		b.addTile({ x: -5, y: -5, width: camp.width + 10, height: camp.height + 10 }, 'grass');
		b.addTile(camp, 'dirt', 'square', 'War camp');
		b.addRegion('camp', camp);
		b.addTile({ x: gateX - 1, y: camp.height, width: 3, height: 5 }, 'dirt', 'square', 'Track');
		sideEdges(camp, 'bottom').filter(e => (e.x === gateX) || (e.x === gateX + 1)).forEach(e => b.addOpening(e, 'door'));
		for (let y = camp.height + 1; y < camp.height + 5; y += 2) {
			b.addSticker('wheel-ruts', gateX + 1, y, 2, 90);
		}

		// The avenue from the gate to the command tent is kept clear
		b.reserve({ x: 1 + (midCol * cell), y: 1 + cell, width: 3, height: camp.height - cell - 1 });

		// The command tent, flanked by banners
		const command = { x: 1 + (midCol * cell), y: 1 };
		const colors = Collections.draw([ [ '8A1F2B', 'D8B050' ], [ '2A3A7A', 'E8E0C8' ], [ '2A5A2A', 'C8A050' ], [ '1E1E1E', 'A02020' ] ]);
		b.placeAt('tent', command.x, command.y, 0, { color: colors[0], notes: 'Command tent' });
		b.placeAt('banner', command.x - 1, command.y, 0, { color: colors[0] });
		b.placeAt('banner', command.x + 3, command.y, 0, { color: colors[0] });

		// Everything else on the grid
		const cells: Rect[] = [];
		for (let c = 0; c < cols; ++c) {
			for (let r = 0; r < rows; ++r) {
				if (c !== midCol) {
					cells.push({ x: 1 + (c * cell), y: 1 + (r * cell), width: 3, height: 3 });
				}
			}
		}
		const shuffled = Collections.shuffle(cells);
		const tents = Math.min(shuffled.length - 2, 3 + (size * 2));
		const tentColors = [ 'C8B48A', 'A89A78', '8A9A6A', 'A07A5A' ];
		const features = [ 'fire', 'armoury', 'supplies', 'forge', 'cages', 'fire', 'training' ];
		shuffled.forEach((r, n) => {
			if (n < tents) {
				b.placeAt('tent', r.x, r.y, 0, { color: Collections.draw(tentColors) });
				return;
			}
			switch (features[(n - tents) % features.length]) {
				case 'fire':
					b.placeAt('campfire', r.x + 1, r.y + 1);
					b.placeAt('bed', r.x, r.y, 0, { notes: 'Bedroll', color: '4E6B3A' });
					b.placeAt('bed', r.x + 2, r.y + 1, 0, { notes: 'Bedroll', color: '6B5A3A' });
					break;
				case 'armoury':
					b.place('weapon-rack', r, { wall: true });
					b.place('weapon-rack', r, { wall: true });
					b.place('crate', r, { notes: 'Arrows' });
					break;
				case 'supplies':
					b.place(Random.randomBoolean() ? 'cart' : 'haystack', r);
					for (let i = 0; i < 3; ++i) {
						b.place(Random.randomBoolean() ? 'crate' : 'barrel', r);
					}
					break;
				case 'forge':
					b.placeAt('campfire', r.x, r.y, 0, { notes: 'Forge' });
					b.placeAt('anvil', r.x + 1, r.y + 1);
					b.place('barrel', r, { notes: 'Quench barrel' });
					break;
				case 'cages':
					b.placeAt('cage', r.x, r.y, 0, { notes: 'Prisoner cage' });
					b.placeAt('cage', r.x + 2, r.y, 0, { notes: 'Prisoner cage' });
					b.addSticker('bones', r.x + 1.5, r.y + 2.5, 1);
					break;
				case 'training':
					[ r.x, r.x + 2 ].forEach(x => {
						const dummy = b.placeAt('statue', x, r.y + 1, 0, { color: '8A5A2B', notes: 'Training dummy' });
						if (dummy) {
							dummy.blocksLineOfSight = false;
						}
					});
					b.placeAt('weapon-rack', r.x, r.y + 2, 0);
					break;
			}
		});

		// Churned-up ground
		for (let n = 0; n < cols + rows; ++n) {
			b.addSticker(Random.randomBoolean() ? 'footprints' : 'grass-tufts', 1 + Random.randomNumber(camp.width - 2), 1 + Random.randomNumber(camp.height - 2), 2);
		}

		// No lights: the campfires are lit, but a light would plunge the rest of this outdoor map into darkness
		b.addWalls(() => 'palisade');
	};

	// #endregion

	// #region Ship

	/**
	 * A sailing ship at sea: a railed deck with a raised quarterdeck and the wheel at the stern, masts amidships,
	 * a cargo hatch, cannon along both sides, and a rowing boat trailing behind.
	 */
	static generateShip = (size: number, map: TacticalMap) => {
		const b = new MapBuilder(map);

		const beam = 7;
		const length = 16 + (size * 2);
		const stern = 4;
		const bowInsets = [ 1, 1, 2, 3 ];
		const bowX = length - bowInsets.length;
		const deck: Rect = { x: stern, y: 0, width: bowX - stern, height: beam };
		const quarterdeck: Rect = { x: 0, y: 0, width: stern, height: beam };

		b.addTile({ x: -7, y: -5, width: length + 12, height: beam + 10 }, 'water', 'square', 'Open sea');
		b.addTile(quarterdeck, 'wood', 'square', 'Quarterdeck (raised)');
		b.addRegion('quarterdeck', quarterdeck);
		b.addTile(deck, 'wood', 'square', 'Main deck');
		b.addRegion('deck', deck);
		bowInsets.forEach((inset, i) => {
			const column = { x: bowX + i, y: inset, width: 1, height: beam - (inset * 2) };
			b.addTile(column, 'wood', 'square', 'Forecastle');
			b.addRegion('deck', column);
		});

		// Steps up to the quarterdeck, near each rail
		[ 1, beam - 2 ].forEach(y => {
			b.addOpening({ orientation: 'v', x: stern, y: y }, null);
			b.placeAt('stairs', stern, y, 270, { occupy: true, notes: 'Steps up to the quarterdeck' });
		});

		// The wheel, and a lantern-less stern
		const centre = Math.floor(beam / 2);
		b.placeAt('ships-wheel', 1, centre, 90, { notes: 'The wheel' });
		b.placeAt('chest', 0, 0, 0, { notes: 'Captain\'s chest' });

		// Masts, with the cargo hatch between them
		// Each is drawn across three squares so the yard and rigging span the deck; the rigging can be walked through,
		// so the piece doesn't block movement, and its notes say the mast's own square does
		const addMast = (x: number, notes: string) => {
			const mast = b.placeAt('mast', x - 1, centre - 1, 90, { width: 3, height: 3, occupy: false, notes: `${notes} (the centre square is blocked)` });
			if (mast) {
				mast.blocksMovement = false;
			}
			b.reserve({ x: x - 1, y: centre - 1, width: 3, height: 3 });
		};
		const mainX = stern + Math.floor(deck.width / 2);
		addMast(mainX, 'Mainmast');
		addMast(bowX - 2, 'Foremast');
		if (deck.width >= 18) {
			addMast(stern + 3, 'Mizzenmast');
		}
		const hatch = { x: mainX - 3, y: centre - 1, width: 2, height: 3 };
		b.addTile(hatch, 'grating', 'square', 'Cargo hatch');
		b.reserve(hatch);

		// Cannon along both sides, muzzles out over the rail
		for (let x = stern + 3; x < bowX - 1; x += 3) {
			b.placeAt('cannon', x, 0, 180);
			b.placeAt('cannon', x, beam - 2, 0);
		}

		// Cargo lashed down on deck
		for (let n = 0; n < 3 + size; ++n) {
			b.place(Collections.draw<MapFurnitureKind>([ 'barrel', 'barrel', 'crate' ]), { x: stern + 1, y: 2, width: deck.width - 2, height: beam - 4 });
		}

		// A rowing boat on a line astern
		b.addTile({ x: -4, y: centre - 1, width: 2, height: 3 }, 'wood', 'rounded', 'Rowing boat');

		b.addWalls(() => 'railing');
	};

	// #endregion

	// #region Mine

	/**
	 * A mine: a timbered main shaft with rails running in from the entrance, and side tunnels off it,
	 * each ending in a chamber: an ore vein, a cave-in, a shaft, a storeroom, a flooded working or the miners' rest.
	 */
	static generateMine = (chambers: number, map: TacticalMap) => {
		const b = new MapBuilder(map);

		const spacing = 7;
		const length = 6 + (chambers * spacing);
		const main: Rect = { x: 0, y: 0, width: length, height: 3 };

		// The way in, from the open air
		b.addTile({ x: -7, y: -3, width: 7, height: 9 }, 'dirt', 'square', 'Mine entrance');
		b.addTile(main, 'cave', 'square', 'Main shaft');
		b.addRegion('mine', main);
		sideEdges(main, 'left').forEach(e => b.addOpening(e, null));
		b.placeAt('rails', -5, 1, 0, { width: length + 4, height: 1, occupy: false });
		b.placeAt('mine-cart', -4, 1, 90, { notes: 'Ore cart' });
		b.placeAt('haystack', -7, 3, 0, { notes: 'Fodder' });
		b.addLight(-4, 1, 7, { color: 'FFF4E0' });

		// Side tunnels, alternately up and down, each ending in a chamber
		const kinds = Collections.shuffle([ 'vein', 'collapse', 'shaft', 'store', 'flooded', 'rest' ]);
		const entries: number[] = [];
		for (let i = 0; i < chambers; ++i) {
			const bx = 4 + (i * spacing);
			const up = i % 2 === 0;
			const len = 3 + Random.randomNumber(4);
			const tunnel: Rect = up ? { x: bx, y: -len, width: 2, height: len } : { x: bx, y: 3, width: 2, height: len };
			const w = 5 + Random.randomNumber(3);
			const h = 4 + Random.randomNumber(3);
			const room: Rect = { x: bx - Math.floor((w - 2) / 2), y: up ? -len - h : 3 + len, width: w, height: h };
			entries.push(bx);
			b.addTile(tunnel, 'cave', 'square', 'Tunnel');
			b.addRegion('mine', tunnel);
			const kind = kinds[i % kinds.length];
			const label = { vein: 'Ore vein', collapse: 'Cave-in', shaft: 'Shaft', store: 'Storeroom', flooded: 'Flooded working', rest: 'Miners\' rest' }[kind]!;
			b.addTile(room, 'cave', 'rounded', label);
			b.addRegion('mine', room);
			// Keep the way in clear
			b.reserve(up ? { x: bx, y: room.y + room.height - 1, width: 2, height: 1 } : { x: bx, y: room.y, width: 2, height: 1 });

			const cx = room.x + Math.floor(room.width / 2);
			const cy = room.y + Math.floor(room.height / 2);
			switch (kind) {
				case 'vein':
					for (let n = 0; n < 4; ++n) {
						b.place('crystal', room, { wall: true, color: Collections.draw([ 'FFC040', 'E0A030', 'C0C8D0' ]), notes: 'Ore vein' });
					}
					b.place('mine-cart', room);
					b.addSticker('rubble', cx + 0.5, cy + 0.5, 2);
					b.addLight(cx, cy, 4, { color: 'FFB060', flicker: 0.3 });
					break;
				case 'collapse':
					b.place('rubble-pile', room, { center: true, color: '6A6460', notes: 'Cave-in' });
					b.place('rubble-pile', room, { color: '6A6460', notes: 'Cave-in' });
					for (let n = 0; n < 2; ++n) {
						b.place('pillar', room, { color: '6A6460', notes: 'Fallen rock' });
					}
					for (let n = 0; n < 3; ++n) {
						b.addSticker(Random.randomBoolean() ? 'rubble' : 'cracks', room.x + 0.5 + Random.randomNumber(room.width), room.y + 0.5 + Random.randomNumber(room.height), 2);
					}
					break;
				case 'shaft': {
					const pit = { x: cx - 1, y: cy - 1, width: 2, height: 2 };
					b.addTile(pit, 'chasm', 'square', 'Shaft: a long drop');
					b.reserve({ x: pit.x - 1, y: pit.y - 1, width: 4, height: 4 });
					b.placeAt('ladder', pit.x, pit.y, 0, { occupy: false, notes: 'A ladder down the shaft' });
					b.addLight(cx, room.y + (up ? 0 : room.height - 1), 4, { color: 'FFB060', flicker: 0.3 });
					break;
				}
				case 'store':
					b.place('workbench', room, { wall: true });
					for (let n = 0; n < 4; ++n) {
						b.place(Random.randomBoolean() ? 'crate' : 'barrel', room, { wall: true, notes: n === 0 ? 'Blasting powder' : '' });
					}
					b.addLight(cx, cy, 4, { color: 'FFB060', flicker: 0.3 });
					break;
				case 'flooded':
					b.addTile({ x: room.x + 1, y: room.y + 1, width: room.width - 2, height: room.height - 2 }, 'water', 'rounded', 'Flood water');
					break;
				case 'rest':
					b.placeAt('campfire', cx, cy, 0);
					b.place('bed', room, { wall: true, notes: 'Bunk' });
					b.place('bed', room, { wall: true, notes: 'Bunk' });
					b.place('table', room, { wall: true });
					b.addLight(cx, cy, 5, { color: 'FF9A40', flicker: 0.4 });
					break;
			}
		}

		// Pit props along the main shaft, clear of the side tunnels, with lanterns hung between them
		for (let x = 3; x < length - 1; x += 4) {
			if (entries.some(bx => (x >= bx - 1) && (x <= bx + 2))) {
				continue;
			}
			b.placeAt('support-beam', x, 0, 0);
			b.placeAt('support-beam', x, 2, 180);
		}
		for (let x = 2; x < length; x += 8) {
			b.addLight(x, 1, 4, { color: 'FFB060', flicker: 0.3 });
		}
		b.placeAt('mine-cart', length - 3, 1, 90, { notes: 'Ore cart' });
		for (let n = 0; n < chambers; ++n) {
			b.addSticker(Random.randomBoolean() ? 'rubble' : 'footprints', 1 + Random.randomNumber(length - 2), 1, 1);
		}

		b.addWalls(() => 'rock');
	};

	// #endregion

	// #region Fortress

	/**
	 * A castle: a battlemented curtain wall with a tower at each corner and a gatehouse with portcullises.
	 * The keep stands against the back wall (a great hall with a throne, flanked by a kitchen and an armoury);
	 * stables and a barracks line the sides of the courtyard, which has a well in the middle.
	 */
	static generateFortress = (size: number, map: TacticalMap) => {
		const b = new MapBuilder(map);

		const width = 24 + (size * 2);
		const height = 22 + (size * 2);
		const mid = width / 2;
		const tower = 4;
		const bailey: Rect = { x: 0, y: 0, width: width, height: height };

		b.addTile({ x: -6, y: -6, width: width + 12, height: height + 14 }, 'grass');
		b.addTile({ x: mid - 1, y: height, width: 2, height: 8 }, 'dirt', 'square', 'Approach');
		b.addTile(bailey, 'cobblestone', 'square', 'Courtyard');
		b.addRegion('bailey', bailey);

		// Corner towers, each with a door into the courtyard and stairs up to the wall walk
		const towers: { rect: Rect, door: Side }[] = [
			{ rect: { x: 0, y: 0, width: tower, height: tower }, door: 'bottom' },
			{ rect: { x: width - tower, y: 0, width: tower, height: tower }, door: 'bottom' },
			{ rect: { x: 0, y: height - tower, width: tower, height: tower }, door: 'top' },
			{ rect: { x: width - tower, y: height - tower, width: tower, height: tower }, door: 'top' }
		];
		towers.forEach((t, i) => {
			b.addTile(t.rect, 'flagstone', 'square', 'Tower');
			b.addRegion(`tower-${i}`, t.rect);
			b.addOpening(middleEdge(sideEdges(t.rect, t.door)), 'door');
			b.placeAt('stairs', t.rect.x + 1, t.rect.y + 1, 0, { width: 2, height: 2, occupy: true, notes: 'Spiral stairs up to the wall walk' });
			b.place(Collections.draw<MapFurnitureKind>([ 'crate', 'barrel', 'weapon-rack' ]), t.rect, { wall: true });
		});

		// The gatehouse, with a portcullis at each end of the passage
		const gate: Rect = { x: mid - 2, y: height - 3, width: 4, height: 3 };
		b.addTile(gate, 'flagstone', 'square', 'Gatehouse');
		b.addRegion('gatehouse', gate);
		[ 'top', 'bottom' ].forEach(side => {
			sideEdges(gate, side as Side).filter(e => (e.x === mid - 1) || (e.x === mid)).forEach(e => b.addOpening(e, 'portcullis'));
		});
		b.reserve({ x: mid - 1, y: gate.y - 2, width: 2, height: 5 });
		b.placeAt('weapon-rack', gate.x, gate.y, 270, { notes: 'Guard post' });
		b.placeAt('chair', gate.x + gate.width - 1, gate.y + 1, 90, { notes: 'Guard post' });
		[ gate.x - 1, gate.x + gate.width ].forEach(x => b.addLight(x, height, 5, { color: 'FF9A40', flicker: 0.35 }));

		// The keep, against the back wall between the towers
		const keepWidth = width - (tower * 2);
		const keepHeight = 8 + Math.floor(size / 3);
		const side = keepWidth >= 18 ? 5 : 4;
		const hall: Rect = { x: tower + side, y: 0, width: keepWidth - (side * 2), height: keepHeight };
		const kitchen: Rect = { x: tower, y: 0, width: side, height: keepHeight };
		const armoury: Rect = { x: hall.x + hall.width, y: 0, width: side, height: keepHeight };
		b.addTile(hall, 'marble', 'square', 'Great hall');
		b.addRegion('hall', hall);
		b.addTile(kitchen, 'flagstone', 'square', 'Kitchen');
		b.addRegion('kitchen', kitchen);
		b.addTile(armoury, 'flagstone', 'square', 'Armoury');
		b.addRegion('armoury', armoury);
		sideEdges(hall, 'bottom').filter(e => (e.x === Math.floor(mid) - 1) || (e.x === Math.floor(mid))).forEach(e => b.addOpening(e, 'door'));
		b.addOpening(middleEdge(sharedEdges(kitchen, hall)), 'door');
		b.addOpening(middleEdge(sharedEdges(armoury, hall)), 'door');
		b.addOpening(middleEdge(sideEdges(kitchen, 'bottom')), 'door');

		// The great hall: the throne on a dais, banners, a long table, and braziers
		const heraldry = Collections.draw([ [ '8A1F2B', 'D8B050' ], [ '2A3A7A', 'E8E0C8' ], [ '2A5A2A', 'C8A050' ], [ '3A2A4A', 'C0C0C8' ] ]);
		const throneX = Math.floor(mid) - 1;
		b.placeAt('rug', throneX - 1, 0, 0, { width: 4, height: 2, occupy: false, color: heraldry[0] });
		b.placeAt('throne', throneX, 0, 0, { color: heraldry[1] });
		b.placeAt('throne', throneX + 1, 0, 0, { color: heraldry[1], notes: 'Consort\'s throne' });
		[ hall.x, hall.x + hall.width - 1 ].forEach(x => b.placeAt('banner', x, 0, 0, { color: heraldry[0] }));
		b.placeAt('rug', throneX, 2, 0, { width: 2, height: keepHeight - 2, occupy: false, color: heraldry[0] });
		b.reserve({ x: throneX, y: 2, width: 2, height: keepHeight - 2 });
		[ hall.x + 1, hall.x + hall.width - 2 ].forEach(x => {
			b.placeAt('table', x, 3, 0, { width: 1, height: keepHeight - 5, notes: 'Feasting table' });
		});
		[ throneX - 2, throneX + 3 ].forEach(x => {
			if (b.placeAt('brazier', x, 1)) {
				b.addLight(x, 1, 6, { color: 'FF9A40', flicker: 0.35 });
			}
		});
		MapGeneratorLogic.furnish(b, kitchen, 'kitchen');
		for (let n = 0; n < 3; ++n) {
			b.place('weapon-rack', armoury, { wall: true });
		}
		b.place('chest', armoury, { wall: true, notes: 'Armour' });
		b.place('anvil', armoury, { center: true });
		b.addLight(armoury.x + 1, armoury.y + Math.floor(armoury.height / 2), 4, { color: 'FFB060', flicker: 0.3 });

		// Stables down one side of the courtyard, open to it, and a barracks down the other
		const wingTop = keepHeight + 1;
		const wingHeight = height - tower - wingTop - 1;
		const stables: Rect = { x: 0, y: wingTop, width: 3, height: wingHeight };
		const barracks: Rect = { x: width - 4, y: wingTop, width: 4, height: wingHeight };
		b.addTile(stables, 'straw', 'square', 'Stables');
		b.addRegion('stables', stables);
		for (let y = stables.y; y < stables.y + stables.height - 1; y += 3) {
			b.placeAt('trough', 0, y, 270, { width: 1, height: 2 });
			if (Random.randomBoolean()) {
				b.placeAt('haystack', 1, y + 1, 0, { width: 1, height: 1 });
			}
		}
		b.addTile(barracks, 'wood', 'square', 'Barracks');
		b.addRegion('barracks', barracks);
		b.addOpening(middleEdge(sideEdges(barracks, 'left')), 'door');
		for (let y = barracks.y; y < barracks.y + barracks.height - 1; y += 2) {
			b.placeAt('bed', barracks.x + barracks.width - 2, y, 90, { notes: 'Bunk' });
		}
		b.place('table', { x: barracks.x, y: barracks.y, width: 2, height: barracks.height });
		b.place('chest', barracks, { wall: true });

		// The courtyard: a well in the middle, the smithy's anvil, carts, a woodpile and the training ground
		const yard: Rect = { x: 4, y: wingTop + 1, width: width - 9, height: height - tower - wingTop - 2 };
		b.placeAt('well', Math.floor(mid) - 1, wingTop + Math.floor(yard.height / 2) - 1, 0, { width: 2, height: 2 });
		b.place('woodpile', yard, { notes: 'Firewood' });
		b.place('cart', yard);
		b.place('campfire', yard, { notes: 'Smithy forge' });
		b.place('anvil', yard);
		for (let n = 0; n < 2; ++n) {
			const dummy = b.place('statue', yard, { color: '8A5A2B', notes: 'Training dummy' });
			if (dummy) {
				dummy.blocksLineOfSight = false;
			}
		}
		for (let n = 0; n < 2 + size; ++n) {
			b.place(Random.randomBoolean() ? 'crate' : 'barrel', yard);
		}
		// Lamps on posts across the courtyard
		for (let x = 6; x < width - 5; x += 7) {
			[ wingTop + 2, height - tower - 2 ].forEach(y => b.addLight(x, y, 8, { color: 'FFC070', flicker: 0.25 }));
		}

		b.addWalls((a, c) => {
			if (!a || !c) {
				return 'battlement';
			}
			if ((a === 'stables') || (c === 'stables')) {
				return ((a === 'bailey') || (c === 'bailey')) ? null : 'masonry';
			}
			if ((a === 'barracks') || (c === 'barracks')) {
				return 'wood';
			}
			return 'masonry';
		});
	};

	// #endregion

	// #region Ruins

	/**
	 * Overgrown ruins: the shells of old stone buildings with their walls fallen in places, among grass and trees.
	 * Floors are cracked and mossy, rubble lies where walls came down, columns have toppled,
	 * and the largest ruin is a pillared hall with a broken statue.
	 */
	static generateRuins = (size: number, map: TacticalMap) => {
		const b = new MapBuilder(map);

		const width = 28 + (size * 4);
		const height = 20 + (size * 3);
		b.addTile({ x: 0, y: 0, width: width, height: height }, 'grass');
		for (let n = 0; n < Math.floor((width * height) / 90); ++n) {
			const s = 3 + Random.randomNumber(4);
			b.addTile({ x: Random.randomNumber(width - s), y: Random.randomNumber(height - s), width: s, height: s }, 'undergrowth', 'circle');
		}

		// Lay out the ruins without overlaps, keeping a gap between them
		const ruins: Rect[] = [];
		const fits = (r: Rect) => (r.x >= 1) && (r.y >= 1) && (r.x + r.width <= width - 1) && (r.y + r.height <= height - 1)
			&& ruins.every(o => (r.x + r.width + 2 <= o.x) || (o.x + o.width + 2 <= r.x) || (r.y + r.height + 2 <= o.y) || (o.y + o.height + 2 <= r.y));
		const hallRect: Rect = { x: 0, y: 0, width: 8 + Random.randomNumber(3), height: 10 + Random.randomNumber(3) };
		for (let attempt = 0; attempt < 50; ++attempt) {
			const r = { ...hallRect, x: 1 + Random.randomNumber(width - hallRect.width - 1), y: 1 + Random.randomNumber(height - hallRect.height - 1) };
			if (fits(r)) {
				ruins.push(r);
				break;
			}
		}
		for (let attempt = 0; (attempt < 200) && (ruins.length < 3 + size); ++attempt) {
			const w = 4 + Random.randomNumber(5);
			const h = 4 + Random.randomNumber(4);
			const r = { x: 1 + Random.randomNumber(width - w - 1), y: 1 + Random.randomNumber(height - h - 1), width: w, height: h };
			if (fits(r)) {
				ruins.push(r);
			}
		}

		const overgrowth: MapStickerKind[] = [ 'moss', 'vines', 'roots', 'grass-tufts', 'cracks', 'rubble', 'moss', 'leaves' ];
		ruins.forEach((r, i) => {
			const id = `ruin-${i}`;
			const isHall = i === 0;
			b.addTile(r, isHall ? 'marble' : 'flagstone', 'square', isHall ? 'Ruined hall' : 'Ruin');
			b.addRegion(id, r);

			// Grass and undergrowth breaking through the floor
			for (let n = 0; n < 1 + Math.floor((r.width * r.height) / 20); ++n) {
				const s = 1 + Random.randomNumber(2);
				b.addTile({ x: r.x + Random.randomNumber(r.width - s + 1), y: r.y + Random.randomNumber(r.height - s + 1), width: s, height: s }, Random.randomBoolean() ? 'grass' : 'undergrowth', 'circle');
			}
			for (let n = 0; n < Math.ceil((r.width * r.height) / 10); ++n) {
				b.addSticker(Collections.draw(overgrowth), r.x + 0.5 + Random.randomNumber(r.width), r.y + 0.5 + Random.randomNumber(r.height), 1 + Random.randomNumber(2));
			}

			// Each wall has a stretch where it has fallen, with the rubble lying beside it; the first side gets a doorway too
			const sides = Collections.shuffle<Side>([ 'top', 'right', 'bottom', 'left' ]);
			sides.forEach((side, s) => {
				const edges = sideEdges(r, side);
				if (s === 0) {
					b.addOpening(middleEdge(edges), null);
				}
				if ((s < 3) && (edges.length >= 3)) {
					const len = Math.min(edges.length - 1, 2 + Random.randomNumber(3));
					const start = Random.randomNumber(edges.length - len + 1);
					const gap = edges.slice(start, start + len);
					gap.forEach(e => b.addOpening(e, null));
					// Rubble just inside the breach
					const e = gap[Math.floor(gap.length / 2)];
					const inner = edgeCells(e).find(c => inside(r, c.x, c.y))!;
					const pile = b.placeAt('rubble-pile', inner.x, inner.y, 0, { width: 1, height: 1, notes: 'Fallen masonry' });
					if (!pile) {
						b.addSticker('rubble', inner.x + 0.5, inner.y + 0.5, 2);
					}
				}
			});

			if (isHall) {
				// Two rows of columns, some still standing and some fallen
				const statueX = r.x + Math.floor(r.width / 2) - 1;
				for (let y = r.y + 2; y < r.y + r.height - 2; y += 3) {
					[ r.x + 1, r.x + r.width - 2 ].forEach(x => {
						if (Random.randomNumber(3) === 0) {
							const toward = x === r.x + 1 ? 1 : -2;
							b.placeAt('fallen-column', x + (toward > 0 ? 1 : toward), y, 0, { width: 2, height: 1 });
						} else {
							b.placeAt('pillar', x, y, 0, { color: 'C8C2B4' });
						}
					});
				}
				b.placeAt('altar', statueX, r.y + 1, 0, { color: '9A968A', notes: 'Cracked altar' });
				if (Random.randomBoolean()) {
					b.placeAt('statue', statueX + 2, r.y + 1, 0, { color: '9A968A', notes: 'Headless statue' });
				} else {
					b.placeAt('fallen-column', statueX - 1, r.y + 3, 0, { width: 3, height: 1, color: '9A968A', notes: 'Toppled statue' });
				}
			} else {
				// Something left behind in the smaller ruins
				switch (Random.randomNumber(5)) {
					case 0:
						b.place('well', r, { center: true, notes: 'Dry well' });
						break;
					case 1:
						b.place('rubble-pile', r, { center: true, notes: 'Collapsed roof' });
						break;
					case 2:
						b.place('fallen-column', r);
						break;
					case 3:
						b.place('chest', r, { wall: true, notes: 'Rotted chest' });
						b.addSticker('bones', r.x + 1.5, r.y + r.height - 1.5, 1);
						break;
					case 4:
						// A tree growing up through the floor
						b.addTree(r.x + Math.floor(r.width / 2), r.y + Math.floor(r.height / 2), { canopy: 'undergrowth' });
						break;
				}
			}
		});

		// Trees among the ruins, toppled stones out in the open, and vines
		for (let n = 0; n < Math.floor((width * height) / 80); ++n) {
			b.addTree(Random.randomNumber(width), Random.randomNumber(height));
		}
		for (let n = 0; n < 2 + size; ++n) {
			const x = Random.randomNumber(width - 2);
			const y = Random.randomNumber(height - 2);
			if (!ruins.some(r => inside(r, x, y) || inside(r, x + 1, y) || inside(r, x, y + 1))) {
				b.placeAt(Random.randomBoolean() ? 'rubble-pile' : 'fallen-column', x, y, 0, Random.randomBoolean() ? {} : { width: 1, height: 1 });
			}
		}

		// No lights: one would plunge the rest of this outdoor map into darkness
		b.addWalls(() => 'masonry');
	};

	// #endregion

	// #region Farmstead

	/**
	 * A farm: a farmhouse and a barn around a dirt yard with a well, fenced fields of crops (each with a scarecrow),
	 * a paddock with a water trough, and a track running in from the edge of the map.
	 */
	static generateFarmstead = (fieldCount: number, map: TacticalMap) => {
		const b = new MapBuilder(map);

		// Fields go either side of the track, one or two columns deep, in as many rows as they need
		const fieldWidth = 7;
		const fieldHeight = 6;
		const colsPerSide = fieldCount > 6 ? 2 : 1;
		const rows = Math.ceil(fieldCount / (colsPerSide * 2));
		const yard: Rect = { x: 0, y: 0, width: 18, height: 12 };
		// Room for the pig pen and paddock beside the yard, and for the fields either side of the track
		const width = Math.max(yard.width + 16, (colsPerSide * 2 * (fieldWidth + 1)) + 4);
		const fieldTop = yard.height + 3;
		const height = fieldTop + (rows * (fieldHeight + 1)) + 1;
		yard.x = Math.floor((width - yard.width) / 2);

		b.addTile({ x: -2, y: -2, width: width + 4, height: height + 4 }, 'grass');
		b.addTile({ ...yard, x: yard.x + 1, y: yard.y + 5, width: yard.width - 2, height: 6 }, 'dirt', 'rounded', 'Farmyard');

		// The track in from the edge of the map, between the fields
		const trackX = Math.floor(width / 2) - 1;
		b.addTile({ x: trackX, y: yard.y + 10, width: 2, height: height - yard.y - 8 }, 'dirt', 'square', 'Track');
		for (let y = yard.y + 12; y < height; y += 3) {
			b.addSticker('wheel-ruts', trackX + 1, y, 2, 90);
		}
		b.reserve({ x: trackX, y: yard.y + 10, width: 2, height: height - yard.y - 8 });

		// The farmhouse (two rooms) and the barn, facing the yard
		const house: Rect = { x: yard.x, y: yard.y, width: 9, height: 5 };
		MapGeneratorLogic.addStreetBuilding(b, 'house', house, 'bottom', 'home');
		b.placeAt('woodpile', house.x, house.y + house.height, 0, { notes: 'Firewood' });

		const barn: Rect = { x: yard.x + yard.width - 8, y: yard.y, width: 8, height: 6 };
		b.addTile(barn, 'straw', 'square', 'Barn');
		b.addRegion('barn', barn);
		sideEdges(barn, 'bottom').filter(e => (e.x >= barn.x + 3) && (e.x <= barn.x + 4)).forEach(e => b.addOpening(e, null));
		b.reserve({ x: barn.x + 3, y: barn.y + 3, width: 2, height: 4 });
		b.place('haystack', barn, { wall: true });
		b.place('haystack', barn, { wall: true });
		b.place('cart', barn);
		b.place('trough', barn, { wall: true });
		b.place(Random.randomBoolean() ? 'crate' : 'barrel', barn, { wall: true });

		// The yard: a well, a cart and a chopping block
		b.placeAt('well', yard.x + Math.floor(yard.width / 2) - 1, yard.y + 7, 0);
		b.place('tree-stump', { x: yard.x + 1, y: yard.y + 6, width: 4, height: 4 }, { notes: 'Chopping block' });
		b.place('barrel', { x: yard.x + 1, y: yard.y + 6, width: 4, height: 4 }, { notes: 'Rain barrel' });

		// A paddock beside the yard
		const paddock: Rect = { x: yard.x + yard.width + 2, y: yard.y + 2, width: Math.min(7, width - (yard.x + yard.width + 3)), height: 7 };
		if (paddock.width >= 4) {
			b.addRegion('paddock', paddock);
			b.addOpening(middleEdge(sideEdges(paddock, 'left')), null);
			b.place('trough', paddock, { wall: true });
			b.addSticker('footprints', paddock.x + 1.5, paddock.y + 3.5, 2);
			b.reserve(paddock);
		}
		const coop: Rect = { x: yard.x - 6, y: yard.y + 3, width: 4, height: 5 };
		if (coop.x >= 0) {
			b.addRegion('pen', coop);
			b.addTile(coop, 'mud', 'square', 'Pig pen');
			b.addOpening(middleEdge(sideEdges(coop, 'right')), null);
			b.place('trough', coop, { wall: true });
			b.reserve(coop);
		}

		// Fenced fields of crops, each with a scarecrow and a gate onto the track
		let placed = 0;
		for (let row = 0; row < rows; ++row) {
			const y = fieldTop + (row * (fieldHeight + 1));
			for (let i = 0; (i < colsPerSide * 2) && (placed < fieldCount); ++i) {
				const left = i % 2 === 0;
				const k = Math.floor(i / 2);
				const x = left ? trackX - ((k + 1) * (fieldWidth + 1)) : trackX + 3 + (k * (fieldWidth + 1));
				const field: Rect = { x: x, y: y, width: fieldWidth, height: fieldHeight };
				const fallow = Random.randomNumber(4) === 0;
				b.addTile(field, fallow ? 'dirt' : 'crops', 'square', fallow ? 'Fallow field' : 'Field');
				b.addRegion(`field-${placed}`, field);
				const gateSide: Side = left ? 'right' : 'left';
				b.addOpening(middleEdge(sideEdges(field, gateSide)), null);
				if (!fallow) {
					b.placeAt('scarecrow', field.x + 2 + Random.randomNumber(field.width - 4), field.y + 2 + Random.randomNumber(field.height - 4), 0, { color: Collections.draw([ '6A5A8A', '8A4A3A', '4A6A8A', '6A6A4A' ]) });
				} else {
					b.addSticker('wheel-ruts', field.x + 3.5, field.y + 3, 3, 0);
				}
				b.reserve({ x: field.x - 1, y: field.y - 1, width: field.width + 2, height: field.height + 2 });
				placed += 1;
			}
		}

		// Trees round the edges
		for (let n = 0; n < 3 + fieldCount; ++n) {
			b.addTree(Random.randomBoolean() ? Random.randomNumber(3) : width - 1 - Random.randomNumber(3), Random.randomNumber(height));
		}

		b.addWalls((a, c) => {
			const regions = [ a, c ].filter(r => r !== undefined) as string[];
			if (regions.some(r => r.startsWith('house'))) {
				return 'wood';
			}
			if (regions.includes('barn')) {
				return 'wood';
			}
			return 'fence';
		});

		// No lights: a hearth would plunge the rest of this outdoor map into darkness
		map.items = map.items.filter(i => i.type !== 'light');
	};

	// #endregion

	// #region Wilderness

	static wildernessStyles: Record<WildernessSetting, WildernessStyle> = {
		forest: {
			ground: 'grass',
			scrub: { texture: 'undergrowth', per: 70 },
			river: { liquid: 'water', bank: 'mud', notes: 'River', bridge: { texture: 'wood', railing: 'railing', notes: 'Bridge' } },
			path: { texture: 'dirt', notes: 'Path' },
			trees: { per: 28, canopy: 'undergrowth', trunk: '5A3D22', notes: 'Tree' },
			boulders: { per: 150, color: '7D7A70', notes: 'Boulder' },
			pools: { texture: 'water', notes: 'Pond', count: () => Random.randomNumber(2) },
			camp: true,
			stickers: { kinds: [ 'mushrooms', 'roots', 'leaves', 'flowers', 'grass-tufts', 'grass-tufts' ], per: 150 }
		},
		snow: {
			ground: 'snow',
			scrub: { texture: 'undergrowth', per: 160 },
			river: { liquid: 'water', bank: 'dirt', notes: 'Icy river', bridge: { texture: 'wood', railing: 'railing', notes: 'Bridge' } },
			path: { texture: 'dirt', notes: 'Trail' },
			trees: { per: 45, canopy: 'undergrowth', trunk: '3E2E1E', notes: 'Pine' },
			boulders: { per: 110, color: '8C8C88', notes: 'Boulder' },
			pools: { texture: 'ice', notes: 'Frozen pond (thin ice)', count: () => Random.randomNumber(2) },
			camp: true,
			stickers: { kinds: [ 'footprints', 'frost', 'frost' ], per: 200 }
		},
		desert: {
			ground: 'sand',
			scrub: { texture: 'dirt', per: 180 },
			river: null,
			path: { texture: 'dirt', notes: 'Caravan trail' },
			trees: null,
			cacti: 100,
			boulders: { per: 80, color: 'B08A5A', notes: 'Sandstone' },
			pools: { texture: 'water', notes: 'Oasis', count: () => (Random.randomNumber(10) < 7 ? 1 : 0), oasis: true },
			camp: true,
			stickers: { kinds: [ 'bones' ], per: 300 }
		},
		swamp: {
			ground: 'mud',
			scrub: { texture: 'undergrowth', per: 40 },
			river: null,
			path: { texture: 'wood', notes: 'Boardwalk' },
			trees: { per: 50, canopy: 'undergrowth', trunk: '3E3A2A', notes: 'Gnarled tree' },
			boulders: { per: 400, color: '6A6A5E', notes: 'Boulder' },
			pools: { texture: 'water', notes: 'Bog pool', count: area => Math.floor(area / 90) },
			camp: false,
			stickers: { kinds: [ 'mushrooms', 'roots', 'moss', 'vines' ], per: 100 }
		},
		volcanic: {
			ground: 'cave',
			scrub: { texture: 'dirt', per: 80 },
			river: { liquid: 'lava', bank: 'dirt', notes: 'Lava flow', bridge: { texture: 'flagstone', railing: null, notes: 'Stone bridge' } },
			path: { texture: 'dirt', notes: 'Path' },
			trees: { per: 120, canopy: null, trunk: '2A2420', notes: 'Dead tree' },
			boulders: { per: 70, color: '4A4440', notes: 'Boulder' },
			pools: { texture: 'lava', notes: 'Lava pool', count: area => Math.floor(area / 250) },
			camp: false,
			stickers: { kinds: [ 'scorch', 'cracks', 'rubble' ], per: 120 }
		}
	};

	/**
	 * Open country crossed by a path: perhaps a river (with a bridge where the path meets it), pools, trees, boulders and a campsite,
	 * all chosen to suit the setting.
	 */
	static generateWilderness = (size: number, map: TacticalMap, setting: WildernessSetting = 'forest') => {
		const style = MapGeneratorLogic.wildernessStyles[setting];
		const b = new MapBuilder(map);

		const width = 24 + (size * 4);
		const height = 16 + (size * 3);
		const area = width * height;
		b.addTile({ x: 0, y: 0, width: width, height: height }, style.ground);

		// Scrub
		if (style.scrub) {
			for (let n = 0; n < Math.floor(area / style.scrub.per); ++n) {
				b.addTile({ x: Random.randomNumber(width - 3), y: Random.randomNumber(height - 3), width: 2 + Random.randomNumber(3), height: 2 + Random.randomNumber(2) }, style.scrub.texture, 'rounded');
			}
		}

		// The river runs top to bottom, meandering
		const river: { x: number, width: number }[] = [];
		if (style.river) {
			const riverWidth = 3 + Random.randomNumber(2);
			const riverHome = Math.floor(width / 3) + Random.randomNumber(Math.floor(width / 3));
			let rx = riverHome;
			let drift = 0;
			for (let y = 0; y < height; ++y) {
				if (Random.randomNumber(3) === 0) {
					drift = Random.randomNumber(3) - 1;
				}
				rx = Math.max(riverHome - Math.floor(width / 6), Math.min(riverHome + Math.floor(width / 6), rx + drift));
				river.push({ x: rx, width: riverWidth });
			}
		}
		const riverMin = river.length > 0 ? Math.min(...river.map(r => r.x)) : -100;
		const riverMax = river.length > 0 ? Math.max(...river.map(r => r.x + r.width)) : -100;

		// The path runs left to right, and straightens out to cross the river
		const pathHome = Math.floor(height / 3) + Random.randomNumber(Math.floor(height / 3));
		const path: number[] = [];
		let py = pathHome;
		for (let x = 0; x < width; ++x) {
			const nearRiver = (x >= riverMin - 3) && (x <= riverMax + 3);
			if (!nearRiver && (Random.randomNumber(4) === 0)) {
				py = Math.max(pathHome - 3, Math.min(pathHome + 3, py + Random.randomNumber(3) - 1));
			}
			path.push(py);
		}

		// Draw the path, merging squares into runs
		const runs = <T>(values: T[], same: (a: T, b: T) => boolean) => {
			const result: { start: number, length: number, value: T }[] = [];
			values.forEach((v, i) => {
				const last = result[result.length - 1];
				if (last && same(last.value, v)) {
					last.length += 1;
				} else {
					result.push({ start: i, length: 1, value: v });
				}
			});
			return result;
		};
		runs(path, (a, c) => a === c).forEach(run => {
			b.addTile({ x: run.start, y: run.value, width: run.length, height: 2 }, style.path.texture, 'square', style.path.notes);
			// Earth tracks are rutted by cart wheels
			if (style.path.texture === 'dirt') {
				for (let x = run.start + 1; x < run.start + run.length - 1; x += 4) {
					b.addSticker('wheel-ruts', x + 1, run.value + 1, 2, 0);
				}
			}
		});
		path.forEach((y, x) => b.reserve({ x: x, y: y - 1, width: 1, height: 4 }));

		// Sometimes the wreck of a cart, run off the track
		if (((style.path.texture === 'dirt') || (style.path.texture === 'sand')) && (Random.randomNumber(3) === 0)) {
			const x = 2 + Random.randomNumber(width - 6);
			const below = Random.randomBoolean();
			const y = below ? path[x] + 3 : path[x] - 3;
			if ((y >= 0) && (y + 2 <= height)) {
				b.placeAt('wreckage', x, y, 0, { width: 3, height: 2, notes: 'Wrecked cart' });
			}
		}

		if (style.river) {
			// Draw the river, with its banks
			const riverRuns = runs(river, (a, c) => (a.x === c.x) && (a.width === c.width));
			if (style.river.bank) {
				riverRuns.forEach(run => b.addTile({ x: run.value.x - 1, y: run.start, width: run.value.width + 2, height: run.length }, style.river!.bank!));
			}
			riverRuns.forEach(run => b.addTile({ x: run.value.x, y: run.start, width: run.value.width, height: run.length }, style.river!.liquid, 'square', style.river!.notes));
			river.forEach((r, y) => b.reserve({ x: r.x - 2, y: y, width: r.width + 4, height: 1 }));

			// The bridge, perhaps with railings that block movement but not sight
			const bridgeY = path[riverMin];
			const crossing = river.slice(Math.max(0, bridgeY - 1), bridgeY + 3);
			const bridge: Rect = {
				x: Math.min(...crossing.map(r => r.x)) - 1,
				y: bridgeY,
				width: Math.max(...crossing.map(r => r.x + r.width)) - Math.min(...crossing.map(r => r.x)) + 2,
				height: 2
			};
			b.addTile(bridge, style.river.bridge.texture, 'square', style.river.bridge.notes);
			if (style.river.bridge.railing) {
				[ bridge.y, bridge.y + bridge.height ].forEach(y => {
					const railing = FactoryLogic.createMapWall();
					railing.texture = style.river!.bridge.railing!;
					railing.notes = 'Railing';
					railing.blocksLineOfSight = TacticalMapLogic.wallBlocksLineOfSight(railing.texture);
					railing.pointA = { x: bridge.x + 1, y: y, z: 0 };
					railing.pointB = { x: bridge.x + bridge.width - 1, y: y, z: 0 };
					b.map.items.push(railing);
				});
			}
		}

		// Ponds, pools or an oasis
		const poolCount = style.pools.count(area);
		for (let n = 0; n < poolCount; ++n) {
			for (let attempt = 0; attempt < 20; ++attempt) {
				const pool = { x: 3 + Random.randomNumber(width - 10), y: 3 + Random.randomNumber(height - 9), width: 3 + Random.randomNumber(3), height: 3 + Random.randomNumber(2) };
				const margin = style.pools.oasis ? 3 : 1;
				const surround = { x: pool.x - margin, y: pool.y - margin, width: pool.width + (margin * 2), height: pool.height + (margin * 2) };
				if (b.isFree(surround)) {
					if (style.pools.oasis) {
						b.addTile({ x: pool.x - 2, y: pool.y - 2, width: pool.width + 4, height: pool.height + 4 }, 'grass', 'circle');
					}
					b.addTile(pool, style.pools.texture, 'circle', style.pools.notes);
					b.reserve(surround);
					if (style.pools.oasis) {
						// Palms around the water
						const spots = [ { x: pool.x - 2, y: pool.y - 2 }, { x: pool.x + pool.width + 1, y: pool.y - 2 }, { x: pool.x - 2, y: pool.y + pool.height + 1 }, { x: pool.x + pool.width + 1, y: pool.y + pool.height + 1 } ];
						Collections.shuffle(spots).slice(0, 2 + Random.randomNumber(3)).forEach(spot => b.placeAt('pillar', spot.x, spot.y, 0, { color: '7A5A30', notes: 'Palm tree', occupy: false }));
					} else if (Random.randomBoolean() && style.stickers.kinds.includes('mushrooms')) {
						b.addSticker('mushrooms', pool.x + pool.width + 0.5, pool.y + 0.5, 1);
					}
					break;
				}
			}
		}

		// Perhaps a campsite in a clearing
		if (style.camp && (Random.randomNumber(5) < 3)) {
			for (let attempt = 0; attempt < 30; ++attempt) {
				const camp = { x: 1 + Random.randomNumber(width - 7), y: 1 + Random.randomNumber(height - 7), width: 5, height: 5 };
				if (b.isFree(camp)) {
					b.addTile(camp, 'dirt', 'circle', 'Campsite');
					// No light for the fire: a single light would plunge the rest of this outdoor map into darkness
					b.placeAt('tent', camp.x + 1, camp.y, 0, { color: Collections.draw([ 'C8B48A', '8A9A6A', 'A07A5A' ]) });
					b.placeAt('campfire', camp.x + 2, camp.y + 3);
					b.placeAt('bed', camp.x, camp.y + 3, 0, { notes: 'Bedroll', color: '4E6B3A' });
					b.placeAt(Random.randomBoolean() ? 'crate' : 'chest', camp.x + 4, camp.y + 3);
					b.reserve({ x: camp.x - 1, y: camp.y - 1, width: camp.width + 2, height: camp.height + 2 });
					break;
				}
			}
		}

		// Stumps where trees have been felled
		if (style.trees && style.trees.canopy) {
			for (let n = 0; n < Math.floor(area / 250); ++n) {
				b.placeAt('tree-stump', Random.randomNumber(width), Random.randomNumber(height), 0, { color: style.trees.trunk });
			}
		}

		// Boulders
		for (let n = 0; n < Math.floor(area / style.boulders.per); ++n) {
			const s = Random.randomBoolean() ? 1 : 2;
			b.placeAt('pillar', Random.randomNumber(width - s), Random.randomNumber(height - s), 0, { width: s, height: s, color: style.boulders.color, notes: style.boulders.notes });
		}

		// Cacti
		if (style.cacti) {
			for (let n = 0; n < Math.floor(area / style.cacti); ++n) {
				b.placeAt('pillar', 1 + Random.randomNumber(width - 2), 1 + Random.randomNumber(height - 2), 0, { color: '5E7B3A', notes: 'Cactus' });
			}
		}

		// Trees, mostly in a few clumps
		if (style.trees) {
			const trees = style.trees;
			const clumps = Array.from({ length: 2 + Random.randomNumber(3) }, () => ({ x: Random.randomNumber(width), y: Random.randomNumber(height) }));
			const treeCount = Math.floor(area / trees.per);
			let planted = 0;
			for (let attempt = 0; (attempt < treeCount * 10) && (planted < treeCount); ++attempt) {
				let tx: number;
				let ty: number;
				if (Random.randomNumber(10) < 7) {
					const clump = Collections.draw(clumps);
					tx = clump.x + Random.randomNumber(13) - 6;
					ty = clump.y + Random.randomNumber(13) - 6;
				} else {
					tx = Random.randomNumber(width);
					ty = Random.randomNumber(height);
				}
				if ((tx < 1) || (ty < 1) || (tx >= width - 1) || (ty >= height - 1)) {
					continue;
				}
				if (b.isFree({ x: tx - 1, y: ty - 1, width: 3, height: 3 }) && b.addTree(tx, ty, { canopy: trees.canopy, trunk: trees.trunk, notes: trees.notes })) {
					planted += 1;
				}
			}
		}

		// Odds and ends
		for (let n = 0; n < Math.max(1, Math.floor(area / style.stickers.per)); ++n) {
			const kind = Collections.draw(style.stickers.kinds);
			const sx = Random.randomNumber(width);
			const sy = kind === 'footprints' ? path[sx] + 1 : Random.randomNumber(height) + 0.5;
			b.addSticker(kind, sx + 0.5, sy, kind === 'footprints' ? 2 : 1 + Random.randomNumber(2));
		}
	};

	// #endregion
}
