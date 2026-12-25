import { BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Material, Matrix3, Mesh, MeshPhysicalMaterial, Object3D, PlaneGeometry, ShaderMaterial, Vector2, Vector3, WebGLProgramParametersWithUniforms } from 'three';
import { DiceLogic, DieDefinition, DieFace } from '@/logic/dice-logic';

// Dice that are cut gemstones: the shape they're cut to, the material that looks into them, and the light they let through onto the table.

// A kind of stone
export interface GemStone {
	// How much of each colour of light (red, green, blue) is left after it has gone one unit through the stone: across the stone's grain, and along it.
	// A ruby is an orange red one way and a purple red the other, which is why its facets aren't all one red
	across: [ number, number, number ];
	along: [ number, number, number ];
}

// How much a unit of the stone dims each colour of light: across its grain, how much more (or less) than that along it, and on the whole
const getDensity = (stone: GemStone) => {
	const across = new Vector3(...stone.across.map(part => -Math.log(part)));
	const grain = new Vector3(...stone.along.map(part => -Math.log(part))).sub(across);
	return { across: across, grain: grain, mean: across.clone().addScaledVector(grain, 0.5) };
};

// How much slower light is in the stone than in the air
const IOR = 1.77;

// One of a cut stone's facets, as a flat shape
export interface GemSide {
	normal: Vector3;
	distance: number;
	centre: Vector3;
	corners: Vector3[];
	// Two ways across it, square to each other, and its corners measured along them from its centre, in order
	across: Vector3;
	along: Vector3;
	outline: number[];
	// Whether it's the facet cut across one of the stone's corners
	corner: boolean;
	// Whether it's broad enough to let a patch of light into the stone
	lets: boolean;
}

// A die cut as a gemstone
export interface GemCut {
	geometry: BufferGeometry;
	sides: GemSide[];
	// Each facet's plane in the die's own space: the way it faces, then how far it is from the middle. The numbered faces come first
	planes: Float32Array;
	faces: number;
	// The facets of the point the stone comes to on its far side when it's looked into through its first numbered face, and which face that point is under
	keel: Float32Array;
	under: number;
	// Whether a facet of that point turns the light on to the facet opposite, as a stone cut in steps does; and if so, how strongly the stone colours it on the way there and back
	paired: number;
	// The stone fits onto itself with any of its numbered faces where the first one is: for each face, the turn that puts it there
	turns: Float32Array;
	// How many faces across and down the picture of the die's faces is
	cells: Vector2;
	// How far from its middle the stone reaches, and how far from there it's stone whichever way is taken
	reach: number;
	within: number;
}

interface CutShape {
	// How far in from each edge, and from each corner, the stone is cut away
	edge: number;
	corner: number;
	// Whether its cut edges and corners are broad enough to let patches of light through onto the table
	broadEdges: boolean;
	// How far the cut edges and corners are rounded over by the polishing, as a slope at their rims
	round: number;
	// The point underneath: steps of facets, one inside another, the outermost first. Each step's facets lean this many degrees from flat (less, the further in it is),
	// and seen from straight above, the step comes this far out from the middle
	keel: { lean: number, out: number }[];
	// Every step has facets across its corners too: this many times further out than the ones along its sides
	keelCorners: number;
	// Whether its facets work in pairs, each turning the light on to the one opposite; and if so, how strongly the stone colours it on the way
	paired: number;
}

const SQUARE_CUT: CutShape = {
	edge: 0.065,
	corner: 0.125,
	broadEdges: true,
	round: 0.55,
	keel: [ { lean: 53, out: 0.47 }, { lean: 50, out: 0.39 }, { lean: 47.5, out: 0.31 }, { lean: 45.6, out: 0.23 }, { lean: 12, out: 0.14 } ],
	keelCorners: 1.27,
	paired: 0.8
};

const TRIANGLE_CUT: CutShape = {
	edge: 0.016,
	corner: 0.035,
	broadEdges: false,
	round: 0.25,
	keel: [ { lean: 29, out: 0.251 }, { lean: 15, out: 0.16 } ],
	keelCorners: 1.25,
	paired: 0
};

// How far each kind of facet swells towards its middle, as a slope at its rim: no facet is cut dead flat, and a flat one would show one flat colour
const SWELL = { face: 0.07, edge: 0.1 };

const UP = new Vector3(0, 1, 0);
const RIGHT = new Vector3(1, 0, 0);

// What's left of a flat shape (its corners in order) on the inner side of a plane
const clip = (corners: Vector3[], normal: Vector3, distance: number) => {
	const kept: Vector3[] = [];
	corners.forEach((a, n) => {
		const b = corners[(n + 1) % corners.length];
		const outA = a.dot(normal) - distance;
		const outB = b.dot(normal) - distance;
		if (outA <= 0) {
			kept.push(a);
		}
		if (((outA < 0) && (outB > 0)) || ((outA > 0) && (outB < 0))) {
			kept.push(a.clone().lerp(b, outA / (outA - outB)));
		}
	});
	return kept;
};

interface Facet {
	normal: Vector3;
	distance: number;
	// How much it swells along its length, and across its width if that's different
	swell: number;
	round?: { across: Vector3, swell: number };
	// Whether it's one of the narrow facets cut along the edges and across the corners
	narrow: boolean;
	corner?: boolean;
	// The numbered face it goes with when the die is broken into pieces
	piece: number;
	// Where a point on the facet is in the picture of the die's faces
	place: (point: Vector3) => [ number, number ];
}

const getOutline = (face: DieFace) => (face.shape === 'triangle') ? DiceLogic.triangleOutline : DiceLogic.squareOutline;

