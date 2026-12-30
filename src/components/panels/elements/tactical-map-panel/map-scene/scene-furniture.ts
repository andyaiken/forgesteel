import { CanvasTexture, DoubleSide, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, SRGBColorSpace } from 'three';
import { MapBoundaries, MapFurniture, MapFurnitureKind } from '@/models/tactical-map';
import { Point3, ShapeBuilder, seededRandom, shade } from '@/components/panels/elements/tactical-map-panel/map-scene/scene-shapes';
import { drawFurnitureArt, getFurnitureDefaultColor, isFlatFurniture } from '@/components/panels/elements/tactical-map-panel/map-canvas/map-furniture-art';

// The scene is measured in squares: a square is one unit across, the floor is at height 0, and map y runs along the scene's z axis.
// For scale, a wall is 0.9 high and a standee is about 1

// How many pixels to a square a piece's art is painted at
const ART_PIXELS = 96;

// The gap the art leaves round the edge of a piece's squares
const INSET = 0.06;

const WOOD = '#8A5A2B';
const DARK_WOOD = '#5A3A1E';
const IRON = '#3A3A3E';
const HULL = '#3A4450';
const FLAME = '#FF8A20';

// A place on a piece: across it, up from the floor, and down it
type Spot = [ number, number, number ];

interface RoundOptions {
	// Whether its top shows the piece's art
	art?: boolean;
	// How wide its top and its bottom are, compared with the size given (a top of 0 is a point)
	top?: number;
	bottom?: number;
	segments?: number;
}

/**
 * Makes one piece of furniture out of simple shapes. Places are measured from the middle of the piece, as its art is drawn:
 * x across it and z down it (before it's turned), and y up from the floor.
 * A shape can show the piece's art, as if it were projected down onto it from above; otherwise it's a plain colour.
 */
class Kit {
	constructor(
		readonly width: number,
		readonly depth: number,
		private readonly plain: ShapeBuilder,
		private readonly pictured: ShapeBuilder,
		private readonly place: (x: number, y: number, z: number) => Point3,
		private readonly locate: (x: number, z: number) => [ number, number ],
		private readonly glowing: ShapeBuilder
	) {}

	// The same piece turned a quarter turn, as art that's drawn the long way is turned
	private turned = () => new Kit(this.depth, this.width, this.plain, this.pictured, (x, y, z) => this.place(-z, y, x), (x, z) => this.locate(-z, x), this.glowing);

	// The same piece, but what's made with this gives off its own light: it's as bright in the dark as in the light
	aglow = () => new Kit(this.width, this.depth, this.glowing, this.glowing, this.place, this.locate, this.glowing);

	// The same piece measured along its length: x runs the long way, whichever way that is (as art that's drawn lengthwise is)
	lengthwise = () => (this.width >= this.depth) ? this : this.turned();

	// The same piece measured from end to end: z runs the long way (as art that's drawn top to bottom is)
	endwise = () => (this.depth >= this.width) ? this : this.turned();

	private face = (points: Spot[], color: string, art: boolean) => {
		const corners = points.map(([ x, y, z ]) => this.place(x, y, z));
		const uvs = points.map(([ x, , z ]) => this.locate(x, z));
		const into = art ? this.pictured : this.plain;
		const tint = art ? 0xffffff : color;
		if (corners.length === 3) {
			into.triangle(corners[0], corners[1], corners[2], tint, uvs);
		} else {
			into.quad(corners[0], corners[1], corners[2], corners[3], tint, uvs);
		}
	};

	box = (x1: number, x2: number, z1: number, z2: number, y1: number, y2: number, color: string, art = false) => {
		const corners: [ number, number ][] = [ [ x1, z1 ], [ x2, z1 ], [ x2, z2 ], [ x1, z2 ] ];
		corners.forEach(([ x, z ], n) => {
			const [ nextX, nextZ ] = corners[(n + 1) % 4];
			this.face([ [ x, y1, z ], [ nextX, y1, nextZ ], [ nextX, y2, nextZ ], [ x, y2, z ] ], color, false);
		});
		this.face(corners.map(([ x, z ]) => [ x, y2, z ]), color, art);
	};

	// An upright drum, cone or bowl, round or oval
	round = (cx: number, cz: number, rx: number, rz: number, y1: number, y2: number, color: string, options: RoundOptions = {}) => {
		const top = options.top ?? 1;
		const bottom = options.bottom ?? 1;
		const segments = options.segments ?? 18;
		const at = (n: number, scale: number, y: number): [ number, number, number ] => {
			const angle = (n / segments) * Math.PI * 2;
			return [ cx + (Math.cos(angle) * rx * scale), y, cz + (Math.sin(angle) * rz * scale) ];
		};
		for (let n = 0; n < segments; ++n) {
			if (top > 0) {
				this.face([ at(n, bottom, y1), at(n + 1, bottom, y1), at(n + 1, top, y2), at(n, top, y2) ], color, false);
				this.face([ at(n, top, y2), at(n + 1, top, y2), [ cx, y2, cz ] ], color, !!options.art);
			} else {
				this.face([ at(n, bottom, y1), at(n + 1, bottom, y1), [ cx, y2, cz ] ], color, !!options.art);
			}
		}
	};

	// A mound, or the top half of a ball
	dome = (cx: number, cz: number, rx: number, rz: number, y: number, height: number, color: string, art = false) => {
		const segments = 16;
		const rings = 4;
		const at = (n: number, ring: number): [ number, number, number ] => {
			const angle = (n / segments) * Math.PI * 2;
			const lift = (ring / rings) * (Math.PI / 2);
			return [ cx + (Math.cos(angle) * rx * Math.cos(lift)), y + (Math.sin(lift) * height), cz + (Math.sin(angle) * rz * Math.cos(lift)) ];
		};
		for (let ring = 0; ring < rings; ++ring) {
			for (let n = 0; n < segments; ++n) {
				if (ring === rings - 1) {
					this.face([ at(n, ring), at(n + 1, ring), [ cx, y + height, cz ] ], color, art);
				} else {
					this.face([ at(n, ring), at(n + 1, ring), at(n + 1, ring + 1), at(n, ring + 1) ], color, art);
				}
			}
		}
	};

	// A drum lying on its side, along x or along z, with its middle this high
	tube = (along: 'x' | 'z', from: number, to: number, across: number, y: number, radius: number, color: string) => {
		const segments = 14;
		const at = (n: number, end: number): [ number, number, number ] => {
			const angle = (n / segments) * Math.PI * 2;
			const out = across + (Math.cos(angle) * radius);
			const up = y + (Math.sin(angle) * radius);
			return along === 'x' ? [ end, up, out ] : [ out, up, end ];
		};
		const middle = (end: number): [ number, number, number ] => along === 'x' ? [ end, y, across ] : [ across, y, end ];
		for (let n = 0; n < segments; ++n) {
			this.face([ at(n, from), at(n + 1, from), at(n + 1, to), at(n, to) ], color, false);
			[ from, to ].forEach(end => this.face([ at(n, end), at(n + 1, end), middle(end) ], color, false));
		}
	};

	// A flat piece with three or four corners, wherever they are
	sheet = (points: Spot[], color: string, art = false) => this.face(points, color, art);

	// A cone whose point can be off to one side
	spike = (cx: number, cz: number, radius: number, y: number, tip: Spot, color: string, segments = 6) => {
		const at = (n: number): Spot => {
			const angle = (n / segments) * Math.PI * 2;
			return [ cx + (Math.cos(angle) * radius), y, cz + (Math.sin(angle) * radius) ];
		};
		for (let n = 0; n < segments; ++n) {
			this.face([ at(n), at(n + 1), tip ], color, false);
		}
	};

	// A square post
	post = (x: number, z: number, size: number, y1: number, y2: number, color: string) => {
		this.box(x - (size / 2), x + (size / 2), z - (size / 2), z + (size / 2), y1, y2, color);
	};

	// A ball, or one that's been squashed or stretched
	ball = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, color: string) => {
		const segments = 12;
		const rings = 8;
		const at = (n: number, ring: number): [ number, number, number ] => {
			const angle = (n / segments) * Math.PI * 2;
			const lift = ((ring / rings) - 0.5) * Math.PI;
			return [ cx + (Math.cos(angle) * rx * Math.cos(lift)), cy + (Math.sin(lift) * ry), cz + (Math.sin(angle) * rz * Math.cos(lift)) ];
		};
		for (let ring = 0; ring < rings; ++ring) {
			for (let n = 0; n < segments; ++n) {
				this.face([ at(n, ring), at(n + 1, ring), at(n + 1, ring + 1), at(n, ring + 1) ], color, false);
			}
		}
	};

	/**
	 * A shape with the same outline all the way along it, running along x or along z: its outline is given as places across it and up,
	 * going round it (and bulging outwards everywhere). The top of an arch, a wedge, a lid.
	 */
	extrude = (along: 'x' | 'z', from: number, to: number, outline: [ number, number ][], color: string, art: number[] = []) => {
		const at = ([ across, up ]: [ number, number ], end: number): Spot => along === 'x' ? [ end, up, across ] : [ across, up, end ];
		outline.forEach((point, n) => {
			const next = outline[(n + 1) % outline.length];
			this.face([ at(point, from), at(next, from), at(next, to), at(point, to) ], color, art.includes(n));
		});
		[ from, to ].forEach(end => {
			for (let n = 1; n < outline.length - 1; ++n) {
				this.face([ at(outline[0], end), at(outline[n], end), at(outline[n + 1], end) ], color, false);
			}
		});
	};

	// An upright shape with the same outline all the way up it (which bulges outwards everywhere)
	prism = (outline: [ number, number ][], y1: number, y2: number, color: string, art = false) => {
		outline.forEach(([ x, z ], n) => {
			const [ nextX, nextZ ] = outline[(n + 1) % outline.length];
			this.face([ [ x, y1, z ], [ nextX, y1, nextZ ], [ nextX, y2, nextZ ], [ x, y2, z ] ], color, false);
		});
		for (let n = 1; n < outline.length - 1; ++n) {
			this.face([ outline[0], outline[n], outline[n + 1] ].map(([ x, z ]): Spot => [ x, y2, z ]), color, art);
		}
	};

	// A box lying at any angle on the floor
	slab = (cx: number, cz: number, angle: number, length: number, width: number, y1: number, y2: number, color: string, art = false) => {
		const cos = Math.cos(angle);
		const sin = Math.sin(angle);
		const corner = (a: number, b: number): [ number, number ] => {
			return [ cx + ((a * cos * length) / 2) - ((b * sin * width) / 2), cz + ((a * sin * length) / 2) + ((b * cos * width) / 2) ];
		};
		this.prism([ corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1) ], y1, y2, color, art);
	};

	// A square bar from one place to another, at any slant
	beam = (from: Spot, to: Spot, thickness: number, color: string) => {
		const cross = (a: number[], b: number[]) => [ (a[1] * b[2]) - (a[2] * b[1]), (a[2] * b[0]) - (a[0] * b[2]), (a[0] * b[1]) - (a[1] * b[0]) ];
		const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) || 1;
		const along = [ (to[0] - from[0]) / length, (to[1] - from[1]) / length, (to[2] - from[2]) / length ];
		const side = cross(along, Math.abs(along[1]) > 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ]);
		const sideLength = Math.hypot(side[0], side[1], side[2]) || 1;
		const a = side.map(v => ((v / sideLength) * thickness) / 2);
		const b = cross(along, a);
		const at = (p: Spot, s: number, t: number): Spot => [ p[0] + (a[0] * s) + (b[0] * t), p[1] + (a[1] * s) + (b[1] * t), p[2] + (a[2] * s) + (b[2] * t) ];
		const round = [ [ -1, -1 ], [ 1, -1 ], [ 1, 1 ], [ -1, 1 ] ];
		round.forEach(([ s, t ], n) => {
			const [ nextS, nextT ] = round[(n + 1) % 4];
			this.face([ at(from, s, t), at(from, nextS, nextT), at(to, nextS, nextT), at(to, s, t) ], color, false);
		});
		[ from, to ].forEach(end => this.face(round.map(([ s, t ]) => at(end, s, t)), color, false));
	};

	// An upright ring: a drum with a hole down its middle
	ring = (cx: number, cz: number, outer: number, inner: number, y1: number, y2: number, color: string, art = false, segments = 18) => {
		const at = (n: number, radius: number, y: number): Spot => {
			const angle = (n / segments) * Math.PI * 2;
			return [ cx + (Math.cos(angle) * radius), y, cz + (Math.sin(angle) * radius) ];
		};
		for (let n = 0; n < segments; ++n) {
			this.face([ at(n, outer, y1), at(n + 1, outer, y1), at(n + 1, outer, y2), at(n, outer, y2) ], color, false);
			this.face([ at(n, inner, y1), at(n + 1, inner, y1), at(n + 1, inner, y2), at(n, inner, y2) ], color, false);
			this.face([ at(n, inner, y2), at(n + 1, inner, y2), at(n + 1, outer, y2), at(n, outer, y2) ], color, art);
		}
	};

	// A wheel standing on its edge, its axle along x or along z
	wheel = (along: 'x' | 'z', at: number, across: number, radius: number, thickness: number, color: string) => {
		this.tube(along, at - (thickness / 2), at + (thickness / 2), across, radius, radius, color);
	};

	// Two slopes meeting at a ridge that runs the long way
	roof = (x1: number, x2: number, z1: number, z2: number, y1: number, y2: number, color: string, art = false) => {
		if ((x2 - x1) >= (z2 - z1)) {
			const ridge = (z1 + z2) / 2;
			this.face([ [ x1, y1, z1 ], [ x2, y1, z1 ], [ x2, y2, ridge ], [ x1, y2, ridge ] ], color, art);
			this.face([ [ x1, y1, z2 ], [ x2, y1, z2 ], [ x2, y2, ridge ], [ x1, y2, ridge ] ], color, art);
			[ x1, x2 ].forEach(x => this.face([ [ x, y1, z1 ], [ x, y1, z2 ], [ x, y2, ridge ] ], color, false));
		} else {
			const ridge = (x1 + x2) / 2;
			this.face([ [ x1, y1, z1 ], [ x1, y1, z2 ], [ ridge, y2, z2 ], [ ridge, y2, z1 ] ], color, art);
			this.face([ [ x2, y1, z1 ], [ x2, y1, z2 ], [ ridge, y2, z2 ], [ ridge, y2, z1 ] ], color, art);
			[ z1, z2 ].forEach(z => this.face([ [ x1, y1, z ], [ x2, y1, z ], [ ridge, y2, z ] ], color, false));
		}
	};
}

