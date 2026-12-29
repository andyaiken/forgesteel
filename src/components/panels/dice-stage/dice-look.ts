import { Color, HSL, SRGBColorSpace } from 'three';
import type { DieCore } from '@/components/panels/dice-stage/dice-core';
import type { GemStone } from '@/components/panels/dice-stage/dice-gem';
import { Options } from '@/models/options';
import { hasMarkings } from '@/components/panels/dice-stage/dice-markings';

// What the dice look like: every material is worked out from the one colour that's been chosen for the dice.

// What the dice look like they're made of
export type DiceLook = Options['diceStyle'];

// How the dice mark a result when they come to rest: 'high' is a top result, 'crit' a critical hit
export type DiceFlourish = 'high' | 'crit';

export interface DieStyle {
	name: string;
	// Whether its face is pale, and its numbers dark
	pale?: boolean;
	face: string;
	ink: string;
	// Drawn around the edge of each face so the edges read clearly
	rim: string;
	// Light the die gives off, for a result worth marking: from the whole die, or only from its numbers and edges
	glow?: { color: string, from: 'die' | 'ink' };
	// What it's made of; moulded plastic if not given
	surface?: DieSurface;
	// Markings in the material itself, drawn under the numbers: flecks or veins, flakes of glitter, or the nap of a cloth, in these colours
	pattern?: DiePattern;
	// The numbers have this drawn round them, to stand out from a face that's busy
	halo?: string;
	// The stone it's cut from, if it's a gemstone: a clear one that's looked into, not a surface that's looked at
	gem?: GemStone;
	// The liquid in the middle of it, if it's a clear die with a hollow in it
	core?: DieCore;
}

export interface DiePattern {
	type: 'flecks' | 'veins' | 'flakes' | 'nap';
	colors: string[];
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
	// A film over it, like oil on water, that splits the light into colours: how strong it is, and how thin and how thick it gets (in nanometres),
	// which is what decides the colours. The numbers and edges don't have it
	film?: { strength: number, thickness: [ number, number ] };
	// A pile, like a cloth's, that catches the light where it's seen edge-on: how strong that is, how widely it spreads, and its colour. The numbers don't have it
	sheen?: { strength: number, roughness: number, color: string };
}

export const PLASTIC: DieSurface = { roughness: 0.45, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.3 };
const METAL: DieSurface = { roughness: 0.3, metalness: 1, clearcoat: 0, clearcoatRoughness: 0, inkRoughness: 0.6, inkMetalness: 0, reflection: 1.25 };
const STONE: DieSurface = { roughness: 0.9, metalness: 0, clearcoat: 0.05, clearcoatRoughness: 0.8 };
const MARBLE: DieSurface = { roughness: 0.55, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.3 };
const GEM: DieSurface = { roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, inkRoughness: 0.5, inkMetalness: 0, seeThrough: true };
const GLASS: DieSurface = { roughness: 0.05, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.05, reflection: 0.22, seeThrough: true };

// The room's lamp is right above the dice, and a clear coat would show it as a white glare over the top face: these have little or none
const PEARL: DieSurface = { roughness: 0.5, metalness: 0.6, clearcoat: 0, clearcoatRoughness: 0, inkRoughness: 0.8, inkMetalness: 0, reflection: 0.3, film: { strength: 1, thickness: [ 240, 420 ] } };
const IRIDESCENT: DieSurface = { roughness: 0.28, metalness: 1, clearcoat: 0, clearcoatRoughness: 0, inkRoughness: 0.8, inkMetalness: 0, reflection: 0.5, film: { strength: 1, thickness: [ 180, 620 ] } };
// The flakes are set in resin: it's smooth, whichever way they lie
const GLITTER: DieSurface = { roughness: 0.6, metalness: 0, clearcoat: 0.15, clearcoatRoughness: 0.1, inkRoughness: 0.8, inkMetalness: 0, reflection: 0.45 };
// Clear plastic, polished: it's the liquid inside it that's looked at
const CLEAR: DieSurface = { roughness: 0.06, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.05, reflection: 0.25, seeThrough: true };
// Cloth over the die: nothing on it shines, and all its light is from its pile (which each colour has its own)
const VELVET: DieSurface = { roughness: 1, metalness: 0, clearcoat: 0, clearcoatRoughness: 0 };

export const CRIT_GOLD = '#ffc53d';