// Cuts a die as a gemstone: every edge is cut away to a narrow facet, and every corner to a small one.
// Each numbered face stays in its own plane, and every edge and corner is cut alike, so the stone still lies flat and still fits onto itself whichever way it's turned
export const cutGem = (definition: DieDefinition): GemCut => {
	const shape = (definition.faces[0].shape === 'square') ? SQUARE_CUT : TRIANGLE_CUT;
	const { cols, rows } = definition.atlas;
	const inAtlas = (face: DieFace, [ x, y ]: [ number, number ]): [ number, number ] => [ (face.cell.col + x) / cols, 1 - ((face.cell.row + 1 - y) / rows) ];

	const facets: Facet[] = [];

	// The numbered faces, which keep their place in the picture
	definition.faces.forEach((face, f) => {
		const outline = getOutline(face);
		const last = face.polygon.length - 1;
		const origin = face.polygon[0];
		const e1 = face.polygon[1].clone().sub(origin);
		const e2 = face.polygon[last].clone().sub(origin);
		const g11 = e1.dot(e1);
		const g12 = e1.dot(e2);
		const g22 = e2.dot(e2);
		const det = (g11 * g22) - (g12 * g12);
		facets.push({
			normal: face.normal,
			distance: face.normal.dot(face.centroid),
			swell: SWELL.face,
			narrow: false,
			piece: f,
			place: point => {
				const offset = point.clone().sub(origin);
				const d1 = offset.dot(e1);
				const d2 = offset.dot(e2);
				const a = ((d1 * g22) - (d2 * g12)) / det;
				const b = ((d2 * g11) - (d1 * g12)) / det;
				return inAtlas(face, [
					outline[0][0] + (a * (outline[1][0] - outline[0][0])) + (b * (outline[last][0] - outline[0][0])),
					outline[0][1] + (a * (outline[1][1] - outline[0][1])) + (b * (outline[last][1] - outline[0][1]))
				]);
			}
		});
	});

	// The edges. In the picture, each lies along the line drawn round one of the faces it's between: whatever that line is painted with, the edge is too
	const edges = new Set<string>();
	definition.faceIndices.forEach((indices, f) => indices.forEach((a, corner) => {
		const b = indices[(corner + 1) % indices.length];
		const key = `${Math.min(a, b)} ${Math.max(a, b)}`;
		if (edges.has(key)) {
			return;
		}
		edges.add(key);

		const face = definition.faces[f];
		const outline = getOutline(face);
		const from = definition.vertices[a];
		const along = definition.vertices[b].clone().sub(from);
		const middle = from.clone().addScaledVector(along, 0.5);
		const normal = middle.clone().normalize();
		const start = outline[corner];
		const end = outline[(corner + 1) % outline.length];
		facets.push({
			normal: normal,
			distance: middle.length() - shape.edge,
			swell: SWELL.edge,
			round: { across: new Vector3().crossVectors(normal, along).normalize(), swell: shape.round },
			narrow: true,
			piece: f,
			place: point => {
				const t = Math.min(Math.max(point.clone().sub(from).dot(along) / along.lengthSq(), 0.1), 0.9);
				return inAtlas(face, [ start[0] + (t * (end[0] - start[0])), start[1] + (t * (end[1] - start[1])) ]);
			}
		});
	}));

	// The corners, each at a corner of that line
	definition.vertices.forEach((vertex, v) => {
		const f = definition.faceIndices.findIndex(indices => indices.includes(v));
		const face = definition.faces[f];
		const at = inAtlas(face, getOutline(face)[definition.faceIndices[f].indexOf(v)]);
		facets.push({
			normal: vertex.clone().normalize(),
			distance: vertex.length() - shape.corner,
			swell: shape.round,
			narrow: true,
			corner: true,
			piece: f,
			place: () => at
		});
	});

	const positions: number[] = [];
	const normals: number[] = [];
	const uvs: number[] = [];
	const swells: number[] = [];
	const pieces: number[] = [];
	const sides: GemSide[] = [];
	facets.forEach((facet, n) => {
		// A square far bigger than the die, in the facet's plane, cut back by every other facet
		const across = new Vector3().crossVectors(facet.normal, (Math.abs(facet.normal.y) < 0.9) ? UP : RIGHT).normalize();
		const along = new Vector3().crossVectors(facet.normal, across);
		const middle = facet.normal.clone().multiplyScalar(facet.distance);
		let corners = [ [ -1, -1 ], [ 1, -1 ], [ 1, 1 ], [ -1, 1 ] ].map(([ x, y ]) => middle.clone().addScaledVector(across, x * 10).addScaledVector(along, y * 10));
		facets.forEach((other, m) => {
			if (m !== n) {
				corners = clip(corners, other.normal, other.distance);
			}
		});
		corners = corners.filter((corner, c) => corner.distanceTo(corners[(c + 1) % corners.length]) > 0.0001);
		if (corners.length < 3) {
			return;
		}

		const centre = corners.reduce((sum, corner) => sum.add(corner), new Vector3()).divideScalar(corners.length);
		const size = Math.max(...corners.map(corner => corner.distanceTo(centre)));
		// Seen from outside the stone, its corners go round anticlockwise
		const offsets = corners.map(corner => corner.clone().sub(centre));
		if (new Vector3().crossVectors(offsets[0], offsets[1]).dot(facet.normal) < 0) {
			corners.reverse();
			offsets.reverse();
		}
		sides.push({
			normal: facet.normal,
			distance: facet.distance,
			centre: centre,
			corners: corners,
			across: across,
			along: along,
			outline: offsets.flatMap(offset => [ offset.dot(across), offset.dot(along) ]),
			corner: !!facet.corner,
			lets: !facet.narrow || shape.broadEdges
		});
		const round = facet.round;
		const width = round ? Math.max(...corners.map(corner => Math.abs(corner.clone().sub(centre).dot(round.across)))) : 1;
		for (let c = 1; c < corners.length - 1; ++c) {
			[ corners[0], corners[c], corners[c + 1] ].forEach(corner => {
				positions.push(corner.x, corner.y, corner.z);
				normals.push(facet.normal.x, facet.normal.y, facet.normal.z);
				uvs.push(...facet.place(corner));
				const swell = corner.clone().sub(centre);
				if (round) {
					const over = swell.dot(round.across);
					swell.addScaledVector(round.across, -over).multiplyScalar(facet.swell / size).addScaledVector(round.across, over * round.swell / width);
				} else {
					swell.multiplyScalar(facet.swell / size);
				}
				swells.push(swell.x, swell.y, swell.z, facet.narrow ? 1 : 0);
				pieces.push(facet.piece);
			});
		}
	});

	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
	// The facets are flat: every corner of one has its normal, which is how a die is split into its faces when it's broken up
	geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
	geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
	// Where each point is in the whole stone, which a piece broken off it still needs to know
	geometry.setAttribute('gemPosition', new Float32BufferAttribute(positions, 3));
	// How each facet swells, and whether it's a narrow one
	geometry.setAttribute('gemSwell', new Float32BufferAttribute(swells, 4));
	// Which piece of the die each facet is part of, when it's broken up: its narrow facets go with the numbered faces
	geometry.setAttribute('piece', new Float32BufferAttribute(pieces, 1));

	// The ways out from the middle of a numbered face to the middle of each of its edges
	const keys = definition.faceIndices;
	const getWaysOut = (f: number) => {
		const face = definition.faces[f];
		return definition.faces
			.filter((_, n) => (n !== f) && (keys[n].filter(v => keys[f].includes(v)).length === 2))
			.map(other => other.normal.clone().addScaledVector(face.normal, -other.normal.dot(face.normal)).normalize());
	};

	// The point the stone comes to, as it is when the stone is looked into through its first face: it's under the face on the far side from that one
	const under = definition.faces.findIndex(other => other.normal.dot(definition.faces[0].normal) < -0.99);
	const far = definition.faces[under];
	const toEdges = getWaysOut(under);
	const keel: number[] = [];
	const halfway = Math.PI / toEdges.length;
	// How far below the far face's plane the step before comes down to, where this one starts
	let depth = 0;
	shape.keel.forEach((step, n) => {
		const lean = step.lean * Math.PI / 180;
		if (n > 0) {
			const before = shape.keel[n - 1];
			depth += (before.out - step.out) * Math.tan(before.lean * Math.PI / 180);
		}
		const reach = step.out + (depth / Math.tan(lean));
		[ { angle: 0, reach: reach }, { angle: halfway, reach: reach * shape.keelCorners } ].forEach(side => toEdges.forEach(toEdge => {
			const way = toEdge.clone().applyAxisAngle(far.normal, side.angle);
			const normal = far.normal.clone().multiplyScalar(Math.cos(lean)).addScaledVector(way, Math.sin(lean));
			keel.push(normal.x, normal.y, normal.z, normal.dot(far.centroid.clone().addScaledVector(way, side.reach)));
		}));
	});

	// Every numbered face is like every other, and so is what's round it. A face and the way out to one of its edges say how the stone lies about that face,
	// and the turn from how it lies about one face to how it lies about the first puts the whole stone onto itself
	const getLie = (f: number) => {
		const normal = definition.faces[f].normal;
		const way = getWaysOut(f)[0];
		const third = new Vector3().crossVectors(normal, way);
		return new Matrix3().set(normal.x, way.x, third.x, normal.y, way.y, third.y, normal.z, way.z, third.z);
	};
	const first = getLie(0);
	const turns = definition.faces.flatMap((_, f) => first.clone().multiply(getLie(f).transpose()).elements);

	return {
		geometry: geometry,
		sides: sides,
		planes: new Float32Array(facets.flatMap(facet => [ facet.normal.x, facet.normal.y, facet.normal.z, facet.distance ])),
		faces: definition.faces.length,
		keel: new Float32Array(keel),
		under: under,
		paired: shape.paired,
		turns: new Float32Array(turns),
		cells: new Vector2(cols, rows),
		reach: definition.radius,
		within: definition.inradius
	};
};

