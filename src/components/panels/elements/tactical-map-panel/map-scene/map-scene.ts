import { BASE_COLORS, BASE_RADIUS, StandeeCard, createBase, cutCard, drawNameCard, loadImage } from '@/components/panels/monster-standee/standee-maker';
import { Box3, BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, EdgesGeometry, Group, HemisphereLight, LineBasicMaterial, LineSegments, MOUSE, Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhysicalMaterial, Object3D, PCFShadowMap, PMREMGenerator, PerspectiveCamera, Plane, PlaneGeometry, Raycaster, RingGeometry, SRGBColorSpace, Scene, ShadowMaterial, Shape, ShapeGeometry, TOUCH, Texture, Vector2, Vector3, WebGLRenderer } from 'three';
import { GridOffset, extendGridPath } from '@/hooks/use-grid-drag';
import { LightFromLevel, TacticalMapLogic } from '@/logic/tactical-map-logic';
import { MapBoundaries, MapWall, MapWallTexture, TacticalMap } from '@/models/tactical-map';
import { MapCanvasRenderer } from '@/components/panels/elements/tactical-map-panel/map-canvas/map-canvas-renderer';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ShapeBuilder } from '@/components/panels/elements/tactical-map-panel/map-scene/scene-shapes';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { createFurniture } from '@/components/panels/elements/tactical-map-panel/map-scene/scene-furniture';
import { createWalls } from '@/components/panels/elements/tactical-map-panel/map-scene/scene-walls';
import { getMotion } from '@/utils/motion';

// A mini, as the scene needs to know it: where it stands, and what its standee looks like
export interface SceneMini {
	id: string;
	// The square its top left corner is on, and how many squares it takes up each way
	x: number;
	y: number;
	footprint: number;
	// How many squares above the floor it is
	elevation: number;
	// How big it is, in squares: creatures that take up one square aren't all as tall
	scale: number;
	name: string;
	picture?: string;
	// A monster's role is the colour of its base (and of its card, if it has no picture)
	role: MonsterRoleType;
	// Its group in the encounter, as a CSS colour: a ring on the floor round it
	groupColor?: string;
	selected: boolean;
	// Marked as a target of an ability that's being used
	targeted: boolean;
	acting: boolean;
	defeated: boolean;
	// Hidden, or yet to arrive: shown faintly
	faint: boolean;
	// Whether it can be picked up and moved
	draggable: boolean;
	// Small labels shown over it: how far it's moved, its conditions, how high it is
	badges: { text: string, kind: string }[];
	// How much Stamina it has, if that's known: when it loses some, how much lifts off it
	stamina: { current: number, max: number } | null;
	// It's on the level below the one being looked at (so its elevation is less than nothing): it's only there to be seen
	below?: boolean;
}

// The level under the one being looked at, which shows through the gaps in its floor: this many squares down
export interface SceneLevelBelow {
	map: TacticalMap;
	depth: number;
	otherLights: LightFromLevel[];
}

// An overlay: a patch of colour lying on the floor
export interface SceneZone {
	id: string;
	x: number;
	y: number;
	width: number;
	height: number;
	corners: 'square' | 'rounded' | 'circle';
	// As it's kept on the map: red, green and blue (and perhaps how solid it is) in hex
	color: string;
}

// One end of stairs or a ladder that leads to another level, with a badge that shows that level
export interface SceneLink {
	id: string;
	x: number;
	y: number;
	width: number;
	height: number;
	// It's the far end: where the stairs (which are drawn on the other level) come out
	landing: boolean;
	level: number;
	label: string;
	title: string;
}

// Someone has pinged a square: a pulse there for a few seconds, with who it was
export interface ScenePing {
	id: string;
	x: number;
	y: number;
	color: string;
	label: string;
	// (A ping on another level is fainter)
	faint: boolean;
}

// What someone is measuring from a mini: the squares of the route (if there is one), where it ends, and how far that is
export interface SceneMeasure {
	id: string;
	// A CSS colour (missing, for this person's own, is the accent colour)
	color?: string;
	// How many squares across the mini is, which is how big each of these squares is
	size: number;
	path: { x: number, y: number }[];
	end: { x: number, y: number };
	label: string;
	// There's no way there
	unreachable: boolean;
}

// What's covered over: squares under fog, and squares that whoever is being looked through can't see (none, if it's nobody).
// If it's hidden (as it is from players) nothing of what's there is shown; otherwise it's only dimmed (as it is for the director)
export interface SceneCover {
	fog: { x: number, y: number }[];
	unseen: { x: number, y: number }[];
	hidden: boolean;
}

// Something on the map that can be clicked on to select it, while the map is being edited: the space it takes up, as boxes
// (in squares of the map, from one height above the floor to another)
export interface ScenePickable {
	id: string;
	boxes: { x1: number, y1: number, x2: number, y2: number, bottom: number, top: number }[];
	selected: boolean;
	// It's outlined even when it isn't selected, because there's nothing of it standing there to click on (a light, say)
	marked: boolean;
}

export interface MapSceneEvents {
	onClickMini: (id: string) => void;
	// One of the things that can be selected was clicked
	onClickItem: (id: string) => void;
	onDoubleClickMini: (id: string) => void;
	// The path is every square the mini was dragged over, relative to where it started; free is whether Shift was held
	onMoveMini: (id: string, dx: number, dy: number, path: GridOffset[], free: boolean) => void;
	onClickGround: () => void;
	// The pointer is over this mini (or has left it), and where on the screen it is
	onHoverMini: (id: string | null, clientX: number, clientY: number) => void;
	// The pointer is over this square of the map (or has left the map)
	onHoverSquare: (square: { x: number, y: number } | null) => void;
	// A long press on a square
	onPressSquare: (x: number, y: number) => void;
	// The camera has been turned: how far round the map it's looking from, in degrees (as a flat map turned that far clockwise would be seen)
	onTurn: (degrees: number) => void;
	// The badge on stairs or a ladder was clicked: show the level it leads to
	onClickLink: (level: number) => void;
}

// The scene is measured in squares: a square is one unit across, the floor is at height 0, and map y runs along the scene's z axis

// The most pixels across a painted square, and across the whole painting of the map
const MAX_SQUARE_PIXELS = 48;
const MAX_PAINTING_PIXELS = 3072;
// How many pixels to a square the map's light is painted at (it's soft, so it needn't be many)
const LIGHT_PIXELS = 12;
// How bright the level below is, beside this one
const BELOW_DIM = 0.69;
// How often (in milliseconds) lights that flicker are painted again, as on the flat map
const FLICKER_MS = 80;
// A ping's rings: how long each takes to spread (in seconds), how many times, and how far the second is behind the first
const PING_PULSE = 1.2;
const PING_PULSES = 3;
const PING_LAG = 0.4;

// A standee is two units tall as it's made, and a square is one unit (as on the muster table)
const STANDEE_SCALE = 0.5;
const ACCENT = 0x3f79c4;
const ACCENT_LIGHT = ACCENT;
const ACTING = 0xf2c94c;
const TARGETED = 0xd0453a;
const COVER = 0x0a0a0e;
// How solid a mini is that's hidden or yet to arrive
const FAINT = 0.35;

// How far the pointer can wander while still counting as a click, in pixels, and how soon a second click makes a double click, in milliseconds
const CLICK_SLOP = 5;
const DOUBLE_CLICK_MS = 350;
// How long a press on a square has to be held to count as a long press, in milliseconds
const LONG_PRESS_MS = 500;

interface Standee {
	mini: SceneMini;
	group: Group;
	// The standee itself (its card in its base), which turns to face the camera
	figure: Group;
	card: Mesh | null;
	cardKey: string;
	disc: Mesh;
	ring: Mesh<RingGeometry, MeshBasicMaterial>;
	stem: Mesh<CylinderGeometry, MeshBasicMaterial> | null;
	// Its badges, drawn over the picture of the scene
	badges: HTMLDivElement;
	badgesKey: string;
	// How tall its card is, once it has one
	height: number;
	// Where it's heading: it slides there rather than jumping
	target: Vector3;
}

interface Drag {
	id: string;
	pointerID: number;
	// Where on the ground the pointer took hold of it
	from: Vector3;
	path: GridOffset[];
}

/**
 * A tactical map as a 3D scene: its floor painted as it is on the flat map, its walls standing up, and its minis as standees.
 * It's looked at through a camera that can be moved around, turned and zoomed; minis are picked up and moved by casting the pointer onto the floor.
 */
export class MapScene {
	private readonly host: HTMLElement;
	private readonly events: MapSceneEvents;
	private readonly renderer: WebGLRenderer;
	private readonly scene = new Scene();
	private readonly camera = new PerspectiveCamera(40, 1, 0.1, 2000);
	private readonly controls: OrbitControls;
	private readonly raycaster = new Raycaster();
	private readonly resizeObserver: ResizeObserver;

