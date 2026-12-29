import { Box2, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, FramebufferTexture, Group, IUniform, LinearFilter, LinearMipmapLinearFilter, Matrix3, Mesh, MeshBasicMaterial, MeshStandardMaterial, NoBlending, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget } from 'three';
import { ExitRun, ExitStage, easeOut, span } from '@/components/panels/dice-stage/dice-exit-tools';
import { DiceLogic } from '@/logic/dice-logic';
import type { DiceLook } from '@/components/panels/dice-stage/dice-look';

// What each kind of die is like once it's liquid
interface Liquid {
	roughness: number;
	// How strongly its surface reflects the room around it, and the sun; how small the sun's highlight is; and whether it's a mirror
	gloss: number;
	sun: number;
	sharp: number;
	mirror: number;
	// How thick it lies on the table, how wide its rounded edge is, and how much higher it stands in the middle
	thickness: number;
	rim: number;
	dome: number;
	// How far its outline pushes out into lobes, and how ragged its edge is
	lobed: number;
	ragged: number;
	// How dark it is beside the die it was
	wet: number;
	// How strongly the film of colours that lay over the die shows on it, if it had one
	film?: number;
	// A clear liquid is drawn by the light that comes through it: how pale it is where it's thin and how deep its colour where it's thick, how much of the page shows through where it's thin, how dark its edge is,
	// how bright the light it gathers, whether it's no brighter than the die's faces were, and how much stronger its colour is than the die looked (which had white numbers and bright edges)
	clear?: { pale: number, deep: number, vivid: number, thin: number, edge: number, gathers: number, faced: boolean };
}

const LIQUIDS: Record<DiceLook, Liquid> = {
	plastic: { roughness: 0.6, gloss: 1, sun: 1.2, sharp: 260, mirror: 0, thickness: 0.08, rim: 0.12, dome: 0.3, lobed: 1, ragged: 0.09, wet: 0.8 },
	metal: { roughness: 0.6, gloss: 1, sun: 2.5, sharp: 500, mirror: 1, thickness: 0.1, rim: 0.11, dome: 0.45, lobed: 0.45, ragged: 0.03, wet: 1 },
	stone: { roughness: 0.8, gloss: 0.5, sun: 0.35, sharp: 60, mirror: 0, thickness: 0.11, rim: 0.14, dome: 0.36, lobed: 0.8, ragged: 0.09, wet: 0.8 },
	marble: { roughness: 0.7, gloss: 0.8, sun: 0.8, sharp: 140, mirror: 0, thickness: 0.11, rim: 0.14, dome: 0.36, lobed: 0.8, ragged: 0.06, wet: 0.88 },
	gem: { roughness: 0.6, gloss: 1.2, sun: 2, sharp: 500, mirror: 0, thickness: 0.08, rim: 0.12, dome: 0.3, lobed: 1, ragged: 0.08, wet: 1, clear: { pale: 0.85, deep: 2, vivid: 1.4, thin: 0.75, edge: 0.5, gathers: 1, faced: false } },
	glass: { roughness: 0.6, gloss: 1.2, sun: 2, sharp: 500, mirror: 0, thickness: 0.08, rim: 0.12, dome: 0.3, lobed: 1, ragged: 0.08, wet: 1, clear: { pale: 0.7, deep: 1.1, vivid: 1, thin: 0.7, edge: 0.8, gathers: 0.5, faced: true } },
	pearl: { roughness: 0.6, gloss: 1, sun: 1.6, sharp: 200, mirror: 0.15, thickness: 0.1, rim: 0.13, dome: 0.36, lobed: 0.8, ragged: 0.05, wet: 0.95, film: 0.22 },
	glitter: { roughness: 0.6, gloss: 1.1, sun: 1.8, sharp: 400, mirror: 0, thickness: 0.09, rim: 0.12, dome: 0.32, lobed: 0.9, ragged: 0.07, wet: 0.95 },
	iridescent: { roughness: 0.6, gloss: 1, sun: 2.2, sharp: 500, mirror: 1, thickness: 0.07, rim: 0.1, dome: 0.34, lobed: 0.9, ragged: 0.03, wet: 1, film: 0.75 },
	velvet: { roughness: 0.9, gloss: 0.35, sun: 0.25, sharp: 40, mirror: 0, thickness: 0.1, rim: 0.14, dome: 0.34, lobed: 0.9, ragged: 0.1, wet: 0.75 },
	liquid: { roughness: 0.6, gloss: 1.2, sun: 2, sharp: 500, mirror: 0, thickness: 0.08, rim: 0.12, dome: 0.32, lobed: 1, ragged: 0.07, wet: 1, film: 0.6 }
};

// The height that fills the height channel of a die's picture
const TALLEST = 1.6;
// How far above the table the liquid is drawn
const LIFT = 0.03;
// By when there's nothing left of a die but liquid, in seconds
const SOLID = 0.62;

const BLOBS = 6;
const RUNS = 3;

// A copy of a picture, as it is
const COPY_SHADER = {
	vertexShader: /* glsl */`
		varying vec2 vUv;
		void main() {
			vUv = position.xz + 0.5;
			gl_Position = vec4( position.xz * 2.0, 0.0, 1.0 );
		}
	`,
	fragmentShader: /* glsl */`
		uniform sampler2D map;
		varying vec2 vUv;
		void main() {
			gl_FragColor = texture2D( map, vUv );
		}
	`
};

// A picture of a die that gives, for each part of it, how much of it is ink (red), how high it stands (green), and that it's there at all (alpha)
const FORM_SHADER = {
	vertexShader: /* glsl */`
		varying vec2 vUv;
		varying float vHeight;
		void main() {
			vec4 world = modelMatrix * vec4( position, 1.0 );
			vUv = uv;
			vHeight = world.y;
			gl_Position = projectionMatrix * viewMatrix * world;
		}
	`,
	fragmentShader: /* glsl */`
		uniform sampler2D map;
		uniform float drawn;
		uniform vec3 face;
		uniform vec3 ink;
		varying vec2 vUv;
		varying float vHeight;
		void main() {
			// Ink is whatever is nearer the ink's colour than the face's
			vec3 axis = ink - face;
			float inked = dot( texture2D( map, vUv ).rgb - face, axis ) / max( dot( axis, axis ), 0.0001 );
			gl_FragColor = vec4( clamp( inked, 0.0, 1.0 ) * drawn, vHeight / ${TALLEST.toFixed(1)}, 0.0, 1.0 );
		}
	`
};

const LIQUID_VERTEX_PARS = /* glsl */`
	varying vec2 vTable;
`;

const LIQUID_VERTEX = /* glsl */`
	vTable = ( modelMatrix * vec4( position, 1.0 ) ).xz;
`;