// The studio the stones are lit in: lamps with straight edges and small bright ones, on a dark ground.
// Each is placed by its bearing (degrees round from the right of the screen, towards the top) and its height (degrees up from the table)
interface StudioLight {
	bearing: number;
	height: number;
	// Half its width and height, as slopes
	size: [ number, number ];
	color: [ number, number, number ];
}

// The big ones, which show in the stone's polish as a pale shape with straight edges
const SOFTBOXES: StudioLight[] = [
	// Over the table, towards the sun: its near edge comes almost to straight overhead, where it cuts a corner off whatever faces straight up
	{ bearing: 225, height: 66.5, size: [ 0.34, 0.33 ], color: [ 3, 2.9, 2.7 ] },
	// Windows low down
	{ bearing: 20, height: 12, size: [ 0.3, 0.12 ], color: [ 0.55, 0.6, 0.65 ] },
	{ bearing: 150, height: 10, size: [ 0.2, 0.14 ], color: [ 0.65, 0.65, 0.65 ] },
	{ bearing: 280, height: 11, size: [ 0.25, 0.1 ], color: [ 0.65, 0.62, 0.55 ] }
];

// The small bright ones, which glint in its cut edges and corners (and a corner that catches one has a star of light drawn on it)
const LAMPS: StudioLight[] = [
	// Low down, all the way round
	{ bearing: 100, height: 7, size: [ 0.022, 0.03 ], color: [ 70, 70, 70 ] },
	{ bearing: 196, height: 5, size: [ 0.02, 0.03 ], color: [ 70, 68, 64 ] },
	{ bearing: 300, height: 8, size: [ 0.028, 0.022 ], color: [ 64, 68, 70 ] },
	{ bearing: 28, height: 6, size: [ 0.022, 0.026 ], color: [ 70, 70, 70 ] },
	{ bearing: 150, height: 9, size: [ 0.018, 0.03 ], color: [ 70, 70, 70 ] },
	{ bearing: 248, height: 4, size: [ 0.026, 0.022 ], color: [ 70, 70, 70 ] },
	{ bearing: 345, height: 10, size: [ 0.018, 0.028 ], color: [ 70, 70, 70 ] },
	{ bearing: 65, height: 5, size: [ 0.02, 0.026 ], color: [ 70, 70, 70 ] },
	{ bearing: 272, height: 9, size: [ 0.018, 0.026 ], color: [ 70, 70, 70 ] },
	// And higher up
	{ bearing: 70, height: 58, size: [ 0.03, 0.03 ], color: [ 80, 80, 80 ] },
	{ bearing: 160, height: 42, size: [ 0.026, 0.032 ], color: [ 80, 77, 72 ] },
	{ bearing: 300, height: 50, size: [ 0.032, 0.026 ], color: [ 72, 77, 80 ] },
	{ bearing: 200, height: 30, size: [ 0.026, 0.03 ], color: [ 80, 80, 80 ] },
	{ bearing: 350, height: 32, size: [ 0.026, 0.03 ], color: [ 80, 80, 80 ] },
	{ bearing: 120, height: 66, size: [ 0.03, 0.026 ], color: [ 80, 80, 80 ] },
	{ bearing: 260, height: 38, size: [ 0.026, 0.03 ], color: [ 80, 80, 80 ] },
	{ bearing: 20, height: 47, size: [ 0.026, 0.03 ], color: [ 80, 80, 80 ] },
	{ bearing: 225, height: 50, size: [ 0.03, 0.026 ], color: [ 80, 80, 80 ] }
];

// What only the inside of a stone sees: screens of light at different heights, so that its facets come out some lighter and some darker,
// and the steps of a stone that's cut in steps come out in bands. The small one straight overhead lights the innermost step
const SCREENS: StudioLight[] = [
	{ bearing: 230, height: 55, size: [ 0.55, 0.3 ], color: [ 2.2, 2.1, 1.9 ] },
	{ bearing: 50, height: 25, size: [ 0.8, 0.14 ], color: [ 1, 1.1, 1.3 ] },
	{ bearing: 140, height: 68, size: [ 0.22, 0.16 ], color: [ 1.8, 1.8, 1.8 ] },
	{ bearing: 320, height: 40, size: [ 0.3, 0.12 ], color: [ 1.1, 1.1, 1.1 ] },
	{ bearing: 230, height: 87, size: [ 0.1, 0.1 ], color: [ 3, 3, 3 ] }
];

const toGLSL = (values: number[]) => `vec${values.length}( ${values.map(value => value.toFixed(4)).join(', ')} )`;

// The way to a light from the table
const getBearing = (light: StudioLight) => {
	const bearing = light.bearing * Math.PI / 180;
	const height = light.height * Math.PI / 180;
	return new Vector3(Math.cos(height) * Math.cos(bearing), Math.sin(height), -Math.cos(height) * Math.sin(bearing));
};

const getStudioGLSL = (lights: StudioLight[]) => lights.map(light => {
	const at = getBearing(light);
	const across = new Vector3().crossVectors(UP, at).normalize();
	const along = new Vector3().crossVectors(at, across);
	return `light += ${toGLSL(light.color)} * gemBox( dir, ${toGLSL(at.toArray())}, ${toGLSL(across.toArray())}, ${toGLSL(along.toArray())}, ${toGLSL(light.size)}, edge );`;
}).join('\n\t');

const VERTEX_PARS = /* glsl */`
attribute vec3 gemPosition;
attribute vec4 gemSwell;
uniform vec4 gemPlanes[ GEM_PLANES ];
uniform mat3 gemTurns[ GEM_FACES ];
varying vec3 vGemPosition;
varying vec3 vGemNormal;
varying vec3 vGemSoft;
varying vec3 vGemRay;
varying float vGemNarrow;
flat varying mat3 vGemTurn;
`;

const VERTEX_NORMAL = /* glsl */`
vGemNormal = normal;
vGemSoft = normal + gemSwell.xyz * GEM_SOFT;
vGemNarrow = gemSwell.w;
objectNormal = normalize( objectNormal + gemSwell.xyz );
`;

const VERTEX_POSITION = /* glsl */`
vGemPosition = gemPosition;
// The line of sight, in the die's own space
vec3 gemLook = isOrthographic ? - vec3( viewMatrix[ 0 ][ 2 ], viewMatrix[ 1 ][ 2 ], viewMatrix[ 2 ][ 2 ] ) : normalize( ( modelMatrix * vec4( position, 1.0 ) ).xyz - cameraPosition );
vGemRay = inverse( mat3( modelMatrix ) ) * gemLook;
// The numbered face that's most towards the eye is the one the stone is looked into through, and the stone comes to a point behind it.
// What's seen in there is worked out with the stone turned to put that face where its first face is, so that the point is always in the one place
vec3 gemEye = - normalize( vGemRay );
float gemMost = - 2.0;
int gemTable = 0;
for ( int i = 0; i < GEM_FACES; i ++ ) {
	float facing = dot( gemPlanes[ i ].xyz, gemEye );
	if ( facing > gemMost ) {
		gemMost = facing;
		gemTable = i;
	}
}
vGemTurn = gemTurns[ gemTable ];
`;

const TURNED_BACK = /* glsl */`
// How much of the light that meets the stone's surface from inside is turned back in
float gemTurnedBack( float cosIn ) {
	float sinOut = GEM_IOR * GEM_IOR * ( 1.0 - cosIn * cosIn );
	if ( sinOut >= 1.0 ) {
		return 1.0;
	}
	float cosOut = sqrt( 1.0 - sinOut );
	float s = ( GEM_IOR * cosIn - cosOut ) / ( GEM_IOR * cosIn + cosOut );
	float p = ( cosIn - GEM_IOR * cosOut ) / ( cosIn + GEM_IOR * cosOut );
	return 0.5 * ( s * s + p * p );
}
`;