	private readonly mapGroup = new Group();
	// What stands on the map, and what covers it over: made again when what's covered changes, which the floor isn't
	private readonly standingGroup = new Group();
	private level: { map: TacticalMap, display: TacticalMapDisplayType, painting: Texture } | null = null;
	private cover: SceneCover = { fog: [], unseen: [], hidden: false };
	private readonly sun = new DirectionalLight(0xffffff, 0.9);
	// How brightly lit each part of the map is (see lightUp): what stands on the map is darkened to match
	private readonly lightUniforms = { sceneLight: { value: null as Texture | null }, sceneSize: { value: new Vector2(1, 1) } };
	// The same for the level below, if it's there to be seen
	private readonly belowLightUniforms = { sceneLight: { value: null as Texture | null }, sceneSize: this.lightUniforms.sceneSize };
	private readonly belowFloorUniforms = { sceneFloor: { value: null as Texture | null }, sceneSize: this.lightUniforms.sceneSize };
	// The floor as painted, for knowing where there's floor for shadows to fall on
	private readonly floorUniforms = { sceneFloor: { value: null as Texture | null }, sceneSize: this.lightUniforms.sceneSize };
	private readonly miniGroup = new Group();
	private readonly pathGroup = new Group();
	// What can be clicked on to select it (in place of the minis), if the map is being edited, and how it's shown
	private pickables: ScenePickable[] | null = null;
	private readonly pickGroup = new Group();
	private readonly measureGroup = new Group();
	private readonly pingGroup = new Group();
	// What stands on the level below
	private readonly belowGroup = new Group();
	private readonly zoneGroup = new Group();
	private readonly linkGroup = new Group();
	// The rings that spread out across the floor from each ping, and when each ping began
	private readonly pingRings = new Map<string, { rings: Mesh[], began: number }>();
	// Labels are drawn over the picture of the scene, each kept at its place on the map
	private readonly overlay = document.createElement('div');
	private readonly tags = new Map<string, { element: HTMLDivElement, at: Vector3 }>();
	private hover: { miniID: string | null, square: string | null } = { miniID: null, square: null };
	private longPress = 0;
	private readonly standees = new Map<string, Standee>();
	// The same paper standees as on the muster table: a card cut out round each picture, standing in a plastic base
	private readonly base = createBase();
	private readonly baseMaterials = new Map<string, Material>();
	private readonly cards = new Map<string, Promise<StandeeCard>>();
	private readonly made: (BufferGeometry | Material | Texture)[] = [ ...this.base.made ];

	private bounds: MapBoundaries = { minX: 0, minY: 0, minZ: 0, maxX: 15, maxY: 15, maxZ: 0 };
	private hasMap = false;
	private frame = 0;
	private losses = 0;
	// What's on the map as it was last given, to be placed again if the map's corner moves
	private zones: SceneZone[] = [];
	private links: SceneLink[] = [];
	private measures: SceneMeasure[] = [];
	private pings: ScenePing[] = [];
	private turn = 0;
	private readonly slotMaterialBelow: Material;
	// For lights that flicker: what paints the floor, and how brightly lit the map is, again and again (and when they last did)
	private floorPainter: MapCanvasRenderer | null = null;
	private lightPainter: MapCanvasRenderer | null = null;
	private flickerStarted = performance.now();
	private flickered = 0;
	private dirty = true;
	private disposed = false;
	private drag: Drag | null = null;
	private press: { x: number, y: number, miniID: string | null } | null = null;
	private lastClick: { id: string, at: number } | null = null;

	constructor(host: HTMLElement, events: MapSceneEvents) {
		this.host = host;
		this.events = events;

		this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
		this.renderer.domElement.className = 'map-scene-canvas';
		host.appendChild(this.renderer.domElement);

		// The standees are lit as they are on the muster table
		const generator = new PMREMGenerator(this.renderer);
		const room = new RoomEnvironment();
		const environment = generator.fromScene(room, 0.04).texture;
		room.dispose();
		generator.dispose();
		this.made.push(environment);
		this.scene.environment = environment;
		this.scene.environmentIntensity = 0.5;

		// Until there's a map, everything is fully lit
		const white = document.createElement('canvas');
		white.width = 1;
		white.height = 1;
		const context = white.getContext('2d');
		if (context) {
			context.fillStyle = 'white';
			context.fillRect(0, 0, 1, 1);
		}
		this.lightUniforms.sceneLight.value = new CanvasTexture(white);
		this.lightUp(this.base.slotMaterial);
		this.slotMaterialBelow = this.lightUp(this.base.slotMaterial.clone(), true);
		this.made.push(this.slotMaterialBelow);

		// Shadows fall one way, as if from a high light off to one side, whatever lights the map has
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = PCFShadowMap;
		this.scene.add(new HemisphereLight(0xffffff, 0x444444, 1.0));
		this.sun.castShadow = true;
		this.sun.shadow.mapSize.set(4096, 4096);
		this.sun.shadow.bias = -0.0005;
		this.sun.shadow.normalBias = 0.03;
		this.scene.add(this.sun, this.sun.target);
		this.scene.add(this.mapGroup, this.belowGroup, this.zoneGroup, this.linkGroup, this.standingGroup, this.pathGroup, this.pickGroup, this.measureGroup, this.pingGroup, this.miniGroup);

		// These are listened for before the camera's controls are, so that taking hold of a mini can stop the camera moving too
		const el = this.renderer.domElement;
		el.addEventListener('pointerdown', this.onPointerDown);
		el.addEventListener('pointermove', this.onPointerMove);
		el.addEventListener('pointerup', this.onPointerUp);
		el.addEventListener('pointercancel', this.onPointerCancel);
		el.addEventListener('pointerleave', this.onPointerLeave);
		el.addEventListener('contextmenu', this.onContextMenu);
		window.addEventListener('keydown', this.onKeyDown);

		// Dragging moves across the map, as on any map; the other button (or two fingers) turns it, and the wheel zooms
		this.controls = new OrbitControls(this.camera, el);
		this.controls.mouseButtons = { LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE };
		this.controls.touches = { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_ROTATE };
		this.controls.screenSpacePanning = false;
		this.controls.zoomToCursor = true;
		this.controls.maxPolarAngle = (80 * Math.PI) / 180;
		this.controls.minDistance = 3;
		this.controls.addEventListener('change', this.onCameraChange);

		this.overlay.className = 'map-scene-overlay';
		host.appendChild(this.overlay);

		this.resizeObserver = new ResizeObserver(this.resize);
		this.resizeObserver.observe(host);
		this.resize();
		this.frame = window.requestAnimationFrame(this.tick);
	}

	dispose = () => {
		this.disposed = true;
		// (Whatever was being pointed at isn't any more)
		if (this.hover.miniID) {
			this.events.onHoverMini(null, 0, 0);
		}
		if (this.hover.square) {
			this.events.onHoverSquare(null);
		}
		window.cancelAnimationFrame(this.frame);
		this.resizeObserver.disconnect();
		const el = this.renderer.domElement;
		el.removeEventListener('pointerdown', this.onPointerDown);
		el.removeEventListener('pointermove', this.onPointerMove);
		el.removeEventListener('pointerup', this.onPointerUp);
		el.removeEventListener('pointercancel', this.onPointerCancel);
		el.removeEventListener('pointerleave', this.onPointerLeave);
		window.clearTimeout(this.longPress);
		this.overlay.remove();
		this.clearGroup(this.measureGroup);
		this.clearGroup(this.pingGroup);
		this.clearGroup(this.zoneGroup);
		this.clearGroup(this.linkGroup);
		this.clearGroup(this.belowGroup);
		this.belowLightUniforms.sceneLight.value?.dispose();
		el.removeEventListener('contextmenu', this.onContextMenu);
		window.removeEventListener('keydown', this.onKeyDown);
		this.controls.dispose();
		this.clearGroup(this.mapGroup);
		this.clearGroup(this.standingGroup);
		this.level?.painting.dispose();
		this.lightUniforms.sceneLight.value?.dispose();
		this.clearGroup(this.pathGroup);
		this.clearGroup(this.pickGroup);
		this.standees.forEach(s => this.removeStandee(s));
		this.standees.clear();
		this.made.forEach(thing => thing.dispose());
		this.cards.forEach(card => card.then(c => c.made.forEach(thing => thing.dispose()), () => null));
		this.sun.shadow.dispose();
		this.renderer.dispose();
		// (So that the browser can give its 3D context to the next scene straight away)
		this.renderer.forceContextLoss();
		el.remove();
	};

	// #region Camera