const LIQUID_PARS = /* glsl */`
	// The die's two pictures (as it was seen, and what it's made up of), and where a point of the table is in them
	uniform sampler2D tSeen;
	uniform sampler2D tForm;
	uniform mat3 uPlace;
	uniform sampler2D tNoise;
	// Where the die stood; from there, the middle of its top face, and how far inside the face's edges that is; and how much of the table one pixel covers
	uniform vec2 uCentre;
	uniform vec3 uImage;
	uniform float uPixel;
	// How much nearer the screen a unit of height is, and how high this die's liquid is taken to lie
	uniform vec2 uDepth;
	// The lobes of the pool: where each is, and its size
	uniform vec3 uBlobs[ ${BLOBS} ];
	// Each run: a drop with a rounded head, drawn out behind into a tail, and the trail it leaves. The first is the middle of the pool itself.
	// Where it is across the table, where its trail starts, where its head is, and the head's size;
	// how long its tail is, how hollow the tail's sides are, how wide its trail is, and how much it swells;
	// how long it has been running, how fast it gathers speed, how long it's fed from above, and where its head was when it let go;
	// how far it wanders to either side, how often, and starting where, and how long its trail takes to thin away to nothing;
	// and where in the pool what's in it came from, how big it was there, and whether it has let go
	uniform vec4 uRunA[ ${RUNS} ];
	uniform vec4 uRunB[ ${RUNS} ];
	uniform vec4 uRunC[ ${RUNS} ];
	uniform vec4 uRunD[ ${RUNS} ];
	uniform vec4 uRunE[ ${RUNS} ];
	// The edges of the die's top face: the way straight out from each, and how far out it is
	uniform vec3 uRaft[ 4 ];
	// The melt: how far outside the top face it has yet to reach, how unevenly it closes in, how rounded the face's corners are, and how blurred the die's outline is
	uniform vec4 uMelt;
	// The lump that's left of the die: how high it stands, how wide its slopes are, how far down the screen it has sunk, and how far its outline has drawn in
	uniform vec4 uLump;
	// How the die gives as it softens: how far its lower side has sagged down the screen, how far out of true it's bent, and how far its outline is from its middle
	uniform vec3 uSlump;
	// The die's picture: how soft it has gone, how wide the band is in which it gives way to liquid, how much of it the liquid still carries, and how small a copy of it is all one colour
	uniform vec4 uSoft;
	// What's carried out with the melt: how much it's drawn out, how far it goes before it fades, how much it's stirred, and a time for the stirring to change with
	uniform vec4 uFlow;
	// The liquid: how thick it lies, how wide its rounded edge is, how much it swells, and how much of it there is yet (it comes from nothing)
	uniform vec4 uFilm;
	// How rounded the liquid is where its parts meet, and how ragged its edge
	uniform vec2 uShape;
	// How far the ink has run down through the melt
	uniform float uThreads;
	uniform vec3 uFace;
	uniform vec3 uInk;
	// Markings in the stuff itself, which go with it: whether they're flecks (1) or veins (2), and their colours
	uniform float uMarks;
	uniform vec3 uMarkA;
	uniform vec3 uMarkB;
	uniform float uSheen;
	// What glows, and whether all of the die does (1) or only its ink (0)
	uniform vec4 uGlow;
	// A clear liquid: whether it is one, how dark its edge is, how bright the light it gathers, and how much of the page shows through where it's thin
	uniform vec4 uClear;
	// How pale it is where it's thin, how deep its colour where it's thick, whether that colour is held to the colour of the die's faces, and how much stronger it is than the die looked
	uniform vec4 uBody;
	// What shines on the liquid: how strongly it reflects the room, and the sun; how small the sun's highlight is; and whether it's a mirror
	uniform vec4 uGloss;
	// The way to the sun, and how bright the page is
	uniform vec3 uSunWay;
	uniform float uPage;
	// The way to the sun along the table; how dark the liquid's shadow is, how far from it the shadow falls, and how bright the light is that a clear liquid casts there
	uniform vec2 uSun;
	uniform vec3 uShade;
	// How much of its height the die still has, and how far from where it stood there may be something of it to draw
	uniform float uStand;
	uniform float uReach;
	varying vec2 vTable;

	// Two parts of the liquid as one, rounded where they meet. Of each: how far inside its outline a point is, and how wide it is there. The last of the result is how much of it is the first part
	vec3 meltJoin( vec2 a, vec2 b, float k ) {
		float h = clamp( 0.5 + ( ( 0.5 * ( a.x - b.x ) ) / k ), 0.0, 1.0 );
		return vec3( mix( b, a, h ) + vec2( k * h * ( 1.0 - h ), 0.0 ), h );
	}

	// Smooth random values, a different pair in each half of the result
	vec4 meltNoise( vec2 at ) {
		vec2 cell = floor( at );
		vec2 part = fract( at );
		part = part * part * ( 3.0 - ( 2.0 * part ) );
		return textureLod( tNoise, ( cell + part + 0.5 ) / 256.0, 0.0 );
	}

	// One run at a point of the table: how far inside its outline the point is, how wide it is there, and how much it swells; and where in the pool the liquid at that point was
	vec3 meltRun( int i, vec2 q, out vec2 from ) {
		vec4 a = uRunA[ i ];
		vec4 b = uRunB[ i ];
		vec4 c = uRunC[ i ];
		vec4 w = uRunD[ i ];
		vec4 e = uRunE[ i ];
		// It doesn't run quite straight
		float below = q.y - a.y;
		float x = q.x - a.x - ( w.x * sin( ( below * w.y ) + w.z ) * clamp( below * 2.0, 0.0, 1.0 ) );
		float ahead = q.y - a.z;
		float behind = max( - ahead, 0.0 ) / b.x;
		// What it leaves behind it is a film that thins, unevenly, so that it breaks up into beads, which creep down and dwindle away
		float age = min( c.x - sqrt( ( 2.0 * max( q.y - c.w, 0.0 ) ) / c.y ), c.x - c.z );
		float aged = max( age - 0.1, 0.0 ) / w.w;
		vec4 uneven = meltNoise( vec2( ( q.y + uCentre.y - ( 0.5 * aged * aged ) ) * 3.3, 7.3 + ( 13.1 * float( i ) ) + uCentre.x ) );
		float film = 1.0 - ( 2.6 * smoothstep( 0.0, 1.0, aged ) * ( 1.6 - ( 1.2 * uneven.r ) ) );
		film *= clamp( below / 0.5, 0.0, 1.0 );
		float trail = b.z * ( 0.6 + ( 0.8 * uneven.g ) ) * sqrt( clamp( film, 0.0, 1.0 ) );
		// The drop itself: round in front, and drawn out behind
		float taper = pow( max( 1.0 - ( behind * behind ), 0.0 ), b.y );
		float wide = max( trail + ( ( a.w - trail ) * taper ), 0.0001 );
		// (where there's nothing of it a point is well outside it: above the end of its tail, before it has let go, as far as the point is from that end)
		float gone = clamp( 1.0 - ( wide / 0.02 ), 0.0, 1.0 );
		float across = ahead > 0.0 ? length( vec2( x, ahead ) ) : mix( length( vec2( x, max( behind - 1.0, 0.0 ) * b.x * gone ) ), abs( x ) + ( 0.15 * gone ), clamp( b.z / 0.01, 0.0, 1.0 ) );
		vec2 over = vec2( x, ahead > 0.0 ? ahead : behind * a.w ) / a.w;
		float crown = max( 1.0 - ( dot( over, over ) / 2.2 ), 0.0 );
		// What's in it is what was in the pool, drawn out with it
		from = mix( q, e.xy + vec2( ( x * e.z ) / max( wide, 0.5 * a.w ), ahead > 0.0 ? ( ahead * e.z ) / a.w : - min( behind, 4.0 ) * e.z ), e.w );
		return vec3( ( ahead > 0.0 ? a.w : wide ) - across, ahead > 0.0 ? a.w : wide, b.w * a.w * crown * crown );
	}

	// The liquid at a point of the table: how far inside its outline the point is (less than nothing outside it), how wide it is there, and how much it swells; and where in the pool the liquid at that point was
	vec3 meltPool( vec2 q, out vec2 from ) {
		vec3 pool = meltRun( 0, q, from );
		for ( int i = 0; i < ${BLOBS}; i ++ ) {
			pool.xy = meltJoin( pool.xy, vec2( uBlobs[ i ].z - length( q - uBlobs[ i ].xy ), max( uBlobs[ i ].z, 0.0001 ) ), clamp( uBlobs[ i ].z * 1.5, 0.001, uShape.x ) ).xy;
		}
		// Its edge is never quite regular
		pool.x += uShape.y * min( pool.y * 2.0, 1.0 ) * ( meltNoise( ( from + uCentre ) * 1.9 ).g - 0.5 );
		for ( int i = 1; i < ${RUNS}; i ++ ) {
			if ( uRunA[ i ].w > 0.0 ) {
				vec2 its;
				vec3 run = meltRun( i, q, its );
				vec3 joined = meltJoin( pool.xy, run.xy, 0.2 );
				pool = vec3( joined.xy, pool.z + run.z );
				from = mix( its, from, joined.z );
			}
		}
		return pool;
	}

	// How far outside the die's top face a point is (less than nothing inside it), and which way is straight out from it. Its corners are rounded off
	vec3 meltRaft( vec2 q ) {
		float d = dot( uRaft[ 0 ].xy, q ) - uRaft[ 0 ].z;
		vec2 away = uRaft[ 0 ].xy;
		for ( int i = 1; i < 4; i ++ ) {
			float e = dot( uRaft[ i ].xy, q ) - uRaft[ i ].z;
			float h = max( uMelt.z - abs( d - e ), 0.0 ) / uMelt.z;
			away = mix( uRaft[ i ].xy, away, d > e ? 1.0 - ( h * 0.5 ) : h * 0.5 );
			d = max( d, e ) + ( h * h * uMelt.z * 0.25 );
		}
		return vec3( d, away );
	}

	// How high the liquid's surface is at a point, given where the point is in the pool: a rounded edge (anything narrow is rounded right across, and lower), a swell, and a mound round what's left of the die
	float meltHeight( vec3 pool, vec2 q ) {
		float t = clamp( pool.x / min( uFilm.y, pool.y ), 0.0, 1.0 );
		float edge = sqrt( 1.0 - ( ( 1.0 - t ) * ( 1.0 - t ) ) );
		float thick = uFilm.x * pow( min( pool.y / uFilm.y, 1.0 ), 0.7 );
		float beyond = clamp( ( length( q - uImage.xy - vec2( 0.0, uLump.z ) ) - max( uImage.z + uMelt.x, 0.0 ) ) / uLump.y, 0.0, 1.0 );
		float mound = 1.0 - ( beyond * beyond );
		return ( edge * ( thick + ( uFilm.z * pool.z ) ) ) + ( uLump.x * mound * mound );
	}
`;

