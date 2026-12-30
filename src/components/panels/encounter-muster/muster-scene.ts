import { BASE_COLORS, StandeeCard, createBase, cutCard, drawNameCard, loadImage } from '@/components/panels/monster-standee/standee-maker';
import { BufferGeometry, CanvasTexture, DirectionalLight, Group, Material, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PCFShadowMap, PMREMGenerator, PerspectiveCamera, PlaneGeometry, Raycaster, RepeatWrapping, SRGBColorSpace, Scene, ShadowMaterial, Texture, Vector2, Vector3, WebGLRenderer } from 'three';
import { MusterGroup, MusterLayout, MusterLogic, MusterMini } from '@/logic/muster-logic';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getMotion } from '@/utils/motion';

const TABLE_THICKNESS = 0.35;
// The table's top is at zero, and the floor the reinforcements wait on is below it
const FLOOR = -TABLE_THICKNESS;
const FIELD_OF_VIEW = 24;
// How steeply it looks down, and how far round it can be dragged, so that nobody is seen edge on
const PITCH = 0.7;
const MAX_TURN = 0.9;
// A standee is two units tall as it's made, and one square is one unit
const STANDEE_SCALE = 0.5;

// However few there are, it isn't seen from so close that less than this many squares would fit, top to bottom
const MIN_VIEW = 6.5;

const NEUTRAL_MAT = '#8c8c8c';

interface Standing {
	object: Group;
	name: string;
	from: Vector3;
	to: Vector3;
	arriving: boolean;
	// Its place among those arriving, who come down one after another
	order: number;
}

/**
 * An encounter's monsters as paper standees on a table, which can be turned a little by dragging.
 * When the encounter changes, those already there move to their new places, and any new ones are put down.
 * It draws only when something has changed.
 */