const darker = (color: string, factor: number) => `#${shade(color, factor).toString(16).padStart(6, '0')}`;

// Pieces whose tops show another piece's art, as what's drawn on their own is built instead
const ART_AS: Partial<Record<MapFurnitureKind, MapFurnitureKind>> = { 'bar-counter': 'table' };

// The colours of the spines of books
const SPINES = [ '#8A2B2B', '#2B4A8A', '#2B6A3A', '#8A6A2B', '#5A2B6A', '#6A6A6A' ];

// The edges of a piece, leaving a gap all round
const edges = (kit: Kit, gap = INSET) => ({
	x1: (-kit.width / 2) + gap,
	x2: (kit.width / 2) - gap,
	z1: (-kit.depth / 2) + gap,
	z2: (kit.depth / 2) - gap
});

// A leg inside each corner of a rectangle
const legs = (kit: Kit, x1: number, x2: number, z1: number, z2: number, height: number, size: number, color: string) => {
	[ x1 + (size / 2), x2 - (size / 2) ].forEach(x => [ z1 + (size / 2), z2 - (size / 2) ].forEach(z => kit.post(x, z, size, 0, height, color)));
};

// A fire: a few tongues of flame, each fat near the bottom and leaning to a point
const flame = (on: Kit, x: number, z: number, y: number, radius: number, height: number, rnd: () => number) => {
	const kit = on.aglow();
	const tongue = (tx: number, tz: number, r: number, tall: number, color: string, leanX: number, leanZ: number) => {
		kit.round(tx, tz, r, r, y, y + (tall * 0.25), color, { bottom: 0.5, segments: 8 });
		kit.round(tx, tz, r, r, y + (tall * 0.25), y + (tall * 0.55), color, { top: 0.65, segments: 8 });
		kit.spike(tx, tz, r * 0.65, y + (tall * 0.55), [ tx + leanX, y + tall, tz + leanZ ], color, 8);
	};
	tongue(x, z, radius * 0.7, height, FLAME, (rnd() - 0.5) * radius * 0.5, (rnd() - 0.5) * radius * 0.5);
	const turned = rnd() * Math.PI * 2;
	[ '#FFC040', '#E8501A', '#FFD870' ].forEach((color, n) => {
		const angle = turned + ((n / 3) * Math.PI * 2);
		const cos = Math.cos(angle);
		const sin = Math.sin(angle);
		tongue(x + (cos * radius * 0.5), z + (sin * radius * 0.5), radius * 0.42, height * (0.45 + (rnd() * 0.25)), color, cos * radius * 0.3, sin * radius * 0.3);
	});
};

/**
 * Builds the shape of a piece, to match its art on the flat map: the back of anything with a back (a chair, a bookshelf) is at the far end,
 * where z is least, and its front faces the near end. Only a surface that's seen from above on the flat map (a table's top, a barrel's lid)
 * shows the piece's art; everything else is built.
 */
