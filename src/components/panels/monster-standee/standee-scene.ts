import { BASE_COLORS, BASE_RADIUS, createBase, cutCard, loadImage } from '@/components/panels/monster-standee/standee-maker';
import { BufferGeometry, DirectionalLight, Group, Material, Mesh, MeshPhysicalMaterial, PCFShadowMap, PMREMGenerator, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Texture, WebGLRenderer } from 'three';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// A turn takes this many seconds
const TURN_TIME = 24;
// After being let go, how long it waits before turning again
const PAUSE = 2500;
const START_ANGLE = -0.45;
const FIELD_OF_VIEW = 26;

/**
 * A paper standee of a picture, cut out with a white border and stood in a plastic base, which can be turned.
 * It draws only when something has changed, and stops altogether while it's out of sight.
 */
export class StandeeScene {
	private readonly renderer: WebGLRenderer;
	private readonly scene = new Scene();
	private readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 50);
	private readonly standee = new Group();
	private readonly baseMaterial = new MeshPhysicalMaterial({ roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 });
	private readonly made: (BufferGeometry | Material | Texture)[] = [ this.baseMaterial ];
	private readonly resizeObserver: ResizeObserver;
	private readonly visibilityObserver: IntersectionObserver;

	// How far it reaches from the middle of the base, and how tall it is, to fit it in view
	private reach = BASE_RADIUS;
	private height = 2;
	private turning = false;
	private visible = false;
	private frameID = 0;
	private lastTime = 0;
	private drag: { pointerID: number, x: number, time: number } | null = null;
	// How fast it's spinning after being let go, in radians a millisecond
	private spin = 0;
	private turnAfter = 0;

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

		const light = new DirectionalLight('white', 1.35);
		light.position.set(-2.5, 5, 4);
		light.castShadow = true;
		light.shadow.mapSize.set(1024, 1024);
		light.shadow.radius = 5;
		light.shadow.bias = -0.0005;
		light.shadow.normalBias = 0.02;
		Object.assign(light.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
		this.scene.add(light);

		const floor = new Mesh(this.keep(new PlaneGeometry(12, 12)), this.keep(new ShadowMaterial({ opacity: 0.22 })));
		floor.rotation.x = -Math.PI / 2;
		floor.receiveShadow = true;
		this.scene.add(floor);

		this.standee.rotation.y = START_ANGLE;
		this.scene.add(this.standee);

		const canvas = this.renderer.domElement;
		canvas.addEventListener('pointerdown', this.onPointerDown);
		canvas.addEventListener('pointermove', this.onPointerMove);
		canvas.addEventListener('pointerup', this.onPointerUp);
		canvas.addEventListener('pointercancel', this.onPointerUp);

		this.resizeObserver = new ResizeObserver(this.resize);
		this.resizeObserver.observe(this.container);
		this.visibilityObserver = new IntersectionObserver(entries => {
			this.visible = entries[entries.length - 1].isIntersecting;
			this.lastTime = 0;
			this.requestDraw();
		});
		this.visibilityObserver.observe(this.container);
	}

	// Cuts out the picture and stands it up. This fails if the picture can't be read, or there's nothing in it.
	load = async (picture: string) => {
		const card = cutCard(await loadImage(picture), 4, this.renderer.capabilities.getMaxAnisotropy());
		card.made.forEach(this.keep);
		const base = createBase();
		base.made.forEach(this.keep);

		const mesh = new Mesh(card.geometry, card.materials);
		mesh.castShadow = true;
		const disc = new Mesh(base.disc, this.baseMaterial);
		const slot = new Mesh(base.slot, base.slotMaterial);
		disc.castShadow = true;
		disc.receiveShadow = true;
		this.standee.add(mesh, disc, slot);

		this.reach = Math.max(BASE_RADIUS, card.reach);
		this.height = card.height;
		this.resize();
	};

	setRole = (role: MonsterRoleType) => {
		this.baseMaterial.color.set(BASE_COLORS[role]);
		this.requestDraw();
	};

	setTurning = (turning: boolean) => {
		this.turning = turning;
		this.requestDraw();
	};

	turnBy = (angle: number) => {
		this.standee.rotation.y += angle;
		this.spin = 0;
		this.turnAfter = performance.now() + PAUSE;
		this.requestDraw();
	};

	dispose = () => {
		cancelAnimationFrame(this.frameID);
		this.visible = false;
		this.resizeObserver.disconnect();
		this.visibilityObserver.disconnect();
		this.made.forEach(thing => thing.dispose());
		this.renderer.dispose();
		this.renderer.forceContextLoss();
		this.renderer.domElement.remove();
	};

	private keep = <T extends BufferGeometry | Material | Texture>(thing: T) => {
		this.made.push(thing);
		return thing;
	};

	private resize = () => {
		const width = this.container.clientWidth;
		const height = this.container.clientHeight;
		if ((width === 0) || (height === 0)) {
			return;
		}

		this.renderer.setSize(width, height);
		this.camera.aspect = width / height;
		// Far enough back that it fits however it's turned, looking slightly down on it
		const half = Math.tan((FIELD_OF_VIEW / 2) * (Math.PI / 180));
		const distance = this.reach + Math.max(((this.height / 2) + 0.22) / half, (this.reach + 0.1) / (half * this.camera.aspect));
		this.camera.position.set(0, (this.height / 2) + (distance * 0.24), distance);
		this.camera.lookAt(0, (this.height / 2) - 0.03, 0);
		this.camera.updateProjectionMatrix();
		this.requestDraw();
	};

	private requestDraw = () => {
		if (this.visible && !this.frameID) {
			this.frameID = requestAnimationFrame(this.draw);
		}
	};

	private draw = (now: number) => {
		this.frameID = 0;
		const elapsed = this.lastTime ? Math.min(now - this.lastTime, 100) : 0;
		this.lastTime = now;

		if (!this.drag) {
			if (this.spin !== 0) {
				this.standee.rotation.y += this.spin * elapsed;
				this.spin *= Math.exp(-elapsed / 350);
				if (Math.abs(this.spin) < 0.00005) {
					this.spin = 0;
				}
			} else if (this.turning && (now >= this.turnAfter)) {
				this.standee.rotation.y += (elapsed / 1000) * ((2 * Math.PI) / TURN_TIME);
			}
		}

		this.renderer.render(this.scene, this.camera);
		if ((this.spin !== 0) || (this.turning && !this.drag)) {
			this.requestDraw();
		} else {
			this.lastTime = 0;
		}
	};

	private onPointerDown = (e: PointerEvent) => {
		if (e.button !== 0) {
			return;
		}
		this.renderer.domElement.setPointerCapture(e.pointerId);
		this.drag = { pointerID: e.pointerId, x: e.clientX, time: e.timeStamp };
		this.spin = 0;
	};

	private onPointerMove = (e: PointerEvent) => {
		if (this.drag?.pointerID !== e.pointerId) {
			return;
		}
		const angle = (e.clientX - this.drag.x) * 0.012;
		const elapsed = Math.max(e.timeStamp - this.drag.time, 1);
		this.standee.rotation.y += angle;
		this.spin = (this.spin * 0.6) + ((angle / elapsed) * 0.4);
		this.drag = { pointerID: e.pointerId, x: e.clientX, time: e.timeStamp };
		this.requestDraw();
	};

	private onPointerUp = (e: PointerEvent) => {
		if (this.drag?.pointerID !== e.pointerId) {
			return;
		}
		// If it was held still before being let go, or things aren't to move by themselves, it stays where it was put
		if ((e.timeStamp - this.drag.time > 80) || !this.turning) {
			this.spin = 0;
		}
		this.drag = null;
		this.turnAfter = performance.now() + PAUSE;
		this.requestDraw();
	};
}