// A colour of the die's own: the chosen one with its hue turned (in degrees), its strength multiplied, and its lightness (from 0 to 1) changed
const shift = (color: Color, change: { turn?: number, strength?: number, lightness?: (lightness: number) => number }) => {
	const hsl: HSL = { h: 0, s: 0, l: 0 };
	color.getHSL(hsl, SRGBColorSpace);
	return new Color().setHSL(
		(hsl.h + ((change.turn || 0) / 360) + 1) % 1,
		Math.min(hsl.s * (change.strength ?? 1), 1),
		Math.min(Math.max(change.lightness ? change.lightness(hsl.l) : hsl.l, 0), 1),
		SRGBColorSpace
	);
};

const within = (color: Color, least: number, most: number) => shift(color, { lightness: l => Math.min(Math.max(l, least), most) });
const toHex = (color: Color) => `#${color.getHexString(SRGBColorSpace)}`;
const toRGBA = (color: Color, opacity: number) => {
	const { r, g, b } = color.getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
	return `rgba(${[ r, g, b ].map(part => Math.round(part * 255)).join(', ')}, ${opacity})`;
};

// How bright a colour looks, from 0 to 1 (the parts of a three.js colour are amounts of light)
const getBrightness = (color: Color) => (color.r * 0.2126) + (color.g * 0.7152) + (color.b * 0.0722);
const getContrast = (a: Color, b: Color) => {
	const [ dark, light ] = [ getBrightness(a), getBrightness(b) ].sort((x, y) => x - y);
	return (light + 0.05) / (dark + 0.05);
};

export const toColor = (style: string) => {
	// A colour that's partly see-through is drawn here without that
	const parts = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(style);
	return new Color(parts ? `rgb(${parts[1]}, ${parts[2]}, ${parts[3]})` : style);
};

// How light or dark a die of each material can be, however light or dark the chosen colour is.
// Metal that's too dark shows nothing but the room, and one that's too pale burns out to white under the lamp
const RANGES: Record<DiceLook, [ number, number ]> = {
	plastic: [ 0.11, 0.89 ],
	metal: [ 0.31, 0.91 ],
	stone: [ 0.25, 0.88 ],
	marble: [ 0.14, 0.9 ],
	gem: [ 0, 1 ],
	glass: [ 0.19, 0.87 ],
	pearl: [ 0.26, 0.77 ],
	glitter: [ 0.12, 0.85 ],
	iridescent: [ 0.34, 0.73 ],
	// Velvet is deep in colour: a very pale one would look like felt
	velvet: [ 0.1, 0.8 ],
	// A liquid that's nearly black or nearly white has no colour for its film to play over
	liquid: [ 0.2, 0.82 ]
};

// The dice lie on the page itself. On a dark page a near-black die (and its shadow) would be lost, so there no die is darker than this
const LEAST_ON_DARK = 0.35;

// How much of each colour of light a gemstone of this colour lets through
const getStone = (color: Color): GemStone => {
	const getLeft = (c: Color): [ number, number, number ] => {
		const { r, g, b } = c.getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
		const most = Math.max(r, g, b, 0.01);
		// Even a black stone lets a little light through, or it wouldn't look like a stone at all
		const clear = 0.25 + (0.65 * Math.min(most * 1.2, 1));
		return [ r, g, b ].map(part => Math.min(Math.max(clear * ((part / most) ** 1.5), 0.05), 0.92)) as [ number, number, number ];
	};
	// Its colour is a little different along its grain
	return { across: getLeft(color), along: getLeft(shift(color, { turn: -14 })) };
};

