import { AddEquation, ClampToEdgeWrapping, Color, CustomBlending, Float32BufferAttribute, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, MaxEquation, Mesh, OneFactor, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, Vector2, Vector3, Vector4, WebGLRenderTarget } from 'three';
import { ExitRun, ExitStage, span } from '@/components/panels/dice-stage/dice-exit-tools';

// How long it all takes, and when the die goes (as the pop of light covers it), in seconds
const DURATION = 0.9;
const GONE = 0.01;
// How big a puff is, beside the die it came from
const SIZE = 1.08;
// How many billows there are in a puff: the ones that burst out, the ones that come up after them, and the rest, which are thin veils
const BILLOWS = 44;
const FIRST = 22;
const LATER = 12;
// How far from where a die stood its smoke (and the smoke's shadow) can get, in units of the table
const REACH = 2.5;
// The most dice there can be
const MOST = 5;

// The smoke is drawn twice. First every billow is drawn into a picture of its own that isn't shown:
// how high the top of the smoke is at each point, and how much smoke there is under it.
// Then that picture is lit and drawn over the page, so that billows which meet are one cloud and not a pile of cut-outs.
// The picture has this many points to each pixel of the page, but is never more than so many across, however far apart the dice are
const DETAIL = 1.5;
const WIDEST = 2048;
// Heights and amounts are kept small enough to fit in a picture that only holds values up to 1, if that's the only kind there is
const HEIGHT_SCALE = 0.4;
const THICK_SCALE = 0.25;

const GRAIN = `
	uniform sampler2D uNoise;

	// The noise, smoothed so that no grid shows in it
	vec4 grain(vec2 p) {
		vec2 cell = floor(p);
		vec2 f = fract(p);
		f = f * f * (3.0 - (2.0 * f));
		return textureLod(uNoise, (cell + f + 0.5) / 256.0, 0.0);
	}
`;

const BILLOW_VERTEX = `
	uniform float uTime;
	uniform vec4 uRect;

	// Where the die was, and how big its puff is
	attribute vec4 aHeart;
	// Which way from there it goes, how far it gets, when it starts, and how soon the air stops it
	attribute vec4 aPlace;
	// Its size, whether it's a billow (0) or a thin veil of smoke (1), how far it turns, and how much smoke is in it
	attribute vec4 aShape;
	attribute vec4 aSeed;

	varying vec2 vLocal;
	varying vec4 vBillow;
	varying vec4 vSeed;
	varying vec4 vRoll;
	varying vec3 vPuff;

	void main() {
		float all = max(uTime, 0.0);
		float time = max(uTime - aPlace.z, 0.0);
		// The first billows are thrown out by the burst; the rest well up through the middle after them
		float first = step(aPlace.z, 0.0005);
		// It's thrown outward and the air stops it hard; after that it only swells and creeps
		float burst = 1.0 - exp(-time / aPlace.w);
		float creep = 1.0 - exp(-time / 0.6);
		float along = (mix(burst, 0.32 + (0.68 * burst), first) * 0.72) + (0.42 * creep);
		// Each billow wanders a little as it goes
		float angle = aPlace.x + ((aSeed.z - 0.5) * 1.4 * creep);
		vec3 way = vec3(cos(angle), 0.0, sin(angle));
		vec3 middle = aHeart.xyz + (way * aHeart.w * aPlace.y * along);
		float swell = 0.5 + (0.32 * burst) + (0.5 * creep);
		float size = aShape.x * aHeart.w * swell;

		// It comes up quickly, and it's torn away at the end of its life: some billows last longer than others
		float come = mix(smoothstep(0.0, 0.07, uTime - aPlace.z), 1.0, first);
		float life = mix(0.6, 1.15, aSeed.w) * mix(1.0, 0.62, aShape.y);
		float spent = smoothstep(0.3 * life, life, time);

		vLocal = position.xy;
		// Each billow turns as it goes, quickly at first, and its lumps roll outward over it
		float turn = (aSeed.x * 6.283) + (aShape.z * (1.0 - exp(-time / 0.3)));
		vec2 outward = normalize((viewMatrix * vec4(way, 0.0)).xy);
		float c = cos(turn);
		float s = sin(turn);
		vRoll = vec4(c, s, mat2(c, -s, s, c) * outward * ((0.5 * (1.0 - exp(-time / 0.22))) + (0.35 * time)));

		// The whole puff grows as its billows do
		float puff = aHeart.w * (0.5 + (0.42 * (1.0 - exp(-all / 0.07))) + (0.4 * (1.0 - exp(-all / 0.6))));

		vec4 heart = viewMatrix * vec4(aHeart.xyz, 1.0);
		vec4 view = viewMatrix * vec4(middle, 1.0);
		// Nothing shows before it starts
		view.xy += position.xy * size * step(0.0, uTime) * step(0.001, come * (1.0 - spent));
		// Where this is in the whole puff
		vPuff = vec3((view.xy - heart.xy) / puff, puff);
		gl_Position = projectionMatrix * view;
		gl_Position.xy = (gl_Position.xy - uRect.xy) * uRect.zw;

		// The same smoke in a bigger billow is thinner, and it drifts away into the air
		float amount = aShape.w * come * (1.0 - spent) * exp(-pow(all / 0.78, 2.0)) / (swell * swell * 1.4);
		vBillow = vec4(size, aShape.y, clamp(max(all / 0.85, spent), 0.0, 1.0), amount);
		vSeed = aSeed;
	}
`;

