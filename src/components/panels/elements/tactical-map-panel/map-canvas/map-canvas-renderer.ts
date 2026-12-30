import { LightFromLevel, TacticalMapLogic } from '@/logic/tactical-map-logic';
import { MapBoundaries, MapFurniture, MapLight, MapSticker, MapTile, MapWall, MapWallTexture, TacticalMap } from '@/models/tactical-map';
import { drawFurnitureArt, isFlatFurniture } from '@/components/panels/elements/tactical-map-panel/map-canvas/map-furniture-art';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { drawStickerArt } from '@/components/panels/elements/tactical-map-panel/map-canvas/map-sticker-art';

// #region Helpers

interface Point { x: number, y: number }
interface Segment { a: Point, b: Point }
interface RGB { r: number, g: number, b: number }

// Deterministic per-cell noise, so a map always renders the same way
const hash = (x: number, y: number, seed: number) => {
	let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2246822519)) | 0;
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	h ^= h >>> 16;
	return (h >>> 0) / 4294967296;
};

const parseColor = (hex: string): RGB => {
	const clean = hex.replace('#', '');
	return {
		r: parseInt(clean.substring(0, 2), 16) || 0,
		g: parseInt(clean.substring(2, 4), 16) || 0,
		b: parseInt(clean.substring(4, 6), 16) || 0
	};
};

const shade = (c: RGB, factor: number, warmth = 0) => {
	const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
	return `rgb(${clamp((c.r * factor) + warmth)}, ${clamp(c.g * factor)}, ${clamp((c.b * factor) - warmth)})`;
};

const rgba = (c: RGB, alpha: number) => `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha})`;

const rgbaShade = (c: RGB, factor: number, alpha: number) => {
	const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
	return `rgba(${clamp(c.r * factor)}, ${clamp(c.g * factor)}, ${clamp(c.b * factor)}, ${alpha})`;
};

// #endregion

export class MapCanvasRenderer {
	private readonly ctx: CanvasRenderingContext2D;
	private readonly map: TacticalMap;
	private readonly bounds: MapBoundaries;
	private readonly size: number;
	private readonly display: TacticalMapDisplayType;
	private readonly width: number;
	private readonly height: number;
	private readonly detailed: boolean;
	private readonly otherLights: LightFromLevel[];
	private readonly gridHints: boolean;
	// Set where the walls are drawn some other way (standing up, in the 3D view): the floor is painted as it is under them, shadowed where it meets them
	leaveOutWalls = false;
	// For a painting of the floor alone: furniture that stands on it (rather than lying flat) is left out too
	leaveOutStandingFurniture = false;
	// For the tops of walls in the 3D view: the level is as dark as it is, but its own lights don't shine (they're down on the floor, behind the wall)
	leaveOutLights = false;

	constructor(ctx: CanvasRenderingContext2D, map: TacticalMap, bounds: MapBoundaries, size: number, display: TacticalMapDisplayType, otherLights: LightFromLevel[] = [], gridHints = false) {
		this.ctx = ctx;
		this.map = map;
		this.bounds = bounds;
		this.size = size;
		this.display = display;
		this.width = (bounds.maxX - bounds.minX + 1) * size;
		this.height = (bounds.maxY - bounds.minY + 1) * size;
		this.detailed = size >= 16;
		this.otherLights = otherLights;
		this.gridHints = gridHints;
	}

	private px = (x: number) => (x - this.bounds.minX) * this.size;
	private py = (y: number) => (y - this.bounds.minY) * this.size;

	private get tiles() {
		return this.map.items.filter(i => i.type === 'tile').filter(t => (t.content.type === 'texture') || (t.content.type === 'color'));
	}

	private get walls() {
		return this.map.items.filter(i => i.type === 'wall');
	}

	private get furniture() {
		return this.map.items.filter(i => i.type === 'furniture');
	}

	private get lights() {
		return this.map.items.filter(i => i.type === 'light');
	}

	// Lighting is the only thing that animates, so for flickering lights everything beneath it is painted once and cached
	private baseSnapshot: HTMLCanvasElement | null = null;
	private darkBase: HTMLCanvasElement | null = null;
	private frameLayer: { layer: HTMLCanvasElement, lctx: CanvasRenderingContext2D } | null = null;
	private lightGeometry: { light: MapLight, centre: Point, radius: number, polygon: Point[], phase: number }[] | null = null;
	private floorPath: Path2D | null = null;
	// The colour that light from other levels leaves on the floor; it doesn't flicker, so it's painted once
	private bloomFromOtherLevels: HTMLCanvasElement | null = null;

	get hasFlicker() {
		return this.lights.some(l => !!l.flicker);
	}

	render = () => {
		this.paintBase();
		this.drawLighting(0);
	};