const FRAGMENT_PARS = /* glsl */`
#define GEM_IOR ${IOR.toFixed(2)}
// The way the stone's grain runs, in the die's own space: it's not square to any face
#define GEM_GRAIN vec3( 0.36, 0.48, 0.8 )

uniform mat4 modelMatrix;
uniform vec4 gemPlanes[ GEM_PLANES ];
uniform vec4 gemKeel[ GEM_KEEL ];
uniform vec3 gemDensity;
uniform vec3 gemGrain;
uniform vec3 gemPage;
uniform vec3 gemSun;
uniform vec2 gemCells;
uniform float gemLooks;
uniform float gemFlash;
uniform float gemBroken;
varying vec3 vGemPosition;
varying vec3 vGemNormal;
varying vec3 vGemSoft;
varying vec3 vGemRay;
varying float vGemNarrow;
flat varying mat3 vGemTurn;

// How much of a lamp is seen in a direction, by something that takes in this much to each side of it.
// A lamp that's smaller than that isn't lost: it's as much dimmer as it is smaller
float gemBox( vec3 dir, vec3 at, vec3 across, vec3 along, vec2 size, float edge ) {
	float facing = dot( dir, at );
	vec2 place = vec2( dot( dir, across ), dot( dir, along ) ) / max( facing, 0.001 );
	vec2 inside = clamp( ( min( place + edge, size ) - max( place - edge, - size ) ) / ( 2.0 * edge ), 0.0, 1.0 );
	return inside.x * inside.y * step( 0.0, facing );
}

// The studio's lamps, as they show in a direction: the big ones, and the small bright ones
vec3 gemSoftboxes( vec3 dir, float edge ) {
	vec3 light = vec3( 0.0 );
	${getStudioGLSL(SOFTBOXES)}
	return light;
}

vec3 gemLamps( vec3 dir, float edge ) {
	vec3 light = vec3( 0.0 );
	${getStudioGLSL(LAMPS)}
	return light;
}

// Small lamps all over the room, as the inside of the stone sees them: a facet in there that looks out at one blazes
float gemSparks( vec3 dir ) {
	vec2 place = dir.xz / ( 1.0 + dir.y ) * 4.5;
	vec2 cell = floor( place );
	vec2 chance = fract( sin( vec2( dot( cell, vec2( 127.1, 311.7 ) ), dot( cell, vec2( 269.5, 183.3 ) ) ) ) * 43758.5453 );
	vec2 off = abs( fract( place ) - 0.25 - 0.5 * chance );
	return ( 1.0 - smoothstep( 0.12, 0.14, max( off.x, off.y ) ) ) * step( 0.35, fract( chance.x * 7.0 + chance.y * 3.0 ) );
}

// What the stone's polish reflects: the lamps in a dark room, and the page it lies on.
// Only the cut edges and corners, which are rounded over, show the small lamps: as a hairline or a point of light, never a patch
vec3 gemRoom( vec3 dir, float edge, float small ) {
	vec3 light = gemSoftboxes( dir, edge );
	if ( small > 0.5 ) {
		light = 0.45 * light + gemLamps( dir, edge );
	}
	return mix( gemPage * 0.1, vec3( 0.03 ) + light, smoothstep( - edge, edge, dir.y ) );
}

// What's seen from inside the stone, looking out: small lamps, in a room that's lightest towards the sun, and screens of light that only the inside of the stone sees.
// Looking down, it's the page, lit by what has come through the stone: most on the side away from the sun, where that light gathers
vec3 gemBeyond( vec3 from, vec3 dir, float sparks ) {
	if ( dir.y < 0.0 ) {
		float away = - dot( dir.xz, normalize( gemSun.xz ) );
		// That light lies on the page in bright threads, which are seen broken up by the facets they're seen through
		vec2 place = ( from.xz - dir.xz * from.y / dir.y ) * 9.0;
		float thread = sin( place.x + 1.7 * sin( place.y * 0.8 ) ) * sin( place.y * 1.1 + 1.3 * sin( place.x * 0.7 ) );
		return ( 0.55 + 0.45 * gemPage ) * max( - dir.y * ( 0.55 + 0.9 * away ), 0.04 ) * ( 0.78 + 0.85 * pow( 1.0 - abs( thread ), 4.0 ) );
	}
	float key = max( dot( dir, gemSun ), 0.0 );
	vec3 light = vec3( 0.05 ) + vec3( 0.9, 0.87, 0.82 ) * key * key * key + sparks * gemSparks( dir );
	float edge = 0.012;
	${getStudioGLSL(SCREENS)}
	return light;
}

${TURNED_BACK}
// The light that comes back out of the stone along a line of sight that has just gone into it: the line is followed from facet to facet,
// and wherever some of it gets out, it brings back what's seen out there, coloured by the stone it has crossed
vec3 gemInside( vec3 from, vec3 dir ) {
	vec3 seen = vec3( 0.0 );
	vec3 left = vec3( 1.0 );
	// The line is followed through the stone as it is turned: the way out of it to the room, and the way its grain runs, are turned to match
	from = vGemTurn * from;
	dir = vGemTurn * dir;
	mat3 toWorld = mat3( modelMatrix ) * transpose( vGemTurn );
	vec3 grain = vGemTurn * GEM_GRAIN;
	for ( int bounce = 0; bounce < 3; bounce ++ ) {
		// The stone bulges nowhere, so the facet the line comes to is the nearest of those it's heading out through
		float reach = 100.0;
		vec3 wall = vec3( 0.0, 1.0, 0.0 );
		bool keel = false;
		// The narrow facets are left out: too little is seen in them to be worth following
		for ( int i = 0; i < GEM_FACES; i ++ ) {
			vec4 plane = gemPlanes[ i ];
			float heading = dot( dir, plane.xyz );
			if ( heading > 0.00001 && i != GEM_UNDER ) {
				float far = max( plane.w - dot( from, plane.xyz ), 0.0 ) / heading;
				if ( far < reach ) {
					reach = far;
					wall = plane.xyz;
				}
			}
		}
		for ( int i = 0; i < GEM_KEEL; i ++ ) {
			vec4 plane = gemKeel[ i ];
			float heading = dot( dir, plane.xyz );
			if ( heading > 0.00001 ) {
				float far = max( plane.w - dot( from, plane.xyz ), 0.0 ) / heading;
				if ( far < reach ) {
					reach = far;
					wall = plane.xyz;
					keel = true;
				}
			}
		}
		from += dir * reach;
		// The stone's colour depends on how far the line goes through it, and on how nearly it goes along the stone's grain
		float along = dot( dir, grain );
		left *= exp( - ( gemDensity + gemGrain * along * along ) * reach );
		float back = gemTurnedBack( dot( dir, wall ) );
		#ifdef GEM_PAIRED
			// A facet of the point underneath turns the line across the stone to the facet opposite, which turns it back up and out through the face it came in by.
			// Those facets are a little hollow, so what each one shows shades off across it
			if ( keel && back >= 1.0 ) {
				vec3 axis = gemPlanes[ GEM_UNDER ].xyz;
				float deep = dot( from, axis );
				vec3 first = normalize( wall + axis * ( deep - gemPlanes[ GEM_UNDER ].w ) * GEM_HOLLOW );
				vec3 second = 2.0 * dot( first, axis ) * axis - first;
				dir = reflect( reflect( dir, first ), second );
				float more = 2.0 * length( from - axis * deep ) + deep + gemPlanes[ 0 ].w;
				left *= exp( - ( gemDensity + gemGrain * along * along ) * more * GEM_PAIRED );
				float kept = gemTurnedBack( - dot( dir, axis ) );
				if ( kept < 1.0 ) {
					seen += left * ( 1.0 - kept ) * gemBeyond( vec3( 0.0, 1.0, 0.0 ), normalize( toWorld * refract( dir, axis, GEM_IOR ) ), 4.0 );
				}
				left *= kept;
				break;
			}
		#endif
		if ( back < 1.0 ) {
			vec3 away = refract( dir, - wall, GEM_IOR );
			seen += left * ( 1.0 - back ) * gemBeyond( toWorld * from + vec3( 0.0, modelMatrix[ 3 ].y, 0.0 ), normalize( toWorld * away ), 45.0 );
		}
		left *= back;
		// Once next to nothing is left, there's nothing more to see
		if ( max( left.r, max( left.g, left.b ) ) < 0.03 ) {
			break;
		}
		dir = reflect( dir, wall );
	}
	// Whatever is still inside after that comes out somewhere in the end
	return seen + left * 0.22;
}

// What's seen in a thin piece of the stone: the page behind it, and the room turned back from its far side, both coloured by the little stone there is
vec3 gemSplinter( vec3 line, vec3 facet ) {
	// Its cut edges are seen through more of it
	vec3 thin = exp( - ( gemDensity + 0.5 * gemGrain ) * ( 0.55 + 1.6 * vGemNarrow ) / max( abs( dot( line, facet ) ), 0.4 ) );
	vec3 back = normalize( mat3( modelMatrix ) * reflect( line, facet ) );
	return thin * ( ( 0.3 + 0.7 * gemPage ) * 0.8 + thin * 0.6 * gemBeyond( vec3( 0.0, 1.0, 0.0 ), back, 10.0 ) );
}
`;