const shape = (item: MapFurniture, kit: Kit, color: string) => {
	const w = kit.width;
	const h = kit.depth;
	const s = Math.min(w, h);
	const { x1, x2, z1, z2 } = edges(kit);
	const rnd = seededRandom(item.seed || 1);
	const turn = Math.PI * 2;

	switch (item.kind) {
		case 'table':
			kit.box(x1, x2, z1, z2, 0.38, 0.45, color, true);
			kit.box(x1 + 0.07, x2 - 0.07, z1 + 0.07, z2 - 0.07, 0.31, 0.38, darker(color, 0.75));
			legs(kit, x1 + 0.04, x2 - 0.04, z1 + 0.04, z2 - 0.04, 0.38, 0.08, darker(color, 0.7));
			break;
		case 'workbench': {
			// Its vice is on its front edge, near the right
			const k = kit.lengthwise();
			const e = edges(k);
			k.box(e.x1, e.x2, e.z1, e.z2, 0.4, 0.48, color, true);
			legs(k, e.x1 + 0.03, e.x2 - 0.03, e.z1 + 0.03, e.z2 - 0.03, 0.4, 0.1, darker(color, 0.65));
			k.box(e.x1 + 0.08, e.x2 - 0.08, e.z1 + 0.08, e.z2 - 0.08, 0.12, 0.15, darker(color, 0.75));
			k.box(e.x2 - 0.28, e.x2 - 0.04, e.z2 - 0.16, e.z2 + 0.03, 0.48, 0.56, '#5A5A5A');
			k.box(e.x2 - 0.28, e.x2 - 0.04, e.z2 - 0.02, e.z2 + 0.03, 0.56, 0.62, '#8A8A8A');
			break;
		}
		case 'alchemy-table': {
			// (Its colour is the colour of what's in its biggest flask)
			const k = kit.lengthwise();
			const e = edges(k);
			const top = 0.45;
			const fx = (part: number) => e.x1 + ((e.x2 - e.x1) * part);
			const fz = (part: number) => e.z1 + ((e.z2 - e.z1) * part);
			k.box(e.x1, e.x2, e.z1, e.z2, 0.38, top, '#4A3020', true);
			legs(k, e.x1 + 0.04, e.x2 - 0.04, e.z1 + 0.04, e.z2 - 0.04, 0.38, 0.08, '#33200F');
			const flask = (x: number, z: number, radius: number, liquid: string) => {
				k.ball(x, top + (radius * 0.8), z, radius, radius * 0.85, radius, liquid);
				k.round(x, z, radius * 0.3, radius * 0.3, top + (radius * 1.5), top + (radius * 2.5), '#DCEBF0', { segments: 6 });
			};
			flask(fx(0.25), fz(0.5), 0.11, color);
			flask(fx(0.62), fz(0.6), 0.08, '#E05050');
			flask(fx(0.8), fz(0.35), 0.065, '#5080E0');
			// A rack of tubes along the back
			k.box(fx(0.55), fx(0.93), e.z1 + 0.04, e.z1 + 0.12, top, top + 0.06, '#6A4A2A');
			[ color, '#E05050', '#5080E0', '#E0C040', color ].forEach((liquid, n) => {
				k.round(fx(0.59 + (n * 0.075)), e.z1 + 0.08, 0.02, 0.02, top + 0.06, top + 0.15, liquid, { segments: 6 });
			});
			break;
		}
		case 'holo-table': {
			// (Its colour is the colour of what it shows)
			const r = (s / 2) - 0.08;
			kit.round(0, 0, r * 0.55, r * 0.55, 0, 0.3, darker(HULL, 0.8), { segments: 12 });
			kit.round(0, 0, r, r, 0.3, 0.4, HULL, { art: true, bottom: 0.7 });
			// A globe drawn in lines of light, hanging over it
			const globe = r * 0.42;
			const y = 0.46 + globe;
			const glow = darker(color, 1.3);
			const hoop = (at: (angle: number) => Spot) => {
				for (let n = 0; n < 16; ++n) {
					kit.aglow().beam(at((n / 16) * turn), at(((n + 1) / 16) * turn), 0.014, glow);
				}
			};
			hoop(a => [ Math.cos(a) * globe, y, Math.sin(a) * globe ]);
			hoop(a => [ Math.cos(a) * globe, y + (Math.sin(a) * globe), 0 ]);
			hoop(a => [ 0, y + (Math.sin(a) * globe), Math.cos(a) * globe ]);
			[ -0.5, 0.5 ].forEach(up => hoop(a => [ Math.cos(a) * globe * 0.87, y + (globe * up), Math.sin(a) * globe * 0.87 ]));
			kit.aglow().ball(0, y, 0, globe * 0.16, globe * 0.16, globe * 0.16, glow);
			break;
		}
		case 'altar': {
			const k = kit.lengthwise();
			const e = edges(k);
			k.box(e.x1, e.x2, e.z1, e.z2, 0, 0.08, darker(color, 0.75));
			k.box(e.x1 + 0.06, e.x2 - 0.06, e.z1 + 0.06, e.z2 - 0.06, 0.08, 0.4, darker(color, 0.9));
			k.box(e.x1, e.x2, e.z1, e.z2, 0.4, 0.47, color, true);
			// A candle at each end
			[ e.x1 + 0.1, e.x2 - 0.1 ].forEach(x => {
				k.round(x, 0, 0.03, 0.03, 0.47, 0.6, '#F5EBD2', { segments: 6 });
				k.aglow().round(x, 0, 0.02, 0.02, 0.6, 0.67, '#FFBE3C', { top: 0, segments: 6 });
			});
			break;
		}
		case 'sarcophagus': {
			// The head is at the far end
			const k = kit.endwise();
			const e = { x1: (-k.width / 2) + 0.1, x2: (k.width / 2) - 0.1, z1: (-k.depth / 2) + 0.06, z2: (k.depth / 2) - 0.06 };
			const bw = e.x2 - e.x1;
			const bh = e.z2 - e.z1;
			k.box(e.x1 - 0.03, e.x2 + 0.03, e.z1 - 0.03, e.z2 + 0.03, 0, 0.07, darker(color, 0.75));
			k.box(e.x1, e.x2, e.z1, e.z2, 0.07, 0.4, darker(color, 0.9));
			k.box(e.x1 - 0.02, e.x2 + 0.02, e.z1 - 0.02, e.z2 + 0.02, 0.4, 0.47, color, true);
			// The figure carved on its lid
			k.dome(0, e.z1 + 0.22, bw * 0.16, bw * 0.16, 0.47, 0.1, darker(color, 1.2));
			k.dome(0, e.z1 + (bh * 0.58), bw * 0.24, bh * 0.32, 0.47, 0.12, darker(color, 1.2));
			break;
		}
		case 'anvil': {
			// On a block of wood, its horn to the right
			kit.round(0, 0, s * 0.36, s * 0.36, 0, 0.24, '#6A4426', { segments: 12, top: 0.95 });
			kit.box(-0.14 * s, 0.14 * s, -0.1 * s, 0.1 * s, 0.24, 0.29, darker(color, 0.9));
			kit.box(-0.07 * s, 0.07 * s, -0.06 * s, 0.06 * s, 0.29, 0.38, darker(color, 0.8));
			kit.box(-0.22 * s, 0.15 * s, -0.12 * s, 0.12 * s, 0.38, 0.48, color);
			const tip: Spot = [ 0.42 * s, 0.46, 0 ];
			const root: Spot[] = [ [ 0.15 * s, 0.48, -0.1 * s ], [ 0.15 * s, 0.48, 0.1 * s ], [ 0.15 * s, 0.4, 0.1 * s ], [ 0.15 * s, 0.4, -0.1 * s ] ];
			root.forEach((point, n) => kit.sheet([ point, root[(n + 1) % 4], tip ], color));
			break;
		}
		case 'banner': {
			// On a pole at the far end, hanging from a bar
			const z = (-h / 2) + 0.1;
			const half = (Math.min(w, 1) * 0.55) / 2;
			const gold = '#D8B050';
			kit.round(0, z, 0.1, 0.1, 0, 0.05, IRON, { segments: 8 });
			kit.round(0, z, 0.03, 0.03, 0.05, 1.5, DARK_WOOD, { segments: 6 });
			kit.tube('x', -half - 0.06, half + 0.06, z, 1.42, 0.025, DARK_WOOD);
			[ -half - 0.06, half + 0.06 ].forEach(x => kit.ball(x, 1.42, z, 0.04, 0.04, 0.04, gold));
			kit.ball(0, 1.53, z, 0.045, 0.045, 0.045, gold);
			// The cloth, which ends in two tails
			const cz = z + 0.04;
			kit.sheet([ [ -half, 1.4, cz ], [ half, 1.4, cz ], [ half, 0.82, cz ], [ -half, 0.82, cz ] ], color);
			kit.sheet([ [ -half, 0.82, cz ], [ 0, 0.82, cz ], [ -half, 0.66, cz ] ], color);
			kit.sheet([ [ half, 0.82, cz ], [ 0, 0.82, cz ], [ half, 0.66, cz ] ], color);
			const fz = cz + 0.005;
			kit.sheet([ [ -half, 1.34, fz ], [ half, 1.34, fz ], [ half, 1.3, fz ], [ -half, 1.3, fz ] ], gold);
			kit.sheet([ [ 0, 1.18, fz ], [ 0.08, 1.1, fz ], [ 0, 1.02, fz ], [ -0.08, 1.1, fz ] ], gold);
			break;
		}
		case 'bar-counter': {
			// Whoever's serving stands behind it; its foot rail is at the front
			const k = kit.lengthwise();
			const e = edges(k);
			k.box(e.x1 + 0.03, e.x2 - 0.03, e.z1 + 0.05, e.z2 - 0.1, 0, 0.5, darker(color, 0.75));
			k.box(e.x1, e.x2, e.z1, e.z2 - 0.04, 0.5, 0.56, color, true);
			k.tube('x', e.x1 + 0.05, e.x2 - 0.05, e.z2 - 0.03, 0.1, 0.018, '#C8A050');
			// Tankards and bottles, left on it
			for (let x = e.x1 + 0.2 + (rnd() * 0.15); x < e.x2 - 0.15; x += 0.3 + (rnd() * 0.3)) {
				const z = e.z1 + ((e.z2 - 0.04 - e.z1) * (0.35 + (rnd() * 0.3)));
				if (rnd() < 0.7) {
					k.round(x, z, 0.05, 0.05, 0.56, 0.66, '#8A8A90', { segments: 8 });
					k.round(x, z, 0.04, 0.04, 0.66, 0.665, '#F0E0B0', { segments: 8 });
					k.box(x + 0.045, x + 0.08, z - 0.012, z + 0.012, 0.59, 0.64, '#8A8A90');
				} else {
					k.round(x, z, 0.04, 0.04, 0.56, 0.68, '#2A6A3A', { top: 0.9, segments: 8 });
					k.round(x, z, 0.015, 0.015, 0.68, 0.76, '#2A6A3A', { segments: 6 });
				}
			}
			break;
		}
		case 'console': {
			// A sloping panel, its screen at the top of the slope (its colour is the screen's)
			const k = kit.lengthwise();
			const e = edges(k);
			k.extrude('x', e.x1, e.x2, [ [ e.z2, 0 ], [ e.z2, 0.38 ], [ e.z1 + 0.1, 0.72 ], [ e.z1, 0.72 ], [ e.z1, 0 ] ], HULL, [ 1, 2 ]);
			break;
		}
		case 'clockwork': {
			const sx = (w / 2) - INSET;
			const sz = (h / 2) - INSET;
			const m = Math.min(sx, sz);
			kit.box(x1, x2, z1, z2, 0, 0.3, '#3A3430', true);
			const gears: [ number, number, number, string ][] = [ [ -0.3, -0.25, 0.5, color ], [ 0.42, 0.12, 0.32, '#B87333' ], [ -0.15, 0.55, 0.24, color ] ];
			gears.forEach(([ gx, gz, radius, gearColor ], n) => {
				kit.round(gx * sx, gz * sz, radius * m, radius * m, 0.3, 0.36 + (n * 0.02), gearColor, { art: true, segments: 12 });
				kit.round(gx * sx, gz * sz, 0.03, 0.03, 0.36, 0.46, '#202020', { segments: 6 });
			});
			break;
		}
		case 'piano': {
			// A grand piano: its keys along the near edge, its straight side on the left
			const sx = (w / 2) - INSET;
			const sz = (h / 2) - INSET;
			const outline: [ number, number ][] = [
				[ -sx, 0.62 * sz ],
				[ -sx, -sz ],
				[ -0.5 * sx, -sz ],
				[ 0.1 * sx, -0.7 * sz ],
				[ 0.6 * sx, -0.25 * sz ],
				[ sx, 0.15 * sz ],
				[ sx, 0.62 * sz ]
			];
			kit.prism(outline, 0.3, 0.52, color, true);
			kit.box(-sx, sx, 0.62 * sz, sz, 0.3, 0.44, color, true);
			const leg = darker(color, 1.6);
			kit.post(-sx + 0.1, 0.5 * sz, 0.07, 0, 0.3, leg);
			kit.post(sx - 0.1, 0.5 * sz, 0.07, 0, 0.3, leg);
			kit.post(-0.6 * sx, -sz + 0.12, 0.07, 0, 0.3, leg);
			break;
		}
		case 'crate': {
			const gap = 0.09;
			const e = edges(kit, gap);
			kit.box(e.x1, e.x2, e.z1, e.z2, 0, 0.5, color, true);
			[ e.x1 + 0.025, e.x2 - 0.025 ].forEach(x => [ e.z1 + 0.025, e.z2 - 0.025 ].forEach(z => kit.post(x, z, 0.07, 0, 0.497, darker(color, 0.6))));
			break;
		}
		case 'barrel': {
			// Fatter in the middle, with a hoop near each end
			const r = (s / 2) - 0.08;
			kit.round(0, 0, r, r, 0, 0.28, color, { bottom: 0.86 });
			kit.round(0, 0, r, r, 0.28, 0.56, color, { top: 0.86, art: true });
			[ 0.08, 0.44 ].forEach(y => kit.ring(0, 0, (r * 0.93) + 0.012, r * 0.8, y, y + 0.04, '#4A4A4A'));
			break;
		}
		case 'bed': {
			// The pillow is at the far end
			const length = (z2 - z1) - 0.12;
			const half = ((x2 - x1) - 0.1) / 2;
			kit.box(x1, x2, z1, z2, 0.1, 0.22, color);
			legs(kit, x1, x2, z1, z2, 0.1, 0.08, darker(color, 0.7));
			kit.box(x1, x2, z1, z1 + 0.06, 0, 0.6, darker(color, 0.85));
			kit.box(x1, x2, z2 - 0.05, z2, 0, 0.34, darker(color, 0.85));
			kit.box(x1 + 0.05, x2 - 0.05, z1 + 0.07, z2 - 0.05, 0.22, 0.3, '#E8E2D2', true);
			kit.box(-half * 0.76, half * 0.76, z1 + 0.11, z1 + 0.11 + (length * 0.24), 0.3, 0.345, '#FAF8F0', true);
			kit.box(x1 + 0.035, x2 - 0.035, z2 - 0.05 - (length * 0.62), z2 - 0.045, 0.2, 0.315, '#5A6FA0', true);
			break;
		}
		case 'coffin': {
			// Six-sided, widest at the shoulders; the head is at the far end
			const k = kit.endwise();
			const cw = k.width - 0.3;
			const ch = k.depth - 0.16;
			const shoulders = (-ch / 2) + (ch * 0.22);
			const outline: [ number, number ][] = [
				[ -cw * 0.32, -ch / 2 ],
				[ cw * 0.32, -ch / 2 ],
				[ cw / 2, shoulders ],
				[ cw * 0.3, ch / 2 ],
				[ -cw * 0.3, ch / 2 ],
				[ -cw / 2, shoulders ]
			];
			k.prism(outline.map(([ x, z ]): [ number, number ] => [ x * 0.96, z * 0.98 ]), 0, 0.2, darker(color, 0.8));
			k.prism(outline, 0.2, 0.26, color, true);
			break;
		}
		case 'boiler': {
			// A tank with a chimney, a pipe out of its back, and two gauges on its front
			const r = (s / 2) - 0.08;
			kit.round(0, 0, r * 0.8, r * 0.8, 0, 0.06, IRON, { segments: 10 });
			kit.round(0, 0, r, r, 0.06, 0.62, color);
			kit.dome(0, 0, r, r, 0.62, 0.2, color, true);
			[ 0.14, 0.5 ].forEach(y => kit.ring(0, 0, r + 0.012, r * 0.9, y, y + 0.04, darker(color, 0.55)));
			kit.round(-0.3 * r, -0.25 * r, 0.2 * r, 0.2 * r, 0.6, 1.15, '#1E1E1E', { segments: 10 });
			kit.ring(-0.3 * r, -0.25 * r, (0.2 * r) + 0.015, 0.16 * r, 1.12, 1.17, '#4A4A4A', false, 10);
			kit.tube('z', (-h / 2) + 0.01, -r * 0.9, 0, 0.4, 0.07, '#A5672E');
			[ -1, 1 ].forEach(side => {
				const x = side * Math.min(0.2, r * 0.5);
				const z = Math.sqrt((r * r) - (x * x));
				kit.tube('z', z - 0.02, z + 0.025, x, 0.42, 0.065, '#8C7038');
				kit.tube('z', z + 0.025, z + 0.03, x, 0.42, 0.05, '#F0E6C8');
			});
			break;
		}
		case 'bookshelf': {
			// It has a panel down its middle, and books facing out on both sides
			const k = kit.lengthwise();
			const e = edges(k);
			const front = (kit.depth > kit.width) ? -1 : 1;
			const depth = e.z2 - e.z1;
			const back = front > 0 ? e.z1 : e.z2;
			// From this far in from one of its faces, to this far
			const span = (from: number, to: number): [ number, number ] => {
				const a = back + (front * from);
				const b = back + (front * to);
				return a < b ? [ a, b ] : [ b, a ];
			};
			const box = (bx1: number, bx2: number, from: number, to: number, y1: number, y2: number, boxColor: string) => {
				const [ bz1, bz2 ] = span(from, to);
				k.box(bx1, bx2, bz1, bz2, y1, y2, boxColor);
			};
			const height = 0.92;
			// (The panel stops inside the sides, the top and the base, so that it doesn't show through them)
			box(e.x1 + 0.04, e.x2 - 0.04, (depth / 2) - 0.015, (depth / 2) + 0.015, 0.07, height - 0.04, darker(color, 0.6));
			box(e.x1, e.x1 + 0.04, 0, depth, 0, height, color);
			box(e.x2 - 0.04, e.x2, 0, depth, 0, height, color);
			box(e.x1, e.x2, 0, depth, height - 0.04, height, color);
			box(e.x1, e.x2, 0.02, depth - 0.02, 0, 0.07, darker(color, 0.8));
			const deep = Math.min((depth / 2) - 0.045, 0.28);
			[ 0.07, 0.36, 0.64 ].forEach(shelf => {
				box(e.x1 + 0.04, e.x2 - 0.04, 0.01, depth - 0.01, shelf - 0.03, shelf, darker(color, 0.9));
				// A row of books on each side, with the odd gap
				[ false, true ].forEach(behind => {
					let x = e.x1 + 0.05;
					for (;;) {
						const thick = 0.045 + (rnd() * 0.05);
						if ((x + thick) > (e.x2 - 0.05)) {
							break;
						}
						if (rnd() < 0.1) {
							x += thick + 0.03;
							continue;
						}
						const tall = 0.17 + (rnd() * 0.07);
						const ragged = rnd() * 0.04;
						const spine = darker(SPINES[Math.floor(rnd() * SPINES.length) % SPINES.length], 0.9 + (rnd() * 0.3));
						if (behind) {
							box(x, x + thick, 0.02 + ragged, 0.02 + ragged + deep, shelf, shelf + tall, spine);
						} else {
							box(x, x + thick, depth - 0.02 - ragged - deep, depth - 0.02 - ragged, shelf, shelf + tall, spine);
						}
						x += thick + 0.006;
					}
				});
			});
			break;
		}
		case 'fireplace': {
			// Its opening faces the near side, with a hearth in front of it
			const k = kit.lengthwise();
			const e = edges(k);
			const width = e.x2 - e.x1;
			const depth = e.z2 - e.z1;
			const face = e.z1 + (depth * 0.75);
			const left = e.x1 + (width * 0.25);
			const right = e.x2 - (width * 0.25);
			const soot = '#1A1410';
			k.box(e.x1 + (width * 0.12), e.x2 - (width * 0.12), face - 0.02, e.z2, 0, 0.05, darker(color, 0.8));
			k.box(e.x1, left, e.z1, face, 0, 0.62, color);
			k.box(right, e.x2, e.z1, face, 0, 0.62, color);
			k.box(left, right, e.z1, e.z1 + 0.08, 0, 0.5, soot);
			k.box(left, right, e.z1 + 0.08, face, 0, 0.02, soot);
			k.box(left, right, e.z1, face, 0.48, 0.62, color);
			k.box(e.x1 - 0.02, e.x2 + 0.02, e.z1, face + 0.05, 0.62, 0.69, darker(color, 0.7));
			k.box(e.x1 + (width * 0.15), e.x2 - (width * 0.15), e.z1, e.z1 + (depth * 0.45), 0.69, 1, darker(color, 0.92));
			// Logs, and a fire
			const fz = e.z1 + 0.08 + ((face - e.z1 - 0.08) * 0.5);
			k.tube('x', -width * 0.16, width * 0.16, fz, 0.06, 0.04, '#4A2E18');
			k.tube('x', -width * 0.13, width * 0.13, fz + 0.07, 0.05, 0.035, '#3A2414');
			flame(k, 0, fz + 0.02, 0.08, Math.min(0.14, width * 0.14), 0.32, rnd);
			break;
		}
		case 'grandfather-clock': {
			// Against the far end, its face to the near side
			const half = (0.78 * s) / 2;
			const back = (-h / 2) + 0.06;
			const front = back + (0.62 * s);
			kit.box(-half, half, back, front, 0, 0.26, color);
			kit.box(-half * 0.78, half * 0.78, back + 0.02, front - 0.03, 0.26, 0.76, darker(color, 0.9));
			kit.box(-half, half, back, front, 0.76, 1.1, color);
			kit.box(-half - 0.02, half + 0.02, back, front + 0.02, 1.1, 1.14, darker(color, 0.75));
			const face = Math.min(half * 0.72, 0.15);
			kit.tube('z', front, front + 0.012, 0, 0.93, face + 0.02, '#C8A050');
			kit.tube('z', front + 0.012, front + 0.018, 0, 0.93, face, '#F0E6C8');
			kit.box(-0.008, 0.008, front + 0.018, front + 0.024, 0.93, 0.93 + (face * 0.8), '#3A3A3A');
			kit.box(0, face * 0.55, front + 0.018, front + 0.024, 0.922, 0.938, '#3A3A3A');
			// Its pendulum, behind a window
			const pane = front - 0.026;
			kit.sheet([ [ -half * 0.4, 0.7, pane ], [ half * 0.4, 0.7, pane ], [ half * 0.4, 0.34, pane ], [ -half * 0.4, 0.34, pane ] ], '#1E1410');
			kit.box(-0.008, 0.008, pane, pane + 0.006, 0.46, 0.7, '#C8A050');
			kit.tube('z', pane, pane + 0.01, 0, 0.44, 0.05, '#C8A050');
			break;
		}
		case 'brazier': {
			// A bowl of fire on three legs
			const r = (s / 2) - 0.12;
			for (let n = 0; n < 3; ++n) {
				const angle = ((n / 3) * turn) + 0.5;
				kit.beam([ Math.cos(angle) * r * 0.8, 0, Math.sin(angle) * r * 0.8 ], [ Math.cos(angle) * r * 0.3, 0.34, Math.sin(angle) * r * 0.3 ], 0.035, IRON);
			}
			kit.round(0, 0, r, r, 0.3, 0.46, color, { art: true, bottom: 0.4 });
			kit.ring(0, 0, r + 0.015, r * 0.85, 0.44, 0.475, darker(color, 1.6));
			flame(kit, 0, 0, 0.44, r * 0.6, 0.4, rnd);
			break;
		}
		case 'cage': {
			kit.box(x1, x2, z1, z2, 0, 0.04, darker(color, 0.8));
			// Bars all the way round
			const across = Math.max(2, Math.round((x2 - x1) / 0.2));
			const down = Math.max(2, Math.round((z2 - z1) / 0.2));
			const bar = (x: number, z: number) => kit.post(x, z, 0.03, 0.04, 0.9, color);
			for (let n = 0; n <= across; ++n) {
				const x = x1 + (((x2 - x1) * n) / across);
				bar(x, z1);
				bar(x, z2);
			}
			for (let n = 1; n < down; ++n) {
				const z = z1 + (((z2 - z1) * n) / down);
				bar(x1, z);
				bar(x2, z);
			}
			kit.box(x1 - 0.02, x2 + 0.02, z1 - 0.02, z2 + 0.02, 0.9, 0.94, color, true);
			kit.ring(0, 0, 0.08, 0.05, 0.94, 0.97, darker(color, 1.5), false, 10);
			break;
		}
		case 'campfire': {
			// (Its colour is the colour of the stones round it)
			const r = (s / 2) - 0.06;
			kit.round(0, 0, r * 0.75, r * 0.75, 0, 0.02, '#2A2420', { segments: 12 });
			for (let n = 0; n < 9; ++n) {
				const angle = (n / 9) * turn;
				kit.ball(Math.cos(angle) * r * 0.8, 0.04, Math.sin(angle) * r * 0.8, r * 0.18, 0.07 + (rnd() * 0.03), r * 0.18, darker(color, 0.85 + (rnd() * 0.3)));
			}
			for (let n = 0; n < 3; ++n) {
				const angle = ((n / 3) * Math.PI) + 0.3;
				const x = Math.cos(angle) * r * 0.55;
				const z = Math.sin(angle) * r * 0.55;
				kit.beam([ x, 0.04, z ], [ -x, 0.1 + (n * 0.03), -z ], Math.min(0.08, r * 0.16), '#5A3A1E');
			}
			flame(kit, 0, 0, 0.08, r * 0.42, 0.5, rnd);
			break;
		}
		case 'cannon': {
			// On a carriage with two wheels; it points at the near end
			const k = kit.endwise();
			const length = k.depth;
			const half = Math.min(k.width - 0.3, 0.55) / 2;
			const breech = (-length / 2) + 0.12;
			const muzzle = (length / 2) - 0.06;
			const middle = (breech + muzzle) / 2;
			const axle = (-length / 2) + (length * 0.3);
			k.box(-half, half, (-length / 2) + 0.06, (-length / 2) + 0.06 + (length * 0.55), 0.12, 0.26, '#7A4A24');
			k.tube('x', -half - 0.05, half + 0.05, axle, 0.17, 0.025, IRON);
			[ -1, 1 ].forEach(side => k.wheel('x', side * (half + 0.05), axle, 0.17, 0.07, '#3A2A1A'));
			k.tube('z', breech, middle, 0, 0.36, 0.14, color);
			k.tube('z', middle, muzzle, 0, 0.36, 0.115, color);
			k.tube('z', muzzle - 0.08, muzzle - 0.02, 0, 0.36, 0.135, darker(color, 0.6));
			k.tube('z', muzzle - 0.01, muzzle + 0.004, 0, 0.36, 0.06, '#101010');
			k.ball(0, 0.36, breech - 0.03, 0.06, 0.06, 0.06, color);
			break;
		}
		case 'cargo-container': {
			// Ribbed sides, and doors at its right-hand end
			const k = kit.lengthwise();
			const e = edges(k);
			k.box(e.x1, e.x2, e.z1, e.z2, 0, 0.85, color, true);
			for (let x = e.x1 + 0.12; x < e.x2 - 0.16; x += 0.14) {
				k.box(x, x + 0.07, e.z1 - 0.012, e.z2 + 0.012, 0.06, 0.8, darker(color, 0.8));
			}
			[ e.x1 + 0.035, e.x2 - 0.035 ].forEach(x => [ e.z1 + 0.035, e.z2 - 0.035 ].forEach(z => k.post(x, z, 0.09, 0, 0.86, darker(color, 0.5))));
			const door = (e.z2 - e.z1) * 0.22;
			k.box(e.x2, e.x2 + 0.008, -0.01, 0.01, 0.05, 0.8, darker(color, 0.5));
			[ -door, door ].forEach(z => k.box(e.x2, e.x2 + 0.015, z - 0.012, z + 0.012, 0.05, 0.8, '#8A8A84'));
			break;
		}
		case 'cart': {
			// Four wheels, a load of sacks, and its shafts at the right-hand end
			const k = kit.lengthwise();
			const from = (-k.width / 2) + 0.05;
			const to = (k.width / 2) - 0.4;
			const half = (k.depth - 0.4) / 2;
			const length = to - from;
			const floor = 0.3;
			const board = darker(color, 0.8);
			k.box(from, to, -half, half, floor, floor + 0.05, color, true);
			k.box(from, to, -half, -half + 0.04, floor, floor + 0.24, board);
			k.box(from, to, half - 0.04, half, floor, floor + 0.24, board);
			k.box(from, from + 0.04, -half, half, floor, floor + 0.24, board);
			k.box(to - 0.04, to, -half, half, floor, floor + 0.24, board);
			[ 0.28, 0.75 ].forEach(part => {
				const x = from + (length * part);
				k.tube('z', -half - 0.06, half + 0.06, x, 0.18, 0.025, IRON);
				[ -1, 1 ].forEach(side => k.wheel('z', side * (half + 0.06), x, 0.18, 0.08, '#2A1E14'));
			});
			[ -1, 1 ].forEach(side => k.beam([ to, floor, side * half * 0.6 ], [ to + 0.36, 0.12, side * half * 0.6 ], 0.045, board));
			for (let n = 0; n < 3; ++n) {
				const x = from + 0.25 + (n * 0.28 * length);
				if (x < to - 0.14) {
					k.ball(x, floor + 0.12, (n % 2) ? 0.06 : -0.05, 0.14, 0.1, Math.min(0.11, half - 0.06), '#C8B080');
				}
			}
			break;
		}
		case 'mine-cart': {
			// A tub of ore on four small wheels
			const k = kit.endwise();
			const half = (k.width - 0.3) / 2;
			const end = (k.depth - 0.2) / 2;
			k.box(-half * 0.8, half * 0.8, -end * 0.85, end * 0.85, 0.1, 0.18, darker(color, 0.6));
			k.box(-half, half, -end, end, 0.18, 0.22, darker(color, 0.7));
			k.box(-half, half, -end, -end + 0.05, 0.22, 0.5, color);
			k.box(-half, half, end - 0.05, end, 0.22, 0.5, color);
			k.box(-half, -half + 0.05, -end, end, 0.22, 0.5, color);
			k.box(half - 0.05, half, -end, end, 0.22, 0.5, color);
			k.dome(0, 0, half - 0.05, end - 0.05, 0.4, 0.14, '#6A6460');
			k.ball(half * 0.3, 0.52, -end * 0.2, 0.05, 0.04, 0.05, '#C8A040');
			k.ball(-half * 0.35, 0.5, end * 0.3, 0.045, 0.04, 0.045, '#C8A040');
			k.ball(half * 0.1, 0.52, end * 0.45, 0.04, 0.035, 0.04, '#C8A040');
			[ -0.6, 0.6 ].forEach(part => [ -1, 1 ].forEach(side => k.wheel('x', side * (half + 0.03), part * end, 0.11, 0.06, '#2A2A2E')));
			break;
		}
		case 'cauldron': {
			// An iron pot on three legs, over embers (its colour is the colour of what's in it)
			const r = (s / 2) - 0.1;
			kit.aglow().round(0, 0, r * 0.6, r * 0.6, 0, 0.02, '#C8501A', { segments: 12 });
			for (let n = 0; n < 3; ++n) {
				const angle = ((n / 3) * turn) + 0.5;
				kit.post(Math.cos(angle) * r * 0.55, Math.sin(angle) * r * 0.55, 0.05, 0, 0.12, IRON);
			}
			kit.round(0, 0, r, r, 0.08, 0.26, IRON, { bottom: 0.55 });
			kit.round(0, 0, r, r, 0.26, 0.44, IRON, { top: 0.86, art: true });
			kit.ring(0, 0, r * 0.9, r * 0.78, 0.44, 0.47, '#4A4A50');
			[ -1, 1 ].forEach(side => kit.ball(side * r * 0.98, 0.36, 0, 0.05, 0.05, 0.05, '#4A4A50'));
			break;
		}
		case 'chair': {
			// Its back is at the far end
			const half = (s * 0.62) / 2;
			const leg = darker(color, 0.7);
			kit.box(-half, half, -half, half, 0.24, 0.29, color, true);
			[ -half + 0.03, half - 0.03 ].forEach(x => {
				kit.post(x, half - 0.03, 0.05, 0, 0.24, leg);
				kit.post(x, -half + 0.03, 0.05, 0, 0.68, leg);
			});
			kit.box(-half + 0.05, half - 0.05, -half + 0.01, -half + 0.05, 0.44, 0.64, color);
			break;
		}
		case 'chest': {
			// A round lid, iron straps, and a lock on its near side
			const cx = (w - 0.24) / 2;
			const cz = (h - 0.32) / 2;
			const rise = Math.min(0.14, cz * 0.5);
			kit.box(-cx, cx, -cz, cz, 0, 0.2, color);
			const lid: [ number, number ][] = [ [ cz, 0.2 ] ];
			for (let n = 0; n <= 6; ++n) {
				const angle = (n / 6) * Math.PI;
				lid.push([ Math.cos(angle) * cz, 0.24 + (Math.sin(angle) * rise) ]);
			}
			lid.push([ -cz, 0.2 ]);
			kit.extrude('x', -cx, cx, lid, color, lid.map((_, n) => n).slice(0, -1));
			[ 0.18, 0.82 ].forEach(part => {
				const x = -cx + (part * cx * 2);
				kit.box(x - 0.03, x + 0.03, -cz - 0.008, cz + 0.008, 0, 0.21, '#3A3A3A');
			});
			kit.box(-0.04, 0.04, cz, cz + 0.015, 0.13, 0.23, '#D8B040');
			break;
		}
		case 'cryo-pod': {
			// A shell with a glass lid; the head is at the left (its colour is the glass's)
			const k = kit.lengthwise();
			const e = edges(k);
			const shell = '#8A949E';
			const glass = ((e.z2 - e.z1) / 2) - 0.1;
			k.box(e.x1, e.x2, e.z1, e.z2, 0, 0.24, shell);
			k.box(e.x1, e.x1 + 0.14, e.z1, e.z2, 0.24, 0.46, darker(shell, 0.8));
			k.box(e.x2 - 0.12, e.x2, e.z1 + 0.05, e.z2 - 0.05, 0.24, 0.32, darker(shell, 0.8));
			const lid: [ number, number ][] = [];
			for (let n = 0; n <= 8; ++n) {
				const angle = (n / 8) * Math.PI;
				lid.push([ Math.cos(angle) * glass, 0.24 + (Math.sin(angle) * Math.min(0.24, glass * 0.8)) ]);
			}
			k.extrude('x', e.x1 + 0.14, e.x2 - 0.12, lid, color, lid.map((_, n) => n).slice(0, -1));
			k.aglow().ball(e.x2 - 0.06, 0.34, 0, 0.025, 0.025, 0.025, '#50E070');
			break;
		}
		case 'crystal': {
			// A cluster of shards leaning out of a rock
			const r = (s / 2) - 0.04;
			const scale = Math.min(s, 2);
			const shard = (x: number, z: number, radius: number, height: number, leanX: number, leanZ: number, shardColor: string) => {
				kit.spike(x, z, radius, 0, [ x + leanX, height, z + leanZ ], shardColor);
			};
			kit.dome(0, 0, r * 0.55, r * 0.55, 0, 0.12 * scale, '#4A4642');
			shard(0, 0, r * 0.22, (0.75 + (rnd() * 0.2)) * scale, 0, 0, darker(color, 1.1));
			const count = 5 + Math.floor(rnd() * 2);
			for (let n = 0; n < count; ++n) {
				const angle = ((n / count) * turn) + (rnd() * 0.5);
				const length = 0.45 + (rnd() * 0.35);
				const cos = Math.cos(angle);
				const sin = Math.sin(angle);
				shard(cos * r * 0.22, sin * r * 0.22, r * (0.12 + (rnd() * 0.08)), length * scale * 0.8, cos * r * 0.5 * length, sin * r * 0.5 * length, darker(color, 0.75 + (rnd() * 0.6)));
			}
			break;
		}
		case 'fallen-column': {
			// Broken into drums, its capital at the left
			const k = kit.lengthwise();
			const r = (k.depth / 2) - 0.12;
			const left = (-k.width / 2) + 0.12;
			const cap = Math.min(0.4, k.width * 0.15);
			const length = k.width - 0.24 - cap;
			const drums = Math.max(2, Math.round(length / 0.9));
			k.box(left, left + cap, -r - 0.04, r + 0.04, 0, (r * 2) + 0.06, color);
			for (let n = 0; n < drums; ++n) {
				const from = left + cap + ((n * length) / drums) + (n ? 0.05 : 0);
				const to = left + cap + (((n + 1) * length) / drums);
				k.tube('x', from, to, n ? (rnd() - 0.5) * 0.08 : 0, r, r, darker(color, 0.9 + (rnd() * 0.14)));
			}
			break;
		}
		case 'gallows': {
			// A platform, with its post at the far end and its arm reaching over the trapdoor
			const deck = 0.34;
			const post = darker(color, 0.7);
			const pz = z1 + 0.14;
			const leg = darker(color, 0.65);
			if ((w >= 1.5) && (h >= 1.5)) {
				// Steps up to it, in its near right-hand corner
				const sx = x2 - 0.3;
				const sz = z2 - 0.36;
				kit.box(x1, sx, z1, z2, deck - 0.06, deck, color, true);
				kit.box(sx, x2, z1, sz, deck - 0.06, deck, color, true);
				for (let n = 0; n < 3; ++n) {
					kit.box(sx + 0.02, x2, sz + (n * 0.12), sz + ((n + 1) * 0.12), 0, (deck * (3 - n)) / 4, darker(color, 0.8 + (n * 0.1)));
				}
				const posts = [ [ x1 + 0.07, z1 + 0.07 ], [ x2 - 0.07, z1 + 0.07 ], [ x1 + 0.07, z2 - 0.07 ], [ sx - 0.07, z2 - 0.07 ], [ x2 - 0.07, sz - 0.07 ] ];
				posts.forEach(([ x, z ]) => kit.post(x, z, 0.1, 0, deck - 0.06, leg));
			} else {
				kit.box(x1, x2, z1, z2, deck - 0.06, deck, color, true);
				legs(kit, x1 + 0.02, x2 - 0.02, z1 + 0.02, z2 - 0.02, deck - 0.06, 0.1, leg);
			}
			kit.post(0, pz, 0.16, deck, 1.75, post);
			kit.box(-0.05, 0.05, pz, 0.2, 1.65, 1.75, post);
			kit.beam([ 0, 1.3, pz + 0.05 ], [ 0, 1.68, Math.min(pz + 0.42, 0.1) ], 0.07, post);
			kit.box(-0.012, 0.012, 0.14, 0.164, 1.25, 1.65, '#C8B080');
			kit.ring(0, 0.152, 0.06, 0.04, 1.22, 1.25, '#C8B080', false, 8);
			break;
		}
		case 'gravestone': {
			// The stone is at the far end, with the grave in front of it
			const half = s * 0.3;
			const stone = (-h / 2) + 0.12 + (s * 0.14);
			const foot = (h / 2) - 0.04;
			kit.dome(0, (stone + 0.1 + foot) / 2, half * 0.84, (foot - stone - 0.1) / 2, 0, 0.07, '#4A3A2C');
			kit.box(-half - 0.03, half + 0.03, stone - 0.07, stone + 0.07, 0, 0.05, darker(color, 0.75));
			const outline: [ number, number ][] = [ [ half, 0.05 ] ];
			for (let n = 0; n <= 6; ++n) {
				const angle = (n / 6) * Math.PI;
				outline.push([ Math.cos(angle) * half, 0.4 + (Math.sin(angle) * half * 0.8) ]);
			}
			outline.push([ -half, 0.05 ]);
			kit.extrude('z', stone - 0.045, stone + 0.045, outline, color);
			break;
		}
		case 'haystack': {
			const rx = (w / 2) - 0.08;
			const rz = (h / 2) - 0.08;
			kit.round(0, 0, rx, rz, 0, 0.22, darker(color, 0.85), { bottom: 0.92 });
			kit.dome(0, 0, rx, rz, 0.22, 0.45, color, true);
			break;
		}
		case 'rubble-pile': {
			// A heap, with blocks lying on it
			const rx = (w / 2) - 0.08;
			const rz = (h / 2) - 0.08;
			kit.dome(0, 0, rx, rz, 0, 0.26, color, true);
			const count = Math.round(5 * w * h) + 3;
			for (let n = 0; n < count; ++n) {
				const angle = rnd() * turn;
				const out = Math.sqrt(rnd()) * 0.8;
				const size = 0.08 + (rnd() * 0.1);
				const y = 0.26 * Math.cos((out * Math.PI) / 2) * 0.8;
				kit.slab(Math.cos(angle) * rx * out, Math.sin(angle) * rz * out, rnd() * Math.PI, size * 1.6, size, Math.max(0, y - 0.04), y + (size * 0.6), darker(color, 0.8 + (rnd() * 0.4)));
			}
			break;
		}
		case 'wreckage': {
			// Broken boards lying across each other, and one still standing
			const k = kit.lengthwise();
			const long = k.width - 0.2;
			const short = k.depth - 0.2;
			const count = Math.round(3 + (0.9 * w * h));
			for (let n = 0; n < count; ++n) {
				const heavy = n < 2;
				const angle = (rnd() - 0.5) * (heavy ? 0.7 : 1.5);
				// (No longer than fits)
				const room = Math.min(long / Math.max(0.1, Math.abs(Math.cos(angle))), short / Math.max(0.1, Math.abs(Math.sin(angle))));
				const length = Math.min(long * (0.55 + (rnd() * 0.35)), room * 0.85);
				const along = Math.abs(Math.cos(angle)) * length;
				const across = Math.abs(Math.sin(angle)) * length;
				const x = (rnd() - 0.5) * Math.max(0, long - along);
				const z = (rnd() - 0.5) * Math.max(0, short - across - 0.2);
				const y = n * 0.035;
				k.slab(x, z, angle, length, heavy ? 0.2 : 0.13 + (rnd() * 0.06), y, y + (heavy ? 0.12 : 0.05), darker(color, 0.75 + (rnd() * 0.4)));
			}
			k.beam([ -long * 0.2, 0, short * 0.15 ], [ long * 0.1, 0.55, -short * 0.1 ], 0.1, darker(color, 0.7));
			break;
		}
		case 'machinery': {
			// A block with two fans on top, pipes out of its far and left sides, and vents on its near side
			const e = edges(kit, 0.1);
			const bw = e.x2 - e.x1;
			const bh = e.z2 - e.z1;
			const fan = (Math.min(bw, bh) / 4) - 0.04;
			kit.box(e.x1 - 0.02, e.x2 + 0.02, e.z1 - 0.02, e.z2 + 0.02, 0, 0.08, darker(color, 0.6));
			kit.box(e.x1, e.x2, e.z1, e.z2, 0.08, 0.6, color, true);
			kit.ring(-bw / 4, -bh / 4, fan + 0.04, fan, 0.6, 0.68, darker(color, 0.7));
			kit.ring(bw / 4, bh / 4, (fan * 0.8) + 0.04, fan * 0.8, 0.6, 0.66, darker(color, 0.7));
			kit.tube('z', (-h / 2) + 0.005, e.z1 + 0.02, 0, 0.32, 0.06, '#8A8A84');
			kit.tube('x', (-w / 2) + 0.005, e.x1 + 0.02, 0, 0.32, 0.06, '#8A8A84');
			kit.aglow().ball(e.x2 - 0.08, 0.61, e.z1 + 0.08, 0.03, 0.03, 0.03, '#FF5040');
			kit.aglow().ball(e.x2 - 0.2, 0.61, e.z1 + 0.08, 0.03, 0.03, 0.03, '#50E070');
			for (let n = 0; n < 3; ++n) {
				kit.box(e.x1 + (bw * 0.15), e.x2 - (bw * 0.15), e.z2, e.z2 + 0.01, 0.2 + (n * 0.1), 0.25 + (n * 0.1), darker(color, 0.6));
			}
			break;
		}
		case 'market-stall': {
			// A counter of wares at the front, under a striped awning that slopes down towards whoever's buying
			const k = kit.lengthwise();
			const e = edges(k);
			const width = e.x2 - e.x1;
			const depth = e.z2 - e.z1;
			const counter = e.z1 + (depth * 0.55);
			k.box(e.x1 + 0.03, e.x2 - 0.03, counter, e.z2 - 0.02, 0, 0.4, darker(WOOD, 0.8));
			k.box(e.x1, e.x2, counter - 0.02, e.z2, 0.4, 0.45, WOOD, true);
			[ e.x1 + 0.03, e.x2 - 0.03 ].forEach(x => {
				k.post(x, e.z1 + 0.03, 0.06, 0, 1.32, DARK_WOOD);
				k.post(x, e.z2 - 0.03, 0.06, 0.45, 1.08, DARK_WOOD);
			});
			const stripes = Math.max(3, Math.round(width / 0.2));
			const back = e.z1 - 0.05;
			const front = e.z2 + 0.05;
			for (let n = 0; n < stripes; ++n) {
				const from = e.x1 - 0.05 + ((n * (width + 0.1)) / stripes);
				const to = e.x1 - 0.05 + (((n + 1) * (width + 0.1)) / stripes);
				const stripe = (n % 2) ? '#F0EAD8' : color;
				k.sheet([ [ from, 1.34, back ], [ to, 1.34, back ], [ to, 1.08, front ], [ from, 1.08, front ] ], stripe);
				k.sheet([ [ from, 1.08, front ], [ to, 1.08, front ], [ to, 0.98, front ], [ from, 0.98, front ] ], darker(stripe, 0.85));
			}
			const wares = [ '#D04030', '#E0A030', '#60A040', '#C8B080' ];
			for (let x = e.x1 + 0.1, n = 0; x < e.x2 - 0.08; x += 0.14, ++n) {
				k.ball(x, 0.49, e.z1 + (depth * 0.78), 0.045, 0.045, 0.045, wares[n % 4]);
			}
			k.box(e.x1 + 0.1, e.x1 + 0.1 + Math.min(0.4, width * 0.3), e.z1 + 0.06, e.z1 + (depth * 0.4), 0, 0.3, '#A27A45');
			break;
		}
		case 'mast': {
			// With a yard across it, a furled sail, and rigging down to its corners
			const r = s * 0.22;
			kit.round(0, 0, r * 1.5, r * 1.5, 0, 0.12, darker(color, 0.7), { segments: 12 });
			kit.round(0, 0, r, r, 0.12, 3.2, color, { top: 0.6, segments: 12 });
			// (Its yard is wider than its square: it's well above anything standing beside it)
			const yard = Math.max((w / 2) - 0.06, 1);
			kit.tube('x', -yard, yard, 0, 2.5, 0.04, darker(color, 0.8));
			kit.tube('x', -yard + 0.1, yard - 0.1, 0, 2.4, 0.07, '#E8DCC0');
			kit.round(0, 0, r + 0.12, r + 0.12, 2.85, 3, darker(color, 0.8), { bottom: 0.8, segments: 10 });
			[ -1, 1 ].forEach(sx => [ -1, 1 ].forEach(sz => kit.beam([ 0, 2.8, 0 ], [ sx * ((w / 2) - 0.04), 0, sz * ((h / 2) - 0.04) ], 0.012, '#C8B080')));
			break;
		}
		case 'orrery': {
			// A sun, with planets on arms round it
			const r = (s / 2) - 0.06;
			kit.round(0, 0, r * 0.5, r * 0.5, 0, 0.28, '#3A2414', { segments: 12, top: 0.6 });
			kit.round(0, 0, r, r, 0.28, 0.34, '#3A2414', { bottom: 0.8 });
			kit.ring(0, 0, r, r * 0.92, 0.34, 0.36, color);
			kit.round(0, 0, 0.025, 0.025, 0.34, 0.64, color, { segments: 6 });
			kit.ball(0, 0.7, 0, r * 0.16, r * 0.16, r * 0.16, '#F0C040');
			const planets: [ number, string, number ][] = [ [ 0.3, '#B0B0B0', 0.035 ], [ 0.45, '#E0B070', 0.047 ], [ 0.6, '#4080D0', 0.059 ], [ 0.75, '#C05030', 0.035 ], [ 0.88, '#D0A060', 0.047 ] ];
			planets.forEach(([ out, planet, size ], n) => {
				const angle = rnd() * turn;
				const y = 0.4 + (n * 0.04);
				const x = Math.cos(angle) * r * out;
				const z = Math.sin(angle) * r * out;
				kit.beam([ 0, y, 0 ], [ x, y, z ], 0.012, color);
				kit.ball(x, y + 0.02, z, size, size, size, planet);
			});
			break;
		}
		case 'pillar': {
			const r = (s / 2) - 0.06;
			kit.box(-r, r, -r, r, 0, 0.1, darker(color, 0.85));
			kit.round(0, 0, r * 0.9, r * 0.9, 0.1, 0.16, color, { top: 0.92 });
			kit.round(0, 0, r * 0.82, r * 0.82, 0.16, 1.14, color, { top: 0.9, segments: 16 });
			kit.round(0, 0, r * 0.9, r * 0.9, 1.14, 1.2, color, { bottom: 0.82 });
			kit.box(-r, r, -r, r, 1.2, 1.3, darker(color, 0.9));
			break;
		}
		case 'pipe': {
			// From end to end (so that pipes join up), with a joint at every square, on stands
			const k = kit.lengthwise();
			const r = Math.min(0.42, k.depth * 0.42) / 2;
			const y = r + 0.08;
			const left = -k.width / 2;
			k.tube('x', left, -left, 0, y, r, color);
			for (let n = 0; n <= k.width; ++n) {
				const x = Math.min(Math.max(left + n - 0.04, left + 0.04), -left - 0.12);
				k.tube('x', x, x + 0.08, 0, y, r + 0.05, darker(color, 0.7));
			}
			for (let x = left + 0.5; x < -left; ++x) {
				k.box(x - 0.04, x + 0.04, -r * 0.8, r * 0.8, 0, y - (r * 0.6), IRON);
			}
			break;
		}
		case 'reactor': {
			// A glowing core between a base and a cap, with four braces (its colour is the glow's)
			const r = (s / 2) - 0.06;
			const housing = '#5A646E';
			kit.round(0, 0, r, r, 0, 0.22, housing, { top: 0.9 });
			kit.aglow().round(0, 0, r * 0.55, r * 0.55, 0.22, 0.78, color, { segments: 14 });
			kit.round(0, 0, r * 0.9, r * 0.9, 0.78, 0.92, housing, { art: true, bottom: 0.75 });
			[ 0.36, 0.6 ].forEach(y => kit.ring(0, 0, r * 0.62, r * 0.5, y, y + 0.04, housing));
			for (let n = 0; n < 4; ++n) {
				const angle = (Math.PI / 4) + ((n * Math.PI) / 2);
				kit.slab(Math.cos(angle) * r * 0.76, Math.sin(angle) * r * 0.76, angle, r * 0.42, 0.12, 0, 0.86, '#2A3038');
			}
			break;
		}
		case 'scarecrow': {
			// (Its colour is the colour of its coat)
			const pole = '#7A5A3A';
			const straw = '#D8B860';
			kit.round(0, 0, 0.03, 0.03, 0, 0.95, pole, { segments: 6 });
			kit.tube('x', -s * 0.44, s * 0.44, 0, 0.66, 0.025, pole);
			kit.box(-s * 0.2, s * 0.2, -0.06, 0.06, 0.32, 0.72, color);
			[ -1, 1 ].forEach(side => {
				kit.box(Math.min(side * s * 0.2, side * s * 0.34), Math.max(side * s * 0.2, side * s * 0.34), -0.045, 0.045, 0.6, 0.72, color);
				kit.ball(side * s * 0.37, 0.66, 0, 0.05, 0.05, 0.05, straw);
			});
			kit.box(-s * 0.17, s * 0.17, -0.04, 0.04, 0.26, 0.32, straw);
			kit.ball(0, 0.83, 0, 0.1, 0.11, 0.1, '#D8C090');
			kit.round(0, 0, Math.min(s * 0.2, 0.22), Math.min(s * 0.2, 0.22), 0.9, 0.92, '#A08040', { segments: 12 });
			kit.round(0, 0, 0.1, 0.1, 0.92, 1.04, '#C8A050', { top: 0.7, segments: 10 });
			break;
		}
		case 'ships-wheel': {
			// Upright on a post, facing the near side
			const r = Math.min(s * 0.3, 0.45);
			const y = (r * 1.35) + 0.3;
			const z = 0.02;
			kit.box(-0.07, 0.07, -0.14, -0.02, 0, y + 0.05, darker(color, 0.6));
			kit.tube('z', -0.02, z + 0.05, 0, y, 0.035, '#C8A050');
			for (let n = 0; n < 16; ++n) {
				const a = (n / 16) * turn;
				const b = ((n + 1) / 16) * turn;
				kit.extrude('z', z, z + 0.04, [
					[ Math.cos(a) * r * 0.91, y + (Math.sin(a) * r * 0.91) ],
					[ Math.cos(b) * r * 0.91, y + (Math.sin(b) * r * 0.91) ],
					[ Math.cos(b) * r * 1.09, y + (Math.sin(b) * r * 1.09) ],
					[ Math.cos(a) * r * 1.09, y + (Math.sin(a) * r * 1.09) ]
				], color);
			}
			for (let n = 0; n < 8; ++n) {
				const angle = (n / 8) * turn;
				kit.beam([ Math.cos(angle) * r * 0.1, y + (Math.sin(angle) * r * 0.1), z + 0.02 ], [ Math.cos(angle) * r * 1.32, y + (Math.sin(angle) * r * 1.32), z + 0.02 ], 0.03, darker(color, 1.2));
			}
			kit.tube('z', z - 0.005, z + 0.045, 0, y, r * 0.28, '#C8A050');
			break;
		}
		case 'sofa': {
			// Its back is along the far side, with an arm at each end
			const k = kit.lengthwise();
			const e = edges(k);
			const width = e.x2 - e.x1;
			const back = e.z1 + ((e.z2 - e.z1) * 0.3);
			k.box(e.x1, e.x2, e.z1, e.z2, 0.05, 0.26, darker(color, 0.8));
			legs(k, e.x1 + 0.02, e.x2 - 0.02, e.z1 + 0.02, e.z2 - 0.02, 0.05, 0.07, DARK_WOOD);
			k.box(e.x1, e.x2, e.z1, back, 0.26, 0.6, color);
			k.box(e.x1, e.x1 + 0.18, back, e.z2, 0.26, 0.44, color);
			k.box(e.x2 - 0.18, e.x2, back, e.z2, 0.26, 0.44, color);
			const seats = Math.max(1, Math.round((width - 0.4) / 0.6));
			const seat = (width - 0.36) / seats;
			for (let n = 0; n < seats; ++n) {
				const x = e.x1 + 0.18 + (n * seat);
				k.box(x + 0.01, x + seat - 0.01, back, e.z2 - 0.01, 0.26, 0.33, darker(color, 1.15));
				k.box(x + 0.02, x + seat - 0.02, back, back + 0.06, 0.33, 0.56, darker(color, 1.08));
			}
			break;
		}
		case 'statue': {
			// A robed figure on a plinth, holding a staff, facing the near side
			const p = s - 0.12;
			const f = Math.min(Math.max(s, 1), 2);
			const base = 0.24 * f;
			kit.box(-p / 2, p / 2, -p / 2, p / 2, 0, 0.2 * f, darker(color, 0.8));
			kit.box(-p * 0.42, p * 0.42, -p * 0.42, p * 0.42, 0.2 * f, base, color);
			kit.round(0, 0, p * 0.24, p * 0.17, base, base + (0.44 * f), color, { top: 0.7, segments: 10 });
			kit.ball(0, base + (0.52 * f), 0, p * 0.3, 0.14 * f, p * 0.17, color);
			[ -1, 1 ].forEach(side => kit.round(side * p * 0.27, 0.02, p * 0.06, p * 0.06, base + (0.2 * f), base + (0.52 * f), darker(color, 0.92), { segments: 6 }));
			kit.round(0, 0, p * 0.07, p * 0.07, base + (0.6 * f), base + (0.68 * f), color, { segments: 6 });
			kit.ball(0, base + (0.76 * f), 0, p * 0.14, 0.11 * f, p * 0.14, color);
			kit.beam([ p * 0.3, base, p * 0.1 ], [ p * 0.3, base + (0.95 * f), p * 0.1 ], 0.03 * f, darker(color, 0.85));
			break;
		}
		case 'support-beam': {
			// A post, with a brace up to each far corner
			const half = (s * 0.36) / 2;
			kit.box(-half, half, -half, half, 0, 1.3, color, true);
			[ -1, 1 ].forEach(side => kit.beam([ side * half * 0.5, 0.75, -half * 0.5 ], [ side * ((w / 2) - 0.06), 1.28, (-h / 2) + 0.06 ], 0.09, darker(color, 0.75)));
			break;
		}
		case 'tent': {
			// Its ridge runs the long way, and its door is at the right-hand end
			const k = kit.lengthwise();
			const e = edges(k);
			const top = Math.min(1, (e.z2 - e.z1) * 0.85);
			const door = (e.z2 - e.z1) * 0.2;
			k.roof(e.x1, e.x2, e.z1, e.z2, 0, top, color, true);
			k.sheet([ [ e.x2 + 0.004, 0, -door ], [ e.x2 + 0.004, 0, door ], [ e.x2 + 0.004, top * 0.62, 0 ] ], '#140E08');
			k.tube('x', e.x1 - 0.03, e.x2 + 0.03, 0, top, 0.015, DARK_WOOD);
			break;
		}
		case 'tesla-coil': {
			// A copper coil with a ball on top, throwing sparks (its colour is the sparks')
			const r = (s / 2) - 0.08;
			const turns = 7;
			const top = 0.16 + (turns * 0.08);
			kit.round(0, 0, r * 0.8, r * 0.8, 0, 0.16, '#2A2A2A', { top: 0.9 });
			for (let n = 0; n < turns; ++n) {
				const radius = r * (0.5 - (n * 0.035));
				kit.round(0, 0, radius, radius, 0.16 + (n * 0.08), 0.24 + (n * 0.08), (n % 2) ? '#B87333' : '#9A5F28', { top: 0.9, segments: 12 });
			}
			kit.round(0, 0, 0.04, 0.04, top, top + 0.1, '#6A6A70', { segments: 6 });
			kit.ball(0, top + 0.16, 0, r * 0.5, 0.09, r * 0.5, '#9AA0A6');
			for (let n = 0; n < 3; ++n) {
				const angle = rnd() * turn;
				const cos = Math.cos(angle);
				const sin = Math.sin(angle);
				const bend: Spot = [ (cos * r * 0.75) + ((rnd() - 0.5) * 0.1), top + 0.16 + ((rnd() - 0.3) * 0.2), (sin * r * 0.75) + ((rnd() - 0.5) * 0.1) ];
				kit.aglow().beam([ cos * r * 0.45, top + 0.16, sin * r * 0.45 ], bend, 0.018, darker(color, 1.3));
				kit.aglow().beam(bend, [ cos * r, top + 0.1 + ((rnd() - 0.5) * 0.3), sin * r ], 0.018, darker(color, 1.3));
			}
			break;
		}
		case 'throne': {
			// Gold, on a step, with a tall pointed back at the far end (its colour is the colour of its cushions)
			const half = (s * 0.82) / 2;
			const gold = '#D8B050';
			const back = half - 0.04;
			const pane = -half + 0.205;
			kit.box(-half, half, -half, half, 0, 0.08, darker(gold, 0.7));
			kit.box(-half + 0.04, half - 0.04, -half + 0.04, half - 0.02, 0.08, 0.34, gold);
			kit.box(-half + 0.16, half - 0.16, -half + 0.2, half - 0.04, 0.34, 0.39, color);
			[ -1, 1 ].forEach(side => {
				kit.box(Math.min(side * (half - 0.04), side * (half - 0.15)), Math.max(side * (half - 0.04), side * (half - 0.15)), -half + 0.2, half - 0.04, 0.34, 0.54, '#B89040');
				kit.ball(side * (half - 0.095), 0.57, half - 0.08, 0.05, 0.05, 0.05, gold);
			});
			kit.extrude('z', -half + 0.04, -half + 0.2, [ [ -back, 0.34 ], [ -back, 1.05 ], [ 0, 1.3 ], [ back, 1.05 ], [ back, 0.34 ] ], gold);
			kit.sheet([ [ -back + 0.1, 0.42, pane ], [ back - 0.1, 0.42, pane ], [ back - 0.1, 0.98, pane ], [ -back + 0.1, 0.98, pane ] ], color);
			kit.ball(0, 1.16, pane, 0.035, 0.035, 0.035, '#C02030');
			break;
		}
		case 'tree-stump': {
			// (Its colour is the colour of its bark)
			const r = (s / 2) - 0.12;
			const bark = darker(color, 0.75);
			const reach = Math.min(r * 1.38, (s / 2) - 0.02);
			kit.round(0, 0, r, r, 0, 0.3, bark, { bottom: 1.18, top: 0.86, art: true, segments: 14 });
			for (let n = 0; n < 5; ++n) {
				const angle = ((n / 5) * turn) + (rnd() * 0.6);
				kit.beam([ Math.cos(angle) * r * 0.8, 0.14, Math.sin(angle) * r * 0.8 ], [ Math.cos(angle) * reach, 0, Math.sin(angle) * reach ], 0.07, bark);
			}
			break;
		}
		case 'trough': {
			// A wooden tub of water on two stands (its colour is the water's)
			const k = kit.lengthwise();
			const e = { x1: (-k.width / 2) + 0.06, x2: (k.width / 2) - 0.06, z1: (-k.depth / 2) + 0.14, z2: (k.depth / 2) - 0.14 };
			const tub = '#7A5A3A';
			[ e.x1 + 0.12, e.x2 - 0.12 ].forEach(x => k.box(x - 0.04, x + 0.04, e.z1 + 0.02, e.z2 - 0.02, 0, 0.14, darker(tub, 0.7)));
			k.box(e.x1, e.x2, e.z1, e.z2, 0.14, 0.18, darker(tub, 0.8));
			k.box(e.x1, e.x2, e.z1, e.z1 + 0.07, 0.18, 0.42, tub);
			k.box(e.x1, e.x2, e.z2 - 0.07, e.z2, 0.18, 0.42, tub);
			k.box(e.x1, e.x1 + 0.07, e.z1, e.z2, 0.18, 0.42, tub);
			k.box(e.x2 - 0.07, e.x2, e.z1, e.z2, 0.18, 0.42, tub);
			k.box(e.x1 + 0.07, e.x2 - 0.07, e.z1 + 0.07, e.z2 - 0.07, 0.18, 0.37, color);
			[ e.x1 + 0.04, e.x2 - 0.07 ].forEach(x => k.box(x, x + 0.03, e.z1 - 0.008, e.z2 + 0.008, 0.14, 0.425, IRON));
			break;
		}
		case 'turret': {
			// A dome on a base, its two barrels pointing at the near side
			const r = (s / 2) - 0.1;
			const y = 0.36 + (r * 0.2);
			kit.round(0, 0, r + 0.04, r + 0.04, 0, 0.28, '#2A3038', { art: true, segments: 8 });
			kit.round(0, 0, r * 0.65, r * 0.65, 0.28, 0.36, darker(color, 0.8), { segments: 12 });
			kit.dome(0, 0, r * 0.6, r * 0.6, 0.36, r * 0.5, color);
			[ -0.075, 0.075 ].forEach(x => kit.tube('z', r * 0.3, (h / 2) - 0.02, x, y, 0.032, '#1A1E24'));
			kit.aglow().ball(0, y + (r * 0.2), r * 0.45, 0.04, 0.04, 0.04, '#FF3030');
			break;
		}
		case 'weapon-rack': {
			// A rack along the far side, with weapons standing against it
			const k = kit.lengthwise();
			const e = edges(k);
			const depth = e.z2 - e.z1;
			const rack = e.z1 + 0.08;
			const foot = e.z1 + Math.min(depth - 0.04, 0.3);
			// How far forward something leaning on the rack is, this high up
			const lean = (y: number) => foot + ((rack + 0.03 - foot) * ((y - 0.05) / 0.95));
			k.box(e.x1, e.x2, e.z1, e.z1 + Math.min(depth, 0.4), 0, 0.05, darker(color, 0.7));
			[ e.x1 + 0.04, e.x2 - 0.04 ].forEach(x => k.post(x, rack, 0.07, 0.05, 0.85, color));
			[ 0.32, 0.74 ].forEach(y => k.box(e.x1 + 0.04, e.x2 - 0.04, rack - 0.025, rack + 0.025, y, y + 0.05, color));
			for (let x = e.x1 + 0.15; x < e.x2 - 0.1; x += 0.16) {
				const pick = rnd();
				if (pick < 0.4) {
					// A spear
					k.beam([ x, 0.05, lean(0.05) ], [ x, 1, lean(1) ], 0.025, '#8A5A2B');
					k.beam([ x, 1, lean(1) ], [ x, 1.13, lean(1.13) ], 0.045, '#B0B0B8');
				} else if (pick < 0.7) {
					// A sword, point down
					k.beam([ x, 0.07, lean(0.07) ], [ x, 0.6, lean(0.6) ], 0.035, '#C8C8D0');
					k.box(x - 0.06, x + 0.06, lean(0.6) - 0.015, lean(0.6) + 0.015, 0.6, 0.625, '#8A6A30');
					k.beam([ x, 0.625, lean(0.625) ], [ x, 0.76, lean(0.76) ], 0.028, '#8A6A30');
				} else {
					// An axe
					k.beam([ x, 0.05, lean(0.05) ], [ x, 0.88, lean(0.88) ], 0.03, '#8A5A2B');
					k.box(x, x + 0.1, lean(0.78) - 0.015, lean(0.78) + 0.015, 0.7, 0.86, '#9A9AA2');
				}
			}
			break;
		}
		case 'well': {
			// A ring of stone round the water, with a winch and a bucket over it
			const r = (s / 2) - 0.06;
			const wood = '#6A4426';
			kit.ring(0, 0, r, r * 0.68, 0, 0.42, color, true, 14);
			kit.round(0, 0, r * 0.68, r * 0.68, 0, 0.2, '#1A3440', { segments: 14 });
			[ -1, 1 ].forEach(side => kit.post(side * r * 0.84, 0, 0.08, 0.42, 1, wood));
			kit.tube('x', -r * 0.84, r * 0.84, 0, 0.95, 0.035, wood);
			kit.box((r * 0.84) + 0.04, (r * 0.84) + 0.07, -0.015, 0.015, 0.83, 0.97, IRON);
			kit.box(-0.008, 0.008, -0.008, 0.008, 0.62, 0.95, '#C8B080');
			kit.round(0, 0, 0.07, 0.07, 0.5, 0.62, '#8A5A2B', { bottom: 0.8, segments: 8 });
			break;
		}
		case 'woodpile': {
			// Logs lying the long way, stacked up to three deep (its colour is the colour of their bark)
			const k = kit.lengthwise();
			const e = edges(k);
			const depth = k.depth - 0.1;
			const rows = Math.max(3, Math.round(depth / 0.16));
			const r = depth / rows / 2;
			for (let layer = 0; layer < Math.min(3, rows); ++layer) {
				for (let n = 0; n < rows - layer; ++n) {
					const z = (-depth / 2) + r + (layer * r) + (n * r * 2);
					const y = r + (layer * r * 1.73);
					const shift = (rnd() - 0.5) * 0.08;
					const from = e.x1 + 0.04 + shift;
					const to = e.x2 - 0.04 + shift;
					k.tube('x', from, to, z, y, r * 0.97, darker(color, 0.8 + (rnd() * 0.35)));
					[ from - 0.004, to ].forEach(x => k.tube('x', x, x + 0.004, z, y, r * 0.8, '#D8B888'));
				}
			}
			break;
		}
		default:
			kit.box(x1, x2, z1, z2, 0, 0.4, color, true);
			break;
	}
};

