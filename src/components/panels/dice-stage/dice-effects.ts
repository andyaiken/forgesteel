import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, Points, Scene, ShaderMaterial, Vector3 } from 'three';
import type { DiceLook, DieStyle } from '@/components/panels/dice-stage/dice-look';
import type { DiceSimulation, DieBounce } from '@/logic/dice-logic';

// What dice kick up as they're thrown: dust or sparks where they bounce, and a streak behind a fast one.
// The whole throw is known before it's shown, so nothing has to be noticed as it happens: each bounce has its time, and a streak is where the die was a moment ago

const MAX_PARTICLES = 320;

// How many pieces a streak is drawn in, and how far back in time it goes, in seconds
const STREAK_STEPS = 12;
const STREAK_TIME = 0.05;
// The speeds across the table, in units a second, at which a streak starts to show and is at its strongest
const STREAK_FROM = 18;
const STREAK_FULL = 40;

// If drawing is held up, a bounce that should have been seen longer ago than this isn't shown late
const TOO_LATE = 0.12;

// Only a bounce at least this hard (from 0 to 1) can be seen: a die that's rattling to a stop kicks nothing up
export const MIN_SEEN = 0.2;

// How hard a bounce is, from 0 (barely one) to 1
export const getBounceStrength = (bounce: DieBounce) => Math.min(Math.max((bounce.speed - 1.5) / 14, 0), 1);

interface Particle {
	position: Vector3;
	velocity: Vector3;
	// How quickly the air stops it, and how quickly it falls
	drag: number;
	gravity: number;
	age: number;
	life: number;
	// Its size when it starts and when it goes, in units of the table
	from: number;
	to: number;
	alpha: number;
	color: [ number, number, number ];
	// How many times longer than it's wide it is, along the way it's going
	stretch: number;
}

interface Streak {
	mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
	width: number;
}

const vertexShader = `
	attribute vec4 tint;
	attribute vec3 shape;
	uniform float uScale;
	varying vec4 vTint;
	varying vec2 vTurn;
	varying float vStretch;

	void main() {
		vTint = tint;
		vTurn = vec2(cos(shape.y), sin(shape.y));
		vStretch = shape.z;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
		gl_PointSize = shape.x * uScale;
	}
`;

const fragmentShader = `
	varying vec4 vTint;
	varying vec2 vTurn;
	varying float vStretch;

	void main() {
		vec2 p = (gl_PointCoord - 0.5) * 2.0;
		p = vec2(dot(p, vTurn), dot(p, vec2(-vTurn.y, vTurn.x)) * vStretch);
		float soft = 1.0 - smoothstep(0.0, 1.0, length(p));
		// Dust is soft all through; a spark is solid with a soft edge
		float amount = vTint.a * (vStretch > 1.5 ? min(soft * 2.5, 1.0) : soft);
		if (amount < 0.004) {
			discard;
		}
		gl_FragColor = vec4(vTint.rgb, amount);
	}
`;

const between = (min: number, max: number) => min + (Math.random() * (max - min));

export class DiceEffects {
	private readonly scene: Scene;
	private readonly points: Points<BufferGeometry, ShaderMaterial>;
	private particles: Particle[] = [];
	private streaks: Streak[] = [];

	private simulation: DiceSimulation | null = null;
	private styles: DieStyle[] = [];
	private look: DiceLook = 'plastic';
	private onDark = false;
	private last = 0;