const FRAGMENT_WHOLE = /* glsl */`
// A whole stone has nothing to show from behind
if ( ! gl_FrontFacing && gemBroken <= 0.0 ) {
	discard;
}
`;

const FRAGMENT_PAINT = /* glsl */`
// Where there's paint (the numbers, and the edges when they're picked out) it's all that's seen; the bare stone has no colour at its surface
#ifdef USE_ROUGHNESSMAP
	// A face that's seen nearly edge on shows none: its number would be a bright dash
	float gemFlat = smoothstep( 0.15, 0.3, abs( dot( normalize( vGemRay ), normalize( vGemNormal ) ) ) );
	float gemPaint = texelRoughness.r * gemFlat;
	// The numbers are cut into the stone and the cuts filled with paint. The side of a cut that's nearest the sun shades the paint next to it:
	// that's wherever there's paint here, and none a little way towards the sun
	vec2 gemToSun = mat2( dFdx( vRoughnessMapUv ), dFdy( vRoughnessMapUv ) ) * normalize( ( viewMatrix * vec4( gemSun, 0.0 ) ).xy ) * gemCells;
	float gemFar = length( gemToSun );
	vec2 gemStep = gemFar > 0.0 ? gemToSun * 0.02 / ( gemFar * gemCells ) : vec2( 0.0 );
	float gemShade = saturate( texelRoughness.r - texture2D( roughnessMap, vRoughnessMapUv + gemStep ).r );
	// And the stone close round them is a little darker, as if the cuts shaded that too
	float gemNear = texture2D( roughnessMap, vRoughnessMapUv, 3.0 ).r * gemFlat;
	float gemSeat = smoothstep( 0.1, 0.5, texture2D( roughnessMap, vRoughnessMapUv, 2.0 ).r ) * gemFlat;
	diffuseColor.rgb *= gemPaint * ( 1.0 - 0.5 * gemShade );
#else
	float gemPaint = 0.0;
	float gemNear = 0.0;
	float gemSeat = 0.0;
	diffuseColor.rgb = vec3( 0.0 );
#endif
vec3 gemInk = diffuseColor.rgb;
`;

const FRAGMENT_INSIDE = /* glsl */`
{
	vec3 gemFacet = normalize( vGemNormal ) * ( gl_FrontFacing ? 1.0 : - 1.0 );
	vec3 gemLine = normalize( vGemRay );
	vec3 gemLight = vec3( 0.0 );
	if ( gemBroken < 1.0 && gl_FrontFacing ) {
		vec3 gemInto = refract( gemLine, normalize( vGemSoft ), 1.0 / GEM_IOR );
		// Where the pixels are big, it's looked into at more than one place within each, so that what's seen in there doesn't come out jagged
		vec3 gemRight = dFdx( vGemPosition );
		vec3 gemDown = dFdy( vGemPosition );
		for ( float look = 0.0; look < gemLooks; look ++ ) {
			float turn = 6.2832 * ( look + 0.3 ) / gemLooks;
			gemLight += gemInside( vGemPosition + ( gemRight * cos( turn ) + gemDown * sin( turn ) ) * 0.35 * step( 1.5, gemLooks ), gemInto ) / gemLooks;
		}
	}
	// A piece that has broken off is a thin splinter: the page shows through it, and it flashes as it turns
	if ( gemBroken > 0.0 ) {
		gemLight = mix( gemLight, gemSplinter( gemLine, gemFacet ), gl_FrontFacing ? gemBroken : 1.0 );
	}
	// Nothing blazes right beside a number, where it could be taken for part of it
	gemLight = mix( gemLight, min( gemLight, vec3( 0.7 ) ), smoothstep( 0.0, 0.1, gemNear ) );
	// Light that's brighter than the screen can show keeps the stone's colour: only the very brightest of it goes to white
	float gemMost = max( gemLight.r, max( gemLight.g, gemLight.b ) );
	gemLight = gemLight / pow( max( gemMost, 1.0 ), 0.7 ) + vec3( 0.9 * smoothstep( 6.0, 30.0, gemMost ) );
	// A stone that's marking a result blazes: its brightest facets go white hot for a moment, and the rest of it stays as it is
	gemLight += vec3( 2.5 * gemFlash * smoothstep( 0.45, 1.0, gemMost ) );
	totalEmissiveRadiance += gemLight * diffuse * ( 1.0 - gemPaint ) * ( 1.0 - 0.4 * gemSeat );
}
`;

const FRAGMENT_SURFACE = /* glsl */`
// The stone's own surface is the polish: nothing but that reflects, except where there's paint
material.specularColor *= gemPaint;
material.specularColorBlended *= gemPaint;
material.specularF90 *= gemPaint;
material.clearcoatF0 = vec3( pow2( ( GEM_IOR - 1.0 ) / ( GEM_IOR + 1.0 ) ) );
material.clearcoat *= 1.0 - gemPaint;
`;

const FRAGMENT_MIRROR = /* glsl */`
{
	// The polish reflects the studio sharply
	vec3 gemMirror = transformDirectionByInverseViewMatrix( reflect( - geometryViewDir, geometryClearcoatNormal ), viewMatrix );
	float gemFacing = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
	// The lamps' edges come out as sharp as the picture is
	float gemEdge = clamp( length( fwidth( gemMirror ) ) * 0.5, 0.0005, 0.7 );
	// There's none of it round the numbers, so that a number is never lost in a lamp's reflection, nor a reflection taken for part of a number
	clearcoatSpecularIndirect = gemRoom( gemMirror, gemEdge, step( 0.5, vGemNarrow ) ) * diffuse * F_Schlick( material.clearcoatF0, material.clearcoatF90, gemFacing ) * ( 1.0 - smoothstep( 0.0, 0.12, gemNear ) ) * ( 1.0 + 2.0 * gemFlash );
	// The lamps are all the light there is for it to reflect
	clearcoatSpecularDirect = vec3( 0.0 );
	// Paint shines no brighter than a paler tint of itself, however bright the thing it reflects: gold leaf stays gold
	vec3 gemShine = mix( vec3( 1000.0 ), gemInk * 1.2 + 0.1, step( 0.001, gemPaint ) );
	reflectedLight.directSpecular = min( reflectedLight.directSpecular, gemShine );
	reflectedLight.indirectSpecular = min( reflectedLight.indirectSpecular, gemShine );
}
`;

