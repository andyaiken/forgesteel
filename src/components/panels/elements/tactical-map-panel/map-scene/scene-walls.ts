import { CanvasTexture, DoubleSide, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, RepeatWrapping, SRGBColorSpace, Texture } from 'three';
import { MapBoundaries, MapWall, MapWallTexture } from '@/models/tactical-map';
import { Point3, ShapeBuilder, seededRandom, shade } from '@/components/panels/elements/tactical-map-panel/map-scene/scene-shapes';
import { TacticalMapLogic } from '@/logic/tactical-map-logic';

// The scene is measured in squares: a square is one unit across, the floor is at height 0, and map y runs along the scene's z axis

// How thick walls are, in squares (as they're painted on the flat map)
const WALL_THICKNESS = 0.3;

// How high walls stand, in squares (a standee is about a square tall). They're kept low, so they don't hide what's behind them
export const WALL_HEIGHT = 0.9;

// The posts at each side of a door, window or grille, and the height of a window's sill
const POST = 0.12;
const SILL = 0.3;

// The pictures on the sides of walls are this many pixels to a square, and two squares long
const PIXELS = 128;
const PICTURE_WIDTH = PIXELS * 2;

const STONE = 0x77716a;
const IRON = 0x2e3035;
const WOOD = 0x6b4a2f;

type Ctx = CanvasRenderingContext2D;

// #region Pictures

const css = (color: number, factor = 1) => `#${shade(color, factor).toString(16).padStart(6, '0')}`;

// Draws something that may hang over the picture's left or right edge, so that the picture joins up with itself end to end
const wrapped = (ctx: Ctx, draw: () => void) => {
	[ -PICTURE_WIDTH, 0, PICTURE_WIDTH ].forEach(dx => {
		ctx.save();
		ctx.translate(dx, 0);
		draw();
		ctx.restore();
	});
};

// Courses of blocks, each course set off from the one below
const paintBlocks = (ctx: Ctx, color: number, courses: number, blockWidth: number, variation: number, rnd: () => number) => {
	const courseHeight = PIXELS / courses;
	ctx.fillStyle = css(color, 0.45);
	ctx.fillRect(0, 0, PICTURE_WIDTH, PIXELS);
	for (let course = 0; course < courses; ++course) {
		const offset = (course % 2) * (blockWidth / 2);
		for (let x = -offset; x < PICTURE_WIDTH; x += blockWidth) {
			const factor = 1 + ((rnd() - 0.5) * variation);
			const y = course * courseHeight;
			wrapped(ctx, () => {
				ctx.fillStyle = css(color, factor);
				ctx.fillRect(x + 1, y + 1, blockWidth - 2, courseHeight - 2);
				// Light catches the top of each block, and the bottom is in shadow
				ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
				ctx.fillRect(x + 1, y + 1, blockWidth - 2, 2);
				ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
				ctx.fillRect(x + 1, y + courseHeight - 3, blockWidth - 2, 2);
			});
		}
	}
};

// Patches of lighter and darker colour
const paintMottle = (ctx: Ctx, color: number, count: number, size: number, variation: number, rnd: () => number) => {
	ctx.fillStyle = css(color);
	ctx.fillRect(0, 0, PICTURE_WIDTH, PIXELS);
	for (let n = 0; n < count; ++n) {
		const x = rnd() * PICTURE_WIDTH;
		const y = rnd() * PIXELS;
		const rx = size * (0.5 + rnd());
		const ry = size * (0.4 + (rnd() * 0.6));
		const factor = 1 + ((rnd() - 0.5) * variation);
		const turn = rnd() * Math.PI;
		wrapped(ctx, () => {
			// (Top and bottom join up too)
			[ -PIXELS, 0, PIXELS ].forEach(dy => {
				ctx.fillStyle = css(color, factor);
				ctx.beginPath();
				ctx.ellipse(x, y + dy, rx, ry, turn, 0, Math.PI * 2);
				ctx.fill();
			});
		});
	}
};

// Upright planks
const paintPlanks = (ctx: Ctx, color: number, plankWidth: number, rnd: () => number) => {
	for (let x = 0; x < PICTURE_WIDTH; x += plankWidth) {
		ctx.fillStyle = css(color, 0.8 + (rnd() * 0.4));
		ctx.fillRect(x, 0, plankWidth, PIXELS);
		// Grain
		ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)';
		ctx.lineWidth = 1;
		for (let n = 0; n < 3; ++n) {
			const gx = x + 3 + (rnd() * (plankWidth - 6));
			ctx.beginPath();
			ctx.moveTo(gx, 0);
			ctx.lineTo(gx, PIXELS);
			ctx.stroke();
		}
		ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
		ctx.fillRect(x, 0, 1.5, PIXELS);
	}
};