const LIQUID_SURFACE = /* glsl */`
	vec2 meltAt = vTable - uCentre;
	vec2 meltFrom;
	vec3 meltIn = meltPool( meltAt, meltFrom );

	// Away from the liquid, its shadow and the die there's nothing to draw
	if ( ( meltIn.x < - 0.14 ) && ( dot( meltAt, meltAt ) > uReach * uReach ) ) discard;

	// The die gives as it softens: its lower side sags down the screen, and nothing on it stays straight
	vec2 meltBent = ( meltNoise( ( meltFrom * 1.3 ) + uCentre ).rg - 0.5 ) * 2.0;
	vec2 meltOnDie = meltFrom - vec2( 0.0, uLump.z + ( uSlump.x * smoothstep( - uSlump.z, uSlump.z, meltFrom.y ) ) ) - ( uSlump.y * meltBent );

	// What's still solid: the die's top face, and whatever of the rest the melt hasn't reached. The melt closes in unevenly
	vec4 meltRandom = meltNoise( ( meltFrom * 3.0 ) + uFlow.w );
	vec3 meltFace = meltRaft( meltOnDie );
	float meltOut = meltFace.x + ( uMelt.y * ( meltRandom.r - 0.5 ) );
	float meltSolid = 1.0 - smoothstep( uMelt.x - uSoft.y, uMelt.x + 0.035, meltOut );

	// What was drawn on the die is carried out with the melt: drawn out from the solid part, pulled down the screen in threads, stirred, and at last drawn off with the pool
	float meltBeyond = max( meltOut - uMelt.x, 0.0 );
	float meltDrawn = meltBeyond / uFlow.x;
	vec2 meltShape = meltOnDie - ( ( meltFace.yz / max( length( meltFace.yz ), 0.001 ) ) * ( meltBeyond - meltDrawn ) );
	float meltLoose = min( meltBeyond * 5.0, 1.0 );
	vec2 meltSwirl = meltNoise( ( meltShape * 2.3 ) + vec2( uFlow.w, 5.1 ) ).rg - 0.5;
	vec2 meltStirred = ( meltNoise( ( meltShape * 1.1 ) + ( 1.3 * meltSwirl ) + vec2( 3.7, uFlow.w * 1.3 ) ).ba - 0.5 ) + ( 0.4 * meltSwirl );
	float meltThread = meltNoise( vec2( ( meltFrom.x + uCentre.x ) * 5.0, ( meltFrom.y * 0.7 ) + uCentre.y ) ).a;
	vec2 meltSource = meltShape + ( meltLoose * uFlow.z * ( 1.0 + ( 2.0 * meltBeyond ) ) * meltStirred ) - vec2( 0.0, uThreads * meltLoose * meltThread );

	// Beyond the edges of the die's pictures there's nothing
	vec2 meltUv = ( uPlace * vec3( meltSource + uCentre, 1.0 ) ).xy;
	vec2 meltMargin = min( meltUv, 1.0 - meltUv );
	float meltPictured = step( 0.0, min( meltMargin.x, meltMargin.y ) );
	vec4 meltForm = texture2D( tForm, meltUv ) * meltPictured;
	// The picture softens as the die does, and most where it's giving way: it's smeared down the screen, the way the die is going
	float meltGiving = uSoft.x + ( 0.3 * ( 1.0 - meltSolid ) );
	vec2 meltDrag = uPlace[ 1 ].xy * 0.018 * meltGiving;
	float meltCoarse = clamp( log2( max( ( 0.018 * meltGiving ) / uPixel, 0.0001 ) ) + 0.7, 0.0, 2.0 );
	vec4 meltSeen = vec4( 0.0 );
	for ( int i = - 4; i <= 4; i ++ ) {
		meltSeen += ( 5.0 - abs( float( i ) ) ) * textureLod( tSeen, meltUv + ( meltDrag * float( i ) ), meltCoarse );
	}
	meltSeen *= meltPictured / 25.0;
	float meltCover = meltForm.a;

	// The outline of the lump that the die has become, its corners rounded off
	vec2 meltDieUv = ( uPlace * vec3( meltOnDie + uCentre, 1.0 ) ).xy;
	vec2 meltDieMargin = min( meltDieUv, 1.0 - meltDieUv );
	float meltEdge = ( ( ( textureLod( tForm, meltDieUv, uMelt.w ).a * step( 0.0, min( meltDieMargin.x, meltDieMargin.y ) ) ) - 0.5 ) * 2.0 * uPixel * exp2( uMelt.w ) ) - uLump.w;
	float meltLump = clamp( ( meltEdge / uPixel ) + 0.5, 0.0, 1.0 );
	float meltFilm = clamp( ( meltIn.x / uPixel ) + 0.5, 0.0, 1.0 );
	float meltThere = max( meltFilm, meltLump ) * uFilm.w;

	// Of what was drawn on it the melt keeps the ink, which stays sharp, and thins and breaks up as it's carried further from where it was
	float meltSpread = 0.0;
	for ( int i = - 2; i <= 2; i ++ ) {
		meltSpread += ( 3.0 - abs( float( i ) ) ) * textureLod( tForm, meltUv + ( uPlace[ 1 ].xy * 0.004 * uMelt.w * float( i ) ), min( uMelt.w * 0.4, 1.3 ) ).r;
	}
	meltSpread *= meltPictured / 9.0;
	float meltWorn = 0.3 + ( 0.3 * ( 1.0 - exp( - meltBeyond / uFlow.y ) ) );
	float meltInk = smoothstep( meltWorn, meltWorn + 0.25, mix( meltForm.r, meltSpread, meltLoose ) );
	vec3 meltStuff = uFace;
	if ( uMarks > 1.5 ) {
		vec2 meltVein = meltNoise( ( meltFrom + uCentre ) * 1.7 ).rg;
		meltVein.x = meltNoise( ( ( meltFrom + uCentre ) * 2.6 ) + ( 1.5 * meltVein ) ).b;
		meltStuff = mix( meltStuff, mix( uMarkA, uMarkB, meltVein.y ), 0.45 * ( 1.0 - smoothstep( 0.0, 0.03, abs( meltVein.x - 0.5 ) ) ) );
	} else if ( uMarks > 0.5 ) {
		vec4 meltFleck = meltNoise( ( meltFrom + uCentre ) * 27.0 );
		meltStuff = mix( meltStuff, mix( uMarkA, uMarkB, step( 0.5, meltFleck.g ) ), 0.65 * smoothstep( 0.78, 0.9, meltFleck.r ) );
	}
	if ( uSheen > 0.0 ) {
		// The film lies in bands of colour, which are stirred as the liquid spreads and follow its edge
		vec2 meltOily = meltNoise( ( meltFrom + uCentre ) * 0.9 ).rg;
		float meltBand = ( 2.2 * meltNoise( ( ( meltFrom + uCentre ) * 0.7 ) + ( 0.5 * meltOily ) ).b ) + ( 1.4 * clamp( meltIn.x, 0.0, 0.6 ) );
		vec3 meltHues = 0.5 + ( 0.5 * cos( 6.2832 * ( meltBand + vec3( 0.0, 0.33, 0.67 ) ) ) );
		meltStuff = mix( meltStuff, ( meltStuff * 0.4 ) + ( 0.55 * meltHues * sqrt( meltStuff ) ), uSheen );
	}
	diffuseColor.rgb = mix( meltStuff, uInk, meltInk );
`;

