import { Color, Matrix3, Matrix4, MeshPhysicalMaterial, Quaternion, Vector3, WebGLProgramParametersWithUniforms } from 'three';

// A clear die with a round hollow in the middle of it that's full of a shimmering liquid.
// The liquid isn't a thing in the scene: it's drawn on the die's own faces, each of which is looked through to where the hollow is behind it

// The liquid in a die of this kind
export interface DieCore {
	// Its colours: most of it, what's swirled through that, and its depths
	colors: [ string, string, string ];
	// How much of it is the film of colours that plays over it, from 0 to 1
	film: number;
	// How big the hollow is, beside the biggest that would fit in the die
	size: number;
	// How much of the die's clear faces is seen (the rest is what's behind them), from 0 to 1
	face: number;
}

// How much light bends as it goes into the plastic
const IOR = 1.49;

// How quickly the liquid comes round to the way the die has turned, and how quickly it stops moving once the die has; both are so much each second
const FOLLOW = 3.2;
const CALM = 0.85;
// How fast a die turns (in radians each second) to stir its liquid right up
const STIRRED = 9;

// The liquid in one die. It's slow to follow the die: when the die turns the liquid is left behind, and it goes on moving for a while after the die has stopped
export class CoreLiquid {
	// What turns a direction in the die into one in the liquid
	readonly turn = { value: new Matrix3() };
	// How stirred up it is, from 0 to 1
	readonly stir = { value: 0 };
	// How far its swirls have flowed
	readonly flow = { value: Math.random() * 40 };

	// The way the liquid has turned, and the way the die had at the last moment
	private readonly facing = new Quaternion();
	private readonly last = new Quaternion();
	private started = false;

	// Leaves it as still as if the die had always been where it is
	rest = (die: Quaternion) => {
		this.facing.copy(die);
		this.last.copy(die);
		this.started = true;
		this.stir.value = 0;
		this.setTurn(die);
	};

	// Moves it on by a moment (of so many seconds), in a die that's now turned this way. It says whether it's still moving
	update = (die: Quaternion, dt: number) => {
		if (!this.started) {
			this.rest(die);
			return false;
		}

		const step = Math.min(Math.max(dt, 0), 0.1);
		if (step > 0) {
			const speed = this.last.angleTo(die) / step;
			const stirred = Math.min(speed / STIRRED, 1);
			// It's stirred up at once, and calms down slowly
			this.stir.value = (stirred > this.stir.value) ? this.stir.value + ((stirred - this.stir.value) * (1 - Math.exp(-step * 8))) : Math.max(stirred, this.stir.value * Math.exp(-step * CALM));
			this.flow.value += step * (0.04 + (1.5 * this.stir.value));
			this.facing.slerp(die, 1 - Math.exp(-step * FOLLOW));
			this.last.copy(die);
		}
		this.setTurn(die);

		return (this.stir.value > 0.015) || (this.facing.angleTo(die) > 0.01);
	};

	private setTurn = (die: Quaternion) => {
		this.turn.value.setFromMatrix4(new Matrix4().makeRotationFromQuaternion(this.facing.clone().invert().multiply(die)));
	};
}

const VERTEX_PARS = /* glsl */`
uniform vec3 coreSun;
varying vec3 vCorePosition;
varying vec3 vCoreNormal;
varying vec3 vCoreRay;
varying vec3 vCoreSun;
`;

const VERTEX_POSITION = /* glsl */`
vCorePosition = position;
vCoreNormal = normal;
// The line of sight and the way to the sun, in the die's own space
mat3 coreToDie = inverse( mat3( modelMatrix ) );
vec3 coreLook = isOrthographic ? - vec3( viewMatrix[ 0 ][ 2 ], viewMatrix[ 1 ][ 2 ], viewMatrix[ 2 ][ 2 ] ) : normalize( ( modelMatrix * vec4( position, 1.0 ) ).xyz - cameraPosition );
vCoreRay = coreToDie * coreLook;
vCoreSun = coreToDie * coreSun;
`;