// What a die of this material and colour looks like on the page it's thrown onto.
// If its markings aren't given a colour, they're shades of the die's own
export const getDieStyle = (look: DiceLook, chosen: string, onDark: boolean, markings: string | null = null): DieStyle => {
	const [ least, most ] = RANGES[look];
	// (A gemstone takes the page into account itself)
	const color = within(new Color(chosen), (onDark && (look !== 'gem')) ? Math.max(least, LEAST_ON_DARK) : least, most);
	const pale = getBrightness(color) > 0.36;
	const strength = color.getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace).s;
	const lighter = (amount: number, turn = 0) => shift(color, { turn: turn, lightness: l => l + amount });

	const marks = (markings && hasMarkings(look)) ? new Color(markings) : null;
	const markShade = (amount: number, turn = 0) => toHex(shift(marks!, { turn: turn, lightness: l => l + amount }));

	const style: DieStyle = {
		name: `${look}-${toHex(color)}${marks ? `-${toHex(marks)}` : ''}${onDark ? '-on-dark' : ''}`,
		pale: pale,
		face: toHex(color),
		ink: pale ? '#121214' : '#ffffff',
		rim: pale ? 'rgba(0, 0, 0, 0.2)' : `rgba(255, 255, 255, ${onDark ? 0.45 : 0.16})`
	};

	switch (look) {
		case 'plastic':
			return style;
		case 'metal':
			return {
				...style,
				rim: pale ? 'rgba(0, 0, 0, 0.3)' : `rgba(255, 255, 255, ${onDark ? 0.45 : 0.25})`,
				// Only the faces towards the light shine: on a dark page a little less metal lets the others show their own colour, not a dark room
				// A strong colour is reflected less brightly, or it'd turn to a different one where the lamp is
				surface: {
					...METAL,
					roughness: METAL.roughness + (0.12 * strength),
					...((onDark && !pale) ? { metalness: 0.7, reflection: 0.9 - (0.45 * strength) } : { reflection: 1.25 - (0.75 * strength) })
				}
			};
		case 'stone':
			return {
				...style,
				surface: STONE,
				// Only some of the flecks are of the second colour, or it wouldn't look like stone
				pattern: { type: 'flecks', colors: marks ? [ toHex(marks), markShade(0.08), toHex(lighter(-0.13)), toHex(marks) ] : [ toHex(lighter(0.13)), toHex(lighter(-0.13)), toHex(lighter(pale ? -0.24 : 0.26)), toHex(color.clone().lerp(new Color('#8a7f72'), 0.6)) ] }
			};
		case 'marble':
			return {
				...style,
				// Veins of any colour can run under the numbers, so the numbers are kept clear of them
				halo: marks ? style.face : undefined,
				surface: MARBLE,
				pattern: { type: 'veins', colors: marks ? [ toRGBA(marks, 0.9), toRGBA(marks, 0.6) ] : pale ? [ toRGBA(lighter(-0.42), 0.55), toRGBA(lighter(-0.28, 15), 0.4) ] : [ toRGBA(lighter(0.5), 0.75), toRGBA(lighter(0.32, 15), 0.6) ] }
			};
		case 'gem':
			return { ...style, rim: 'transparent', surface: GEM, gem: getStone(color) };
		case 'glass':
			return {
				...style,
				// A dark page darkens whatever is seen through, so there's more of the glass there
				face: toRGBA(color, onDark ? 0.8 : pale ? 0.5 : 0.72),
				rim: 'rgba(255, 255, 255, 0.8)',
				surface: GLASS
			};
		case 'pearl':
			return { ...style, surface: pale ? PEARL : { ...PEARL, metalness: 0.85, roughness: 0.42, reflection: 0.75 - (0.25 * strength), film: { strength: 1 - (0.7 * strength), thickness: [ 240, 420 ] } } };
		case 'glitter': {
			// The flakes are brighter than what they're set in, and not all quite the same colour
			const base = pale ? color : shift(color, { lightness: l => l * 0.6 });
			return {
				...style,
				face: toHex(base),
				halo: toHex(shift(base, { lightness: l => pale ? l + 0.12 : l * 0.65 })),
				rim: pale ? 'rgba(0, 0, 0, 0.3)' : 'rgba(255, 255, 255, 0.25)',
				surface: GLITTER,
				// The flakes nearly cover the die, so only some are of the second colour: it's still seen to be the colour it is
				pattern: { type: 'flakes', colors: marks ? [ toHex(marks), markShade(0.12), toHex(lighter(0.04)), toHex(lighter(-0.06)), toHex(lighter(0.12)) ] : (pale ? [ lighter(0.05), lighter(-0.1), lighter(0.12), lighter(-0.03, 18), lighter(-0.03, -18) ] : [ lighter(0.1), lighter(0.24), lighter(0.12, 28), lighter(0.16, -28), lighter(0.42) ]).map(toHex) }
			};
		}
		case 'iridescent': {
			return {
				...style,
				halo: pale ? '#d9dce4' : undefined,
				rim: pale ? 'rgba(0, 0, 0, 0.4)' : 'rgba(255, 255, 255, 0.35)',
				// The stronger the die's own colour, the weaker the film is, so that the colour is still seen
				surface: pale ?
					{ ...IRIDESCENT, roughness: 0.42, reflection: 0.5, film: { strength: 0.65 - (0.2 * strength), thickness: [ 220, 480 ] } }
					:
					{ ...IRIDESCENT, film: { strength: 1 - (0.45 * strength), thickness: [ 180, 620 ] } }
			};
		}
		case 'liquid': {
			// The liquid is the chosen colour, with a paler one of a hue to one side of it swirled through, and a darker one of a hue to the other side in its depths.
			// A film of colours plays over all of it: more over a liquid with little colour of its own, which would be dull without
			const liquid = shift(color, { strength: 1.15 });
			return {
				...style,
				// The plastic has only a breath of the colour, and the page is seen through it. On a dark page there's a little more of it, or the die's shape would be lost
				face: toRGBA(color, onDark ? 0.2 : 0.13),
				// The numbers are in front of the liquid at the middle of a face, but of the page at its edges: they're outlined so as to stand out from both
				halo: pale ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.55)',
				rim: onDark ? 'rgba(255, 255, 255, 0.5)' : pale ? 'rgba(0, 0, 0, 0.25)' : 'rgba(255, 255, 255, 0.5)',
				surface: CLEAR,
				core: {
					colors: [
						toHex(liquid),
						toHex(shift(liquid, { turn: 40, lightness: l => Math.min(l + 0.2, 0.86) })),
						toHex(shift(liquid, { turn: -55, lightness: l => Math.max(l - 0.14, 0.1) }))
					],
					film: 0.6 - (0.3 * strength),
					size: 0.74,
					face: onDark ? 0.2 : 0.13
				}
			};
		}
		case 'velvet': {
			// Face-on, the pile is seen into, and is darker and deeper in colour than the cloth is; edge-on it's paler, and catches the light
			// (But no darker than a die can be, or it'd be lost on a dark page)
			const base = shift(color, { strength: 1.1, lightness: l => Math.max(l * (pale ? 0.82 : 0.6), Math.min(l, onDark ? LEAST_ON_DARK : least)) });
			const shade = (amount: number) => toHex(shift(base, { lightness: l => l + amount }));
			return {
				...style,
				face: toHex(base),
				// The cloth goes over the edges, which are seen by its sheen: they've only a faint line
				rim: pale ? 'rgba(0, 0, 0, 0.12)' : `rgba(255, 255, 255, ${onDark ? 0.3 : 0.1})`,
				surface: { ...VELVET, sheen: { strength: 1, roughness: 0.35, color: toHex(shift(color, { strength: 0.85, lightness: l => Math.min(l + (pale ? 0.22 : 0.34), 0.94) })) } },
				// Where the pile has been brushed one way it's lighter, and the other way darker
				pattern: { type: 'nap', colors: [ shade(pale ? 0.08 : 0.1), shade(pale ? -0.1 : -0.07), shade(pale ? 0.03 : 0.04) ] }
			};
		}
	}
};