const paintSide = (ctx: Ctx, look: MapWallTexture) => {
	const rnd = seededRandom(look.length * 7919);
	switch (look) {
		case 'brick':
			paintBlocks(ctx, 0x8a4b3a, 8, 32, 0.35, rnd);
			break;
		case 'rock':
			paintMottle(ctx, 0x5f5b55, 70, 16, 0.5, rnd);
			break;
		case 'earth':
			paintMottle(ctx, 0x5c4630, 50, 20, 0.3, rnd);
			// Stones in the soil
			for (let n = 0; n < 30; ++n) {
				ctx.fillStyle = css(0x8a8078, 0.7 + (rnd() * 0.5));
				ctx.beginPath();
				ctx.arc(8 + (rnd() * (PICTURE_WIDTH - 16)), 6 + (rnd() * (PIXELS - 12)), 1.5 + (rnd() * 2.5), 0, Math.PI * 2);
				ctx.fill();
			}
			break;
		case 'hedge':
			paintMottle(ctx, 0x2c5226, 320, 5, 0.9, rnd);
			break;
		case 'wood':
			paintPlanks(ctx, WOOD, 32, rnd);
			break;
		case 'ice': {
			const g = ctx.createLinearGradient(0, 0, 0, PIXELS);
			g.addColorStop(0, '#d8eef8');
			g.addColorStop(1, '#8fc0da');
			ctx.fillStyle = g;
			ctx.fillRect(0, 0, PICTURE_WIDTH, PIXELS);
			// Cracks and gleams
			for (let n = 0; n < 14; ++n) {
				const x = rnd() * PICTURE_WIDTH;
				const y = rnd() * PIXELS;
				const dx = (rnd() - 0.5) * 50;
				const dy = 15 + (rnd() * 40);
				const pale = rnd() > 0.5;
				wrapped(ctx, () => {
					ctx.strokeStyle = pale ? 'rgba(255, 255, 255, 0.7)' : 'rgba(60, 110, 150, 0.45)';
					ctx.lineWidth = 1.2;
					ctx.beginPath();
					ctx.moveTo(x, y);
					ctx.lineTo(x + dx, y + dy);
					ctx.lineTo(x + (dx * 1.4), y + (dy * 1.6));
					ctx.stroke();
				});
			}
			break;
		}
		case 'metal':
			ctx.fillStyle = css(0x7b838c);
			ctx.fillRect(0, 0, PICTURE_WIDTH, PIXELS);
			// Plates, riveted at their corners
			for (let x = 0; x < PICTURE_WIDTH; x += PIXELS) {
				const g = ctx.createLinearGradient(0, 0, 0, PIXELS);
				g.addColorStop(0, css(0x7b838c, 0.8 + (rnd() * 0.3)));
				g.addColorStop(1, css(0x7b838c, 0.6));
				ctx.fillStyle = g;
				ctx.fillRect(x + 2, 2, PIXELS - 4, PIXELS - 4);
				ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
				ctx.lineWidth = 2;
				ctx.strokeRect(x + 2, 2, PIXELS - 4, PIXELS - 4);
				ctx.fillStyle = css(0x7b838c, 1.35);
				[ [ 10, 10 ], [ PIXELS - 10, 10 ], [ 10, PIXELS - 10 ], [ PIXELS - 10, PIXELS - 10 ] ].forEach(([ rx, ry ]) => {
					ctx.beginPath();
					ctx.arc(x + rx, ry, 3, 0, Math.PI * 2);
					ctx.fill();
				});
			}
			break;
		case 'curtain':
			// Folds
			for (let x = 0; x < PICTURE_WIDTH; ++x) {
				const fold = 0.75 + (0.35 * Math.sin((x / PICTURE_WIDTH) * Math.PI * 2 * 12));
				ctx.fillStyle = css(0x7d2f3a, fold);
				ctx.fillRect(x, 0, 1, PIXELS);
			}
			ctx.fillStyle = '#d8b050';
			ctx.fillRect(0, PIXELS - 14, PICTURE_WIDTH, 4);
			break;
		default:
			paintBlocks(ctx, STONE, 4, 64, 0.3, rnd);
			break;
	}
};