	private resize = () => {
		const width = Math.max(1, this.host.clientWidth);
		const height = Math.max(1, this.host.clientHeight);
		this.renderer.setSize(width, height);
		this.camera.aspect = width / height;
		this.camera.updateProjectionMatrix();
		this.invalidate();
	};

	// Looks at the whole map from the south, from above and to one side of it
	resetCamera = () => {
		const width = 1 + this.bounds.maxX - this.bounds.minX;
		const depth = 1 + this.bounds.maxY - this.bounds.minY;
		const radius = Math.hypot(width, depth) / 2;
		// (From further back in a narrow space, so that the map's whole width is in view)
		const distance = (radius / Math.sin((this.camera.fov * Math.PI) / 360)) * 0.45 * Math.max(1, 1.8 / (this.camera.aspect || 1.8));
		const polar = (50 * Math.PI) / 180;
		this.controls.target.set(width / 2, 0, depth / 2);
		this.camera.position.set(width / 2, distance * Math.cos(polar), (depth / 2) + (distance * Math.sin(polar)));
		this.setCameraLimits();
		this.controls.update();
		this.invalidate();
	};

	// How far back the camera can go, and how far it sees: enough for the whole map
	private setCameraLimits = () => {
		const radius = Math.hypot(1 + this.bounds.maxX - this.bounds.minX, 1 + this.bounds.maxY - this.bounds.minY) / 2;
		// (From further back in a narrow space, so that the map's whole width is in view)
		const distance = (radius / Math.sin((this.camera.fov * Math.PI) / 360)) * 0.45 * Math.max(1, 1.8 / (this.camera.aspect || 1.8));
		this.camera.near = Math.max(0.1, distance / 500);
		this.camera.far = distance * 10;
		this.camera.updateProjectionMatrix();
		this.controls.maxDistance = distance * 2.5;
	};

	private invalidate = () => {
		this.dirty = true;
	};

	// The camera has moved: if it's been turned, whoever's listening is told how far round the map it is now
	private onCameraChange = () => {
		this.dirty = true;
		const turn = Math.round((this.controls.getAzimuthalAngle() * 180) / Math.PI);
		if (turn !== this.turn) {
			this.turn = turn;
			this.events.onTurn(turn);
		}
	};

	private tick = () => {
		if (this.disposed) {
			return;
		}
		this.frame = window.requestAnimationFrame(this.tick);

		const now = performance.now();

		// Standees slide to where they're going (or are simply there, for someone who's asked for less motion)
		const motion = getMotion();
		this.standees.forEach(s => {
			if ((motion === 'full') && (s.group.position.distanceToSquared(s.target) > 0.00001)) {
				s.group.position.lerp(s.target, 0.3);
				this.dirty = true;
			} else if (!s.group.position.equals(s.target)) {
				s.group.position.copy(s.target);
				this.dirty = true;
			}
		});

		// Lights that flicker: the floor's painted again, and so is how brightly lit what stands on it is
		if (this.floorPainter && !document.hidden && (now - this.flickered >= FLICKER_MS)) {
			this.flickered = now;
			const time = (now - this.flickerStarted) / 1000;
			this.floorPainter.frame(time);
			this.lightPainter?.renderLight(time);
			[ this.floorUniforms.sceneFloor.value, this.lightUniforms.sceneLight.value ].forEach(texture => {
				if (texture) {
					texture.needsUpdate = true;
				}
			});
			this.dirty = true;
		}

		// Each ping's rings spread out across the floor and fade, three times over, one ring a little behind the other
		this.pingRings.forEach(ping => {
			ping.rings.forEach((ring, n) => {
				const age = ((now - ping.began) / 1000) - (n * PING_LAG);
				const going = (age >= 0) && (age < PING_PULSE * PING_PULSES);
				const t = going ? 1 - ((1 - ((age % PING_PULSE) / PING_PULSE)) ** 2) : 0;
				// With less motion the ring stays where it is and fades; with none it's simply there until the ping is over
				const still = motion !== 'full';
				const visible = going && (!still || (n === 0));
				const scale = still ? 1.5 : 0.5 + (2 * t);
				const opacity = ring.userData.strength * (motion === 'off' ? 1 : 1 - t);
				const material = ring.material as MeshBasicMaterial;
				if ((ring.visible !== visible) || (ring.scale.x !== scale) || (material.opacity !== opacity)) {
					ring.visible = visible;
					ring.scale.setScalar(scale);
					material.opacity = opacity;
					this.dirty = true;
				}
			});
		});

		if (!this.dirty || document.hidden) {
			return;
		}
		this.dirty = false;

		// Standees face the camera, turning on the spot (they stay upright)
		this.standees.forEach(s => {
			s.figure.rotation.y = Math.atan2(this.camera.position.x - s.group.position.x, this.camera.position.z - s.group.position.z);
		});
		this.renderer.render(this.scene, this.camera);
		this.placeLabels();
	};

	// Puts each label where its place on the map is on the screen now
	private placeLabels = () => {
		const width = this.host.clientWidth;
		const height = this.host.clientHeight;
		const point = new Vector3();
		const place = (element: HTMLDivElement, at: Vector3) => {
			point.copy(at).project(this.camera);
			const shown = (point.z > -1) && (point.z < 1);
			element.style.display = shown ? '' : 'none';
			if (shown) {
				element.style.transform = `translate(${(((point.x + 1) / 2) * width).toFixed(1)}px, ${(((1 - point.y) / 2) * height).toFixed(1)}px)`;
			}
		};
		this.tags.forEach(tag => place(tag.element, tag.at));
		const top = new Vector3();
		this.standees.forEach(s => {
			if (s.badgesKey !== '[]') {
				place(s.badges, top.copy(s.group.position).setY(s.group.position.y + s.height + 0.08));
			}
		});
	};

	// #endregion

	// #region Map

	/**
	 * Has a material take the map's light into account: whatever it would have shown is darkened by how dark the map is where it stands.
	 * (The floor has its light and darkness painted on it already.)
	 */
	private lightUp = <T extends Material>(material: T, below = false) => {
		// (What's on the level below is lit as that level is, and dimmed as its floor is)
		if (below) {
			this.addToShader(material, 'light below', this.belowLightUniforms, 'uniform sampler2D sceneLight;', `gl_FragColor.rgb *= texture2D(sceneLight, sceneUV).rgb * ${BELOW_DIM.toFixed(2)};`);
		} else {
			this.addToShader(material, 'light', this.lightUniforms, 'uniform sampler2D sceneLight;', 'gl_FragColor.rgb *= texture2D(sceneLight, sceneUV).rgb;');
		}
		return material;
	};

	// Adds something to a material's shader that depends on where on the map each point of it is
	private addToShader = (material: Material, key: string, uniforms: { [name: string]: { value: unknown } }, declare: string, apply: string) => {
		material.onBeforeCompile = shader => {
			Object.assign(shader.uniforms, uniforms);
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nvarying vec2 scenePlace;')
				.replace('#include <project_vertex>', '#include <project_vertex>\nscenePlace = (modelMatrix * vec4(transformed, 1.0)).xz;');
			shader.fragmentShader = shader.fragmentShader
				.replace('#include <common>', `#include <common>\nvarying vec2 scenePlace;\nuniform vec2 sceneSize;\n${declare}`)
				.replace('#include <colorspace_fragment>', `vec2 sceneUV = vec2(scenePlace.x / sceneSize.x, 1.0 - (scenePlace.y / sceneSize.y));\n${apply}\n#include <colorspace_fragment>`);
		};
		material.customProgramCacheKey = () => `scene ${key}`;
	};

	// Paints how brightly lit the map is
	private paintLight = (map: TacticalMap, display: TacticalMapDisplayType) => {
		const canvas = document.createElement('canvas');
		canvas.width = (1 + this.bounds.maxX - this.bounds.minX) * LIGHT_PIXELS;
		canvas.height = (1 + this.bounds.maxY - this.bounds.minY) * LIGHT_PIXELS;
		const ctx = canvas.getContext('2d');
		if (ctx) {
			this.lightPainter = new MapCanvasRenderer(ctx, map, this.bounds, LIGHT_PIXELS, display, []);
			this.lightPainter.renderLight();
		}
		const texture = new CanvasTexture(canvas);
		texture.colorSpace = SRGBColorSpace;
		return texture;
	};