const LIQUID_NORMAL = /* glsl */`
	// The slope of the liquid's surface, from its height a little way off in each direction
	float meltHigh = meltHeight( meltIn, meltAt );
	vec2 meltElsewhere;
	vec2 meltSlope = vec2( meltHeight( meltPool( meltAt + vec2( uPixel, 0.0 ), meltElsewhere ), meltAt + vec2( uPixel, 0.0 ) ) - meltHigh, meltHeight( meltPool( meltAt + vec2( 0.0, uPixel ), meltElsewhere ), meltAt + vec2( 0.0, uPixel ) ) - meltHigh ) / uPixel;
	normal = normalize( ( viewMatrix * vec4( normalize( vec3( - meltSlope.x, 1.0, - meltSlope.y ) ), 0.0 ) ).xyz );
`;

const LIQUID_GLOW = /* glsl */`
	// Ink that glowed on the die glows in the melt
	totalEmissiveRadiance = uGlow.rgb * mix( uGlow.a, 1.0, meltInk );
`;

const LIQUID_OUT = /* glsl */`
	{
		// What shines on the liquid: the room, which is bright overhead and dark low down, with one tall window in it; the page it lies on, in its very edge; and the sun
		vec3 meltUp = normalize( vec3( - meltSlope.x, 1.0, - meltSlope.y ) );
		vec3 meltEye = vec3( 0.0, 0.9945, 0.1045 );
		vec3 meltBack = reflect( - meltEye, meltUp );
		float meltRoom = 0.04 + ( 0.96 * pow( clamp( meltBack.y, 0.0, 1.0 ), mix( 1.6, 0.7, uGloss.w ) ) );
		meltRoom = mix( meltRoom, uPage, smoothstep( - 0.15, - 0.5, meltBack.y ) );
		vec3 meltWindow = normalize( vec3( - 0.45, 0.8, - 0.4 ) );
		vec3 meltSide = normalize( cross( meltWindow, vec3( 0.0, 1.0, 0.0 ) ) );
		vec2 meltPane = abs( vec2( dot( meltBack, meltSide ), dot( meltBack, cross( meltSide, meltWindow ) ) ) );
		float meltGlass = ( 1.0 - smoothstep( 0.12, 0.17, meltPane.x ) ) * ( 1.0 - smoothstep( 0.26, 0.32, meltPane.y ) ) * step( 0.0, dot( meltBack, meltWindow ) );
		float meltSunlit = uGloss.y * pow( max( dot( meltUp, normalize( uSunWay + meltEye ) ), 0.0 ), uGloss.z );
		float meltGlance = 0.04 + ( 0.96 * pow( 1.0 - clamp( dot( meltUp, meltEye ), 0.0, 1.0 ), 5.0 ) );
		vec3 meltShine = vec3( ( uGloss.x * meltGlance * ( meltRoom + ( 5.0 * meltGlass ) ) ) + meltSunlit );
		// A mirror shows nothing else
		vec3 meltLit = mix( outgoingLight + meltShine, ( diffuseColor.rgb * ( meltRoom + ( 0.6 * meltGlass ) ) ) + meltSunlit, uGloss.w * ( 1.0 - meltInk ) );

		gl_FragColor = vec4( linearToOutputTexel( vec4( meltLit, 1.0 ) ).rgb, 1.0 );
		vec3 meltCast = vec3( 0.0 );
		if ( uClear.x > 0.0 ) {
			// A clear liquid has the colour the die was seen to have, and is as clear as the die was
			vec4 whole = textureLod( tSeen, vec2( 0.5 ), uSoft.w );
			vec3 body = whole.rgb / max( whole.a, 0.001 );
			// (the die's bright edges and numbers aren't part of that colour: it's no brighter than the die's faces)
			vec3 own = linearToOutputTexel( vec4( uFace, 1.0 ) ).rgb;
			body *= mix( 1.0, min( ( own.r + own.g + own.b ) / max( body.r + body.g + body.b, 0.001 ), 1.0 ), uBody.z );
			body = clamp( mix( vec3( dot( body, vec3( 0.3333 ) ) ), body, uBody.w ), 0.0, 1.0 );
			float dense = clamp( whole.a / max( textureLod( tForm, vec2( 0.5 ), uSoft.w ).a, 0.001 ), 0.0, 1.0 );
			// Its colour is pale where it's thin and deep where it's thick
			float thick = clamp( meltHigh / 0.13, 0.0, 1.0 );
			vec3 colour = pow( body, vec3( mix( uBody.x, uBody.y, thick ) ) );
			// It carries the lights and darks that could be seen in the die, drawn out
			float glints = dot( meltSeen.rgb, vec3( 1.0 ) ) / max( meltSeen.a * dot( whole.rgb / max( whole.a, 0.001 ), vec3( 1.0 ) ), 0.001 );
			colour *= mix( 1.0, clamp( glints, 0.6, 1.8 ), meltSeen.a * ( 0.4 + ( 0.4 * uSoft.z ) ) );
			// Its edge is a dark line on the side towards the sun; and the light that goes through it gathers inside its edge on the side away from the sun
			float sunward = dot( meltSlope / max( length( meltSlope ), 0.001 ), uSun );
			float line = ( 1.0 - smoothstep( 0.0, 0.05, meltIn.x ) ) * ( 0.65 - ( 0.35 * sunward ) );
			float gathered = clamp( sunward, 0.0, 1.0 ) * smoothstep( 0.015, 0.07, meltIn.x ) * ( 1.0 - smoothstep( 0.08, 0.3, meltIn.x ) );
			colour *= 1.0 - ( uClear.y * line );
			colour = mix( colour, min( ( pow( body, vec3( 0.3 ) ) * 1.1 ) + 0.06, 1.0 ), gathered * uClear.z );
			float opaque = dense * mix( uClear.w, 1.0, max( thick, gathered ) );
			opaque = max( opaque, ( 0.5 + ( 0.5 * dense ) ) * line );
			colour = mix( colour, linearToOutputTexel( vec4( uInk, 1.0 ) ).rgb, meltInk );
			opaque = max( opaque, meltInk );
			// What shines on it shines all the same
			vec3 shine = linearToOutputTexel( vec4( meltShine, 1.0 ) ).rgb;
			gl_FragColor = vec4( ( colour * opaque ) + shine, opaque + ( ( 1.0 - opaque ) * clamp( dot( shine, vec3( 0.4 ) ), 0.0, 1.0 ) ) );
			meltCast = pow( body, vec3( 0.6 ) ) * uShade.z;
		}

		// The liquid's shadow on the page: it falls away from the sun, close under its edge. A clear liquid's is coloured by it
		float shadow = 0.0;
		if ( meltThere < 1.0 ) {
			float under = meltPool( meltAt + ( uSun * uShade.y ), meltElsewhere ).x;
			shadow = uShade.x * smoothstep( - 0.02 - ( 0.5 * uShade.y ), 0.02 + ( 0.5 * uShade.y ), under );
		}
		gl_FragColor *= meltThere;
		gl_FragColor += vec4( meltCast, 1.0 ) * shadow * ( 1.0 - gl_FragColor.a );

		// What's still solid is the die as it was
		gl_FragColor = ( meltSeen * meltSolid ) + ( gl_FragColor * ( 1.0 - ( meltSeen.a * meltSolid ) ) );

		if ( gl_FragColor.a < 0.003 ) discard;

		// A die that still stands is in front of another die's liquid; where their liquids meet, one lies over the other
		gl_FragDepth = gl_FragCoord.z - ( uDepth.x * ( uDepth.y + ( step( 0.5, meltCover * meltSolid ) * meltForm.g * ${TALLEST.toFixed(1)} * uStand ) ) );
	}
`;