/**
 * Makes the furniture that stands on a map's floor into shapes, for a 3D scene.
 * (Furniture that lies flat, such as a rug, is part of the painting of the floor.)
 */
export const createFurniture = (furniture: MapFurniture[], bounds: MapBoundaries, anisotropy: number): Object3D[] => {
	const objects: Object3D[] = [];
	const plain = new ShapeBuilder();
	const shadows = new ShapeBuilder();
	const glowing = new ShapeBuilder();

	furniture.filter(item => !isFlatFurniture(item.kind)).forEach(item => {
		// How big it is before it's turned, which is how its art is drawn
		const quarterTurn = (item.rotation % 180) !== 0;
		const width = quarterTurn ? item.dimensions.height : item.dimensions.width;
		const depth = quarterTurn ? item.dimensions.width : item.dimensions.height;
		const middleX = item.position.x - bounds.minX + (item.dimensions.width / 2);
		const middleZ = item.position.y - bounds.minY + (item.dimensions.height / 2);
		const cos = Math.cos((item.rotation * Math.PI) / 180);
		const sin = Math.sin((item.rotation * Math.PI) / 180);
		const color = `#${item.color || getFurnitureDefaultColor(item.kind)}`;

		const pictured = new ShapeBuilder();
		const kit = new Kit(
			width,
			depth,
			plain,
			pictured,
			(x, y, z) => ({ x: middleX + (x * cos) - (z * sin), y: y, z: middleZ + (x * sin) + (z * cos) }),
			(x, z) => [ (x / width) + 0.5, 0.5 - (z / depth) ],
			glowing
		);
		shape(item, kit, color);

		// A soft shadow where it meets the floor
		const half = { x: (item.dimensions.width / 2) - 0.02, z: (item.dimensions.height / 2) - 0.02 };
		shadows.quad(
			{ x: middleX - half.x, y: 0.012, z: middleZ - half.z }, { x: middleX + half.x, y: 0.012, z: middleZ - half.z },
			{ x: middleX + half.x, y: 0.012, z: middleZ + half.z }, { x: middleX - half.x, y: 0.012, z: middleZ + half.z },
			0x000000
		);

		if (!pictured.isEmpty) {
			// Its art, as on the flat map, on its own colour (which shows wherever the art leaves a gap)
			const canvas = document.createElement('canvas');
			canvas.width = Math.round(width * ART_PIXELS);
			canvas.height = Math.round(depth * ART_PIXELS);
			const ctx = canvas.getContext('2d');
			if (ctx) {
				ctx.fillStyle = darker(color, 0.8);
				ctx.fillRect(0, 0, canvas.width, canvas.height);
				ctx.translate(canvas.width / 2, canvas.height / 2);
				ctx.scale(ART_PIXELS, ART_PIXELS);
				drawFurnitureArt(ctx, ART_AS[item.kind] ?? item.kind, width, depth, item.seed, item.color || getFurnitureDefaultColor(item.kind));
			}
			const texture = new CanvasTexture(canvas);
			texture.colorSpace = SRGBColorSpace;
			texture.anisotropy = anisotropy;
			objects.push(new Mesh(pictured.toGeometry(), new MeshLambertMaterial({ map: texture, side: DoubleSide })));
		}
	});

	if (!plain.isEmpty) {
		objects.push(new Mesh(plain.toGeometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })));
	}
	if (!glowing.isEmpty) {
		// (Not lit by anything, so neither shaded nor darkened)
		objects.push(new Mesh(glowing.toGeometry(), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })));
	}
	if (!shadows.isEmpty) {
		const mesh = new Mesh(shadows.toGeometry(), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
		mesh.renderOrder = 1;
		objects.push(mesh);
	}
	return objects;
};