export class MusterScene {
	private readonly renderer: WebGLRenderer;
	private readonly scene = new Scene();
	private readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.5, 500);
	private readonly light = new DirectionalLight('white', 1.35);
	private readonly floor: Mesh<PlaneGeometry, ShadowMaterial>;
	private readonly base = createBase();
	private readonly baseMaterials = new Map<MonsterRoleType, Material>();
	private readonly cards = new Map<string, Promise<StandeeCard>>();
	// What lasts as long as the scene does, and what's made again with each layout
	private readonly made: (BufferGeometry | Material | Texture)[] = [ ...this.base.made ];
	private furniture: { object: Object3D, made: (BufferGeometry | Material | Texture)[] } | null = null;
	private readonly standing = new Map<string, Standing>();
	private readonly resizeObserver: ResizeObserver;

	private disposed = false;
	private latest = 0;
	private frameID = 0;
	private moveStart = 0;
	private moveTime = 0;
	private angle = 0;
	private drag: { pointerID: number, x: number } | null = null;
	// The corners of everything there is, which have to fit in view
	private corners: Vector3[] = [];
	// Where the camera is: what it looks at and how far off it is, on the way from one layout to the next
	private view: { target: Vector3, distance: number } | null = null;
	private viewFrom: { target: Vector3, distance: number } | null = null;

	constructor(private readonly container: HTMLElement) {
		this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = PCFShadowMap;
		this.container.appendChild(this.renderer.domElement);

		const generator = new PMREMGenerator(this.renderer);
		const room = new RoomEnvironment();
		const environment = generator.fromScene(room, 0.04).texture;
		room.dispose();
		generator.dispose();
		this.made.push(environment);
		this.scene.environment = environment;
		this.scene.environmentIntensity = 0.55;

		this.light.castShadow = true;
		this.light.shadow.mapSize.set(2048, 2048);
		this.light.shadow.radius = 4;
		this.light.shadow.bias = -0.0005;
		this.light.shadow.normalBias = 0.03;
		this.scene.add(this.light, this.light.target);

		this.floor = new Mesh(new PlaneGeometry(400, 400), new ShadowMaterial({ opacity: 0.22 }));
		this.made.push(this.floor.geometry, this.floor.material);
		this.floor.rotation.x = -Math.PI / 2;
		this.floor.position.y = FLOOR;
		this.floor.receiveShadow = true;
		this.scene.add(this.floor);

		const canvas = this.renderer.domElement;
		canvas.addEventListener('pointerdown', this.onPointerDown);
		canvas.addEventListener('pointermove', this.onPointerMove);
		canvas.addEventListener('pointerup', this.onPointerUp);
		canvas.addEventListener('pointercancel', this.onPointerUp);

		this.resizeObserver = new ResizeObserver(this.resize);
		this.resizeObserver.observe(this.container);
	}

	// Stands these groups up. If it's called again before the pictures are ready, only the latest counts.
	show = async (groups: MusterGroup[]) => {
		const turn = ++this.latest;
		const minis = groups.flatMap(g => g.minis);
		const cards = new Map<string, StandeeCard>();
		await Promise.all([ ...new Map(minis.map(m => [ this.getCardKey(m), m ])).entries() ].map(async ([ key, mini ]) => {
			cards.set(key, await this.getCard(key, mini));
		}));
		if (this.disposed || (turn !== this.latest)) {
			return;
		}

		const aspect = this.container.clientHeight ? this.container.clientWidth / this.container.clientHeight : 1.5;
		this.arrange(MusterLogic.getLayout(groups, aspect), cards);
	};

	turnBy = (angle: number) => {
		this.angle = Math.min(Math.max(this.angle + angle, -MAX_TURN), MAX_TURN);
		this.requestDraw();
	};

	dispose = () => {
		this.disposed = true;
		cancelAnimationFrame(this.frameID);
		this.resizeObserver.disconnect();
		this.clearFurniture();
		this.made.forEach(thing => thing.dispose());
		this.cards.forEach(card => card.then(c => c.made.forEach(thing => thing.dispose())));
		this.renderer.dispose();
		this.renderer.forceContextLoss();
		this.renderer.domElement.remove();
	};

	// (A card with a name on it is shaped for how big its standee is)
	private getCardKey = (mini: MusterMini) => mini.picture ?? `${mini.name} ${mini.role} ${MusterLogic.getScale(mini.size)}`;

	private getCard = (key: string, mini: MusterMini) => {
		let card = this.cards.get(key);
		if (!card) {
			const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
			const cutInitials = () => cutCard(drawNameCard(mini.name, mini.role, MusterLogic.getScale(mini.size)), 2, anisotropy);
			card = mini.picture ?
				// (A portrait that can't be used is treated as if there weren't one)
				loadImage(mini.picture).then(image => cutCard(image, 2, anisotropy)).catch(cutInitials)
				:
				Promise.resolve().then(cutInitials);
			this.cards.set(key, card);
		}
		return card;
	};

	private getBaseMaterial = (role: MonsterRoleType) => {
		let material = this.baseMaterials.get(role);
		if (!material) {
			material = new MeshPhysicalMaterial({ color: BASE_COLORS[role], roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 });
			this.baseMaterials.set(role, material);
			this.made.push(material);
		}
		return material;
	};

	private arrange = (layout: MusterLayout, cards: Map<string, StandeeCard>) => {
		const motion = getMotion();
		const first = this.standing.size === 0;
		// (Where they've got to, if they were still moving)
		this.standing.forEach(s => s.from.copy(s.object.position));

		this.clearFurniture();
		this.furniture = this.createFurniture(layout);
		this.scene.add(this.furniture.object);

		const stale = new Set(this.standing.keys());
		let arrivals = 0;
		layout.places.forEach(place => {
			const { mini } = place;
			const onTable = !!layout.table && (place.x < layout.table.width);
			const to = new Vector3(place.x, (onTable ? 0 : FLOOR) + 0.02, place.z);
			// (A monster that has changed its picture, its role or its size is a new one)
			const key = [ mini.id, this.getCardKey(mini), mini.role, mini.size.value, mini.size.mod ].join(' ');
			stale.delete(key);
			const existing = this.standing.get(key);
			if (existing) {
				existing.to = to;
				existing.name = mini.name;
				existing.arriving = false;
			} else {
				const object = this.createStandee(mini, cards.get(this.getCardKey(mini))!);
				object.position.copy(to);
				this.scene.add(object);
				this.standing.set(key, { object: object, name: mini.name, from: to.clone(), to: to, arriving: true, order: arrivals++ });
			}
		});
		stale.forEach(key => {
			this.scene.remove(this.standing.get(key)!.object);
			this.standing.delete(key);
		});

		this.setCorners(layout, cards);
		this.viewFrom = this.view;
		// The first time, everyone's already there
		this.moveTime = (first || (motion === 'off')) ? 0 : (motion === 'full' ? 450 : 250);
		this.moveStart = performance.now();
		this.requestDraw();
	};

	private createStandee = (mini: MusterMini, card: StandeeCard) => {
		const cardMesh = new Mesh(card.geometry, card.materials);
		const disc = new Mesh(this.base.disc, this.getBaseMaterial(mini.role));
		const slot = new Mesh(this.base.slot, this.base.slotMaterial);
		[ cardMesh, disc ].forEach(mesh => {
			mesh.castShadow = true;
			mesh.receiveShadow = true;
		});
		const object = new Group();
		object.add(cardMesh, disc, slot);
		object.scale.setScalar(MusterLogic.getScale(mini.size) * STANDEE_SCALE);
		return object;
	};

	// The table, and a mat for each group
	private createFurniture = (layout: MusterLayout) => {
		const object = new Group();
		const made: (BufferGeometry | Material | Texture)[] = [];
		const keep = <T extends BufferGeometry | Material | Texture>(thing: T) => {
			made.push(thing);
			return thing;
		};

		if (layout.table) {
			const { width, depth } = layout.table;
			const slab = new Mesh(keep(new RoundedBoxGeometry(width, TABLE_THICKNESS, depth, 3, 0.08)), keep(new MeshStandardMaterial({ color: '#7d6048', roughness: 0.75 })));
			slab.position.set(width / 2, -TABLE_THICKNESS / 2, depth / 2);
			slab.castShadow = true;
			slab.receiveShadow = true;
			object.add(slab);

			// The squares stop short of the table's edge, where the groups do
			const grid = new Mesh(keep(new PlaneGeometry(width - 1, depth - 1)), keep(new MeshStandardMaterial({ map: keep(this.drawGrid(width - 1, depth - 1)), transparent: true, roughness: 0.9 })));
			grid.rotation.x = -Math.PI / 2;
			grid.position.set(width / 2, 0.004, depth / 2);
			grid.receiveShadow = true;
			object.add(grid);
		}

		layout.mats.forEach(mat => {
			const y = layout.table && (mat.x < layout.table.width) ? 0 : FLOOR;
			const color = mat.group.color ?? NEUTRAL_MAT;
			const cloth = new Mesh(keep(new PlaneGeometry(mat.width, mat.depth)), keep(new MeshStandardMaterial({ color: color, transparent: true, opacity: mat.group.color ? 0.6 : 0.35, roughness: 1 })));
			cloth.rotation.x = -Math.PI / 2;
			cloth.position.set(mat.x + (mat.width / 2), y + 0.01, mat.z + (mat.depth / 2));
			cloth.receiveShadow = true;
			cloth.renderOrder = 1;

			const height = 0.62;
			const width = mat.width - 0.2;
			const label = new Mesh(keep(new PlaneGeometry(width, height)), keep(new MeshBasicMaterial({ map: keep(this.drawLabel(mat.group.label, width / height)), transparent: true })));
			label.rotation.x = -Math.PI / 2;
			label.position.set(mat.x + (mat.width / 2), y + 0.016, mat.z + mat.depth - 0.5);
			label.renderOrder = 2;
			object.add(cloth, label);
		});

		return { object: object, made: made };
	};

	private clearFurniture = () => {
		if (this.furniture) {
			this.scene.remove(this.furniture.object);
			this.furniture.made.forEach(thing => thing.dispose());
			this.furniture = null;
		}
	};

	private drawGrid = (width: number, depth: number) => {
		const canvas = document.createElement('canvas');
		canvas.width = 128;
		canvas.height = 128;
		const context = canvas.getContext('2d')!;
		context.strokeStyle = 'rgba(255, 255, 255, 0.4)';
		context.lineWidth = 4;
		context.strokeRect(0, 0, 128, 128);
		const texture = new CanvasTexture(canvas);
		texture.colorSpace = SRGBColorSpace;
		texture.wrapS = RepeatWrapping;
		texture.wrapT = RepeatWrapping;
		texture.repeat.set(width, depth);
		texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
		return texture;
	};

	private drawLabel = (text: string, aspect: number) => {
		const canvas = document.createElement('canvas');
		canvas.height = 96;
		canvas.width = Math.round(96 * aspect);
		const context = canvas.getContext('2d')!;
		context.fillStyle = 'rgba(20, 20, 20, 0.72)';
		context.beginPath();
		context.roundRect(0, 0, canvas.width, canvas.height, 16);
		context.fill();
		context.fillStyle = 'white';
		context.textAlign = 'center';
		context.textBaseline = 'middle';
		const family = getComputedStyle(document.body).fontFamily;
		const room = canvas.width - 24;
		context.font = `600 58px ${family}`;
		// Made smaller to fit, and then cut short if it would be too small to read
		const size = Math.max(Math.min(58, (58 * room) / context.measureText(text).width), 34);
		context.font = `600 ${size}px ${family}`;
		let shown = text;
		while ((shown.length > 1) && (context.measureText(shown).width > room)) {
			shown = `${shown.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
		}
		context.fillText(shown, canvas.width / 2, (canvas.height / 2) + 3);
		const texture = new CanvasTexture(canvas);
		texture.colorSpace = SRGBColorSpace;
		texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
		return texture;
	};

	private setCorners = (layout: MusterLayout, cards: Map<string, StandeeCard>) => {
		this.corners = [];
		[ ...(layout.table ? [ layout.table ] : []), ...layout.mats ].forEach(rect => {
			[ rect.x, rect.x + rect.width ].forEach(x => [ rect.z, rect.z + rect.depth ].forEach(z => this.corners.push(new Vector3(x, FLOOR, z))));
		});
		layout.places.forEach(place => {
			const scale = MusterLogic.getScale(place.mini.size) * STANDEE_SCALE;
			const card = cards.get(this.getCardKey(place.mini))!;
			[ -card.reach, card.reach ].forEach(reach => this.corners.push(new Vector3(place.x + (reach * scale), card.height * scale, place.z)));
		});

		// The light covers just what's there, so that the shadows are as sharp as they can be
		const all = this.corners.length > 0 ? this.corners : [ new Vector3() ];
		const min = all.reduce((m, c) => m.min(c), all[0].clone());
		const max = all.reduce((m, c) => m.max(c), all[0].clone());
		const middle = min.clone().add(max).multiplyScalar(0.5);
		const radius = (max.distanceTo(min) / 2) + 1;
		this.light.target.position.copy(middle);
		this.light.position.copy(middle).add(new Vector3(-0.42, 0.75, 0.5).normalize().multiplyScalar(radius * 2));
		Object.assign(this.light.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 0.1, far: radius * 4 });
		this.light.shadow.camera.updateProjectionMatrix();
	};

	// Where the camera has to be for everything to fit, and be in the middle, from the angle it's at
	private getView = () => {
		const right = new Vector3(Math.cos(this.angle), 0, -Math.sin(this.angle));
		const back = new Vector3(Math.sin(this.angle) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(this.angle) * Math.cos(PITCH));
		const up = new Vector3().crossVectors(back, right);
		const tanY = Math.tan((FIELD_OF_VIEW / 2) * (Math.PI / 180)) * 0.96;
		const tanX = tanY * this.camera.aspect;

		// For each side of the view, the furthest any corner pushes it out: then the camera goes where opposite sides balance
		const push = (axis: Vector3, tan: number) => {
			const over = Math.max(...this.corners.map(c => (c.dot(axis) / tan) + c.dot(back)));
			const under = Math.max(...this.corners.map(c => (-c.dot(axis) / tan) + c.dot(back)));
			return { distance: (over + under) / 2, offset: ((over - under) / 2) * tan };
		};
		const x = push(right, tanX);
		const y = push(up, tanY);
		return {
			target: right.multiplyScalar(x.offset).add(up.multiplyScalar(y.offset)),
			distance: Math.max(x.distance, y.distance, MIN_VIEW / (2 * tanY)),
			back: back
		};
	};

	private resize = () => {
		const width = this.container.clientWidth;
		const height = this.container.clientHeight;
		if ((width === 0) || (height === 0)) {
			return;
		}
		this.renderer.setSize(width, height);
		this.camera.aspect = width / height;
		this.camera.updateProjectionMatrix();
		// (Setting the size clears the picture, so it's drawn again before that can be seen)
		cancelAnimationFrame(this.frameID);
		this.draw();
	};

	private requestDraw = () => {
		if (!this.frameID && !this.disposed) {
			this.frameID = requestAnimationFrame(this.draw);
		}
	};

	private draw = () => {
		this.frameID = 0;
		if (this.corners.length === 0) {
			this.renderer.clear();
			return;
		}

		const elapsed = performance.now() - this.moveStart;
		const progress = this.moveTime ? Math.min(elapsed / this.moveTime, 1) : 1;
		const eased = 1 - ((1 - progress) ** 3);
		// New arrivals are put down one after another, but however many there are it doesn't take long
		const arriving = [ ...this.standing.values() ].filter(s => s.arriving).length;
		const stagger = this.moveTime ? Math.min(60, 400 / Math.max(arriving, 1)) : 0;
		let moving = progress < 1;
		this.standing.forEach(s => {
			if (!s.arriving) {
				s.object.position.lerpVectors(s.from, s.to, eased);
				return;
			}
			const t = this.moveTime ? Math.min(Math.max((elapsed - (s.order * stagger)) / this.moveTime, 0), 1) : 1;
			s.object.visible = t > 0;
			s.object.position.copy(s.to);
			s.object.position.y += 1.2 * ((1 - t) ** 2);
			moving = moving || (t < 1);
		});

		const view = this.getView();
		if (this.viewFrom && (progress < 1)) {
			view.target.lerpVectors(this.viewFrom.target, view.target, eased);
			view.distance = this.viewFrom.distance + ((view.distance - this.viewFrom.distance) * eased);
		}
		this.view = { target: view.target, distance: view.distance };
		this.camera.position.copy(view.target).addScaledVector(view.back, view.distance);
		this.camera.lookAt(view.target);
		this.renderer.render(this.scene, this.camera);

		if (moving) {
			this.requestDraw();
		}
	};

	private onPointerDown = (e: PointerEvent) => {
		if (e.button === 0) {
			this.renderer.domElement.setPointerCapture(e.pointerId);
			this.drag = { pointerID: e.pointerId, x: e.clientX };
		}
	};

	private onPointerMove = (e: PointerEvent) => {
		if (this.drag?.pointerID === e.pointerId) {
			this.turnBy((this.drag.x - e.clientX) * 0.005);
			this.drag.x = e.clientX;
		} else if (e.pointerType === 'mouse') {
			this.renderer.domElement.title = this.getNameAt(e.offsetX, e.offsetY);
		}
	};

	private onPointerUp = (e: PointerEvent) => {
		if (this.drag?.pointerID === e.pointerId) {
			this.drag = null;
		}
	};

	private getNameAt = (x: number, y: number) => {
		const raycaster = new Raycaster();
		raycaster.setFromCamera(new Vector2(((x / this.container.clientWidth) * 2) - 1, 1 - ((y / this.container.clientHeight) * 2)), this.camera);
		const standing = [ ...this.standing.values() ];
		const hit = raycaster.intersectObjects(standing.map(s => s.object))[0];
		return standing.find(s => s.object === hit?.object.parent)?.name ?? '';
	};
}
