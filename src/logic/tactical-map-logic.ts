import { MapBoundaries, MapFurniture, MapFurnitureKind, MapItem, MapLight, MapMini, MapPosition, MapSticker, MapStickerKind, MapTile, MapTileShape, MapWall, MapWallTexture, TacticalMap } from '@/models/tactical-map';
import { Collections } from '@/utils/collections';
import { Encounter } from '@/models/encounter';
import { EncounterLogic } from '@/logic/encounter-logic';
import { FactoryLogic } from '@/logic/factory-logic';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { Monster } from '@/models/monster';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { Random } from '@/utils/random';
import { Utils } from '@/utils/utils';

// A light on another level, as it reaches the level being shown: only through gaps in the floors in between
export interface LightFromLevel {
	// Its radius is what's left after coming up or down from its own level
	light: MapLight;
	// Light from above falls through gaps onto the floor; light from below comes up through them, and spills onto the floor around them
	fromBelow: boolean;
	// What casts shadows on its own level
	walls: MapWall[];
	furniture: MapFurniture[];
	// The floors in between that stop it (from above, its own level's included; from below, the level being shown's included)
	floors: MapTile[];
}

// A mini to scatter onto a map; tokens with the same group (a hero and the monsters they control, or the minions in a squad) are kept close together
export interface ScatterToken {
	type: 'hero' | 'monster';
	encounterID: string;
	id: string;
	size: number;
	group?: string;
}

export class TacticalMapLogic {
	/**
	 * The scatter group for the heroes and the monsters they control (companions, retainers and summons):
	 * one group, so the party is put down together, near any of them already on the map.
	 */
	static readonly PARTY_GROUP = 'party';

	/**
	 * The creature a mini shows: a hero or monster in its encounter (including those a hero controls), or a hero from the list.
	 */
	static getMiniCreature = (mini: MapMini, encounters: Encounter[], heroes: Hero[]): Hero | Monster | null => {
		const content = mini.content;
		if (!content) {
			return null;
		}
		const encounter = encounters.find(e => e.id === content.encounterID);
		if (encounter) {
			const hero = encounter.heroes.find(h => h.id === content.id);
			if (hero) {
				return hero;
			}
			const monster = [ ...encounter.groups.flatMap(g => g.slots), ...encounter.heroes.flatMap(h => h.state.controlledSlots) ]
				.flatMap(s => s.monsters)
				.find(m => m.id === content.id);
			if (monster) {
				return monster;
			}
		}
		return heroes.find(h => h.id === content.id) ?? null;
	};

	/**
	 * Whether players can see a mini on a shared map: not if its creature is hidden, or is a reinforcement that hasn't arrived yet.
	 */
	static isMiniVisibleToPlayers = (mini: MapMini, encounters: Encounter[], heroes: Hero[]) => {
		const creature = TacticalMapLogic.getMiniCreature(mini, encounters, heroes);
		if (creature && creature.state.hidden) {
			return false;
		}
		const content = mini.content;
		if (content && (content.type === 'monster')) {
			const encounter = encounters.find(e => e.id === content.encounterID);
			const group = encounter?.groups.find(g => g.slots.some(s => s.monsters.some(m => m.id === content.id)));
			if (encounter && group && EncounterLogic.isGroupPending(group, encounter)) {
				return false;
			}
		}
		return true;
	};

	/**
	 * The minis on a map that a connected player may move: those showing the hero they're playing,
	 * and those showing a monster their hero controls in that mini's encounter (their companion, retainer or summon).
	 */
	static getMovableMiniIDs = (map: TacticalMap, heroID: string | null | undefined, encounters: Encounter[]): string[] => {
		if (!heroID) {
			return [];
		}
		return map.items
			.filter(item => item.type === 'mini')
			.filter(mini => {
				const content = mini.content;
				if (!content) {
					return false;
				}
				if (content.type === 'hero') {
					return content.id === heroID;
				}
				const encounter = encounters.find(e => e.id === content.encounterID);
				return !!encounter && (EncounterLogic.getController(encounter, content.id)?.id === heroID);
			})
			.map(mini => mini.id);
	};

	/**
	 * Whether a connected player may move a mini along a path, square by square (each next to the last, diagonals included);
	 * it can go round a corner that a straight line from start to end would cut through.
	 */
	static canPlayerMoveMiniAlong = (map: TacticalMap, mini: MapMini, path: { x: number, y: number }[]) => {
		if (path.length < 2) {
			return false;
		}
		return path.every((square, n) => {
			if (n === 0) {
				return true;
			}
			const previous = path[n - 1];
			const adjacent = (Math.max(Math.abs(square.x - previous.x), Math.abs(square.y - previous.y)) === 1);
			return adjacent && TacticalMapLogic.canPlayerMoveMini(map, mini, previous, square);
		});
	};