// Adds to the usual material's shader, after a line of it. If the line isn't there (three.js has changed), the stone would be drawn without what's added: say so
const after = (source: string, anchor: string, addition: string) => {
	if (!source.includes(anchor)) {
		console.error(`Gem dice: the shader has no "${anchor}"`);
	}
	return source.replace(anchor, `${anchor}\n${addition}`);
};

interface GemSetting {
	cut: GemCut;
	uniforms: Record<string, { value: unknown }>;
}

// What a gemstone die is drawn with. It's the usual material with the stone's inside added: the paint on it, its polish, and the light that falls on it are all the usual material's,
// so whatever is done to one of those (fading it, tinting it, lighting it up) does what it would to any other die
export class GemMaterial extends MeshPhysicalMaterial {
	private gem: GemSetting | null = null;
	// How much it blazes, when it marks a result
	private flash = { value: 0 };
	// How far it has gone from a whole stone (0) to the pieces of one that has broken up (1), which are thin and are seen from behind as well
	private broken = { value: 0 };

	// Nothing is given when a copy is being made: the copy takes it all from the one it's a copy of.
	// Smooth is for a screen with big pixels, where the stone is looked into at four places for each one and not just one: that's four times the work, but for a quarter as many pixels
	constructor(cut?: GemCut, stone?: GemStone, page?: Color, sun?: Vector3, smooth = false) {
		super();
		if (cut && stone && page && sun) {
			this.gem = {
				cut: cut,
				uniforms: {
					gemPlanes: { value: cut.planes },
					gemKeel: { value: cut.keel },
					gemTurns: { value: cut.turns },
					gemDensity: { value: getDensity(stone).across },
					gemGrain: { value: getDensity(stone).grain },
					gemPage: { value: page },
					gemSun: { value: sun },
					gemCells: { value: cut.cells },
					gemLooks: { value: smooth ? 4 : 1 }
				}
			};
			this.setDefines();
			// A whole stone is only ever seen from outside, but it's made to be seen from both sides, so that nothing new has to be made ready at the moment it breaks up
			this.side = DoubleSide;
			this.shadowSide = BackSide;
			// It's drawn in one go, not its back and then its front: its back is never seen through its front
			this.forceSinglePass = true;
		}
	}

	private setDefines = () => {
		if (this.gem) {
			this.defines = {
				...this.defines,
				GEM_PLANES: this.gem.cut.planes.length / 4,
				GEM_FACES: this.gem.cut.faces,
				GEM_KEEL: this.gem.cut.keel.length / 4,
				GEM_UNDER: this.gem.cut.under,
				...(this.gem.cut.paired ? { GEM_PAIRED: this.gem.cut.paired.toFixed(3), GEM_HOLLOW: '0.45' } : {}),
				GEM_SOFT: '0.6'
			};
		}
	};

	setFlash = (amount: number) => {
		this.flash.value = amount;
	};

	setBroken = (amount: number) => {
		this.broken.value = Math.min(Math.max(amount, 0), 1);
	};

	copy(source: GemMaterial) {
		super.copy(source);
		// The usual material's copy starts its defines afresh
		this.gem = source.gem;
		this.flash = { value: source.flash.value };
		this.broken = { value: source.broken.value };
		this.setDefines();
		return this;
	}

	onBeforeCompile(shader: WebGLProgramParametersWithUniforms) {
		if (!this.gem) {
			return;
		}

		Object.assign(shader.uniforms, this.gem.uniforms, { gemFlash: this.flash, gemBroken: this.broken });

		let vertex = shader.vertexShader;
		vertex = after(vertex, '#include <common>', VERTEX_PARS);
		vertex = after(vertex, '#include <beginnormal_vertex>', VERTEX_NORMAL);
		vertex = after(vertex, '#include <begin_vertex>', VERTEX_POSITION);
		shader.vertexShader = vertex;

		let fragment = shader.fragmentShader;
		fragment = after(fragment, '#include <clipping_planes_fragment>', FRAGMENT_WHOLE);
		fragment = after(fragment, '#include <common>', FRAGMENT_PARS);
		fragment = after(fragment, '#include <metalnessmap_fragment>', FRAGMENT_PAINT);
		fragment = after(fragment, '#include <emissivemap_fragment>', FRAGMENT_INSIDE);
		fragment = after(fragment, '#include <lights_physical_fragment>', FRAGMENT_SURFACE);
		fragment = after(fragment, '#include <lights_fragment_end>', FRAGMENT_MIRROR);
		shader.fragmentShader = fragment;
	}

	customProgramCacheKey() {
		return 'gem';
	}
}

const SHADE_VERTEX = /* glsl */`
uniform mat4 gemDie;
uniform vec3 gemSun;
uniform float gemReach;
uniform float gemWithin;
varying vec3 vGemFrom;
varying vec3 vGemWay;
varying float vGemHeight;

void main() {
	vec3 middle = gemDie[ 3 ].xyz;
	float size = length( gemDie[ 0 ].xyz );
	// The die's shadow lies away from the sun: this is as much of the table as it could cover
	vec2 away = - normalize( gemSun.xz );
	vec2 fall = middle.xz + away * middle.y * length( gemSun.xz ) / gemSun.y;
	vec2 spot = fall + ( vec2( - away.y, away.x ) * position.x + away * position.y / gemSun.y ) * 2.0 * gemReach * size;
	vec3 place = vec3( spot.x, 0.015, spot.y );
	// The line from there towards the sun, in the die's own space
	mat3 toDie = transpose( mat3( gemDie ) ) / size;
	vGemFrom = toDie * ( place - middle ) / size;
	vGemWay = toDie * gemSun;
	vGemHeight = middle.y / ( gemWithin * size );
	gl_Position = projectionMatrix * viewMatrix * vec4( place, 1.0 );
}
`;

const SHADE_FRAGMENT = /* glsl */`
uniform vec4 gemPlanes[ GEM_PLANES ];
uniform vec3 gemDensity;
uniform float gemFade;
uniform float gemDark;
varying vec3 vGemFrom;
varying vec3 vGemWay;
varying float vGemHeight;

void main() {
	// How far the line from this point on the table to the sun goes through the stone, if it does
	vec3 sun = normalize( vGemWay );
	float near = - 100.0;
	float far = 100.0;
	for ( int i = 0; i < GEM_PLANES; i ++ ) {
		vec4 plane = gemPlanes[ i ];
		float heading = dot( sun, plane.xyz );
		float gap = plane.w - dot( vGemFrom, plane.xyz );
		if ( heading < 0.0 ) {
			near = max( near, gap / heading );
		} else {
			far = min( far, gap / max( heading, 0.00001 ) );
		}
	}
	float through = far - max( near, 0.0 );
	if ( through <= 0.0 ) {
		discard;
	}
	// The shadow is the stone's colour: lightest where the least stone is in the way, which is round its rim
	vec3 left = exp( - gemDensity * through * 1.5 );
	float most = max( left.r, max( left.g, left.b ) );
	// It's strongest close by the stone. On a dark page there's no shadow to colour, only a glow that hugs the stone
	float close = exp( - max( near, 0.0 ) * mix( 1.6, 4.5, gemDark ) );
	float amount = gemFade * smoothstep( 0.0, 0.3, through ) * ( 0.14 + 0.36 * most * most * most ) * mix( 0.3 + 0.7 * close, close, gemDark );
	// A die up in the air throws a fainter light
	amount *= 1.0 - 0.7 * smoothstep( 1.2, 3.5, vGemHeight );
	gl_FragColor = vec4( linearToOutputTexel( vec4( pow( left / most, vec3( 1.5 ) ), 1.0 ) ).rgb * amount, amount );
}
`;

