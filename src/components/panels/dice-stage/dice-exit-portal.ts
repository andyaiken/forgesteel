import { Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { ExitRun, ExitStage, LeavingDie, span } from '@/components/panels/dice-stage/dice-exit-tools';

// How long it all takes, in seconds, and when in it the ring is fully open, the first die drops, the ring starts to close, and it's shut
const DURATION = 1;
const OPENED = 0.22;
const FALLS = 0.15;
const CLOSING = 0.5;
const CLOSED = 0.72;

// How fast the ring turns, in radians a second
const SPIN = 9;
// How far the ring stands clear of the dice inside it, and the least it can
const CLEARANCE = 0.18;
const LEAST_CLEARANCE = 0.05;
// How far apart two rings keep: about the height of a flame
const GAP = 0.2;
// How far beyond the ring its light reaches: on a dark page, and on a light one
const REACH = 1.3;
const REACH_ON_LIGHT = 0.7;
// How high above the page the eye seems to be: something this far down the shaft looks half the size
const EYE = 3;
// How hard the dice are pulled down
const GRAVITY = 144;
// As far down as anything is followed
const DEEPEST = 15;
// The shaft is seen a little from the near side, so what's far down it is nearer the viewer: by this much of the ring's size, but never by more than so much
const LEAN = 0.26;
const MOST_LEAN = 0.34;

const TURN = Math.PI * 2;
const UP = new Vector3(0, 1, 0);
const WHITE = new Color(1, 1, 1);

const smooth = (t: number) => t * t * (3 - (2 * t));

// How far open the ring is: it springs open a little too far and settles, and it shuts faster and faster
const getOpen = (time: number) => {
	const u = span(time, 0, OPENED) - 1;
	const opened = 1 + (2.2 * (u ** 3)) + (1.2 * (u ** 2));
	return Math.max(opened * (1 - (span(time, CLOSING, CLOSED) ** 3)), 0);
};

// How far round the ring has turned: it spins up as it shuts
const getSpin = (time: number) => (SPIN * time) + (5 * (span(time, CLOSING, CLOSED) ** 2));

// As it shuts, the ring closes on the point far down the shaft where the dice went: how much of the way there it has gone
const getDrawnIn = (time: number) => {
	return smooth(span(time, CLOSING, CLOSED));
};

interface Disc {
	x: number;
	z: number;
	radius: number;
}

// The smallest circle that holds all of these
const enclose = (discs: Disc[]): Disc => {
	let x = discs.reduce((sum, d) => sum + d.x, 0) / discs.length;
	let z = discs.reduce((sum, d) => sum + d.z, 0) / discs.length;
	const reach = (d: Disc) => Math.hypot(d.x - x, d.z - z) + d.radius;
	// Step towards whichever is furthest away, by less each time
	for (let n = 1; n < 400; ++n) {
		const furthest = discs.reduce((a, b) => (reach(b) > reach(a)) ? b : a);
		x += (furthest.x - x) / (n + 1);
		z += (furthest.z - z) / (n + 1);
	}
	return { x: x, z: z, radius: Math.max(...discs.map(reach)) };
};

interface Member {
	die: LeavingDie;
	// How much of the table it covers, seen from above
	footprint: Disc;
}

const getFootprint = (die: LeavingDie): Disc => {
	const corner = new Vector3();
	const radius = Math.max(...die.definition.vertices.map(v => {
		corner.copy(v).applyQuaternion(die.mesh.quaternion);
		return Math.hypot(corner.x, corner.z);
	}));
	return { x: die.mesh.position.x, z: die.mesh.position.z, radius: radius * die.scale };
};

// The rings the dice go through, and which dice go through each. A die by itself has a ring of its own.
// Dice too close together for a ring each share one that's big enough for them all: two rings that overlapped would look like a mistake
const gather = (dice: LeavingDie[]) => {
	let groups: Member[][] = dice.map(die => [ { die: die, footprint: getFootprint(die) } ]);
	let tight = groups.map(group => enclose(group.map(member => member.footprint)));
	for (;;) {
		// Of the groups whose rings couldn't be kept apart, the two that are furthest into each other become one
		let best: { a: number, b: number, over: number } | null = null;
		for (let a = 0; a < groups.length; ++a) {
			for (let b = a + 1; b < groups.length; ++b) {
				const over = tight[a].radius + tight[b].radius + (2 * LEAST_CLEARANCE) + GAP - Math.hypot(tight[a].x - tight[b].x, tight[a].z - tight[b].z);
				if ((over > 0) && (!best || (over > best.over))) {
					best = { a: a, b: b, over: over };
				}
			}
		}
		if (!best) {
			break;
		}
		const { a, b } = best;
		groups = [ ...groups.filter((_, n) => (n !== a) && (n !== b)), [ ...groups[a], ...groups[b] ] ];
		tight = groups.map(group => enclose(group.map(member => member.footprint)));
	}

	// Each ring stands clear of its dice, but draws in where another ring is close
	const rings = tight.map(ring => ({ ...ring, radius: ring.radius + CLEARANCE }));
	for (let pass = 0; pass < 4; ++pass) {
		for (let a = 0; a < rings.length; ++a) {
			for (let b = a + 1; b < rings.length; ++b) {
				const over = rings[a].radius + rings[b].radius + GAP - Math.hypot(rings[a].x - rings[b].x, rings[a].z - rings[b].z);
				const give = [ rings[a].radius - tight[a].radius - LEAST_CLEARANCE, rings[b].radius - tight[b].radius - LEAST_CLEARANCE ];
				if ((over > 0) && (give[0] + give[1] > 0)) {
					const drawn = Math.min(over, give[0] + give[1]) / (give[0] + give[1]);
					rings[a].radius -= drawn * give[0];
					rings[b].radius -= drawn * give[1];
				}
			}
		}
	}

	return groups.map((group, n) => ({ ring: rings[n] as Disc, members: group }));
};

const FIRE = `
	const float TURN = 6.2831853;
	const float EYE = ${EYE.toFixed(1)};

	// What fire looks like as it gets hotter: dull red, orange, yellow, and white at its hottest
	vec3 fire(float heat) {
		return vec3(
			clamp(heat * 2.5, 0.0, 1.0),
			pow(clamp((heat * 1.25) - 0.12, 0.0, 1.0), 1.7),
			pow(clamp((heat * 1.5) - 0.75, 0.0, 1.0), 2.5)
		);
	}
`;

const FLARE = `
	uniform vec4 uJets;

	// How hard the ring burns at each place on it. It burns hardest in a few places, which go round with it:
	// each is a head of flame, with a tail of flame behind it
	float flare(float angle) {
		vec4 from = mod(angle - uJets + (TURN * 0.5), TURN) - (TURN * 0.5);
		vec4 head = exp(-(from * from) / 0.02);
		vec4 tail = exp(min(from, 0.0) / 0.75) * step(from, vec4(0.0)) * 0.7;
		return dot(max(head, tail), vec4(1.0, 0.85, 0.7, 0.55));
	}
`;

const GATE_VERTEX = `
	uniform float uRadius;
	uniform float uReach;
	uniform float uBurn;
	uniform float uSnap;
	varying vec2 vAt;

	void main() {
		// The square is big enough for the ring and the light it throws round itself. Before the fire is lit it takes up no room at all
		vec3 at = position * ((uBurn + uSnap > 0.0) ? uRadius + uReach : 0.0);
		// Where this is on the table, from the middle of the square: x to the right, y towards the viewer
		vAt = vec2(at.x, -at.y);
		gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
	}
`;

const GATE_FRAGMENT = `
	uniform sampler2D uNoise;
	uniform float uTime;
	uniform float uRadius;
	uniform float uReach;
	uniform float uOpen;
	uniform float uSpin;
	uniform float uBurn;
	uniform float uFlash;
	uniform float uSnap;
	uniform float uSeed;
	uniform float uPixel;
	uniform float uAround;
	uniform float uDark;
	uniform vec2 uMiddle;
	uniform vec2 uPoint;
	varying vec2 vAt;

	${FIRE}
	${FLARE}

	// The noise, four different patterns at once, at a grain that goes this many times round the ring and then comes back to where it started.
	// It's eased from each value to the next, so that no grid shows in it, and spread back out so that it still runs from dark to light
	vec4 grain(vec2 p, float cells) {
		vec2 cell = floor(p);
		vec2 f = fract(p);
		f = f * f * (3.0 - (2.0 * f));
		float level = log2(256.0 / cells);
		return clamp(((textureLod(uNoise, (cell + f + 0.5) / cells, level) - 0.5) * exp2(level) * 0.9) + 0.5, 0.0, 1.0);
	}

	// How far the wall of the shaft stands out at each place on it: big lumps, and small ones on them
	float relief(vec2 p) {
		return (grain(p * vec2(0.5, 0.6), uAround * 0.5).r * 0.5) + (grain(p + 5.0, uAround).b * 0.32) + (grain(vec2((p.x * 4.0) + (p.y * 2.3), (p.y * 3.1) + 3.0), uAround * 4.0).g * 0.18);
	}

	void main() {
		float radius = uRadius * uOpen;
		vec2 fromMiddle = vAt - uMiddle;
		float r = length(fromMiddle);
		// Where round the ring this is, on a ring that's spinning: as an angle, and in turns
		float angle = atan(fromMiddle.y, fromMiddle.x) - uSpin;
		float place = (angle / TURN) + uSeed;

		// The ring isn't a true circle: it bulges and dips in two or three places, which go round with it and come and go
		float wander = (0.55 * sin((angle * 2.0) + (uTime * 2.3) + (uSeed * 40.0))) + (0.45 * sin((angle * 3.0) - (uTime * 3.1) + (uSeed * 90.0)));
		float edge = r - (radius * (1.0 + (0.045 * wander)));

		// How hard it's burning here: it flickers, and it's never the same all the way round
		vec4 flicker = grain(vec2((place * 16.0) + (uTime * 1.1), uTime * 6.0), 16.0);
		float heat = (0.3 + (1.7 * flare(angle))) * (0.65 + (0.7 * flicker.r));

		// Tongues of flame stand out from the ring, taller where it burns harder, and are left behind as it turns.
		// On the inside they're short: the shaft draws them down
		float tall = 0.035 + (0.12 * heat);
		float through = (edge > 0.0) ? edge / tall : -edge / (tall * 0.4);
		vec2 lick = vec2((place * uAround) + (edge * 3.0) + (uTime * 2.0), (edge * 7.0) - (uTime * 4.5));
		float curl = (grain(lick, uAround).r * 0.62) + (grain((lick * 2.0) + 40.0, uAround * 2.0).g * 0.38);
		float tongue = smoothstep(0.0, 0.45, (curl * 1.5) - through);
		float flame = tongue * heat * (1.0 - (0.7 * clamp(through / 1.5, 0.0, 1.0)));

		// Along the ring itself runs a thin line that's white-hot: not a whole line, but arcs and beads of it
		float thin = max(0.008 + (0.007 * heat), uPixel * 1.25);
		vec4 bead = grain(vec2((place * uAround * 4.0) - (uTime * 9.0), uTime * 3.0), uAround * 4.0);
		float arcs = smoothstep(0.42, 0.7, (bead.b * 0.55) + (flicker.g * 0.4) + (0.12 * heat));
		float line = exp(-(edge * edge) / (thin * thin)) * arcs * (0.3 + (0.55 * heat));

		float hot = ((flame * 0.45) + line) * uBurn;
		// While the ring is small, its fire fills it; and as it snaps shut, there's a flash where it closed
		hot += min(uFlash * 3.0, 1.0) * (1.0 - smoothstep(0.1, 0.5, radius)) * exp(-(r * r) / ((radius * radius) + 0.004)) * (0.35 + (0.5 * curl)) * uBurn;
		hot += uSnap * ((2.0 * exp(-(r * r) / 0.003)) + (0.4 * exp(-(r * r) / 0.03)));

		// The fire lights the page around it: most beside where it burns hardest
		float past = max(edge, 0.0);
		vec4 beside = mod(angle - uJets + (TURN * 0.5), TURN) - (TURN * 0.5);
		float warm = (0.45 + (0.9 * dot(exp(-(beside * beside) / 0.9), vec4(0.4, 0.34, 0.28, 0.22)))) * (0.8 + (0.4 * flicker.b)) * min(uBurn, 1.6);
		float glow = ((0.3 * exp(-past / 0.09)) + (0.2 / (1.0 + ((past * past) / 0.16)))) * warm;
		// As it opens, light bursts out from under the dice; as it shuts, from where it closed
		glow += uFlash * 0.5 * exp(-past / 0.3);
		glow += uSnap * 0.5 * exp(-(r * r) / 0.2);
		vec4 light = vec4(vec3(1.0, 0.34, 0.04) * glow, glow);
		// A light page can't be made any brighter. There the fire browns it instead, close by
		float scorch = (((0.22 * exp(-past / 0.05)) + (0.04 * exp(-past / 0.25))) * min(uBurn, 1.2)) + (uSnap * 0.4 * exp(-(r * r) / 0.03));
		light = mix(vec4(vec3(0.3, 0.1, 0.02) * scorch, scorch), light, uDark);
		// There's none left by the edge of the square
		light *= 1.0 - smoothstep(0.7, 1.0, (length(vAt) - uRadius) / uReach);

		// Inside the ring is a shaft. It's seen from above and a little to the near side, so it leans towards the viewer as it goes down:
		// the wall at each depth is a smaller circle, nearer the point that everything down there makes for
		vec2 point = uPoint - uMiddle;
		vec2 fromPoint = fromMiddle - point;
		float a = (radius * radius) - dot(point, point);
		float b = dot(fromPoint, point);
		// How big things look at this depth: 1 at the top of the shaft, and nothing at all at the point
		float q = clamp((b + sqrt(max((b * b) + (a * dot(fromPoint, fromPoint)), 0.0))) / max(a, 0.00001), 0.0, 1.0);
		vec2 onWall = fromPoint + (point * q);
		float around = (atan(onWall.y, onWall.x) / TURN) + uSeed;
		float depth = ((1.0 / max(q, 0.04)) - 1.0) * EYE;
		float down = log2(1.0 + depth);

		// The wall of the shaft is rough and broken. It turns slowly, and is drawn down
		vec2 wall = vec2((around * uAround) - (down * 1.2) - (uTime * 0.7), (down * 3.0) - (uTime * 1.0) + (0.7 * sin((around * TURN * 3.0) + (uSeed * 50.0))) + (0.4 * sin((around * TURN * 7.0) + (uSeed * 20.0))));
		float here = relief(wall);
		// The light comes down it from the fire, all but along it. Whatever juts out catches the light on top, and throws a long shadow down the wall below
		float ledge = clamp(0.25 + ((relief(wall + vec2(0.0, 0.12)) - here) * 6.0), 0.0, 1.6);
		for (int i = 1; i <= 3; i ++) {
			float above = float(i) * 0.2;
			ledge *= 1.0 - (0.8 * smoothstep(0.0, 0.06, relief(wall - vec2(0.0, above)) - here - (above * 0.3)));
		}
		vec4 strand = grain(vec2(wall.x * 2.0, (wall.y * 0.25) + 7.0), uAround * 2.0);
		vec4 grit = grain(wall * vec2(8.0, 6.0), uAround * 8.0);
		float rock = (0.15 + (2.2 * strand.r * strand.r * strand.g)) * ledge;
		// The fire lights the wall just under it, most under the heads of flame, and that light is soon lost; a duller light gets further down
		vec4 under = mod(atan(onWall.y, onWall.x) - uSpin - uJets + (TURN * 0.5), TURN) - (TURN * 0.5);
		float lamp = (0.1 + (1.6 * dot(exp(-(under * under) / 0.3), vec4(1.0, 0.85, 0.7, 0.55)))) * (0.7 + (0.6 * flicker.b)) * uBurn;
		float lit = rock * ((lamp * 1.1 * exp(-depth / 0.35)) + ((0.05 + (0.12 * lamp)) / (1.0 + ((depth * depth) / 0.6))));
		// Specks in it catch the light
		lit += smoothstep(0.86, 0.97, grit.b) * strand.b * lamp * 0.5 / (1.0 + (depth * depth));
		// The page has an edge where it's cut, which the fire above it leaves dark
		lit *= 1.0 - (0.85 * smoothstep(-0.05, -0.015, edge));
		vec3 shaft = fire(lit);

		// The shaft inside the ring and the lit page outside it, and the fire over both
		float inside = (1.0 - smoothstep(-uPixel, uPixel, edge)) * min(radius / uPixel, 1.0);
		vec4 below = mix(light, vec4(shaft, 1.0), inside);
		float cover = clamp(hot * 2.4, 0.0, 1.0);
		vec4 whole = vec4(fire(max(hot, 0.4)) * cover, cover) + (below * (1.0 - cover));

		gl_FragColor = vec4(whole.rgb / max(whole.a, 0.0001), whole.a);
		#include <colorspace_fragment>
	}
`;

const SPARK_VERTEX = `
	// Where and when it's struck, and how long it lasts
	attribute vec4 aBorn;
	// How it's flung across the page (which way and how fast), how quickly it slows, and how thick it is.
	// One that falls into the shaft has instead how far from the middle it starts, where round the shaft, and how fast it goes round
	attribute vec4 aFlung;
	// How hot it is, where it is in its flickering, and how much its path bends. One that falls into the shaft has instead of that how far the shaft leans, and then how fast it sinks
	attribute vec4 aKind;
	uniform float uTime;
	uniform float uPixel;
	uniform vec2 uSlant;
	varying vec2 vOn;
	varying float vLong;
	varying float vHeat;
	varying float vFade;

	const float EYE = ${EYE.toFixed(1)};

	// Where a spark is at a given age: where it's seen on the table, how far under the table it is, and how big it looks there
	vec4 placeAt(float age) {
		if (aKind.w == 0.0) {
			// It slows down as it goes, and its path bends a little
			float gone = (1.0 - exp(-aFlung.z * age)) / aFlung.z;
			float bend = aKind.z * gone * 0.5;
			vec2 way = aFlung.xy * gone;
			return vec4(aBorn.xy + vec2((way.x * cos(bend)) - (way.y * sin(bend)), (way.x * sin(bend)) + (way.y * cos(bend))), 0.0, 1.0);
		}
		// It winds round the shaft as it drops, drawn in towards the middle, and shrinks towards the point that everything down there makes for
		float depth = (aKind.w * age) + (12.0 * age * age);
		float size = EYE / (EYE + depth);
		float angle = aFlung.y + (aFlung.z * age);
		float away = aFlung.x * (1.0 - (0.6 * age / aBorn.w));
		return vec4(aBorn.xy + vec2(0.0, aKind.z * (1.0 - size)) + (away * size * vec2(cos(angle), sin(angle))), depth, size);
	}

	void main() {
		float age = uTime - aBorn.z;
		float spent = age / aBorn.w;
		if ((spent <= 0.0) || (spent >= 1.0)) {
			// It isn't alight: it's put where it can't be seen
			gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
			return;
		}

		// It's drawn as a streak, from where it was a moment ago to where it is
		vec4 head = placeAt(age);
		vec2 going = head.xy - placeAt(max(age - ((aKind.w == 0.0) ? 0.028 : 0.014), 0.0)).xy;
		float streak = length(going);
		vec2 along = (streak > 0.00001) ? going / streak : vec2(1.0, 0.0);
		vec2 across = vec2(-along.y, along.x);
		// It's never too thin to draw: one that would be is fainter instead
		float wanted = aFlung.w * (1.0 - (0.4 * spent)) * head.w;
		float thick = max(wanted, uPixel * 0.8);
		vec2 corner = head.xy + (along * (((position.x - 1.0) * streak) + (((position.x * 2.0) - 1.0) * thick))) + (across * position.y * thick);

		vOn = position.xy;
		vLong = streak / thick;
		// It cools as it goes, and flickers
		vHeat = aKind.x * (1.0 - spent) * (0.8 + (0.2 * sin((age * 60.0) + aKind.y))) * sqrt(head.w);
		vFade = (1.0 - smoothstep(0.6, 1.0, spent)) * (wanted / thick);
		// One that's down the shaft is put that far under the table, so that it passes in front of whatever is deeper, and behind whatever isn't
		float height = 0.06 - head.z;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(corner.x + (height * uSlant.x), height, corner.y + (height * uSlant.y), 1.0);
	}
`;

const SPARK_FRAGMENT = `
	uniform float uDark;
	varying vec2 vOn;
	varying float vLong;
	varying float vHeat;
	varying float vFade;

	${FIRE}

	void main() {
		// How far this is from the line down the middle of the streak, whose head is at 0 and whose tail is behind it
		float along = (vOn.x * (vLong + 2.0)) - (vLong + 1.0);
		float off = length(vec2(along - clamp(along, -vLong, 0.0), vOn.y));
		// It's brightest at its head
		float tail = clamp(1.0 + (along / max(vLong, 0.001)), 0.0, 1.0);
		float core = exp(-off * off * 4.5) * mix(0.2, 1.0, tail * tail);

		// It's much the same heat all the way along, and fainter towards its tail and its edges.
		// On a light page it can't be seen once it's cooler than red, nor while it's hotter than yellow
		float heat = clamp(vHeat * mix(0.6, 1.0, core), mix(0.3, 0.2, uDark), mix(0.62, 2.0, uDark));
		gl_FragColor = vec4(fire(heat), clamp(core * 1.8, 0.0, 1.0) * vFade);
		#include <colorspace_fragment>
	}
`;

const LIT_VERTEX = `
	uniform vec3 uCentre;
	uniform float uSize;
	varying vec3 vPlace;
	varying vec3 vNormal;
	varying vec2 vUv;

	void main() {
		vUv = uv;
		vNormal = normalize(mat3(modelMatrix) * normal);
		// Where this is on the die as it really is, from the middle of the ring: the die is only drawn smaller, and nearer the far end of the shaft, as distance makes it look
		vPlace = uCentre + ((mat3(modelMatrix) * position) / uSize);
		gl_Position = projectionMatrix * (modelViewMatrix * vec4(position, 1.0));
	}
`;

const LIT_FRAGMENT = `
	uniform sampler2D map;
	uniform vec3 uEye;
	uniform float uRadius;
	uniform float uSpin;
	uniform float uBurn;
	uniform float uLost;
	uniform float uDeep;
	uniform float uShown;
	// How much of the light that falls on it the die scatters, how much it mirrors when it's seen face on, how blurred what it mirrors is, and how much its mirror takes its own colour
	uniform vec4 uSurface;
	// The colour of what it's cut from, if it's a gemstone
	uniform vec3 uTint;
	varying vec3 vPlace;
	varying vec3 vNormal;
	varying vec2 vUv;

	${FIRE}
	${FLARE}

	// The flames stand this high above the page
	const float HIGH = 0.3;

	// The light that falls here from one place on the ring
	float from(float angle, vec3 normal) {
		vec3 to = vec3(cos(angle + uSpin) * uRadius, HIGH, sin(angle + uSpin) * uRadius) - vPlace;
		float far = dot(to, to) + 0.08;
		// It gets a little way round the corner, as light from something as wide as a flame does
		float facing = max((dot(normal, to) * inversesqrt(far)) + 0.15, 0.0) / 1.15;
		return facing * facing * facing / far;
	}

	void main() {
		vec3 normal = normalize(vNormal);
		vec4 paint = texture2D(map, vUv);
		paint.rgb *= uTint;

		// The light that falls on it from the fire: a little from all the way round the ring, and most from the heads of flame
		float lit = 0.0;
		for (int i = 0; i < 6; i ++) {
			lit += 0.07 * from(float(i) * TURN / 6.0, normal);
		}
		// One head burns a good deal harder than the others, so the light has a side it comes from, which goes round
		lit += dot(vec4(from(uJets.x, normal), from(uJets.y, normal), from(uJets.z, normal), from(uJets.w, normal)), vec4(1.7, 0.6, 0.35, 0.25));
		lit *= uRadius * uBurn * 0.5;

		// The ring itself, mirrored in it: the line of sight bounces off the die, and where that meets the page is either in the fire or not
		vec3 mirrored = reflect(-uEye, normal);
		float reach = (HIGH - vPlace.y) / ((abs(mirrored.y) > 0.0001) ? mirrored.y : 0.0001);
		float glint = 0.0;
		if (reach > 0.0) {
			vec2 met = vPlace.xz + (mirrored.xz * reach);
			float off = length(met) - uRadius;
			float blur = 0.06 + (uSurface.z * reach);
			glint = exp(-(off * off) / (blur * blur)) * (0.3 + (1.7 * flare(atan(met.y, met.x) - uSpin))) * (0.06 / blur) * uBurn;
		}
		// Seen edge on, anything is a mirror
		float mirror = uSurface.y + ((1.0 - uSurface.y) * pow(1.0 - max(dot(normal, uEye), 0.0), 5.0));

		// Where the fire's light is strong it's yellow, and where it's weak a dull orange
		vec3 glow = 1.0 - exp(-lit * mix(vec3(3.0, 0.8, 0.08), vec3(2.0, 0.22, 0.01), uDeep));
		vec3 shine = mix(vec3(1.0), paint.rgb, uSurface.w) * mirror;
		vec3 colour = (paint.rgb * uSurface.x * paint.a * glow) + (shine * ((glow * min(0.15 / mirror, 1.5)) + (glint * 9.0 * vec3(1.0, 0.6, 0.22))));
		// Down the shaft, the light it was thrown in is lost: this much of it. What's drawn here goes over the die as it was drawn, darkening that and adding the fire's light
		gl_FragColor = vec4(colour * uShown, uLost);
		#include <colorspace_fragment>
	}
`;

// A ring of fire opens in the page under it, it drops away down the shaft inside, and the ring snaps shut
export const startPortal = (stage: ExitStage): ExitRun => {
	// How big one of the screen's pixels is on the table
	const pixel = 1 / (stage.pixelsPerUnit * stage.renderer.getPixelRatio());
	// The table is looked at a little from the near side: the way to the eye, and how far along the table the line of sight goes for each unit it drops
	const sight = stage.camera.getWorldDirection(new Vector3());
	const slant = new Vector2(sight.x / sight.y, sight.z / sight.y);
	const eye = sight.clone().negate();

	const square = stage.keep(new PlaneGeometry(2, 2));
	const born: number[] = [];
	const flung: number[] = [];
	const kind: number[] = [];

	const gates = gather(stage.dice).map(({ ring, members }) => {
		const size = ring.radius;
		// What's far down the shaft is this much nearer the viewer than the ring is
		const lean = Math.min(LEAN * ring.radius, MOST_LEAN);
		// The ring burns hardest in a few places, which go round with it
		const first = Math.random() * TURN;
		const jets = [ 0, 1, 2, 3 ].map(n => first + ((n + (Math.random() * 0.6)) * TURN / 4));

		// The ring, its light on the page and the shaft inside it are all drawn on a square that lies on the table
		const material = stage.keep(new ShaderMaterial({
			uniforms: {
				uNoise: { value: stage.getNoise() },
				uTime: { value: 0 },
				uRadius: { value: ring.radius },
				uReach: { value: stage.onDark ? REACH : REACH_ON_LIGHT },
				uOpen: { value: 0 },
				uSpin: { value: 0 },
				uBurn: { value: 0 },
				uFlash: { value: 0 },
				uSnap: { value: 0 },
				uSeed: { value: Math.random() },
				uPixel: { value: pixel },
				// The fire's pattern comes round to where it started: there's a whole number of pieces of it round the ring, each about as long whatever size the ring is
				uAround: { value: 2 ** Math.round(Math.log2(31 * ring.radius)) },
				uDark: { value: stage.onDark ? 1 : 0 },
				uMiddle: { value: new Vector2() },
				uPoint: { value: new Vector2(0, lean) },
				uJets: { value: new Vector4(...jets) }
			},
			vertexShader: GATE_VERTEX,
			fragmentShader: GATE_FRAGMENT,
			transparent: true,
			depthWrite: false
		}));
		const mesh = stage.add(new Mesh(square, material));
		mesh.rotation.x = -Math.PI / 2;
		mesh.position.set(ring.x, 0.03, ring.z);
		mesh.renderOrder = 1;

		// Every spark's whole life is decided now: when and where on the ring it's struck, how it's flung and how long it lasts
		const strike = (time: number, hard: number, fine: boolean) => {
			// Most are struck from the heads of flame, or from just behind them
			const jet = jets[Math.floor(Math.random() * jets.length)] - ((Math.random() ** 2) * 0.6) + ((Math.random() - 0.5) * 0.2);
			const angle = ((Math.random() < 0.65) ? jet : Math.random() * TURN) + getSpin(time);
			const radius = ring.radius * getOpen(time);
			const middle = ring.z + (lean * getDrawnIn(time));
			// It's flung the way the ring is turning, and outwards: the more so while the ring is growing. A few go a long way
			const growing = ring.radius * (getOpen(time + 0.01) - getOpen(time - 0.01)) / 0.02;
			const far = !fine && (Math.random() < (stage.onDark ? 0.06 : 0.025));
			const round = (far ? 6 + (Math.random() * 4) : fine ? 1 + (Math.random() * 3.5) : 1.5 + ((Math.random() ** 2) * 7)) * hard;
			const outward = ((Math.random() ** 2) * (fine ? 1.5 : 3) * hard) + (Math.min(Math.max(growing, 0), 8) * (0.1 + (Math.random() * 0.35)));
			// On a light page they're only marks on it, so there they're gone sooner
			const life = Math.min((far ? 0.4 + (Math.random() * 0.25) : fine ? 0.07 + (Math.random() * 0.13) : 0.14 + (Math.random() * 0.3)) * (stage.onDark ? 1 : 0.65), DURATION - time - 0.02);
			born.push(ring.x + (Math.cos(angle) * radius), middle + (Math.sin(angle) * radius), time, life);
			flung.push(
				(-Math.sin(angle) * round) + (Math.cos(angle) * outward),
				(Math.cos(angle) * round) + (Math.sin(angle) * outward),
				(far ? 2.5 + Math.random() : 4 + (Math.random() * 6)) * (stage.onDark ? 1 : 1.6),
				fine ? 0.009 + (Math.random() * 0.006) : (Math.random() < 0.08) ? 0.034 : 0.013 + (Math.random() * 0.012)
			);
			kind.push((fine ? 0.7 : 0.9) + (Math.random() * 0.6), Math.random() * TURN, (Math.random() - 0.3) * 1.2 * Math.hypot(round, outward), 0);
		};
		// A burst of them as it opens, a steady spray while it burns, and a last spray, flung harder, as it snaps shut: more of them from a bigger ring
		for (let n = 0; n < 90 * size; ++n) {
			strike((Math.random() ** 1.6) * OPENED * 0.8, 1, n % 3 === 0);
		}
		for (let n = 0; n < 520 * size; ++n) {
			strike((OPENED * 0.5) + (Math.random() * (CLOSING - (OPENED * 0.5))), 1, n % 5 < 3);
		}
		// The last of them are struck while there's still some ring to fling them round: from a point, they'd fly out like the spokes of a wheel
		for (let n = 0; n < 200 * size; ++n) {
			strike(CLOSING + ((0.15 + (0.75 * (Math.random() ** 0.6))) * (CLOSED - CLOSING)), 1.3, n % 3 === 0);
		}
		// Some fall into the shaft, and are drawn down it and round it
		for (let n = 0; n < 36 * size; ++n) {
			const life = 0.22 + (Math.random() * 0.25);
			const time = (OPENED * 0.6) + (Math.random() * (CLOSING - life - (OPENED * 0.6)));
			born.push(ring.x, ring.z, time, life);
			flung.push(ring.radius * (0.8 + (Math.random() * 0.17)), Math.random() * TURN, 7 + (Math.random() * 6), 0.012 + (Math.random() * 0.014));
			kind.push(0.8 + (Math.random() * 0.5), Math.random() * TURN, lean, 1.5 + (Math.random() * 3));
		}

		return { ring: ring, members: members, lean: lean, jets: jets, mesh: mesh, uniforms: material.uniforms };
	});

	// The sparks from every ring are drawn together: each is a little strip, laid along the way it's going
	const streak = stage.keep(new InstancedBufferGeometry());
	streak.setAttribute('position', new Float32BufferAttribute([ 0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0 ], 3));
	streak.setIndex([ 0, 1, 2, 0, 2, 3 ]);
	streak.setAttribute('aBorn', new InstancedBufferAttribute(new Float32Array(born), 4));
	streak.setAttribute('aFlung', new InstancedBufferAttribute(new Float32Array(flung), 4));
	streak.setAttribute('aKind', new InstancedBufferAttribute(new Float32Array(kind), 4));
	streak.instanceCount = born.length / 4;
	const sparkMaterial = stage.keep(new ShaderMaterial({
		uniforms: {
			uTime: { value: 0 },
			uPixel: { value: pixel },
			uSlant: { value: slant },
			uDark: { value: stage.onDark ? 1 : 0 }
		},
		vertexShader: SPARK_VERTEX,
		fragmentShader: SPARK_FRAGMENT,
		side: DoubleSide,
		transparent: true,
		depthWrite: false
	}));
	const sparks = stage.add(new Mesh(streak, sparkMaterial));
	sparks.frustumCulled = false;
	sparks.renderOrder = 4;

	const fallers = gates.flatMap(gate => gate.members.map(({ die }) => {
		const from = die.mesh.position.clone();
		const out = Math.hypot(from.x - gate.ring.x, from.z - gate.ring.z);
		// It tips in towards the middle of the shaft (or any way at all, if that's where it is)
		const any = Math.random() * TURN;
		const inward = (out > 0.1) ? new Vector3(gate.ring.x - from.x, 0, gate.ring.z - from.z).normalize() : new Vector3(Math.cos(any), 0, Math.sin(any));
		const axis = new Vector3().crossVectors(UP, inward).add(new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.7)).normalize();
		// It's drawn over the shaft, and the sparks over it
		die.mesh.renderOrder = 2;

		// The fire's light on it is drawn over it: the same shape in the same place
		const surface = die.style.surface || die.material;
		const seeThrough = die.style.surface?.seeThrough ?? false;
		const sharp = (surface.clearcoat > 0.3) ? surface.clearcoatRoughness : surface.roughness;
		const material = stage.keep(new ShaderMaterial({
			uniforms: {
				map: { value: die.material.map },
				uEye: { value: eye },
				uCentre: { value: new Vector3() },
				uSize: { value: 1 },
				uRadius: { value: 0 },
				uSpin: { value: 0 },
				uBurn: { value: 0 },
				uLost: { value: 0 },
				uDeep: { value: 0 },
				uShown: { value: 1 },
				uSurface: { value: new Vector4((surface.metalness > 0.5) ? 0.6 : die.style.gem ? 0.9 : seeThrough ? 0.5 : 1, (surface.metalness > 0.5) ? 0.8 : die.style.gem ? 0.25 : 0.04 + (0.05 * surface.clearcoat), 0.02 + (0.5 * sharp), surface.metalness) },
				uTint: { value: die.style.gem ? die.face.clone().lerp(WHITE, 0.1) : WHITE },
				uJets: { value: gate.uniforms.uJets.value as Vector4 }
			},
			vertexShader: LIT_VERTEX,
			fragmentShader: LIT_FRAGMENT,
			transparent: true,
			premultipliedAlpha: true,
			depthWrite: false,
			polygonOffset: true,
			polygonOffsetFactor: -1,
			polygonOffsetUnits: -2
		}));
		const light = stage.add(new Mesh(die.geometry, material), die.mesh);
		light.renderOrder = 3;

		return {
			die: die,
			gate: gate,
			from: from,
			turned: die.mesh.quaternion.clone(),
			axis: axis,
			tumble: 5 + (Math.random() * 5),
			// The ones nearest the middle go first
			falls: FALLS + (0.05 * (out / gate.ring.radius)) + (Math.random() * 0.03),
			light: light,
			uniforms: material.uniforms
		};
	}));

	const turn = new Quaternion();

	return {
		duration: DURATION,
		update: k => {
			const time = k * DURATION;
			const open = getOpen(time);
			const spin = getSpin(time);
			const drawnIn = getDrawnIn(time);
			// It flares as it opens, and again as it snaps shut
			const burn = (time >= CLOSED) ? 0 : span(time, 0, 0.03) * (1 + (1.2 * Math.exp(-time / 0.07)) + (0.8 * (span(time, CLOSING, CLOSED) ** 2)));
			const flash = span(time, 0, 0.02) * ((1 - span(time, 0, 0.16)) ** 2);
			const snap = span(time, CLOSED - 0.015, CLOSED) * ((1 - span(time, CLOSED, CLOSED + 0.06)) ** 2);
			gates.forEach(gate => {
				gate.uniforms.uTime.value = time;
				gate.uniforms.uOpen.value = open;
				gate.uniforms.uSpin.value = spin;
				gate.uniforms.uBurn.value = burn;
				gate.uniforms.uFlash.value = flash;
				gate.uniforms.uSnap.value = snap;
				(gate.uniforms.uMiddle.value as Vector2).set(0, gate.lean * drawnIn);
				gate.mesh.visible = time < CLOSED + 0.06;
			});
			sparkMaterial.uniforms.uTime.value = time;

			fallers.forEach(faller => {
				const { die, gate } = faller;
				const falling = Math.max(time - faller.falls, 0);
				const depth = Math.min(0.5 * GRAVITY * falling * falling, DEEPEST);
				// As distance shrinks things, towards the point everything down there seems to make for
				const size = EYE / (EYE + depth);
				const x = faller.from.x - gate.ring.x;
				const z = faller.from.z - gate.ring.z;
				// It's put as far under the table as it has fallen, so that whatever is less deep passes in front of it; and then moved along the table to where it should be seen
				const height = faller.from.y - depth;
				die.mesh.scale.setScalar(die.scale * size);
				die.mesh.position.set(
					gate.ring.x + (x * size) + ((height - (faller.from.y * size)) * slant.x),
					height,
					gate.ring.z + (z * size) + (gate.lean * (1 - size)) + ((height - (faller.from.y * size)) * slant.y)
				);
				// It starts to turn as it goes, and keeps turning
				die.mesh.quaternion.copy(faller.turned).premultiply(turn.setFromAxisAngle(faller.axis, faller.tumble * (falling - (0.12 * (1 - Math.exp(-falling / 0.12))))));

				// The fire lights it as it goes past, and then the dark takes it
				(faller.uniforms.uCentre.value as Vector3).set(x, height, z);
				faller.uniforms.uSize.value = size;
				faller.uniforms.uRadius.value = gate.ring.radius * open;
				faller.uniforms.uSpin.value = spin;
				faller.uniforms.uBurn.value = burn;
				faller.uniforms.uLost.value = smooth(span(depth, 0.3, 2.2));
				// Far down, the only light left is a dull red
				faller.uniforms.uDeep.value = span(depth, 1, 3.5);
				// It's lost in the dark at the far end: by then it's over the black at the bottom of the shaft, and can't be told from it
				faller.uniforms.uShown.value = 1 - smooth(span(depth, 3, 6.5));
				die.mesh.visible = depth < 6.5;
			});

			// Their shadows on the page go as the page under them does
			stage.setShadow(1 - span(time, 0, 0.05));
		}
	};
};
