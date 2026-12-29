import { MeshPhysicalMaterial, Vector3, WebGLProgramParametersWithUniforms } from 'three';

// Glitter sparkles: small lights wander about above the table, too faint to light anything, and a flake that's lying just right for one of them flashes.
// Each flake lies its own way, so they flash one after another, here and there over the die, for as long as it's looked at

// How far each light is from straight above the eye's line (in radians, there and back as it wanders), and how fast it goes round that line (in radians a second).
// The nearest catches flakes on the faces turned to the eye; the others, those on faces turned away from it
const LIGHTS = [
	{ lean: 0.4, sway: 0.25, pace: 1.9 },
	{ lean: 0.95, sway: 0.3, pace: -1.3 },
	{ lean: 1.45, sway: 0.3, pace: 0.8 }
];

// How bright a flash is, and how nearly a flake has to face a light to flash (the higher, the more nearly: so the fewer flash at once, and the shorter each flash)
const STRENGTH = 2.2;
const SHARPNESS = 800;

const FRAGMENT_PARS = `
uniform vec3 sparkleLights[ ${LIGHTS.length} ];
`;

// (A flake is known by its being metal: what it's set in isn't, and nor are the numbers)
const FRAGMENT_SPARKLE = `
{
	vec3 sparkleEye = isOrthographic ? vec3( 0.0, 0.0, 1.0 ) : normalize( vViewPosition );
	float sparkle = 0.0;
	for ( int n = 0; n < ${LIGHTS.length}; ++n ) {
		sparkle += pow( max( dot( normal, normalize( sparkleLights[ n ] + sparkleEye ) ), 0.0 ), ${SHARPNESS.toFixed(1)} );
	}
	totalEmissiveRadiance += mix( diffuseColor.rgb, vec3( 1.0 ), 0.65 ) * sparkle * smoothstep( 0.5, 0.8, metalnessFactor ) * ${STRENGTH.toFixed(2)} * diffuseColor.a;
}
`;

// Adds to the usual material's shader, after a line of it. If the line isn't there (three.js has changed), the glitter wouldn't sparkle: say so
const after = (source: string, anchor: string, addition: string) => {
	if (!source.includes(anchor)) {
		console.error(`Glitter dice: the shader has no "${anchor}"`);
	}
	return source.replace(anchor, `${anchor}\n${addition}`);
};

// Where the lights are, for all the glitter in a scene. They're moved by being told the time
export class GlitterLights {
	readonly uniform = { value: LIGHTS.map(() => new Vector3(0, 0, 1)) };

	// The time is in seconds, from whenever
	update = (time: number) => {
		LIGHTS.forEach((light, n) => {
			const lean = light.lean + (light.sway * Math.sin((time * 0.7 * (n + 1.3)) + (n * 2.1)));
			const turn = (time * light.pace) + (n * 2.4);
			this.uniform.value[n].set(Math.sin(lean) * Math.cos(turn), Math.sin(lean) * Math.sin(turn), Math.cos(lean));
		});
	};
}

// What a die with glitter in it is drawn with: the usual material, with the sparkle added
export class GlitterMaterial extends MeshPhysicalMaterial {
	private lights: GlitterLights | null;

	// Nothing is given when a copy is being made: the copy takes it from the one it's a copy of
	constructor(lights?: GlitterLights) {
		super();
		this.lights = lights || null;
	}

	copy(source: GlitterMaterial) {
		super.copy(source);
		this.lights = source.lights;
		return this;
	}

	onBeforeCompile(shader: WebGLProgramParametersWithUniforms) {
		if (!this.lights) {
			return;
		}

		shader.uniforms.sparkleLights = this.lights.uniform;
		shader.fragmentShader = after(after(shader.fragmentShader, '#include <common>', FRAGMENT_PARS), '#include <emissivemap_fragment>', FRAGMENT_SPARKLE);
	}

	customProgramCacheKey() {
		return 'glitter';
	}
}