	// Paints the map as it is on the flat map, at a size that suits it, with or without its walls
	private paint = (map: TacticalMap, display: TacticalMapDisplayType, otherLights: LightFromLevel[], walls: boolean) => {
		const width = 1 + this.bounds.maxX - this.bounds.minX;
		const height = 1 + this.bounds.maxY - this.bounds.minY;
		const size = Math.max(16, Math.min(MAX_SQUARE_PIXELS, Math.floor(MAX_PAINTING_PIXELS / Math.max(width, height))));
		const canvas = document.createElement('canvas');
		canvas.width = width * size;
		canvas.height = height * size;
		const ctx = canvas.getContext('2d');
		if (ctx) {
			const painter = new MapCanvasRenderer(ctx, map, this.bounds, size, display, otherLights);
			painter.leaveOutWalls = !walls;
			painter.leaveOutStandingFurniture = !walls;
			// (The painting with the walls in is for their tops, which the level's lights, down on the floor, don't reach)
			painter.leaveOutLights = walls;
			if (walls) {
				painter.render();
			} else {
				// The floor is painted again and again if its lights flicker (unless the user prefers reduced motion)
				this.floorPainter = painter.hasFlicker && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? painter : null;
				if (this.floorPainter) {
					painter.prepareFrames();
					painter.frame(0.001);
				} else {
					painter.render();
				}
			}
		}
		const texture = new CanvasTexture(canvas);
		texture.colorSpace = SRGBColorSpace;
		texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
		return texture;
	};

	// Draws a level of a map: its floor (with everything that lies on it), and its walls. The camera is only moved the first time
	setMap = (map: TacticalMap, bounds: MapBoundaries, display: TacticalMapDisplayType, otherLights: LightFromLevel[], below: SceneLevelBelow | null) => {
		const moved = (bounds.minX !== this.bounds.minX) || (bounds.minY !== this.bounds.minY);
		const shift = { x: this.bounds.minX - bounds.minX, z: this.bounds.minY - bounds.minY };
		this.bounds = { ...bounds };
		this.clearGroup(this.mapGroup);

		const width = 1 + bounds.maxX - bounds.minX;
		const depth = 1 + bounds.maxY - bounds.minY;

		// The floor: the flat map without its walls, lying on the ground. Where there's no floor there's nothing
		const painting = this.paint(map, display, otherLights, false);
		const floor = new Mesh(new PlaneGeometry(width, depth), new MeshBasicMaterial({ map: painting, alphaTest: 0.05 }));
		floor.rotation.x = -Math.PI / 2;
		floor.position.set(width / 2, 0, depth / 2);
		this.mapGroup.add(floor);

		// Shadows fall on a clear sheet just above it, but only where there's floor
		const shadows = new ShadowMaterial({ opacity: 0.32 });
		this.floorUniforms.sceneFloor.value = painting;
		this.addToShader(shadows, 'floor', this.floorUniforms, 'uniform sampler2D sceneFloor;', 'gl_FragColor.a *= step(0.05, texture2D(sceneFloor, sceneUV).a);');
		const sheet = new Mesh(new PlaneGeometry(width, depth), shadows);
		sheet.rotation.x = -Math.PI / 2;
		sheet.position.set(width / 2, 0.015, depth / 2);
		sheet.receiveShadow = true;
		this.mapGroup.add(sheet);

		// The level below, as far down as it is: it's seen through the gaps in this one's floor
		this.clearGroup(this.belowGroup);
		this.belowLightUniforms.sceneLight.value?.dispose();
		this.belowLightUniforms.sceneLight.value = null;
		if (below) {
			this.addBelow(below, width, depth);
		}

		// What stands on the map is as dark as the map is where it stands
		this.lightUniforms.sceneLight.value?.dispose();
		this.lightUniforms.sceneLight.value = this.paintLight(map, display);
		this.lightUniforms.sceneSize.value.set(width, depth);

		// The light that shadows fall from reaches all of the map
		const radius = Math.hypot(width, depth) / 2;
		this.sun.target.position.set(width / 2, 0, depth / 2);
		this.sun.position.set((width / 2) + (radius * 0.55), radius * 1.6, (depth / 2) + (radius * 0.75));
		const camera = this.sun.shadow.camera;
		camera.left = -radius;
		camera.right = radius;
		camera.top = radius;
		camera.bottom = -radius;
		camera.near = 0.1;
		camera.far = radius * 4;
		camera.updateProjectionMatrix();

		// The walls and the furniture stand up, shaped as what they are
		this.level?.painting.dispose();
		this.level = { map: map, display: display, painting: this.paint(map, display, otherLights, true) };
		this.addStanding();

		const first = !this.hasMap;
		if (first) {
			this.hasMap = true;
			this.resetCamera();
		} else {
			// (A map that's grown can be seen from as far back as it now needs)
			this.setCameraLimits();
		}
		if (moved) {
			// The map's corner has moved (it's grown, say), so everything on it is somewhere else in the scene:
			// a mini being dragged is let go, the camera goes with the map, and everything is put where it now belongs
			this.endDrag();
			if (!first) {
				this.controls.target.x += shift.x;
				this.controls.target.z += shift.z;
				this.camera.position.x += shift.x;
				this.camera.position.z += shift.z;
				this.controls.update();
			}
			this.standees.forEach(s => {
				s.target.copy(this.getPosition(s.mini));
				s.group.position.copy(s.target);
			});
			this.setZones(this.zones);
			this.setLinks(this.links);
			this.setMeasures(this.measures);
			this.setPings(this.pings);
		}
		this.invalidate();
	};

	// A label over the picture of the scene, at a place on the map. One that's already there is left as it is, so that it isn't started again
	private setTags = (prefix: string, wanted: { id: string, at: Vector3, create: () => HTMLDivElement }[]) => {
		const ids = new Set(wanted.map(tag => prefix + tag.id));
		[ ...this.tags.entries() ].filter(([ id ]) => id.startsWith(prefix) && !ids.has(id)).forEach(([ id, tag ]) => {
			tag.element.remove();
			this.tags.delete(id);
		});
		wanted.forEach(tag => {
			const existing = this.tags.get(prefix + tag.id);
			if (existing) {
				existing.at.copy(tag.at);
			} else {
				const element = tag.create();
				this.overlay.appendChild(element);
				this.tags.set(prefix + tag.id, { element: element, at: tag.at });
			}
		});
		this.invalidate();
	};

	// The pulse lies on the floor, around the square that was pinged; who it was stands above it, facing the screen
	setPings = (pings: ScenePing[]) => {
		this.pings = pings;
		this.pingRings.forEach((ping, id) => {
			if (!pings.some(p => p.id === id)) {
				ping.rings.forEach(ring => {
					this.pingGroup.remove(ring);
					ring.geometry.dispose();
					(ring.material as Material).dispose();
				});
				this.pingRings.delete(id);
			}
		});
		// (Rings that are already spreading are kept where the ping is, if the map's corner has moved)
		pings.forEach(ping => this.pingRings.get(ping.id)?.rings.forEach(ring => ring.position.set(ping.x - this.bounds.minX + 0.5, 0.05, ping.y - this.bounds.minY + 0.5)));
		pings.filter(ping => !this.pingRings.has(ping.id)).forEach(ping => {
			const rings = [ 0, 1 ].map(() => {
				const ring = new Mesh(new RingGeometry(0.42, 0.5, 48), new MeshBasicMaterial({ color: new Color(ping.color), transparent: true, depthTest: false, depthWrite: false, side: DoubleSide }));
				ring.rotation.x = -Math.PI / 2;
				ring.position.set(ping.x - this.bounds.minX + 0.5, 0.05, ping.y - this.bounds.minY + 0.5);
				ring.renderOrder = 5;
				ring.visible = false;
				ring.userData.strength = ping.faint ? 0.5 : 1;
				this.pingGroup.add(ring);
				return ring;
			});
			this.pingRings.set(ping.id, { rings: rings, began: performance.now() });
		});

		this.setTags('ping ', pings.map(ping => ({
			id: ping.id,
			at: new Vector3(ping.x - this.bounds.minX + 0.5, 0.05, ping.y - this.bounds.minY + 0.5),
			create: () => {
				const element = document.createElement('div');
				element.className = ping.faint ? 'map-scene-ping faint' : 'map-scene-ping';
				element.style.setProperty('--ping-color', ping.color);
				const label = document.createElement('div');
				label.className = 'map-scene-ping-label';
				label.textContent = ping.label;
				element.append(label);
				return element;
			}
		})));
	};