// It melts from its corners in, into a puddle of itself, which sags, gathers and runs off the bottom of the screen
export const startMelt = (stage: ExitStage): ExitRun => {
	const { renderer, scene, camera } = stage;
	const size = renderer.getDrawingBufferSize(new Vector2());

	const square = stage.keep(new BufferGeometry());
	square.setAttribute('position', new Float32BufferAttribute([ -0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0, -0.5 ], 3));
	square.setAttribute('normal', new Float32BufferAttribute([ 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0 ], 3));

	const formMaterial = stage.keep(new ShaderMaterial({ ...FORM_SHADER, uniforms: { map: { value: null }, drawn: { value: 0 }, face: { value: null }, ink: { value: null } } }));
	const copyMaterial = stage.keep(new ShaderMaterial({ ...COPY_SHADER, uniforms: { map: { value: null } }, blending: NoBlending, depthTest: false, depthWrite: false, side: DoubleSide }));
	const copier = new Mesh(square, copyMaterial);
	copier.frustumCulled = false;
	// A die that's there only to cast its shadow
	const unseen = stage.keep(new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));

	// Each die has its picture taken, by itself: nothing else is drawn meanwhile, and the shadows on the table are left as they are
	const others = scene.children.filter(child => child.visible && !('isLight' in child));
	const shadows = renderer.shadowMap.autoUpdate;
	renderer.shadowMap.autoUpdate = false;
	others.forEach(child => child.visible = false);

	const photos = stage.dice.map(die => {
		// The part of the screen the die is on, in the screen's own pixels, counted from its bottom left corner
		die.mesh.updateMatrixWorld();
		const corners = die.geometry.getAttribute('position');
		const box = new Box2();
		const corner = new Vector3();
		for (let n = 0; n < corners.count; ++n) {
			corner.fromBufferAttribute(corners, n).applyMatrix4(die.mesh.matrixWorld).project(camera);
			box.expandByPoint(new Vector2((corner.x + 1) * size.x / 2, (corner.y + 1) * size.y / 2));
		}
		const left = Math.min(Math.max(Math.floor(box.min.x) - 3, 0), size.x - 1);
		const bottom = Math.min(Math.max(Math.floor(box.min.y) - 3, 0), size.y - 1);
		const width = Math.max(Math.min(Math.ceil(box.max.x) + 3, size.x) - left, 1);
		const height = Math.max(Math.min(Math.ceil(box.max.y) + 3, size.y) - bottom, 1);

		// The die as it's seen now, exactly: what the screen itself shows of it, and smaller copies of that for when it softens
		die.mesh.visible = true;
		renderer.setRenderTarget(null);
		renderer.render(scene, camera);
		const shown = new FramebufferTexture(width, height);
		shown.magFilter = LinearFilter;
		shown.minFilter = LinearFilter;
		renderer.copyFramebufferToTexture(shown, new Vector2(left, bottom));
		const seen = stage.keep(new WebGLRenderTarget(width, height, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter }));
		copyMaterial.uniforms.map.value = shown;
		renderer.setRenderTarget(seen);
		renderer.render(copier, camera);
		shown.dispose();

		// And from the same place, what it's made up of
		const lens = camera.clone();
		lens.setViewOffset(size.x, size.y, left, size.y - bottom - height, width, height);
		const form = stage.keep(new WebGLRenderTarget(width, height, { samples: 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter }));
		formMaterial.uniforms.map.value = die.material.map;
		formMaterial.uniforms.drawn.value = die.material.map ? 1 : 0;
		formMaterial.uniforms.face.value = die.face;
		formMaterial.uniforms.ink.value = die.ink;
		const material = die.mesh.material;
		die.mesh.material = formMaterial;
		renderer.setRenderTarget(form);
		renderer.render(scene, lens);
		renderer.setRenderTarget(null);
		die.mesh.material = material;
		die.mesh.visible = false;

		// Where a point of the table is in those pictures
		const at = (x: number, z: number) => {
			corner.set(x, LIFT, z).project(camera);
			return new Vector2((((corner.x + 1) * size.x / 2) - left) / width, (((corner.y + 1) * size.y / 2) - bottom) / height);
		};
		const origin = at(0, 0);
		const alongX = at(1, 0).sub(origin);
		const alongZ = at(0, 1).sub(origin);
		const place = new Matrix3().set(alongX.x, alongZ.x, origin.x, alongX.y, alongZ.y, origin.y, 0, 0, 1);

		return { seen: seen.texture, form: form.texture, place: place, pixel: 1 / (alongX.length() * width), whole: Math.max(Math.floor(Math.log2(Math.min(width, height))) - 1, 0) };
	});

	others.forEach(child => child.visible = true);
	renderer.shadowMap.autoUpdate = shadows;

	// How much nearer the screen something a unit higher is, as the screen measures depth
	const onTable = new Vector3(0, 0, 0).project(camera);
	const above = new Vector3(0, 1, 0).project(camera);
	const depth = (onTable.z - above.z) / 2;
	// Seen from just off straight above, something higher is drawn a little further up the screen: this far for each unit of height
	const lean = Math.abs(above.y - onTable.y) / Math.abs(new Vector3(0, 0, 1).project(camera).y - onTable.y);
	const sun = new Vector2(stage.sunDirection.x, stage.sunDirection.z).normalize();
	const floor = stage.view.maxZ;
	// How long what a run leaves behind it takes to thin away to nothing
	const trail = 0.26;
	const mix = (a: number, b: number, by: number) => a + ((b - a) * by);
	const smooth = (x: number) => x * x * (3 - (2 * x));

	// The dice lowest on the screen are nearest, and their liquid lies over the others'
	const order = stage.dice.map((_, n) => n).sort((a, b) => stage.dice[a].mesh.position.z - stage.dice[b].mesh.position.z);
	// They don't all let go at once
	const lots = stage.dice.map(() => Math.random());

	const melts = stage.dice.map((die, n) => {
		const photo = photos[n];
		const layer = order.indexOf(n);
		const liquid = LIQUIDS[die.look];
		const at = die.mesh.position.clone();
		const waits = lots.filter(lot => lot < lots[n]).length * Math.min(0.07, 0.16 / Math.max(stage.dice.length - 1, 1));

		// How far its outline reaches from its middle, at the most and at the least
		const points = die.definition.vertices.map(v => v.clone().applyQuaternion(die.mesh.quaternion).multiplyScalar(die.scale));
		const reach = Math.max(...points.map(p => Math.hypot(p.x, p.z)));
		const within = Math.min(...Array.from({ length: 24 }, (_, i) => Math.max(...points.map(p => (p.x * Math.cos(i * Math.PI / 12)) + (p.z * Math.sin(i * Math.PI / 12))))));
		const top = Math.max(...points.map(p => p.y)) + at.y;

		// Its top face as it's seen on the table, each of its edges with the outside of the face on its right
		const face = DiceLogic.getTopFace(die.definition, die.mesh.quaternion);
		const outline = face.polygon.map(v => {
			const p = v.clone().applyQuaternion(die.mesh.quaternion).multiplyScalar(die.scale);
			return new Vector2(p.x, p.z - (lean * (p.y + at.y)));
		});
		const middle = outline.reduce((sum, p) => sum.add(p), new Vector2()).divideScalar(outline.length);
		if (((outline[1].x - outline[0].x) * (middle.y - outline[0].y)) - ((outline[1].y - outline[0].y) * (middle.x - outline[0].x)) < 0) {
			outline.reverse();
		}
		const edges = outline.map((a, i) => {
			const b = outline[(i + 1) % outline.length];
			const out = new Vector2(b.y - a.y, a.x - b.x).normalize();
			return new Vector3(out.x, out.y, out.dot(a));
		});
		// A face with three edges has a fourth that nothing is ever outside
		while (edges.length < 4) {
			edges.push(new Vector3(0, 0, 10));
		}
		// How far outside the face a point is (less than nothing inside it)
		const outside = (p: Vector2) => Math.max(...edges.map(e => (e.x * p.x) + (e.y * p.y) - e.z));
		const faceDepth = -outside(middle);
		const beyond = Math.max(...points.map(p => outside(new Vector2(p.x, p.z - (lean * (p.y + at.y))))), 0.02);

		// The die itself is no longer drawn, but it still casts its shadow
		const group = stage.add(new Group());
		group.position.set(at.x, 0, at.z);
		die.mesh.position.set(0, at.y, 0);
		die.mesh.material = unseen;
		group.add(die.mesh);

		// The puddle: a round pool, not much bigger than the die, with a few lobes that push out from it, each in its own time. They're of all sizes, and most are on its lower side
		const pool = reach * 1.1;
		const lobes = Array.from({ length: BLOBS }, (_, i) => {
			const upper = i >= BLOBS - 2;
			const angle = upper ? (-Math.PI / 2) + ((i - BLOBS + 1.5) * 1.5) + ((Math.random() - 0.5) * 0.8) : (Math.PI / 2) + ((((i + Math.random()) / (BLOBS - 2)) - 0.5) * 3.6);
			const low = Math.sin(angle);
			const lobeSize = pool * (upper ? 0.4 + (Math.random() * 0.1) : 0.2 + (Math.random() * 0.24));
			const proud = pool * liquid.lobed * (upper ? 0.03 + (Math.random() * 0.05) : 0.03 + (0.3 * (Math.random() ** 2)) + (0.1 * Math.max(low, 0)));
			return {
				angle: angle,
				low: low,
				out: (pool * 0.8) + proud - lobeSize,
				size: lobeSize,
				from: Math.random() * 0.1,
				takes: 0.35 + (Math.random() * 0.25),
				// Once the pool runs, how far behind it this lobe is left
				lags: 0.1 + (Math.random() * 0.2)
			};
		});

		// How fast something must fall from here to be off the bottom of the screen in time, and no slower than looks right
		const pullFrom = (z: number) => Math.max(46, (2 * Math.max(floor - z, 0.5)) / (0.5 ** 2));
		// It doesn't run quite straight: this far to either side, this often, starting on this side
		const wanders = () => new Vector3(0.03 + (Math.random() * 0.05), 1.2 + (Math.random() * 1.2), Math.random() * Math.PI * 2);

		// The whole pool lets go and runs as one drop; before or after it, one or two of its lower lobes may run by themselves
		const lets = 0.38 + waits + (Math.random() * 0.04);
		const mainPull = pullFrom(at.z + (reach * 0.5));
		const hangs = (lobe: number) => Math.cos(lobes[lobe].angle) * (lobes[lobe].out + lobes[lobe].size);
		const fingers = lobes.map((_, i) => i).filter(i => (lobes[i].low > 0.2) && (Math.abs(hangs(i)) > pool * 0.45));
		const chosen = fingers.filter((_, i) => Math.random() < ((i === 0) ? 0.55 : 0.3)).slice(0, RUNS - 1);
		const runs = [
			{ lobe: -1, gathers: lets - 0.24, lets: lets, creep: 0.12, pull: mainPull, trail: 0.085 + (Math.random() * 0.03), wander: wanders() },
			...chosen.map(lobe => {
				const goes = lets - 0.12 + (Math.random() * 0.14);
				return { lobe: lobe, gathers: goes - 0.16, lets: goes, creep: 0.1 + (Math.random() * 0.1), pull: pullFrom(at.z + reach) * (0.75 + (Math.random() * 0.2)), trail: 0.04 + (Math.random() * 0.02), wander: wanders() };
			})
		];

		// The colours of what's marked in the stuff it's made of (they're given as they're painted, which may be thinly)
		const paints = die.style.pattern?.colors ?? [];
		const marks = [ 0, paints.length - 1 ].map(n => new Color((paints[n] ?? '#000000').replace(/rgba\(([^,]+),([^,]+),([^,]+),[^)]+\)/, 'rgb($1,$2,$3)')));

		const glow = die.material.emissive.clone().multiplyScalar(die.material.emissiveIntensity);
		const uniforms: Record<string, IUniform> = {
			tSeen: { value: photo.seen },
			tForm: { value: photo.form },
			tNoise: { value: stage.getNoise() },
			uPlace: { value: photo.place },
			uCentre: { value: new Vector2(at.x, at.z) },
			uImage: { value: new Vector3(middle.x, middle.y, faceDepth) },
			uPixel: { value: photo.pixel },
			uDepth: { value: new Vector2(depth, 0.004 * layer) },
			uBlobs: { value: Array.from({ length: BLOBS }, () => new Vector3(0, 0, -1)) },
			uRunA: { value: Array.from({ length: RUNS }, () => new Vector4(0, 0, 0, -1)) },
			uRunB: { value: Array.from({ length: RUNS }, () => new Vector4(1, 0.5, 0, 0)) },
			uRunC: { value: Array.from({ length: RUNS }, () => new Vector4(0, 1, 0, 1)) },
			uRunD: { value: Array.from({ length: RUNS }, () => new Vector4(0, 0, 0, 1)) },
			uRunE: { value: Array.from({ length: RUNS }, () => new Vector4(0, 0, 1, 0)) },
			uRaft: { value: edges },
			uMelt: { value: new Vector4(10, 0, 0.1, 0) },
			uLump: { value: new Vector4(0, 1, 0, 0) },
			uSlump: { value: new Vector3(0, 0, reach) },
			uSoft: { value: new Vector4(0, 0.12, 1, photo.whole) },
			uFlow: { value: new Vector4(1, 1, 0, 0) },
			uFilm: { value: new Vector4(liquid.thickness, liquid.rim, liquid.dome, 0) },
			uShape: { value: new Vector2(liquid.lobed < 1 ? 0.35 : 0.2, liquid.ragged) },
			uThreads: { value: 0 },
			uFace: { value: die.face.clone().multiplyScalar(liquid.wet) },
			uInk: { value: die.ink },
			uMarks: { value: !die.style.pattern ? 0 : (die.style.pattern.type === 'veins') ? 2 : 1 },
			uMarkA: { value: marks[0].multiplyScalar(liquid.wet) },
			uMarkB: { value: marks[1].multiplyScalar(liquid.wet) },
			uSheen: { value: liquid.film ?? 0 },
			uGlow: { value: new Vector4(glow.r, glow.g, glow.b, die.material.emissiveMap ? 0 : 1) },
			uClear: { value: liquid.clear ? new Vector4(1, liquid.clear.edge, liquid.clear.gathers, liquid.clear.thin) : new Vector4() },
			uBody: { value: new Vector4(liquid.clear?.pale ?? 1, liquid.clear?.deep ?? 1, liquid.clear?.faced ? 1 : 0, liquid.clear?.vivid ?? 1) },
			uGloss: { value: new Vector4(liquid.gloss, liquid.sun, liquid.sharp, liquid.mirror) },
			uSunWay: { value: stage.sunDirection.clone().normalize() },
			uPage: { value: stage.onDark ? 0.03 : 0.9 },
			uSun: { value: sun },
			uShade: { value: new Vector3(0, 0.045, stage.onDark ? 0.8 : 0.7) },
			uStand: { value: 1 },
			uReach: { value: 0 }
		};
		const material = stage.keep(new MeshStandardMaterial({ transparent: true, premultipliedAlpha: true, roughness: liquid.roughness, metalness: 0 }));
		material.onBeforeCompile = shader => {
			Object.assign(shader.uniforms, uniforms);
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', `#include <common>\n${LIQUID_VERTEX_PARS}`)
				.replace('#include <begin_vertex>', `#include <begin_vertex>\n${LIQUID_VERTEX}`);
			shader.fragmentShader = shader.fragmentShader
				.replace('#include <common>', `#include <common>\n${LIQUID_PARS}`)
				.replace('#include <map_fragment>', LIQUID_SURFACE)
				.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * ( 1.0 - meltInk );')
				.replace('#include <normal_fragment_maps>', LIQUID_NORMAL)
				.replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\n#ifdef USE_CLEARCOAT\n\tclearcoatNormal = normal;\n#endif')
				.replace('#include <emissivemap_fragment>', LIQUID_GLOW)
				.replace('#include <dithering_fragment>', LIQUID_OUT);
		};

		const sheet = stage.add(new Mesh(square, material));
		sheet.renderOrder = 1 + layer;

		return {
			group: group,
			sheet: sheet,
			uniforms: uniforms,
			liquid: liquid,
			at: at,
			reach: reach,
			within: within,
			top: top,
			pool: pool,
			lobes: lobes,
			runs: runs,
			faceDepth: faceDepth,
			beyond: beyond,
			// How many of the screen's pixels there are to one of the page's
			fine: 1 / (photo.pixel * stage.pixelsPerUnit),
			// Some dice go soft a little sooner than others
			rate: 0.9 + (Math.random() * 0.25)
		};
	});

	// It lasts until the last of the slowest run's trail has gone
	const lasts = (pull: number, from: number) => Math.sqrt((2 * Math.max(floor + 0.5 - from, 0.5)) / pull) + 0.1 + (trail * 0.5);
	const duration = Math.min(Math.max(...melts.flatMap(melt => melt.runs.map(run => run.lets + lasts(run.pull, melt.at.z))), 0.9), 1.6);

	return {
		duration: duration,
		update: k => {
			const t = k * duration;
			// Nothing is there before it starts
			const starts = Math.min(t / 0.04, 1);
			// How big something is once this much of it has gone: when it has all gone it's less than nothing, so that no trace of it is left where it would have met another, nor any shadow
			const sized = (r: number, gone: number) => (r * (1 - (gone ** 1.5))) - (0.4 * span(gone, 0.85, 1));

			melts.forEach(melt => {
				const u = melt.uniforms;
				const main = melt.runs[0];
				const soft = t * melt.rate;

				// The pool wells out from under the die and sags down the screen, slowly at first, until it lets go
				const held = Math.min(t, main.lets);
				const spread = 1 - ((1 - span(held * melt.rate, 0, 0.5)) ** 2.2);
				const creeps = span(held, 0.08, main.lets) ** 2;
				const sags = (0.1 * spread) + (0.16 * creeps);
				const placed = melt.lobes.map(lobe => {
					const grown = easeOut(span(held * melt.rate, lobe.from, lobe.from + lobe.takes));
					const out = mix(melt.within * 0.42, lobe.out, grown);
					return {
						x: Math.cos(lobe.angle) * out,
						z: (lobe.low * out) + (sags * (0.55 + (0.45 * lobe.low))),
						size: mix(melt.within * 0.4, lobe.size, grown) * (1 + (0.15 * Math.max(lobe.low, 0) * creeps))
					};
				});
				const whole = mix(melt.within * 0.88, melt.pool * 0.8, spread);

				const runA = u.uRunA.value as Vector4[];
				const runB = u.uRunB.value as Vector4[];
				const runC = u.uRunC.value as Vector4[];
				const runD = u.uRunD.value as Vector4[];
				const runE = u.uRunE.value as Vector4[];
				const box = new Box2();
				const cover = (x: number, z: number, r: number) => {
					box.expandByPoint(new Vector2(x - r, z - r));
					box.expandByPoint(new Vector2(x + r, z + r));
				};

				// Each run gathers, hangs for a moment, lets go and falls, faster and faster, drawn out longer the faster it goes; it gets smaller as it goes, for what it leaves behind
				const drops = melt.runs.map((run, i) => {
					const lobe = (run.lobe < 0) ? { x: 0, z: sags * 0.6, size: whole } : placed[run.lobe];
					const gathered = span(t, run.gathers, run.lets) ** 2;
					const since = Math.max(t - run.lets, 0);
					const x = lobe.x;
					const from = lobe.z + (run.creep * gathered);
					// Its lower edge goes first and its upper edge follows, so it's drawn out into a tail; there's only so much of it, so the longer it is, the narrower
					const fallen = 0.5 * run.pull * since * since;
					const swollen = lobe.size * (1 + ((run.lobe < 0) ? 0 : 0.2 * gathered));
					const longest = 2.6 * swollen;
					const tail = longest * (1 - Math.exp((-0.9 * fallen) / longest));
					const left = 1 - (0.4 * smooth(span(since, 0, 0.3))) - (0.15 * span(since, 0.3, 0.6));
					const size = (Math.sqrt((1.44 * tail * tail) + (30.7 * swollen * swollen * left)) - (1.2 * tail)) / 5.54;
					const z = from + fallen;
					const origin = from + (((run.lobe < 0) ? -0.35 : 0.5) * lobe.size);
					const loose = span(since, 0, 0.06);
					runA[i].set(x, origin, z, size);
					runB[i].set(size + tail, 0.5 + (0.7 * (1 - Math.exp((-1.5 * fallen) / longest))), run.trail * loose, (run.lobe < 0) ? 1 : 0.8 * loose);
					runC[i].set(since, run.pull, 0.2, from);
					runD[i].set(run.wander.x, run.wander.y, run.wander.z, trail);
					runE[i].set(x, from, lobe.size, smooth(span(since, 0, 0.1)));

					// It needs drawing from its head back to where its trail hasn't yet thinned away
					const bare = (since > 0.3 + trail) ? from + (0.5 * run.pull * ((since - trail - 0.1) ** 2)) : origin;
					cover(x, z, size + run.wander.x + 0.1);
					cover(x, Math.min(bare, z - tail - size), size + run.wander.x + 0.1);
					return { x: x, z: z, from: from, since: since, fallen: fallen };
				});
				for (let i = melt.runs.length; i < RUNS; ++i) {
					runA[i].w = -1;
				}

				// The lobes go with the pool when it runs. They draw in to the line it runs along and are left behind it, swells in its tail that are soon lost; the uppermost go first
				const blobs = u.uBlobs.value as Vector3[];
				const drop = drops[0];
				const ran = drop.since;
				melt.lobes.forEach((lobe, i) => {
					if (melt.runs.some(run => run.lobe === i)) {
						blobs[i].set(0, 0, -1);
						return;
					}

					const dx = placed[i].x;
					const dz = placed[i].z - drop.from;
					const high = Math.min(Math.max(-dz / whole, 0), 1);
					const gone = smooth(span(ran, 0, (dz > 0) ? 0.1 : 0.14 - (0.05 * high)));
					blobs[i].set(drop.x + (dx * (1 - gone)), drop.z + (dz * (1 - (0.6 * gone))) - ((dz > 0) ? 0 : drop.fallen * lobe.lags), sized(placed[i].size, gone));
				});

				// The die goes soft from its corners in, until only its top face is left, and then that goes too
				const melted = 1 - ((1 - span(soft, 0, SOLID - 0.06)) ** 1.6);
				const front = (melt.beyond + 0.08) - ((melt.beyond + melt.faceDepth + 0.33) * melted);
				(u.uMelt.value as Vector4).set(front, 0.1 + (0.12 * span(soft, 0, 0.3)), 0.1 + (0.5 * span(soft, 0, 0.4)), Math.max(Math.log2((1 + (5 * span(soft, 0, 0.15))) * melt.fine), 0));
				const slump = span(soft, 0, 0.6);
				const sunk = easeOut(span(soft, 0, 0.55));
				(u.uLump.value as Vector4).set(0.5 * (1 - slump) * starts, 0.25 + (0.8 * easeOut(slump)), lean * melt.top * sunk, 0.7 * span(soft, 0, 0.5));
				(u.uSlump.value as Vector3).set(sags, 0.07 * (1 - ((1 - span(soft, 0, 0.4)) ** 2)), melt.reach);
				(u.uSoft.value as Vector4).set(1.1 * span(soft, 0.05, 0.45), 0.12 + (0.2 * span(soft, 0, 0.4)), 1 - span(soft, 0.15, 0.6), (u.uSoft.value as Vector4).w);
				(u.uFlow.value as Vector4).set(1.25 + (0.75 * span(soft, 0.05, 0.6)), 0.5, 0.22 * span(soft, 0.02, 0.6), t * 0.3);
				(u.uFilm.value as Vector4).set(melt.liquid.thickness, melt.liquid.rim, melt.liquid.dome * (1 - (0.15 * span(t, 0.2, 0.7))), starts);
				u.uThreads.value = 0.7 * span(soft, 0.1, 0.7);
				// Once it runs its edge is drawn smooth
				(u.uShape.value as Vector2).y = melt.liquid.ragged * (1 - smooth(span(ran, 0, 0.1)));
				// Its shadow is soft, and falls further from it the higher it still stands
				(u.uShade.value as Vector3).set(0.34 * span(t, 0, 0.12), 0.04 + (0.22 * (1 - sunk)), (u.uShade.value as Vector3).z);
				u.uStand.value = 1 - sunk;

				// What casts its shadow sinks with it
				melt.group.scale.set(1 + (0.1 * slump), Math.max(1 - sunk, 0.02), 1 + (0.1 * slump));

				// The liquid is drawn on a sheet that only just covers it, its shadow, and the die while there's any of that left
				blobs.forEach(blob => {
					if (blob.z > -0.1) {
						cover(blob.x, blob.y, blob.z + 0.1);
					}
				});
				const solid = soft < SOLID;
				u.uReach.value = solid ? melt.reach + 0.5 : 0;
				if (solid) {
					cover(0, 0, melt.reach + 0.5);
				}
				box.expandByScalar(0.15);
				box.max.y = Math.min(box.max.y, floor - melt.at.z + 0.2);
				box.min.y = Math.min(box.min.y, box.max.y - 0.01);
				melt.sheet.position.set(melt.at.x + ((box.min.x + box.max.x) / 2), LIFT, melt.at.z + ((box.min.y + box.max.y) / 2));
				melt.sheet.scale.set(Math.max(box.max.x - box.min.x, 0.01), 1, Math.max(box.max.y - box.min.y, 0.01));
				melt.sheet.visible = k < 1;
			});

			stage.setShadow(1 - span(t, 0, 0.14));
		}
	};
};