const BILLOW_FRAGMENT = `
	${GRAIN}

	varying vec2 vLocal;
	varying vec4 vBillow;
	varying vec4 vSeed;
	varying vec4 vRoll;
	varying vec3 vPuff;

	// The highest of four lumpy surfaces: rounded lumps, with creases where one gives way to the next
	float lumps(vec4 noise) {
		return clamp((max(max(noise.r, noise.g), max(noise.b, noise.a)) - 0.45) / 0.45, 0.0, 1.0);
	}

	void main() {
		if (dot(vLocal, vLocal) >= 1.0) {
			discard;
		}

		float age = vBillow.z;
		float veil = vBillow.y;
		vec2 at = mat2(vRoll.x, -vRoll.y, vRoll.y, vRoll.x) * vLocal;
		vec4 low = grain((at * 0.8) + (vSeed.xy * 256.0));
		vec2 q = at + ((low.rg - 0.5) * 0.5);
		// Billows on billows on billows, which roll outward: the small ones faster than the big ones they ride on
		vec2 r = q - vRoll.zw;
		vec4 big = grain((r * 2.3) + (vSeed.zw * 256.0));
		vec4 mid = grain(((r - (vRoll.zw * 0.4) + ((big.ba - 0.5) * 0.12)) * 5.3) + (vSeed.yx * 256.0));
		vec4 small = grain(((r - (vRoll.zw * 0.7)) * 11.0) + (vSeed.wz * 256.0));
		float detail = (0.52 * lumps(big)) + (0.36 * lumps(mid)) + (0.12 * lumps(small));

		// Its edge is eaten away, further and further as it ages
		float worn = mix(0.42, 1.25, pow(age, 1.5)) + (0.3 * veil);
		float inside = 1.0 - (dot(q, q) * 1.3) - (worn * (1.0 - detail));
		if (inside <= 0.0) {
			discard;
		}

		// Its edge is a front in some places and a haze in others, and all haze once it's old
		float soft = mix(mix(0.16, 0.5, low.b), 0.9, max(age, veil));
		float thick = vBillow.w * pow(smoothstep(0.0, soft, inside), 1.0 + (1.5 * age)) * (0.55 + (0.9 * detail));
		// The whole puff is a mound, and each billow is a swelling on it, with lumps of its own.
		// All the billows of a puff agree about the mound, so where two of them meet there's a crease and not a cliff
		float mound = vPuff.z * 0.5 * max(1.0 - (0.75 * dot(vPuff.xy, vPuff.xy)), 0.0);
		float height = mound + (vBillow.x * pow(inside, 0.75) * (0.4 + (0.6 * detail)) * (1.0 - (0.7 * veil)));

		// What's kept: the height of the top of the smoke, and how much of it there is
		gl_FragColor = vec4(height * ${HEIGHT_SCALE.toFixed(3)}, 0.0, 0.0, thick * ${THICK_SCALE.toFixed(3)});
	}
`;

