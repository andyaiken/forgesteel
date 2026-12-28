import { BufferGeometry, CanvasTexture, Color, DataTexture, DirectionalLight, DoubleSide, Float32BufferAttribute, Group, HemisphereLight, LinearFilter, LinearMipmapLinearFilter, MathUtils, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, Object3D, OrthographicCamera, PCFShadowMap, PMREMGenerator, PlaneGeometry, Points, PointsMaterial, Quaternion, Raycaster, RepeatWrapping, RingGeometry, SRGBColorSpace, Scene, ShadowMaterial, Sprite, SpriteMaterial, Texture, Vector2, Vector3, WebGLRenderer } from 'three';
import { DiceEffects, MIN_SEEN, getBounceStrength } from '@/components/panels/dice-stage/dice-effects';
import { DiceLogic, DiceSimulation, DieDefinition, DieTrack, TrayBounds } from '@/logic/dice-logic';
import { ExitRun, ExitStage, LeavingDie, easeIn, easeOut, span, standSquare } from '@/components/panels/dice-stage/dice-exit-tools';
import { GemCut, GemLight, GemMaterial, GemStone, cutGem } from '@/components/panels/dice-stage/dice-gem';
import { DiceExit } from '@/components/panels/dice-stage/dice-exits';
import { DiceSound } from '@/components/panels/dice-stage/dice-sound';
import { DieResult } from '@/models/die-result';
import { DieType } from '@/enums/die-type';
import { Random } from '@/utils/random';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { startMelt } from '@/components/panels/dice-stage/dice-exit-melt';
import { startPortal } from '@/components/panels/dice-stage/dice-exit-portal';
import { startSmoke } from '@/components/panels/dice-stage/dice-exit-smoke';

// The three.js side of the dice stage.
// This module (and three.js and cannon-es with it) is only loaded when dice are first rolled.

const CELL_SIZE = 256;
const FONT = '"PT Sans", "Trebuchet MS", system-ui, sans-serif';

// The camera looks almost straight down, so the face on top of a die looks like it faces the viewer;
// from a lower angle, the top face looks tilted away.
// It has no perspective, so every die is seen from the same angle: with perspective,
// a die off to one side is seen a little from the side, and its top face looks tilted outwards.
const LOOK_AT = new Vector3(0, 0, 0.2);
const CAMERA_TILT = MathUtils.degToRad(6);
const CAMERA_DIRECTION = new Vector3(0, Math.cos(CAMERA_TILT), Math.sin(CAMERA_TILT));
// Far enough back to be above anything on the table; with no perspective, this doesn't change how big things look
const CAMERA_DISTANCE = 20;
// How big the dice are drawn: this many pixels to one unit of the table (a d10 is a little over a unit across)
const PIXELS_PER_UNIT = 62;

// The walls the dice bounce off are placed so that a die resting against any of them is still fully in view,
// from the table up to the top of a resting die
const DIE_TOP_HEIGHT = 1.3;
const WALL_MARGIN = 0.05;

export interface DieStyle {
	name: string;
	face: string;
	ink: string;
	// Drawn around the edge of each face so the edges read clearly
	rim: string;
	// Light the die gives off, for a result worth marking: from the whole die, or only from its numbers and edges
	glow?: { color: string, from: 'die' | 'ink' };
	// What it's made of; moulded plastic if not given
	surface?: DieSurface;
	// Markings in the material itself, drawn under the numbers: flecks or veins, in these colours
	pattern?: { type: 'flecks' | 'veins', colors: string[] };
	// The stone it's cut from, if it's a gemstone: a clear one that's looked into, not a surface that's looked at
	gem?: GemStone;
}

export interface DieSurface {
	roughness: number;
	metalness: number;
	clearcoat: number;
	clearcoatRoughness: number;
	// The numbers and edges can be of something else: paint on metal, or gold leaf on anything
	inkRoughness?: number;
	inkMetalness?: number;
	// How strongly it reflects the room around it; it doesn't if this isn't given
	reflection?: number;
	// A die that's partly seen through draws its faces from their own opacity in the style's colours
	seeThrough?: boolean;
}

const PLASTIC: DieSurface = { roughness: 0.45, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.3 };
const METAL: DieSurface = { roughness: 0.3, metalness: 1, clearcoat: 0, clearcoatRoughness: 0, inkRoughness: 0.6, inkMetalness: 0, reflection: 1.25 };
const STONE: DieSurface = { roughness: 0.9, metalness: 0, clearcoat: 0.05, clearcoatRoughness: 0.8 };
const GEM: DieSurface = { roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, inkRoughness: 0.5, inkMetalness: 0, seeThrough: true };
const GLASS: DieSurface = { roughness: 0.05, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.05, reflection: 0.22, seeThrough: true };

// What the dice look like they're made of
export type DiceLook = 'plastic' | 'metal' | 'stone' | 'gem' | 'glass';

// How the dice mark a result when they come to rest: 'high' is a top result, 'crit' a critical hit
export type DiceFlourish = 'high' | 'crit';

const toColor = (style: string) => {
	// A colour that's partly see-through is drawn here without that
	const parts = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(style);
	return new Color(parts ? `rgb(${parts[1]}, ${parts[2]}, ${parts[3]})` : style);
};

const UP = new Vector3(0, 1, 0);
const randomVector = () => new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);

// A die's faces as separate pieces, each about its own middle, for a die that flies apart
interface Shard {
	geometry: BufferGeometry;
	centre: Vector3;
	normal: Vector3;
}

const getShards = (geometry: BufferGeometry): Shard[] => {
	const position = geometry.getAttribute('position');
	const normal = geometry.getAttribute('normal');
	const uv = geometry.getAttribute('uv');

	// The geometry isn't indexed, and every corner of a face has the face's normal: the triangles with the same normal are one face.
	// A die that's cut with more facets than it has faces says which piece each one is part of
	const piece = geometry.getAttribute('piece');
	const faces = new Map<string, number[]>();
	for (let n = 0; n < position.count; n += 3) {
		const key = piece ? piece.getX(n).toString() : [ normal.getX(n), normal.getY(n), normal.getZ(n) ].map(v => v.toFixed(2)).join(' ');
		faces.set(key, [ ...(faces.get(key) || []), n, n + 1, n + 2 ]);
	}

	return [ ...faces.values() ].map(corners => {
		const centre = new Vector3();
		corners.forEach(n => centre.add(new Vector3().fromBufferAttribute(position, n)));
		centre.divideScalar(corners.length);

		const shard = new BufferGeometry();
		shard.setAttribute('position', new Float32BufferAttribute(corners.flatMap(n => [ position.getX(n) - centre.x, position.getY(n) - centre.y, position.getZ(n) - centre.z ]), 3));
		shard.setAttribute('normal', new Float32BufferAttribute(corners.flatMap(n => [ normal.getX(n), normal.getY(n), normal.getZ(n) ]), 3));
		shard.setAttribute('uv', new Float32BufferAttribute(corners.flatMap(n => [ uv.getX(n), uv.getY(n) ]), 2));
		// Whatever else the die's material is told about each corner, the piece's corners keep
		Object.entries(geometry.attributes).forEach(([ name, attribute ]) => {
			if (!shard.hasAttribute(name)) {
				shard.setAttribute(name, new Float32BufferAttribute(corners.flatMap(n => Array.from({ length: attribute.itemSize }, (_, part) => attribute.getComponent(n, part))), attribute.itemSize));
			}
		});

		return { geometry: shard, centre: centre, normal: new Vector3().fromBufferAttribute(normal, corners[0]) };
	});
};

const CRIT_GOLD = '#ffc53d';

// The colours of the page the dice lie on, which a gemstone shows through itself
const PAGE = 'rgb(250, 250, 251)';
const PAGE_ON_DARK = 'rgb(30, 32, 36)';