const FRAGMENT_PARS = /* glsl */`
uniform vec3 coreColors[ 3 ];
uniform float coreFilm;
uniform float coreRadius;
uniform float coreFace;
uniform mat3 coreTurn;
uniform float coreStir;
uniform float coreFlow;
uniform float coreShown;
varying vec3 vCorePosition;
varying vec3 vCoreNormal;
varying vec3 vCoreRay;
varying vec3 vCoreSun;

// Where a place in the liquid has been carried to by its swirls: they fold over each other, more tightly the more it's been stirred
vec3 coreSwirl( vec3 p, float t, float stir ) {
	float reach = 0.5 + 0.4 * stir;
	p += reach * sin( p.yzx * 1.7 + vec3( t, t * 0.7, - t * 0.9 ) );
	p += reach * 0.6 * sin( p.zxy * 3.1 + vec3( - t * 1.3, t * 1.1, t * 0.5 ) );
	p += reach * 0.35 * sin( p.yzx * 5.3 + vec3( t * 1.7, - t * 1.5, t * 1.2 ) );
	return p;
}

// The colours of a thin film, like oil on water: they run through the rainbow as it thickens
vec3 coreSheen( float thickness ) {
	return 0.5 + 0.5 * cos( 6.2832 * ( thickness + vec3( 0.0, 0.33, 0.67 ) ) );
}

// What's seen of the liquid from a place on the die, along a line into it: its colour, and how much of it there is (none, if the line misses the hollow)
vec4 coreLiquid( vec3 from, vec3 along ) {
	vec3 line = normalize( along );
	float near = dot( from, line );
	float off = sqrt( max( dot( from, from ) - near * near, 0.0 ) );
	float amount = smoothstep( 0.0, max( fwidth( off ) * 1.5, 0.002 ), coreRadius - off ) * step( near, 0.0 );
	if ( amount <= 0.0 ) {
		return vec4( 0.0 );
	}

	// Where the line meets the hollow's wall
	vec3 at = from + line * ( - near - sqrt( max( coreRadius * coreRadius - off * off, 0.0 ) ) );
	vec3 wall = at / coreRadius;
	float facing = saturate( - dot( wall, line ) );
	vec3 sun = normalize( vCoreSun );

	// The liquid is seen at its surface, and a little way into it
	vec3 shallow = coreSwirl( coreTurn * wall * 1.6, coreFlow, coreStir );
	vec3 sunk = coreSwirl( coreTurn * normalize( at + line * coreRadius * 0.4 ) * 1.3 + 3.7, coreFlow * 0.8, coreStir );
	float band = 0.5 + 0.5 * sin( 3.0 * ( shallow.x + shallow.y * 0.6 + shallow.z * 0.3 ) );
	float deep = 0.5 + 0.5 * sin( 2.4 * ( sunk.x - sunk.y * 0.5 + sunk.z ) );
	// Fine lines of whatever shimmers in it, drawn out along its swirls
	float streak = 0.5 + 0.5 * sin( 9.0 * shallow.y + 4.0 * shallow.x );
	float shimmer = pow( streak, 3.0 ) * ( 0.35 + 0.65 * band );

	vec3 body = mix( coreColors[ 0 ], coreColors[ 1 ], smoothstep( 0.2, 0.8, band ) );
	body = mix( body, coreColors[ 2 ], smoothstep( 0.5, 0.95, deep ) * 0.75 );
	float lit = 0.5 + 0.5 * dot( wall, sun );
	vec3 color = body * ( 0.4 + 0.8 * lit );

	// The film of colours over it changes with the swirls, and with how it's looked at
	vec3 sheen = coreSheen( band * 0.7 + deep * 0.35 + ( 1.0 - facing ) * 0.6 );
	color = mix( color, color * 0.5 + mix( sheen, body, 0.3 ) * ( 0.35 + 0.55 * lit ), coreFilm * ( 0.4 + 0.6 * shimmer ) );
	color += sheen * shimmer * 0.22 * lit;

	// It's darker towards its edge, where it's looked through the most of
	color *= mix( 0.42, 1.0, pow( facing, 0.6 ) );
	// And the wall of the hollow is polished: the sun shows in it
	color += vec3( 0.85 ) * pow( saturate( dot( reflect( line, wall ), sun ) ), 48.0 );

	return vec4( color, amount );
}
`;