// A wooden door leaf, or half of a metal one (the whole picture is the leaf)
const paintLeaf = (ctx: Ctx, metal: boolean) => {
	const rnd = seededRandom(metal ? 11 : 5);
	if (metal) {
		const g = ctx.createLinearGradient(0, 0, 0, PIXELS);
		g.addColorStop(0, '#9aa1aa');
		g.addColorStop(1, '#6a727c');
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, PICTURE_WIDTH, PIXELS);
		ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
		ctx.lineWidth = 4;
		ctx.strokeRect(8, 8, PICTURE_WIDTH - 16, PIXELS - 16);
		// A window slit, and warning stripes along the bottom
		ctx.fillStyle = '#40d8f0';
		ctx.fillRect(PICTURE_WIDTH * 0.3, 26, PICTURE_WIDTH * 0.4, 12);
		for (let x = -20; x < PICTURE_WIDTH; x += 28) {
			ctx.fillStyle = '#e0b030';
			ctx.beginPath();
			ctx.moveTo(x, PIXELS - 10);
			ctx.lineTo(x + 14, PIXELS - 10);
			ctx.lineTo(x + 28, PIXELS - 26);
			ctx.lineTo(x + 14, PIXELS - 26);
			ctx.closePath();
			ctx.fill();
		}
		return;
	}
	paintPlanks(ctx, 0x7a5230, PICTURE_WIDTH / 6, rnd);
	// Iron bands, studded, and a ring to pull it by
	[ 22, PIXELS - 34 ].forEach(y => {
		ctx.fillStyle = '#2e3035';
		ctx.fillRect(0, y, PICTURE_WIDTH, 12);
		ctx.fillStyle = '#8a9099';
		for (let x = 14; x < PICTURE_WIDTH; x += 30) {
			ctx.beginPath();
			ctx.arc(x, y + 6, 3, 0, Math.PI * 2);
			ctx.fill();
		}
	});
	ctx.strokeStyle = '#2e3035';
	ctx.lineWidth = 5;
	ctx.beginPath();
	ctx.arc(PICTURE_WIDTH - 40, PIXELS / 2, 11, 0, Math.PI * 2);
	ctx.stroke();
};

// Panes of coloured glass in lead
const paintStainedGlass = (ctx: Ctx) => {
	const rnd = seededRandom(31);
	const colors = [ '#c03048', '#3060c0', '#e0b030', '#30a060', '#8040b0', '#e07030' ];
	const size = 32;
	ctx.fillStyle = '#1c1c20';
	ctx.fillRect(0, 0, PICTURE_WIDTH, PIXELS);
	for (let row = -1; row <= (PIXELS / size) * 2; ++row) {
		for (let col = -1; col <= PICTURE_WIDTH / size; ++col) {
			const cx = (col * size) + ((row % 2) * (size / 2));
			const cy = row * (size / 2);
			ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
			ctx.beginPath();
			ctx.moveTo(cx, cy - (size / 2) + 2);
			ctx.lineTo(cx + (size / 2) - 2, cy);
			ctx.lineTo(cx, cy + (size / 2) - 2);
			ctx.lineTo(cx - (size / 2) + 2, cy);
			ctx.closePath();
			ctx.fill();
		}
	}
};

// Things that can be seen between: only the bars or boards are painted, and the rest is left clear (the whole picture is the height of the thing)
const paintOpenwork = (ctx: Ctx, look: MapWallTexture) => {
	const upright = (x: number, width: number, top: number, color: number) => {
		const g = ctx.createLinearGradient(x, 0, x + width, 0);
		g.addColorStop(0, css(color, 0.7));
		g.addColorStop(0.4, css(color, 1.7));
		g.addColorStop(1, css(color, 0.6));
		ctx.fillStyle = g;
		ctx.fillRect(x, top, width, PIXELS - top);
	};
	switch (look) {
		case 'portcullis':
			for (let x = 8; x < PICTURE_WIDTH; x += 32) {
				upright(x, 9, 0, 0x4a4d52);
			}
			for (let y = 10; y < PIXELS - 16; y += 30) {
				ctx.fillStyle = css(0x4a4d52, 0.85);
				ctx.fillRect(0, y, PICTURE_WIDTH, 8);
			}
			break;
		case 'iron-fence':
			for (let x = 5; x < PICTURE_WIDTH; x += 21.33) {
				upright(x, 5, 14, IRON);
				// A spear point on each
				ctx.fillStyle = css(IRON, 1.3);
				ctx.beginPath();
				ctx.moveTo(x - 3, 16);
				ctx.lineTo(x + 2.5, 0);
				ctx.lineTo(x + 8, 16);
				ctx.closePath();
				ctx.fill();
			}
			[ 26, PIXELS - 22 ].forEach(y => {
				ctx.fillStyle = css(IRON, 1.2);
				ctx.fillRect(0, y, PICTURE_WIDTH, 7);
			});
			break;
		case 'railing':
			for (let x = 8; x < PICTURE_WIDTH; x += 32) {
				upright(x, 10, 0, WOOD);
			}
			break;
		case 'fence':
			[ 20, 70 ].forEach(y => {
				const g = ctx.createLinearGradient(0, y, 0, y + 26);
				g.addColorStop(0, css(0x7a5a38, 1.25));
				g.addColorStop(1, css(0x7a5a38, 0.7));
				ctx.fillStyle = g;
				ctx.fillRect(0, y, PICTURE_WIDTH, 26);
			});
			break;
		default:
			// Bars
			for (let x = 5; x < PICTURE_WIDTH; x += 21.33) {
				upright(x, 6, 0, 0x4a4d52);
			}
			break;
	}
};