const DARK_DIE: DieStyle = { name: 'dark', face: '#1c1c1e', ink: '#f4f4f4', rim: 'rgba(255, 255, 255, 0.1)' };
const LIGHT_DIE: DieStyle = { name: 'light', face: '#e4e4e4', ink: '#141414', rim: 'rgba(0, 0, 0, 0.15)' };

// For each look other than plastic: the die, and the one that goes with it in a pair so that the two can be told apart.
// A name that starts 'light' is a die with a pale face and dark numbers
const LOOKS: Record<Exclude<DiceLook, 'plastic'>, [ DieStyle, DieStyle ]> = {
	metal: [
		{ name: 'dark-steel', face: '#4a4e55', ink: '#ffffff', rim: 'rgba(255, 255, 255, 0.25)', surface: METAL },
		{ name: 'light-silver', face: '#e6e8ec', ink: '#101114', rim: 'rgba(0, 0, 0, 0.3)', surface: METAL }
	],
	stone: [
		{ name: 'dark-granite', face: '#3f4246', ink: '#f6f4ee', rim: 'rgba(255, 255, 255, 0.14)', surface: STONE, pattern: { type: 'flecks', colors: [ '#5b5f65', '#2a2c2f', '#777b80', '#8a7f72' ] } },
		{ name: 'light-marble', face: '#ece8df', ink: '#1d1c1a', rim: 'rgba(0, 0, 0, 0.16)', surface: STONE, pattern: { type: 'veins', colors: [ 'rgba(120, 118, 112, 0.55)', 'rgba(160, 150, 135, 0.4)' ] } }
	],
	gem: [
		{ name: 'dark-ruby', face: '#c4123c', ink: '#ffffff', rim: 'transparent', surface: GEM, gem: { across: [ 0.9, 0.06, 0.1 ], along: [ 0.9, 0.03, 0.2 ] } },
		{ name: 'dark-sapphire', face: '#1844d0', ink: '#ffffff', rim: 'transparent', surface: GEM, gem: { across: [ 0.05, 0.42, 0.9 ], along: [ 0.19, 0.12, 0.9 ] } }
	],
	glass: [
		{ name: 'dark-smoke', face: 'rgba(38, 46, 60, 0.72)', ink: '#ffffff', rim: 'rgba(255, 255, 255, 0.8)', surface: GLASS },
		{ name: 'light-clear', face: 'rgba(196, 222, 246, 0.5)', ink: '#06101c', rim: 'rgba(255, 255, 255, 0.95)', surface: GLASS }
	]
};

// The dice lie on the page itself. On a dark page a near-black die (and its shadow) would be lost,
// so there the dark die is a mid slate with its edges picked out: still clearly the darker of a pair
const DARK_DIE_ON_DARK: DieStyle = { name: 'dark-on-dark', face: '#4a5568', ink: '#ffffff', rim: 'rgba(255, 255, 255, 0.45)' };

// The same goes for the other looks: on a dark page, these are the dice that would be lost as they are.
// Gemstones aren't here, as they take the page into account themselves
const LOOKS_ON_DARK: Partial<Record<DiceLook, [ DieStyle, DieStyle ]>> = {
	metal: [
		// Only the faces towards the light shine: a little less metal lets the others show the colour of the steel, not a dark room
		{ name: 'dark-steel-on-dark', face: '#434b57', ink: '#ffffff', rim: 'rgba(255, 255, 255, 0.45)', surface: { ...METAL, metalness: 0.7, reflection: 0.9 } },
		LOOKS.metal[1]
	],
	stone: [
		{ name: 'dark-granite-on-dark', face: '#535962', ink: '#ffffff', rim: 'rgba(255, 255, 255, 0.4)', surface: STONE, pattern: { type: 'flecks', colors: [ '#70767e', '#3a3e44', '#8b9097', '#94887a' ] } },
		LOOKS.stone[1]
	],
	glass: [
		// The page darkens whatever is seen through, so the glass is paler and there's more of it
		{ name: 'dark-smoke-on-dark', face: 'rgba(74, 88, 114, 0.8)', ink: '#ffffff', rim: 'rgba(255, 255, 255, 0.7)', surface: GLASS },
		{ name: 'light-clear-on-dark', face: 'rgba(206, 228, 248, 0.8)', ink: '#06101c', rim: 'rgba(255, 255, 255, 0.95)', surface: GLASS }
	]
};

// What a die looks like on the page it's thrown onto. In a pair, the second die is light so that the two can be told apart
const getDieStyle = (look: DiceLook, second: boolean, onDark: boolean): DieStyle => {
	if (look === 'plastic') {
		return second ? LIGHT_DIE : onDark ? DARK_DIE_ON_DARK : DARK_DIE;
	}

	const styles = (onDark && LOOKS_ON_DARK[look]) || LOOKS[look];
	return styles[second ? 1 : 0];
};