const PATCH_VERTEX = /* glsl */`
attribute vec4 tint;
varying vec4 vGemTint;

void main() {
	vGemTint = tint;
	gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 );
}
`;

const PATCH_FRAGMENT = /* glsl */`
uniform float gemFade;
uniform float gemDark;
varying vec4 vGemTint;

void main() {
	// A patch of light is the colour of the stone it came through, and the more of it there is, the more it covers the page
	float most = max( vGemTint.r, max( vGemTint.g, vGemTint.b ) );
	float amount = gemFade * vGemTint.a * min( most * mix( 2.0, 1.4, gemDark ), mix( 0.9, 0.7, gemDark ) );
	gl_FragColor = vec4( linearToOutputTexel( vec4( pow( vGemTint.rgb / max( most, 0.0001 ), vec3( 1.4 ) ), 1.0 ) ).rgb * amount, amount );
}
`;

const GLINT_VERTEX = /* glsl */`
uniform mat4 gemDie;
uniform float gemFade;
varying vec2 vGemPlace;
varying float vGemGlint;

void main() {
	// A corner glints when the eye sees one of the small lamps in it
	vec3 facing = normalize( mat3( gemDie ) * normal );
	vec3 eye = vec3( viewMatrix[ 0 ][ 2 ], viewMatrix[ 1 ][ 2 ], viewMatrix[ 2 ][ 2 ] );
	vec3 mirror = reflect( - eye, facing );
	float nearest = 0.0;
	${LAMPS.map(lamp => `nearest = max( nearest, dot( mirror, ${toGLSL(getBearing(lamp).toArray())} ) );`).join('\n\t')}
	vGemGlint = gemFade * smoothstep( 0.975, 0.998, nearest ) * smoothstep( 0.2, 0.45, dot( facing, eye ) );
	vGemPlace = uv * 2.0 - 1.0;
	vec4 place = viewMatrix * gemDie * vec4( position, 1.0 );
	place.xy += vGemPlace * 0.4 * length( gemDie[ 0 ].xyz ) * step( 0.001, vGemGlint );
	gl_Position = projectionMatrix * place;
}
`;

const GLINT_FRAGMENT = /* glsl */`
uniform vec3 gemTint;
varying vec2 vGemPlace;
varying float vGemGlint;

void main() {
	// A point of light with four thin rays
	vec2 off = abs( vGemPlace );
	float fade = 1.0 - smoothstep( 0.6, 1.0, max( off.x, off.y ) );
	float point = exp( - dot( off, off ) * 260.0 );
	float rays = exp( - min( off.x, off.y ) * 90.0 ) * exp( - max( off.x, off.y ) * 5.5 );
	float amount = clamp( ( point + 0.75 * rays ) * fade * vGemGlint, 0.0, 1.0 );
	// The rays take a little of the stone's colour, which is what shows of them on a white page
	gl_FragColor = vec4( linearToOutputTexel( vec4( mix( gemTint, vec3( 1.0 ), min( point * 2.0 + 0.35, 1.0 ) ), 1.0 ) ).rgb * amount, amount );
}
`;

// How much of the light that meets the stone's surface is turned back, given how squarely it meets it, and how much slower (or faster) light is on the far side
const getTurnedBack = (cosIn: number, slower: number) => {
	const sinOut = (1 - (cosIn * cosIn)) / (slower * slower);
	if (sinOut >= 1) {
		return 1;
	}
	const cosOut = Math.sqrt(1 - sinOut);
	const s = (cosIn - (slower * cosOut)) / (cosIn + (slower * cosOut));
	const p = ((slower * cosIn) - cosOut) / ((slower * cosIn) + cosOut);
	return 0.5 * ((s * s) + (p * p));
};

const PATCHES = 2400;

// The light a gemstone die lets through onto the table. Its shadow is the stone's colour; in and beside that lie small bright patches,
// each the light that came in by one facet and out by another; and its corners glint. All of it follows the die by itself
export class GemLight extends Object3D {
	private readonly die: Object3D;
	private readonly cut: GemCut;
	private readonly density: Vector3;
	private readonly sun: Vector3;
	private readonly shade: Mesh<PlaneGeometry, ShaderMaterial>;
	private readonly patches: Mesh<BufferGeometry, ShaderMaterial>;
	private readonly glints: Mesh<BufferGeometry, ShaderMaterial>;
	private readonly fade = { value: 1 };
	private readonly places = new Float32Array(PATCHES * 3);
	private readonly tints = new Float32Array(PATCHES * 4);