// A die's style while it marks a result. A critical hit turns its numbers and edges gold, and they stay lit; a top result is a flash of light from the whole die
export const getFlourishStyle = (style: DieStyle, kind: DiceFlourish): DieStyle => {
	if (kind === 'high') {
		return { ...style, name: `${style.name}-high`, glow: { color: '#ffffff', from: 'die' } };
	}

	const surface = style.surface || PLASTIC;
	const ink = style.pale ? '#8a5a00' : CRIT_GOLD;
	// Gold would be lost on a pale face that shines, shimmers or glitters, and on one that's nearly gold itself: there the numbers are outlined
	const lost = (style.pale && (surface.film || (surface.metalness === 1) || (style.pattern?.type === 'flakes'))) || (getContrast(toColor(style.face), new Color(ink)) < 3);
	return {
		...style,
		name: `${style.name}-crit`,
		ink: ink,
		halo: lost ? '#3a2400' : style.halo,
		rim: style.pale ? 'rgba(138, 90, 0, 0.8)' : 'rgba(255, 197, 61, 0.85)',
		glow: { color: style.pale ? '#c98a00' : CRIT_GOLD, from: 'ink' },
		// On a dark die the numbers and edges are gold leaf: metal that reflects the room, whatever the die itself is made of.
		// (Only a little of the room: it lights the die too, and a strong colour would be washed out)
		// On a pale die, shining gold would be lost against the face: there it's a deep gold paint
		surface: style.pale ? { ...surface, inkMetalness: 0, inkRoughness: 0.5 } : { ...surface, inkMetalness: 1, inkRoughness: 0.28, reflection: Math.max(surface.reflection || 0, 0.3) }
	};
};

// A die's style when its edges are picked out in the accent colour. On a gemstone, or a die that's much the same colour itself, it's a paler tint of that colour, which stands out against any
export const getHighlightStyle = (style: DieStyle, accent: string): DieStyle => {
	const edge = toColor(accent);
	const face = toColor(style.face);
	const alike = Math.hypot(edge.r - face.r, edge.g - face.g, edge.b - face.b) < 0.35;
	const rim = (style.gem || (alike && !style.pale)) ? edge.lerp(new Color('#ffffff'), alike ? 0.65 : 0.4).getStyle() : accent;
	return { ...style, name: `${style.name}-highlight`, rim: rim };
};