const FRAGMENT_INSIDE = /* glsl */`
{
	// The die's face bends the line of sight as it goes in
	vec4 coreSeen = coreLiquid( vCorePosition, refract( normalize( vCoreRay ), normalize( vCoreNormal ), 1.0 / CORE_IOR ) );
	// Whatever is painted on the face (its number, its edges) is in front of the liquid
	float corePaint = smoothstep( coreFace + 0.02, 0.95, diffuseColor.a / max( opacity, 0.001 ) );
	float coreAmount = coreSeen.a * coreShown * ( gl_FrontFacing ? 1.0 - corePaint : 0.0 );
	totalEmissiveRadiance += coreSeen.rgb * coreAmount;
	diffuseColor.rgb *= 1.0 - coreAmount;
	// The page isn't seen through the liquid
	diffuseColor.a = mix( diffuseColor.a, opacity, coreAmount );
}
`;

// Adds to the usual material's shader, after a line of it. If the line isn't there (three.js has changed), the liquid wouldn't be drawn: say so
const after = (source: string, anchor: string, addition: string) => {
	if (!source.includes(anchor)) {
		console.error(`Liquid core dice: the shader has no "${anchor}"`);
	}
	return source.replace(anchor, `${anchor}\n${addition}`);
};

// What a die with a liquid core is drawn with. It's the usual material, for the clear plastic and what's painted on it, with the liquid added:
// so whatever is done to the die (fading it, lighting it up) does what it would to any other
export class CoreMaterial extends MeshPhysicalMaterial {
	// What every die of this kind has the same
	private core: Record<string, { value: unknown }> | null = null;
	// The liquid in the die this is drawn on
	private liquid = new CoreLiquid();
	// How much of the liquid is seen: none, once the die has broken up
	private shown = { value: 1 };

	// Nothing is given when a copy is being made: the copy takes it all from the one it's a copy of.
	// The radius is of the biggest ball that would fit in the die
	constructor(core?: DieCore, radius?: number, sun?: Vector3) {
		super();
		if (core && radius && sun) {
			this.core = {
				coreColors: { value: core.colors.map(color => new Color(color)) },
				coreFilm: { value: core.film },
				coreRadius: { value: radius * core.size },
				coreFace: { value: core.face },
				coreSun: { value: sun }
			};
			this.setDefines();
		}
	}

	private setDefines = () => {
		if (this.core) {
			this.defines = { ...this.defines, CORE_IOR: IOR.toFixed(2) };
		}
	};

	// Each die has its own liquid, so each has a copy of this of its own, which is told here whose it is
	setLiquid = (liquid: CoreLiquid) => {
		this.liquid = liquid;
	};

	setShown = (amount: number) => {
		this.shown.value = Math.min(Math.max(amount, 0), 1);
	};

	copy(source: CoreMaterial) {
		super.copy(source);
		// The usual material's copy starts its defines afresh
		this.core = source.core;
		this.liquid = source.liquid;
		this.shown = { value: source.shown.value };
		this.setDefines();
		return this;
	}

	onBeforeCompile(shader: WebGLProgramParametersWithUniforms) {
		if (!this.core) {
			return;
		}

		// (Whichever liquid it has when it's drawn, not the one it has now)
		const getLiquid = () => this.liquid;
		Object.assign(shader.uniforms, this.core, {
			coreTurn: { get value() { return getLiquid().turn.value; } },
			coreStir: { get value() { return getLiquid().stir.value; } },
			coreFlow: { get value() { return getLiquid().flow.value; } },
			coreShown: this.shown
		});

		shader.vertexShader = after(after(shader.vertexShader, '#include <common>', VERTEX_PARS), '#include <begin_vertex>', VERTEX_POSITION);
		shader.fragmentShader = after(after(shader.fragmentShader, '#include <common>', FRAGMENT_PARS), '#include <emissivemap_fragment>', FRAGMENT_INSIDE);
	}

	customProgramCacheKey() {
		return 'core';
	}
}