const CLOUD_VERTEX = `
	uniform vec4 uRect;

	varying vec2 vUv;

	void main() {
		vUv = uv;
		gl_Position = vec4(uRect.xy + (position.xy * uRect.zw), 0.0, 1.0);
	}
`;

const CLOUD_FRAGMENT = `
	${GRAIN}

	uniform sampler2D uField;
	uniform vec2 uTexel;
	uniform vec2 uSpan;
	uniform float uUnit;
	uniform vec3 uLight;
	uniform vec3 uLit;
	uniform vec3 uShade;
	uniform vec4 uShadow;
	uniform vec2 uShadowShift;
	uniform float uFade;
	uniform vec4 uTear;
	uniform vec4 uDice[${MOST}];
	uniform vec3 uFlash;
	uniform vec3 uFlashColor;
	uniform float uAge;
	uniform vec3 uTint[${MOST}];
	uniform float uStain;

	varying vec2 vUv;

	// A blur that's so many pixels of the page wide is found this much further down the picture's smaller copies
	uniform float uFine;

	float thickAt(vec2 uv, float blur) {
		return textureLod(uField, uv, blur + uFine).a / ${THICK_SCALE.toFixed(3)};
	}

	// The shape of the smoke that the light falls on. Where there's hardly any smoke, it has no top to speak of
	float reliefAt(vec2 uv, float blur) {
		vec4 field = textureLod(uField, uv, blur + uFine);
		return (field.r / ${HEIGHT_SCALE.toFixed(3)}) * (1.0 - exp(-2.0 * field.a / ${THICK_SCALE.toFixed(3)}));
	}

	vec2 slopeAt(vec2 uv, float blur) {
		vec2 reach = uTexel * exp2(blur + uFine);
		return vec2(
			reliefAt(uv + vec2(reach.x, 0.0), blur) - reliefAt(uv - vec2(reach.x, 0.0), blur),
			reliefAt(uv + vec2(0.0, reach.y), blur) - reliefAt(uv - vec2(0.0, reach.y), blur)
		) * uTexel.x / (2.0 * reach.x * uUnit);
	}

	void main() {
		vec2 at = vUv * uSpan;

		// The pop: a burst of light where each die was
		float glow = 0.0;
		float wash = 0.0;
		if (uFlash.y > 0.003) {
			for (int n = 0; n < ${MOST}; ++n) {
				vec2 away = (at - uDice[n].xy) / (uDice[n].z * uFlash.x);
				float far = dot(away, away);
				float near = max(1.0 - far, 0.0);
				glow += uDice[n].w * near * near * (1.0 + (2.0 * near));
				// It lights the smoke round it from inside, less and less the further out
				wash += uDice[n].w * exp(-0.9 * far);
			}
			glow = min(glow * uFlash.y, 1.0);
			wash = min(wash * uFlash.y, 1.0);
		}

		// The air pulls the smoke about: a few slow eddies of different sizes, which carry it further the longer they have
		vec4 wide = grain((at * 0.42) + uTear.zw);
		vec4 close = grain((at * 1.25) + 61.0 - (uTear.zw * 1.6));
		vec2 uv = vUv + ((((wide.rg - 0.5) * uTear.x) + ((close.rg - 0.5) * uTear.y)) / uSpan);

		// As it thins it loses its edges
		float thick = thickAt(uv, max((uTear.x * 4.5) - 0.9, 0.0) - uFine);

		// Its shadow on the page is soft, and lies just beyond it, away from the sun
		float above = 0.5 * (thickAt(uv + uShadowShift, 2.5) + thickAt(uv + (uShadowShift * 1.6), 3.5));

		if (thick + above + glow <= 0.0005) {
			discard;
		}

		// Which way the top of the smoke faces: every lump of it, and the billow that lump is on
		// (once the smoke is thin and torn, only its broad shape is lit: every shred of it would show as a streak)
		float crisp = 1.0 - smoothstep(0.2, 0.55, uAge);
		crisp *= smoothstep(0.25, 1.2, thick);
		vec2 slope = (0.55 * crisp * slopeAt(uv, 0.5)) + (1.1 * mix(0.35, 1.0, crisp) * slopeAt(uv, 2.0)) + (1.2 * slopeAt(uv, 3.7));
		vec3 normal = normalize(vec3(-slope, 1.0));
		// Smoke is lit softly, well round onto its far side
		float facing = clamp((dot(normal, uLight) + 0.45) / 1.45, 0.0, 1.0);

		// And it shades itself: the more smoke there is between here and the sun, the less light gets here
		vec2 sunward = normalize(uLight.xy) * uTexel / uUnit;
		float between = (0.3 * thickAt(uv + (sunward * 0.07), 1.0)) + (0.3 * thickAt(uv + (sunward * 0.18), 2.0)) + (0.25 * thickAt(uv + (sunward * 0.36), 3.0)) + (0.15 * thickAt(uv + (sunward * 0.6), 4.0));
		float reached = exp(-0.8 * between);

		// Thin smoke has no sides to light: the light goes through it
		float body = 1.0 - exp(-1.2 * thick);
		// The dips between billows are darker
		float dip = clamp((reliefAt(uv, 3.0) - reliefAt(uv, 0.5)) * 6.0, 0.0, 1.0);
		float tone = mix(0.7, (0.12 + (0.88 * facing)) * (0.3 + (0.7 * reached)) * (1.0 - (0.35 * dip)) * 1.3, body);

		float alpha = (1.0 - exp(-thick)) * uFade;
		vec3 color = mix(uShade, uLit, clamp(tone, 0.0, 1.0));

		// For a moment the smoke has something of the die's colour in it
		if (uStain > 0.003) {
			vec4 stain = vec4(0.0);
			for (int n = 0; n < ${MOST}; ++n) {
				vec2 away = (at - uDice[n].xy) / (uDice[n].z * 3.0);
				float near = max(1.0 - dot(away, away), 0.0);
				stain += vec4(uTint[n], 1.0) * uDice[n].w * near * near;
			}
			color *= mix(vec3(1.0), stain.rgb / max(stain.a, 0.0001), min(stain.a * 4.0, 1.0) * uStain);
		}
		// The light is white at its heart and warmer at its edge. The smoke bursts out over it, lit from inside
		vec3 flash = mix(uFlashColor, vec3(1.0), glow * glow);
		color = mix(color, flash, 0.85 * wash);
		float halo = glow * uFlash.z;
		float lit = alpha + (halo * (1.0 - alpha));
		color = ((color * alpha) + (flash * halo * (1.0 - alpha))) / max(lit, 0.0001);
		alpha = lit;

		// Its shadow on the page, which it hides where it's over it
		float shadow = uShadow.a * (1.0 - exp(-0.5 * above));
		float total = alpha + (shadow * (1.0 - alpha));
		color = ((color * alpha) + (uShadow.rgb * shadow * (1.0 - alpha))) / max(total, 0.0001);

		// A little grain, so that its soft edges don't show as bands
		total += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;

		gl_FragColor = vec4(color, clamp(total, 0.0, 1.0));
		#include <colorspace_fragment>
	}
`;