	// Overlays lie on the floor, under the fog, in their own colours (as see-through as they are on the flat map)
	setZones = (zones: SceneZone[]) => {
		this.zones = zones;
		this.clearGroup(this.zoneGroup);
		zones.forEach((zone, n) => {
			const w = zone.width;
			const h = zone.height;
			const shape = new Shape();
			if (zone.corners === 'circle') {
				shape.absellipse(w / 2, h / 2, w / 2, h / 2, 0, Math.PI * 2);
			} else {
				const r = zone.corners === 'rounded' ? Math.min(1, w / 2, h / 2) : 0;
				shape.moveTo(r, 0);
				shape.lineTo(w - r, 0);
				shape.absarc(w - r, r, r, -Math.PI / 2, 0);
				shape.lineTo(w, h - r);
				shape.absarc(w - r, h - r, r, 0, Math.PI / 2);
				shape.lineTo(r, h);
				shape.absarc(r, h - r, r, Math.PI / 2, Math.PI);
				shape.lineTo(0, r);
				shape.absarc(r, r, r, Math.PI, Math.PI * 1.5);
			}
			const hex = zone.color.replace('#', '');
			const solid = hex.length >= 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
			const material = new MeshBasicMaterial({ color: new Color(`#${hex.slice(0, 6)}`), side: DoubleSide, transparent: true, opacity: solid, depthWrite: false });
			const mesh = new Mesh(new ShapeGeometry(shape, 24), material);
			// (The shape is drawn looking down on it; later overlays lie over earlier ones)
			mesh.rotation.x = Math.PI / 2;
			mesh.position.set(zone.x - this.bounds.minX, 0.018 + (n * 0.0005), zone.y - this.bounds.minY);
			mesh.renderOrder = 1;
			this.zoneGroup.add(mesh);
		});
		this.invalidate();
	};

	// Stairs and ladders that lead to another level: a badge over each end that shows that level, and a dashed border round where they come out
	setLinks = (links: SceneLink[]) => {
		this.links = links;
		this.clearGroup(this.linkGroup);
		const marks = new ShapeBuilder();
		links.filter(link => link.landing).forEach(link => {
			const x1 = link.x - this.bounds.minX;
			const z1 = link.y - this.bounds.minY;
			const x2 = x1 + link.width;
			const z2 = z1 + link.height;
			const edge = 0.06;
			const y = 0.025;
			const dashes = (from: number, to: number, draw: (a: number, b: number) => void) => {
				const count = Math.max(1, Math.round((to - from) / 0.25));
				const step = (to - from) / count;
				for (let i = 0; i < count; ++i) {
					draw(from + (i * step), from + ((i + 0.6) * step));
				}
			};
			dashes(x1, x2, (a, b) => {
				marks.quad({ x: a, y: y, z: z1 }, { x: b, y: y, z: z1 }, { x: b, y: y, z: z1 + edge }, { x: a, y: y, z: z1 + edge });
				marks.quad({ x: a, y: y, z: z2 - edge }, { x: b, y: y, z: z2 - edge }, { x: b, y: y, z: z2 }, { x: a, y: y, z: z2 });
			});
			dashes(z1, z2, (a, b) => {
				marks.quad({ x: x1, y: y, z: a }, { x: x1 + edge, y: y, z: a }, { x: x1 + edge, y: y, z: b }, { x: x1, y: y, z: b });
				marks.quad({ x: x2 - edge, y: y, z: a }, { x: x2, y: y, z: a }, { x: x2, y: y, z: b }, { x: x2 - edge, y: y, z: b });
			});
		});
		if (!marks.isEmpty) {
			this.linkGroup.add(new Mesh(marks.toGeometry(), new MeshBasicMaterial({ color: ACCENT_LIGHT, side: DoubleSide, transparent: true, opacity: 0.9, depthWrite: false })));
		}

		this.setTags('link ', links.map(link => ({
			id: `${link.id} ${link.label}`,
			at: new Vector3(link.x - this.bounds.minX + (link.width / 2), 0.35, link.y - this.bounds.minY + (link.height / 2)),
			create: () => {
				const element = document.createElement('div');
				element.className = 'map-scene-link';
				const badge = document.createElement('div');
				badge.className = 'map-scene-link-badge';
				badge.textContent = link.label;
				badge.title = link.title;
				badge.addEventListener('click', () => this.events.onClickLink(link.level));
				element.append(badge);
				return element;
			}
		})));
	};