	// `scale` is how many of the screen's pixels there are to a unit of the table
	constructor(scene: Scene, scale: number) {
		this.scene = scene;

		const geometry = new BufferGeometry();
		geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(MAX_PARTICLES * 3), 3));
		geometry.setAttribute('tint', new Float32BufferAttribute(new Float32Array(MAX_PARTICLES * 4), 4));
		// Its size, which way it points, and how stretched it is
		geometry.setAttribute('shape', new Float32BufferAttribute(new Float32Array(MAX_PARTICLES * 3), 3));
		geometry.setDrawRange(0, 0);

		this.points = new Points(geometry, new ShaderMaterial({
			vertexShader: vertexShader,
			fragmentShader: fragmentShader,
			uniforms: { uScale: { value: scale } },
			transparent: true,
			depthWrite: false
		}));
		this.points.frustumCulled = false;
	}

	// Gets ready for a throw that's about to be shown
	start = (simulation: DiceSimulation, styles: DieStyle[], look: DiceLook, onDark: boolean) => {
		this.clear();
		this.simulation = simulation;
		this.styles = styles;
		this.look = look;
		this.onDark = onDark;
		this.last = 0;
		this.scene.add(this.points);
		this.streaks = simulation.tracks.map((track, n) => {
			const geometry = new BufferGeometry();
			geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(STREAK_STEPS * 9), 3));
			geometry.setAttribute('color', new Float32BufferAttribute(new Float32Array(STREAK_STEPS * 12), 4));
			// Each step along it has a point in the middle and one at each side, where it's faded away to nothing
			geometry.setIndex(Array.from({ length: STREAK_STEPS - 1 }, (_, i) => [ 0, 1 ].flatMap(side => {
				const a = (i * 3) + side;
				return [ a, a + 1, a + 3, a + 1, a + 4, a + 3 ];
			})).flat());

			// A pale die's streak would be lost on a pale page, and a dark one's on a dark page
			const color = this.getFace(n).lerp(new Color(onDark ? '#ffffff' : '#30343c'), 0.35);
			const mesh = new Mesh(geometry, new MeshBasicMaterial({ color: color, vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide }));
			mesh.frustumCulled = false;
			mesh.visible = false;
			// Behind the dice, which hide where it starts
			mesh.renderOrder = -1;
			this.scene.add(mesh);
			return { mesh: mesh, width: track.definition.inradius * 1.15 };
		});
	};

	// Moves everything on to this many seconds into the throw. Returns the bounces that have happened since the last time
	update = (time: number): DieBounce[] => {
		const simulation = this.simulation;
		if (!simulation) {
			return [];
		}
		if (time >= simulation.duration) {
			this.clear();
			return [];
		}

		const last = this.last;
		this.last = time;
		const bounces = simulation.bounces.filter(b => (b.time > last) && (b.time <= time) && ((time - b.time) < TOO_LATE));
		bounces.forEach(this.kickUp);

		this.moveParticles(Math.min(Math.max(time - last, 0), 0.05), simulation.duration - time);
		this.streaks.forEach((streak, n) => this.drawStreak(simulation, streak, n, time));
		return bounces;
	};

	clear = () => {
		this.simulation = null;
		this.particles = [];
		this.points.geometry.setDrawRange(0, 0);
		this.points.removeFromParent();
		this.streaks.forEach(({ mesh }) => {
			mesh.removeFromParent();
			mesh.geometry.dispose();
			mesh.material.dispose();
		});
		this.streaks = [];
	};

	dispose = () => {
		this.clear();
		this.points.geometry.dispose();
		this.points.material.dispose();
	};

	private getFace = (die: number) => {
		const parts = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(this.styles[die].face);
		return new Color(parts ? `rgb(${parts[1]}, ${parts[2]}, ${parts[3]})` : this.styles[die].face);
	};

	private kickUp = (bounce: DieBounce) => {
		// The walls are the edges of the page: there's nothing there to raise dust from
		if (bounce.against === 'wall') {
			return;
		}

		const strength = getBounceStrength(bounce);
		if (strength < MIN_SEEN) {
			return;
		}

		const sparks = (this.look === 'metal') || (this.look === 'iridescent');
		const chips = (this.look === 'gem') || (this.look === 'glass') || (this.look === 'glitter');
		// Dust comes off the table; two dice that hit each other only throw sparks, or glints
		if (!sparks && !chips && (bounce.against === 'die')) {
			return;
		}

		if (sparks || chips) {
			const tint = this.getFace(bounce.die).lerp(new Color(this.onDark ? '#ffffff' : '#3c4a66'), 0.35).getRGB({ r: 0, g: 0, b: 0 }, 'srgb');
			const count = Math.round(3 + (strength * (sparks ? 8 : 5)));
			for (let n = 0; n < count; ++n) {
				const angle = Math.random() * Math.PI * 2;
				const speed = between(6, 9) + (strength * between(1, 6));
				// A spark cools from yellow to orange: some are cooler than others
				const heat = Math.random();
				this.add({
					position: new Vector3(bounce.x, bounce.y + 0.1, bounce.z),
					velocity: new Vector3(Math.cos(angle) * speed, between(1, 6), Math.sin(angle) * speed),
					drag: 3.5,
					gravity: 18,
					life: between(0.12, 0.24),
					from: sparks ? 0.42 : 0.28,
					to: 0.12,
					alpha: 0.7,
					color: sparks ? [ 1, (this.onDark ? 0.6 : 0.42) + (heat * 0.3), heat * (this.onDark ? 0.45 : 0.1) ] : [ tint.r, tint.g, tint.b ],
					stretch: sparks ? 5 : 2.4
				});
			}
			return;
		}

		const shade = this.onDark ? 0.78 : 0.42;
		const count = Math.round(10 + (strength * 14));
		const start = Math.random() * Math.PI * 2;
		for (let n = 0; n < count; ++n) {
			// All the way round, but not evenly
			const angle = start + (((n + between(-0.35, 0.35)) / count) * Math.PI * 2);
			const speed = between(2.5, 4) + (strength * between(2, 5));
			this.add({
				position: new Vector3(bounce.x + (Math.cos(angle) * 0.35), 0.05, bounce.z + (Math.sin(angle) * 0.35)),
				velocity: new Vector3(Math.cos(angle) * speed, 0.4, Math.sin(angle) * speed),
				drag: 6,
				gravity: 0,
				life: between(0.22, 0.38),
				from: 0.6,
				to: between(0.9, 1.3) + (strength * 0.4),
				alpha: 0.04 + (strength * 0.09),
				color: [ shade, shade * 0.98, shade * 0.95 ],
				stretch: 1
			});
		}
	};

	private add = (particle: Omit<Particle, 'age'>) => {
		if (this.particles.length < MAX_PARTICLES) {
			this.particles.push({ ...particle, age: 0 });
		}
	};

	private moveParticles = (dt: number, left: number) => {
		this.particles = this.particles.filter(p => {
			p.age += dt;
			return p.age < p.life;
		});

		const { position, tint, shape } = this.points.geometry.attributes;
		// Nothing is drawn once the throw is over, so whatever is left goes just before that
		const ending = Math.min(left / 0.12, 1);
		this.particles.forEach((p, n) => {
			p.velocity.multiplyScalar(Math.exp(-p.drag * dt));
			p.velocity.y -= p.gravity * dt;
			p.position.addScaledVector(p.velocity, dt);
			p.position.y = Math.max(p.position.y, 0.04);

			const k = p.age / p.life;
			position.setXYZ(n, p.position.x, p.position.y, p.position.z);
			tint.setXYZW(n, ...p.color, p.alpha * (1 - (k * k)) * ending);
			shape.setXYZ(n, p.from + ((p.to - p.from) * (1 - ((1 - k) ** 2))), Math.atan2(p.velocity.z, p.velocity.x), p.stretch);
		});
		[ position, tint, shape ].forEach(attribute => attribute.needsUpdate = true);
		this.points.geometry.setDrawRange(0, this.particles.length);
	};

	private drawStreak = (simulation: DiceSimulation, streak: Streak, n: number, time: number) => {
		const track = simulation.tracks[n];
		const rate = simulation.frameCount / simulation.duration;
		const at = (t: number) => {
			const frame = Math.min(Math.max(t * rate, 0), simulation.frameCount - 1);
			const a = Math.floor(frame);
			const b = Math.min(a + 1, simulation.frameCount - 1);
			const part = (axis: number) => track.positions[(a * 3) + axis] + ((track.positions[(b * 3) + axis] - track.positions[(a * 3) + axis]) * (frame - a));
			return { x: part(0), y: part(1), z: part(2) };
		};

		const here = at(time);
		const before = at(time - 0.02);
		const speed = Math.hypot(here.x - before.x, here.z - before.z) / 0.02;
		const strength = Math.min(Math.max((speed - STREAK_FROM) / (STREAK_FULL - STREAK_FROM), 0), 1);
		streak.mesh.visible = strength > 0;
		if (strength === 0) {
			return;
		}

		const { position, color } = streak.mesh.geometry.attributes;
		const path = Array.from({ length: STREAK_STEPS }, (_, i) => at(time - ((i / (STREAK_STEPS - 1)) * STREAK_TIME)));
		let across = { x: 0, z: 0 };
		path.forEach((point, i) => {
			const next = path[Math.min(i + 1, STREAK_STEPS - 1)];
			const previous = path[Math.max(i - 1, 0)];
			const dx = previous.x - next.x;
			const dz = previous.z - next.z;
			const length = Math.hypot(dx, dz);
			// At the start of a throw, all of the tail is where the die was thrown from
			across = (length > 1e-4) ? { x: -dz / length, z: dx / length } : across;

			const k = i / (STREAK_STEPS - 1);
			const width = streak.width * (1 - (k * 0.85));
			const alpha = 0.24 * strength * ((1 - k) ** 1.5);
			[ 1, 0, -1 ].forEach((side, part) => {
				position.setXYZ((i * 3) + part, point.x + (across.x * width * side), point.y, point.z + (across.z * width * side));
				color.setXYZW((i * 3) + part, 1, 1, 1, (side === 0) ? alpha : 0);
			});
		});
		position.needsUpdate = true;
		color.needsUpdate = true;
	};
}