// It's gone in a blink, and a puff of smoke rolls out and is torn away where it was
export const startSmoke = (stage: ExitStage): ExitRun => {
	const { renderer, camera } = stage;

	const dice = stage.dice.map(die => {
		// How far across the table the die reaches from its middle: its smoke has to cover it as it goes
		die.mesh.updateMatrixWorld();
		const corners = die.geometry.getAttribute('position');
		const corner = new Vector3();
		let reach = 0;
		for (let n = 0; n < corners.count; ++n) {
			corner.fromBufferAttribute(corners, n).applyMatrix4(die.mesh.matrixWorld);
			reach = Math.max(reach, Math.hypot(corner.x - die.mesh.position.x, corner.z - die.mesh.position.z));
		}
		return { die: die, middle: die.mesh.position.clone(), reach: reach };
	});

	// The part of the screen the smoke can reach, which is all that's drawn
	const screen = renderer.getSize(new Vector2());
	const reach = new Vector2(REACH * stage.pixelsPerUnit * 2 / screen.x, REACH * stage.pixelsPerUnit * 2 / screen.y);
	const min = new Vector2(1, 1);
	const max = new Vector2(-1, -1);
	const seen = dice.map(d => d.middle.clone().project(camera));
	seen.forEach(point => {
		min.set(Math.min(min.x, point.x - reach.x), Math.min(min.y, point.y - reach.y));
		max.set(Math.max(max.x, point.x + reach.x), Math.max(max.y, point.y + reach.y));
	});
	min.max(new Vector2(-1, -1));
	max.min(new Vector2(1, 1));
	const rectMiddle = min.clone().add(max).multiplyScalar(0.5);
	const rectHalf = max.clone().sub(min).multiplyScalar(0.5).max(new Vector2(0.001, 0.001));
	// Its size in pixels, and in units of the table
	const pixels = new Vector2(rectHalf.x * screen.x, rectHalf.y * screen.y);
	const extent = pixels.clone().divideScalar(stage.pixelsPerUnit);

	// The picture of the smoke. Dice that are far apart make for a big one, which gets less detail so that it's never too big to make
	const detail = Math.min(DETAIL, (WIDEST - 1) / Math.max(pixels.x, pixels.y));
	// It wants more room for its numbers than a picture usually has, but can make do without
	const roomy = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
	const field = stage.keep(new WebGLRenderTarget(Math.max(Math.ceil(pixels.x * detail), 4), Math.max(Math.ceil(pixels.y * detail), 4), {
		type: roomy ? HalfFloatType : UnsignedByteType,
		format: RGBAFormat,
		depthBuffer: false,
		generateMipmaps: true,
		minFilter: LinearMipmapLinearFilter,
		magFilter: LinearFilter,
		wrapS: ClampToEdgeWrapping,
		wrapT: ClampToEdgeWrapping
	}));

	const hearts: number[] = [];
	const places: number[] = [];
	const shapes: number[] = [];
	const seeds: number[] = [];
	const between = (from: number, to: number) => from + (Math.random() * (to - from));
	dice.forEach(d => {
		const size = d.reach * SIZE;
		const start = between(0, Math.PI * 2);
		// The puff isn't round: one side of it gets further than the other, and it bulges here and there
		const lead = between(0, Math.PI * 2);
		const bulge = between(0, Math.PI * 2);
		for (let n = 0; n < BILLOWS; ++n) {
			const angle = start + (n * 2.39996) + between(-0.9, 0.9);
			const far = 1 + (0.22 * Math.cos(angle - lead)) + (0.14 * Math.sin((3 * angle) + bulge));
			hearts.push(d.middle.x, d.middle.y, d.middle.z, size);
			// (the ones at the heart of it last the longest)
			seeds.push(Math.random(), Math.random(), Math.random(), (n < 4) ? 1 : Math.random());
			if (n < FIRST) {
				// The burst: billows all through the puff, a few of them big
				const out = (n === 0) ? 0 : Math.sqrt((n + between(0.1, 0.9)) / FIRST);
				places.push(angle, far * out, 0, between(0.045, 0.085));
				shapes.push((n % 4 === 0) ? between(0.5, 0.6) : between(0.28, 0.42), 0, between(-1.8, 1.8), between(1.3, 2.4) * ((n < 3) ? 1.7 : 1));
			} else if (n < FIRST + LATER) {
				// More smoke comes up through the middle after it, and rolls out over the top
				places.push(angle, far * between(0.3, 0.85), between(0.03, 0.3), between(0.1, 0.2));
				shapes.push(between(0.3, 0.46), 0, between(-1.8, 1.8), between(1.3, 2.2));
			} else {
				// And thin smoke is flung out ahead of it all
				places.push(angle, far * between(1, 1.35), 0, between(0.06, 0.11));
				shapes.push(between(0.34, 0.5), 1, between(-1.8, 1.8), between(0.7, 1.3));
			}
		}
	});

	const geometry = stage.keep(new InstancedBufferGeometry());
	geometry.setAttribute('position', new Float32BufferAttribute([ -1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0 ], 3));
	geometry.setIndex([ 0, 1, 2, 0, 2, 3 ]);
	geometry.setAttribute('aHeart', new InstancedBufferAttribute(new Float32Array(hearts), 4));
	geometry.setAttribute('aPlace', new InstancedBufferAttribute(new Float32Array(places), 4));
	geometry.setAttribute('aShape', new InstancedBufferAttribute(new Float32Array(shapes), 4));
	geometry.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array(seeds), 4));
	geometry.instanceCount = hearts.length / 4;

	const billowMaterial = stage.keep(new ShaderMaterial({
		uniforms: {
			uNoise: { value: stage.getNoise() },
			uTime: { value: -1 },
			uRect: { value: new Vector4(rectMiddle.x, rectMiddle.y, 1 / rectHalf.x, 1 / rectHalf.y) }
		},
		vertexShader: BILLOW_VERTEX,
		fragmentShader: BILLOW_FRAGMENT,
		transparent: true,
		depthTest: false,
		depthWrite: false,
		// The top of the smoke is the highest of the billows at each point; how much smoke there is adds up
		blending: CustomBlending,
		blendEquation: MaxEquation,
		blendSrc: OneFactor,
		blendDst: OneFactor,
		blendEquationAlpha: AddEquation,
		blendSrcAlpha: OneFactor,
		blendDstAlpha: OneFactor
	}));
	const billows = new Mesh(geometry, billowMaterial);
	billows.frustumCulled = false;
	const hidden = new Scene();
	hidden.add(billows);

	// The light on the smoke comes from where the sun is, but from lower down, so that the billows have a bright side and a dark one
	const sun = stage.sunDirection.clone().transformDirection(camera.matrixWorldInverse);
	const light = new Vector3(sun.x * 1.8, sun.y * 1.8, sun.z).normalize();

	// A die's colour, but not how dark it is (a black die's smoke isn't black), and only a hint of it
	const getTint = (face: Color) => {
		const most = Math.max(face.r, face.g, face.b, 0.0001);
		return new Vector3(face.r, face.g, face.b).multiplyScalar(0.4 / most).addScalar(0.6);
	};

	const cloudMaterial = stage.keep(new ShaderMaterial({
		uniforms: {
			uField: { value: field.texture },
			uRect: { value: new Vector4(rectMiddle.x, rectMiddle.y, rectHalf.x, rectHalf.y) },
			uTexel: { value: new Vector2(1 / field.width, 1 / field.height) },
			uSpan: { value: extent },
			uUnit: { value: 1 / (stage.pixelsPerUnit * detail) },
			uFine: { value: Math.log2(detail) },
			uLight: { value: light },
			// Pale smoke: on a dark page it's lit almost white; on a light one it has to be greyer than the page to be seen at all
			uLit: { value: stage.onDark ? new Vector3(0.64, 0.64, 0.63) : new Vector3(0.7, 0.71, 0.72) },
			uShade: { value: stage.onDark ? new Vector3(0.15, 0.16, 0.18) : new Vector3(0.2, 0.21, 0.24) },
			// Its shadow is a cool grey on a light page; on a dark one only black is darker than the page
			uShadow: { value: stage.onDark ? new Vector4(0, 0, 0, 0) : new Vector4(0.02, 0.03, 0.05, 0) },
			uShadowShift: { value: new Vector2() },
			uFade: { value: 1 },
			uTear: { value: new Vector4() },
			uNoise: { value: stage.getNoise() },
			// Where each die was (in units of the table, from the corner of what's drawn), and how big it was
			uDice: { value: Array.from({ length: MOST }, (_, n) => (n < dice.length) ? new Vector4((seen[n].x - min.x) * screen.x / (2 * stage.pixelsPerUnit), (seen[n].y - min.y) * screen.y / (2 * stage.pixelsPerUnit), dice[n].reach, 1) : new Vector4(0, 0, 1, 0)) },
			// The pop of light: on a light page there's nothing that light can add to, so it only whitens the smoke
			uFlash: { value: new Vector3(1, 0, stage.onDark ? 0.5 : 0.35) },
			uFlashColor: { value: stage.onDark ? new Vector3(1, 0.9, 0.66) : new Vector3(1, 1, 1) },
			uAge: { value: 0 },
			uTint: { value: Array.from({ length: MOST }, (_, n) => (n < dice.length) ? getTint(dice[n].die.face) : new Vector3(1, 1, 1)) },
			uStain: { value: 0 }
		},
		vertexShader: CLOUD_VERTEX,
		fragmentShader: CLOUD_FRAGMENT,
		transparent: true,
		depthTest: false,
		depthWrite: false
	}));
	const cloud = stage.add(new Mesh(stage.keep(new PlaneGeometry(2, 2)), cloudMaterial));
	cloud.frustumCulled = false;
	cloud.renderOrder = 10;

	return {
		duration: DURATION,
		update: k => {
			const time = k * DURATION;

			// The die is there until the smoke bursts over it, and then it isn't
			dice.forEach(d => d.die.mesh.visible = time < GONE);
			stage.setShadow((time < GONE) ? 1 : 0);

			cloud.visible = k < 1;
			if (!cloud.visible) {
				return;
			}

			// Before it starts there's nothing to see, but it's drawn all the same, so that the first puff doesn't have to wait for its shaders
			const started = k > 0;
			billowMaterial.uniforms.uTime.value = started ? time : -1;
			cloudMaterial.uniforms.uFade.value = 1 - span(k, 0.8, 1);
			cloudMaterial.uniforms.uTear.value.set(time, 0.4 * time, 0.3 * time, 0.2 * time);
			// The pop spreads from the heart of the die as it fades, and the die's colour goes out of the smoke more slowly
			cloudMaterial.uniforms.uFlash.value.setX(1 + (time * 10)).setY(started ? 1.8 * Math.exp(-time / 0.022) : 0);
			cloudMaterial.uniforms.uAge.value = time / DURATION;
			cloudMaterial.uniforms.uStain.value = started ? Math.exp(-time / 0.12) : 0;
			// The smoke's shadow goes before the smoke does: thin smoke casts none
			cloudMaterial.uniforms.uShadow.value.w = (stage.onDark ? 0.24 : 0.2) * (1 - span(time, 0.25, 0.6));
			cloudMaterial.uniforms.uShadowShift.value.set(sun.x, sun.y).multiplyScalar((0.2 + (0.2 * time)) / sun.z).divide(extent);

			const target = renderer.getRenderTarget();
			renderer.setRenderTarget(field);
			renderer.render(hidden, camera);
			renderer.setRenderTarget(target);
		}
	};
};