	/**
	 * How many squares a move takes, going diagonally where it can: up and down count the same as across.
	 */
	static getMoveDistance = (from: MapPosition, to: MapPosition) => {
		return Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y), Math.abs(to.z - from.z));
	};

	/**
	 * How far a square (on the floor of a level) is from a mini, in a straight line: from the mini's nearest square,
	 * going diagonally where it can, and counting how high the mini is above that floor.
	 * The mini's own squares are 0 away.
	 */
	static getDistanceToSquare = (mini: MapMini, from: { x: number, y: number }, square: MapPosition) => {
		// How many squares a value is outside a run of squares (0 if it's in it)
		const gap = (value: number, start: number, size: number) => {
			const end = start + Math.max(1, size) - 1;
			return value < start ? start - value : Math.max(0, value - end);
		};
		return Math.max(
			gap(square.x, from.x, mini.dimensions.width),
			gap(square.y, from.y, mini.dimensions.height),
			Math.abs(mini.position.z - square.z)
		);
	};

	/**
	 * Counts a mini's move towards the squares its hero or monster has moved this turn.
	 * A dragged move gives the squares it actually went through; otherwise it's the shortest way there.
	 * Returns a changed copy of their encounter, or null if there's nothing to count (the encounter hasn't started, or the mini isn't anyone's).
	 */
	static countMiniMove = (encounters: Encounter[], mini: MapMini, from: MapPosition, to: MapPosition, squares?: number): Encounter | null => {
		if (!mini.content) {
			return null;
		}
		const encounter = encounters.find(e => e.id === mini.content!.encounterID);
		if (!encounter || !EncounterLogic.isUnderway(encounter)) {
			return null;
		}
		const copy = Utils.copy(encounter);
		return EncounterLogic.addSquaresMoved(copy, mini.content.id, squares ?? TacticalMapLogic.getMoveDistance(from, to)) ? copy : null;
	};

	/**
	 * Whether a connected player may move a mini from one square to another: every square it would cover has to be
	 * on a tile, and it can't pass through a wall that blocks movement (a closed door included).
	 * The director can put minis anywhere, so this is only for players' moves.
	 */
	static canPlayerMoveMini = (map: TacticalMap, mini: MapMini, from: { x: number, y: number }, to: { x: number, y: number }) => {
		return TacticalMapLogic.canStep(TacticalMapLogic.getMovementRules(map, mini), mini, from, to);
	};

	/**
	 * The floor and walls a mini moves over, on the level it's on (or flying above), worked out once so that many moves can be checked quickly.
	 */
	private static getMovementRules = (map: TacticalMap, mini: MapMini) => {
		const level = TacticalMapLogic.getFloorLevel(map, mini.position.z);
		const tiles = map.items.filter(item => item.type === 'tile').filter(tile => tile.position.z === level);
		// The top (or bottom) of stairs from another level counts as floor here, even if there's no tile under it
		const landings = TacticalMapLogic.getLevelLinks(map).filter(l => l.to === level).map(l => l.furniture);
		const floor = new Set<string>();
		tiles.forEach(tile => TacticalMapLogic.getTileSquares(tile).forEach(sq => floor.add(TacticalMapLogic.getSquareKey(sq.x, sq.y))));
		landings.forEach(tile => {
			for (let x = tile.position.x; x < tile.position.x + tile.dimensions.width; ++x) {
				for (let y = tile.position.y; y < tile.position.y + tile.dimensions.height; ++y) {
					floor.add(TacticalMapLogic.getSquareKey(x, y));
				}
			}
		});

		// Each line a wall blocks is listed against every square it touches (edges and corners included),
		// so a move need only check the lines listed against the squares it crosses
		const walls = new Map<string, { a: { x: number, y: number }, b: { x: number, y: number } }[]>();
		map.items
			.filter(item => item.type === 'wall')
			.filter(wall => wall.blocksMovement && (wall.pointA.z === level))
			.flatMap(wall => TacticalMapLogic.getWallEdges(wall))
			.forEach(edge => {
				for (let x = Math.ceil(Math.min(edge.a.x, edge.b.x)) - 1; x <= Math.floor(Math.max(edge.a.x, edge.b.x)); ++x) {
					for (let y = Math.ceil(Math.min(edge.a.y, edge.b.y)) - 1; y <= Math.floor(Math.max(edge.a.y, edge.b.y)); ++y) {
						const key = TacticalMapLogic.getSquareKey(x, y);
						walls.set(key, [ ...(walls.get(key) ?? []), edge ]);
					}
				}
			});

		return {
			isFloor: (x: number, y: number) => floor.has(TacticalMapLogic.getSquareKey(x, y)),
			wallsNear: (x: number, y: number) => walls.get(TacticalMapLogic.getSquareKey(x, y)) ?? []
		};
	};

	private static canStep = (rules: ReturnType<typeof TacticalMapLogic.getMovementRules>, mini: MapMini, from: { x: number, y: number }, to: { x: number, y: number }) => {
		const width = Math.max(1, mini.dimensions.width);
		const height = Math.max(1, mini.dimensions.height);

		for (let dx = 0; dx < width; ++dx) {
			for (let dy = 0; dy < height; ++dy) {
				const x = to.x + dx;
				const y = to.y + dy;
				if (!rules.isFloor(x, y)) {
					return false;
				}

				// The path each square of the mini takes, centre to centre
				const sx = from.x + dx;
				const sy = from.y + dy;
				const start = { x: sx + 0.5, y: sy + 0.5 };
				const end = { x: x + 0.5, y: y + 0.5 };
				// The squares between the two (just those two, for a step to the next square) list every wall the path could touch
				const walls = new Set<{ a: { x: number, y: number }, b: { x: number, y: number } }>();
				for (let wx = Math.min(sx, x); wx <= Math.max(sx, x); ++wx) {
					for (let wy = Math.min(sy, y); wy <= Math.max(sy, y); ++wy) {
						rules.wallsNear(wx, wy).forEach(edge => walls.add(edge));
					}
				}
				if ([ ...walls ].some(edge => TacticalMapLogic.segmentsTouch(start, end, edge.a, edge.b))) {
					return false;
				}
			}
		}

		return true;
	};

	/**
	 * The shortest routes a mini can take to every square it can reach, moving as a player's mini may (see canPlayerMoveMini),
	 * one square at a time, a diagonal counting as one; worked out once, then read with getRoute.
	 * Only squares within the boundaries are searched.
	 */
	static getRoutes = (map: TacticalMap, mini: MapMini, from: { x: number, y: number }, boundaries: MapBoundaries) => {
		const rules = TacticalMapLogic.getMovementRules(map, mini);
		// For each square the mini's corner can reach: how many steps it takes, and the square it came from
		const reached = new Map<string, { steps: number, previous: { x: number, y: number } | null }>();
		reached.set(TacticalMapLogic.getSquareKey(from.x, from.y), { steps: 0, previous: null });

		// Straight steps first, so that routes go diagonally only where they need to
		const directions = [ [ 1, 0 ], [ -1, 0 ], [ 0, 1 ], [ 0, -1 ], [ 1, 1 ], [ 1, -1 ], [ -1, 1 ], [ -1, -1 ] ];
		let frontier = [ { x: from.x, y: from.y } ];
		let steps = 0;
		while (frontier.length > 0) {
			steps += 1;
			const next: { x: number, y: number }[] = [];
			frontier.forEach(square => {
				directions.forEach(([ dx, dy ]) => {
					const to = { x: square.x + dx, y: square.y + dy };
					if ((to.x < boundaries.minX) || (to.x > boundaries.maxX) || (to.y < boundaries.minY) || (to.y > boundaries.maxY)) {
						return;
					}
					const key = TacticalMapLogic.getSquareKey(to.x, to.y);
					if (reached.has(key) || !TacticalMapLogic.canStep(rules, mini, square, to)) {
						return;
					}
					reached.set(key, { steps: steps, previous: square });
					next.push(to);
				});
			});
			frontier = next;
		}

		return reached;
	};

	/**
	 * The shortest route (from getRoutes) for a mini to cover a square: the squares its corner moves through, from where it starts
	 * (where the square is already under the mini, just that), and how many squares that is, counting how high the mini is above the floor;
	 * or null if it can't get there.
	 */
	static getRoute = (routes: ReturnType<typeof TacticalMapLogic.getRoutes>, mini: MapMini, square: MapPosition) => {
		// The mini covers the square from any of these places (more than one for a big mini); take the closest
		const width = Math.max(1, mini.dimensions.width);
		const height = Math.max(1, mini.dimensions.height);
		let best: { x: number, y: number, steps: number } | null = null;
		for (let dx = 0; dx < width; ++dx) {
			for (let dy = 0; dy < height; ++dy) {
				const x = square.x - dx;
				const y = square.y - dy;
				const found = routes.get(TacticalMapLogic.getSquareKey(x, y));
				if (found && (!best || (found.steps < best.steps))) {
					best = { x: x, y: y, steps: found.steps };
				}
			}
		}
		if (!best) {
			return null;
		}

		const path: { x: number, y: number }[] = [];
		let current: { x: number, y: number } | null = { x: best.x, y: best.y };
		while (current) {
			path.unshift(current);
			current = routes.get(TacticalMapLogic.getSquareKey(current.x, current.y))?.previous ?? null;
		}

		return {
			path: path,
			distance: Math.max(best.steps, Math.abs(mini.position.z - square.z))
		};
	};

	// Whether two line segments cross or touch; touching counts, so a mini can't squeeze diagonally past the end of a wall
	private static segmentsTouch = (a: { x: number, y: number }, b: { x: number, y: number }, c: { x: number, y: number }, d: { x: number, y: number }) => {
		const cross = (o: { x: number, y: number }, p: { x: number, y: number }, q: { x: number, y: number }) => ((p.x - o.x) * (q.y - o.y)) - ((p.y - o.y) * (q.x - o.x));
		const within = (o: { x: number, y: number }, p: { x: number, y: number }, q: { x: number, y: number }) =>
			(Math.min(o.x, p.x) <= q.x) && (q.x <= Math.max(o.x, p.x)) && (Math.min(o.y, p.y) <= q.y) && (q.y <= Math.max(o.y, p.y));

		const d1 = cross(c, d, a);
		const d2 = cross(c, d, b);
		const d3 = cross(a, b, c);
		const d4 = cross(a, b, d);
		if ((((d1 > 0) && (d2 < 0)) || ((d1 < 0) && (d2 > 0))) && (((d3 > 0) && (d4 < 0)) || ((d3 < 0) && (d4 > 0)))) {
			return true;
		}
		return ((d1 === 0) && within(c, d, a)) || ((d2 === 0) && within(c, d, b)) || ((d3 === 0) && within(a, b, c)) || ((d4 === 0) && within(a, b, d));
	};

	// #region Levels

	// A level is a height (in squares) that has something other than minis on it: a floor, a wall, a piece of furniture and so on
	// Minis belong to the highest level at or below them; any height above that level is how far they are off the ground

	static getItemZ = (item: MapItem) => {
		return item.type === 'wall' ? item.pointA.z : item.position.z;
	};

	static getLevels = (map: TacticalMap): number[] => {
		// The level stairs or a ladder lead to counts too, even before anything is put there
		const heights = map.items.filter(i => i.type !== 'mini').map(TacticalMapLogic.getItemZ);
		const targets = map.items.filter(i => i.type === 'furniture').filter(f => TacticalMapLogic.canLinkLevels(f.kind) && (f.toLevel !== undefined)).map(f => f.toLevel!);
		const named = (map.levels || []).map(l => l.z);
		const levels = Collections.distinct([ ...heights, ...targets, ...named ], z => z);
		return levels.length > 0 ? levels.sort((a, b) => a - b) : [ 0 ];
	};

	static getLevelName = (map: TacticalMap, z: number) => {
		return (map.levels || []).find(l => l.z === z)?.name || ('Level ' + z);
	};

	static setLevelName = (map: TacticalMap, z: number, name: string) => {
		const existing = (map.levels || []).find(l => l.z === z);
		const levels = (map.levels || []).filter(l => l.z !== z);
		levels.push({ ...existing, z: z, name: name });
		map.levels = levels.sort((a, b) => a.z - b.z);
	};

	static isLevelHidden = (map: TacticalMap, z: number) => {
		return !!(map.levels || []).find(l => l.z === z)?.hidden;
	};

	static setLevelHidden = (map: TacticalMap, z: number, hidden: boolean) => {
		const existing = (map.levels || []).find(l => l.z === z);
		const levels = (map.levels || []).filter(l => l.z !== z);
		levels.push({ name: '', ...existing, z: z, hidden: hidden });
		map.levels = levels.sort((a, b) => a.z - b.z);
	};

	// The levels a player can look at: any the director hasn't hidden, and any of their minis is on
	static getPlayerLevels = (map: TacticalMap, ownMiniIDs: string[]) => {
		const ownLevels = map.items
			.filter(i => (i.type === 'mini') && ownMiniIDs.includes(i.id))
			.map(i => TacticalMapLogic.getFloorLevel(map, TacticalMapLogic.getItemZ(i)));
		return TacticalMapLogic.getLevels(map).filter(l => !TacticalMapLogic.isLevelHidden(map, l) || ownLevels.includes(l));
	};

	// The level an item is on: for a mini, the one it stands on (or flies above)
	private static getItemLevel = (item: MapItem, levels: number[]) => {
		const z = TacticalMapLogic.getItemZ(item);
		if (item.type !== 'mini') {
			return z;
		}
		const below = levels.filter(l => l <= z);
		return below.length > 0 ? Math.max(...below) : null;
	};

	/**
	 * Moves whole levels to new heights: everything on each level (the minis on it included, keeping how high they fly),
	 * the stairs that lead to it, and its name. Levels not in the mapping stay where they are.
	 */
	static moveLevels = (map: TacticalMap, mapping: Map<number, number>) => {
		const levels = TacticalMapLogic.getLevels(map);
		map.items.forEach(item => {
			const level = TacticalMapLogic.getItemLevel(item, levels);
			if ((level !== null) && mapping.has(level)) {
				const dz = mapping.get(level)! - level;
				if (item.type === 'wall') {
					item.pointA.z += dz;
					item.pointB.z += dz;
				} else {
					item.position.z += dz;
				}
			}
			if ((item.type === 'furniture') && (item.toLevel !== undefined) && mapping.has(item.toLevel)) {
				item.toLevel = mapping.get(item.toLevel);
			}
		});
		if (map.levels) {
			map.levels = map.levels.map(l => ({ ...l, z: mapping.get(l.z) ?? l.z })).sort((a, b) => a.z - b.z);
		}
	};

	// Swaps a level with the one above (or below) it
	static swapLevels = (map: TacticalMap, a: number, b: number) => {
		TacticalMapLogic.moveLevels(map, new Map([ [ a, b ], [ b, a ] ]));
	};

	// Removes a level and everything on it (the minis on it included); stairs that led to it now lead nowhere
	static deleteLevel = (map: TacticalMap, z: number) => {
		const levels = TacticalMapLogic.getLevels(map);
		map.items = map.items.filter(item => TacticalMapLogic.getItemLevel(item, levels) !== z);
		map.items.forEach(item => {
			if ((item.type === 'furniture') && (item.toLevel === z)) {
				delete item.toLevel;
			}
		});
		if (map.levels) {
			map.levels = map.levels.filter(l => l.z !== z);
		}
	};

	// The level something at this height stands on (or flies above), or null if it's below every level
	static getFloorLevel = (map: TacticalMap, z: number): number | null => {
		const below = TacticalMapLogic.getLevels(map).filter(level => level <= z);
		return below.length > 0 ? Math.max(...below) : null;
	};

	// Whether an item shows when looking at a level: everything but minis has to be on it; a mini has to be at it or above it, with no other level in between
	static isOnLevel = (map: TacticalMap, item: MapItem, level: number, levels: number[] = TacticalMapLogic.getLevels(map)) => {
		const z = TacticalMapLogic.getItemZ(item);
		if (item.type !== 'mini') {
			return z === level;
		}
		return (z >= level) && !levels.some(l => (l > level) && (l <= z));
	};

	// A copy of the map with only what shows on this level
	static getLevelMap = (map: TacticalMap, level: number): TacticalMap => {
		const levels = TacticalMapLogic.getLevels(map);
		return {
			...map,
			items: map.items.filter(i => TacticalMapLogic.isOnLevel(map, i, level, levels))
		};
	};

	// The lights on levels above this one that could reach down to it: a light loses as much of its reach as it has to come down, by Pythagoras
	static getLightFromAbove = (map: TacticalMap, level: number): LightFromLevel[] => {
		return TacticalMapLogic.getLightFromLevels(map, level, light => light.position.z > level);
	};

	static getLightFromBelow = (map: TacticalMap, level: number): LightFromLevel[] => {
		return TacticalMapLogic.getLightFromLevels(map, level, light => light.position.z < level);
	};

	static getLightFromOtherLevels = (map: TacticalMap, level: number): LightFromLevel[] => {
		return [ ...TacticalMapLogic.getLightFromAbove(map, level), ...TacticalMapLogic.getLightFromBelow(map, level) ];
	};

	private static getLightFromLevels = (map: TacticalMap, level: number, include: (light: MapLight) => boolean): LightFromLevel[] => {
		return map.items
			.filter(i => i.type === 'light')
			.filter(include)
			.map(light => {
				const fromBelow = light.position.z < level;
				const height = Math.abs(light.position.z - level);
				const radius = Math.sqrt((light.radius ** 2) - (height ** 2));
				// The floors between the light and this level: from above, its own level's included; from below, this level's included
				const low = Math.min(light.position.z, level);
				const high = Math.max(light.position.z, level);
				return {
					light: { ...light, radius: radius },
					fromBelow: fromBelow,
					walls: map.items.filter(i => i.type === 'wall').filter(w => w.blocksLineOfSight && (w.pointA.z === light.position.z)),
					furniture: map.items.filter(i => i.type === 'furniture').filter(f => f.blocksLineOfSight && (f.position.z === light.position.z)),
					floors: map.items.filter(i => i.type === 'tile').filter(t => (t.position.z > low) && (t.position.z <= high))
				};
			})
			.filter(l => Number.isFinite(l.light.radius) && (l.light.radius > 0));
	};

	// Stairs and ladders can lead from their own level to another one
	static canLinkLevels = (kind: MapFurnitureKind) => {
		return (kind === 'stairs') || (kind === 'ladder');
	};

	// The stairs and ladders that lead somewhere, each with the two levels it joins
	static getLevelLinks = (map: TacticalMap): { furniture: MapFurniture, from: number, to: number }[] => {
		return map.items
			.filter(i => i.type === 'furniture')
			.filter(f => TacticalMapLogic.canLinkLevels(f.kind) && (f.toLevel !== undefined) && (f.toLevel !== f.position.z))
			.map(f => ({ furniture: f, from: f.position.z, to: f.toLevel! }));
	};

	private static overlaps = (a: { x: number, y: number, width: number, height: number }, b: { x: number, y: number, width: number, height: number }) => {
		return (a.x < b.x + b.width) && (b.x < a.x + a.width) && (a.y < b.y + b.height) && (b.y < a.y + a.height);
	};

	// The level a mini can get to from where it stands, by the stairs or ladder it's on (at either end), or null if it isn't on any
	static getStairsDestination = (map: TacticalMap, mini: MapMini): number | null => {
		const level = TacticalMapLogic.getFloorLevel(map, mini.position.z);
		const footprint = { x: mini.position.x, y: mini.position.y, width: Math.max(1, mini.dimensions.width), height: Math.max(1, mini.dimensions.height) };
		const link = TacticalMapLogic.getLevelLinks(map)
			.filter(l => (l.from === level) || (l.to === level))
			.find(l => TacticalMapLogic.overlaps(footprint, { x: l.furniture.position.x, y: l.furniture.position.y, width: l.furniture.dimensions.width, height: l.furniture.dimensions.height }));
		if (!link) {
			return null;
		}
		return link.from === level ? link.to : link.from;
	};

	// The stairs and ladders a player's own minis are standing on, with where each leads (which can be a level they can't look at yet)
	static getPlayerStairs = (map: TacticalMap, ownMiniIDs: string[]): { mini: MapMini, to: number }[] => {
		return map.items
			.filter(i => i.type === 'mini')
			.filter(mini => ownMiniIDs.includes(mini.id))
			.map(mini => ({ mini: mini, to: TacticalMapLogic.getStairsDestination(map, mini) }))
			.filter((s): s is { mini: MapMini, to: number } => s.to !== null);
	};

	// A level (what getLevelMap gives) is only dark if it has a light of its own: with none, it's drawn fully lit, whatever is lit on other levels
	static isLevelDark = (levelMap: TacticalMap) => {
		return levelMap.items.some(i => i.type === 'light');
	};

	// #endregion

	// #region Tile shapes

	/**
	 * The outline of a shaped tile, as a polygon (curves are broken into short straight lines), in squares from the tile's top left corner.
	 */
	static getShapePolygon = (shape: MapTileShape): { x: number, y: number }[] => {
		const polygon: { x: number, y: number }[] = [];
		shape.points.forEach((pt, n) => {
			const prev = shape.points[(n + shape.points.length - 1) % shape.points.length];
			if (pt.control && (shape.points.length > 1)) {
				polygon.push(...TacticalMapLogic.sampleCurve(prev, pt.control, pt));
			} else {
				polygon.push({ x: pt.x, y: pt.y });
			}
		});
		return polygon;
	};

	/**
	 * Points along a quadratic curve, after its start and up to and including its end.
	 * Tile outlines and curved walls both use this, so a wall that follows a tile's edge divides the squares exactly as the tile does.
	 */
	private static sampleCurve = (from: { x: number, y: number }, control: { x: number, y: number }, to: { x: number, y: number }) => {
		const STEPS = 32;
		const points: { x: number, y: number }[] = [];
		for (let i = 1; i <= STEPS; ++i) {
			const t = i / STEPS;
			const a = (1 - t) * (1 - t);
			const b = 2 * t * (1 - t);
			const c = t * t;
			points.push({ x: (a * from.x) + (b * control.x) + (c * to.x), y: (a * from.y) + (b * control.y) + (c * to.y) });
		}
		return points;
	};

	// How much of the unit square at (x, y) lies inside the polygon, from 0 to 1
	private static getCoverage = (polygon: { x: number, y: number }[], x: number, y: number) => {
		// Clip the polygon to each side of the square in turn, then measure what's left
		const clip = (points: { x: number, y: number }[], isInside: (p: { x: number, y: number }) => boolean, cross: (a: { x: number, y: number }, b: { x: number, y: number }) => { x: number, y: number }) => {
			const result: { x: number, y: number }[] = [];
			points.forEach((current, n) => {
				const prev = points[(n + points.length - 1) % points.length];
				if (isInside(current)) {
					if (!isInside(prev)) {
						result.push(cross(prev, current));
					}
					result.push(current);
				} else if (isInside(prev)) {
					result.push(cross(prev, current));
				}
			});
			return result;
		};
		const atX = (edge: number) => (a: { x: number, y: number }, b: { x: number, y: number }) => ({ x: edge, y: a.y + ((b.y - a.y) * (edge - a.x) / (b.x - a.x)) });
		const atY = (edge: number) => (a: { x: number, y: number }, b: { x: number, y: number }) => ({ x: a.x + ((b.x - a.x) * (edge - a.y) / (b.y - a.y)), y: edge });

		let points = polygon;
		points = clip(points, p => p.x >= x, atX(x));
		points = clip(points, p => p.x <= x + 1, atX(x + 1));
		points = clip(points, p => p.y >= y, atY(y));
		points = clip(points, p => p.y <= y + 1, atY(y + 1));

		let area = 0;
		points.forEach((current, n) => {
			const next = points[(n + 1) % points.length];
			area += (current.x * next.y) - (next.x * current.y);
		});
		return Math.abs(area) / 2;
	};

	// Shapes don't change once made (an edit makes a new one), so the squares each covers are worked out once
	private static shapeSquares = new WeakMap<MapTileShape, Map<string, Set<string>>>();

	/**
	 * The squares (from the tile's top left corner) inside a shape: those more than half inside its outline, within the tile's width and height.
	 */
	private static getShapeSquares = (shape: MapTileShape, width: number, height: number): ReadonlySet<string> => {
		const sizeKey = `${width}x${height}`;
		const cached = TacticalMapLogic.shapeSquares.get(shape) ?? new Map<string, Set<string>>();
		TacticalMapLogic.shapeSquares.set(shape, cached);
		if (!cached.has(sizeKey)) {
			const polygon = TacticalMapLogic.getShapePolygon(shape);
			const squares = new Set<string>();
			for (let x = 0; x < width; ++x) {
				for (let y = 0; y < height; ++y) {
					if (TacticalMapLogic.getCoverage(polygon, x, y) > 0.5) {
						squares.add(TacticalMapLogic.getSquareKey(x, y));
					}
				}
			}
			cached.set(sizeKey, squares);
		}
		return cached.get(sizeKey)!;
	};

	/**
	 * The squares a tile covers: all of its rectangle, or for a shaped tile only those more than half inside its outline.
	 */
	static getTileSquares = (tile: MapTile): { x: number, y: number }[] => {
		const squares: { x: number, y: number }[] = [];
		const inShape = tile.shape ? TacticalMapLogic.getShapeSquares(tile.shape, tile.dimensions.width, tile.dimensions.height) : null;
		for (let dx = 0; dx < tile.dimensions.width; ++dx) {
			for (let dy = 0; dy < tile.dimensions.height; ++dy) {
				if (!inShape || inShape.has(TacticalMapLogic.getSquareKey(dx, dy))) {
					squares.push({ x: tile.position.x + dx, y: tile.position.y + dy });
				}
			}
		}
		return squares;
	};

	// Whether a tile covers a square (see getTileSquares)
	static tileCoversSquare = (tile: MapTile, x: number, y: number) => {
		const dx = x - tile.position.x;
		const dy = y - tile.position.y;
		if ((dx < 0) || (dy < 0) || (dx >= tile.dimensions.width) || (dy >= tile.dimensions.height)) {
			return false;
		}
		return !tile.shape || TacticalMapLogic.getShapeSquares(tile.shape, tile.dimensions.width, tile.dimensions.height).has(TacticalMapLogic.getSquareKey(dx, dy));
	};

	/**
	 * A tile's outline in map squares: its shape moved to where the tile is, or for a plain tile the four corners of its rectangle.
	 */
	static getTileOutline = (tile: MapTile): MapTileShape => {
		const move = (p: { x: number, y: number }) => ({ x: p.x + tile.position.x, y: p.y + tile.position.y });
		if (tile.shape) {
			return { points: tile.shape.points.map(p => ({ ...move(p), ...(p.control ? { control: move(p.control) } : {}) })) };
		}
		const w = tile.dimensions.width;
		const h = tile.dimensions.height;
		return { points: [ move({ x: 0, y: 0 }), move({ x: w, y: 0 }), move({ x: w, y: h }), move({ x: 0, y: h }) ] };
	};

	// Twice the area inside an outline: zero when its points all lie on one line
	private static getOutlineArea = (outline: MapTileShape) => {
		const polygon = TacticalMapLogic.getShapePolygon(outline);
		let area = 0;
		polygon.forEach((current, n) => {
			const next = polygon[(n + 1) % polygon.length];
			area += (current.x * next.y) - (next.x * current.y);
		});
		return Math.abs(area);
	};

	/**
	 * Whether an outline (in map squares) can be a tile: it needs at least three corners, and some area inside it.
	 */
	static isValidOutline = (outline: MapTileShape) => {
		return (outline.points.length >= 3) && (TacticalMapLogic.getOutlineArea(outline) > 0);
	};

	/**
	 * Fits a tile to an outline drawn in map squares: the tile's rectangle becomes the smallest run of whole squares the outline
	 * (curves included) fits in, and its shape the outline measured from that rectangle's top left corner.
	 * An outline that's just the rectangle's four corners makes a plain tile, with no shape.
	 */
	static setTileOutline = (tile: MapTile, outline: MapTileShape) => {
		const polygon = TacticalMapLogic.getShapePolygon(outline);
		// Round off tiny errors from sampling curves, so a curve that just touches a grid line doesn't reach into the next square
		const tidy = (v: number) => Math.round(v * 1000) / 1000;
		const minX = Math.floor(tidy(Math.min(...polygon.map(p => p.x))));
		const minY = Math.floor(tidy(Math.min(...polygon.map(p => p.y))));
		const maxX = Math.ceil(tidy(Math.max(...polygon.map(p => p.x))));
		const maxY = Math.ceil(tidy(Math.max(...polygon.map(p => p.y))));

		tile.position = { ...tile.position, x: minX, y: minY };
		tile.dimensions = { ...tile.dimensions, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };

		const move = (p: { x: number, y: number }) => ({ x: p.x - minX, y: p.y - minY });
		const shape: MapTileShape = { points: outline.points.map(p => ({ ...move(p), ...(p.control ? { control: move(p.control) } : {}) })) };

		const w = tile.dimensions.width;
		const h = tile.dimensions.height;
		const isRect = (shape.points.length === 4)
			&& shape.points.every(p => !p.control && ((p.x === 0) || (p.x === w)) && ((p.y === 0) || (p.y === h)))
			&& (TacticalMapLogic.getOutlineArea(shape) === 2 * w * h);
		if (isRect) {
			delete tile.shape;
		} else {
			tile.shape = shape;
			tile.corners = 'square';
		}
	};

	// A shape stretched to fit a tile of a new size
	static resizeShape = (shape: MapTileShape, fromWidth: number, fromHeight: number, toWidth: number, toHeight: number): MapTileShape => {
		const scale = (p: { x: number, y: number }) => ({ x: p.x * toWidth / fromWidth, y: p.y * toHeight / fromHeight });
		return {
			points: shape.points.map(p => ({ ...scale(p), ...(p.control ? { control: scale(p.control) } : {}) }))
		};
	};

	// #endregion

	static getMapSize = (map: TacticalMap) => {
		const tiles = map.items.filter(item => item.type === 'tile');
		return Collections.sum(tiles, tile => TacticalMapLogic.getTileSquares(tile).length);
	};

	static getMapBoundaries = (map: TacticalMap): MapBoundaries | null => {
		const points = map.items.flatMap(i => {
			switch (i.type) {
				case 'tile':
				case 'zone':
				case 'mini':
					return [
						i.position,
						{
							x: i.position.x + i.dimensions.width - 1,
							y: i.position.y + i.dimensions.height - 1,
							z: i.position.z + i.dimensions.depth - 1
						}
					];
				case 'wall':
					return [
						i.pointA,
						i.pointB
					];
				case 'fog':
				case 'light':
					return [ i.position ];
				case 'furniture':
					return [
						i.position,
						{
							x: i.position.x + i.dimensions.width - 1,
							y: i.position.y + i.dimensions.height - 1,
							z: i.position.z + i.dimensions.depth - 1
						}
					];
				case 'sticker':
					// Only the square holding the sticker's centre counts, so a sticker never stretches the map
					return [ { x: Math.floor(i.position.x), y: Math.floor(i.position.y), z: i.position.z } ];
			}
		});

		const boundaries = points.length > 0 ?
			{
				minX: Math.min(...points.map(pt => pt.x)),
				minY: Math.min(...points.map(pt => pt.y)),
				minZ: Math.min(...points.map(pt => pt.z)),
				maxX: Math.max(...points.map(pt => pt.x)),
				maxY: Math.max(...points.map(pt => pt.y)),
				maxZ: Math.max(...points.map(pt => pt.z))
			}
			: null;

		return boundaries;
	};

	static canAddTileHere(map: TacticalMap, x: number, y: number, width: number, height: number, minGapX: number, minGapY: number) {
		const coveredSquares: boolean[] = [];

		const left = x - minGapX;
		const top = y - minGapY;
		const right = x + (width - 1) + minGapX;
		const bottom = y + (height - 1) + minGapY;
		for (let x1 = left; x1 <= right; ++x1) {
			for (let y1 = top; y1 <= bottom; ++y1) {
				// Is this square free of tiles?
				const occupants = this.itemsAt(map as TacticalMap, x1, y1);
				const canOccupy = occupants.every(item => item.type !== 'tile');
				coveredSquares.push(canOccupy);
			}
		}

		return coveredSquares.every(square => square);
	}

	static canAddMonsterHere(map: TacticalMap, x: number, y: number, size: number) {
		const coveredSquares: boolean[] = [];

		const right = x + Math.max(1, size) - 1;
		const bottom = y + Math.max(1, size) - 1;
		for (let x1 = x; x1 <= right; ++x1) {
			for (let y1 = y; y1 <= bottom; ++y1) {
				// Is this square on an empty tile?
				const occupants = this.itemsAt(map, x1, y1);
				const canOccupy = (occupants.length > 0) && occupants.every(item => (item.type === 'tile') || ((item.type === 'furniture') && !item.blocksMovement));
				coveredSquares.push(canOccupy);
			}
		}

		return coveredSquares.every(square => square);
	}

	static isBlocked(map: TacticalMap, x: number, y: number) {
		return map.items
			.filter(item => item.type === 'furniture')
			.filter(item => item.blocksMovement)
			.some(item => (x >= item.position.x) && (x < item.position.x + item.dimensions.width) && (y >= item.position.y) && (y < item.position.y + item.dimensions.height));
	}

	/**
	 * Puts minis on random empty squares.
	 * Tokens that share a group (a hero and the monsters they control, or the minions in a squad) are kept together: each is put
	 * no more than a square away from one already placed, with no wall in between that blocks movement. If there's no room for that,
	 * it goes as close as it can. Minis already on the map count too: give the group of each one's hero or monster in existingGroups.
	 */
	static scatterCombatants(map: TacticalMap, tokens: ScatterToken[], existingGroups: Record<string, string> = {}) {
		const dimensions = this.getMapBoundaries(map);
		if (!dimensions) {
			return;
		}

		const walls = map.items
			.filter(i => i.type === 'wall')
			.filter(w => w.blocksMovement && (w.pointA.z === 0))
			.flatMap(w => TacticalMapLogic.getWallEdges(w));

		// How many empty squares lie between two minis (0 if they're next to each other)
		const getGap = (a: { x: number, y: number }, aSize: number, b: { x: number, y: number }, bSize: number) => {
			const gapX = Math.max(0, b.x - (a.x + aSize), a.x - (b.x + bSize));
			const gapY = Math.max(0, b.y - (a.y + aSize), a.y - (b.y + bSize));
			return Math.max(gapX, gapY);
		};
		// Whether there's a wall between the middles of two minis
		const isWalledOff = (a: { x: number, y: number }, aSize: number, b: { x: number, y: number }, bSize: number) => {
			const from = { x: a.x + (aSize / 2), y: a.y + (aSize / 2) };
			const to = { x: b.x + (bSize / 2), y: b.y + (bSize / 2) };
			return walls.some(w => TacticalMapLogic.segmentsTouch(from, to, w.a, w.b));
		};

		// Each group's minis go one after another, where its first one would have gone
		const ordered: ScatterToken[] = [];
		tokens.forEach(token => {
			if (ordered.includes(token)) {
				return;
			}
			ordered.push(token);
			if (token.group) {
				ordered.push(...tokens.filter(t => (t !== token) && (t.group === token.group)));
			}
		});

		const placed: { group: string | undefined, size: number, square: { x: number, y: number } }[] = map.items
			.filter(i => i.type === 'mini')
			.filter(mini => !!mini.content && !!existingGroups[mini.content.id] && (mini.position.z === 0))
			.map(mini => ({ group: existingGroups[mini.content!.id], size: Math.max(1, mini.dimensions.width), square: mini.position }));
		ordered.forEach(token => {
			const size = Math.max(1, token.size);

			// Find all squares that we could add this token to
			let candidateSquares: { x: number, y: number }[] = [];
			for (let x = dimensions.minX; x <= dimensions.maxX; ++x) {
				for (let y = dimensions.minY; y <= dimensions.maxY; ++y) {
					if (this.canAddMonsterHere(map, x, y, size)) {
						candidateSquares.push({ x: x, y: y });
					}
				}
			}

			const friends = placed.filter(p => !!token.group && (p.group === token.group));
			if (friends.length > 0) {
				// How far each square is from the nearest friend it isn't walled off from
				const distances = candidateSquares.map(square => {
					const gaps = friends
						.filter(f => !isWalledOff(square, size, f.square, f.size))
						.map(f => getGap(square, size, f.square, f.size));
					return { square: square, gap: gaps.length > 0 ? Math.min(...gaps) : Infinity };
				});
				// Within a square of a friend if possible; otherwise as close as possible
				const best = Math.max(1, Math.min(...distances.map(d => d.gap)));
				if (best !== Infinity) {
					candidateSquares = distances.filter(d => d.gap <= best).map(d => d.square);
				}
			}

			if (candidateSquares.length > 0) {
				const square = Collections.draw(candidateSquares);

				const mini = FactoryLogic.createMapMini();
				mini.position = { x: square.x, y: square.y, z: 0 };
				mini.dimensions = { width: token.size, height: token.size, depth: 1 };
				mini.content = { type: token.type, encounterID: token.encounterID, id: token.id };

				map.items.push(mini);
				placed.push({ group: token.group, size: size, square: square });
			}
		});
	}

	// #region Line of sight

	static getSquareKey = (x: number, y: number) => `${x},${y}`;

	/**
	 * The squares a mini can see, on the level it's on (or flying above): those a straight line can reach, from somewhere in the mini's
	 * space to somewhere in the square, without touching a wall or piece of furniture that blocks line of sight.
	 * Furniture the mini is in, or that's in the square itself, doesn't hide the square. Light and darkness aren't taken into account.
	 * Lines run from just inside each square's corners and from its centre, so one can't slip through the point where two walls meet.
	 */
	static getVisibleSquares = (map: TacticalMap, mini: MapMini, boundaries: MapBoundaries, from: { x: number, y: number } = mini.position): Set<string> => {
		const level = TacticalMapLogic.getFloorLevel(map, mini.position.z);
		const width = Math.max(1, mini.dimensions.width);
		const height = Math.max(1, mini.dimensions.height);

		const INSET = 0.1;
		const getPoints = (x: number, y: number) => [
			{ x: x + 0.5, y: y + 0.5 },
			{ x: x + INSET, y: y + INSET },
			{ x: x + 1 - INSET, y: y + INSET },
			{ x: x + INSET, y: y + 1 - INSET },
			{ x: x + 1 - INSET, y: y + 1 - INSET }
		];
		const covers = (f: MapFurniture, x: number, y: number) =>
			(x >= f.position.x) && (x < f.position.x + f.dimensions.width) && (y >= f.position.y) && (y < f.position.y + f.dimensions.height);

		const walls = map.items
			.filter(i => i.type === 'wall')
			.filter(w => w.blocksLineOfSight && (w.pointA.z === level))
			.flatMap(w => TacticalMapLogic.getWallEdges(w));

		const furniture = map.items
			.filter(i => i.type === 'furniture')
			.filter(f => f.blocksLineOfSight && (f.position.z === level))
			// Not anything the mini is in
			.filter(f => (f.position.x >= from.x + width) || (f.position.x + f.dimensions.width <= from.x) || (f.position.y >= from.y + height) || (f.position.y + f.dimensions.height <= from.y))
			.map(f => {
				const left = f.position.x;
				const top = f.position.y;
				const right = left + f.dimensions.width;
				const bottom = top + f.dimensions.height;
				return {
					furniture: f,
					edges: [
						{ a: { x: left, y: top }, b: { x: right, y: top } },
						{ a: { x: right, y: top }, b: { x: right, y: bottom } },
						{ a: { x: right, y: bottom }, b: { x: left, y: bottom } },
						{ a: { x: left, y: bottom }, b: { x: left, y: top } }
					]
				};
			});

		const origins: { x: number, y: number }[] = [];
		for (let dx = 0; dx < width; ++dx) {
			for (let dy = 0; dy < height; ++dy) {
				origins.push(...getPoints(from.x + dx, from.y + dy));
			}
		}

		const visible = new Set<string>();
		for (let x = boundaries.minX; x <= boundaries.maxX; ++x) {
			for (let y = boundaries.minY; y <= boundaries.maxY; ++y) {
				const blockers = [ ...walls, ...furniture.filter(f => !covers(f.furniture, x, y)).flatMap(f => f.edges) ];
				const targets = getPoints(x, y);
				const seen = origins.some(o => targets.some(t => !blockers.some(s => TacticalMapLogic.segmentsTouch(o, t, s.a, s.b))));
				if (seen) {
					visible.add(TacticalMapLogic.getSquareKey(x, y));
				}
			}
		}

		return visible;
	};

	// #endregion

	static itemsAt(map: TacticalMap, x: number, y: number) {
		const items: MapItem[] = [];

		map.items
			.filter(item => item.type === 'tile')
			.filter(item => TacticalMapLogic.tileCoversSquare(item, x, y))
			.forEach(item => items.push(item));

		map.items
			.filter(item => item.type === 'zone')
			.filter(item => {
				const left = item.position.x;
				const right = item.position.x + item.dimensions.width - 1;
				const top = item.position.y;
				const bottom = item.position.y + item.dimensions.height - 1;
				return (x >= left) && (x <= right) && (y >= top) && (y <= bottom);
			})
			.forEach(item => items.push(item));

		map.items
			.filter(item => item.type === 'mini')
			.filter(item => {
				const left = item.position.x;
				const right = item.position.x + item.dimensions.width - 1;
				const top = item.position.y;
				const bottom = item.position.y + item.dimensions.height - 1;
				return (x >= left) && (x <= right) && (y >= top) && (y <= bottom);
			})
			.forEach(item => items.push(item));

		map.items
			.filter(item => item.type === 'furniture')
			.filter(item => {
				const left = item.position.x;
				const right = item.position.x + item.dimensions.width - 1;
				const top = item.position.y;
				const bottom = item.position.y + item.dimensions.height - 1;
				return (x >= left) && (x <= right) && (y >= top) && (y <= bottom);
			})
			.forEach(item => items.push(item));

		return items;
	}

	static rotateMap(map: TacticalMap) {
		map.items
			.filter(item => item.type === 'furniture')
			.forEach(item => {
				const newX = (item.position.y + item.dimensions.height - 1) * -1;
				const newY = item.position.x;
				const newWidth = item.dimensions.height;
				const newHeight = item.dimensions.width;

				item.position.x = newX;
				item.position.y = newY;
				item.dimensions.width = newWidth;
				item.dimensions.height = newHeight;
				item.rotation = (item.rotation + 90) % 360;
			});

		map.items
			.filter(item => item.type === 'sticker')
			.forEach(item => {
				const newX = 1 - item.position.y;
				const newY = item.position.x;

				item.position.x = newX;
				item.position.y = newY;
				item.rotation = (item.rotation + 90) % 360;
			});

		map.items
			.filter(item => item.type === 'tile')
			.forEach(item => {
				const newX = (item.position.y + item.dimensions.height - 1) * -1;
				const newY = item.position.x;
				const newWidth = item.dimensions.height;
				const newHeight = item.dimensions.width;

				// A quarter turn clockwise: a point (x, y) in the tile ends up at (height - y, x)
				if (item.shape) {
					const turn = (p: { x: number, y: number }) => ({ x: item.dimensions.height - p.y, y: p.x });
					item.shape = {
						points: item.shape.points.map(p => ({ ...turn(p), ...(p.control ? { control: turn(p.control) } : {}) }))
					};
				}

				item.position.x = newX;
				item.position.y = newY;
				item.dimensions.width = newWidth;
				item.dimensions.height = newHeight;
			});

		map.items
			.filter(item => item.type === 'wall')
			.forEach(wall => {
				if (TacticalMapLogic.isSteppedWall(wall)) {
					// A quarter turn clockwise takes the grid corner (x, y) to (1 - y, x)
					const turn = <T extends { x: number, y: number }>(p: T): T => ({ ...p, x: 1 - p.y, y: p.x });
					wall.pointA = turn(wall.pointA);
					wall.pointB = turn(wall.pointB);
					if (wall.control) {
						wall.control = turn(wall.control);
					}
					return;
				}

				const x = Math.min(wall.pointA.x, wall.pointB.x);
				const y = Math.min(wall.pointA.y, wall.pointB.y);
				const width = Math.max(wall.pointA.x, wall.pointB.x) - x + 1;
				const height = Math.max(wall.pointA.y, wall.pointB.y) - y + 1;

				const newX = (y + height - 1) * -1;
				const newY = x;
				const newWidth = height;
				const newHeight = width;

				wall.pointA.x = newX + 1;
				wall.pointA.y = newY;
				wall.pointB.x = newX + newWidth;
				wall.pointB.y = newY + newHeight - 1;
			});

		map.items
			.filter(item => item.type === 'zone')
			.forEach(item => {
				const newX = (item.position.y + item.dimensions.height - 1) * -1;
				const newY = item.position.x;
				const newWidth = item.dimensions.height;
				const newHeight = item.dimensions.width;

				item.position.x = newX;
				item.position.y = newY;
				item.dimensions.width = newWidth;
				item.dimensions.height = newHeight;
			});

		map.items
			.filter(item => item.type === 'mini')
			.forEach(item => {
				const newX = (item.position.y) * -1;
				const newY = item.position.x;

				item.position.x = newX;
				item.position.y = newY;
			});

		map.items
			.filter(item => (item.type === 'fog') || (item.type === 'light'))
			.forEach(item => {
				const newX = (item.position.y) * -1;
				const newY = item.position.x;

				item.position.x = newX;
				item.position.y = newY;
			});
	}

	static generateDungeon(size: number, map: TacticalMap) {
		map.items = [];

		let n = 0;
		while (n < size) {
			if (this.addRoom(map)) {
				n += 1;
			}
		}

		this.addWalls(map, true, true);
		this.addLights(map);
	}

	static addLights(map: TacticalMap) {
		// Put a torch in the middle of one wall (any of the four) of most rooms (not corridors)
		map.items
			.filter(i => i.type === 'tile')
			.filter(tile => (tile.dimensions.width >= 3) && (tile.dimensions.height >= 3))
			.forEach(tile => {
				if (Random.randomNumber(4) === 0) {
					return;
				}
				const { x, y, z } = tile.position;
				const { width, height } = tile.dimensions;
				const midX = x + Math.floor(width / 2);
				const midY = y + Math.floor(height / 2);
				const walls = [
					{ x: midX, y: y },
					{ x: midX, y: y + height - 1 },
					{ x: x, y: midY },
					{ x: x + width - 1, y: midY }
				];
				const wall = walls[Random.randomNumber(walls.length)];
				const light = FactoryLogic.createMapLight();
				light.position = { x: wall.x, y: wall.y, z: z };
				light.radius = Math.max(4, Math.min(8, Math.ceil(Math.max(tile.dimensions.width, tile.dimensions.height) * 0.8)));
				map.items.push(light);
			});
	}

	static addBlob = (map: TacticalMap) => {
		const blob: MapTile[] = [];

		const getEmptyAdjacentSquares = (tiles: MapTile[]) => {
			const adjacents: MapPosition[] = [];
			tiles.forEach(tile => {
				for (let x = tile.position.x; x <= tile.position.x + tile.dimensions.width - 1; ++x) {
					adjacents.push({ x: x, y: tile.position.y - 1, z: tile.position.z });
					adjacents.push({ x: x, y: tile.position.y + 1, z: tile.position.z });
				}
				for (let y = tile.position.y; y <= tile.position.y + tile.dimensions.height - 1; ++y) {
					adjacents.push({ x: tile.position.x - 1, y: y, z: tile.position.z });
					adjacents.push({ x: tile.position.x + 1, y: y, z: tile.position.z });
				}
			});
			return adjacents.filter(adj => TacticalMapLogic.itemsAt(map, adj.x, adj.y).length === 0);
		};

		while ((blob.length < 5) || (Random.randomNumber(10) !== 0)) {
			const candidates: MapPosition[] = [];
			if (TacticalMapLogic.getMapSize(map) === 0) {
				// Start at origin
				candidates.push({ x: 0, y: 0, z: 0 });
			} else if (blob.length === 0) {
				// Find an empty square adjacent to the map
				const tiles = map.items.filter(item => item.type === 'tile');
				candidates.push(...getEmptyAdjacentSquares(tiles));
			} else {
				candidates.push(...getEmptyAdjacentSquares(blob));
			}

			if (candidates.length === 0) {
				break;
			}

			const square = Collections.draw(candidates);

			const tile = FactoryLogic.createMapTile();
			tile.position = square;
			tile.dimensions = { width: 1, height: 1, depth: 1 };
			tile.content = { type: 'texture', texture: 'cave' };

			map.items.push(tile);
			blob.push(tile);
		}
	};

	static addRoom(map: TacticalMap) {
		const room = FactoryLogic.createMapTile();
		room.corners = 'square';
		room.dimensions.width = Random.die(6) + Random.die(6) + 2;
		room.dimensions.height = Random.die(6) + Random.die(6) + 2;

		let extra;

		const dimensions = this.getMapBoundaries(map);
		if (dimensions) {
			// Try to find a place we can add this tile
			const minGap = 1;
			const maxGap = 2;
			dimensions.minX -= (room.dimensions.width + maxGap);
			dimensions.minY -= (room.dimensions.height + maxGap);
			dimensions.maxX += maxGap;
			dimensions.maxY += maxGap;
			const candidates = [];
			for (let x = dimensions.minX; x !== dimensions.maxX; ++x) {
				for (let y = dimensions.minY; y !== dimensions.maxY; ++y) {
					const canAdd = this.canAddTileHere(map, x, y, room.dimensions.width, room.dimensions.height, minGap, minGap);
					if (canAdd) {
						candidates.push({ x: x, y: y });
					}
				}
			}
			if (candidates.length > 0) {
				const index = Random.randomNumber(candidates.length);
				room.position.x = candidates[index].x;
				room.position.y = candidates[index].y;
			} else {
				return false;
			}

			// Try to add a straight corridor to another tile
			const corridors: { tile: MapTile, horizontal: boolean }[] = [];
			map.items
				.filter(i => i.type === 'tile')
				.forEach(tile => {
					// Find possible straight vertical corridors joining these two tiles
					const minX = Math.max(room.position.x, tile.position.x);
					const maxX = Math.min((room.position.x + room.dimensions.width - 1), (tile.position.x + tile.dimensions.width - 1));
					const overlapX = maxX - minX + 1;
					if (overlapX >= 2) {
						const corridorTop = Math.min((room.position.y + room.dimensions.height - 1), (tile.position.y + tile.dimensions.height - 1)) + 1;
						const corridorBottom = Math.max(room.position.y, tile.position.y) - 1;
						for (let x = minX; x <= maxX - 1; ++x) {
							const corridor = FactoryLogic.createMapTile();
							corridor.corners = 'square';
							corridor.position.x = x;
							corridor.position.y = corridorTop;
							corridor.dimensions.width = 2;
							corridor.dimensions.height = corridorBottom - corridorTop + 1;
							if (this.canAddTileHere(map, corridor.position.x, corridor.position.y, corridor.dimensions.width, corridor.dimensions.height, 1, 0)) {
								corridors.push({ tile: corridor, horizontal: false });
							}
						}
					}

					// Find possible straight horizontal corridors joining these two tiles
					const minY = Math.max(room.position.y, tile.position.y);
					const maxY = Math.min((room.position.y + room.dimensions.height - 1), (tile.position.y + tile.dimensions.height - 1));
					const overlapY = maxY - minY + 1;
					if (overlapY >= 2) {
						const corridorLeft = Math.min((room.position.x + room.dimensions.width - 1), (tile.position.x + tile.dimensions.width - 1)) + 1;
						const corridorRight = Math.max(room.position.x, tile.position.x) - 1;
						for (let y = minY; y <= maxY - 1; ++y) {
							const corridor = FactoryLogic.createMapTile();
							corridor.corners = 'square';
							corridor.position.x = corridorLeft;
							corridor.position.y = y;
							corridor.dimensions.width = corridorRight - corridorLeft + 1;
							corridor.dimensions.height = 2;
							if (this.canAddTileHere(map, corridor.position.x, corridor.position.y, corridor.dimensions.width, corridor.dimensions.height, 0, 1)) {
								corridors.push({ tile: corridor, horizontal: true });
							}
						}
					}
				});

			if (corridors.length > 0) {
				const index = Random.randomNumber(corridors.length);
				const corridor = corridors[index];

				extra = this.getRoomAdjunct(room, map);
				map.items.push(corridor.tile);
				map.items.push(room);
				if (extra) {
					map.items.push(extra);
				}
			} else {
				return false;
			}
		} else {
			map.items.push(room);

			extra = this.getRoomAdjunct(room, map);
			if (extra) {
				map.items.push(extra);
			}
		}

		return true;
	}

	static getRoomAdjunct(room: MapTile, map: TacticalMap) {
		if (Random.randomBoolean()) {
			return null;
		}

		let width = 0;
		let height = 0;
		const candidates = [];
		switch (Random.randomNumber(2)) {
			case 0:
				// Top or bottom
				{
					width = Random.randomNumber(room.dimensions.width - 2) + 2;
					height = Random.die(4) + Random.die(4);
					const diffX = room.dimensions.width - width;
					for (let dx = 0; dx !== diffX; ++dx) {
						const x = room.position.x + dx;
						// Can we put this on the top?
						const y1 = room.position.y - height;
						if (this.canAddTileHere(map, x, y1, width, height, 1, 1)) {
							candidates.push({ x: x, y: y1 });
						}
						// Can we put this on the bottom?
						const y2 = room.position.y + room.dimensions.height;
						if (this.canAddTileHere(map, x, y2, width, height, 1, 1)) {
							candidates.push({ x: x, y: y2 });
						}
					}
				}
				break;
			case 1:
				// Left or right
				{
					width = Random.die(4) + Random.die(4);
					height = Random.randomNumber(room.dimensions.height - 2) + 2;
					const diffY = room.dimensions.height - height;
					for (let dy = 0; dy !== diffY; ++dy) {
						const y = room.position.y + dy;
						// Can we put this on the left?
						const x1 = room.position.x - width;
						if (this.canAddTileHere(map, x1, y, width, height, 1, 1)) {
							candidates.push({ x: x1, y: y });
						}
						// Can we put this on the right?
						const x2 = room.position.x + room.dimensions.width;
						if (this.canAddTileHere(map, x2, y, width, height, 1, 1)) {
							candidates.push({ x: x2, y: y });
						}
					}
				}
				break;
		}
		if (candidates.length > 0) {
			const index = Random.randomNumber(candidates.length);
			const selected = candidates[index];

			const extra = FactoryLogic.createMapTile();
			extra.corners = 'square';
			extra.position.x = selected.x;
			extra.position.y = selected.y;
			extra.dimensions.width = width;
			extra.dimensions.height = height;

			return extra;
		}

		return null;
	}

	// Anything that can be opened: doors, and a portcullis that can be raised
	static isDoor(texture: MapWallTexture) {
		return (texture === 'door') || (texture === 'metal-door') || (texture === 'portcullis');
	}

	// Anything with glass in it that can be drawn broken
	static isBreakable(texture: MapWallTexture) {
		return (texture === 'window') || (texture === 'stained-glass');
	}

	// Walls that can be seen through: glass, bars, railings and fences
	static wallBlocksLineOfSight(texture: MapWallTexture) {
		const seeThrough: MapWallTexture[] = [ 'window', 'bars', 'railing', 'iron-fence', 'portcullis', 'stained-glass', 'force-field', 'fence' ];
		return !seeThrough.includes(texture);
	}

	// Every wall stops movement except a curtain, which can be walked through
	static wallBlocksMovement(texture: MapWallTexture) {
		return texture !== 'curtain';
	}

	// #region Wall shapes

	// Whether a wall's ends are in the same row or column of grid corners
	private static isAlignedWall = (wall: MapWall) => {
		return (wall.pointA.x === wall.pointB.x) || (wall.pointA.y === wall.pointB.y);
	};

	/**
	 * Whether a wall runs at an angle or curves, rather than running straight along a grid line: it does if its ends aren't in
	 * line, or if it bulges out from the grid line between them.
	 */
	static isSteppedWall = (wall: MapWall) => {
		return !TacticalMapLogic.isAlignedWall(wall) || !!wall.control;
	};

	private static clamp = (v: number, a: number, b: number) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), v));

	/**
	 * Where a wall's control point may go. For a wall at an angle, within the rectangle its ends make. For one along a grid line,
	 * between its ends, and out to either side by no more than its length (so it bulges by at most half its length).
	 */
	private static clampWallControl = (wall: MapWall, p: { x: number, y: number }) => {
		const clamp = TacticalMapLogic.clamp;
		const { pointA: a, pointB: b } = wall;
		if (a.y === b.y) {
			const length = Math.abs(b.x - a.x);
			return { x: clamp(p.x, a.x, b.x), y: clamp(p.y, a.y - length, a.y + length) };
		}
		if (a.x === b.x) {
			const length = Math.abs(b.y - a.y);
			return { x: clamp(p.x, a.x - length, a.x + length), y: clamp(p.y, a.y, b.y) };
		}
		return { x: clamp(p.x, a.x, b.x), y: clamp(p.y, a.y, b.y) };
	};

	// A wall's control point, if it has one, kept where it may go
	private static getWallControl = (wall: MapWall) => {
		return wall.control ? TacticalMapLogic.clampWallControl(wall, wall.control) : null;
	};

	/**
	 * Bends a wall into a curve, or (with curved false) straightens it. A new curve on a wall at an angle bends towards the corner
	 * of the rectangle its ends make that's level with its first end and in line with its second; one on a wall along a grid line
	 * bulges up (or left) from its middle, by a quarter of its length.
	 */
	static setWallCurved = (wall: MapWall, curved: boolean) => {
		if (!curved) {
			delete wall.control;
			return;
		}
		if (wall.control) {
			return;
		}
		const { pointA: a, pointB: b } = wall;
		if (!TacticalMapLogic.isAlignedWall(wall)) {
			wall.control = { x: b.x, y: a.y };
			return;
		}
		const half = (v: number) => Math.round(v * 2) / 2;
		const length = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
		const offset = Math.max(1, half(length / 2));
		wall.control = a.y === b.y
			? { x: half((a.x + b.x) / 2), y: a.y - offset }
			: { x: a.x - offset, y: half((a.y + b.y) / 2) };
	};

	// Turns a curve the other way: its control point is mirrored through the middle of the rectangle its ends make
	static flipWallCurve = (wall: MapWall) => {
		if (wall.control) {
			wall.control = {
				x: wall.pointA.x + wall.pointB.x - wall.control.x,
				y: wall.pointA.y + wall.pointB.y - wall.control.y
			};
		}
	};

	/**
	 * Where a curve's control point goes when it's dragged to (x, y): to the nearest half square, kept where it may go (see clampWallControl).
	 */
	static snapWallControl = (wall: MapWall, x: number, y: number) => {
		return TacticalMapLogic.clampWallControl(wall, { x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2 });
	};

	/**
	 * The line a wall is drawn along, from one end to the other: its two ends, or for a curved wall, points along the curve.
	 */
	static getWallPath = (wall: MapWall): { x: number, y: number }[] => {
		const control = TacticalMapLogic.getWallControl(wall);
		if (!control) {
			return [ { x: wall.pointA.x, y: wall.pointA.y }, { x: wall.pointB.x, y: wall.pointB.y } ];
		}
		return [ { x: wall.pointA.x, y: wall.pointA.y }, ...TacticalMapLogic.sampleCurve(wall.pointA, control, wall.pointB) ];
	};

	/**
	 * The lines along which a wall stops movement and sight. A wall along a grid line is just that line.
	 * A wall at an angle, or curved, is the run of grid edges that steps from one end to the other beside it: each square in the
	 * rectangle its ends make is on whichever side of the wall more than half of it is, and the steps run between the two sides.
	 * A wall that bulges out from a grid line is the outline of the squares more than half inside the bulge, with the grid line
	 * itself wherever no such square lies beside it.
	 */
	static getWallEdges = (wall: MapWall): { a: { x: number, y: number }, b: { x: number, y: number } }[] => {
		if (!TacticalMapLogic.isSteppedWall(wall)) {
			return [ { a: wall.pointA, b: wall.pointB } ];
		}
		if (TacticalMapLogic.isAlignedWall(wall)) {
			return TacticalMapLogic.getBulgingWallEdges(wall);
		}

		const ax = Math.round(wall.pointA.x);
		const ay = Math.round(wall.pointA.y);
		const bx = Math.round(wall.pointB.x);
		const by = Math.round(wall.pointB.y);
		const minX = Math.min(ax, bx);
		const maxX = Math.max(ax, bx);
		const minY = Math.min(ay, by);
		const maxY = Math.max(ay, by);
		// The corner of the rectangle level with one end and in line with the other; the squares on its side of the wall
		// are measured by closing the wall's line off through it
		const corner = { x: bx, y: ay };
		const region = [ ...TacticalMapLogic.getWallPath(wall), corner ];
		const onCornerSide = new Set<string>();
		for (let x = minX; x < maxX; ++x) {
			for (let y = minY; y < maxY; ++y) {
				if (TacticalMapLogic.getCoverage(region, x, y) > 0.5) {
					onCornerSide.add(TacticalMapLogic.getSquareKey(x, y));
				}
			}
		}
		const side = (x: number, y: number) => onCornerSide.has(TacticalMapLogic.getSquareKey(x, y));

		const edges: { a: { x: number, y: number }, b: { x: number, y: number } }[] = [];
		const h = (x: number, y: number) => edges.push({ a: { x: x, y: y }, b: { x: x + 1, y: y } });
		const v = (x: number, y: number) => edges.push({ a: { x: x, y: y }, b: { x: x, y: y + 1 } });
		for (let x = minX; x < maxX; ++x) {
			for (let y = minY; y < maxY; ++y) {
				// Between squares on different sides
				if ((x + 1 < maxX) && (side(x, y) !== side(x + 1, y))) {
					v(x + 1, y);
				}
				if ((y + 1 < maxY) && (side(x, y) !== side(x, y + 1))) {
					h(x, y + 1);
				}
				// Along the rectangle's edge: where the squares on the far side reach the corner's two sides, and where those
				// on the corner's side reach the other two
				[ { line: minX, at: x, vertical: true }, { line: maxX, at: x + 1, vertical: true }, { line: minY, at: y, vertical: false }, { line: maxY, at: y + 1, vertical: false } ]
					.filter(e => e.at === e.line)
					.forEach(e => {
						const isCornerSide = e.vertical ? (e.line === corner.x) : (e.line === corner.y);
						if (side(x, y) !== isCornerSide) {
							if (e.vertical) {
								v(e.line, y);
							} else {
								h(x, e.line);
							}
						}
					});
			}
		}
		return edges;
	};

	// The grid edges a wall bulging out from a grid line blocks (see getWallEdges)
	private static getBulgingWallEdges = (wall: MapWall): { a: { x: number, y: number }, b: { x: number, y: number } }[] => {
		// Worked out as if the wall ran across from left to right along v = 0 (u along it, v out from it), then turned back
		const vertical = wall.pointA.x === wall.pointB.x;
		const toUV = (p: { x: number, y: number }) => vertical ? { u: p.y, v: p.x } : { u: p.x, v: p.y };
		const toXY = (u: number, v: number) => vertical ? { x: v, y: u } : { x: u, y: v };
		const a = toUV(wall.pointA);
		const b = toUV(wall.pointB);
		const line = a.v;
		const start = Math.min(a.u, b.u);
		const end = Math.max(a.u, b.u);
		const control = TacticalMapLogic.getWallControl(wall);
		const out = control ? Math.sign(toUV(control).v - line) : 0;

		// The bulge, closed off along the grid line, and the squares (in u, v) more than half inside it
		const inside = new Set<string>();
		if (control && (out !== 0)) {
			const depth = Math.ceil(Math.abs(toUV(control).v - line) / 2);
			const region = TacticalMapLogic.getWallPath(wall);
			for (let u = start; u < end; ++u) {
				for (let n = 0; n < depth; ++n) {
					const v = out > 0 ? line + n : line - n - 1;
					const sq = toXY(u, v);
					if (TacticalMapLogic.getCoverage(region, sq.x, sq.y) > 0.5) {
						inside.add(`${u},${v}`);
					}
				}
			}
		}
		const isInside = (u: number, v: number) => inside.has(`${u},${v}`);
		// The square just over the grid line, on the bulge's side
		const firstRow = out > 0 ? line : line - 1;

		const edges: { a: { x: number, y: number }, b: { x: number, y: number } }[] = [];
		// An edge from (u1, v1) to (u2, v2), in grid corners
		const add = (u1: number, v1: number, u2: number, v2: number) => edges.push({ a: toXY(u1, v1), b: toXY(u2, v2) });
		for (let u = start; u < end; ++u) {
			// The grid line, where the bulge takes in no square beside it
			if (!isInside(u, firstRow)) {
				add(u, line, u + 1, line);
			}
		}
		inside.forEach(k => {
			const [ u, v ] = k.split(',').map(Number);
			// Across the bulge, away from the grid line
			const outer = out > 0 ? v + 1 : v;
			if (!isInside(u, v + out)) {
				add(u, outer, u + 1, outer);
			}
			// Along it, at either end of a run of squares
			if (!isInside(u - 1, v)) {
				add(u, v, u, v + 1);
			}
			if (!isInside(u + 1, v)) {
				add(u + 1, v, u + 1, v + 1);
			}
		});
		return edges;
	};

	// #endregion

	static getWallOrientation(wall: MapWall) {
		if (wall.pointA.x === wall.pointB.x) {
			return 'vertical';
		} else if (wall.pointA.y === wall.pointB.y) {
			return 'horizontal';
		}

		return '';
	}

	static getWallLength(wall: MapWall) {
		if (wall.pointA.x === wall.pointB.x) {
			return Math.abs(wall.pointA.y - wall.pointB.y);
		} else if (wall.pointA.y === wall.pointB.y) {
			return Math.abs(wall.pointA.x - wall.pointB.x);
		}

		return 0;
	}

	/**
	 * Whether a tile can have squares knocked out of it: only floors the map paints (textured or coloured) with square corners,
	 * since cutting up a picture, a video, a round floor or a shaped one would spoil it.
	 */
	static canDestroyTile = (tile: MapTile) => {
		return ((tile.content.type === 'texture') || (tile.content.type === 'color')) && (tile.corners === 'square') && !tile.shape;
	};

	/**
	 * Knocks the squares from (minX, minY) to (maxX, maxY) out of the floor on a level. A tile that loses some of its squares
	 * is cut into the pieces that are left (up to four: above, below, left and right of the hole), so everything that treats
	 * floors as rectangles - movement, sight, light through floors, levels - goes on working. The first piece keeps the tile's ID.
	 * Each square knocked out leaves a rubble sticker.
	 * Changes the map in place; returns whether anything was destroyed.
	 */
	static destroyTileSquares = (map: TacticalMap, level: number, minX: number, minY: number, maxX: number, maxY: number) => {
		let changed = false;
		const items: MapItem[] = [];
		const destroyed = new Set<string>();
		map.items.forEach(item => {
			if ((item.type !== 'tile') || (item.position.z !== level) || !TacticalMapLogic.canDestroyTile(item)) {
				items.push(item);
				return;
			}

			const left = item.position.x;
			const top = item.position.y;
			const right = left + item.dimensions.width - 1;
			const bottom = top + item.dimensions.height - 1;
			// The part of the tile that's destroyed
			const holeLeft = Math.max(left, minX);
			const holeTop = Math.max(top, minY);
			const holeRight = Math.min(right, maxX);
			const holeBottom = Math.min(bottom, maxY);
			if ((holeLeft > holeRight) || (holeTop > holeBottom)) {
				items.push(item);
				return;
			}

			changed = true;
			for (let x = holeLeft; x <= holeRight; ++x) {
				for (let y = holeTop; y <= holeBottom; ++y) {
					destroyed.add(`${x},${y}`);
				}
			}
			const pieces: { x: number, y: number, width: number, height: number }[] = [
				{ x: left, y: top, width: item.dimensions.width, height: holeTop - top },
				{ x: left, y: holeBottom + 1, width: item.dimensions.width, height: bottom - holeBottom },
				{ x: left, y: holeTop, width: holeLeft - left, height: holeBottom - holeTop + 1 },
				{ x: holeRight + 1, y: holeTop, width: right - holeRight, height: holeBottom - holeTop + 1 }
			].filter(p => (p.width > 0) && (p.height > 0));
			pieces.forEach((p, n) => {
				items.push({
					...item,
					id: (n === 0) ? item.id : Utils.guid(),
					position: { ...item.position, x: p.x, y: p.y },
					dimensions: { ...item.dimensions, width: p.width, height: p.height },
					content: Utils.copy(item.content)
				});
			});
		});
		map.items = items;
		destroyed.forEach(square => {
			const [ x, y ] = square.split(',').map(Number);
			map.items.push(TacticalMapLogic.createDebris('rubble', x + 0.5, y + 0.5, level, 1));
		});
		return changed;
	};

	/**
	 * A sticker of what's left of something destroyed, scattered at random.
	 */
	static createDebris = (kind: MapStickerKind, x: number, y: number, z: number, size: number): MapSticker => {
		const sticker = FactoryLogic.createMapSticker(kind);
		sticker.position = { x: x, y: y, z: z };
		sticker.size = size;
		sticker.rotation = Math.floor(Math.random() * 360);
		return sticker;
	};

	/**
	 * Knocks one square's length out of a wall: the one starting `index` squares along it from its top or left end.
	 * What's left either side stays (as the original wall, and a new one after the gap). Only straight walls can be cut.
	 * The gap is left strewn with rubble (or broken glass, for a window).
	 * Changes the map in place; returns whether anything was destroyed.
	 */
	static destroyWallSegment = (map: TacticalMap, wallID: string, index: number) => {
		const wall = map.items.find(i => (i.id === wallID) && (i.type === 'wall'));
		if (!wall || (wall.type !== 'wall')) {
			return false;
		}
		const orientation = TacticalMapLogic.getWallOrientation(wall);
		const length = TacticalMapLogic.getWallLength(wall);
		if (!orientation || TacticalMapLogic.isSteppedWall(wall) || !Number.isInteger(index) || (index < 0) || (index >= length)) {
			return false;
		}

		const axis = orientation === 'vertical' ? 'y' : 'x';
		const start = Math.min(wall.pointA[axis], wall.pointB[axis]);
		const end = Math.max(wall.pointA[axis], wall.pointB[axis]);
		const pieces = [
			{ from: start, to: start + index },
			{ from: start + index + 1, to: end }
		].filter(p => p.to > p.from);

		const replacements: MapWall[] = pieces.map((p, n) => ({
			...wall,
			id: (n === 0) ? wall.id : Utils.guid(),
			pointA: { ...wall.pointA, [axis]: p.from },
			pointB: { ...wall.pointB, [axis]: p.to }
		}));
		const position = map.items.indexOf(wall);
		map.items.splice(position, 1, ...replacements);

		const glass = (wall.texture === 'window') || (wall.texture === 'stained-glass');
		const gap = start + index + 0.5;
		const x = orientation === 'vertical' ? wall.pointA.x : gap;
		const y = orientation === 'vertical' ? gap : wall.pointA.y;
		map.items.push(TacticalMapLogic.createDebris(glass ? 'broken-glass' : 'rubble', x, y, wall.pointA.z, 1));
		return true;
	};

	// The wall that suits a tile's floor, so 'Add Surrounding Walls' gives a wooden room timber walls, and so on
	static getMatchingWallTexture(tile: MapTile): MapWallTexture {
		if (tile.content.type !== 'texture') {
			return 'masonry';
		}

		switch (tile.content.texture) {
			case 'brick':
				return 'brick';
			case 'wood':
				return 'wood';
			case 'cave':
			case 'lava':
			case 'chasm':
				return 'rock';
			case 'dirt':
			case 'mud':
			case 'sand':
			case 'gravel':
				return 'earth';
			case 'straw':
				return 'wood';
			case 'crops':
				return 'fence';
			case 'ice':
				return 'ice';
			case 'grating':
				return 'metal';
			case 'grass':
			case 'undergrowth':
				return 'hedge';
			case 'snow':
				return 'ice';
			case 'metal':
				return 'metal';
			default:
				return 'masonry';
		}
	}

	static getMatchingDoorTexture(tile: MapTile): MapWallTexture {
		return this.getMatchingWallTexture(tile) === 'metal' ? 'metal-door' : 'door';
	}

	static addWalls(map: TacticalMap, addWalls: boolean, addDoors: boolean) {
		const walls: MapWall[] = [];

		const addDoor = (tile: MapTile, xA: number, yA: number, xB: number, yB: number) => {
			const door = FactoryLogic.createMapWall();
			door.texture = this.getMatchingDoorTexture(tile);
			door.pointA = { x: xA, y: yA, z: 0 };
			door.pointB = { x: xB, y: yB, z: 0 };
			if (this.getWallLength(door) <= 2) {
				if (addDoors) {
					walls.push(door);
				}
			}
			return door;
		};

		const tiles = map.items.filter(i => i.type === 'tile');
		tiles.forEach(tile => {
			if (tile.shape) {
				// A shaped tile is walled round the edge of the squares it covers, wherever no other tile carries on past it
				if (addWalls) {
					walls.push(...this.getShapedTileWalls(map, tile));
				}
				return;
			}

			const top = tile.position.y;
			const right = tile.position.x + tile.dimensions.width - 1;
			const bottom = tile.position.y + tile.dimensions.height - 1;
			const left = tile.position.x;

			let north: number[] = [];
			let east: number[] = [];
			let south: number[] = [];
			let west: number[] = [];
			for (let x = left; x <= right; ++x) {
				north.push(x);
				south.push(x);
			}
			for (let y = top; y <= bottom; ++y) {
				east.push(y);
				west.push(y);
			}

			// Find tiles adjacent to the north edge
			tiles.filter(t => (t.position.y + t.dimensions.height - 1 === top - 1) && (t.position.x <= right) && (t.position.x + t.dimensions.width - 1 >= left))
				.forEach(t => {
					const door = addDoor(tile, Math.max(left, t.position.x), top, Math.min(right + 1, t.position.x + t.dimensions.width), top);
					for (let x = door.pointA.x; x < door.pointB.x; ++x) {
						north = north.filter(val => val !== x);
					}
				});

			// Find tiles adjacent to the east edge
			tiles.filter(t => (t.position.x === right + 1) && (t.position.y <= bottom) && (t.position.y + t.dimensions.height - 1 >= top))
				.forEach(t => {
					const door = addDoor(tile, right + 1, Math.max(top, t.position.y), right + 1, Math.min(bottom + 1, t.position.y + t.dimensions.height));
					for (let y = door.pointA.y; y < door.pointB.y; ++y) {
						east = east.filter(val => val !== y);
					}
				});

			// Find tiles adjacent to the south edge
			tiles.filter(t => (t.position.y === bottom + 1) && (t.position.x <= right) && (t.position.x + t.dimensions.width - 1 >= left))
				.forEach(t => {
					const door = addDoor(tile, Math.max(left, t.position.x), bottom + 1, Math.min(right + 1, t.position.x + t.dimensions.width), bottom + 1);
					for (let x = door.pointA.x; x < door.pointB.x; ++x) {
						south = south.filter(val => val !== x);
					}
				});

			// Find tiles adjacent to the west edge
			tiles.filter(t => (t.position.x + t.dimensions.width - 1 === left - 1) && (t.position.y <= bottom) && (t.position.y + t.dimensions.height - 1 >= top))
				.forEach(t => {
					const door = addDoor(tile, left, Math.max(top, t.position.y), left, Math.min(bottom + 1, t.position.y + t.dimensions.height));
					for (let y = door.pointA.y; y < door.pointB.y; ++y) {
						west = west.filter(val => val !== y);
					}
				});

			if (addWalls) {
				// Add missing walls
				while (north.length > 0) {
					let val = north[0];
					north.splice(0, 1);

					const wall = FactoryLogic.createMapWall();
					wall.texture = this.getMatchingWallTexture(tile);
					wall.pointA.x = val;
					wall.pointA.y = top;
					wall.pointB.x = val + 1;
					wall.pointB.y = top;

					while ((north.length > 0) && (north[0] === val + 1)) {
						val = north[0];
						north.splice(0, 1);
						wall.pointB.x += 1;
					}

					walls.push(wall);
				}
				while (east.length > 0) {
					let val = east[0];
					east.splice(0, 1);

					const wall = FactoryLogic.createMapWall();
					wall.texture = this.getMatchingWallTexture(tile);
					wall.pointA.x = right + 1;
					wall.pointA.y = val;
					wall.pointB.x = right + 1;
					wall.pointB.y = val + 1;

					while ((east.length > 0) && (east[0] === val + 1)) {
						val = east[0];
						east.splice(0, 1);
						wall.pointB.y += 1;
					}

					walls.push(wall);
				}
				while (south.length > 0) {
					let val = south[0];
					south.splice(0, 1);

					const wall = FactoryLogic.createMapWall();
					wall.texture = this.getMatchingWallTexture(tile);
					wall.pointA.x = val;
					wall.pointA.y = bottom + 1;
					wall.pointB.x = val + 1;
					wall.pointB.y = bottom + 1;

					while ((south.length > 0) && (south[0] === val + 1)) {
						val = south[0];
						south.splice(0, 1);
						wall.pointB.x += 1;
					}

					walls.push(wall);
				}
				while (west.length > 0) {
					let val = west[0];
					west.splice(0, 1);

					const wall = FactoryLogic.createMapWall();
					wall.texture = this.getMatchingWallTexture(tile);
					wall.pointA.x = left;
					wall.pointA.y = val;
					wall.pointB.x = left;
					wall.pointB.y = val + 1;

					while ((west.length > 0) && (west[0] === val + 1)) {
						val = west[0];
						west.splice(0, 1);
						wall.pointB.y += 1;
					}

					walls.push(wall);
				}
			}
		});

		Collections.distinct(
			walls,
			wall => {
				const a = wall.pointA.x + ',' + wall.pointA.y + ',' + wall.pointA.z;
				const b = wall.pointB.x + ',' + wall.pointB.y + ',' + wall.pointB.z;
				return a + '-' + b;
			})
			.forEach(wall => map.items.push(wall));
	}

	// Walls along the edge of the squares a tile covers, where the square beyond isn't on any tile; straight runs are joined into one wall
	private static getShapedTileWalls = (map: TacticalMap, tile: MapTile) => {
		const tiles = map.items.filter(i => i.type === 'tile').filter(t => t.position.z === tile.position.z);
		const onFloor = (x: number, y: number) => tiles.some(t => TacticalMapLogic.tileCoversSquare(t, x, y));
		const own = new Set(TacticalMapLogic.getTileSquares(tile).map(sq => TacticalMapLogic.getSquareKey(sq.x, sq.y)));

		// Each edge as a unit length of wall: 'h' runs along line y from x to x + 1, 'v' along line x from y to y + 1
		const edges: { orientation: 'h' | 'v', x: number, y: number }[] = [];
		TacticalMapLogic.getTileSquares(tile).forEach(sq => {
			const check = (nx: number, ny: number, edge: { orientation: 'h' | 'v', x: number, y: number }) => {
				if (!own.has(TacticalMapLogic.getSquareKey(nx, ny)) && !onFloor(nx, ny)) {
					edges.push(edge);
				}
			};
			check(sq.x, sq.y - 1, { orientation: 'h', x: sq.x, y: sq.y });
			check(sq.x, sq.y + 1, { orientation: 'h', x: sq.x, y: sq.y + 1 });
			check(sq.x - 1, sq.y, { orientation: 'v', x: sq.x, y: sq.y });
			check(sq.x + 1, sq.y, { orientation: 'v', x: sq.x + 1, y: sq.y });
		});

		const line = (e: { orientation: 'h' | 'v', x: number, y: number }) => e.orientation === 'h' ? e.y : e.x;
		const pos = (e: { orientation: 'h' | 'v', x: number, y: number }) => e.orientation === 'h' ? e.x : e.y;
		edges.sort((a, b) => a.orientation.localeCompare(b.orientation) || (line(a) - line(b)) || (pos(a) - pos(b)));

		const walls: MapWall[] = [];
		let run: { edge: { orientation: 'h' | 'v', x: number, y: number }, length: number } | null = null;
		const flush = () => {
			if (run) {
				const wall = FactoryLogic.createMapWall();
				wall.texture = this.getMatchingWallTexture(tile);
				wall.pointA = { x: run.edge.x, y: run.edge.y, z: tile.position.z };
				wall.pointB = run.edge.orientation === 'h'
					? { x: run.edge.x + run.length, y: run.edge.y, z: tile.position.z }
					: { x: run.edge.x, y: run.edge.y + run.length, z: tile.position.z };
				walls.push(wall);
			}
			run = null;
		};
		edges.forEach(e => {
			if (run && (run.edge.orientation === e.orientation) && (line(run.edge) === line(e)) && (pos(run.edge) + run.length === pos(e))) {
				run.length += 1;
			} else {
				flush();
				run = { edge: e, length: 1 };
			}
		});
		flush();

		return walls;
	};

	/**
	 * Hero minis that were put on the map outside any encounter (or for an encounter that has since finished) stand for that
	 * encounter's copy of the hero, if it's in it: so they stay where they are, and their moves count once the fighting starts.
	 * Returns the changed map, or null if no mini changed.
	 */
	static linkHeroMinis = (map: TacticalMap, encounter: Encounter, encounters: Encounter[]): TacticalMap | null => {
		const heroIDs = encounter.heroes.map(h => h.id);
		const isLoose = (mini: MapMini) => !!mini.content
			&& (mini.content.type === 'hero')
			&& heroIDs.includes(mini.content.id)
			&& (mini.content.encounterID !== encounter.id)
			&& !encounters.some(e => (e.id === mini.content!.encounterID) && e.heroes.some(h => h.id === mini.content!.id));
		if (!map.items.some(i => (i.type === 'mini') && isLoose(i))) {
			return null;
		}

		const copy = Utils.copy(map);
		copy.items.forEach(item => {
			if ((item.type === 'mini') && isLoose(item)) {
				item.content!.encounterID = encounter.id;
			}
		});
		return copy;
	};

	/**
	 * The minis for an encounter's heroes and monsters (and those the heroes control) that aren't on the map yet, ready to scatter;
	 * and the groups that should be kept together (the heroes with the monsters they control, and the minions in a squad with their captain),
	 * which take in minis that are already on the map, so the rest of a group can be put near them.
	 */
	static getEncounterScatter = (map: TacticalMap, encounter: Encounter) => {
		const onMap = map.items
			.filter(i => i.type === 'mini')
			.map(mini => mini.content)
			.filter(c => !!c)
			.map(c => c.id);

		const tokens: ScatterToken[] = [];
		const groups: Record<string, string> = {};

		encounter.heroes.forEach(h => {
			groups[h.id] = TacticalMapLogic.PARTY_GROUP;
			h.state.controlledSlots.flatMap(s => s.monsters).forEach(m => groups[m.id] = TacticalMapLogic.PARTY_GROUP);
		});
		encounter.groups.forEach(g => {
			g.slots.forEach(s => {
				if (s.monsters.some(m => m.role.organization === MonsterOrganizationType.Minion)) {
					s.monsters
						.filter(m => m.role.organization === MonsterOrganizationType.Minion)
						.forEach(m => groups[m.id] = 'squad ' + s.id);
					// The squad's captain goes with it
					if (s.state.captainID) {
						groups[s.state.captainID] = 'squad ' + s.id;
					}
				}
			});
		});

		encounter.heroes
			.filter(h => !onMap.includes(h.id))
			.forEach(h => tokens.push({ type: 'hero', encounterID: encounter.id, id: h.id, size: HeroLogic.getSize(h).value, group: groups[h.id] }));
		[ ...encounter.heroes.flatMap(h => h.state.controlledSlots), ...encounter.groups.flatMap(g => g.slots) ]
			.flatMap(s => s.monsters)
			.filter(m => !onMap.includes(m.id))
			.forEach(m => tokens.push({ type: 'monster', encounterID: encounter.id, id: m.id, size: m.size.value, group: groups[m.id] }));

		return { tokens: tokens, groups: groups };
	};

	/**
	 * Puts an encounter's combatants on the map: hero minis already there for its heroes are linked to it and stay where they are,
	 * and everyone not yet on the map is scattered across it.
	 * Returns the changed map, or null if there was nothing to do.
	 */
	static placeEncounter = (map: TacticalMap, encounter: Encounter, encounters: Encounter[]): TacticalMap | null => {
		const linked = TacticalMapLogic.linkHeroMinis(map, encounter, encounters);
		const copy = linked ?? Utils.copy(map);
		const scatter = TacticalMapLogic.getEncounterScatter(copy, encounter);
		if (scatter.tokens.length === 0) {
			return linked;
		}

		TacticalMapLogic.scatterCombatants(copy, scatter.tokens, scatter.groups);
		return copy;
	};

	/**
	 * The heroes from the hero list that minis on a map stand for: those put on it outside any encounter.
	 * Players aren't sent the hero list, so these go to them with the map.
	 */
	static getListHeroes = (map: TacticalMap, encounters: Encounter[], heroes: Hero[]): Hero[] => {
		const ids = map.items
			.filter(i => i.type === 'mini')
			.map(mini => mini.content)
			.filter(c => !!c && (c.type === 'hero'))
			.filter(c => !encounters.some(e => (e.id === c!.encounterID) && e.heroes.some(h => h.id === c!.id)))
			.map(c => c!.id);
		return heroes.filter(h => ids.includes(h.id));
	};
}