	constructor(die: Object3D, cut: GemCut, stone: GemStone, sun: Vector3, onDark: boolean) {
		super();
		this.die = die;
		this.cut = cut;
		this.sun = sun;
		const density = getDensity(stone).mean;
		this.density = density;
		const dark = { value: onDark ? 1 : 0 };

		this.shade = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
			defines: { GEM_PLANES: cut.planes.length / 4 },
			uniforms: {
				// The die's own record of where it is, which is kept up to date for it
				gemDie: { value: die.matrixWorld },
				gemPlanes: { value: cut.planes },
				gemDensity: { value: density },
				gemSun: { value: sun },
				gemReach: { value: cut.reach },
				gemWithin: { value: cut.within },
				gemFade: this.fade,
				gemDark: dark
			},
			vertexShader: SHADE_VERTEX,
			fragmentShader: SHADE_FRAGMENT,
			transparent: true,
			premultipliedAlpha: true,
			depthWrite: false
		}));

		const patches = new BufferGeometry();
		patches.setAttribute('position', new BufferAttribute(this.places, 3).setUsage(DynamicDrawUsage));
		patches.setAttribute('tint', new BufferAttribute(this.tints, 4).setUsage(DynamicDrawUsage));
		patches.setDrawRange(0, 0);
		this.patches = new Mesh(patches, new ShaderMaterial({
			uniforms: { gemFade: this.fade, gemDark: dark },
			vertexShader: PATCH_VERTEX,
			fragmentShader: PATCH_FRAGMENT,
			transparent: true,
			premultipliedAlpha: true,
			depthWrite: false
		}));
		this.patches.renderOrder = 1;

		// A glint for each of the stone's corners, which shows when the corner catches a lamp
		const corners = cut.sides.filter(side => side.corner);
		const glints = new BufferGeometry();
		glints.setAttribute('position', new Float32BufferAttribute(corners.flatMap(side => [ 0, 1, 2, 0, 2, 3 ].flatMap(() => side.centre.toArray())), 3));
		glints.setAttribute('normal', new Float32BufferAttribute(corners.flatMap(side => [ 0, 1, 2, 0, 2, 3 ].flatMap(() => side.normal.toArray())), 3));
		glints.setAttribute('uv', new Float32BufferAttribute(corners.flatMap(() => [ 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1 ]), 2));
		const hue = new Vector3(...stone.across).lerp(new Vector3(1, 1, 1), 0.45);
		this.glints = new Mesh(glints, new ShaderMaterial({
			uniforms: { gemDie: { value: die.matrixWorld }, gemFade: { value: 1 }, gemTint: { value: hue } },
			vertexShader: GLINT_VERTEX,
			fragmentShader: GLINT_FRAGMENT,
			transparent: true,
			premultipliedAlpha: true,
			depthWrite: false,
			depthTest: false
		}));
		this.glints.renderOrder = 2;

		// They're wherever the die and its shadow are, not where they say they are
		[ this.shade, this.patches, this.glints ].forEach(mesh => {
			mesh.frustumCulled = false;
			this.add(mesh);
		});
	}

	// How much of it there is, from none (0) to all of it (1)
	setStrength = (amount: number) => {
		this.fade.value = Math.min(Math.max(amount, 0), 1);
	};

	dispose = () => {
		[ this.shade, this.patches, this.glints ].forEach(mesh => {
			mesh.geometry.dispose();
			mesh.material.dispose();
		});
	};

	// Whenever the scene is about to be drawn, the patches of light are worked out afresh for where the die now is
	updateMatrixWorld(force?: boolean) {
		this.die.updateWorldMatrix(true, false);
		this.trace();
		// A die that's going (or gone) doesn't glint
		const material = (this.die as Mesh).material as Material;
		this.glints.material.uniforms.gemFade.value = this.die.parent ? this.fade.value * this.fade.value * material.opacity : 0;
		super.updateMatrixWorld(force);
	}

	// Follows the sun's light into the stone by each facet that faces the sun, and out of it by each facet that light then reaches, down to the table
	private trace = () => {
		const matrix = this.die.matrixWorld;
		const m = matrix.elements;
		const size = Math.hypot(m[0], m[1], m[2]);
		// The sun, the way up, and the table, as they are in the die's own space
		const sun = new Vector3(((m[0] * this.sun.x) + (m[1] * this.sun.y) + (m[2] * this.sun.z)) / size, ((m[4] * this.sun.x) + (m[5] * this.sun.y) + (m[6] * this.sun.z)) / size, ((m[8] * this.sun.x) + (m[9] * this.sun.y) + (m[10] * this.sun.z)) / size);
		const up = new Vector3(m[1], m[5], m[9]).divideScalar(size);
		const table = (0.03 - m[13]) / size;
		// A die that's up in the air throws less of it, and from any higher than a bounce, none
		const height = m[13] / (this.cut.within * size);
		const strength = 1 - Math.min(Math.max((height - 1.15) / 1.2, 0), 1);
		// A die that's being squashed or stretched is no longer the shape that was cut: it throws no light at all
		const whole = Math.abs((Math.hypot(m[4], m[5], m[6]) / size) - 1) + Math.abs((Math.hypot(m[8], m[9], m[10]) / size) - 1) < 0.02;
		this.shade.visible = whole;
		const geometry = this.patches.geometry;
		if ((strength <= 0) || !whole || (this.fade.value <= 0)) {
			geometry.setDrawRange(0, 0);
			return;
		}

		// The patches are drawn a little further from the stone than they fall, where they can be seen from above
		const shift = 0.42 * this.cut.within * size / Math.hypot(this.sun.x, this.sun.z);
		const shiftX = -this.sun.x * shift;
		const shiftZ = -this.sun.z * shift;

		const { sides } = this.cut;
		const into = new Vector3();
		const out = new Vector3();
		const point = new Vector3();
		let count = 0;

		for (const entry of sides) {
			const cosSun = entry.normal.dot(sun);
			if ((cosSun < 0.1) || !entry.lets) {
				continue;
			}

			// The light bends as it goes in
			const bend = 1 / IOR;
			into.copy(sun).multiplyScalar(-bend).addScaledVector(entry.normal, (bend * cosSun) - Math.sqrt(1 - (bend * bend * (1 - (cosSun * cosSun)))));
			const enters = 1 - getTurnedBack(cosSun, IOR);

			for (const exit of sides) {
				const cosOut = exit.normal.dot(into);
				if ((exit === entry) || (cosOut < 0.1)) {
					continue;
				}
				// And again as it comes out, if it does
				const root = 1 - (IOR * IOR * (1 - (cosOut * cosOut)));
				if (root <= 0) {
					continue;
				}
				out.copy(into).multiplyScalar(IOR).addScaledVector(exit.normal, Math.sqrt(root) - (IOR * cosOut)).lerp(into, 0.6).normalize();
				const down = -up.dot(out);
				if (down < 0.3) {
					continue;
				}

				// The facet it came in by, as its light falls on the facet it goes out by; and as much of that as lies on the facet
				let shape: number[] = [];
				for (const corner of entry.corners) {
					const far = (exit.distance - exit.normal.dot(corner)) / cosOut;
					point.copy(corner).addScaledVector(into, far).sub(exit.centre);
					shape.push(point.dot(exit.across), point.dot(exit.along));
				}
				for (let e = 0; (e < exit.outline.length) && (shape.length >= 6); e += 2) {
					const ax = exit.outline[e];
					const ay = exit.outline[e + 1];
					const bx = exit.outline[(e + 2) % exit.outline.length] - ax;
					const by = exit.outline[(e + 3) % exit.outline.length] - ay;
					const kept: number[] = [];
					for (let n = 0; n < shape.length; n += 2) {
						const next = (n + 2) % shape.length;
						const here = (bx * (shape[n + 1] - ay)) - (by * (shape[n] - ax));
						const there = (bx * (shape[next + 1] - ay)) - (by * (shape[next] - ax));
						if (here >= 0) {
							kept.push(shape[n], shape[n + 1]);
						}
						if ((here > 0) !== (there > 0)) {
							const t = here / (here - there);
							kept.push(shape[n] + (t * (shape[next] - shape[n])), shape[n + 1] + (t * (shape[next + 1] - shape[n + 1])));
						}
					}
					shape = kept;
				}
				if (shape.length < 6) {
					continue;
				}
				let area = 0;
				let round = 0;
				let cx = 0;
				let cy = 0;
				for (let n = 0; n < shape.length; n += 2) {
					const next = (n + 2) % shape.length;
					area += (shape[n] * shape[next + 1]) - (shape[next] * shape[n + 1]);
					round += Math.hypot(shape[next] - shape[n], shape[next + 1] - shape[n + 1]);
					cx += shape[n];
					cy += shape[n + 1];
				}
				// Slivers are left out: they'd lie round the stone like thorns
				if ((Math.abs(area) < 0.004) || (Math.abs(area) * 2 * Math.PI < 0.5 * round * round) || (count + (shape.length * 1.5) > PATCHES)) {
					continue;
				}
				cx /= shape.length / 2;
				cy /= shape.length / 2;
				// Nor is one that would fall a long way from the stone, as a streak
				point.copy(exit.centre).addScaledVector(exit.across, cx).addScaledVector(exit.along, cy);
				point.addScaledVector(out, Math.max((table - up.dot(point)) / -down, 0));
				if (point.addScaledVector(up, -up.dot(point)).length() > 1.25 * this.cut.reach) {
					continue;
				}

				// How bright it is on the table: the light is gathered or spread by the bends, dimmed at each surface, and coloured by the stone it crossed
				const gathered = (cosOut * cosSun * down) / (-entry.normal.dot(into) * exit.normal.dot(out) * up.dot(sun));
				const crossed = Math.max((exit.distance - exit.normal.dot(entry.centre)) / cosOut, 0.1);
				const bright = Math.min(gathered, 2.5) * enters * (1 - getTurnedBack(cosOut, 1 / IOR)) * strength;
				const r = bright * Math.exp(-this.density.x * crossed);
				const g = bright * Math.exp(-this.density.y * crossed);
				const b = bright * Math.exp(-this.density.z * crossed);

				// It's drawn brightest in its middle
				const put = (x: number, y: number, amount: number) => {
					point.copy(exit.centre).addScaledVector(exit.across, x).addScaledVector(exit.along, y);
					point.addScaledVector(out, Math.max((table - up.dot(point)) / -down, 0)).applyMatrix4(matrix);
					this.places.set([ point.x + shiftX, point.y, point.z + shiftZ ], count * 3);
					this.tints.set([ r, g, b, amount ], count * 4);
					count += 1;
				};
				for (let n = 0; n < shape.length; n += 2) {
					const next = (n + 2) % shape.length;
					put(cx, cy, 1);
					put(shape[n], shape[n + 1], 0.06);
					put(shape[next], shape[next + 1], 0.06);
				}
			}
		}

		geometry.setDrawRange(0, count);
		geometry.getAttribute('position').needsUpdate = true;
		geometry.getAttribute('tint').needsUpdate = true;
	};
}