	// What's being measured: each route is marked on the floor, with how far it is over where it ends
	// What can be clicked on to select it (nothing, to go back to picking minis). It's placed by the map's corner, so it's set again when the map is
	setPickables = (pickables: ScenePickable[] | null) => {
		this.pickables = pickables;
		this.clearGroup(this.pickGroup);
		(pickables ?? []).filter(p => p.selected || p.marked).forEach(pickable => {
			pickable.boxes.forEach(shape => {
				// (A little bigger than what it's round, so it isn't lost in it)
				const box = this.getPickBox(shape).expandByScalar(pickable.selected ? 0.03 : 0);
				const size = box.getSize(new Vector3());
				const geometry = new BoxGeometry(size.x, size.y, size.z);
				// Something in several pieces (a curved wall) is only filled in: the outline of every piece would be a muddle
				if (pickable.boxes.length === 1) {
					const color = pickable.selected ? ACCENT : 0xffffff;
					const outline = new LineSegments(new EdgesGeometry(geometry), new LineBasicMaterial({ color: color, transparent: true, opacity: pickable.selected ? 1 : 0.45, depthTest: !pickable.selected }));
					box.getCenter(outline.position);
					outline.renderOrder = 11;
					this.pickGroup.add(outline);
				}
				if (pickable.selected) {
					const fill = new Mesh(geometry, new MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.3, depthWrite: false, depthTest: false }));
					box.getCenter(fill.position);
					fill.renderOrder = 10;
					this.pickGroup.add(fill);
				} else {
					geometry.dispose();
				}
			});
		});
		this.invalidate();
	};

	private getPickBox = (shape: ScenePickable['boxes'][number]) => {
		return new Box3(
			new Vector3(shape.x1 - this.bounds.minX, shape.bottom, shape.y1 - this.bounds.minY),
			new Vector3(shape.x2 - this.bounds.minX, shape.top, shape.y2 - this.bounds.minY)
		);
	};

	setMeasures = (measures: SceneMeasure[]) => {
		this.measures = measures;
		this.clearGroup(this.measureGroup);
		measures.forEach(measure => {
			const color = new Color(measure.unreachable ? 0xd0453a : (measure.color ?? ACCENT));
			const marks = new ShapeBuilder();
			const x = (value: number) => value - this.bounds.minX;
			const z = (value: number) => value - this.bounds.minY;
			const rect = (x1: number, z1: number, x2: number, z2: number, y: number) => marks.quad({ x: x1, y: y, z: z1 }, { x: x2, y: y, z: z1 }, { x: x2, y: y, z: z2 }, { x: x1, y: y, z: z2 });

			// The squares it goes through, faintly
			const squares = new ShapeBuilder();
			measure.path.slice(1).forEach(p => squares.quad(
				{ x: x(p.x), y: 0.035, z: z(p.y) }, { x: x(p.x) + measure.size, y: 0.035, z: z(p.y) },
				{ x: x(p.x) + measure.size, y: 0.035, z: z(p.y) + measure.size }, { x: x(p.x), y: 0.035, z: z(p.y) + measure.size }
			));
			if (!squares.isEmpty) {
				this.measureGroup.add(new Mesh(squares.toGeometry(), new MeshBasicMaterial({ color: color, side: DoubleSide, transparent: true, opacity: 0.3, depthWrite: false })));
			}

			// A line through the middle of them
			const half = measure.size / 2;
			const width = 0.06;
			measure.path.slice(1).forEach((to, n) => {
				const from = measure.path[n];
				const a = { x: x(from.x) + half, z: z(from.y) + half };
				const b = { x: x(to.x) + half, z: z(to.y) + half };
				const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
				const nx = (-(b.z - a.z) / length) * width;
				const nz = ((b.x - a.x) / length) * width;
				marks.quad({ x: a.x + nx, y: 0.045, z: a.z + nz }, { x: b.x + nx, y: 0.045, z: b.z + nz }, { x: b.x - nx, y: 0.045, z: b.z - nz }, { x: a.x - nx, y: 0.045, z: a.z - nz });
				rect(b.x - width, b.z - width, b.x + width, b.z + width, 0.045);
			});

			// A border round where it ends
			const ex = x(measure.end.x);
			const ez = z(measure.end.y);
			const edge = 0.07;
			rect(ex, ez, ex + measure.size, ez + edge, 0.05);
			rect(ex, ez + measure.size - edge, ex + measure.size, ez + measure.size, 0.05);
			rect(ex, ez, ex + edge, ez + measure.size, 0.05);
			rect(ex + measure.size - edge, ez, ex + measure.size, ez + measure.size, 0.05);
			this.measureGroup.add(new Mesh(marks.toGeometry(), new MeshBasicMaterial({ color: color, side: DoubleSide, transparent: true, opacity: 0.95, depthWrite: false })));
		});

		// (A label is made again whenever what it says changes)
		this.setTags('measure ', measures.map(measure => ({
			id: `${measure.id} ${measure.label} ${measure.unreachable}`,
			at: new Vector3(measure.end.x - this.bounds.minX + (measure.size / 2), 0.3, measure.end.y - this.bounds.minY + (measure.size / 2)),
			create: () => {
				const element = document.createElement('div');
				element.className = measure.unreachable ? 'map-scene-measure unreachable' : 'map-scene-measure';
				if (measure.color) {
					element.style.setProperty('--measure-color', measure.color);
				}
				const label = document.createElement('div');
				label.className = 'map-scene-measure-label';
				label.textContent = measure.label;
				element.append(label);
				return element;
			}
		})));
	};

	/**
	 * The level below: its floor, and its walls and furniture standing on it, as they do on this level.
	 * It's shown as the flat map shows it (as a thumbnail, so nothing's given away), a little dimmed, and none of it can be taken hold of.
	 */
	private addBelow = (below: SceneLevelBelow, width: number, depth: number) => {
		const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
		const display = TacticalMapDisplayType.Thumbnail;
		this.belowGroup.position.y = -below.depth;

		const painting = this.paintBelow(below, false);
		const floor = new Mesh(new PlaneGeometry(width, depth), new MeshBasicMaterial({ map: painting, alphaTest: 0.05, color: new Color(BELOW_DIM, BELOW_DIM, BELOW_DIM) }));
		floor.rotation.x = -Math.PI / 2;
		floor.position.set(width / 2, 0, depth / 2);
		this.belowGroup.add(floor);

		// Shadows fall on it as they do on this level's floor
		const shadows = new ShadowMaterial({ opacity: 0.32 });
		this.belowFloorUniforms.sceneFloor.value = painting;
		this.addToShader(shadows, 'floor', this.belowFloorUniforms, 'uniform sampler2D sceneFloor;', 'gl_FragColor.a *= step(0.05, texture2D(sceneFloor, sceneUV).a);');
		const sheet = new Mesh(new PlaneGeometry(width, depth), shadows);
		sheet.rotation.x = -Math.PI / 2;
		sheet.position.set(width / 2, 0.015, depth / 2);
		sheet.receiveShadow = true;
		this.belowGroup.add(sheet);

		const lightCanvas = document.createElement('canvas');
		lightCanvas.width = (1 + this.bounds.maxX - this.bounds.minX) * LIGHT_PIXELS;
		lightCanvas.height = (1 + this.bounds.maxY - this.bounds.minY) * LIGHT_PIXELS;
		const ctx = lightCanvas.getContext('2d');
		if (ctx) {
			new MapCanvasRenderer(ctx, below.map, this.bounds, LIGHT_PIXELS, display, []).renderLight();
		}
		const light = new CanvasTexture(lightCanvas);
		light.colorSpace = SRGBColorSpace;
		this.belowLightUniforms.sceneLight.value = light;

		const standing: Object3D[] = [];
		const walls = below.map.items.filter(i => i.type === 'wall').map(wall => ({ wall: wall, look: this.getWallLook(wall, display) }));
		if (walls.length > 0) {
			standing.push(...createWalls(walls, this.bounds, this.paintBelow(below, true), anisotropy));
		}
		standing.push(...createFurniture(below.map.items.filter(i => i.type === 'furniture'), this.bounds, anisotropy));
		standing.forEach(object => {
			const material = (object as Mesh).material as Material;
			if (material instanceof MeshLambertMaterial) {
				this.lightUp(material, true);
				object.castShadow = !material.transparent;
				object.receiveShadow = !material.transparent;
			} else if ((material instanceof MeshBasicMaterial) && material.map) {
				// (The tops of walls, which are painted as dark as the level is)
				material.color.setScalar(BELOW_DIM);
			}
			this.belowGroup.add(object);
		});
	};

	// The level below as it is on the flat map: either its floor alone, or with its walls in too (for their tops)
	private paintBelow = (below: SceneLevelBelow, walls: boolean) => {
		const width = 1 + this.bounds.maxX - this.bounds.minX;
		const height = 1 + this.bounds.maxY - this.bounds.minY;
		const size = Math.max(12, Math.min(32, Math.floor(2048 / Math.max(width, height))));
		const canvas = document.createElement('canvas');
		canvas.width = width * size;
		canvas.height = height * size;
		const ctx = canvas.getContext('2d');
		if (ctx) {
			const painter = new MapCanvasRenderer(ctx, below.map, this.bounds, size, TacticalMapDisplayType.Thumbnail, below.otherLights);
			painter.leaveOutWalls = !walls;
			painter.leaveOutStandingFurniture = !walls;
			painter.leaveOutLights = walls;
			painter.render();
		}
		const texture = new CanvasTexture(canvas);
		texture.colorSpace = SRGBColorSpace;
		return texture;
	};

	// Fog, and what can't be seen. The map isn't painted again for this
	setCover = (cover: SceneCover) => {
		this.cover = cover;
		if (this.level) {
			this.addStanding();
			this.invalidate();
		}
	};

	// Everything that stands on the floor, and whatever covers the floor over
	private addStanding = () => {
		this.clearGroup(this.standingGroup);
		if (!this.level) {
			return;
		}
		const { map, display, painting } = this.level;
		const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
		const covered = new Map([ ...this.cover.fog, ...this.cover.unseen ].map(square => [ TacticalMapLogic.getSquareKey(square.x, square.y), square ]));
		// What's hidden isn't there at all, as far as whoever's looking can tell
		// (and so is whatever's off the edge of the map, so that a wall along the edge goes when the square beside it does)
		const { minX, minY, maxX, maxY } = this.bounds;
		const isHidden = this.cover.hidden && (covered.size > 0) ?
			(x: number, y: number) => (x < minX) || (y < minY) || (x > maxX) || (y > maxY) || covered.has(TacticalMapLogic.getSquareKey(x, y))
			: undefined;

		const walls = map.items.filter(i => i.type === 'wall').map(wall => ({ wall: wall, look: this.getWallLook(wall, display) }));
		if (walls.length > 0) {
			createWalls(walls, this.bounds, painting, anisotropy, isHidden).forEach(object => this.standingGroup.add(object));
		}

		const furniture = map.items.filter(i => i.type === 'furniture').filter(item => {
			if (!isHidden) {
				return true;
			}
			// (Unless every square it's on is hidden)
			for (let x = 0; x < Math.max(1, item.dimensions.width); ++x) {
				for (let y = 0; y < Math.max(1, item.dimensions.height); ++y) {
					if (!isHidden(item.position.x + x, item.position.y + y)) {
						return true;
					}
				}
			}
			return false;
		});
		createFurniture(furniture, this.bounds, anisotropy).forEach(object => this.standingGroup.add(object));

		// They're lit as the map is, and cast shadows (but not what's seen through, or the tops of walls, which have the map's light painted on them)
		this.standingGroup.children.forEach(child => {
			const material = (child as Mesh).material as Material;
			if (material instanceof MeshLambertMaterial) {
				this.lightUp(material);
				child.castShadow = !material.transparent;
				child.receiveShadow = !material.transparent;
			}
		});

		if (covered.size > 0) {
			// A dark sheet just above the floor: solid where things are hidden, and otherwise dimming what's under it
			const sheet = new ShapeBuilder();
			covered.forEach(square => {
				const x = square.x - this.bounds.minX;
				const z = square.y - this.bounds.minY;
				sheet.quad({ x: x, y: 0.03, z: z }, { x: x + 1, y: 0.03, z: z }, { x: x + 1, y: 0.03, z: z + 1 }, { x: x, y: 0.03, z: z + 1 });
			});
			const material = this.cover.hidden ?
				new MeshBasicMaterial({ color: COVER, side: DoubleSide })
				:
				new MeshBasicMaterial({ color: COVER, side: DoubleSide, transparent: true, opacity: 0.55, depthWrite: false });
			const mesh = new Mesh(sheet.toGeometry(), material);
			mesh.renderOrder = 1;
			this.standingGroup.add(mesh);
		}
	};

	// How a wall looks to whoever's looking: a concealed door looks like the wall it's hidden in to players, until it's drawn open
	private getWallLook = (wall: MapWall, display: TacticalMapDisplayType): MapWallTexture => {
		const look = wall.texture || 'masonry';
		if (TacticalMapLogic.isDoor(look) && wall.isConcealed && !wall.drawOpen && (display === TacticalMapDisplayType.Player)) {
			return look === 'metal-door' ? 'metal' : 'masonry';
		}
		return look;
	};

	private clearGroup = (group: Group) => {
		[ ...group.children ].forEach(child => {
			group.remove(child);
			const mesh = child as Mesh;
			mesh.geometry?.dispose();
			const material = mesh.material as MeshBasicMaterial | undefined;
			// (The painting of the map is kept, to be used again)
			if (material?.map !== this.level?.painting) {
				material?.map?.dispose();
			}
			material?.dispose();
		});
	};

	// #endregion

	// #region Minis

	// Where a mini stands in the scene: the middle of its squares, on the floor (or above it)
	private getPosition = (mini: SceneMini) => {
		return new Vector3(mini.x - this.bounds.minX + (mini.footprint / 2), mini.below ? mini.elevation : Math.max(0, mini.elevation), mini.y - this.bounds.minY + (mini.footprint / 2));
	};

	setMinis = (minis: SceneMini[]) => {
		const ids = new Set(minis.map(m => m.id));
		[ ...this.standees.values() ].filter(s => !ids.has(s.mini.id)).forEach(s => {
			// (One that's gone while it was being dragged or pointed at is let go of first)
			if (this.drag?.id === s.mini.id) {
				this.press = null;
				this.endDrag();
			}
			if (this.hover.miniID === s.mini.id) {
				this.hover.miniID = null;
				this.events.onHoverMini(null, 0, 0);
			}
			this.removeStandee(s);
			this.standees.delete(s.mini.id);
		});

		minis.forEach(mini => {
			let standee = this.standees.get(mini.id);
			const before = standee?.mini.stamina;
			if (standee && before && mini.stamina && (before.max === mini.stamina.max) && (before.current > mini.stamina.current) && !mini.below) {
				this.showLoss(mini.id, before.current - mini.stamina.current, standee.group.position.clone().setY(standee.group.position.y + standee.height + 0.2));
			}
			if (standee && ((standee.mini.scale !== mini.scale) || (standee.mini.footprint !== mini.footprint) || ((standee.mini.elevation > 0) !== (mini.elevation > 0)) || (!!standee.mini.below !== !!mini.below))) {
				// It's a different shape, so it's made again
				this.removeStandee(standee);
				this.standees.delete(mini.id);
				standee = undefined;
			}
			if (!standee) {
				standee = this.addStandee(mini);
				this.standees.set(mini.id, standee);
			}
			standee.mini = mini;
			this.styleStandee(standee);
			// While it's being dragged it's where the pointer has it
			if (this.drag?.id !== mini.id) {
				standee.target.copy(this.getPosition(mini));
			}
		});
		this.invalidate();
	};

	private addStandee = (mini: SceneMini): Standee => {
		const group = new Group();
		group.position.copy(this.getPosition(mini));

		const figure = new Group();
		figure.scale.setScalar(mini.scale * STANDEE_SCALE);
		const disc = new Mesh(this.base.disc, this.getBaseMaterial(mini));
		disc.castShadow = true;
		disc.userData.miniID = mini.id;
		figure.add(disc, new Mesh(this.base.slot, mini.below ? this.slotMaterialBelow : this.base.slotMaterial));

		// A ring on the floor round its base: its group's colour, or showing that it's selected or that it's its turn
		const radius = BASE_RADIUS * mini.scale * STANDEE_SCALE;
		const ring = new Mesh(new RingGeometry(radius * 1.12, radius * 1.42, 48), new MeshBasicMaterial({ transparent: true, side: DoubleSide, depthWrite: false }));
		ring.rotation.x = -Math.PI / 2;
		ring.position.y = 0.02;

		// Off the ground, it's on a stalk
		let stem: Standee['stem'] = null;
		if (mini.elevation > 0) {
			stem = new Mesh(new CylinderGeometry(0.03, 0.03, 1, 8), new MeshBasicMaterial({ color: 0xdddddd, transparent: true, opacity: 0.6 }));
			group.add(stem);
		}

		group.add(figure, ring);
		this.miniGroup.add(group);
		const badges = document.createElement('div');
		badges.className = 'map-scene-badges';
		this.overlay.appendChild(badges);
		return { mini: mini, group: group, figure: figure, card: null, cardKey: '', disc: disc, ring: ring, stem: stem, badges: badges, badgesKey: '[]', height: 1.15 * mini.scale, target: group.position.clone() };
	};

	// Stamina that's just been lost lifts off the standee, facing the screen, and fades (as it does on the flat map)
	private showLoss = (miniID: string, loss: number, at: Vector3) => {
		const id = `loss ${miniID} ${++this.losses}`;
		const element = document.createElement('div');
		element.className = 'map-scene-loss';
		const label = document.createElement('div');
		label.className = 'map-scene-loss-label';
		label.textContent = `−${loss}`;
		element.append(label);
		this.overlay.appendChild(element);
		this.tags.set(id, { element: element, at: at });
		this.invalidate();
		window.setTimeout(() => {
			element.remove();
			this.tags.delete(id);
		}, 1400);
	};

	private removeStandee = (standee: Standee) => {
		// (Its card and its base are shared with other standees, and last as long as the scene does)
		standee.badges.remove();
		this.miniGroup.remove(standee.group);
		[ standee.ring, standee.stem ].forEach(mesh => {
			mesh?.geometry.dispose();
			mesh?.material.dispose();
		});
	};

	private styleStandee = (standee: Standee) => {
		const mini = standee.mini;
		standee.disc.material = this.getBaseMaterial(mini);

		// Its card is cut out when its picture has loaded, and is put in its base then (if that's still the card it should have)
		const key = this.getCardKey(mini);
		if (key !== standee.cardKey) {
			standee.cardKey = key;
			void this.getCard(key, mini).then(card => {
				if (this.disposed || (standee.cardKey !== key) || (this.standees.get(mini.id) !== standee)) {
					return;
				}
				if (standee.card) {
					standee.figure.remove(standee.card);
				}
				standee.card = new Mesh(card.geometry, card.materials);
				standee.card.castShadow = true;
				standee.card.userData.miniID = mini.id;
				standee.height = card.height * mini.scale * STANDEE_SCALE;
				standee.figure.add(standee.card);
				this.invalidate();
			}, () => null);
		}

		const badgesKey = JSON.stringify(mini.badges);
		if (badgesKey !== standee.badgesKey) {
			standee.badgesKey = badgesKey;
			standee.badges.replaceChildren(...mini.badges.map(badge => {
				const element = document.createElement('span');
				element.className = `map-scene-badge ${badge.kind}`;
				element.textContent = badge.text;
				return element;
			}));
		}

		const ringColor = mini.targeted ? TARGETED : (mini.selected ? ACCENT : (mini.acting ? ACTING : mini.groupColor));
		standee.ring.visible = ringColor !== undefined;
		if (ringColor !== undefined) {
			standee.ring.material.color.set(ringColor);
			standee.ring.material.opacity = (mini.selected || mini.targeted) ? 0.95 : (mini.acting ? 0.8 : 0.55);
		}

		if (standee.stem) {
			// From the floor up to its base
			standee.stem.scale.y = mini.elevation;
			standee.stem.position.y = -mini.elevation / 2;
		}
	};

	// Standees that look the same share a card: those with the same picture (or, with none, the same name, role and size), in the same state
	private getCardKey = (mini: SceneMini) => JSON.stringify([ mini.picture ?? `${mini.name} ${mini.role} ${mini.scale}`, mini.defeated, mini.faint, !!mini.below ]);

	private getCard = (key: string, mini: SceneMini) => {
		let card = this.cards.get(key);
		if (!card) {
			const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
			const cut = (picture: HTMLImageElement | HTMLCanvasElement) => {
				// A defeated mini loses its colour
				let source = picture;
				if (mini.defeated) {
					const canvas = document.createElement('canvas');
					canvas.width = picture.width;
					canvas.height = picture.height;
					const ctx = canvas.getContext('2d');
					if (ctx) {
						ctx.filter = 'grayscale(1)';
						ctx.drawImage(picture, 0, 0);
						source = canvas;
					}
				}
				const made = cutCard(source, 2, anisotropy);
				made.materials.forEach(material => this.lightUp(material, !!mini.below));
				if (mini.faint) {
					made.materials.forEach(material => {
						material.transparent = true;
						material.opacity = FAINT;
					});
				}
				return made;
			};
			const cutInitials = () => cut(drawNameCard(mini.name, mini.role, mini.scale));
			card = mini.picture ?
				// (A picture that can't be used is treated as if there weren't one)
				loadImage(mini.picture).then(cut).catch(cutInitials)
				:
				Promise.resolve().then(cutInitials);
			this.cards.set(key, card);
		}
		return card;
	};

	// The base is the colour of the monster's role; one that's hidden or yet to arrive is faint
	private getBaseMaterial = (mini: SceneMini) => {
		// (One on the level below is lit as that level is, so it has a material of its own)
		const key = `${mini.role} ${mini.faint} ${!!mini.below}`;
		let material = this.baseMaterials.get(key);
		if (!material) {
			material = this.lightUp(new MeshPhysicalMaterial({ color: BASE_COLORS[mini.role], roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3, transparent: mini.faint, opacity: mini.faint ? FAINT : 1 }), !!mini.below);
			this.baseMaterials.set(key, material);
			this.made.push(material);
		}
		return material;
	};

	// #endregion

	// #region Pointer

	private getRay = (e: PointerEvent) => {
		const rect = this.renderer.domElement.getBoundingClientRect();
		const point = new Vector2((((e.clientX - rect.left) / rect.width) * 2) - 1, 1 - (((e.clientY - rect.top) / rect.height) * 2));
		this.raycaster.setFromCamera(point, this.camera);
		return this.raycaster.ray;
	};

	// The mini under the pointer, if any (the nearest, if there's one behind another)
	private getMiniAt = (e: PointerEvent) => {
		// (While other things are there to be selected, the minis aren't)
		if (this.pickables) {
			return null;
		}
		this.getRay(e);
		const pickable = [ ...this.standees.values() ].filter(s => !s.mini.below).flatMap(s => s.card ? [ s.card, s.disc ] : [ s.disc ]);
		const hit = this.raycaster.intersectObjects(pickable, false)[0];
		return hit ? this.standees.get(hit.object.userData.miniID as string) ?? null : null;
	};

	// The thing under the pointer that can be selected, if any: the nearest, or of two just as near (one tile laid over another) the later
	private getItemAt = (e: PointerEvent) => {
		const ray = this.getRay(e);
		const at = new Vector3();
		let found: { id: string, distance: number } | null = null;
		(this.pickables ?? []).forEach(pickable => {
			pickable.boxes.forEach(shape => {
				if (ray.intersectBox(this.getPickBox(shape), at)) {
					const distance = at.distanceTo(ray.origin);
					if (!found || (distance <= found.distance + 0.001)) {
						found = { id: pickable.id, distance: distance };
					}
				}
			});
		});
		return (found as { id: string, distance: number } | null)?.id ?? null;
	};

	// Where the pointer is on the ground (at a height above it, for a mini that's off the ground)
	private getGroundPoint = (e: PointerEvent, height: number) => {
		return this.getRay(e).intersectPlane(new Plane(new Vector3(0, 1, 0), -height), new Vector3());
	};

	private onPointerDown = (e: PointerEvent) => {
		if (e.button !== 0) {
			return;
		}
		const standee = this.getMiniAt(e);
		this.press = { x: e.clientX, y: e.clientY, miniID: standee ? standee.mini.id : null };

		// Holding still on a square is a long press on it
		window.clearTimeout(this.longPress);
		const ground = standee ? null : this.getGroundPoint(e, 0);
		if (ground) {
			this.longPress = window.setTimeout(() => {
				// (Letting go afterwards isn't a click)
				this.press = null;
				this.events.onPressSquare(Math.floor(ground.x) + this.bounds.minX, Math.floor(ground.z) + this.bounds.minY);
			}, LONG_PRESS_MS);
		}

		if (standee && standee.mini.draggable) {
			const from = this.getGroundPoint(e, standee.group.position.y);
			if (from) {
				// It's been taken hold of, so the camera stays where it is
				this.controls.enabled = false;
				this.renderer.domElement.setPointerCapture(e.pointerId);
				this.drag = { id: standee.mini.id, pointerID: e.pointerId, from: from, path: [ { x: 0, y: 0 } ] };
			}
		}
	};

	private onPointerMove = (e: PointerEvent) => {
		if (this.press && (Math.hypot(e.clientX - this.press.x, e.clientY - this.press.y) > CLICK_SLOP)) {
			window.clearTimeout(this.longPress);
		}

		const drag = this.drag;
		if (!drag || (drag.pointerID !== e.pointerId)) {
			if (e.buttons === 0) {
				const standee = this.getMiniAt(e);
				const item = this.pickables ? this.getItemAt(e) : null;
				this.renderer.domElement.style.cursor = standee ? (standee.mini.draggable ? 'move' : 'pointer') : (item ? 'pointer' : '');
				this.setHover(standee ? standee.mini.id : null, this.getGroundPoint(e, 0), e);
			} else {
				this.setHover(null, null, e);
			}
			return;
		}
		this.setHover(null, null, e);

		const standee = this.standees.get(drag.id);
		const point = standee ? this.getGroundPoint(e, standee.group.position.y) : null;
		if (!standee || !point) {
			return;
		}
		// It moves a whole square at a time, and the squares it's been over are marked
		const path = extendGridPath(drag.path, { x: Math.round(point.x - drag.from.x), y: Math.round(point.z - drag.from.z) });
		if (path !== drag.path) {
			drag.path = path;
			const end = path[path.length - 1];
			standee.target.copy(this.getPosition(standee.mini)).add(new Vector3(end.x, 0, end.y));
			standee.group.position.copy(standee.target);
			this.showPath(standee, path, e.shiftKey);
			this.invalidate();
		}
	};

	// Says what the pointer is over, when that changes: a mini, and a square of the map
	private setHover = (miniID: string | null, ground: Vector3 | null, e: PointerEvent) => {
		const square = ground ? { x: Math.floor(ground.x) + this.bounds.minX, y: Math.floor(ground.z) + this.bounds.minY } : null;
		const key = square ? `${square.x},${square.y}` : null;
		if (key !== this.hover.square) {
			this.hover.square = key;
			this.events.onHoverSquare(square);
		}
		if (miniID !== this.hover.miniID) {
			this.hover.miniID = miniID;
			this.events.onHoverMini(miniID, e.clientX, e.clientY);
		}
	};

	private onPointerLeave = (e: PointerEvent) => {
		window.clearTimeout(this.longPress);
		this.setHover(null, null, e);
	};

	private onPointerUp = (e: PointerEvent) => {
		window.clearTimeout(this.longPress);
		const press = this.press;
		this.press = null;
		const clicked = !!press && (Math.hypot(e.clientX - press.x, e.clientY - press.y) <= CLICK_SLOP);

		const drag = this.drag;
		if (drag && (drag.pointerID === e.pointerId)) {
			const end = drag.path[drag.path.length - 1];
			this.endDrag();
			if ((end.x !== 0) || (end.y !== 0)) {
				this.events.onMoveMini(drag.id, end.x, end.y, drag.path, e.shiftKey);
				return;
			}
		}

		if (!clicked || !press) {
			return;
		}
		if (!press.miniID) {
			this.lastClick = null;
			const item = this.pickables ? this.getItemAt(e) : null;
			if (item) {
				this.events.onClickItem(item);
			} else {
				this.events.onClickGround();
			}
			return;
		}
		const now = Date.now();
		if (this.lastClick && (this.lastClick.id === press.miniID) && (now - this.lastClick.at < DOUBLE_CLICK_MS)) {
			this.lastClick = null;
			this.events.onDoubleClickMini(press.miniID);
		} else {
			this.lastClick = { id: press.miniID, at: now };
			this.events.onClickMini(press.miniID);
		}
	};

	private onPointerCancel = () => {
		window.clearTimeout(this.longPress);
		this.press = null;
		this.endDrag();
	};

	// Escape puts a mini that's being dragged back where it started
	private onKeyDown = (e: KeyboardEvent) => {
		if ((e.key === 'Escape') && this.drag) {
			this.press = null;
			this.endDrag();
		}
	};

	private onContextMenu = (e: Event) => e.preventDefault();

	// Lets go of the mini being dragged: it goes back to where the map has it (which is where it was dropped, once the map has caught up)
	private endDrag = () => {
		const drag = this.drag;
		if (!drag) {
			return;
		}
		this.drag = null;
		this.controls.enabled = true;
		if (this.renderer.domElement.hasPointerCapture(drag.pointerID)) {
			this.renderer.domElement.releasePointerCapture(drag.pointerID);
		}
		const standee = this.standees.get(drag.id);
		if (standee) {
			standee.target.copy(this.getPosition(standee.mini));
		}
		this.clearGroup(this.pathGroup);
		this.invalidate();
	};

	// The squares a mini has been dragged over, left behind it on the floor (outlined rather than filled while Shift is held, for a move that won't count)
	private showPath = (standee: Standee, path: GridOffset[], free: boolean) => {
		this.clearGroup(this.pathGroup);
		const origin = this.getPosition(standee.mini);
		const size = standee.mini.footprint;
		path.slice(0, -1).forEach(step => {
			const square = new Mesh(new PlaneGeometry(size * 0.92, size * 0.92), new MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: free ? 0.15 : 0.4, depthWrite: false }));
			square.rotation.x = -Math.PI / 2;
			square.position.set(origin.x + step.x, origin.y + 0.03, origin.z + step.y);
			this.pathGroup.add(square);
		});
	};

	// #endregion
}