	/**
	 * For the 3D view, in place of the map: how brightly lit each part of the level is (white where it's fully lit), tinted by its lights.
	 * What stands on the map is darkened by this, to match the floor it stands on. (Light from other levels is left out.)
	 */
	renderLight = (time = 0) => {
		const ctx = this.ctx;
		ctx.fillStyle = 'white';
		ctx.fillRect(0, 0, this.width, this.height);
		if (!TacticalMapLogic.isLevelDark(this.map)) {
			return;
		}

		// As dark as the darkness painted over the floor
		const level = Math.round(255 * (1 - (this.display === TacticalMapDisplayType.Player ? 0.9 : 0.62)));
		ctx.fillStyle = `rgb(${level}, ${level}, ${level})`;
		ctx.fillRect(0, 0, this.width, this.height);
		this.getLightGeometry().forEach(l => {
			const { light, centre, polygon } = l;
			const flicker = this.getFlicker(light, l.phase, time);
			const radius = l.radius * flicker.radius;
			const c = parseColor(light.color);
			ctx.save();
			ctx.clip(MapCanvasRenderer.polygonPath(polygon));
			let g = ctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, radius);
			g.addColorStop(0, `rgba(255, 255, 255, ${flicker.alpha})`);
			g.addColorStop(0.5, `rgba(255, 255, 255, ${0.6 * flicker.alpha})`);
			g.addColorStop(1, 'rgba(255, 255, 255, 0)');
			ctx.fillStyle = g;
			ctx.fillRect(centre.x - radius, centre.y - radius, radius * 2, radius * 2);
			g = ctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, radius);
			g.addColorStop(0, rgba(c, 0.25));
			g.addColorStop(1, rgba(c, 0));
			ctx.fillStyle = g;
			ctx.fillRect(centre.x - radius, centre.y - radius, radius * 2, radius * 2);
			ctx.restore();
		});
	};

	prepareFrames = () => {
		this.paintBase();
		const canvas = this.ctx.canvas;
		const snapshot = document.createElement('canvas');
		snapshot.width = canvas.width;
		snapshot.height = canvas.height;
		snapshot.getContext('2d')!.drawImage(canvas, 0, 0);
		this.baseSnapshot = snapshot;
	};

	// Seconds since the animation started
	frame = (time: number) => {
		if (!this.baseSnapshot) {
			this.prepareFrames();
		}
		const ctx = this.ctx;
		ctx.save();
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
		ctx.drawImage(this.baseSnapshot!, 0, 0);
		ctx.restore();
		this.drawLighting(time);
	};

	private paintBase = () => {
		const ctx = this.ctx;
		ctx.clearRect(0, 0, this.width, this.height);

		this.tiles.forEach(this.drawFloor);
		if (this.detailed && this.gridHints) {
			this.drawGridEdgeHints();
		}
		this.map.items.filter(i => i.type === 'sticker').forEach(this.drawSticker);
		this.furniture.filter(f => isFlatFurniture(f.kind)).forEach(this.drawFurniture);
		if (!this.leaveOutStandingFurniture) {
			this.furniture.filter(f => !isFlatFurniture(f.kind)).forEach(this.drawFurniture);
		}
		if (this.detailed) {
			this.drawWallOcclusion();
		}
		if (!this.leaveOutWalls) {
			this.walls.forEach(this.drawWall);
		}
	};

	private drawFurniture = (item: MapFurniture) => {
		const ctx = this.ctx;
		const w = item.dimensions.width;
		const h = item.dimensions.height;
		ctx.save();
		ctx.translate(this.px(item.position.x + (w / 2)), this.py(item.position.y + (h / 2)));
		ctx.rotate((item.rotation * Math.PI) / 180);
		ctx.scale(this.size, this.size);
		const quarterTurn = (item.rotation % 180) !== 0;
		drawFurnitureArt(ctx, item.kind, quarterTurn ? h : w, quarterTurn ? w : h, item.seed, item.color);
		ctx.restore();
	};

	private drawSticker = (sticker: MapSticker) => {
		const ctx = this.ctx;
		ctx.save();
		ctx.translate(this.px(sticker.position.x), this.py(sticker.position.y));
		ctx.rotate((sticker.rotation * Math.PI) / 180);
		ctx.scale(sticker.size * this.size, sticker.size * this.size);
		drawStickerArt(ctx, sticker.kind, sticker.seed, sticker.color);
		ctx.restore();
	};

	// #region Floors

	private tilePath = (tile: MapTile) => {
		const x = this.px(tile.position.x);
		const y = this.py(tile.position.y);
		const w = tile.dimensions.width * this.size;
		const h = tile.dimensions.height * this.size;
		const path = new Path2D();
		if (tile.shape && (tile.shape.points.length > 2)) {
			// The outline, straight or curving from point to point
			const points = tile.shape.points;
			const sx = (v: number) => x + (v * this.size);
			const sy = (v: number) => y + (v * this.size);
			const last = points[points.length - 1];
			path.moveTo(sx(last.x), sy(last.y));
			points.forEach(pt => {
				if (pt.control) {
					path.quadraticCurveTo(sx(pt.control.x), sy(pt.control.y), sx(pt.x), sy(pt.y));
				} else {
					path.lineTo(sx(pt.x), sy(pt.y));
				}
			});
			path.closePath();
			return path;
		}
		switch (tile.corners) {
			case 'square':
				path.rect(x, y, w, h);
				break;
			case 'rounded':
				path.roundRect(x, y, w, h, this.size);
				break;
			case 'circle':
				path.ellipse(x + (w / 2), y + (h / 2), w / 2, h / 2, 0, 0, Math.PI * 2);
				break;
		}
		return path;
	};

	/**
	 * Curved and angled shapes are only how things look: the grid decides the rest. So a faint dashed line marks the grid edges
	 * that matter where the drawing doesn't show them: round the squares a shaped tile covers (where the floor doesn't carry on
	 * past them, ignoring any tile underneath, such as the sea under a ship), and along the steps a wall at an angle or curved blocks.
	 */
	private drawGridEdgeHints = () => {
		const allTiles = this.map.items.filter(i => i.type === 'tile');
		const shaped = allTiles.filter(t => !!t.shape);
		const stepped = this.walls.filter(w => TacticalMapLogic.isSteppedWall(w));
		if ((shaped.length === 0) && (stepped.length === 0)) {
			return;
		}

		// Unit grid edges: 'h' along line y from x to x + 1, 'v' along line x from y to y + 1
		const edges = new Set<string>();

		shaped.forEach(tile => {
			const index = allTiles.indexOf(tile);
			const r = { x: tile.position.x, y: tile.position.y, w: tile.dimensions.width, h: tile.dimensions.height };
			// Tiles drawn before this one that it lies on top of don't count as the floor carrying on
			const beside = allTiles.filter((t, n) => {
				if ((t === tile) || (t.position.z !== tile.position.z)) {
					return false;
				}
				const overlaps = (t.position.x < r.x + r.w) && (r.x < t.position.x + t.dimensions.width) && (t.position.y < r.y + r.h) && (r.y < t.position.y + t.dimensions.height);
				return !((n < index) && overlaps);
			});
			const own = new Set(TacticalMapLogic.getTileSquares(tile).map(sq => TacticalMapLogic.getSquareKey(sq.x, sq.y)));
			const carriesOn = (x: number, y: number) => own.has(TacticalMapLogic.getSquareKey(x, y)) || beside.some(t => TacticalMapLogic.tileCoversSquare(t, x, y));
			TacticalMapLogic.getTileSquares(tile).forEach(sq => {
				if (!carriesOn(sq.x, sq.y - 1)) {
					edges.add(`h:${sq.x},${sq.y}`);
				}
				if (!carriesOn(sq.x, sq.y + 1)) {
					edges.add(`h:${sq.x},${sq.y + 1}`);
				}
				if (!carriesOn(sq.x - 1, sq.y)) {
					edges.add(`v:${sq.x},${sq.y}`);
				}
				if (!carriesOn(sq.x + 1, sq.y)) {
					edges.add(`v:${sq.x + 1},${sq.y}`);
				}
			});
		});

		stepped.forEach(wall => {
			TacticalMapLogic.getWallEdges(wall).forEach(e => {
				edges.add(e.a.y === e.b.y ? `h:${Math.min(e.a.x, e.b.x)},${e.a.y}` : `v:${e.a.x},${Math.min(e.a.y, e.b.y)}`);
			});
		});

		const ctx = this.ctx;
		const s = this.size;
		ctx.save();
		ctx.lineWidth = Math.max(1, s * 0.03);
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
		ctx.setLineDash([ s * 0.14, s * 0.1 ]);
		ctx.lineCap = 'butt';
		ctx.beginPath();
		edges.forEach(e => {
			const [ kind, rest ] = e.split(':');
			const [ x, y ] = rest.split(',').map(n => parseInt(n));
			ctx.moveTo(this.px(x), this.py(y));
			ctx.lineTo(kind === 'h' ? this.px(x + 1) : this.px(x), kind === 'h' ? this.py(y) : this.py(y + 1));
		});
		ctx.stroke();
		ctx.restore();
	};

	private drawFloor = (tile: MapTile) => {
		const ctx = this.ctx;
		const path = this.tilePath(tile);

		switch (tile.content.type) {
			case 'color':
				// Flat colour, as tiles have always looked
				ctx.fillStyle = `#${tile.content.color}`;
				ctx.fill(path);
				ctx.lineWidth = 1;
				ctx.strokeStyle = 'rgb(150, 150, 150)';
				ctx.stroke(path);
				return;
			case 'texture':
				break;
			default:
				return;
		}

		const texture = tile.content.texture;
		const base = MapCanvasRenderer.textureColors[texture] || MapCanvasRenderer.textureColors.flagstone;

		ctx.save();
		ctx.clip(path);

		if (!this.detailed) {
			ctx.fillStyle = shade(base, 1);
			ctx.fill(path);
			ctx.restore();
			return;
		}

		switch (texture) {
			case 'wood':
				this.drawFloorboards(tile, path, base);
				break;
			case 'cave':
				this.drawCaveFloor(tile, path, base);
				break;
			case 'water':
				this.drawWater(tile, path, base);
				break;
			case 'dirt':
				this.drawDirt(tile, path, base);
				break;
			case 'mud':
				this.drawMud(tile, path, base);
				break;
			case 'sand':
				this.drawSand(tile, path, base);
				break;
			case 'brick':
				this.drawBrickwork(tile, path, base);
				break;
			case 'lava':
				this.drawLava(tile, path, base);
				break;
			case 'grass':
				this.drawGrass(tile, path, base);
				break;
			case 'undergrowth':
				this.drawUndergrowth(tile, path, base);
				break;
			case 'snow':
				this.drawSnow(tile, path, base);
				break;
			case 'metal':
				this.drawMetalDeck(tile, path, base);
				break;
			case 'cobblestone':
				this.drawCobblestones(tile, path, base);
				break;
			case 'marble':
				this.drawMarble(tile, path, base);
				break;
			case 'ice':
				this.drawIce(tile, path, base);
				break;
			case 'grating':
				this.drawGrating(tile, path, base);
				break;
			case 'gravel':
				this.drawGravel(tile, path, base);
				break;
			case 'acid':
				this.drawAcid(tile, path, base);
				break;
			case 'straw':
				this.drawStraw(tile, path, base);
				break;
			case 'crops':
				this.drawCrops(tile, path, base);
				break;
			case 'chasm':
				this.drawChasm(tile, path, base);
				break;
			default:
				// Grout, then stones
				ctx.fillStyle = shade(base, 0.35);
				ctx.fill(path);
				this.drawFlagstones(tile, base);
				break;
		}

		ctx.restore();
	};

	private static readonly textureColors: Record<string, RGB> = {
		flagstone: { r: 88, g: 78, b: 66 },
		brick: { r: 132, g: 66, b: 48 },
		wood: { r: 116, g: 80, b: 50 },
		cave: { r: 76, g: 70, b: 62 },
		water: { r: 24, g: 58, b: 70 },
		dirt: { r: 104, g: 80, b: 56 },
		mud: { r: 73, g: 59, b: 43 },
		sand: { r: 190, g: 157, b: 91 },
		grass: { r: 66, g: 96, b: 44 },
		undergrowth: { r: 43, g: 65, b: 34 },
		snow: { r: 222, g: 228, b: 236 },
		lava: { r: 88, g: 27, b: 18 },
		metal: { r: 72, g: 78, b: 86 },
		cobblestone: { r: 112, g: 106, b: 98 },
		marble: { r: 222, g: 218, b: 210 },
		ice: { r: 182, g: 214, b: 232 },
		grating: { r: 74, g: 78, b: 84 },
		gravel: { r: 132, g: 124, b: 112 },
		acid: { r: 104, g: 176, b: 40 },
		straw: { r: 198, g: 168, b: 94 },
		crops: { r: 96, g: 72, b: 46 },
		chasm: { r: 92, g: 84, b: 76 }
	};

	// Every cell a tile covers, plus a one-cell margin: features that spill over a cell's edge are
	// drawn by each neighbouring tile too, so single-square tiles (like caverns) join without seams
	private forEachCellWithMargin = (tile: MapTile, fn: (cx: number, cy: number) => void) => {
		for (let cx = tile.position.x - 1; cx <= tile.position.x + tile.dimensions.width; ++cx) {
			for (let cy = tile.position.y - 1; cy <= tile.position.y + tile.dimensions.height; ++cy) {
				fn(cx, cy);
			}
		}
	};

	// Soft blotches of lighter and darker colour, which stop large areas looking flat
	private mottle = (tile: MapTile, color: RGB, o: { count: number, radius: number, spread: number, light: number, range: number, alpha: number, seed: number }) => {
		const ctx = this.ctx;
		const s = this.size;
		this.forEachCellWithMargin(tile, (cx, cy) => {
			for (let i = 0; i < o.count; ++i) {
				const x = this.px(cx) + (hash(cx, cy, o.seed + i) * s);
				const y = this.py(cy) + (hash(cx, cy, o.seed + 10 + i) * s);
				const r = s * (o.radius + (hash(cx, cy, o.seed + 20 + i) * o.spread));
				const f = o.light + (hash(cx, cy, o.seed + 30 + i) * o.range);
				const g = ctx.createRadialGradient(x, y, 0, x, y, r);
				g.addColorStop(0, rgbaShade(color, f, o.alpha));
				g.addColorStop(1, rgbaShade(color, f, 0));
				ctx.fillStyle = g;
				ctx.fillRect(x - r, y - r, r * 2, r * 2);
			}
		});
	};

	// #region Cobbles, marble, ice, grating, gravel, acid, straw and chasm

	// Rounded setts in rough rows, with dark grout between
	private drawCobblestones = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		ctx.fillStyle = shade(base, 0.4);
		ctx.fill(path);
		const per = 3;
		const unit = s / per;
		this.forEachCellWithMargin(tile, (cx, cy) => {
			for (let row = 0; row < per; ++row) {
				const offset = ((cy * per) + row) % 2 === 0 ? 0 : unit / 2;
				for (let col = -1; col < per; ++col) {
					const k = (col * 7) + row;
					const x = this.px(cx) + (col * unit) + offset + (unit / 2) + ((hash(cx, cy, 600 + k) - 0.5) * unit * 0.15);
					const y = this.py(cy) + (row * unit) + (unit / 2) + ((hash(cx, cy, 630 + k) - 0.5) * unit * 0.15);
					const rx = unit * (0.4 + (hash(cx, cy, 660 + k) * 0.06));
					const ry = unit * (0.36 + (hash(cx, cy, 690 + k) * 0.06));
					const bright = 0.8 + (hash(cx, cy, 720 + k) * 0.4);
					const g = ctx.createRadialGradient(x - (rx * 0.35), y - (ry * 0.35), 0, x, y, Math.max(rx, ry));
					g.addColorStop(0, shade(base, bright * 1.2));
					g.addColorStop(1, shade(base, bright * 0.78));
					ctx.fillStyle = g;
					ctx.beginPath();
					ctx.ellipse(x, y, rx, ry, hash(cx, cy, 750 + k) * 0.6, 0, Math.PI * 2);
					ctx.fill();
				}
			}
		});
		this.mottle(tile, base, { count: 2, radius: 0.4, spread: 0.5, light: 0.6, range: 0.4, alpha: 0.25, seed: 780 });
	};

	// Polished chequered marble, with veins that wander across each slab
	private drawMarble = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		const dark = { r: 46, g: 46, b: 54 };
		for (let cx = tile.position.x; cx < tile.position.x + tile.dimensions.width; ++cx) {
			for (let cy = tile.position.y; cy < tile.position.y + tile.dimensions.height; ++cy) {
				const light = ((cx + cy) % 2 + 2) % 2 === 0;
				const c = light ? base : dark;
				const x = this.px(cx);
				const y = this.py(cy);
				const g = ctx.createLinearGradient(x, y, x + s, y + s);
				g.addColorStop(0, shade(c, 1.08));
				g.addColorStop(1, shade(c, 0.92));
				ctx.fillStyle = g;
				ctx.fillRect(x, y, s, s);
				if (this.detailed) {
					ctx.strokeStyle = light ? 'rgba(120, 115, 110, 0.35)' : 'rgba(200, 200, 210, 0.18)';
					ctx.lineWidth = Math.max(0.5, s * 0.01);
					for (let v = 0; v < 2; ++v) {
						ctx.beginPath();
						ctx.moveTo(x + (hash(cx, cy, 800 + v) * s), y);
						ctx.bezierCurveTo(x + (hash(cx, cy, 810 + v) * s), y + (s * 0.33), x + (hash(cx, cy, 820 + v) * s), y + (s * 0.66), x + (hash(cx, cy, 830 + v) * s), y + s);
						ctx.stroke();
					}
				}
				ctx.strokeStyle = 'rgba(20, 20, 24, 0.5)';
				ctx.lineWidth = Math.max(0.5, s * 0.015);
				ctx.strokeRect(x, y, s, s);
			}
		}
		// A sheen across the whole floor
		const x0 = this.px(tile.position.x);
		const y0 = this.py(tile.position.y);
		const sheen = ctx.createLinearGradient(x0, y0, x0 + (tile.dimensions.width * s), y0 + (tile.dimensions.height * s));
		sheen.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
		sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
		sheen.addColorStop(1, 'rgba(255, 255, 255, 0.06)');
		ctx.fillStyle = sheen;
		ctx.fill(path);
	};

	// Smooth, pale ice with cracks and the odd glint
	private drawIce = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		ctx.fillStyle = shade(base, 1);
		ctx.fill(path);
		this.mottle(tile, base, { count: 3, radius: 0.5, spread: 0.6, light: 0.8, range: 0.35, alpha: 0.45, seed: 850 });
		this.mottle(tile, { r: 255, g: 255, b: 255 }, { count: 1, radius: 0.3, spread: 0.4, light: 1, range: 0, alpha: 0.25, seed: 860 });
		ctx.lineWidth = Math.max(0.5, s * 0.012);
		this.forEachCellWithMargin(tile, (cx, cy) => {
			if (hash(cx, cy, 870) > 0.55) {
				return;
			}
			let x = this.px(cx) + (hash(cx, cy, 871) * s);
			let y = this.py(cy) + (hash(cx, cy, 872) * s);
			ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
			ctx.beginPath();
			ctx.moveTo(x, y);
			for (let i = 0; i < 4; ++i) {
				x += (hash(cx, cy, 873 + i) - 0.5) * s * 0.6;
				y += (hash(cx, cy, 878 + i) - 0.5) * s * 0.6;
				ctx.lineTo(x, y);
			}
			ctx.stroke();
			ctx.strokeStyle = 'rgba(70, 120, 160, 0.35)';
			ctx.translate(s * 0.015, s * 0.015);
			ctx.stroke();
			ctx.translate(-s * 0.015, -s * 0.015);
		});
	};

	// An iron grid over darkness
	private drawGrating = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		ctx.fillStyle = 'rgb(10, 10, 12)';
		ctx.fill(path);
		this.mottle(tile, { r: 40, g: 46, b: 40 }, { count: 2, radius: 0.4, spread: 0.4, light: 0.8, range: 0.4, alpha: 0.5, seed: 900 });
		const x0 = this.px(tile.position.x);
		const y0 = this.py(tile.position.y);
		const w = tile.dimensions.width * s;
		const h = tile.dimensions.height * s;
		const bar = Math.max(1, s * 0.05);
		const frame = Math.max(1.5, s * 0.1);
		ctx.fillStyle = shade(base, 1);
		for (let d = 0; d <= w + 0.5; d += s / 4) {
			const f = Math.abs((d / s) - Math.round(d / s)) < 0.01;
			ctx.fillRect(x0 + d - ((f ? frame : bar) / 2), y0, f ? frame : bar, h);
		}
		for (let d = 0; d <= h + 0.5; d += s / 4) {
			const f = Math.abs((d / s) - Math.round(d / s)) < 0.01;
			ctx.fillRect(x0, y0 + d - ((f ? frame : bar) / 2), w, f ? frame : bar);
		}
		// Highlights on the frame, and rust
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
		ctx.lineWidth = Math.max(0.5, s * 0.015);
		for (let d = 0; d <= w + 0.5; d += s) {
			ctx.beginPath();
			ctx.moveTo(x0 + d - (frame / 2), y0);
			ctx.lineTo(x0 + d - (frame / 2), y0 + h);
			ctx.stroke();
		}
		this.mottle(tile, { r: 120, g: 60, b: 30 }, { count: 1, radius: 0.25, spread: 0.3, light: 0.9, range: 0.3, alpha: 0.3, seed: 910 });
	};

	// Loose pebbles of mixed colour
	private drawGravel = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		ctx.fillStyle = shade(base, 0.7);
		ctx.fill(path);
		this.forEachCellWithMargin(tile, (cx, cy) => {
			const count = this.detailed ? 26 : 0;
			for (let i = 0; i < count; ++i) {
				const x = this.px(cx) + (hash(cx, cy, 950 + i) * s);
				const y = this.py(cy) + (hash(cx, cy, 980 + i) * s);
				const r = s * (0.025 + (hash(cx, cy, 1010 + i) * 0.035));
				const f = 0.75 + (hash(cx, cy, 1040 + i) * 0.55);
				ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
				ctx.beginPath();
				ctx.ellipse(x + (r * 0.2), y + (r * 0.3), r, r * 0.8, 0, 0, Math.PI * 2);
				ctx.fill();
				ctx.fillStyle = shade(base, f, (hash(cx, cy, 1070 + i) - 0.5) * 30);
				ctx.beginPath();
				ctx.ellipse(x, y, r, r * 0.8, hash(cx, cy, 1100 + i) * Math.PI, 0, Math.PI * 2);
				ctx.fill();
			}
		});
	};

	// A bubbling, glowing pool of acid or slime
	private drawAcid = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		ctx.fillStyle = shade(base, 0.8);
		ctx.fill(path);
		this.mottle(tile, base, { count: 3, radius: 0.5, spread: 0.6, light: 0.6, range: 0.8, alpha: 0.55, seed: 1150 });
		this.mottle(tile, { r: 220, g: 255, b: 120 }, { count: 1, radius: 0.3, spread: 0.3, light: 1, range: 0, alpha: 0.25, seed: 1160 });
		ctx.lineWidth = Math.max(0.75, s * 0.015);
		this.forEachCellWithMargin(tile, (cx, cy) => {
			for (let i = 0; i < 3; ++i) {
				if (hash(cx, cy, 1170 + i) > 0.6) {
					continue;
				}
				const x = this.px(cx) + (hash(cx, cy, 1180 + i) * s);
				const y = this.py(cy) + (hash(cx, cy, 1190 + i) * s);
				const r = s * (0.03 + (hash(cx, cy, 1200 + i) * 0.06));
				ctx.strokeStyle = 'rgba(230, 255, 170, 0.6)';
				ctx.beginPath();
				ctx.arc(x, y, r, 0, Math.PI * 2);
				ctx.stroke();
				ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
				ctx.beginPath();
				ctx.arc(x - (r * 0.35), y - (r * 0.35), r * 0.25, 0, Math.PI * 2);
				ctx.fill();
			}
		});
	};

	// Strewn straw: short golden strokes, mostly lying one way
	private drawStraw = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		ctx.fillStyle = shade(base, 0.75);
		ctx.fill(path);
		this.mottle(tile, base, { count: 3, radius: 0.4, spread: 0.5, light: 0.6, range: 0.5, alpha: 0.4, seed: 1250 });
		ctx.lineCap = 'round';
		ctx.lineWidth = Math.max(0.75, s * 0.018);
		this.forEachCellWithMargin(tile, (cx, cy) => {
			const lean = hash(cx, cy, 1260) * Math.PI;
			const count = this.detailed ? 22 : 0;
			for (let i = 0; i < count; ++i) {
				const x = this.px(cx) + (hash(cx, cy, 1270 + i) * s);
				const y = this.py(cy) + (hash(cx, cy, 1300 + i) * s);
				const a = lean + ((hash(cx, cy, 1330 + i) - 0.5) * 1.4);
				const l = s * (0.12 + (hash(cx, cy, 1360 + i) * 0.18));
				ctx.strokeStyle = shade(base, 0.85 + (hash(cx, cy, 1390 + i) * 0.5));
				ctx.beginPath();
				ctx.moveTo(x - (Math.cos(a) * l / 2), y - (Math.sin(a) * l / 2));
				ctx.lineTo(x + (Math.cos(a) * l / 2), y + (Math.sin(a) * l / 2));
				ctx.stroke();
			}
		});
		ctx.lineCap = 'butt';
	};

	// A ploughed field: dark furrows running across the map, with a row of leafy plants along each ridge
	private drawCrops = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		ctx.fillStyle = shade(base, 0.85);
		ctx.fill(path);
		this.mottle(tile, base, { count: 3, radius: 0.5, spread: 0.6, light: 0.7, range: 0.4, alpha: 0.35, seed: 1600 });
		const rows = 3;
		this.forEachCellWithMargin(tile, (cx, cy) => {
			for (let r = 0; r < rows; ++r) {
				const y = this.py(cy) + (((r + 0.5) / rows) * s);
				// The furrow beside the ridge
				ctx.fillStyle = rgbaShade(base, 0.55, 0.6);
				ctx.fillRect(this.px(cx), y + (s * 0.07), s, s * 0.09);
				// Plants along the ridge
				const plants = this.detailed ? 4 : 2;
				for (let i = 0; i < plants; ++i) {
					const x = this.px(cx) + (((i + 0.5) / plants) * s) + ((hash(cx, cy, 1610 + (r * 10) + i) - 0.5) * s * 0.08);
					const size = s * (0.07 + (hash(cx, cy, 1650 + (r * 10) + i) * 0.04));
					const green = 0.85 + (hash(cx, cy, 1690 + (r * 10) + i) * 0.4);
					ctx.fillStyle = `rgb(${Math.round(70 * green)}, ${Math.round(118 * green)}, ${Math.round(40 * green)})`;
					ctx.beginPath();
					ctx.arc(x, y, size, 0, Math.PI * 2);
					ctx.fill();
					if (this.detailed) {
						ctx.fillStyle = 'rgba(150, 200, 90, 0.5)';
						ctx.beginPath();
						ctx.arc(x - (size * 0.3), y - (size * 0.3), size * 0.45, 0, Math.PI * 2);
						ctx.fill();
					}
				}
			}
		});
	};

	// A drop into darkness, with a broken rocky lip around its edge
	private drawChasm = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		ctx.fillStyle = 'rgb(6, 5, 8)';
		ctx.fill(path);
		this.mottle(tile, { r: 40, g: 34, b: 50 }, { count: 2, radius: 0.5, spread: 0.6, light: 0.6, range: 0.6, alpha: 0.35, seed: 1450 });
		// Depth: the walls of the drop fade from the rim into the dark
		ctx.save();
		ctx.lineWidth = s * 0.9;
		ctx.strokeStyle = rgbaShade(base, 0.45, 0.5);
		ctx.shadowColor = 'rgba(0, 0, 0, 1)';
		ctx.shadowBlur = s * 0.4;
		ctx.stroke(path);
		ctx.restore();
		// The lip: broken rocks along each edge
		if ((tile.corners === 'square') && !tile.shape) {
			const x0 = tile.position.x;
			const y0 = tile.position.y;
			const x1 = x0 + tile.dimensions.width;
			const y1 = y0 + tile.dimensions.height;
			const rock = (x: number, y: number, r: number, k: number) => {
				ctx.fillStyle = shade(base, 0.75 + (hash(Math.round(x * 4), Math.round(y * 4), 1470 + k) * 0.4));
				ctx.beginPath();
				for (let n = 0; n < 6; ++n) {
					const a = (n / 6) * Math.PI * 2;
					const rad = r * (0.7 + (hash(Math.round(x * 4), Math.round(y * 4), 1480 + n) * 0.5));
					ctx.lineTo(this.px(x) + (Math.cos(a) * rad), this.py(y) + (Math.sin(a) * rad));
				}
				ctx.closePath();
				ctx.fill();
			};
			for (let x = x0; x < x1; x += 0.25) {
				rock(x, y0, s * 0.12, 0);
				rock(x, y1, s * 0.12, 1);
			}
			for (let y = y0; y < y1; y += 0.25) {
				rock(x0, y, s * 0.12, 2);
				rock(x1, y, s * 0.12, 3);
			}
		} else {
			ctx.lineWidth = s * 0.2;
			ctx.strokeStyle = shade(base, 0.9);
			ctx.stroke(path);
		}
	};

	// #endregion

	// #region Sand, mud, brick and lava

	private drawSand = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		ctx.fillStyle = shade(base, 1);
		ctx.fill(path);
		this.mottle(tile, base, { count: 3, radius: 0.3, spread: 0.45, light: 0.82, range: 0.35, alpha: 0.28, seed: 400 });

		ctx.lineWidth = Math.max(0.75, s * 0.012);
		this.forEachCellWithMargin(tile, (cx, cy) => {
			for (let i = 0; i < 4; ++i) {
				const x = this.px(cx) + (hash(cx, cy, 410 + i) * s);
				const y = this.py(cy) + (hash(cx, cy, 420 + i) * s);
				const length = s * (0.18 + (hash(cx, cy, 430 + i) * 0.2));
				ctx.strokeStyle = `rgba(255, 232, 175, ${0.12 + (hash(cx, cy, 440 + i) * 0.12)})`;
				ctx.beginPath();
				ctx.moveTo(x, y);
				ctx.quadraticCurveTo(x + (length / 2), y - (s * 0.025), x + length, y);
				ctx.stroke();
			}
		});
	};

	private drawMud = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		ctx.fillStyle = shade(base, 1);
		ctx.fill(path);
		this.mottle(tile, base, { count: 4, radius: 0.4, spread: 0.55, light: 0.55, range: 0.35, alpha: 0.48, seed: 450 });

		this.forEachCellWithMargin(tile, (cx, cy) => {
			const count = 1 + ((hash(cx, cy, 460) * 3) | 0);
			for (let i = 0; i < count; ++i) {
				const x = this.px(cx) + (hash(cx, cy, 461 + i) * s);
				const y = this.py(cy) + (hash(cx, cy, 466 + i) * s);
				const rx = s * (0.08 + (hash(cx, cy, 471 + i) * 0.12));
				const ry = rx * (0.35 + (hash(cx, cy, 476 + i) * 0.3));
				ctx.fillStyle = rgbaShade({ r: 31, g: 35, b: 27 }, 0.9, 0.38);
				ctx.beginPath();
				ctx.ellipse(x, y, rx, ry, hash(cx, cy, 481 + i) * Math.PI, 0, Math.PI * 2);
				ctx.fill();
			}
		});
	};

	private drawBrickwork = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		const brickWidth = s / 2;
		const brickHeight = s / 4;
		const gap = Math.max(1, s * 0.02);
		ctx.fillStyle = shade(base, 0.38);
		ctx.fill(path);

		const firstRow = tile.position.y * 4;
		const lastRow = (tile.position.y + tile.dimensions.height) * 4;
		for (let row = firstRow; row < lastRow; ++row) {
			const rowOffset = (((row % 2) + 2) % 2) / 2;
			const firstBrick = Math.floor((tile.position.x * 2) - rowOffset) - 1;
			const lastBrick = Math.ceil(((tile.position.x + tile.dimensions.width) * 2) - rowOffset) + 1;
			for (let brick = firstBrick; brick < lastBrick; ++brick) {
				const x = this.px(0) + ((brick + rowOffset) * brickWidth);
				const y = this.py(0) + (row * brickHeight);
				const bright = 0.82 + (hash(brick, row, 490) * 0.34);
				ctx.fillStyle = shade(base, bright, hash(brick, row, 491) * 8);
				ctx.fillRect(x + (gap / 2), y + (gap / 2), brickWidth - gap, brickHeight - gap);
				ctx.strokeStyle = 'rgba(255, 205, 170, 0.12)';
				ctx.lineWidth = Math.max(0.5, s * 0.012);
				ctx.beginPath();
				ctx.moveTo(x + gap, y + gap);
				ctx.lineTo(x + brickWidth - gap, y + gap);
				ctx.stroke();
			}
		}
	};

	private drawLava = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		ctx.fillStyle = shade(base, 1);
		ctx.fill(path);
		this.mottle(tile, base, { count: 3, radius: 0.35, spread: 0.5, light: 0.55, range: 0.5, alpha: 0.42, seed: 500 });

		this.forEachCellWithMargin(tile, (cx, cy) => {
			const count = 1 + ((hash(cx, cy, 510) * 2) | 0);
			for (let i = 0; i < count; ++i) {
				let x = this.px(cx) + (hash(cx, cy, 511 + i) * s);
				let y = this.py(cy) + (hash(cx, cy, 516 + i) * s);
				ctx.save();
				ctx.lineCap = 'round';
				ctx.lineJoin = 'round';
				ctx.shadowColor = 'rgba(255, 80, 0, 0.8)';
				ctx.shadowBlur = s * 0.12;
				ctx.strokeStyle = 'rgba(255, 92, 12, 0.9)';
				ctx.lineWidth = Math.max(1.5, s * 0.075);
				ctx.beginPath();
				ctx.moveTo(x, y);
				for (let step = 0; step < 4; ++step) {
					x += (hash(cx, cy, 521 + (i * 8) + step) - 0.5) * s * 0.42;
					y += (hash(cx, cy, 522 + (i * 8) + step) - 0.5) * s * 0.42;
					ctx.lineTo(x, y);
				}
				ctx.stroke();
				ctx.shadowBlur = 0;
				ctx.strokeStyle = 'rgba(255, 204, 65, 0.9)';
				ctx.lineWidth = Math.max(0.75, s * 0.025);
				ctx.stroke();
				ctx.restore();
			}
		});
	};

	// #endregion

	private drawUndergrowth = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		ctx.fillStyle = shade(base, 0.85);
		ctx.fill(path);
		this.mottle(tile, base, { count: 4, radius: 0.4, spread: 0.6, light: 0.65, range: 0.55, alpha: 0.55, seed: 550 });
		this.mottle(tile, { r: 111, g: 91, b: 50 }, { count: 2, radius: 0.2, spread: 0.35, light: 0.75, range: 0.4, alpha: 0.3, seed: 590 });

		this.forEachCellWithMargin(tile, (cx, cy) => {
			const clumps = 2 + ((hash(cx, cy, 600) * 3) | 0);
			for (let i = 0; i < clumps; ++i) {
				const x = this.px(cx) + (hash(cx, cy, 601 + i) * s);
				const y = this.py(cy) + (hash(cx, cy, 606 + i) * s);
				const heading = hash(cx, cy, 611 + i) * Math.PI * 2;
				const fronds = 3 + ((hash(cx, cy, 616 + i) * 3) | 0);

				for (let frond = 0; frond < fronds; ++frond) {
					const angle = heading + ((frond - (fronds / 2)) * 0.35);
					const length = s * (0.18 + (hash(cx, cy, 621 + i + frond) * 0.16));
					const endX = x + (Math.cos(angle) * length);
					const endY = y + (Math.sin(angle) * length);
					ctx.lineWidth = Math.max(0.75, s * 0.018);
					ctx.strokeStyle = shade({ r: 89, g: 112, b: 49 }, 0.7 + (hash(cx, cy, 630 + frond) * 0.45));
					ctx.beginPath();
					ctx.moveTo(x, y);
					ctx.lineTo(endX, endY);
					ctx.stroke();

					for (let pair = 1; pair <= 3; ++pair) {
						const t = pair / 4;
						const stemX = x + ((endX - x) * t);
						const stemY = y + ((endY - y) * t);
						for (const side of [ -1, 1 ]) {
							const leafAngle = angle + (side * 0.75);
							const leafLength = s * (0.07 + (hash(cx, cy, 640 + (i * 12) + (frond * 6) + pair) * 0.05));
							ctx.fillStyle = shade({ r: 70, g: 102, b: 39 }, 0.65 + (hash(cx, cy, 650 + (i * 12) + (frond * 6) + pair) * 0.55));
							ctx.beginPath();
							ctx.ellipse(
								stemX + (Math.cos(leafAngle) * leafLength / 2),
								stemY + (Math.sin(leafAngle) * leafLength / 2),
								leafLength / 2,
								Math.max(1, s * 0.025),
								leafAngle,
								0,
								Math.PI * 2
							);
							ctx.fill();
						}
					}
				}
			}
		});
	};

	// #region Floorboards

	// Planks a third of a square wide, running east-west with staggered joints
	private drawFloorboards = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		const boardH = s / 3;
		const unit = s / 2;
		const chunkUnits = 16;
		const gap = Math.max(1, s * 0.025);

		// The gaps between boards
		ctx.fillStyle = shade(base, 0.3);
		ctx.fill(path);

		const rowStart = tile.position.y * 3;
		const rowEnd = (tile.position.y + tile.dimensions.height) * 3;
		for (let row = rowStart; row < rowEnd; ++row) {
			const offset = (hash(row, 0, 60) * 8) | 0;
			const firstChunk = Math.floor(((tile.position.x * 2) - offset) / chunkUnits) - 1;
			const lastChunk = Math.ceil((((tile.position.x + tile.dimensions.width) * 2) - offset) / chunkUnits);
			for (let chunk = firstChunk; chunk <= lastChunk; ++chunk) {
				let u = 0;
				let i = 0;
				while (u < chunkUnits) {
					const length = Math.min(chunkUnits - u, 3 + ((hash(row, (chunk * 16) + i, 61) * 6) | 0));
					const ux = (chunk * chunkUnits) + offset + u;
					const x = this.px(0) + (ux * unit) + (gap / 2);
					const y = this.py(0) + (row * boardH) + (gap / 2);
					const w = (length * unit) - gap;
					const h = boardH - gap;
					this.drawPlank(x, y, w, h, base, row, ux);
					u += length;
					i += 1;
				}
			}
		}
	};

	private drawPlank = (x: number, y: number, w: number, h: number, base: RGB, row: number, ux: number) => {
		const ctx = this.ctx;
		const s = this.size;
		const bright = 0.8 + (hash(row, ux, 62) * 0.4);
		const warm = (hash(row, ux, 63) - 0.3) * 14;

		const g = ctx.createLinearGradient(0, y, 0, y + h);
		g.addColorStop(0, shade(base, bright * 1.1, warm));
		g.addColorStop(1, shade(base, bright * 0.88, warm));
		ctx.fillStyle = g;
		ctx.fillRect(x, y, w, h);

		// Grain: faint wavy lines along the plank
		ctx.save();
		ctx.beginPath();
		ctx.rect(x, y, w, h);
		ctx.clip();
		ctx.lineWidth = Math.max(0.5, s * 0.01);
		const lines = 4;
		for (let i = 0; i < lines; ++i) {
			const ly = y + (h * (i + 0.5 + ((hash(row, ux + i, 64) - 0.5) * 0.6)) / lines);
			const phase = hash(row, ux + i, 65) * Math.PI * 2;
			const amp = h * 0.06;
			ctx.strokeStyle = hash(row, ux + i, 66) > 0.5 ? 'rgba(0, 0, 0, 0.16)' : 'rgba(255, 220, 180, 0.06)';
			ctx.beginPath();
			for (let px = x; px <= x + w; px += Math.max(2, s * 0.08)) {
				const py = ly + (Math.sin((px / (s * 0.7)) + phase) * amp);
				if (px === x) {
					ctx.moveTo(px, py);
				} else {
					ctx.lineTo(px, py);
				}
			}
			ctx.stroke();
		}

		// The occasional knot
		if (hash(row, ux, 67) > 0.75) {
			const kx = x + (w * (0.2 + (hash(row, ux, 68) * 0.6)));
			const ky = y + (h / 2);
			ctx.fillStyle = 'rgba(40, 20, 8, 0.35)';
			ctx.beginPath();
			ctx.ellipse(kx, ky, h * 0.32, h * 0.18, 0, 0, Math.PI * 2);
			ctx.fill();
			ctx.strokeStyle = 'rgba(40, 20, 8, 0.25)';
			ctx.beginPath();
			ctx.ellipse(kx, ky, h * 0.5, h * 0.3, 0, 0, Math.PI * 2);
			ctx.stroke();
		}
		ctx.restore();

		// Nails at each end
		ctx.fillStyle = 'rgba(20, 14, 10, 0.6)';
		const nail = Math.max(0.75, s * 0.016);
		[ x + (s * 0.08), x + w - (s * 0.08) ].forEach(nx => {
			ctx.beginPath();
			ctx.arc(nx, y + (h / 2), nail, 0, Math.PI * 2);
			ctx.fill();
		});
	};

	// #endregion

	// #region Cave floor

	// Uneven rock: mottled shading, a few raised slabs, gravel and cracks
	private drawCaveFloor = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;

		ctx.fillStyle = shade(base, 0.95);
		ctx.fill(path);

		this.mottle(tile, base, { count: 3, radius: 0.35, spread: 0.5, light: 0.7, range: 0.55, alpha: 0.55, seed: 70 });

		// Raised slabs of rock
		this.forEachCellWithMargin(tile, (cx, cy) => {
			if (hash(cx, cy, 110) > 0.55) {
				return;
			}
			const x = this.px(cx) + (s * (0.2 + (hash(cx, cy, 111) * 0.6)));
			const y = this.py(cy) + (s * (0.2 + (hash(cx, cy, 112) * 0.6)));
			const r = s * (0.18 + (hash(cx, cy, 113) * 0.22));
			const points = 6 + ((hash(cx, cy, 114) * 3) | 0);
			const slab = new Path2D();
			for (let i = 0; i < points; ++i) {
				const a = ((i / points) * Math.PI * 2) + (hash(cx, cy, 115 + i) * 0.5);
				const d = r * (0.65 + (hash(cx, cy, 125 + i) * 0.5));
				const px = x + (Math.cos(a) * d);
				const py = y + (Math.sin(a) * d * 0.8);
				if (i === 0) {
					slab.moveTo(px, py);
				} else {
					slab.lineTo(px, py);
				}
			}
			slab.closePath();

			ctx.save();
			ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
			ctx.shadowBlur = s * 0.08;
			ctx.shadowOffsetY = s * 0.03;
			const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
			const f = 0.9 + (hash(cx, cy, 135) * 0.3);
			g.addColorStop(0, shade(base, f * 1.15));
			g.addColorStop(1, shade(base, f * 0.85));
			ctx.fillStyle = g;
			ctx.fill(slab);
			ctx.restore();
			ctx.lineWidth = Math.max(0.5, s * 0.012);
			ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
			ctx.stroke(slab);
		});

		// Gravel
		this.forEachCellWithMargin(tile, (cx, cy) => {
			const count = 5 + ((hash(cx, cy, 140) * 6) | 0);
			for (let i = 0; i < count; ++i) {
				const x = this.px(cx) + (hash(cx * 13 + i, cy, 141) * s);
				const y = this.py(cy) + (hash(cx, cy * 13 + i, 142) * s);
				const r = Math.max(0.6, s * (0.012 + (hash(i, cx, cy + 143) * 0.025)));
				ctx.fillStyle = hash(i, cy, cx + 144) > 0.5 ? 'rgba(0, 0, 0, 0.3)' : 'rgba(255, 240, 220, 0.08)';
				ctx.beginPath();
				ctx.arc(x, y, r, 0, Math.PI * 2);
				ctx.fill();
			}
		});

		// Cracks
		this.forEachCellWithMargin(tile, (cx, cy) => {
			if (hash(cx, cy, 150) > 0.2) {
				return;
			}
			ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
			ctx.lineWidth = Math.max(0.75, s * 0.015);
			ctx.beginPath();
			let x = this.px(cx) + (hash(cx, cy, 151) * s);
			let y = this.py(cy) + (hash(cx, cy, 152) * s);
			ctx.moveTo(x, y);
			for (let i = 0; i < 5; ++i) {
				x += (hash(cx, cy, 153 + i) - 0.5) * s * 0.5;
				y += (hash(cx, cy, 160 + i) - 0.5) * s * 0.5;
				ctx.lineTo(x, y);
			}
			ctx.stroke();
		});
	};

	// #endregion

	// #region Dirt

	// Packed earth: mottled, with pebbles, darker clods and the odd root or twig
	private drawDirt = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;

		ctx.fillStyle = shade(base, 1);
		ctx.fill(path);
		this.mottle(tile, base, { count: 3, radius: 0.4, spread: 0.6, light: 0.75, range: 0.5, alpha: 0.5, seed: 300 });

		// Clods
		this.forEachCellWithMargin(tile, (cx, cy) => {
			const count = (hash(cx, cy, 340) * 3) | 0;
			for (let i = 0; i < count; ++i) {
				const x = this.px(cx) + (hash(cx, cy, 341 + i) * s);
				const y = this.py(cy) + (hash(cx, cy, 346 + i) * s);
				const r = s * (0.03 + (hash(cx, cy, 351 + i) * 0.04));
				ctx.fillStyle = rgbaShade(base, 0.65, 0.3);
				ctx.beginPath();
				ctx.ellipse(x, y, r * 1.3, r, hash(cx, cy, 356 + i) * Math.PI, 0, Math.PI * 2);
				ctx.fill();
			}
		});

		// Pebbles, with a lit top edge
		this.forEachCellWithMargin(tile, (cx, cy) => {
			const count = 6 + ((hash(cx, cy, 360) * 8) | 0);
			for (let i = 0; i < count; ++i) {
				const x = this.px(cx) + (hash(cx * 17 + i, cy, 361) * s);
				const y = this.py(cy) + (hash(cx, cy * 17 + i, 362) * s);
				const r = Math.max(0.6, s * (0.01 + (hash(i, cx, cy + 363) * 0.025)));
				ctx.fillStyle = shade({ r: 130, g: 120, b: 108 }, 0.7 + (hash(i, cy, cx + 364) * 0.5));
				ctx.beginPath();
				ctx.arc(x, y, r, 0, Math.PI * 2);
				ctx.fill();
				ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
				ctx.beginPath();
				ctx.arc(x + (r * 0.3), y + (r * 0.4), r * 0.8, 0, Math.PI);
				ctx.fill();
			}
		});

		// Twigs
		ctx.lineCap = 'round';
		this.forEachCellWithMargin(tile, (cx, cy) => {
			if (hash(cx, cy, 370) > 0.25) {
				return;
			}
			const x = this.px(cx) + (hash(cx, cy, 371) * s);
			const y = this.py(cy) + (hash(cx, cy, 372) * s);
			const a = hash(cx, cy, 373) * Math.PI;
			const len = s * (0.15 + (hash(cx, cy, 374) * 0.2));
			ctx.strokeStyle = 'rgba(50, 32, 18, 0.7)';
			ctx.lineWidth = Math.max(0.75, s * 0.02);
			ctx.beginPath();
			ctx.moveTo(x, y);
			ctx.lineTo(x + (Math.cos(a) * len), y + (Math.sin(a) * len));
			ctx.moveTo(x + (Math.cos(a) * len * 0.5), y + (Math.sin(a) * len * 0.5));
			ctx.lineTo(x + (Math.cos(a + 0.6) * len * 0.8), y + (Math.sin(a + 0.6) * len * 0.8));
			ctx.stroke();
		});
		ctx.lineCap = 'butt';
	};

	// #endregion

	// #region Grass

	// Meadow and undergrowth: patchy greens, many short blades, leafy clumps and the odd flower
	private drawGrass = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;

		ctx.fillStyle = shade(base, 0.85);
		ctx.fill(path);
		this.mottle(tile, base, { count: 3, radius: 0.4, spread: 0.6, light: 0.7, range: 0.6, alpha: 0.6, seed: 400 });
		// Dry, yellower patches
		this.mottle(tile, { r: 130, g: 128, b: 60 }, { count: 1, radius: 0.3, spread: 0.6, light: 0.8, range: 0.3, alpha: 0.35, seed: 440 });

		// Blades
		ctx.lineCap = 'round';
		ctx.lineWidth = Math.max(0.75, s * 0.016);
		this.forEachCellWithMargin(tile, (cx, cy) => {
			const count = 60;
			for (let i = 0; i < count; ++i) {
				const x = this.px(cx) + (hash(cx * 41 + i, cy, 450) * s);
				const y = this.py(cy) + (hash(cx, cy * 41 + i, 451) * s);
				const len = s * (0.04 + (hash(i, cx, cy + 452) * 0.07));
				const a = (-Math.PI / 2) + ((hash(i, cy, cx + 453) - 0.5) * 1.2);
				const f = 0.55 + (hash(i, cx + cy, 454) * 0.6);
				ctx.strokeStyle = shade({ r: 90, g: 128, b: 56 }, f);
				ctx.beginPath();
				ctx.moveTo(x, y);
				ctx.lineTo(x + (Math.cos(a) * len), y + (Math.sin(a) * len));
				ctx.stroke();
			}
		});
		ctx.lineCap = 'butt';

		// Leafy clumps of undergrowth
		this.forEachCellWithMargin(tile, (cx, cy) => {
			if (hash(cx, cy, 460) > 0.35) {
				return;
			}
			const x = this.px(cx) + (hash(cx, cy, 461) * s);
			const y = this.py(cy) + (hash(cx, cy, 462) * s);
			const leaves = 6 + ((hash(cx, cy, 463) * 5) | 0);
			const r = s * (0.12 + (hash(cx, cy, 464) * 0.12));
			ctx.save();
			ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
			ctx.shadowBlur = s * 0.06;
			ctx.shadowOffsetY = s * 0.02;
			for (let i = 0; i < leaves; ++i) {
				const a = (i / leaves) * Math.PI * 2;
				const d = r * (0.3 + (hash(cx, cy, 465 + i) * 0.5));
				ctx.fillStyle = shade({ r: 52, g: 84, b: 36 }, 0.8 + (hash(cx, cy, 480 + i) * 0.5));
				ctx.beginPath();
				ctx.ellipse(x + (Math.cos(a) * d), y + (Math.sin(a) * d), r * 0.45, r * 0.22, a, 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.restore();
		});

		// Flowers
		this.forEachCellWithMargin(tile, (cx, cy) => {
			if (hash(cx, cy, 490) > 0.15) {
				return;
			}
			const colors = [ '#e8d36a', '#f2f2f2', '#c98ad6', '#e57b6a' ];
			const color = colors[(hash(cx, cy, 491) * colors.length) | 0];
			const count = 2 + ((hash(cx, cy, 492) * 3) | 0);
			for (let i = 0; i < count; ++i) {
				const x = this.px(cx) + (hash(cx, cy, 493 + i) * s);
				const y = this.py(cy) + (hash(cx, cy, 497 + i) * s);
				ctx.fillStyle = color;
				ctx.beginPath();
				ctx.arc(x, y, Math.max(0.75, s * 0.02), 0, Math.PI * 2);
				ctx.fill();
			}
		});
	};

	// #endregion

	// #region Snow

	// Snow with soft blue drifts and sparkle, and the occasional patch of ice
	private drawSnow = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;

		ctx.fillStyle = shade(base, 1);
		ctx.fill(path);

		// Drifts: cool shadows and bright crests
		this.mottle(tile, { r: 178, g: 194, b: 218 }, { count: 2, radius: 0.3, spread: 0.4, light: 0.95, range: 0.1, alpha: 0.22, seed: 500 });
		this.mottle(tile, { r: 250, g: 252, b: 255 }, { count: 2, radius: 0.3, spread: 0.4, light: 1, range: 0, alpha: 0.4, seed: 540 });

		// Ice
		this.forEachCellWithMargin(tile, (cx, cy) => {
			if (hash(cx, cy, 580) > 0.12) {
				return;
			}
			const x = this.px(cx) + (hash(cx, cy, 581) * s);
			const y = this.py(cy) + (hash(cx, cy, 582) * s);
			const r = s * (0.35 + (hash(cx, cy, 583) * 0.4));
			const points = 8;
			const ice = new Path2D();
			for (let i = 0; i < points; ++i) {
				const a = (i / points) * Math.PI * 2;
				const d = r * (0.6 + (hash(cx, cy, 584 + i) * 0.5));
				const px = x + (Math.cos(a) * d);
				const py = y + (Math.sin(a) * d * 0.7);
				if (i === 0) {
					ice.moveTo(px, py);
				} else {
					ice.lineTo(px, py);
				}
			}
			ice.closePath();
			const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
			g.addColorStop(0, 'rgba(200, 230, 245, 0.9)');
			g.addColorStop(1, 'rgba(150, 195, 225, 0.9)');
			ctx.fillStyle = g;
			ctx.fill(ice);
			ctx.lineWidth = Math.max(0.75, s * 0.015);
			ctx.strokeStyle = 'rgba(120, 160, 190, 0.6)';
			ctx.stroke(ice);
			// Glare streaks
			ctx.save();
			ctx.clip(ice);
			ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
			ctx.lineWidth = Math.max(1, s * 0.025);
			ctx.beginPath();
			ctx.moveTo(x - (r * 0.6), y + (r * 0.2));
			ctx.lineTo(x + (r * 0.1), y - (r * 0.5));
			ctx.moveTo(x - (r * 0.2), y + (r * 0.4));
			ctx.lineTo(x + (r * 0.3), y - (r * 0.1));
			ctx.stroke();
			ctx.restore();
		});

		// Sparkle and footprints of grit
		this.forEachCellWithMargin(tile, (cx, cy) => {
			for (let i = 0; i < 10; ++i) {
				const x = this.px(cx) + (hash(cx * 23 + i, cy, 600) * s);
				const y = this.py(cy) + (hash(cx, cy * 23 + i, 601) * s);
				const bright = hash(i, cx, cy + 602) > 0.3;
				ctx.fillStyle = bright ? 'rgba(255, 255, 255, 0.9)' : 'rgba(110, 120, 140, 0.25)';
				ctx.beginPath();
				ctx.arc(x, y, Math.max(0.5, s * (bright ? 0.008 : 0.012)), 0, Math.PI * 2);
				ctx.fill();
			}
		});
	};

	// #endregion

	// #region Metal

	// Futuristic deck plating: one plate per square, brushed, bevelled and riveted, with the odd vent grille
	private drawMetalDeck = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;
		const gap = Math.max(1, s * 0.03);

		// Seams
		ctx.fillStyle = '#16181c';
		ctx.fill(path);

		for (let cx = tile.position.x; cx < tile.position.x + tile.dimensions.width; ++cx) {
			for (let cy = tile.position.y; cy < tile.position.y + tile.dimensions.height; ++cy) {
				const x = this.px(cx) + (gap / 2);
				const y = this.py(cy) + (gap / 2);
				const w = s - gap;
				const h = s - gap;
				const f = 0.9 + (hash(cx, cy, 700) * 0.2);

				// Plate, lit from the top-left
				const g = ctx.createLinearGradient(x, y, x + w, y + h);
				g.addColorStop(0, shade(base, f * 1.2));
				g.addColorStop(1, shade(base, f * 0.85));
				ctx.fillStyle = g;
				ctx.beginPath();
				ctx.roundRect(x, y, w, h, s * 0.04);
				ctx.fill();

				// Brushed finish
				ctx.save();
				ctx.beginPath();
				ctx.rect(x, y, w, h);
				ctx.clip();
				ctx.lineWidth = Math.max(0.5, s * 0.006);
				const vertical = hash(cx, cy, 701) > 0.5;
				for (let i = 0; i < 14; ++i) {
					const d = hash(cx, cy, 702 + i) * (vertical ? w : h);
					ctx.strokeStyle = hash(cx, cy, 720 + i) > 0.5 ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.08)';
					ctx.beginPath();
					if (vertical) {
						ctx.moveTo(x + d, y);
						ctx.lineTo(x + d, y + h);
					} else {
						ctx.moveTo(x, y + d);
						ctx.lineTo(x + w, y + d);
					}
					ctx.stroke();
				}
				ctx.restore();

				// Bevel
				const edge = Math.max(1, s * 0.02);
				ctx.lineWidth = edge;
				ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
				ctx.beginPath();
				ctx.moveTo(x + edge, y + (edge / 2));
				ctx.lineTo(x + w - edge, y + (edge / 2));
				ctx.moveTo(x + (edge / 2), y + edge);
				ctx.lineTo(x + (edge / 2), y + h - edge);
				ctx.stroke();
				ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
				ctx.beginPath();
				ctx.moveTo(x + edge, y + h - (edge / 2));
				ctx.lineTo(x + w - edge, y + h - (edge / 2));
				ctx.moveTo(x + w - (edge / 2), y + edge);
				ctx.lineTo(x + w - (edge / 2), y + h - edge);
				ctx.stroke();

				const kind = hash(cx, cy, 740);
				if (kind < 0.12) {
					// Vent grille
					const vx = x + (w * 0.2);
					const vy = y + (h * 0.2);
					const vw = w * 0.6;
					const vh = h * 0.6;
					ctx.fillStyle = '#0e1013';
					ctx.fillRect(vx, vy, vw, vh);
					ctx.fillStyle = shade(base, 0.95);
					const slats = 6;
					for (let i = 0; i < slats; ++i) {
						ctx.fillRect(vx, vy + ((vh / slats) * i) + (vh / slats * 0.55), vw, vh / slats * 0.35);
					}
					ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
					ctx.lineWidth = Math.max(1, s * 0.015);
					ctx.strokeRect(vx, vy, vw, vh);
				} else if (kind < 0.2) {
					// Hazard stripe along one edge
					const sh = h * 0.12;
					ctx.save();
					ctx.beginPath();
					ctx.rect(x, y + h - sh - (h * 0.06), w, sh);
					ctx.clip();
					ctx.fillStyle = '#c9a227';
					ctx.fillRect(x, y + h - sh - (h * 0.06), w, sh);
					ctx.strokeStyle = '#1c1c1c';
					ctx.lineWidth = sh * 0.6;
					ctx.beginPath();
					for (let d = -sh; d < w + sh; d += sh * 1.6) {
						ctx.moveTo(x + d, y + h - (h * 0.06));
						ctx.lineTo(x + d + sh, y + h - sh - (h * 0.06));
					}
					ctx.stroke();
					ctx.restore();
				}

				// Rivets in the corners
				const inset = s * 0.09;
				const rr = Math.max(0.75, s * 0.022);
				[ [ x + inset, y + inset ], [ x + w - inset, y + inset ], [ x + inset, y + h - inset ], [ x + w - inset, y + h - inset ] ].forEach(([ rx, ry ]) => {
					const rg = ctx.createRadialGradient(rx - (rr * 0.3), ry - (rr * 0.3), 0, rx, ry, rr);
					rg.addColorStop(0, '#c4cad2');
					rg.addColorStop(1, '#3a3f46');
					ctx.fillStyle = rg;
					ctx.beginPath();
					ctx.arc(rx, ry, rr, 0, Math.PI * 2);
					ctx.fill();
				});
			}
		}
	};

	// #endregion

	// #region Water

	// Still, dark water: depth mottling, ripple rings and a few glints
	private drawWater = (tile: MapTile, path: Path2D, base: RGB) => {
		const ctx = this.ctx;
		const s = this.size;

		ctx.fillStyle = shade(base, 0.9);
		ctx.fill(path);

		// Patches of deeper and shallower water
		this.mottle(tile, base, { count: 2, radius: 0.6, spread: 0.8, light: 0.65, range: 0.7, alpha: 0.5, seed: 170 });

		// Ripple rings
		ctx.lineWidth = Math.max(0.75, s * 0.018);
		this.forEachCellWithMargin(tile, (cx, cy) => {
			if (hash(cx, cy, 190) > 0.2) {
				return;
			}
			const x = this.px(cx) + (hash(cx, cy, 191) * s);
			const y = this.py(cy) + (hash(cx, cy, 192) * s);
			const rings = 2 + ((hash(cx, cy, 193) * 3) | 0);
			for (let i = 1; i <= rings; ++i) {
				const r = s * 0.16 * i;
				ctx.strokeStyle = `rgba(190, 225, 235, ${0.16 / i})`;
				ctx.beginPath();
				ctx.ellipse(x, y, r * 1.4, r, 0, 0, Math.PI * 2);
				ctx.stroke();
			}
		});

		// Glints on the surface
		ctx.lineCap = 'round';
		this.forEachCellWithMargin(tile, (cx, cy) => {
			const count = (hash(cx, cy, 200) * 3) | 0;
			for (let i = 0; i < count; ++i) {
				const x = this.px(cx) + (hash(cx, cy, 201 + i) * s);
				const y = this.py(cy) + (hash(cx, cy, 205 + i) * s);
				const len = s * (0.15 + (hash(cx, cy, 209 + i) * 0.25));
				ctx.lineWidth = Math.max(0.75, s * 0.02);
				ctx.strokeStyle = 'rgba(210, 240, 245, 0.12)';
				ctx.beginPath();
				ctx.moveTo(x, y);
				ctx.quadraticCurveTo(x + (len / 2), y - (s * 0.04), x + len, y);
				ctx.stroke();
			}
		});
		ctx.lineCap = 'butt';
	};

	// #endregion

	// Running-bond courses of stone, laid in world coordinates so adjoining tiles line up
	// and the joints don't follow the grid
	private drawFlagstones = (tile: MapTile, base: RGB) => {
		const s = this.size;
		const unit = s / 2;
		const chunkUnits = 8;
		const gap = Math.max(1, s * 0.035);

		const rowStart = tile.position.y * 2;
		const rowEnd = (tile.position.y + tile.dimensions.height) * 2;
		for (let row = rowStart; row < rowEnd; ++row) {
			// Occasionally a course is a double-height row of big slabs
			const tall = (hash(Math.floor(row / 2), 0, 50) > 0.7) && ((row % 2) === 0);
			const rows = tall ? 2 : 1;
			const offset = (hash(row, 0, 51) * 3) | 0;

			const firstChunk = Math.floor(((tile.position.x * 2) - offset) / chunkUnits) - 1;
			const lastChunk = Math.ceil((((tile.position.x + tile.dimensions.width) * 2) - offset) / chunkUnits);
			for (let chunk = firstChunk; chunk <= lastChunk; ++chunk) {
				let u = 0;
				let i = 0;
				while (u < chunkUnits) {
					const width = Math.min(chunkUnits - u, (tall ? 2 : 1) + ((hash(row, (chunk * 16) + i, 52) * 3) | 0));
					const ux = (chunk * chunkUnits) + offset + u;
					const x = this.px(0) + (ux * unit);
					const y = this.py(0) + (row * unit);
					const bright = 0.8 + (hash(row, ux, 53) * 0.4);
					const warm = hash(row, ux, 54) * 12;
					this.drawStone(x + (gap / 2), y + (gap / 2), (width * unit) - gap, (rows * unit) - gap, base, bright, warm, ux, row, 55);
					u += width;
					i += 1;
				}
			}

			if (tall) {
				row += 1;
			}
		}
	};

	private drawStone = (x: number, y: number, w: number, h: number, base: RGB, bright: number, warm: number, cx: number, cy: number, seed: number) => {
		const ctx = this.ctx;
		const r = Math.min(w, h) * 0.08;

		// Body, lit slightly from the top-left
		const g = ctx.createLinearGradient(x, y, x + w, y + h);
		g.addColorStop(0, shade(base, bright * 1.12, warm));
		g.addColorStop(1, shade(base, bright * 0.88, warm));
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.roundRect(x, y, w, h, r);
		ctx.fill();

		// Bevel
		const edge = Math.max(1, this.size * 0.02);
		ctx.lineWidth = edge;
		ctx.strokeStyle = 'rgba(255, 240, 220, 0.07)';
		ctx.beginPath();
		ctx.moveTo(x + r, y + (edge / 2));
		ctx.lineTo(x + w - r, y + (edge / 2));
		ctx.moveTo(x + (edge / 2), y + r);
		ctx.lineTo(x + (edge / 2), y + h - r);
		ctx.stroke();
		ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
		ctx.beginPath();
		ctx.moveTo(x + r, y + h - (edge / 2));
		ctx.lineTo(x + w - r, y + h - (edge / 2));
		ctx.moveTo(x + w - (edge / 2), y + r);
		ctx.lineTo(x + w - (edge / 2), y + h - r);
		ctx.stroke();

		// Speckle and wear
		const specks = Math.round((w * h) / (this.size * this.size) * 14);
		for (let i = 0; i < specks; ++i) {
			const sx = x + (hash(cx * 7 + i, cy, seed + 10) * w);
			const sy = y + (hash(cx, cy * 7 + i, seed + 11) * h);
			const sr = Math.max(0.5, this.size * 0.012 * (0.5 + hash(i, seed, cx + cy)));
			ctx.fillStyle = hash(i, cx, cy + seed) > 0.5 ? 'rgba(0, 0, 0, 0.18)' : 'rgba(255, 245, 230, 0.05)';
			ctx.beginPath();
			ctx.arc(sx, sy, sr, 0, Math.PI * 2);
			ctx.fill();
		}

		// The occasional crack
		if (hash(cx, cy, seed + 20) > 0.82) {
			ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
			ctx.lineWidth = Math.max(0.75, this.size * 0.012);
			ctx.beginPath();
			let px = x + (hash(cx, cy, seed + 21) * w);
			let py = y;
			ctx.moveTo(px, py);
			const steps = 4;
			for (let i = 1; i <= steps; ++i) {
				px += (hash(cx + i, cy, seed + 22) - 0.5) * w * 0.4;
				py = y + (h * i / steps);
				ctx.lineTo(Math.max(x, Math.min(x + w, px)), py);
			}
			ctx.stroke();
		}
	};

	// #endregion

	// #region Walls

	private wallThickness = () => Math.max(2, this.size * 0.3);

	private wallSegment = (wall: MapWall): Segment => ({
		a: { x: this.px(wall.pointA.x), y: this.py(wall.pointA.y) },
		b: { x: this.px(wall.pointB.x), y: this.py(wall.pointB.y) }
	});

	/**
	 * The straight pieces a wall is drawn in: one for a wall along a grid line; for one at an angle or curved,
	 * pieces about a square long that follow its line (they're drawn as if each were a short straight wall, turned to fit).
	 */
	private wallPieces = (wall: MapWall): Segment[] => {
		if (!TacticalMapLogic.isSteppedWall(wall)) {
			return [ this.wallSegment(wall) ];
		}
		const path = TacticalMapLogic.getWallPath(wall).map(p => ({ x: this.px(p.x), y: this.py(p.y) }));
		// Measure along the line, then cut it into equal pieces
		const lengths = [ 0 ];
		for (let i = 1; i < path.length; ++i) {
			lengths.push(lengths[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
		}
		const total = lengths[lengths.length - 1];
		const count = Math.max(1, Math.round(total / this.size));
		const at = (d: number): Point => {
			const i = Math.max(1, lengths.findIndex(l => l >= d));
			const span = lengths[i] - lengths[i - 1];
			const f = span > 0 ? (d - lengths[i - 1]) / span : 0;
			return { x: path[i - 1].x + ((path[i].x - path[i - 1].x) * f), y: path[i - 1].y + ((path[i].y - path[i - 1].y) * f) };
		};
		const pieces: Segment[] = [];
		for (let n = 0; n < count; ++n) {
			pieces.push({ a: at((total * n) / count), b: at((total * (n + 1)) / count) });
		}
		return pieces;
	};

	// How this wall looks to the current viewer: a concealed door shows as plain masonry to players, until it's drawn open
	private wallLook = (wall: MapWall): MapWallTexture => {
		const look = wall.texture || 'masonry';
		if (TacticalMapLogic.isDoor(look) && wall.isConcealed && !wall.drawOpen && (this.display === TacticalMapDisplayType.Player)) {
			// A concealed door looks like the wall it's hidden in
			return look === 'metal-door' ? 'metal' : 'masonry';
		}
		return look;
	};

	// Soft darkening of the floor where it meets a wall
	private drawWallOcclusion = () => {
		const ctx = this.ctx;
		const offset = this.width + this.height + 1000;
		ctx.save();
		const floor = new Path2D();
		this.tiles.forEach(tile => floor.addPath(this.tilePath(tile)));
		ctx.clip(floor);
		ctx.lineCap = 'square';
		ctx.lineWidth = this.wallThickness();
		ctx.strokeStyle = 'black';
		ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
		ctx.shadowBlur = this.size * 0.6;
		ctx.shadowOffsetX = offset;
		ctx.beginPath();
		this.walls.filter(wall => !(wall.drawOpen && TacticalMapLogic.isDoor(this.wallLook(wall)))).flatMap(this.wallPieces).forEach(seg => {
			ctx.moveTo(seg.a.x - offset, seg.a.y);
			ctx.lineTo(seg.b.x - offset, seg.b.y);
		});
		ctx.stroke();
		ctx.restore();
	};

	private drawWall = (wall: MapWall) => {
		if (TacticalMapLogic.isSteppedWall(wall)) {
			// Each piece is drawn as a short wall along the x axis, turned and moved into place
			const ctx = this.ctx;
			this.wallPieces(wall).forEach(piece => {
				const length = Math.hypot(piece.b.x - piece.a.x, piece.b.y - piece.a.y);
				ctx.save();
				ctx.translate(piece.a.x, piece.a.y);
				ctx.rotate(Math.atan2(piece.b.y - piece.a.y, piece.b.x - piece.a.x));
				this.drawWallSegment(wall, { a: { x: 0, y: 0 }, b: { x: length, y: 0 } });
				ctx.restore();
			});
			return;
		}
		this.drawWallSegment(wall, this.wallSegment(wall));
	};

	private drawWallSegment = (wall: MapWall, seg: Segment) => {
		const ctx = this.ctx;
		const t = this.wallThickness();
		const horizontal = seg.a.y === seg.b.y;
		const look = this.wallLook(wall);

		const open = !!wall.drawOpen && TacticalMapLogic.isDoor(look);

		switch (look) {
			case 'door':
				if (open) {
					this.drawOpenDoor(seg, t, horizontal);
				} else {
					this.drawDoor(seg, t, horizontal);
				}
				return;
			case 'metal-door':
				if (open) {
					this.drawOpenMetalDoor(seg, t, horizontal);
				} else {
					this.drawMetalDoor(seg, t, horizontal);
				}
				return;
			case 'rock':
			case 'earth':
			case 'hedge':
				this.drawLumpyWall(seg, t, horizontal, this.wallLook(wall));
				return;
			case 'wood':
				this.drawTimberWall(seg, t, horizontal);
				return;
			case 'ice':
				this.drawIceWall(seg, t, horizontal);
				return;
			case 'metal':
				this.drawBulkhead(seg, t, horizontal);
				return;
			case 'window':
				if (wall.drawBroken) {
					this.drawBrokenGlass(seg, t, horizontal, t * 0.32, [ '#a8d4e4', '#d2eef6', '#8fc0d4' ]);
				} else {
					this.drawWindow(seg, t, horizontal);
				}
				return;
			case 'bars':
				this.drawBars(seg, t, horizontal);
				return;
			case 'railing':
				this.drawRailing(seg, t, horizontal);
				return;
			case 'iron-fence':
				this.drawIronFence(seg, t, horizontal);
				return;
			case 'palisade':
				this.drawPalisade(seg, t, horizontal);
				return;
			case 'portcullis':
				if (open) {
					// Raised out of sight: only the posts it runs in are left
					this.drawDoorPosts(seg, t * 1.4, '#5a534c');
				} else {
					this.drawPortcullis(seg, t, horizontal);
				}
				return;
			case 'stained-glass':
				if (wall.drawBroken) {
					this.drawBrokenGlass(seg, t, horizontal, t * 0.4, [ '#b02a30', '#2a4ab0', '#d8a830', '#2a8a4a', '#7a3aa0', '#d06a20' ]);
				} else {
					this.drawStainedGlass(seg, t, horizontal);
				}
				return;
			case 'curtain':
				this.drawCurtain(seg, t, horizontal);
				return;
			case 'force-field':
				this.drawForceField(seg, t, horizontal);
				return;
			case 'fence':
				this.drawFence(seg, t, horizontal);
				return;
			case 'battlement':
				this.drawBattlement(seg, t, horizontal);
				return;
		}

		// Drop shadow cast "south" by the wall's height
		ctx.save();
		ctx.lineCap = 'square';
		ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
		ctx.shadowBlur = this.size * 0.25;
		ctx.shadowOffsetY = this.size * 0.08;
		ctx.lineWidth = t + Math.max(1, this.size * 0.04);
		ctx.strokeStyle = '#141213';
		ctx.beginPath();
		ctx.moveTo(seg.a.x, seg.a.y);
		ctx.lineTo(seg.b.x, seg.b.y);
		ctx.stroke();
		ctx.restore();

		ctx.save();
		ctx.lineCap = 'square';
		ctx.lineWidth = t;
		const g = horizontal ? ctx.createLinearGradient(0, seg.a.y - (t / 2), 0, seg.a.y + (t / 2)) : ctx.createLinearGradient(seg.a.x - (t / 2), 0, seg.a.x + (t / 2), 0);
		g.addColorStop(0, look === 'brick' ? '#965143' : '#5a534c');
		g.addColorStop(0.45, look === 'brick' ? '#713a30' : '#46403a');
		g.addColorStop(1, look === 'brick' ? '#4e2924' : '#2c2825');
		ctx.strokeStyle = g;
		ctx.beginPath();
		ctx.moveTo(seg.a.x, seg.a.y);
		ctx.lineTo(seg.b.x, seg.b.y);
		ctx.stroke();
		ctx.restore();

		if (!this.detailed) {
			return;
		}

		// Top face highlight
		ctx.save();
		ctx.lineCap = 'square';
		ctx.lineWidth = Math.max(1, t * 0.12);
		ctx.strokeStyle = look === 'brick' ? 'rgba(235, 174, 143, 0.3)' : 'rgba(160, 148, 135, 0.35)';
		ctx.beginPath();
		const shift = -t * 0.38;
		ctx.moveTo(seg.a.x + (horizontal ? 0 : shift), seg.a.y + (horizontal ? shift : 0));
		ctx.lineTo(seg.b.x + (horizontal ? 0 : shift), seg.b.y + (horizontal ? shift : 0));
		ctx.stroke();

		// Block seams
		const length = Math.hypot(seg.b.x - seg.a.x, seg.b.y - seg.a.y);
		const step = this.size * (look === 'brick' ? 0.45 : 0.4);
		ctx.lineWidth = Math.max(1, this.size * 0.02);
		ctx.strokeStyle = look === 'brick' ? 'rgba(42, 15, 12, 0.65)' : 'rgba(0, 0, 0, 0.6)';
		ctx.beginPath();
		if (look === 'brick') {
			if (length > 0) {
				const dx = (seg.b.x - seg.a.x) / length;
				const dy = (seg.b.y - seg.a.y) / length;
				const nx = -dy;
				const ny = dx;
				for (let d = step; d < length + step; d += step) {
					const along = Math.min(d, length);
					const stagger = Math.min(d + (step / 2), length);
					ctx.moveTo(seg.a.x + (dx * along) - (nx * t / 2), seg.a.y + (dy * along) - (ny * t / 2));
					ctx.lineTo(seg.a.x + (dx * along), seg.a.y + (dy * along));
					ctx.moveTo(seg.a.x + (dx * stagger), seg.a.y + (dy * stagger));
					ctx.lineTo(seg.a.x + (dx * stagger) + (nx * t / 2), seg.a.y + (dy * stagger) + (ny * t / 2));
				}
				ctx.moveTo(seg.a.x - (nx * t * 0.08), seg.a.y - (ny * t * 0.08));
				ctx.lineTo(seg.b.x - (nx * t * 0.08), seg.b.y - (ny * t * 0.08));
			}
		} else {
			for (let d = step; d < length; d += step) {
				const jitter = (hash(Math.round(seg.a.x + d), Math.round(seg.a.y), 40) - 0.5) * step * 0.3;
				const along = d + jitter;
				if (horizontal) {
					const x = Math.min(seg.a.x, seg.b.x) + along;
					ctx.moveTo(x, seg.a.y - (t / 2));
					ctx.lineTo(x, seg.a.y + (t / 2));
				} else {
					const y = Math.min(seg.a.y, seg.b.y) + along;
					ctx.moveTo(seg.a.x - (t / 2), y);
					ctx.lineTo(seg.a.x + (t / 2), y);
				}
			}
		}
		ctx.stroke();
		ctx.restore();
	};

	// Natural rock: overlapping irregular lumps along the wall, anchored to world positions so
	// the many short walls of a cavern join up
	private rockLumps = (seg: Segment, t: number, horizontal: boolean) => {
		const step = this.size * 0.35;
		const length = horizontal ? Math.abs(seg.b.x - seg.a.x) : Math.abs(seg.b.y - seg.a.y);
		const start = horizontal ? Math.min(seg.a.x, seg.b.x) : Math.min(seg.a.y, seg.b.y);
		const fixed = horizontal ? seg.a.y : seg.a.x;

		const lumps: Path2D[] = [];
		const shades: number[] = [];
		const centres: (Point & { k: number })[] = [];
		for (let d = -step * 0.5; d <= length + (step * 0.5); d += step) {
			const along = start + d;
			const kx = Math.round((horizontal ? along : fixed) / step);
			const ky = Math.round((horizontal ? fixed : along) / step);
			const jitter = (hash(kx, ky, 220) - 0.5) * t * 0.35;
			const cx = horizontal ? along : fixed + jitter;
			const cy = horizontal ? fixed + jitter : along;
			const r = t * (0.75 + (hash(kx, ky, 221) * 0.45));
			const points = 7;
			const lump = new Path2D();
			for (let i = 0; i < points; ++i) {
				const a = ((i / points) * Math.PI * 2) + (hash(kx, ky, 222 + i) * 0.4);
				const dist = r * (0.7 + (hash(kx, ky, 230 + i) * 0.45));
				const px = cx + (Math.cos(a) * dist);
				const py = cy + (Math.sin(a) * dist);
				if (i === 0) {
					lump.moveTo(px, py);
				} else {
					lump.lineTo(px, py);
				}
			}
			lump.closePath();
			lumps.push(lump);
			shades.push(0.8 + (hash(kx, ky, 240) * 0.4));
			centres.push({ x: cx, y: cy, k: (kx * 7919) + ky });
		}

		return { lumps, shades, centres };
	};

	// Walls built from irregular lumps rather than a straight band
	private static readonly lumpyWalls: MapWallTexture[] = [ 'rock', 'earth', 'hedge' ];

	private drawLumpyWall = (seg: Segment, t: number, horizontal: boolean, look: MapWallTexture) => {
		const ctx = this.ctx;
		const s = this.size;
		const { lumps, shades, centres } = this.rockLumps(seg, t, horizontal);
		const style = {
			rock: { color: { r: 92, g: 84, b: 74 }, under: '#2a2622', outline: 'rgba(0, 0, 0, 0.45)' },
			earth: { color: { r: 108, g: 82, b: 56 }, under: '#2e2216', outline: 'rgba(30, 18, 8, 0.25)' },
			hedge: { color: { r: 58, g: 92, b: 40 }, under: '#1c2a14', outline: 'rgba(10, 25, 5, 0.35)' }
		}[look as 'rock' | 'earth' | 'hedge'];

		// Shadow under the whole mass first, so lumps don't shade each other
		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
		ctx.shadowBlur = s * 0.25;
		ctx.shadowOffsetY = s * 0.08;
		ctx.fillStyle = style.under;
		lumps.forEach(l => ctx.fill(l));
		ctx.restore();

		lumps.forEach((lump, i) => {
			ctx.fillStyle = shade(style.color, shades[i]);
			ctx.fill(lump);
			if (this.detailed) {
				ctx.lineWidth = Math.max(0.75, s * 0.015);
				ctx.strokeStyle = style.outline;
				ctx.stroke(lump);
			}
		});

		if (!this.detailed) {
			return;
		}

		if (look === 'hedge') {
			// Leaves over the foliage
			ctx.save();
			const all = new Path2D();
			lumps.forEach(l => all.addPath(l));
			ctx.clip(all);
			const length = Math.hypot(seg.b.x - seg.a.x, seg.b.y - seg.a.y);
			const count = Math.round((length + (t * 2)) / (s * 0.03));
			for (let i = 0; i < count; ++i) {
				const k = Math.round(seg.a.x + seg.a.y) + i;
				const d = (hash(k, 0, 250) * (length + (t * 2))) - t;
				const off = (hash(k, 1, 251) - 0.5) * t * 2;
				const x = horizontal ? Math.min(seg.a.x, seg.b.x) + d : seg.a.x + off;
				const y = horizontal ? seg.a.y + off : Math.min(seg.a.y, seg.b.y) + d;
				ctx.fillStyle = shade({ r: 70, g: 112, b: 46 }, 0.6 + (hash(k, 2, 252) * 0.8));
				ctx.beginPath();
				ctx.ellipse(x, y, t * 0.16, t * 0.08, hash(k, 3, 253) * Math.PI, 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.restore();
		}

		if (look === 'earth') {
			// Stones poking out of the bank
			ctx.fillStyle = 'rgba(150, 138, 120, 0.85)';
			centres.forEach(c => {
				if (hash(c.k, 0, 254) > 0.4) {
					return;
				}
				const x = c.x + ((hash(c.k, 1, 255) - 0.5) * t);
				const y = c.y + ((hash(c.k, 2, 256) - 0.5) * t);
				ctx.beginPath();
				ctx.arc(x, y, Math.max(0.75, t * 0.12), 0, Math.PI * 2);
				ctx.fill();
			});
		}
	};

	// A timber wall: planks running along the wall, with a post at every grid line
	private drawTimberWall = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const s = this.size;
		const span = this.spanRect(seg, t * 0.85, -t * 0.4, horizontal);

		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
		ctx.shadowBlur = s * 0.25;
		ctx.shadowOffsetY = s * 0.08;
		const g = horizontal ? ctx.createLinearGradient(0, span.y, 0, span.y + span.h) : ctx.createLinearGradient(span.x, 0, span.x + span.w, 0);
		g.addColorStop(0, '#8a5d36');
		g.addColorStop(1, '#4a2f1a');
		ctx.fillStyle = g;
		ctx.fillRect(span.x, span.y, span.w, span.h);
		ctx.restore();

		if (this.detailed) {
			// Plank lines along the wall
			ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
			ctx.lineWidth = Math.max(0.75, s * 0.012);
			ctx.beginPath();
			[ 1 / 3, 2 / 3 ].forEach(f => {
				if (horizontal) {
					ctx.moveTo(span.x, span.y + (span.h * f));
					ctx.lineTo(span.x + span.w, span.y + (span.h * f));
				} else {
					ctx.moveTo(span.x + (span.w * f), span.y);
					ctx.lineTo(span.x + (span.w * f), span.y + span.h);
				}
			});
			ctx.stroke();
		}
		ctx.lineWidth = Math.max(1, s * 0.02);
		ctx.strokeStyle = '#1a120b';
		ctx.strokeRect(span.x, span.y, span.w, span.h);

		// Posts
		const length = horizontal ? Math.abs(seg.b.x - seg.a.x) : Math.abs(seg.b.y - seg.a.y);
		const start = horizontal ? Math.min(seg.a.x, seg.b.x) : Math.min(seg.a.y, seg.b.y);
		const post = t * 1.05;
		for (let d = 0; d <= length + 0.5; d += s) {
			const p = start + d;
			const x = horizontal ? p : seg.a.x;
			const y = horizontal ? seg.a.y : p;
			ctx.fillStyle = '#5a3a20';
			ctx.fillRect(x - (post / 2), y - (post / 2), post, post);
			ctx.strokeStyle = '#1a120b';
			ctx.strokeRect(x - (post / 2), y - (post / 2), post, post);
			if (this.detailed) {
				// End grain rings
				ctx.strokeStyle = 'rgba(30, 18, 8, 0.45)';
				ctx.lineWidth = Math.max(0.5, s * 0.01);
				ctx.beginPath();
				ctx.arc(x, y, post * 0.25, 0, Math.PI * 2);
				ctx.stroke();
				ctx.lineWidth = Math.max(1, s * 0.02);
			}
		}
	};

	// A wall of ice: a translucent blue band with bright facets
	private drawIceWall = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const s = this.size;
		const span = this.spanRect(seg, t, -t / 2, horizontal);

		ctx.save();
		ctx.shadowColor = 'rgba(40, 70, 100, 0.6)';
		ctx.shadowBlur = s * 0.2;
		ctx.shadowOffsetY = s * 0.06;
		const g = horizontal ? ctx.createLinearGradient(0, span.y, 0, span.y + span.h) : ctx.createLinearGradient(span.x, 0, span.x + span.w, 0);
		g.addColorStop(0, 'rgba(230, 248, 255, 0.95)');
		g.addColorStop(0.5, 'rgba(160, 210, 235, 0.9)');
		g.addColorStop(1, 'rgba(100, 160, 200, 0.9)');
		ctx.fillStyle = g;
		ctx.fillRect(span.x, span.y, span.w, span.h);
		ctx.restore();

		if (this.detailed) {
			// Facets: diagonal cracks and glints, anchored to world position
			ctx.save();
			ctx.beginPath();
			ctx.rect(span.x, span.y, span.w, span.h);
			ctx.clip();
			const length = horizontal ? span.w : span.h;
			const start = horizontal ? span.x : span.y;
			const step = s * 0.2;
			for (let d = 0; d < length; d += step) {
				const k = Math.round((start + d) / step);
				const fixed = Math.round((horizontal ? seg.a.y : seg.a.x) / step);
				const lean = (hash(k, fixed, 260) - 0.5) * t * 1.5;
				const a = start + d;
				ctx.strokeStyle = hash(k, fixed, 261) > 0.5 ? 'rgba(255, 255, 255, 0.7)' : 'rgba(70, 120, 160, 0.5)';
				ctx.lineWidth = Math.max(0.5, s * 0.012);
				ctx.beginPath();
				if (horizontal) {
					ctx.moveTo(a, span.y);
					ctx.lineTo(a + lean, span.y + span.h);
				} else {
					ctx.moveTo(span.x, a);
					ctx.lineTo(span.x + span.w, a + lean);
				}
				ctx.stroke();
			}
			ctx.restore();
		}
		ctx.lineWidth = Math.max(1, s * 0.02);
		ctx.strokeStyle = 'rgba(60, 110, 150, 0.9)';
		ctx.strokeRect(span.x, span.y, span.w, span.h);
	};

	// Sci-fi bulkhead: a steel band with a glowing accent strip, bolted panel joints every square
	private drawBulkhead = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const s = this.size;
		const span = this.spanRect(seg, t, -t / 2, horizontal);

		// Body with a drop shadow
		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
		ctx.shadowBlur = s * 0.25;
		ctx.shadowOffsetY = s * 0.08;
		const g = horizontal ? ctx.createLinearGradient(0, span.y, 0, span.y + span.h) : ctx.createLinearGradient(span.x, 0, span.x + span.w, 0);
		g.addColorStop(0, '#7c8590');
		g.addColorStop(0.5, '#4c535c');
		g.addColorStop(1, '#2c3036');
		ctx.fillStyle = g;
		ctx.fillRect(span.x, span.y, span.w, span.h);
		ctx.restore();
		ctx.lineWidth = Math.max(1, s * 0.02);
		ctx.strokeStyle = '#111316';
		ctx.strokeRect(span.x, span.y, span.w, span.h);

		if (!this.detailed) {
			return;
		}

		// Glowing accent strip down the middle
		const strip = Math.max(1, t * 0.12);
		ctx.save();
		ctx.shadowColor = 'rgba(90, 220, 255, 0.9)';
		ctx.shadowBlur = s * 0.12;
		ctx.fillStyle = 'rgba(140, 235, 255, 0.95)';
		if (horizontal) {
			ctx.fillRect(span.x + (t * 0.6), span.y + (span.h / 2) - (strip / 2), span.w - (t * 1.2), strip);
		} else {
			ctx.fillRect(span.x + (span.w / 2) - (strip / 2), span.y + (t * 0.6), strip, span.h - (t * 1.2));
		}
		ctx.restore();

		// Panel joints and bolts on each grid line
		const length = horizontal ? span.w : span.h;
		const start = horizontal ? Math.min(seg.a.x, seg.b.x) : Math.min(seg.a.y, seg.b.y);
		const bolt = Math.max(0.75, t * 0.1);
		for (let d = 0; d <= length - t; d += s) {
			const p = start + d;
			ctx.fillStyle = '#1a1d21';
			if (horizontal) {
				ctx.fillRect(p - (t * 0.12), span.y, t * 0.24, span.h);
			} else {
				ctx.fillRect(span.x, p - (t * 0.12), span.w, t * 0.24);
			}
			ctx.fillStyle = '#aab2bc';
			[ -0.3, 0.3 ].forEach(o => {
				const bx = horizontal ? p + (t * 0.35) : span.x + (span.w / 2) + (o * t);
				const by = horizontal ? span.y + (span.h / 2) + (o * t) : p + (t * 0.35);
				ctx.beginPath();
				ctx.arc(bx, by, bolt, 0, Math.PI * 2);
				ctx.fill();
			});
		}
	};

	// A sliding blast door: two steel leaves meeting in the middle, with a status light
	private drawMetalDoor = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const s = this.size;
		const post = t * 1.25;
		const leaf = this.spanRect(seg, t * 0.8, post * 0.35, horizontal);

		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
		ctx.shadowBlur = s * 0.2;
		ctx.shadowOffsetY = s * 0.06;
		const g = horizontal ? ctx.createLinearGradient(0, leaf.y, 0, leaf.y + leaf.h) : ctx.createLinearGradient(leaf.x, 0, leaf.x + leaf.w, 0);
		g.addColorStop(0, '#9aa3ad');
		g.addColorStop(0.5, '#646c76');
		g.addColorStop(1, '#3a4048');
		ctx.fillStyle = g;
		ctx.fillRect(leaf.x, leaf.y, leaf.w, leaf.h);
		ctx.restore();

		const cx = leaf.x + (leaf.w / 2);
		const cy = leaf.y + (leaf.h / 2);
		if (this.detailed) {
			// Hazard chevrons on each leaf
			ctx.save();
			ctx.beginPath();
			ctx.rect(leaf.x, leaf.y, leaf.w, leaf.h);
			ctx.clip();
			ctx.strokeStyle = 'rgba(201, 162, 39, 0.85)';
			ctx.lineWidth = Math.max(1, t * 0.14);
			ctx.beginPath();
			const length = horizontal ? leaf.w : leaf.h;
			const step = t * 0.7;
			for (let d = step; d < (length / 2) - (step * 0.5); d += step) {
				[ -1, 1 ].forEach(side => {
					if (horizontal) {
						const x = cx + (side * d);
						ctx.moveTo(x, leaf.y);
						ctx.lineTo(x - (side * step * 0.5), cy);
						ctx.lineTo(x, leaf.y + leaf.h);
					} else {
						const y = cy + (side * d);
						ctx.moveTo(leaf.x, y);
						ctx.lineTo(cx, y - (side * step * 0.5));
						ctx.lineTo(leaf.x + leaf.w, y);
					}
				});
			}
			ctx.stroke();
			ctx.restore();
		}

		// Seam where the leaves meet
		ctx.strokeStyle = '#111316';
		ctx.lineWidth = Math.max(1, s * 0.025);
		ctx.beginPath();
		if (horizontal) {
			ctx.moveTo(cx, leaf.y);
			ctx.lineTo(cx, leaf.y + leaf.h);
		} else {
			ctx.moveTo(leaf.x, cy);
			ctx.lineTo(leaf.x + leaf.w, cy);
		}
		ctx.stroke();
		ctx.strokeRect(leaf.x, leaf.y, leaf.w, leaf.h);

		// Status light
		if (this.detailed) {
			ctx.save();
			ctx.shadowColor = 'rgba(90, 255, 140, 0.9)';
			ctx.shadowBlur = s * 0.1;
			ctx.fillStyle = '#7dffa8';
			ctx.beginPath();
			ctx.arc(cx, cy, Math.max(1, t * 0.13), 0, Math.PI * 2);
			ctx.fill();
			ctx.restore();
		}

		this.drawDoorPosts(seg, post, '#4c535c', '#111316');
	};

	// A sliding door, open: its two leaves have slid back, leaving only their edges showing beside the posts
	private drawOpenMetalDoor = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const post = t * 1.25;
		const leaf = this.spanRect(seg, t * 0.8, post * 0.35, horizontal);
		const stub = Math.min(t * 0.5, (horizontal ? leaf.w : leaf.h) / 4);
		const stubs = horizontal ?
			[ { x: leaf.x, y: leaf.y, w: stub, h: leaf.h }, { x: leaf.x + leaf.w - stub, y: leaf.y, w: stub, h: leaf.h } ]
			:
			[ { x: leaf.x, y: leaf.y, w: leaf.w, h: stub }, { x: leaf.x, y: leaf.y + leaf.h - stub, w: leaf.w, h: stub } ];
		stubs.forEach(r => {
			ctx.fillStyle = '#646c76';
			ctx.fillRect(r.x, r.y, r.w, r.h);
			ctx.strokeStyle = '#111316';
			ctx.lineWidth = Math.max(1, this.size * 0.025);
			ctx.strokeRect(r.x, r.y, r.w, r.h);
		});
		this.drawDoorPosts(seg, post, '#4c535c', '#111316');
	};

	private drawDoorPosts = (seg: Segment, post: number, fill = '#46403a', outline = '#141213') => {
		const ctx = this.ctx;
		[ seg.a, seg.b ].forEach(p => {
			ctx.fillStyle = fill;
			ctx.fillRect(p.x - (post / 2), p.y - (post / 2), post, post);
			ctx.lineWidth = Math.max(1, this.size * 0.02);
			ctx.strokeStyle = outline;
			ctx.strokeRect(p.x - (post / 2), p.y - (post / 2), post, post);
		});
	};

	// The rectangle between two posts, `depth` thick, centred on the wall line
	private spanRect = (seg: Segment, depth: number, inset: number, horizontal: boolean) => {
		const x1 = Math.min(seg.a.x, seg.b.x);
		const y1 = Math.min(seg.a.y, seg.b.y);
		const x2 = Math.max(seg.a.x, seg.b.x);
		const y2 = Math.max(seg.a.y, seg.b.y);
		return horizontal ?
			{ x: x1 + inset, y: y1 - (depth / 2), w: (x2 - x1) - (inset * 2), h: depth }
			:
			{ x: x1 - (depth / 2), y: y1 + inset, w: depth, h: (y2 - y1) - (inset * 2) };
	};

	// A glass pane in a stone frame
	private drawWindow = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const post = t * 1.15;
		const frame = this.spanRect(seg, t * 0.7, 0, horizontal);
		const pane = this.spanRect(seg, t * 0.32, post * 0.4, horizontal);

		// Stone sill
		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
		ctx.shadowBlur = this.size * 0.15;
		ctx.shadowOffsetY = this.size * 0.05;
		ctx.fillStyle = '#5a534c';
		ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
		ctx.restore();
		ctx.lineWidth = Math.max(1, this.size * 0.02);
		ctx.strokeStyle = '#141213';
		ctx.strokeRect(frame.x, frame.y, frame.w, frame.h);

		// Glass
		const g = horizontal ? ctx.createLinearGradient(pane.x, 0, pane.x + pane.w, 0) : ctx.createLinearGradient(0, pane.y, 0, pane.y + pane.h);
		g.addColorStop(0, 'rgba(150, 200, 220, 0.95)');
		g.addColorStop(0.5, 'rgba(205, 235, 245, 0.95)');
		g.addColorStop(1, 'rgba(150, 200, 220, 0.95)');
		ctx.fillStyle = g;
		ctx.fillRect(pane.x, pane.y, pane.w, pane.h);

		// Leading between the panes
		if (this.detailed) {
			ctx.strokeStyle = 'rgba(30, 40, 50, 0.7)';
			ctx.lineWidth = Math.max(1, this.size * 0.015);
			ctx.beginPath();
			const length = horizontal ? pane.w : pane.h;
			const panes = Math.max(2, Math.round(length / (this.size * 0.33)));
			for (let i = 1; i < panes; ++i) {
				if (horizontal) {
					ctx.moveTo(pane.x + (pane.w * i / panes), pane.y);
					ctx.lineTo(pane.x + (pane.w * i / panes), pane.y + pane.h);
				} else {
					ctx.moveTo(pane.x, pane.y + (pane.h * i / panes));
					ctx.lineTo(pane.x + pane.w, pane.y + (pane.h * i / panes));
				}
			}
			ctx.stroke();
		}
		ctx.strokeStyle = '#141213';
		ctx.lineWidth = Math.max(1, this.size * 0.015);
		ctx.strokeRect(pane.x, pane.y, pane.w, pane.h);

		this.drawDoorPosts(seg, post);
	};

	// Iron bars seen from above: a row of round rods between two rails
	private drawBars = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const post = t * 1.15;
		const span = this.spanRect(seg, t * 0.6, 0, horizontal);
		const length = horizontal ? span.w : span.h;
		const rail = Math.max(1, this.size * 0.03);

		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
		ctx.shadowBlur = this.size * 0.1;
		ctx.shadowOffsetY = this.size * 0.04;
		ctx.fillStyle = '#26262b';
		if (horizontal) {
			ctx.fillRect(span.x, span.y, span.w, rail);
			ctx.fillRect(span.x, span.y + span.h - rail, span.w, rail);
		} else {
			ctx.fillRect(span.x, span.y, rail, span.h);
			ctx.fillRect(span.x + span.w - rail, span.y, rail, span.h);
		}

		const count = Math.max(3, Math.round(length / (this.size * 0.14)));
		const r = Math.max(1, Math.min(t * 0.22, (length / count) * 0.3));
		for (let i = 0; i <= count; ++i) {
			const d = length * i / count;
			const cx = horizontal ? span.x + d : span.x + (span.w / 2);
			const cy = horizontal ? span.y + (span.h / 2) : span.y + d;
			const g = ctx.createRadialGradient(cx - (r * 0.3), cy - (r * 0.3), 0, cx, cy, r);
			g.addColorStop(0, '#8a8a92');
			g.addColorStop(1, '#202024');
			ctx.fillStyle = g;
			ctx.beginPath();
			ctx.arc(cx, cy, r, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.restore();

		this.drawDoorPosts(seg, post);
	};

	// #region Railings, fences, palisades, portcullises, stained glass, curtains and force fields

	// Posts every square along the wall, drawn on top of whatever runs between them
	private drawPosts = (seg: Segment, horizontal: boolean, draw: (x: number, y: number) => void) => {
		const s = this.size;
		const length = horizontal ? Math.abs(seg.b.x - seg.a.x) : Math.abs(seg.b.y - seg.a.y);
		const start = horizontal ? Math.min(seg.a.x, seg.b.x) : Math.min(seg.a.y, seg.b.y);
		for (let d = 0; d <= length + 0.5; d += s) {
			const p = start + d;
			draw(horizontal ? p : seg.a.x, horizontal ? seg.a.y : p);
		}
	};

	// A wooden handrail on posts: waist height, so it stops movement but not sight
	private drawRailing = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const s = this.size;
		const rail = this.spanRect(seg, t * 0.5, 0, horizontal);
		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
		ctx.shadowBlur = s * 0.12;
		ctx.shadowOffsetY = s * 0.05;
		const g = horizontal ? ctx.createLinearGradient(0, rail.y, 0, rail.y + rail.h) : ctx.createLinearGradient(rail.x, 0, rail.x + rail.w, 0);
		g.addColorStop(0, '#d0a070');
		g.addColorStop(1, '#7a5030');
		ctx.fillStyle = g;
		ctx.fillRect(rail.x, rail.y, rail.w, rail.h);
		ctx.restore();
		ctx.lineWidth = Math.max(0.75, s * 0.015);
		ctx.strokeStyle = '#1a120b';
		ctx.strokeRect(rail.x, rail.y, rail.w, rail.h);
		const post = t * 0.85;
		this.drawPosts(seg, horizontal, (x, y) => {
			ctx.fillStyle = '#8a5a30';
			ctx.fillRect(x - (post / 2), y - (post / 2), post, post);
			ctx.strokeStyle = '#1a120b';
			ctx.strokeRect(x - (post / 2), y - (post / 2), post, post);
		});
	};

	// Wrought iron: a thin rail with spear-headed uprights along it
	private drawIronFence = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const s = this.size;
		const rail = this.spanRect(seg, Math.max(1, t * 0.18), 0, horizontal);
		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
		ctx.shadowBlur = s * 0.08;
		ctx.shadowOffsetY = s * 0.04;
		ctx.fillStyle = '#1c1c20';
		ctx.fillRect(rail.x, rail.y, rail.w, rail.h);
		const length = horizontal ? rail.w : rail.h;
		const count = Math.max(2, Math.round(length / (s * 0.16)));
		const r = Math.max(1, t * 0.16);
		for (let i = 0; i <= count; ++i) {
			const d = (length * i) / count;
			const cx = horizontal ? rail.x + d : rail.x + (rail.w / 2);
			const cy = horizontal ? rail.y + (rail.h / 2) : rail.y + d;
			ctx.fillStyle = '#2a2a30';
			ctx.beginPath();
			// A diamond for each spearhead
			ctx.moveTo(cx - r, cy);
			ctx.lineTo(cx, cy - r);
			ctx.lineTo(cx + r, cy);
			ctx.lineTo(cx, cy + r);
			ctx.closePath();
			ctx.fill();
		}
		ctx.restore();
		const post = t * 0.6;
		this.drawPosts(seg, horizontal, (x, y) => {
			const g = ctx.createRadialGradient(x - (post * 0.2), y - (post * 0.2), 0, x, y, post / 2);
			g.addColorStop(0, '#6a6a72');
			g.addColorStop(1, '#141418');
			ctx.fillStyle = g;
			ctx.beginPath();
			ctx.arc(x, y, post / 2, 0, Math.PI * 2);
			ctx.fill();
		});
	};

	// A split-rail farm fence: two weathered rails between rough posts; it stops movement but not sight
	private drawFence = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const s = this.size;
		const railDepth = Math.max(1.5, t * 0.22);
		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
		ctx.shadowBlur = s * 0.08;
		ctx.shadowOffsetY = s * 0.04;
		[ -0.22, 0.22 ].forEach(offset => {
			const rail = this.spanRect(seg, railDepth, 0, horizontal);
			const dx = horizontal ? 0 : offset * t;
			const dy = horizontal ? offset * t : 0;
			ctx.fillStyle = '#9a8468';
			ctx.fillRect(rail.x + dx, rail.y + dy, rail.w, rail.h);
		});
		ctx.restore();
		const post = t * 0.75;
		this.drawPosts(seg, horizontal, (x, y) => {
			ctx.fillStyle = '#6e5a42';
			ctx.beginPath();
			ctx.arc(x, y, post / 2, 0, Math.PI * 2);
			ctx.fill();
			ctx.strokeStyle = '#2a2016';
			ctx.lineWidth = Math.max(0.75, s * 0.012);
			ctx.stroke();
		});
	};

	// A thick defensive wall with a crenellated parapet: a walkway along it, and merlons standing up along one edge
	private drawBattlement = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const s = this.size;
		const wide = t * 2.2;
		const body = this.spanRect(seg, wide, -wide / 2, horizontal);
		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
		ctx.shadowBlur = s * 0.3;
		ctx.shadowOffsetY = s * 0.1;
		ctx.fillStyle = '#4a443e';
		ctx.fillRect(body.x, body.y, body.w, body.h);
		ctx.restore();
		// The wall walk
		const walk = this.spanRect(seg, wide * 0.5, -wide / 2, horizontal);
		ctx.fillStyle = '#6a625a';
		ctx.fillRect(walk.x + (horizontal ? 0 : wide * 0.2), walk.y + (horizontal ? wide * 0.2 : 0), walk.w, walk.h);
		// Merlons along the outer edge, with gaps (crenels) between them
		const length = horizontal ? body.w : body.h;
		const count = Math.max(1, Math.round(length / (s * 0.5)));
		const step = length / count;
		const depth = wide * 0.38;
		for (let i = 0; i < count; ++i) {
			const d = (i * step) + (step * 0.12);
			const len = step * 0.6;
			const x = horizontal ? body.x + d : body.x;
			const y = horizontal ? body.y : body.y + d;
			const w = horizontal ? len : depth;
			const h = horizontal ? depth : len;
			const g = horizontal ? ctx.createLinearGradient(0, y, 0, y + h) : ctx.createLinearGradient(x, 0, x + w, 0);
			g.addColorStop(0, '#8a8178');
			g.addColorStop(1, '#5a534c');
			ctx.fillStyle = g;
			ctx.fillRect(x, y, w, h);
			ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
			ctx.lineWidth = Math.max(0.75, s * 0.015);
			ctx.strokeRect(x, y, w, h);
		}
		ctx.strokeStyle = '#1e1a17';
		ctx.lineWidth = Math.max(1, s * 0.02);
		ctx.strokeRect(body.x, body.y, body.w, body.h);
	};

	// A row of sharpened logs, seen end-on from above
	private drawPalisade = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const s = this.size;
		const span = this.spanRect(seg, t * 1.3, -t * 0.4, horizontal);
		const length = horizontal ? span.w : span.h;
		const count = Math.max(2, Math.round(length / (t * 1.25)));
		const r = (length / count) / 2;
		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
		ctx.shadowBlur = s * 0.25;
		ctx.shadowOffsetY = s * 0.08;
		for (let i = 0; i < count; ++i) {
			const d = (r * 2 * i) + r;
			const cx = horizontal ? span.x + d : span.x + (span.w / 2);
			const cy = horizontal ? span.y + (span.h / 2) : span.y + d;
			const k = Math.round((horizontal ? cx : cy) / Math.max(1, r));
			const rad = r * (0.92 + (hash(k, 0, 1500) * 0.12));
			const g = ctx.createRadialGradient(cx - (rad * 0.3), cy - (rad * 0.3), 0, cx, cy, rad);
			g.addColorStop(0, '#b08458');
			g.addColorStop(0.6, '#7a5230');
			g.addColorStop(1, '#3e2814');
			ctx.fillStyle = g;
			ctx.beginPath();
			ctx.arc(cx, cy, rad, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.restore();
		if (this.detailed) {
			// The sharpened points: a few facets meeting at the centre of each log
			ctx.strokeStyle = 'rgba(40, 24, 10, 0.55)';
			ctx.lineWidth = Math.max(0.5, s * 0.01);
			for (let i = 0; i < count; ++i) {
				const d = (r * 2 * i) + r;
				const cx = horizontal ? span.x + d : span.x + (span.w / 2);
				const cy = horizontal ? span.y + (span.h / 2) : span.y + d;
				for (let f = 0; f < 5; ++f) {
					const a = (f / 5) * Math.PI * 2;
					ctx.beginPath();
					ctx.moveTo(cx, cy);
					ctx.lineTo(cx + (Math.cos(a) * r * 0.85), cy + (Math.sin(a) * r * 0.85));
					ctx.stroke();
				}
			}
		}
	};

	// A heavy iron grille in a stone arch; it can be raised, so it works like a door
	private drawPortcullis = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const s = this.size;
		const post = t * 1.4;
		const span = this.spanRect(seg, t * 0.7, 0, horizontal);
		const length = horizontal ? span.w : span.h;
		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
		ctx.shadowBlur = s * 0.12;
		ctx.shadowOffsetY = s * 0.05;
		// Cross members along the wall
		ctx.fillStyle = '#2a2a2e';
		const rail = Math.max(1, span.h * 0.22);
		if (horizontal) {
			ctx.fillRect(span.x, span.y, span.w, rail);
			ctx.fillRect(span.x, span.y + span.h - rail, span.w, rail);
		} else {
			const rw = Math.max(1, span.w * 0.22);
			ctx.fillRect(span.x, span.y, rw, span.h);
			ctx.fillRect(span.x + span.w - rw, span.y, rw, span.h);
		}
		// Square uprights with iron points
		const count = Math.max(3, Math.round(length / (s * 0.18)));
		const half = Math.max(1, Math.min(t * 0.28, (length / count) * 0.3));
		for (let i = 0; i <= count; ++i) {
			const d = (length * i) / count;
			const cx = horizontal ? span.x + d : span.x + (span.w / 2);
			const cy = horizontal ? span.y + (span.h / 2) : span.y + d;
			const g = ctx.createLinearGradient(cx - half, cy - half, cx + half, cy + half);
			g.addColorStop(0, '#8a8a92');
			g.addColorStop(1, '#1e1e22');
			ctx.fillStyle = g;
			ctx.fillRect(cx - half, cy - half, half * 2, half * 2);
		}
		ctx.restore();
		this.drawDoorPosts(seg, post, '#5a534c');
	};

	// A window that's been smashed: an empty frame with jagged glass left at each end, and shards on the floor either side
	private drawBrokenGlass = (seg: Segment, t: number, horizontal: boolean, depth: number, colors: string[]) => {
		const ctx = this.ctx;
		const s = this.size;
		const post = t * 1.15;
		const frame = this.spanRect(seg, t * 0.7, 0, horizontal);
		const pane = this.spanRect(seg, depth, post * 0.4, horizontal);
		const length = horizontal ? pane.w : pane.h;
		const seed = (Math.round(Math.min(seg.a.x, seg.b.x) / s) * 31) + Math.round(Math.min(seg.a.y, seg.b.y) / s);
		const rnd = (k: number) => hash(seed, k, 4170);
		// Distance along the wall (u) and across it (v), as a point on the map
		const at = (u: number, v: number) => horizontal ?
			{ x: pane.x + u, y: pane.y + (pane.h / 2) + v }
			:
			{ x: pane.x + (pane.w / 2) + v, y: pane.y + u };
		const fillShape = (points: { x: number, y: number }[], color: string) => {
			ctx.beginPath();
			points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
			ctx.closePath();
			ctx.fillStyle = color;
			ctx.fill();
			ctx.stroke();
		};

		// The sill, as for a whole window
		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
		ctx.shadowBlur = s * 0.15;
		ctx.shadowOffsetY = s * 0.05;
		ctx.fillStyle = '#5a534c';
		ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
		ctx.restore();
		ctx.lineWidth = Math.max(1, s * 0.02);
		ctx.strokeStyle = '#141213';
		ctx.strokeRect(frame.x, frame.y, frame.w, frame.h);

		// Jagged glass still stuck in the frame at each end
		const half = depth / 2;
		ctx.strokeStyle = 'rgba(20, 30, 40, 0.8)';
		ctx.lineWidth = Math.max(1, s * 0.012);
		[ 0, 1 ].forEach(end => {
			const reach = (k: number) => length * (0.08 + (rnd((end * 10) + k) * 0.22));
			const u = (d: number) => (end === 0 ? d : length - d);
			fillShape([
				at(u(0), -half),
				at(u(reach(1)), -half),
				at(u(reach(2) * 0.5), -half / 3),
				at(u(reach(3)), half / 3),
				at(u(reach(4) * 0.6), half),
				at(u(0), half)
			], colors[end % colors.length]);
		});

		// Shards scattered on the floor on both sides
		const count = Math.max(4, Math.round(length / (s * 0.1)));
		for (let i = 0; i < count; ++i) {
			const u = length * (0.1 + (rnd(100 + i) * 0.8));
			const side = rnd(200 + i) < 0.5 ? -1 : 1;
			const v = side * (t * 0.5 + (rnd(300 + i) * s * 0.4));
			const centre = at(u, v);
			const size = s * (0.03 + (rnd(400 + i) * 0.05));
			const turn = rnd(500 + i) * Math.PI * 2;
			const corner = (a: number, r: number) => ({ x: centre.x + (Math.cos(turn + a) * r), y: centre.y + (Math.sin(turn + a) * r) });
			ctx.save();
			ctx.globalAlpha = 0.85;
			ctx.lineWidth = Math.max(0.5, s * 0.008);
			fillShape([ corner(0, size), corner(2.1, size * 0.6), corner(4.0, size * 0.9) ], colors[Math.floor(rnd(600 + i) * colors.length)]);
			ctx.restore();
		}

		this.drawDoorPosts(seg, post);
	};

	// A window of coloured glass in lead cames
	private drawStainedGlass = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const s = this.size;
		const post = t * 1.15;
		const frame = this.spanRect(seg, t * 0.7, 0, horizontal);
		const pane = this.spanRect(seg, t * 0.4, post * 0.4, horizontal);
		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
		ctx.shadowBlur = s * 0.15;
		ctx.shadowOffsetY = s * 0.05;
		ctx.fillStyle = '#5a534c';
		ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
		ctx.restore();
		const palette = [ '#b02a30', '#2a4ab0', '#d8a830', '#2a8a4a', '#7a3aa0', '#d06a20' ];
		const length = horizontal ? pane.w : pane.h;
		const count = Math.max(2, Math.round(length / (s * 0.16)));
		for (let i = 0; i < count; ++i) {
			const d = (length * i) / count;
			const k = Math.round(((horizontal ? pane.x : pane.y) + d) / Math.max(1, s * 0.16));
			const fixed = Math.round((horizontal ? seg.a.y : seg.a.x) / s);
			ctx.fillStyle = palette[Math.floor(hash(k, fixed, 1550) * palette.length)];
			if (horizontal) {
				ctx.fillRect(pane.x + d, pane.y, length / count, pane.h);
			} else {
				ctx.fillRect(pane.x, pane.y + d, pane.w, length / count);
			}
		}
		// Lead between the pieces, and a glint
		ctx.strokeStyle = '#141213';
		ctx.lineWidth = Math.max(1, s * 0.015);
		ctx.beginPath();
		for (let i = 1; i < count; ++i) {
			const d = (length * i) / count;
			if (horizontal) {
				ctx.moveTo(pane.x + d, pane.y);
				ctx.lineTo(pane.x + d, pane.y + pane.h);
			} else {
				ctx.moveTo(pane.x, pane.y + d);
				ctx.lineTo(pane.x + pane.w, pane.y + d);
			}
		}
		ctx.stroke();
		ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
		if (horizontal) {
			ctx.fillRect(pane.x, pane.y, pane.w, pane.h * 0.35);
		} else {
			ctx.fillRect(pane.x, pane.y, pane.w * 0.35, pane.h);
		}
		ctx.strokeRect(pane.x, pane.y, pane.w, pane.h);
		this.drawDoorPosts(seg, post);
	};

	// A hanging curtain in soft folds: it hides what's behind it but anyone can walk through
	private drawCurtain = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const s = this.size;
		const span = this.spanRect(seg, t * 0.55, 0, horizontal);
		const length = horizontal ? span.w : span.h;
		const depth = horizontal ? span.h : span.w;
		const folds = Math.max(2, Math.round(length / (s * 0.2)));
		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
		ctx.shadowBlur = s * 0.1;
		ctx.shadowOffsetY = s * 0.04;
		ctx.beginPath();
		// One wavy edge, back along the other
		for (let i = 0; i <= folds * 4; ++i) {
			const d = (length * i) / (folds * 4);
			const wave = Math.sin((i / 4) * Math.PI * 2) * depth * 0.25;
			const x = horizontal ? span.x + d : span.x + (depth * 0.1) + wave;
			const y = horizontal ? span.y + (depth * 0.1) + wave : span.y + d;
			ctx.lineTo(x, y);
		}
		for (let i = folds * 4; i >= 0; --i) {
			const d = (length * i) / (folds * 4);
			const wave = Math.sin((i / 4) * Math.PI * 2) * depth * 0.25;
			const x = horizontal ? span.x + d : span.x + (depth * 0.9) + wave;
			const y = horizontal ? span.y + (depth * 0.9) + wave : span.y + d;
			ctx.lineTo(x, y);
		}
		ctx.closePath();
		ctx.fillStyle = 'rgb(130, 30, 45)';
		ctx.fill();
		ctx.restore();
		// Shading on each fold
		ctx.save();
		ctx.clip();
		for (let i = 0; i < folds; ++i) {
			const d = (length * i) / folds;
			const fg = horizontal ? ctx.createLinearGradient(span.x + d, 0, span.x + d + (length / folds), 0) : ctx.createLinearGradient(0, span.y + d, 0, span.y + d + (length / folds));
			fg.addColorStop(0, 'rgba(0, 0, 0, 0.35)');
			fg.addColorStop(0.5, 'rgba(255, 200, 200, 0.15)');
			fg.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
			ctx.fillStyle = fg;
			if (horizontal) {
				ctx.fillRect(span.x + d, span.y - depth, length / folds, depth * 3);
			} else {
				ctx.fillRect(span.x - depth, span.y + d, depth * 3, length / folds);
			}
		}
		ctx.restore();
		// The rod it hangs from
		ctx.strokeStyle = '#c8a050';
		ctx.lineWidth = Math.max(1, s * 0.02);
		ctx.beginPath();
		ctx.moveTo(seg.a.x, seg.a.y);
		ctx.lineTo(seg.b.x, seg.b.y);
		ctx.stroke();
	};

	// A shimmering barrier between two emitters: it can be seen through but not crossed
	private drawForceField = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const s = this.size;
		const span = this.spanRect(seg, t * 0.9, 0, horizontal);
		ctx.save();
		ctx.shadowColor = 'rgba(80, 200, 255, 0.9)';
		ctx.shadowBlur = s * 0.3;
		const g = horizontal ? ctx.createLinearGradient(0, span.y, 0, span.y + span.h) : ctx.createLinearGradient(span.x, 0, span.x + span.w, 0);
		g.addColorStop(0, 'rgba(80, 200, 255, 0.05)');
		g.addColorStop(0.5, 'rgba(160, 235, 255, 0.75)');
		g.addColorStop(1, 'rgba(80, 200, 255, 0.05)');
		ctx.fillStyle = g;
		ctx.fillRect(span.x, span.y, span.w, span.h);
		ctx.restore();
		if (this.detailed) {
			// Interference bands
			const length = horizontal ? span.w : span.h;
			ctx.strokeStyle = 'rgba(220, 250, 255, 0.5)';
			ctx.lineWidth = Math.max(0.5, s * 0.01);
			ctx.beginPath();
			for (let d = 0; d < length; d += s * 0.12) {
				if (horizontal) {
					ctx.moveTo(span.x + d, span.y + (span.h * 0.2));
					ctx.lineTo(span.x + d + (s * 0.05), span.y + (span.h * 0.8));
				} else {
					ctx.moveTo(span.x + (span.w * 0.2), span.y + d);
					ctx.lineTo(span.x + (span.w * 0.8), span.y + d + (s * 0.05));
				}
			}
			ctx.stroke();
		}
		this.drawDoorPosts(seg, t * 1.2, '#3a4450', '#80d8ff');
	};

	// #endregion

	// A door is a framed, iron-banded leaf, outlined so it stands out on any floor.
	// A doorway more than a square and a half wide (in one straight wall) has a pair of doors, which meet in the middle
	private doorLeaves = (seg: Segment, horizontal: boolean): { seg: Segment, part: 'whole' | 'first' | 'second' }[] => {
		const start = { x: Math.min(seg.a.x, seg.b.x), y: Math.min(seg.a.y, seg.b.y) };
		const end = { x: Math.max(seg.a.x, seg.b.x), y: Math.max(seg.a.y, seg.b.y) };
		const length = horizontal ? end.x - start.x : end.y - start.y;
		if (length <= this.size * 1.5) {
			return [ { seg: seg, part: 'whole' } ];
		}
		const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
		return [
			{ seg: { a: start, b: middle }, part: 'first' },
			{ seg: { a: middle, b: end }, part: 'second' }
		];
	};

	// A door swung open on its hinge (at the wall's first end, or for a pair of doors at each end), standing out into the room at an angle
	private drawOpenDoor = (seg: Segment, t: number, horizontal: boolean) => {
		const ctx = this.ctx;
		const post = t * 1.25;
		const inset = post * 0.35;
		this.doorLeaves(seg, horizontal).forEach(leaf => {
			const second = leaf.part === 'second';
			// The second of a pair hangs from the far post
			const corner = second ?
				{ x: Math.max(leaf.seg.a.x, leaf.seg.b.x), y: Math.max(leaf.seg.a.y, leaf.seg.b.y) }
				: { x: Math.min(leaf.seg.a.x, leaf.seg.b.x), y: Math.min(leaf.seg.a.y, leaf.seg.b.y) };
			const back = second ? -inset : inset;
			const hinge = horizontal ? { x: corner.x + back, y: corner.y } : { x: corner.x, y: corner.y + back };
			// Swung most of the way open, clockwise for a horizontal door and anticlockwise for a vertical one,
			// so both open towards the same side of the map (and the second of a pair the other way, so it opens to that side too)
			const angle = (horizontal ? 1 : -1) * (second ? -1 : 1) * Math.PI * 0.42;
			ctx.save();
			ctx.translate(hinge.x, hinge.y);
			ctx.rotate(angle);
			ctx.translate(-hinge.x, -hinge.y);
			this.drawDoorLeaf(leaf.seg, t, horizontal, leaf.part);
			ctx.restore();
		});
		this.drawDoorPosts(seg, post);
	};

	private drawDoor = (seg: Segment, t: number, horizontal: boolean) => {
		this.doorLeaves(seg, horizontal).forEach(leaf => this.drawDoorLeaf(leaf.seg, t, horizontal, leaf.part));
		this.drawDoorPosts(seg, t * 1.25);
	};

	// One of a pair of doors is set back from its own post only, and has its handle near where the two meet
	private drawDoorLeaf = (seg: Segment, t: number, horizontal: boolean, part: 'whole' | 'first' | 'second' = 'whole') => {
		const ctx = this.ctx;
		const x1 = Math.min(seg.a.x, seg.b.x);
		const y1 = Math.min(seg.a.y, seg.b.y);
		const x2 = Math.max(seg.a.x, seg.b.x);
		const y2 = Math.max(seg.a.y, seg.b.y);
		const length = horizontal ? x2 - x1 : y2 - y1;
		const dt = t * 0.9;
		const post = t * 1.25;
		const inset = post * 0.35;
		const seam = Math.max(0.5, t * 0.06);
		const before = part === 'second' ? seam : inset;
		const after = part === 'first' ? seam : inset;

		// Door leaf, set between the posts
		const rx = horizontal ? x1 + before : x1 - (dt / 2);
		const ry = horizontal ? y1 - (dt / 2) : y1 + before;
		const rw = horizontal ? length - before - after : dt;
		const rh = horizontal ? dt : length - before - after;

		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
		ctx.shadowBlur = this.size * 0.2;
		ctx.shadowOffsetY = this.size * 0.06;
		const g = horizontal ? ctx.createLinearGradient(0, ry, 0, ry + rh) : ctx.createLinearGradient(rx, 0, rx + rw, 0);
		g.addColorStop(0, '#a0612e');
		g.addColorStop(1, '#5e3516');
		ctx.fillStyle = g;
		ctx.fillRect(rx, ry, rw, rh);
		ctx.restore();

		if (this.detailed) {
			ctx.save();
			ctx.beginPath();
			ctx.rect(rx, ry, rw, rh);
			ctx.clip();

			// Planks run across the doorway
			ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
			ctx.lineWidth = Math.max(1, this.size * 0.015);
			ctx.beginPath();
			const planks = Math.max(2, Math.round(length / (this.size * 0.25)));
			for (let i = 1; i < planks; ++i) {
				if (horizontal) {
					const x = rx + (rw * i / planks);
					ctx.moveTo(x, ry);
					ctx.lineTo(x, ry + rh);
				} else {
					const y = ry + (rh * i / planks);
					ctx.moveTo(rx, y);
					ctx.lineTo(rx + rw, y);
				}
			}
			ctx.stroke();

			// Iron bands near each end
			ctx.fillStyle = '#2a2a2e';
			const band = Math.max(1.5, this.size * 0.05);
			[ 0.22, 0.78 ].forEach(f => {
				if (horizontal) {
					ctx.fillRect(rx + (rw * f) - (band / 2), ry, band, rh);
				} else {
					ctx.fillRect(rx, ry + (rh * f) - (band / 2), rw, band);
				}
			});
			ctx.restore();

			// Ring handle in the middle (of a pair of doors, near where they meet)
			const along = part === 'first' ? 0.88 : (part === 'second' ? 0.12 : 0.5);
			const cx = horizontal ? rx + (rw * along) : rx + (rw / 2);
			const cy = horizontal ? ry + (rh / 2) : ry + (rh * along);
			ctx.strokeStyle = '#c9b48a';
			ctx.lineWidth = Math.max(1, this.size * 0.02);
			ctx.beginPath();
			ctx.arc(cx, cy, Math.max(1.5, dt * 0.22), 0, Math.PI * 2);
			ctx.stroke();
		}

		// Dark outline so the door reads on light or wooden floors
		ctx.strokeStyle = '#141213';
		ctx.lineWidth = Math.max(1, this.size * 0.025);
		ctx.strokeRect(rx, ry, rw, rh);
	};

	// #endregion

	// #region Lighting

	// Everything the canvas has painted that lighting should apply to: floors and walls, not the page behind
	private paintMask = (ctx: CanvasRenderingContext2D) => {
		this.tiles.forEach(tile => ctx.fill(this.tilePath(tile)));
		ctx.save();
		ctx.lineCap = 'square';
		ctx.strokeStyle = ctx.fillStyle;
		ctx.lineWidth = this.wallThickness() * 1.15;
		ctx.beginPath();
		this.walls
			.filter(wall => !MapCanvasRenderer.lumpyWalls.includes(this.wallLook(wall)))
			.flatMap(this.wallPieces)
			.forEach(seg => {
				ctx.moveTo(seg.a.x, seg.a.y);
				ctx.lineTo(seg.b.x, seg.b.y);
			});
		ctx.stroke();
		// Lumpy walls (rock, earth, hedge) use their actual shapes
		this.walls
			.filter(wall => MapCanvasRenderer.lumpyWalls.includes(this.wallLook(wall)))
			.forEach(wall => {
				if (TacticalMapLogic.isSteppedWall(wall)) {
					// Lumps follow the grid, so for a wall at an angle the mask is just a thick line along it
					ctx.lineWidth = this.wallThickness() * 1.6;
					ctx.beginPath();
					this.wallPieces(wall).forEach(seg => {
						ctx.moveTo(seg.a.x, seg.a.y);
						ctx.lineTo(seg.b.x, seg.b.y);
					});
					ctx.stroke();
					return;
				}
				const seg = this.wallSegment(wall);
				this.rockLumps(seg, this.wallThickness(), seg.a.y === seg.b.y).lumps.forEach(l => ctx.fill(l));
			});
		ctx.restore();
	};

	private createLayer = () => {
		const canvas = this.ctx.canvas;
		const layer = document.createElement('canvas');
		layer.width = canvas.width;
		layer.height = canvas.height;
		const lctx = layer.getContext('2d')!;
		const scale = canvas.width / this.width;
		lctx.scale(scale, scale);
		return { layer, lctx };
	};

	private drawLayer = (layer: HTMLCanvasElement) => {
		const ctx = this.ctx;
		ctx.save();
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.drawImage(layer, 0, 0);
		ctx.restore();
	};

	// How strongly a light flickers: gentle through the middle of the range, building steeply towards the top,
	// so the most flickery lights gutter and lurch rather than just shimmer
	private static flickerStrength = (amount: number) => amount + (2 * (amount ** 4));

	private getFlicker = (light: MapLight, phase: number, time: number) => {
		const amount = light.flicker || 0;
		if ((amount <= 0) || (time === 0)) {
			return { radius: 1, alpha: 1 };
		}
		// A fast, uneven flutter that only really shows at the flickery end
		const jitter = amount ** 2;
		const wave = (
			Math.sin((time * 9) + phase)
			+ (Math.sin((time * 14.7) + (phase * 1.9)) * 0.6)
			+ (Math.sin((time * 3.1) + (phase * 0.7)) * 0.8)
			+ (Math.sin((time * 23.3) + (phase * 2.3)) * Math.sin((time * 5.3) + phase) * jitter)
		) / (2.4 + jitter);
		const strength = MapCanvasRenderer.flickerStrength(amount);
		return { radius: 1 + (wave * 0.1 * strength), alpha: 1 - (strength * 0.18 * (0.5 - (wave * 0.5))) };
	};

	// The edges that cast shadows: walls, and the sides of furniture, that block line of sight
	private getShadowSegments = (walls: MapWall[], furniture: MapFurniture[]) => {
		const segments = walls
			.filter(w => w.blocksLineOfSight)
			.flatMap(this.wallPieces);
		furniture
			.filter(f => f.blocksLineOfSight)
			.forEach(f => {
				const left = this.px(f.position.x);
				const top = this.py(f.position.y);
				const right = left + (f.dimensions.width * this.size);
				const bottom = top + (f.dimensions.height * this.size);
				segments.push(
					{ a: { x: left, y: top }, b: { x: right, y: top } },
					{ a: { x: right, y: top }, b: { x: right, y: bottom } },
					{ a: { x: right, y: bottom }, b: { x: left, y: bottom } },
					{ a: { x: left, y: bottom }, b: { x: left, y: top } }
				);
			});
		return segments;
	};

	private getLightGeometry = () => {
		if (!this.lightGeometry) {
			const segments = this.getShadowSegments(this.walls, this.furniture);

			this.lightGeometry = this.lights.map(light => {
				const centre = { x: this.px(light.position.x) + (this.size / 2), y: this.py(light.position.y) + (this.size / 2) };
				const radius = light.radius * this.size;
				// Flickering lights can swell beyond their radius
				const polygon = MapCanvasRenderer.visibilityPolygon(centre, radius * (1 + (0.1 * MapCanvasRenderer.flickerStrength(light.flicker || 0))), segments);
				let phase = 0;
				for (let n = 0; n < light.id.length; ++n) {
					phase = (phase + (light.id.charCodeAt(n) * (n + 1))) % 628;
				}
				return { light, centre, radius, polygon, phase: phase / 100 };
			});
		}
		return this.lightGeometry;
	};

	/**
	 * Light from another level, where it gets through the floors in between: cut out of the darkness, and painted (in its colour) on a layer for the floor.
	 * From above, it falls straight through the gaps; from below, it comes up through them and spills a little way onto the floor around them.
	 */
	private paintLightFromOtherLevels = (mask: CanvasRenderingContext2D, bloom: CanvasRenderingContext2D) => {
		this.otherLights.forEach(other => {
			const centre = { x: this.px(other.light.position.x) + (this.size / 2), y: this.py(other.light.position.y) + (this.size / 2) };
			const radius = other.light.radius * this.size;
			const polygon = MapCanvasRenderer.polygonPath(MapCanvasRenderer.visibilityPolygon(centre, radius, this.getShadowSegments(other.walls, other.furniture)));
			const c = parseColor(other.light.color);

			const { layer, lctx } = this.createLayer();
			lctx.save();
			lctx.clip(polygon);
			let g = lctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, radius);
			// Dimmer than it is on its own level (from below, it has to spill out from the gaps, so it starts out brighter)
			g.addColorStop(0, other.fromBelow ? 'rgba(0, 0, 0, 1)' : 'rgba(0, 0, 0, 0.8)');
			g.addColorStop(0.5, other.fromBelow ? 'rgba(0, 0, 0, 0.7)' : 'rgba(0, 0, 0, 0.45)');
			g.addColorStop(1, 'rgba(0, 0, 0, 0)');
			lctx.fillStyle = g;
			lctx.fillRect(0, 0, this.width, this.height);
			lctx.restore();
			if (other.fromBelow) {
				// The gaps, blurred so that they spread out onto the floor around them
				const { layer: gaps, lctx: gctx } = this.createLayer();
				gctx.fillStyle = 'black';
				gctx.fillRect(0, 0, this.width, this.height);
				gctx.globalCompositeOperation = 'destination-out';
				other.floors.forEach(tile => gctx.fill(this.tilePath(tile)));
				lctx.save();
				lctx.setTransform(1, 0, 0, 1, 0, 0);
				lctx.globalCompositeOperation = 'destination-in';
				// Spilling out about a square and a half; drawn twice, so it's still fairly strong at the edge of the gap
				const spill = document.createElement('canvas');
				spill.width = gaps.width;
				spill.height = gaps.height;
				const sctx = spill.getContext('2d')!;
				sctx.filter = `blur(${this.size * 1.5 * (layer.width / this.width)}px)`;
				sctx.drawImage(gaps, 0, 0);
				sctx.drawImage(gaps, 0, 0);
				lctx.drawImage(spill, 0, 0);
				lctx.restore();
			} else {
				lctx.globalCompositeOperation = 'destination-out';
				lctx.fillStyle = 'black';
				other.floors.forEach(tile => lctx.fill(this.tilePath(tile)));
			}

			mask.save();
			mask.setTransform(1, 0, 0, 1, 0, 0);
			mask.globalCompositeOperation = 'destination-out';
			mask.drawImage(layer, 0, 0);
			mask.restore();

			// The same shape again, in the light's colour
			lctx.globalCompositeOperation = 'source-in';
			g = lctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, radius);
			g.addColorStop(0, rgba(c, 0.6));
			g.addColorStop(1, rgba(c, 0));
			lctx.fillStyle = g;
			lctx.fillRect(0, 0, this.width, this.height);
			bloom.save();
			bloom.setTransform(1, 0, 0, 1, 0, 0);
			bloom.drawImage(layer, 0, 0);
			bloom.restore();
		});
	};

	private drawLighting = (time: number) => {
		// A level with no lights of its own isn't dark, whatever is lit on other levels; their light still colours its floor where it gets through
		if (!TacticalMapLogic.isLevelDark(this.map)) {
			this.drawVignette();
			if (this.otherLights.length > 0) {
				if (!this.bloomFromOtherLevels) {
					const { layer: bloom, lctx: bloomCtx } = this.createLayer();
					this.paintLightFromOtherLevels(this.createLayer().lctx, bloomCtx);
					this.bloomFromOtherLevels = bloom;
				}
				this.drawBloomFromOtherLevels();
			}
			return;
		}

		const ctx = this.ctx;

		// Darkness over the floors and walls, with holes cut where light reaches
		if (!this.darkBase) {
			const { layer: base, lctx: bctx } = this.createLayer();
			// Paint the shape solid, then tint it, so overlapping shapes don't darken twice
			bctx.fillStyle = 'black';
			this.paintMask(bctx);
			bctx.globalCompositeOperation = 'source-in';
			bctx.fillStyle = this.display === TacticalMapDisplayType.Player ? 'rgba(6, 5, 8, 0.9)' : 'rgba(6, 5, 8, 0.62)';
			bctx.fillRect(0, 0, this.width, this.height);
			const { layer: bloom, lctx: bloomCtx } = this.createLayer();
			this.paintLightFromOtherLevels(bctx, bloomCtx);
			this.darkBase = base;
			this.bloomFromOtherLevels = this.otherLights.length > 0 ? bloom : null;
		}
		if (!this.frameLayer) {
			this.frameLayer = this.createLayer();
		}
		const { layer: dark, lctx: dctx } = this.frameLayer;
		dctx.save();
		dctx.setTransform(1, 0, 0, 1, 0, 0);
		dctx.globalCompositeOperation = 'source-over';
		dctx.clearRect(0, 0, dark.width, dark.height);
		dctx.drawImage(this.darkBase, 0, 0);
		dctx.restore();
		dctx.globalCompositeOperation = 'destination-out';

		const lit = (this.leaveOutLights ? [] : this.getLightGeometry()).map(l => {
			const flicker = this.getFlicker(l.light, l.phase, time);
			return { ...l, radius: l.radius * flicker.radius, alpha: flicker.alpha };
		});

		lit.forEach(({ centre, radius, polygon, alpha }) => {
			const g = dctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, radius);
			g.addColorStop(0, `rgba(0, 0, 0, ${alpha})`);
			g.addColorStop(0.5, `rgba(0, 0, 0, ${0.6 * alpha})`);
			g.addColorStop(1, 'rgba(0, 0, 0, 0)');
			dctx.fillStyle = g;
			dctx.fill(MapCanvasRenderer.polygonPath(polygon));
		});

		this.drawLayer(dark);

		// Warm colour bloom inside each light's reach
		const floor = this.getFloorPath();
		this.drawBloomFromOtherLevels();

		lit.forEach(({ light, centre, radius, polygon, alpha }) => {
			const c = parseColor(light.color);
			ctx.save();
			ctx.clip(floor);
			ctx.clip(MapCanvasRenderer.polygonPath(polygon));
			ctx.globalCompositeOperation = 'soft-light';
			let g = ctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, radius);
			g.addColorStop(0, rgba(c, 0.7 * alpha));
			g.addColorStop(1, rgba(c, 0));
			ctx.fillStyle = g;
			ctx.fillRect(centre.x - radius, centre.y - radius, radius * 2, radius * 2);
			ctx.globalCompositeOperation = 'lighter';
			g = ctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, radius * 0.6);
			g.addColorStop(0, rgba(c, 0.18 * alpha));
			g.addColorStop(1, rgba(c, 0));
			ctx.fillStyle = g;
			ctx.fillRect(centre.x - radius, centre.y - radius, radius * 2, radius * 2);
			ctx.restore();
		});

		lit.forEach(({ light, centre, alpha }) => this.drawFlame(light, centre, alpha));
	};

	private drawFlame = (light: MapLight, centre: Point, alpha: number) => {
		const ctx = this.ctx;
		const c = parseColor(light.color);
		const r = this.size * 0.45 * (0.9 + (alpha * 0.1));
		ctx.save();
		ctx.globalCompositeOperation = 'lighter';
		const g = ctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, r);
		g.addColorStop(0, `rgba(255, 250, 230, ${0.95 * alpha})`);
		g.addColorStop(0.25, rgba(c, 0.8 * alpha));
		g.addColorStop(1, rgba(c, 0));
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.arc(centre.x, centre.y, r, 0, Math.PI * 2);
		ctx.fill();
		ctx.restore();
	};

	// Light only lands on the floor: through a window it must not spill onto the page behind
	private getFloorPath = () => {
		if (!this.floorPath) {
			const floor = new Path2D();
			this.tiles.forEach(tile => floor.addPath(this.tilePath(tile)));
			this.floorPath = floor;
		}
		return this.floorPath;
	};

	private drawBloomFromOtherLevels = () => {
		if (!this.bloomFromOtherLevels) {
			return;
		}
		const ctx = this.ctx;
		ctx.save();
		ctx.clip(this.getFloorPath());
		ctx.globalCompositeOperation = 'soft-light';
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.drawImage(this.bloomFromOtherLevels, 0, 0);
		ctx.restore();
	};

	private drawVignette = () => {
		const { layer, lctx } = this.createLayer();
		lctx.fillStyle = 'black';
		this.paintMask(lctx);
		lctx.globalCompositeOperation = 'source-in';
		const cx = this.width / 2;
		const cy = this.height / 2;
		const r = Math.hypot(cx, cy);
		const g = lctx.createRadialGradient(cx, cy, r * 0.35, cx, cy, r);
		g.addColorStop(0, 'rgba(0, 0, 0, 0)');
		g.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
		lctx.fillStyle = g;
		lctx.fillRect(0, 0, this.width, this.height);
		this.drawLayer(layer);
	};

	// #endregion

	// #region Visibility

	private static polygonPath = (points: Point[]) => {
		const path = new Path2D();
		points.forEach((p, i) => (i === 0 ? path.moveTo(p.x, p.y) : path.lineTo(p.x, p.y)));
		path.closePath();
		return path;
	};

	// Classic 2D shadow casting: cast rays at every wall endpoint (and either side of it), keep the nearest hit
	static visibilityPolygon = (origin: Point, radius: number, walls: Segment[]): Point[] => {
		const box: Segment[] = [
			{ a: { x: origin.x - radius, y: origin.y - radius }, b: { x: origin.x + radius, y: origin.y - radius } },
			{ a: { x: origin.x + radius, y: origin.y - radius }, b: { x: origin.x + radius, y: origin.y + radius } },
			{ a: { x: origin.x + radius, y: origin.y + radius }, b: { x: origin.x - radius, y: origin.y + radius } },
			{ a: { x: origin.x - radius, y: origin.y + radius }, b: { x: origin.x - radius, y: origin.y - radius } }
		];
		const nearby = walls.filter(w => {
			const minX = Math.min(w.a.x, w.b.x);
			const maxX = Math.max(w.a.x, w.b.x);
			const minY = Math.min(w.a.y, w.b.y);
			const maxY = Math.max(w.a.y, w.b.y);
			return (maxX >= origin.x - radius) && (minX <= origin.x + radius) && (maxY >= origin.y - radius) && (minY <= origin.y + radius);
		});
		const segments = [ ...box, ...nearby ];

		const angles: number[] = [];
		segments.forEach(s => {
			[ s.a, s.b ].forEach(p => {
				const a = Math.atan2(p.y - origin.y, p.x - origin.x);
				angles.push(a - 0.0001, a, a + 0.0001);
			});
		});

		const hits: { angle: number, point: Point }[] = [];
		angles.forEach(angle => {
			const dx = Math.cos(angle);
			const dy = Math.sin(angle);
			let best: Point | null = null;
			let bestT = Infinity;
			segments.forEach(s => {
				const sx = s.b.x - s.a.x;
				const sy = s.b.y - s.a.y;
				const denom = (dx * sy) - (dy * sx);
				if (Math.abs(denom) < 1e-9) {
					return;
				}
				const t = (((s.a.x - origin.x) * sy) - ((s.a.y - origin.y) * sx)) / denom;
				const u = (((s.a.x - origin.x) * dy) - ((s.a.y - origin.y) * dx)) / denom;
				if ((t >= 0) && (u >= -1e-6) && (u <= 1 + 1e-6) && (t < bestT)) {
					bestT = t;
					best = { x: origin.x + (dx * t), y: origin.y + (dy * t) };
				}
			});
			if (best) {
				hits.push({ angle, point: best });
			}
		});

		hits.sort((a, b) => a.angle - b.angle);
		return hits.map(h => h.point);
	};

	// #endregion
}