const createPicture = (anisotropy: number, paint: (ctx: Ctx) => void) => {
	const canvas = document.createElement('canvas');
	canvas.width = PICTURE_WIDTH;
	canvas.height = PIXELS;
	const ctx = canvas.getContext('2d');
	if (ctx) {
		paint(ctx);
	}
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	texture.wrapS = RepeatWrapping;
	texture.wrapT = RepeatWrapping;
	texture.anisotropy = anisotropy;
	return texture;
};

// #endregion

// #region Shapes

// A stretch of wall: places are measured along it from its start, across it from its middle, and up from the floor
interface Stretch {
	x: number;
	z: number;
	// Along it, and across it
	ax: number;
	az: number;
	cx: number;
	cz: number;
	length: number;
	// How far along the whole wall it starts, so that the picture on its sides carries on from the stretch before
	start: number;
	isFirst: boolean;
	isLast: boolean;
}

const at = (stretch: Stretch, along: number, across: number, up: number): Point3 => ({
	x: stretch.x + (stretch.ax * along) + (stretch.cx * across),
	y: up,
	z: stretch.z + (stretch.az * along) + (stretch.cz * across)
});

interface Box {
	from: number;
	to: number;
	// Half how thick it is
	half: number;
	bottom: number;
	top: number;
}

/**
 * Stands a map's walls up, for a 3D scene. Each wall's top is painted as it is on the flat map (from this painting of the whole map),
 * and its sides are pictured to suit what it's made of. Doors, windows, grilles, fences and the like are shaped as what they are.
 * If some squares of the map are hidden, a length of wall is left out unless there's a square beside it that isn't.
 */