// Flecks and veins are in the same places each time a material is drawn, so a die doesn't change when its style does (when it's picked out, say)
const seeded = (seed: number) => {
	let state = seed;
	return () => {
		state = (state + 0x6D2B79F5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};

const drawPattern = (ctx: CanvasRenderingContext2D, width: number, height: number, pattern: { type: 'flecks' | 'veins', colors: string[] }) => {
	const rand = seeded(1977);
	if (pattern.type === 'flecks') {
		const count = Math.round((width * height) / 380);
		for (let n = 0; n < count; ++n) {
			ctx.fillStyle = pattern.colors[Math.floor(rand() * pattern.colors.length)];
			ctx.globalAlpha = 0.35 + (rand() * 0.5);
			ctx.beginPath();
			ctx.ellipse(rand() * width, rand() * height, 1 + (rand() * 3.5), 1 + (rand() * 2.5), rand() * Math.PI, 0, Math.PI * 2);
			ctx.fill();
		}
	} else {
		const count = Math.round((width + height) / 60);
		for (let n = 0; n < count; ++n) {
			ctx.strokeStyle = pattern.colors[Math.floor(rand() * pattern.colors.length)];
			ctx.lineWidth = 1 + (rand() * 3);
			ctx.globalAlpha = 0.5 + (rand() * 0.5);
			let x = rand() * width;
			let y = rand() * height;
			let angle = rand() * Math.PI * 2;
			ctx.beginPath();
			ctx.moveTo(x, y);
			for (let step = 0; step < 14; ++step) {
				angle += (rand() - 0.5) * 0.9;
				x += Math.cos(angle) * 26;
				y += Math.sin(angle) * 26;
				ctx.lineTo(x, y);
			}
			ctx.stroke();
		}
	}
	ctx.globalAlpha = 1;
};

interface ActiveDie {
	track: DieTrack;
	mesh: Mesh;
	style: DieStyle;
	// Its style when it isn't marking a result
	plain: DieStyle;
	// The light it lets through onto the table, if it's a gemstone
	light?: GemLight;
}

// A die's style while it marks a result. A critical hit turns its numbers and edges gold, and they stay lit; a top result is a flash of light from the whole die
const getFlourishStyle = (style: DieStyle, kind: DiceFlourish): DieStyle => {
	if (kind === 'high') {
		return { ...style, name: `${style.name}-high`, glow: { color: '#ffffff', from: 'die' } };
	}

	// On a dark die the numbers and edges are gold leaf: metal that reflects the room, whatever the die itself is made of
	const lightFace = style.name.startsWith('light');
	const surface = style.surface || PLASTIC;
	return {
		...style,
		name: `${style.name}-crit`,
		ink: lightFace ? '#8a5a00' : CRIT_GOLD,
		rim: lightFace ? 'rgba(138, 90, 0, 0.8)' : 'rgba(255, 197, 61, 0.85)',
		glow: { color: lightFace ? '#c98a00' : CRIT_GOLD, from: 'ink' },
		// On a pale die, shining gold would be lost against the face: there it's a deep gold paint
		surface: lightFace ? { ...surface, inkMetalness: 0, inkRoughness: 0.5 } : { ...surface, inkMetalness: 1, inkRoughness: 0.28, reflection: Math.max(surface.reflection || 0, 1) }
	};
};

const drawAtlas = (definition: DieDefinition, style: DieStyle) => {
	const { cols, rows } = definition.atlas;

	const canvas = document.createElement('canvas');
	canvas.width = cols * CELL_SIZE;
	canvas.height = rows * CELL_SIZE;

	const ctx = canvas.getContext('2d');
	if (!ctx) {
		throw new Error('Could not draw dice texture');
	}

	ctx.fillStyle = style.face;
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	if (style.pattern) {
		drawPattern(ctx, canvas.width, canvas.height, style.pattern);
	}

	definition.faces.forEach(face => {
		const { col, row } = face.cell;
		const toCanvas = ([ x, y ]: [ number, number ]) => [ (col + x) * CELL_SIZE, (row + 1 - y) * CELL_SIZE ];

		const outline = face.shape === 'triangle' ? DiceLogic.triangleOutline : DiceLogic.squareOutline;
		ctx.beginPath();
		outline.forEach((point, n) => {
			const [ x, y ] = toCanvas(point);
			if (n === 0) {
				ctx.moveTo(x, y);
			} else {
				ctx.lineTo(x, y);
			}
		});
		ctx.closePath();
		ctx.lineJoin = 'round';
		ctx.lineWidth = CELL_SIZE * 0.05;
		ctx.strokeStyle = style.rim;
		ctx.stroke();

		const text = face.value.toString();
		const fontSize = CELL_SIZE * (face.shape === 'triangle' ? (text.length > 1 ? 0.33 : 0.42) : 0.56);
		const underline = definition.underline69 && ((face.value === 6) || (face.value === 9));
		const [ x, y ] = toCanvas(DiceLogic.getLabelCentre(face.shape));

		ctx.fillStyle = style.ink;
		ctx.font = `700 ${fontSize}px ${FONT}`;
		ctx.textAlign = 'center';
		ctx.textBaseline = 'alphabetic';

		const metrics = ctx.measureText(text);
		let baseline = y + ((metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
		if (underline) {
			baseline -= fontSize * 0.06;
		}
		ctx.fillText(text, x, baseline);

		if (underline) {
			const width = metrics.width * 0.9;
			ctx.fillRect(x - (width / 2), baseline + (fontSize * 0.1), width, fontSize * 0.08);
		}
	});

	return canvas;
};

export interface ThrowArea {
	left: number;
	top: number;
	width: number;
	height: number;
}

export interface ThrowOptions {
	// The ways these dice might mark their result. What that needs is made ready before they're thrown, so that there's no pause when they land
	ready?: DiceFlourish[];
	// The part of the canvas the dice are kept to, in client coordinates; all of it if not given
	area?: ThrowArea;
	// Where on the screen the dice are thrown from, in client coordinates (it can be outside the area); the bottom edge of the area if not given
	from?: { x: number, y: number };
	// What the dice look like they're made of; plastic if not given
	look?: DiceLook;
	// Whether they raise dust or sparks where they bounce, and leave streaks behind them
	effects?: boolean;
	// Whether they can be heard
	sound?: boolean;
}

export class DiceScene {
	private readonly container: HTMLElement;
	private readonly renderer: WebGLRenderer;
	private readonly scene: Scene;
	private readonly camera: OrthographicCamera;
	private readonly floor: Mesh<PlaneGeometry, ShadowMaterial>;
	private readonly sun: DirectionalLight;
	private readonly resizeObserver: ResizeObserver;
	private readonly geometries = new Map<DieType, BufferGeometry>();
	// The dice as they're cut when they're gemstones
	private readonly cuts = new Map<DieType, GemCut>();
	private readonly materials = new Map<string, MeshPhysicalMaterial>();
	// The materials that have been made ready to draw ahead of being needed
	private readonly warmed = new Set<string>();
	// The room the shinier dice reflect: made the first time one of them is thrown, and shared by all of them
	private environment: Texture | null = null;

	private readonly raycaster = new Raycaster();

	private simulation: DiceSimulation | null = null;
	private dice: ActiveDie[] = [];
	private animate = true;
	// The part of the canvas the dice are kept to (in client coordinates), or all of it; and whether they were thrown from a point on it
	private area: ThrowArea | null = null;
	private thrownFrom = false;
	private startTime = 0;
	private frameID = 0;
	private settled = false;
	private readonly accent: string;
	// Where the pointer is (in client coordinates), and the die it's over
	private pointer: { x: number, y: number } | null = null;
	private hovered = -1;
	// How the dice at rest are marking their result, if they are; how much light they're giving off; and the rings spreading from them
	private flourishing: DiceFlourish | null = null;
	private flourishFrameID = 0;
	private glowLevel = 0;
	private rings: Mesh<RingGeometry, MeshBasicMaterial>[] = [];
	private ringGeometry: RingGeometry | null = null;
	// Dice on their way out: no longer the dice on the table, but still drawn until they've gone
	private leaving: { remove: () => void } | null = null;
	private leaveFrameID = 0;
	private readonly shards = new Map<BufferGeometry, Shard[]>();
	private softDot: CanvasTexture | null = null;
	private noise: DataTexture | null = null;
	// How dark the dice's shadows are
	private shadow = 0.32;
	// What the dice on the table look like they're made of
	private look: DiceLook = 'plastic';
	private spentLights: GemLight[] = [];
	// What the dice kick up as they're thrown, and what's heard of them; and whether this throw has either
	private readonly effects: DiceEffects;
	private readonly sound = new DiceSound();
	private hasEffects = false;
	private hasSound = false;
	// Whether the page they were thrown onto is dark
	private onDark = false;

	// Called with the values the dice show, each time they come to rest
	onSettled: ((values: number[]) => void) | null = null;
	// If set, the user can click a die to reroll it; called when they do, just before the die is thrown
	onReroll: (() => void) | null = null;
	// Called as a die lands on the table hard enough for it to be seen, if the throw has effects, with where that is (in client coordinates) and how hard it lands (from 0 to 1)
	onLand: ((x: number, y: number, strength: number) => void) | null = null;

	// Throws if WebGL is not available
	constructor(container: HTMLElement) {
		this.container = container;

		this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = PCFShadowMap;
		container.appendChild(this.renderer.domElement);

		this.scene = new Scene();
		this.camera = new OrthographicCamera(-1, 1, 1, -1, 1, CAMERA_DISTANCE * 2);

		this.scene.add(new HemisphereLight(0xffffff, 0x9090a0, 1.8));

		const sun = new DirectionalLight(0xffffff, 2.4);
		sun.position.set(-3, 9, 4);
		sun.castShadow = true;
		// What the shadows cover is set to fit the view, in fitCamera
		sun.shadow.mapSize.set(2048, 2048);
		sun.shadow.camera.near = 1;
		sun.shadow.camera.far = 80;
		sun.shadow.radius = 4;
		sun.shadow.bias = -0.0005;
		this.scene.add(sun);
		this.scene.add(sun.target);
		this.sun = sun;

		this.floor = new Mesh(new PlaneGeometry(400, 400), new ShadowMaterial({ opacity: 0.32, depthWrite: false }));
		this.floor.rotation.x = -Math.PI / 2;
		this.floor.receiveShadow = true;
		this.scene.add(this.floor);

		this.effects = new DiceEffects(this.scene, PIXELS_PER_UNIT * this.renderer.getPixelRatio());

		this.resizeObserver = new ResizeObserver(() => this.resize());
		this.resizeObserver.observe(container);
		this.resize();

		this.accent = getComputedStyle(container).getPropertyValue('--fs-accent').trim() || 'rgb(22, 119, 255)';

		// The canvas lies over the page and lets the pointer through to it, so the pointer is followed on the window.
		// A click on a die is caught on its way down to the page, so that it doesn't also click what's under the die
		window.addEventListener('pointermove', this.onPointerMove);
		window.addEventListener('click', this.onClick, true);
	}

	// Throws the dice; `onSettled` is called once they have all come to rest.
	// If `animate` is false they are shown at rest straight away (and so are rerolls).
	roll = (dice: DieResult[], animate: boolean, options: ThrowOptions = {}) => {
		cancelAnimationFrame(this.frameID);
		this.endLeave();
		this.endFlourish();
		this.removeDice();
		if (this.hovered !== -1) {
			document.body.style.cursor = '';
		}
		this.hovered = -1;
		this.stopEffects();
		// If the throw can't be worked out, there are no dice
		this.simulation = null;
		this.settled = false;

		// The container may just have been moved or resized for this throw
		this.resize();

		this.area = options.area || null;
		const from = options.from ? this.toTable(this.toView(options.from.x, options.from.y), DIE_TOP_HEIGHT) : null;
		this.thrownFrom = from !== null;

		const simulation = DiceLogic.simulate(dice, this.getTrayBounds(), Math.random, from ? { x: from.x, z: from.z } : undefined);
		this.simulation = simulation;
		const onDark = document.documentElement.getAttribute('data-theme') === 'dark';
		this.onDark = onDark;
		const look = options.look || 'plastic';
		this.look = look;
		// A die that's seen through lets light through too
		this.shadow = (look === 'glass') ? 0.2 : (look === 'gem') ? 0.27 : 0.32;
		this.floor.material.opacity = this.shadow;
		this.dice = simulation.tracks.map((track, n) => {
			const second = (simulation.tracks.length === 2) && (n === 1);
			const style = getDieStyle(look, second, onDark);
			const mesh = new Mesh(this.getGeometry(track.definition, style), this.getMaterial(track.definition, style));
			mesh.castShadow = true;
			this.scene.add(mesh);

			const light = style.gem ? new GemLight(mesh, this.getCut(track.definition), style.gem, this.getSunDirection(), onDark) : undefined;
			if (light) {
				this.scene.add(light);
			}

			return {
				track: track,
				mesh: mesh,
				style: style,
				plain: style,
				light: light
			};
		});

		if (options.ready) {
			this.makeReady(options.ready);
		}

		this.animate = animate;
		this.hasEffects = !!options.effects;
		this.hasSound = !!options.sound;
		this.play();
	};

	// Makes what a flourish needs ahead of time: its textures are drawn and sent to the graphics card, and its shader is built.
	// Done before the dice are thrown, where a moment's wait isn't seen; left until they land, it's a pause just as the result shows
	private makeReady = (kinds: DiceFlourish[]) => {
		const group = new Group();
		this.dice.forEach(die => {
			kinds.forEach(kind => {
				const style = getFlourishStyle(die.plain, kind);
				const key = this.getMaterialKey(die.track.definition, style);
				if (this.warmed.has(key)) {
					return;
				}
				this.warmed.add(key);

				const material = this.getMaterial(die.track.definition, style);
				[ material.map, material.emissiveMap, material.roughnessMap, material.metalnessMap ].forEach(texture => {
					if (texture) {
						this.renderer.initTexture(texture);
					}
				});
				group.add(new Mesh(die.mesh.geometry, material));
			});
		});

		if (group.children.length > 0) {
			try {
				this.renderer.compile(group, this.camera, this.scene);
			} catch (err) {
				// It'll be made when it's needed
				console.error(err);
			}
		}
	};

	// Rerolls one of the dice, as a click on it does. Returns whether it was thrown
	reroll = (index: number) => {
		const simulation = this.simulation;
		if (!simulation || !this.canReroll() || (index < 0) || (index >= simulation.tracks.length)) {
			return false;
		}

		// As with any roll, the new value is decided first
		const value = Random.die(simulation.tracks[index].definition.sides);

		let rerolled: DiceSimulation;
		try {
			rerolled = DiceLogic.reroll(simulation, index, value, this.getTrayBounds());
		} catch (err) {
			console.error(err);
			return false;
		}

		this.endFlourish();
		this.simulation = rerolled;
		this.dice.forEach((die, n) => die.track = rerolled.tracks[n]);
		this.setHovered(-1);
		document.body.style.cursor = '';

		this.onReroll?.();
		this.play();
		return true;
	};

	// Takes the dice away
	clear = () => {
		cancelAnimationFrame(this.frameID);
		this.frameID = 0;
		this.stopEffects();
		this.endLeave();
		this.endFlourish();
		this.removeDice();
		this.simulation = null;
		this.settled = false;
		if (this.hovered !== -1) {
			document.body.style.cursor = '';
		}
		this.hovered = -1;
		this.render();
	};

	// Whether dice are still in the air
	isRolling = () => {
		return (this.simulation !== null) && !this.settled;
	};

	// Takes the dice away, and shows them go, in one of several ways.
	// At 'subtle' they only fade; with motion off, or if they're still in the air, they're simply gone
	leave = (exit: DiceExit, motion: 'off' | 'subtle' | 'full') => {
		if ((motion === 'off') || !this.settled || (this.dice.length === 0)) {
			this.clear();
			return;
		}

		this.endLeave();
		this.setHovered(-1);
		// The pointer may have been over a die that could be rerolled
		document.body.style.cursor = '';

		// The dice are drawn as they are now (gold, if they are) while they go, each with a material of its own that can fade
		const flashing = this.flourishing === 'high';
		const dice: LeavingDie[] = this.dice.map(die => {
			const material = (die.mesh.material as MeshPhysicalMaterial).clone();
			material.transparent = true;
			if (flashing) {
				// A flash that's still dying away isn't taken with them
				this.setGlowOf(material, die.style, 0);
			}
			die.mesh.material = material;
			return {
				mesh: die.mesh,
				material: material,
				definition: die.track.definition,
				geometry: die.mesh.geometry,
				scale: die.mesh.scale.x,
				face: toColor(die.style.face),
				ink: toColor(die.style.ink),
				look: this.look,
				style: die.style
			};
		});

		// The light that gemstones let through onto the table goes as their shadows do
		const lights = this.dice.flatMap(die => die.light ? [ die.light ] : []);

		// They're no longer the dice on the table
		cancelAnimationFrame(this.frameID);
		this.frameID = 0;
		this.dice = [];
		this.endFlourish();
		this.simulation = null;
		this.settled = false;
		if (this.hovered !== -1) {
			document.body.style.cursor = '';
		}
		this.hovered = -1;

		// Whatever an exit adds to the scene is taken out of it, and whatever it makes is thrown away, when it ends
		const added: Object3D[] = [ ...dice.map(die => die.mesh), ...lights ];
		const made: { dispose: () => void }[] = [ ...dice.map(die => die.material), ...lights.map(light => ({ dispose: () => this.spentLights.push(light) })) ];
		this.leaving = {
			remove: () => {
				added.forEach(object => object.removeFromParent());
				made.forEach(thing => thing.dispose());
				this.floor.material.opacity = this.shadow;
			}
		};

		const run = this.startExit((motion === 'full') ? exit : 'fade', dice, lights, added, made);
		// The first drawing can take a while, as what's new in it has to be made ready: the clock starts with the one after
		let start: number | null = null;
		let last = 0;
		const step = (now: number, opening = false) => {
			if (!opening && (start === null)) {
				start = now;
				last = now;
			}
			const k = (start === null) ? 0 : Math.min(Math.max(now - start, 0) / (run.duration * 1000), 1);
			const dt = (start === null) ? 0 : Math.min(Math.max(now - last, 0) / 1000, 0.05);
			last = now;

			run.update(k, dt);
			this.render();

			if (k < 1) {
				this.leaveFrameID = requestAnimationFrame(step);
			} else {
				this.leaveFrameID = 0;
				this.endLeave();
				this.render();
			}
		};
		step(performance.now(), true);
	};

	private startExit = (exit: DiceExit, dice: LeavingDie[], lights: GemLight[], added: Object3D[], made: { dispose: () => void }[]): ExitRun => {
		const add = <T extends Object3D>(object: T, parent: Object3D = this.scene) => {
			parent.add(object);
			if (parent === this.scene) {
				added.push(object);
			}
			return object;
		};
		const keep = <T extends { dispose: () => void }>(thing: T) => {
			made.push(thing);
			return thing;
		};
		// The light that gemstones let through goes with the shadows, unless the stones break up: then it's gone almost at once
		let broken = false;
		const setLights = (amount: number) => lights.forEach(light => light.setStrength(amount));
		// A gemstone's pieces are splinters of it: it turns into them in the moment it breaks
		const setBroken = (amount: number) => dice.forEach(die => {
			if (die.material instanceof GemMaterial) {
				die.material.setBroken(amount);
			}
		});
		const setShadow = (amount: number) => {
			this.floor.material.opacity = this.shadow * Math.min(Math.max(amount, 0), 1);
			if (!broken) {
				setLights(amount);
			}
		};

		// What the exits that have files of their own are given to work with
		const far = this.toTable({ x: -1, y: 1 }, 0);
		const near = this.toTable({ x: 1, y: -1 }, 0);
		const stage: ExitStage = {
			dice: dice,
			scene: this.scene,
			camera: this.camera,
			renderer: this.renderer,
			sunDirection: this.getSunDirection(),
			onDark: document.documentElement.getAttribute('data-theme') === 'dark',
			view: { minX: far.x, maxX: near.x, minZ: far.z, maxZ: near.z },
			pixelsPerUnit: PIXELS_PER_UNIT,
			add: add,
			keep: keep,
			setShadow: setShadow,
			getSoftDot: this.getSoftDot,
			getNoise: this.getNoise,
			getEnvironment: this.getEnvironment
		};

		// A die's faces as separate pieces, in a group that stands where the die did
		const breakUp = (die: LeavingDie) => {
			let shards = this.shards.get(die.geometry);
			if (!shards) {
				shards = getShards(die.geometry);
				this.shards.set(die.geometry, shards);
			}

			die.material.side = DoubleSide;
			// A gem only casts a shadow from its far side while it's whole; a piece of one is a sheet, and has to cast from both
			die.material.shadowSide = DoubleSide;
			broken = true;
			const group = add(new Group());
			group.position.copy(die.mesh.position);
			group.quaternion.copy(die.mesh.quaternion);
			group.scale.copy(die.mesh.scale);
			die.mesh.removeFromParent();
			return { group: group, shards: shards, toLocal: die.mesh.quaternion.clone().invert() };
		};

		switch (exit) {
			case 'fade':
				return {
					duration: 0.3,
					update: k => {
						dice.forEach(die => die.material.opacity = 1 - k);
						setShadow(1 - k);
					}
				};
			case 'shrink':
				// They spin down to nothing
				return {
					duration: 0.45,
					update: (k, dt) => {
						dice.forEach(die => {
							die.mesh.scale.setScalar(die.scale * Math.max(1 - easeIn(k), 0.001) * (1 + (0.12 * Math.sin(Math.PI * span(k, 0, 0.35)))));
							die.mesh.rotateOnWorldAxis(UP, dt * (3 + (22 * k)));
						});
						setShadow(1 - k);
					}
				};
			case 'shatter': {
				// Every face flies out from the middle, spinning, and falls as it goes
				const turn = new Quaternion();
				const pieces = dice.flatMap(die => {
					const { group, shards, toLocal } = breakUp(die);
					const down = new Vector3(0, -9, 0).applyQuaternion(toLocal);
					return shards.map(shard => {
						const mesh = add(new Mesh(shard.geometry, die.material), group);
						mesh.position.copy(shard.centre);
						mesh.castShadow = true;
						// A face that's towards the viewer would hardly seem to move if it only flew straight out, so every piece is thrown across the table too
						const angle = Math.random() * Math.PI * 2;
						const across = new Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(1.2 + (Math.random() * 2.2)).applyQuaternion(toLocal);
						return {
							mesh: mesh,
							down: down,
							velocity: shard.normal.clone().multiplyScalar(3.2 + (Math.random() * 2.4)).add(across),
							axis: randomVector().normalize(),
							spin: 5 + (Math.random() * 9)
						};
					});
				});
				return {
					duration: 0.75,
					update: (k, dt) => {
						pieces.forEach(piece => {
							piece.velocity.addScaledVector(piece.down, dt);
							piece.mesh.position.addScaledVector(piece.velocity, dt);
							piece.mesh.quaternion.premultiply(turn.setFromAxisAngle(piece.axis, piece.spin * dt));
						});
						// The pieces are whole for a moment, then fade as they fly
						dice.forEach(die => die.material.opacity = Math.min(1, (1 - k) / 0.55));
						setShadow((1 - k) / 0.55);
						setLights(1 - span(k, 0, 0.1));
						setBroken(span(k, 0, 0.12));
					}
				};
			}
			case 'crack': {
				// It splits in two along a line across it; the halves part and tip over, and then fade
				const halves = dice.flatMap(die => {
					const { group, shards, toLocal } = breakUp(die);
					const angle = Math.random() * Math.PI * 2;
					const across = new Vector3(Math.cos(angle), 0, Math.sin(angle));
					const acrossLocal = across.clone().applyQuaternion(toLocal);
					const hinge = new Vector3().crossVectors(across, UP).applyQuaternion(toLocal).normalize();
					return [ 1, -1 ].map(side => {
						const half = add(new Group(), group);
						shards
							.filter(shard => (shard.centre.dot(acrossLocal) >= 0) === (side === 1))
							.forEach(shard => {
								const mesh = add(new Mesh(shard.geometry, die.material), half);
								mesh.position.copy(shard.centre);
								mesh.castShadow = true;
							});
						return { half: half, away: acrossLocal.clone().multiplyScalar(side), hinge: hinge, side: side, tip: 0.5 + (Math.random() * 0.5) };
					});
				});
				return {
					duration: 1,
					update: k => {
						const apart = easeOut(span(k, 0.08, 0.5));
						halves.forEach(h => {
							// A sharp jolt as it cracks, then the halves fall away from each other
							h.half.position.copy(h.away).multiplyScalar((0.05 * span(k, 0, 0.08)) + (0.55 * apart));
							h.half.quaternion.setFromAxisAngle(h.hinge, -h.side * h.tip * apart);
						});
						dice.forEach(die => die.material.opacity = 1 - span(k, 0.6, 1));
						setShadow(1 - span(k, 0.5, 1));
						setLights(1 - span(k, 0, 0.1));
						setBroken(0.01 + (0.3 * span(k, 0.02, 0.1)));
					}
				};
			}
			case 'smoke':
				return startSmoke(stage);
			case 'melt':
				return startMelt(stage);
			case 'teleport': {
				// It's drawn up into a line of light, which goes with a flash
				const dot = this.getSoftDot();
				const beams = dice.map(die => {
					die.material.emissiveMap = null;
					die.material.emissive.set('#bfe4ff');
					die.material.needsUpdate = true;
					const material = keep(new SpriteMaterial({ map: dot, color: '#dff2ff', transparent: true, opacity: 0, depthWrite: false }));
					const flash = add(new Sprite(material));
					flash.position.copy(die.mesh.position).setY(2);
					return { group: standSquare(stage, die), die: die, flash: flash, material: material };
				});
				return {
					duration: 0.55,
					update: k => {
						const drawn = easeIn(span(k, 0, 0.55));
						const gone = span(k, 0.55, 0.75);
						beams.forEach(beam => {
							beam.group.scale.set(Math.max(1 - (0.95 * drawn), 0.02), 1, (1 + (2.4 * drawn)) * Math.max(1 - gone, 0.001));
							beam.die.material.emissiveIntensity = 2.5 * drawn;
							beam.die.material.opacity = 1 - gone;
							const flare = span(k, 0.45, 1);
							beam.flash.scale.setScalar(0.6 + (4 * easeOut(flare)));
							beam.material.opacity = 0.95 * Math.sin(Math.PI * flare);
						});
						setShadow(1 - span(k, 0, 0.5));
					}
				};
			}
			case 'portal':
				return startPortal(stage);
			case 'mist': {
				// It turns to a mist of specks, which the wind takes
				const clouds = dice.map(die => {
					die.mesh.updateMatrixWorld();
					const corners = die.geometry.getAttribute('position');
					const count = 420;
					const positions = new Float32Array(count * 3);
					const colors = new Float32Array(count * 3);
					const specks = Array.from({ length: count }, (_, n) => {
						// A point somewhere on one of its faces
						const triangle = Math.floor(Math.random() * (corners.count / 3)) * 3;
						const [ a, b, c ] = [ 0, 1, 2 ].map(corner => new Vector3().fromBufferAttribute(corners, triangle + corner));
						let u = Math.random();
						let v = Math.random();
						if (u + v > 1) {
							u = 1 - u;
							v = 1 - v;
						}
						const point = a.addScaledVector(b.sub(a.clone()), u).addScaledVector(c.sub(a.clone().addScaledVector(b, -u)), v).applyMatrix4(die.mesh.matrixWorld);
						point.toArray(positions, n * 3);
						((Math.random() < 0.22) ? die.ink : die.face).toArray(colors, n * 3);
						return {
							velocity: new Vector3(1.5 + (Math.random() * 4.5), (Math.random() - 0.5) * 0.6, -0.3 - (Math.random() * 1.8)),
							// The wind comes from the left, and the side it reaches first goes first
							delay: 0.35 * Math.min(Math.max((point.x - die.mesh.position.x + 0.8) / 1.6, 0), 1) * Math.random()
						};
					});
					const geometry = keep(new BufferGeometry());
					geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
					geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
					const material = keep(new PointsMaterial({ size: 3.2, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false }));
					add(new Points(geometry, material));
					return { die: die, geometry: geometry, material: material, specks: specks };
				});
				return {
					duration: 1.2,
					update: (k, dt) => {
						clouds.forEach(cloud => {
							// The die is there for an instant under the specks, so that it's seen to turn into them
							cloud.die.material.opacity = 1 - span(k, 0, 0.12);
							const position = cloud.geometry.getAttribute('position');
							cloud.specks.forEach((speck, n) => {
								if (k > speck.delay) {
									const gust = 0.4 + (1.6 * span(k, speck.delay, 1));
									position.setXYZ(n, position.getX(n) + (speck.velocity.x * gust * dt), position.getY(n) + (speck.velocity.y * dt), position.getZ(n) + (speck.velocity.z * gust * dt));
								}
							});
							position.needsUpdate = true;
							cloud.material.opacity = 1 - (span(k, 0.35, 1) ** 1.5);
						});
						setShadow(1 - span(k, 0, 0.15));
					}
				};
			}
		}
	};

	// A soft round blur, for smoke and flashes
	private getSoftDot = () => {
		if (!this.softDot) {
			const canvas = document.createElement('canvas');
			canvas.width = 128;
			canvas.height = 128;
			const ctx = canvas.getContext('2d');
			if (ctx) {
				const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
				gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
				gradient.addColorStop(0.45, 'rgba(255, 255, 255, 0.55)');
				gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
				ctx.fillStyle = gradient;
				ctx.fillRect(0, 0, 128, 128);
			}
			this.softDot = new CanvasTexture(canvas);
		}

		return this.softDot;
	};

	// Random values that tile, for whatever is uneven: smoke, fire, the edge of a puddle. Each of its four channels is a pattern of its own
	private getNoise = () => {
		if (!this.noise) {
			const size = 256;
			const data = new Uint8Array(size * size * 4);
			// The same values every time
			const rand = seeded(2718);
			for (let n = 0; n < data.length; ++n) {
				data[n] = Math.floor(rand() * 256);
			}
			this.noise = new DataTexture(data, size, size);
			this.noise.wrapS = RepeatWrapping;
			this.noise.wrapT = RepeatWrapping;
			this.noise.magFilter = LinearFilter;
			this.noise.minFilter = LinearMipmapLinearFilter;
			this.noise.generateMipmaps = true;
			this.noise.needsUpdate = true;
		}

		return this.noise;
	};

	// Has the dice (which have come to rest) mark their result. A top result is a flash of light and a small swell;
	// a critical hit turns the numbers gold and leaves them lit, with a bigger swell and a ring of gold spreading from each die.
	// `motion` is how much of that moves: all of it at 'full', only the light at 'subtle', and at 'off' a critical hit's gold is simply there
	flourish = (kind: DiceFlourish | null, motion: 'off' | 'subtle' | 'full') => {
		this.endFlourish();
		if (!kind || !this.settled || (this.dice.length === 0)) {
			return;
		}
		if ((kind === 'high') && (motion === 'off')) {
			return;
		}

		this.flourishing = kind;
		this.dice.forEach(die => {
			die.style = getFlourishStyle(die.plain, kind);
			die.mesh.material = this.getMaterial(die.track.definition, die.style);
		});

		const crit = kind === 'crit';
		const peak = crit ? 1.6 : 0.4;
		const rest = crit ? 0.45 : 0;
		if (motion === 'off') {
			this.setGlow(rest);
			this.render();
			return;
		}

		const full = motion === 'full';
		if (crit && full) {
			if (!this.ringGeometry) {
				this.ringGeometry = new RingGeometry(0.92, 1.12, 64);
			}
			this.rings = this.dice.map(die => {
				const ring = new Mesh(this.ringGeometry!, new MeshBasicMaterial({ color: CRIT_GOLD, transparent: true, opacity: 0, depthWrite: false }));
				ring.rotation.x = -Math.PI / 2;
				ring.position.set(die.mesh.position.x, 0.03, die.mesh.position.z);
				this.scene.add(ring);
				return ring;
			});
		}

		const duration = crit ? 0.9 : 0.6;
		const swell = full ? (crit ? 0.14 : 0.07) : 0;
		// As when dice leave, the clock starts after the first drawing
		let start: number | null = null;
		const step = (now: number, opening = false) => {
			if (!opening && (start === null)) {
				start = now;
			}
			const time = (start === null) ? 0 : Math.max(now - start, 0) / 1000;
			const k = Math.min(time / duration, 1);

			// The light comes up quickly and dies back to where it stays
			this.setGlow(Math.min(time / 0.08, 1) * (rest + ((peak - rest) * ((1 - k) ** 2))));
			const scale = 1 + (swell * Math.sin(Math.PI * Math.min(time / 0.36, 1)));
			this.dice.forEach(die => die.mesh.scale.setScalar(scale));
			this.rings.forEach(ring => {
				ring.scale.setScalar(1 + (2.2 * (1 - ((1 - k) ** 3))));
				ring.material.opacity = 0.75 * (1 - k);
			});
			this.render();

			if (k < 1) {
				this.flourishFrameID = requestAnimationFrame(step);
			} else {
				this.flourishFrameID = 0;
				this.removeRings();
				if (!crit) {
					this.endFlourish();
				}
				this.render();
			}
		};
		step(performance.now(), true);
	};

	// What the dice that are in the air will show when they come to rest; nothing if there are none in the air
	getValuesInTheAir = () => {
		return (this.simulation !== null) && !this.settled ? this.simulation.tracks.map(t => t.result.value) : null;
	};

	// Brings dice that are in the air straight to rest
	finish = () => {
		if (this.simulation && !this.settled) {
			// Not a time worked out from how long the throw lasts: sums like that can come out a hair short, and the dice would be in the air for one frame more
			this.startTime = -Infinity;
			this.stopEffects();
		}
	};

	// Whether there's a die at a point on the screen
	hasDieAt = (clientX: number, clientY: number) => {
		return (this.dice.length > 0) && (this.getDieAt(clientX, clientY) !== -1);
	};

	dispose = () => {
		cancelAnimationFrame(this.frameID);
		this.onSettled = null;
		this.onReroll = null;
		this.onLand = null;
		this.effects.dispose();
		this.sound.dispose();
		this.endLeave();
		this.endFlourish();
		this.ringGeometry?.dispose();
		this.shards.forEach(shards => shards.forEach(shard => shard.geometry.dispose()));
		this.softDot?.dispose();
		this.noise?.dispose();
		this.spentLights.forEach(light => light.dispose());
		this.spentLights = [];
		this.resizeObserver.disconnect();
		window.removeEventListener('pointermove', this.onPointerMove);
		window.removeEventListener('click', this.onClick, true);

		this.dice.forEach(die => die.light?.dispose());
		this.geometries.forEach(g => g.dispose());
		this.cuts.forEach(cut => cut.geometry.dispose());
		this.environment?.dispose();
		this.materials.forEach(m => {
			m.map?.dispose();
			m.emissiveMap?.dispose();
			m.roughnessMap?.dispose();
			m.dispose();
		});
		this.floor.geometry.dispose();
		this.floor.material.dispose();

		this.renderer.dispose();
		this.renderer.forceContextLoss();
		this.renderer.domElement.remove();
	};

	// Plays the current simulation from the start
	private play = () => {
		const simulation = this.simulation;
		if (!simulation) {
			return;
		}

		cancelAnimationFrame(this.frameID);
		this.settled = false;

		const now = performance.now();
		// Dice that aren't shown being thrown are at rest from the first frame
		this.startTime = this.animate ? now : -Infinity;
		this.stopEffects();
		if (this.animate && this.hasEffects) {
			this.effects.start(simulation, this.dice.map(die => die.plain), this.look, this.onDark);
		}
		if (this.animate && this.hasSound) {
			this.sound.play(simulation.bounces, this.look, bounce => new Vector3(bounce.x, bounce.y, bounce.z).project(this.camera).x);
		}
		this.frame(now);
	};

	private frame = (now: number) => {
		const simulation = this.simulation;
		if (!simulation) {
			return;
		}

		const time = (now - this.startTime) / 1000;
		this.dice.forEach(die => {
			const pose = DiceLogic.getPose(simulation, die.track, time);
			die.mesh.position.copy(pose.position);
			die.mesh.quaternion.copy(pose.quaternion);
			// Thrown from a point, the dice grow out of it as they leave
			die.mesh.scale.setScalar(this.thrownFrom && this.animate ? Math.min(1, 0.25 + (Math.max(time, 0) * 5)) : 1);
		});

		this.effects.update(time).forEach(bounce => {
			if ((bounce.against === 'table') && (getBounceStrength(bounce) >= MIN_SEEN)) {
				const rect = this.renderer.domElement.getBoundingClientRect();
				const view = new Vector3(bounce.x, bounce.y, bounce.z).project(this.camera);
				this.onLand?.(rect.left + (((view.x + 1) / 2) * rect.width), rect.top + (((1 - view.y) / 2) * rect.height), getBounceStrength(bounce));
			}
		});

		this.render();

		if (time < simulation.duration) {
			this.frameID = requestAnimationFrame(this.frame);
		} else {
			this.frameID = 0;
			this.settled = true;
			this.onSettled?.(simulation.tracks.map(t => t.result.value));

			// The pointer may already be over a die
			this.updateHover();
		}
	};

	private stopEffects = () => {
		this.effects.clear();
		this.sound.stop();
	};

	private setGlow = (level: number) => {
		this.glowLevel = level;
		this.dice.forEach(die => this.setGlowOf(die.mesh.material as MeshPhysicalMaterial, die.style, die.style.glow ? level : 0));
	};

	// A die gives off light by glowing. A gemstone that's to give off light from all of itself blazes instead: there's more of the light that's seen inside it
	private setGlowOf = (material: MeshPhysicalMaterial, style: DieStyle, level: number) => {
		if ((material instanceof GemMaterial) && (style.glow?.from === 'die')) {
			material.setFlash(level);
			material.emissiveIntensity = 0;
		} else {
			material.emissiveIntensity = level;
		}
	};

	// Takes the dice on the table out of the scene (it doesn't draw)
	private removeDice = () => {
		this.dice.forEach(die => {
			this.scene.remove(die.mesh);
			if (die.light) {
				this.scene.remove(die.light);
				this.spentLights.push(die.light);
			}
		});
		this.dice = [];
	};

	// Removes dice that are on their way out, at once (it doesn't draw)
	private endLeave = () => {
		cancelAnimationFrame(this.leaveFrameID);
		this.leaveFrameID = 0;
		this.leaving?.remove();
		this.leaving = null;
	};

	private removeRings = () => {
		this.rings.forEach(ring => {
			this.scene.remove(ring);
			ring.material.dispose();
		});
		this.rings = [];
	};

	// Puts the dice back as they were before they marked a result (it doesn't draw them)
	private endFlourish = () => {
		cancelAnimationFrame(this.flourishFrameID);
		this.flourishFrameID = 0;
		this.removeRings();
		if (this.flourishing) {
			this.flourishing = null;
			this.glowLevel = 0;
			this.dice.forEach((die, n) => {
				die.style = die.plain;
				const style = (n === this.hovered) ? this.getHighlightStyle(die.style) : die.style;
				die.mesh.material = this.getMaterial(die.track.definition, style);
				die.mesh.scale.setScalar(1);
			});
		}
	};

	private canReroll = () => {
		return this.settled && (this.onReroll !== null);
	};

	// The index of the die at a point on the screen, or -1
	private getDieAt = (clientX: number, clientY: number) => {
		const rect = this.renderer.domElement.getBoundingClientRect();
		const pointer = new Vector2(
			(((clientX - rect.left) / rect.width) * 2) - 1,
			1 - (((clientY - rect.top) / rect.height) * 2)
		);

		this.raycaster.setFromCamera(pointer, this.camera);
		const [ hit ] = this.raycaster.intersectObjects(this.dice.map(d => d.mesh), false);
		return hit ? this.dice.findIndex(d => d.mesh === hit.object) : -1;
	};

	// A die's style when its edges are picked out in the accent colour. On a gemstone it's a paler tint of that colour, which stands out against a stone of any colour (a blue one too)
	private getHighlightStyle = (style: DieStyle): DieStyle => {
		const rim = style.gem ? toColor(this.accent).lerp(new Color('#ffffff'), 0.4).getStyle() : this.accent;
		return { ...style, name: `${style.name}-highlight`, rim: rim };
	};

	// A die that can be clicked to reroll it has its edges picked out in the accent colour
	private setHovered = (index: number) => {
		if (index === this.hovered) {
			return false;
		}

		const set = (n: number, highlight: boolean) => {
			const die = this.dice[n];
			if (die) {
				const style = highlight ? this.getHighlightStyle(die.style) : die.style;
				const material = this.getMaterial(die.track.definition, style);
				this.setGlowOf(material, style, style.glow ? this.glowLevel : 0);
				die.mesh.material = material;
			}
		};

		set(this.hovered, false);
		set(index, true);
		this.hovered = index;
		return true;
	};

	private updateHover = () => {
		const index = (this.pointer && this.canReroll()) ? this.getDieAt(this.pointer.x, this.pointer.y) : -1;
		if ((index !== -1) || (this.hovered !== -1)) {
			document.body.style.cursor = (index !== -1) ? 'pointer' : '';
		}
		if (this.setHovered(index)) {
			this.render();
		}
	};

	private onPointerMove = (event: PointerEvent) => {
		this.pointer = { x: event.clientX, y: event.clientY };
		if (this.dice.length > 0) {
			this.updateHover();
		}
	};

	private onClick = (event: MouseEvent) => {
		if (!this.simulation || !this.canReroll()) {
			return;
		}

		const index = this.getDieAt(event.clientX, event.clientY);
		if (index === -1) {
			return;
		}

		// The click was for the die, not for whatever it's lying on
		event.stopPropagation();
		event.preventDefault();

		this.reroll(index);
	};

	private render = () => {
		this.renderer.render(this.scene, this.camera);

		// Lights from gemstones that have gone are only thrown away once the next dice have been drawn.
		// What draws them is built the first time it's needed and thrown away with the last light that uses it: this way the next gemstones' lights take it over, and the start of their throw isn't held up building it again
		if ((this.spentLights.length > 0) && (this.dice.length > 0)) {
			this.spentLights.forEach(light => light.dispose());
			this.spentLights = [];
		}
	};

	private resize = () => {
		const width = this.container.clientWidth;
		const height = this.container.clientHeight;
		if ((width === 0) || (height === 0)) {
			return;
		}

		this.renderer.setSize(width, height, false);
		this.fitCamera();
		this.render();
	};

	// The dice are the same size on screen however big the container is: a bigger one shows more of the table
	private fitCamera = () => {
		const width = this.container.clientWidth || 460;
		const height = this.container.clientHeight || 200;

		const halfWidth = width / (2 * PIXELS_PER_UNIT);
		const halfHeight = height / (2 * PIXELS_PER_UNIT);
		this.camera.left = -halfWidth;
		this.camera.right = halfWidth;
		this.camera.top = halfHeight;
		this.camera.bottom = -halfHeight;

		// Shadows are cast across all of the table that's in view
		const reach = Math.hypot(halfWidth, halfHeight) + 3;
		// The same direction as before, from far enough away to be above all of it
		this.sun.position.set(-10, 30, 13.3);
		this.sun.shadow.camera.left = -reach;
		this.sun.shadow.camera.right = reach;
		this.sun.shadow.camera.top = reach;
		this.sun.shadow.camera.bottom = -reach;
		this.sun.shadow.camera.updateProjectionMatrix();

		this.camera.position.copy(LOOK_AT).addScaledVector(CAMERA_DIRECTION, CAMERA_DISTANCE);
		// The far side of the table is at the top of the view (which still holds when looking straight down)
		this.camera.up.set(0, 0, -1);
		this.camera.lookAt(LOOK_AT);
		this.camera.updateProjectionMatrix();
		this.camera.updateMatrixWorld();
	};

	// A point on the screen (in client coordinates) as a point in the view, which runs from -1 to 1 each way
	private toView = (clientX: number, clientY: number) => {
		const rect = this.renderer.domElement.getBoundingClientRect();
		return {
			x: (((clientX - rect.left) / rect.width) * 2) - 1,
			y: 1 - (((clientY - rect.top) / rect.height) * 2)
		};
	};

	// Where the line of sight through a point in the view reaches the given height above the table
	private toTable = (view: { x: number, y: number }, height: number) => {
		const origin = new Vector3(view.x, view.y, -1).unproject(this.camera);
		const direction = new Vector3(view.x, view.y, 1).unproject(this.camera).sub(origin).normalize();
		return origin.addScaledVector(direction, (height - origin.y) / direction.y);
	};

	// The dice are kept to whatever part of the table shows through the area they were thrown into (or all that the camera can see)
	private getTrayBounds = (): TrayBounds => {
		const topLeft = this.area ? this.toView(this.area.left, this.area.top) : { x: -1, y: 1 };
		const bottomRight = this.area ? this.toView(this.area.left + this.area.width, this.area.top + this.area.height) : { x: 1, y: -1 };
		const corner = (x: number, y: number, height: number) => this.toTable({ x: x, y: y }, height);

		// Which height is the tighter fit depends on which way the edge of the view leans, so check both
		const heights = [ 0, DIE_TOP_HEIGHT ];
		const left = heights.flatMap(h => [ corner(topLeft.x, bottomRight.y, h).x, corner(topLeft.x, topLeft.y, h).x ]);
		const right = heights.flatMap(h => [ corner(bottomRight.x, bottomRight.y, h).x, corner(bottomRight.x, topLeft.y, h).x ]);
		const far = heights.map(h => corner(0, topLeft.y, h).z);
		const near = heights.map(h => corner(0, bottomRight.y, h).z);

		return {
			minX: Math.max(...left) + WALL_MARGIN,
			maxX: Math.min(...right) - WALL_MARGIN,
			minZ: Math.max(...far) + WALL_MARGIN,
			maxZ: Math.min(...near) - WALL_MARGIN
		};
	};

	// The way the sun lies from the table
	private getSunDirection = () => this.sun.position.clone().sub(this.sun.target.position).normalize();

	private getCut = (definition: DieDefinition) => {
		let cut = this.cuts.get(definition.type);
		if (!cut) {
			cut = cutGem(definition);
			this.cuts.set(definition.type, cut);
		}

		return cut;
	};

	// Each scene has its own copy, so disposing one scene can't affect another
	private getGeometry = (definition: DieDefinition, style: DieStyle) => {
		if (style.gem) {
			return this.getCut(definition).geometry;
		}

		let geometry = this.geometries.get(definition.type);
		if (!geometry) {
			geometry = definition.geometry.clone();
			this.geometries.set(definition.type, geometry);
		}

		return geometry;
	};

	private getEnvironment = () => {
		if (!this.environment) {
			const generator = new PMREMGenerator(this.renderer);
			const room = new RoomEnvironment();
			this.environment = generator.fromScene(room, 0.04).texture;
			room.dispose();
			generator.dispose();
		}

		return this.environment;
	};

	// A gemstone shows the page it lies on through itself, so it has one material for a light page and another for a dark one
	private getMaterialKey = (definition: DieDefinition, style: DieStyle) => `${definition.type}-${style.name}${(style.gem && this.onDark) ? '-on-dark' : ''}`;

	private getMaterial = (definition: DieDefinition, style: DieStyle) => {
		const key = this.getMaterialKey(definition, style);
		let material = this.materials.get(key);
		if (!material) {
			const texture = new CanvasTexture(drawAtlas(definition, style));
			texture.colorSpace = SRGBColorSpace;
			texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();

			const surface = style.surface || PLASTIC;
			// On a screen with big pixels a gemstone takes more care over what's seen inside it
			material = style.gem ?
				new GemMaterial(this.getCut(definition), style.gem, new Color(this.onDark ? PAGE_ON_DARK : PAGE), this.getSunDirection(), this.renderer.getPixelRatio() < 1.5)
				:
				new MeshPhysicalMaterial();
			material.setValues({
				map: texture,
				roughness: surface.roughness,
				metalness: surface.metalness,
				clearcoat: surface.clearcoat,
				clearcoatRoughness: surface.clearcoatRoughness
			});

			if ((surface.inkRoughness !== undefined) || (surface.inkMetalness !== undefined)) {
				// The numbers and edges are of something other than the die: one picture gives how rough (its green) and how much metal (its blue) each part is.
				// On a gemstone they're paint on the stone, and the picture gives where there's paint too (its red); its edges are bare stone unless they've been given a colour
				const part = (roughness: number, metalness: number, paint = false) => `rgb(${paint ? 255 : 0}, ${Math.round(roughness * 255)}, ${Math.round(metalness * 255)})`;
				const ink = part(surface.inkRoughness ?? surface.roughness, surface.inkMetalness ?? surface.metalness, !!style.gem);
				const parts = new CanvasTexture(drawAtlas(definition, { name: 'parts', face: part(surface.roughness, surface.metalness), ink: ink, rim: (style.rim === 'transparent') ? style.rim : ink }));
				parts.anisotropy = texture.anisotropy;
				material.roughnessMap = parts;
				material.metalnessMap = parts;
				material.roughness = 1;
				material.metalness = 1;
			}

			if (surface.reflection) {
				material.envMap = this.getEnvironment();
				material.envMapIntensity = surface.reflection;
			}

			if (surface.seeThrough) {
				material.transparent = true;
			}

			if (style.glow) {
				material.emissive.set(style.glow.color);
				material.emissiveIntensity = 0;
				if (style.glow.from === 'ink') {
					// Only the numbers and the edges give off light
					const lit = new CanvasTexture(drawAtlas(definition, { name: 'lit', face: '#000000', ink: '#ffffff', rim: 'rgba(255, 255, 255, 0.6)' }));
					lit.colorSpace = SRGBColorSpace;
					lit.anisotropy = texture.anisotropy;
					material.emissiveMap = lit;
				}
			}
			this.materials.set(key, material);
		}

		return material;
	};
}