export const createWalls = (walls: { wall: MapWall, look: MapWallTexture }[], bounds: MapBoundaries, painting: Texture, anisotropy: number, isHidden?: (x: number, y: number) => boolean): Object3D[] => {
	const width = 1 + bounds.maxX - bounds.minX;
	const depth = 1 + bounds.maxY - bounds.minY;

	const tops = new ShapeBuilder();
	// Anything that's a plain colour
	const plain = new ShapeBuilder();
	const glass = new ShapeBuilder();
	const field = new ShapeBuilder();
	const stained = new ShapeBuilder();
	const sides = new Map<string, ShapeBuilder>();
	const openwork = new Map<string, ShapeBuilder>();
	const getBuilder = (builders: Map<string, ShapeBuilder>, key: string) => {
		let builder = builders.get(key);
		if (!builder) {
			builder = new ShapeBuilder();
			builders.set(key, builder);
		}
		return builder;
	};

	// The four sides of a box, pictured (the picture runs along the wall, and is a square tall) or in a plain colour
	const addSides = (stretch: Stretch, box: Box, into: ShapeBuilder, color: number = 0xffffff) => {
		const corners = [ [ box.from, -box.half ], [ box.to, -box.half ], [ box.to, box.half ], [ box.from, box.half ] ];
		corners.forEach(([ along, across ], n) => {
			const [ nextAlong, nextAcross ] = corners[(n + 1) % 4];
			// Along the wall the picture carries on; across its ends it starts again
			const lengthwise = (n % 2) === 0;
			const u1 = lengthwise ? (stretch.start + along) / 2 : across / 2;
			const u2 = lengthwise ? (stretch.start + nextAlong) / 2 : nextAcross / 2;
			into.quad(
				at(stretch, along, across, box.bottom), at(stretch, nextAlong, nextAcross, box.bottom), at(stretch, nextAlong, nextAcross, box.top), at(stretch, along, across, box.top),
				color,
				[ [ u1, box.bottom ], [ u2, box.bottom ], [ u2, box.top ], [ u1, box.top ] ]
			);
		});
	};

	// The top of a box: painted as the flat map is there, or a plain colour
	const addTop = (stretch: Stretch, box: Box, color?: number) => {
		const corners = [ at(stretch, box.from, -box.half, box.top), at(stretch, box.to, -box.half, box.top), at(stretch, box.to, box.half, box.top), at(stretch, box.from, box.half, box.top) ];
		if (color === undefined) {
			tops.quad(corners[0], corners[1], corners[2], corners[3], 0xffffff, corners.map(p => [ p.x / width, 1 - (p.z / depth) ] as [ number, number ]));
		} else {
			plain.quad(corners[0], corners[1], corners[2], corners[3], color);
		}
	};

	// A box with pictured sides, and its top painted as on the flat map
	const addWall = (stretch: Stretch, box: Box, picture: MapWallTexture) => {
		addSides(stretch, box, getBuilder(sides, picture));
		addTop(stretch, box);
	};

	const addPlain = (stretch: Stretch, box: Box, color: number) => {
		addSides(stretch, box, plain, color);
		addTop(stretch, box, shade(color, 1.15));
	};

	// The posts at each end of an opening (only at the ends of the whole wall), and where the opening is between them
	const addPosts = (stretch: Stretch, picture: MapWallTexture, height = WALL_HEIGHT) => {
		const half = WALL_THICKNESS / 2;
		if (stretch.isFirst) {
			addWall(stretch, { from: -half, to: POST, half: half, bottom: 0, top: height }, picture);
		}
		if (stretch.isLast) {
			addWall(stretch, { from: stretch.length - POST, to: stretch.length + half, half: half, bottom: 0, top: height }, picture);
		}
		return { from: stretch.isFirst ? POST : 0, to: stretch.isLast ? stretch.length - POST : stretch.length };
	};

	// Two sheets close together, pictured with something that can be seen between
	const addOpenwork = (stretch: Stretch, look: MapWallTexture, from: number, to: number, bottom: number, top: number) => {
		const into = getBuilder(openwork, look);
		[ -0.03, 0.03 ].forEach(across => {
			const u1 = (stretch.start + from) / 2;
			const u2 = (stretch.start + to) / 2;
			into.quad(
				at(stretch, from, across, bottom), at(stretch, to, across, bottom), at(stretch, to, across, top), at(stretch, from, across, top),
				0xffffff,
				[ [ u1, 0 ], [ u2, 0 ], [ u2, 1 ], [ u1, 1 ] ]
			);
		});
	};

	// A door leaf: a thin slab with the whole of its picture on each face
	// (the picture has the door's handle at its far end; the second of a pair of doors has it the other way round, so the two meet in the middle)
	const addLeaf = (stretch: Stretch, from: number, to: number, look: MapWallTexture, mirrored = false) => {
		const height = WALL_HEIGHT - 0.08;
		const box = { from: from, to: to, half: 0.05, bottom: 0, top: height };
		const into = getBuilder(sides, `${look} leaf`);
		[ -box.half, box.half ].forEach(across => {
			into.quad(
				at(stretch, from, across, 0), at(stretch, to, across, 0), at(stretch, to, across, height), at(stretch, from, across, height),
				0xffffff,
				mirrored ? [ [ 1, 0 ], [ 0, 0 ], [ 0, 1 ], [ 1, 1 ] ] : [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 1 ] ]
			);
		});
		const edge = look === 'metal-door' ? 0x5a626c : 0x4a3220;
		[ from, to ].forEach(along => {
			plain.quad(at(stretch, along, -box.half, 0), at(stretch, along, box.half, 0), at(stretch, along, box.half, height), at(stretch, along, -box.half, height), edge);
		});
		addTop(stretch, box, edge);
	};

	// A stretch that starts somewhere along another, and heads off at an angle to it (in degrees)
	const swing = (stretch: Stretch, along: number, angle: number, length: number): Stretch => {
		const cos = Math.cos((angle * Math.PI) / 180);
		const sin = Math.sin((angle * Math.PI) / 180);
		const origin = at(stretch, along, 0, 0);
		const ax = (stretch.ax * cos) + (stretch.cx * sin);
		const az = (stretch.az * cos) + (stretch.cz * sin);
		return { x: origin.x, z: origin.z, ax: ax, az: az, cx: -az, cz: ax, length: length, start: 0, isFirst: true, isLast: true };
	};

	const addStretch = (stretch: Stretch, wall: MapWall, look: MapWallTexture) => {
		const half = WALL_THICKNESS / 2;
		const length = stretch.length;
		// Solid walls reach half their thickness past each end, so that they meet at corners
		const whole = (top: number, halfThickness = half): Box => ({ from: -half, to: length + half, half: halfThickness, bottom: 0, top: top });

		switch (look) {
			case 'door':
			case 'metal-door': {
				const gap = addPosts(stretch, look === 'door' ? 'masonry' : 'metal');
				const span = gap.to - gap.from;
				// A wide doorway has a pair of doors
				const pair = stretch.length > 1.5;
				if (!wall.drawOpen) {
					if (pair && stretch.isFirst && stretch.isLast) {
						addLeaf(stretch, gap.from, gap.from + (span / 2) - 0.01, look);
						addLeaf(stretch, gap.from + (span / 2) + 0.01, gap.to, look, true);
					} else {
						addLeaf(stretch, gap.from, gap.to, look);
					}
				} else if ((look === 'door') && stretch.isFirst && stretch.isLast) {
					// A wooden door stands open on its hinges (a metal one has slid away into the wall)
					if (pair) {
						addLeaf(swing(stretch, gap.from, 80, span / 2), 0, span / 2, look);
						addLeaf(swing(stretch, gap.to, 100, span / 2), 0, span / 2, look);
					} else {
						addLeaf(swing(stretch, gap.from, 80, span), 0, span, look);
					}
				}
				break;
			}
			case 'portcullis': {
				const gap = addPosts(stretch, 'masonry');
				// Raised, only its spikes show at the top of the gateway
				addOpenwork(stretch, look, gap.from, gap.to, wall.drawOpen ? WALL_HEIGHT - 0.12 : 0, wall.drawOpen ? WALL_HEIGHT + 0.5 : WALL_HEIGHT);
				break;
			}
			case 'bars': {
				const gap = addPosts(stretch, 'masonry');
				addOpenwork(stretch, look, gap.from, gap.to, 0, WALL_HEIGHT - 0.05);
				addPlain(stretch, { from: gap.from, to: gap.to, half: 0.05, bottom: WALL_HEIGHT - 0.06, top: WALL_HEIGHT }, 0x4a4d52);
				break;
			}
			case 'window':
			case 'stained-glass': {
				const gap = addPosts(stretch, 'masonry');
				addWall(stretch, { from: gap.from, to: gap.to, half: half, bottom: 0, top: SILL }, 'masonry');
				addPlain(stretch, { from: gap.from, to: gap.to, half: 0.06, bottom: WALL_HEIGHT - 0.06, top: WALL_HEIGHT }, look === 'window' ? 0x5a4630 : 0x2a2a2e);
				if (!wall.drawBroken) {
					const pane = { from: gap.from, to: gap.to, half: 0.02, bottom: SILL, top: WALL_HEIGHT - 0.06 };
					if (look === 'window') {
						addSides(stretch, pane, glass, 0x9cc7dd);
					} else {
						// (The whole picture is the height of the pane)
						[ -pane.half, pane.half ].forEach(across => {
							const u1 = (stretch.start + pane.from) / 2;
							const u2 = (stretch.start + pane.to) / 2;
							stained.quad(
								at(stretch, pane.from, across, pane.bottom), at(stretch, pane.to, across, pane.bottom), at(stretch, pane.to, across, pane.top), at(stretch, pane.from, across, pane.top),
								0xffffff,
								[ [ u1, 0 ], [ u2, 0 ], [ u2, 1 ], [ u1, 1 ] ]
							);
						});
					}
				}
				break;
			}
			case 'force-field': {
				// An emitter at each end, and the field between them
				const post = { half: 0.08, bottom: 0, top: WALL_HEIGHT };
				if (stretch.isFirst) {
					addPlain(stretch, { ...post, from: -0.08, to: 0.08 }, 0x4a525c);
				}
				if (stretch.isLast) {
					addPlain(stretch, { ...post, from: length - 0.08, to: length + 0.08 }, 0x4a525c);
				}
				addSides(stretch, { from: 0, to: length, half: 0.03, bottom: 0.02, top: WALL_HEIGHT - 0.04 }, field, 0x5fd0ff);
				break;
			}
			case 'iron-fence': {
				const height = 0.55;
				[ stretch.isFirst ? 0 : null, length ].filter(along => along !== null).forEach(along => {
					addPlain(stretch, { from: along - 0.04, to: along + 0.04, half: 0.04, bottom: 0, top: height + 0.04 }, IRON);
				});
				addOpenwork(stretch, look, 0, length, 0, height);
				break;
			}
			case 'railing': {
				const height = 0.42;
				[ stretch.isFirst ? 0 : null, length ].filter(along => along !== null).forEach(along => {
					addPlain(stretch, { from: along - 0.06, to: along + 0.06, half: 0.06, bottom: 0, top: height + 0.04 }, shade(WOOD, 0.85));
				});
				addOpenwork(stretch, look, 0, length, 0, height - 0.06);
				addPlain(stretch, { from: 0, to: length, half: 0.05, bottom: height - 0.07, top: height }, WOOD);
				break;
			}
			case 'fence': {
				const height = 0.45;
				// A post at each end, and one about every square between
				const posts = Math.max(1, Math.round(length));
				for (let n = stretch.isFirst ? 0 : 1; n <= posts; ++n) {
					const along = (length * n) / posts;
					addPlain(stretch, { from: along - 0.05, to: along + 0.05, half: 0.05, bottom: 0, top: height + 0.05 }, 0x6a4c2e);
				}
				addOpenwork(stretch, look, 0, length, 0, height);
				break;
			}
			case 'battlement': {
				const low = 0.55;
				addWall(stretch, whole(low), 'masonry');
				// Merlons, about two to a square
				const count = Math.max(1, Math.round(length * 2));
				const slot = length / count;
				for (let n = 0; n < count; ++n) {
					addWall(stretch, { from: (n * slot) + (slot * 0.2), to: (n * slot) + (slot * 0.8), half: half, bottom: low, top: low + 0.3 }, 'masonry');
				}
				break;
			}
			case 'palisade': {
				// Stakes side by side, each sharpened to a point
				const count = Math.max(1, Math.round(length / 0.26));
				const radius = (length / count) / 2;
				const rnd = seededRandom(Math.round((stretch.x * 131) + (stretch.z * 977) + 7));
				for (let n = 0; n < count; ++n) {
					const centre = at(stretch, (n + 0.5) * (length / count), 0, 0);
					const top = 0.95 + (rnd() * 0.15);
					const color = shade(WOOD, 0.8 + (rnd() * 0.4));
					const segments = 8;
					for (let s = 0; s < segments; ++s) {
						const a1 = (s / segments) * Math.PI * 2;
						const a2 = ((s + 1) / segments) * Math.PI * 2;
						const p1 = { x: centre.x + (Math.cos(a1) * radius), z: centre.z + (Math.sin(a1) * radius) };
						const p2 = { x: centre.x + (Math.cos(a2) * radius), z: centre.z + (Math.sin(a2) * radius) };
						const side = shade(color, 0.8 + (0.4 * Math.abs(Math.cos(a1))));
						plain.quad({ ...p1, y: 0 }, { ...p2, y: 0 }, { ...p2, y: top - 0.2 }, { ...p1, y: top - 0.2 }, side);
						plain.triangle({ ...p1, y: top - 0.2 }, { ...p2, y: top - 0.2 }, { x: centre.x, y: top, z: centre.z }, shade(color, 1.5));
					}
				}
				break;
			}
			case 'curtain':
				addSides(stretch, { from: 0, to: length, half: 0.05, bottom: 0, top: WALL_HEIGHT }, getBuilder(sides, look));
				addTop(stretch, { from: 0, to: length, half: 0.05, bottom: 0, top: WALL_HEIGHT }, 0x5a1f28);
				plain.quad(at(stretch, 0, -0.03, WALL_HEIGHT), at(stretch, length, -0.03, WALL_HEIGHT), at(stretch, length, 0.03, WALL_HEIGHT + 0.03), at(stretch, 0, 0.03, WALL_HEIGHT + 0.03), 0x3a2a1a);
				break;
			case 'hedge':
				addWall(stretch, whole(0.7), look);
				break;
			default:
				addWall(stretch, whole(WALL_HEIGHT), look);
				break;
		}
	};

	walls.forEach(({ wall, look }) => {
		let path = TacticalMapLogic.getWallPath(wall);
		const straight = !TacticalMapLogic.isSteppedWall(wall);
		if (isHidden && straight) {
			// A wall along a grid line is looked at a square's length at a time
			const count = Math.max(1, Math.round(Math.hypot(wall.pointB.x - wall.pointA.x, wall.pointB.y - wall.pointA.y)));
			path = Array.from({ length: count + 1 }, (_, n) => ({ x: wall.pointA.x + (((wall.pointB.x - wall.pointA.x) * n) / count), y: wall.pointA.y + (((wall.pointB.y - wall.pointA.y) * n) / count) }));
		}
		const pieces = path.slice(1)
			.map((to, n) => ({ from: path[n], to: to, length: Math.hypot(to.x - path[n].x, to.y - path[n].y) }))
			.filter(piece => piece.length > 0)
			.map(piece => {
				let hidden = false;
				if (isHidden) {
					// The squares to either side of its middle (for a wall that isn't along a grid line, they may be the same square)
					const middle = { x: (piece.from.x + piece.to.x) / 2, y: (piece.from.y + piece.to.y) / 2 };
					const across = { x: -((piece.to.y - piece.from.y) / piece.length) * 0.5, y: ((piece.to.x - piece.from.x) / piece.length) * 0.5 };
					const reach = straight ? 1 : 0.2;
					hidden = [ -reach, reach ].every(side => isHidden(Math.floor(middle.x + (across.x * side)), Math.floor(middle.y + (across.y * side))));
				}
				return { ...piece, hidden: hidden };
			});

		// Each run of pieces that can be seen is a wall of its own, with its own ends
		let run: typeof pieces = [];
		const addRun = () => {
			if (run.length === 0) {
				return;
			}
			// (A straight run is one stretch, however many squares long)
			const stretches = straight ? [ { from: run[0].from, to: run[run.length - 1].to, length: run.reduce((sum, piece) => sum + piece.length, 0) } ] : run;
			let start = 0;
			stretches.forEach((piece, n) => {
				const ax = (piece.to.x - piece.from.x) / piece.length;
				const az = (piece.to.y - piece.from.y) / piece.length;
				addStretch({ x: piece.from.x - bounds.minX, z: piece.from.y - bounds.minY, ax: ax, az: az, cx: -az, cz: ax, length: piece.length, start: start, isFirst: n === 0, isLast: n === stretches.length - 1 }, wall, look);
				start += piece.length;
			});
			run = [];
		};
		pieces.forEach(piece => {
			if (piece.hidden) {
				addRun();
			} else {
				run.push(piece);
			}
		});
		addRun();
	});

	const objects: Object3D[] = [];
	if (!tops.isEmpty) {
		objects.push(new Mesh(tops.toGeometry(), new MeshBasicMaterial({ map: painting, side: DoubleSide })));
	}
	sides.forEach((builder, key) => {
		const picture = createPicture(anisotropy, ctx => {
			if (key.endsWith(' leaf')) {
				paintLeaf(ctx, key.startsWith('metal'));
			} else {
				paintSide(ctx, key as MapWallTexture);
			}
		});
		objects.push(new Mesh(builder.toGeometry(), new MeshLambertMaterial({ map: picture, side: DoubleSide })));
	});
	openwork.forEach((builder, key) => {
		const picture = createPicture(anisotropy, ctx => paintOpenwork(ctx, key as MapWallTexture));
		objects.push(new Mesh(builder.toGeometry(), new MeshLambertMaterial({ map: picture, side: DoubleSide, alphaTest: 0.4 })));
	});
	if (!plain.isEmpty) {
		objects.push(new Mesh(plain.toGeometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })));
	}
	// What's seen through is drawn after everything else
	if (!stained.isEmpty) {
		const mesh = new Mesh(stained.toGeometry(), new MeshBasicMaterial({ map: createPicture(anisotropy, paintStainedGlass), side: DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }));
		mesh.renderOrder = 2;
		objects.push(mesh);
	}
	if (!glass.isEmpty) {
		const mesh = new Mesh(glass.toGeometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, transparent: true, opacity: 0.35, depthWrite: false }));
		mesh.renderOrder = 2;
		objects.push(mesh);
	}
	if (!field.isEmpty) {
		const mesh = new Mesh(field.toGeometry(), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, transparent: true, opacity: 0.4, depthWrite: false }));
		mesh.renderOrder = 2;
		objects.push(mesh);
	}
	return objects;
};

// #endregion
