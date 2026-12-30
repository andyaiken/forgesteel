import { BufferGeometry, CanvasTexture, CylinderGeometry, ExtrudeGeometry, LatheGeometry, Material, MeshStandardMaterial, SRGBColorSpace, Shape, Texture, Vector2 } from 'three';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { StandeeLogic } from '@/logic/standee-logic';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// The colours of the rings round the tokens (see style/colors.scss), a little stronger: plastic in the pale ones looks white
export const BASE_COLORS: { [key in MonsterRoleType]: string } = {
	[MonsterRoleType.NoRole]: '#b9b9b9',
	[MonsterRoleType.Ambusher]: '#e3bd35',
	[MonsterRoleType.Artillery]: '#a48fc4',
	[MonsterRoleType.Brute]: '#6d97d6',
	[MonsterRoleType.Controller]: '#e25f5b',
	[MonsterRoleType.Defender]: '#a89c64',
	[MonsterRoleType.Harrier]: '#cf8b88',
	[MonsterRoleType.Hexer]: '#a5bf6c',
	[MonsterRoleType.Mount]: '#7dbdd4',
	[MonsterRoleType.Support]: '#e8a765'
};

// The picture is measured on a grid this many cells across, with clear space round it for the border and the tab
const CELLS = 200;
const MARGIN = 28;
const GRID = CELLS + (2 * MARGIN);
const BORDER = 6;
const TAB_DEPTH = 16;
// The picture is two units tall
const UNIT = 2 / CELLS;

const CARD_THICKNESS = 0.035;
export const BASE_RADIUS = 0.62;
const BASE_HEIGHT = 0.17;
// The raised bar on the base that grips the card
const GRIP_HEIGHT = 0.09;

export const loadImage = (picture: string) => new Promise<HTMLImageElement>((resolve, reject) => {
	const image = new Image();
	image.onload = () => resolve(image);
	image.onerror = () => reject(new Error('The portrait could not be loaded'));
	image.src = picture;
});

const createCanvas = (size: number) => {
	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	return { canvas: canvas, context: canvas.getContext('2d', { willReadFrequently: true })! };
};

export interface StandeeCard {
	geometry: BufferGeometry;
	// The printed faces, then the cut edge
	materials: Material[];
	// How far it reaches from the middle of the base, and how tall it stands
	reach: number;
	height: number;
	// Everything to dispose of when it's finished with
	made: (BufferGeometry | Material | Texture)[];
}

/**
 * Cuts a picture out as a card with a white border, standing at the height it has in its base.
 * It's printed with this many pixels to a cell of the grid it's measured on (so 200 times that across the picture).
 * This fails if the picture can't be read, or there's nothing in it.
 */
export const cutCard = (picture: HTMLImageElement | HTMLCanvasElement, printScale: number, anisotropy: number): StandeeCard => {
	const scale = CELLS / Math.max(picture.width, picture.height);
	const width = picture.width * scale;
	const height = picture.height * scale;
	const left = (GRID - width) / 2;
	const top = (GRID - height) / 2;

	const measure = createCanvas(GRID);
	measure.context.drawImage(picture, left, top, width, height);
	const pixels = measure.context.getImageData(0, 0, GRID, GRID).data;
	const alpha = new Uint8Array(GRID * GRID);
	for (let n = 0; n < alpha.length; ++n) {
		alpha[n] = pixels[(n * 4) + 3];
	}
	const outline = StandeeLogic.getOutline(alpha, GRID, GRID, { border: BORDER, tabWidth: (2 * (BASE_RADIUS - 0.14)) / UNIT, tabDepth: TAB_DEPTH });
	if (!outline) {
		throw new Error('The portrait is empty');
	}

	// Printed on white card
	const print = createCanvas(GRID * printScale);
	print.context.fillStyle = 'white';
	print.context.fillRect(0, 0, GRID * printScale, GRID * printScale);
	print.context.imageSmoothingQuality = 'high';
	print.context.drawImage(picture, left * printScale, top * printScale, width * printScale, height * printScale);
	const texture = new CanvasTexture(print.canvas);
	texture.colorSpace = SRGBColorSpace;
	texture.anisotropy = anisotropy;

	// The picture's border meets the top of the grip, and the tab goes down through it into the base
	const ground = BASE_HEIGHT + GRIP_HEIGHT - (BORDER * 0.5 * UNIT);
	const points = outline.points.map(([ x, y ]) => new Vector2((x - outline.footX) * UNIT, ground + ((outline.footY - y) * UNIT)));
	const geometry = new ExtrudeGeometry(new Shape(points), { depth: CARD_THICKNESS, bevelEnabled: false });
	geometry.translate(0, 0, -CARD_THICKNESS / 2);
	// Both faces take the picture from where they are, so the back has it the other way round, as a cut-out has to
	const position = geometry.getAttribute('position');
	const uv = geometry.getAttribute('uv');
	for (let n = 0; n < position.count; ++n) {
		uv.setXY(n, ((position.getX(n) / UNIT) + outline.footX) / GRID, 1 - ((outline.footY - ((position.getY(n) - ground) / UNIT)) / GRID));
	}

	const face = new MeshStandardMaterial({ map: texture, roughness: 0.7 });
	const edge = new MeshStandardMaterial({ color: '#f4f2ec', roughness: 0.9 });
	return {
		geometry: geometry,
		materials: [ face, edge ],
		reach: Math.max(...points.map(p => Math.abs(p.x))),
		height: Math.max(...points.map(p => p.y)),
		made: [ geometry, texture, face, edge ]
	};
};

// A creature's name without the number on the end of it (as the monsters in an encounter have, to tell them apart), and that number
const splitName = (name: string) => {
	const match = /^(.*\S)\s+(\d+)$/.exec(name.trim());
	return match ? { name: match[1], number: match[2] } : { name: name.trim(), number: '' };
};

// Every way of breaking these words into this many lines, each with at least one word
const breakLines = (words: string[], count: number): string[][] => {
	if (count <= 1) {
		return [ [ words.join(' ') ] ];
	}
	const ways: string[][] = [];
	for (let n = 1; n <= words.length - (count - 1); ++n) {
		breakLines(words.slice(n), count - 1).forEach(rest => ways.push([ words.slice(0, n).join(' '), ...rest ]));
	}
	return ways;
};

// Letters that begin a syllable together, so a word isn't broken between them
const CLUSTERS = [ 'bl', 'br', 'ch', 'ck', 'cl', 'cr', 'dr', 'fl', 'fr', 'gh', 'gl', 'gr', 'kn', 'ng', 'ph', 'pl', 'pr', 'qu', 'sc', 'sh', 'sk', 'sl', 'sm', 'sn', 'sp', 'st', 'sw', 'th', 'tr', 'tw', 'wh', 'wr' ];

// The ways a long word can be written: whole, or broken in two with a hyphen where one syllable plausibly ends and the next begins
// (before a consonant, unless it belongs with the letter before it), leaving at least three letters on each side
const hyphenate = (word: string): string[][] => {
	const ways = [ [ word ] ];
	if ((word.length < 7) || !/^[a-z]+$/i.test(word)) {
		return ways;
	}
	const isVowel = (letter: string) => 'aeiouy'.includes(letter.toLowerCase());
	for (let n = 3; n <= word.length - 3; ++n) {
		const before = word[n - 1];
		const after = word[n];
		if (!isVowel(after) && (isVowel(before) || !CLUSTERS.includes((before + after).toLowerCase())) && (before.toLowerCase() !== after.toLowerCase() || !isVowel(word[n - 2]))) {
			ways.push([ word.substring(0, n) + '-', word.substring(n) ]);
		}
	}
	return ways;
};

// Every way of writing these words, with any of the long ones broken in two
const hyphenateAll = (words: string[]): string[][] => {
	return words.reduce<string[][]>((ways, word) => ways.flatMap(way => hyphenate(word).map(parts => [ ...way, ...parts ])), [ [] ]);
};

/**
 * A card to stand in for a creature that has no portrait, in the colour of its role: its name, reading up the card,
 * and (if its name ends in a number) that number in a badge at the top.
 * Once it's cut out (with its border) it's as wide as its base, and its top is rounded: a semicircle on a standee of the usual size.
 * A bigger standee (this many times the usual size) has corners of the same size at its top, so they take up less of it.
 */
export const drawNameCard = (fullName: string, role: MonsterRoleType, scale = 1) => {
	const { canvas, context } = createCanvas(400);
	const color = BASE_COLORS[role];
	const { name, number } = splitName(fullName);
	// The canvas is the two units the picture is tall; the border that's cut round the card is outside what's drawn here
	const pixels = 400 / 2;
	const width = ((2 * BASE_RADIUS) * pixels) - (2 * BORDER * UNIT * pixels);
	const left = (400 - width) / 2;
	const top = (width / 2) / Math.max(1, scale);
	const edge = 8;
	context.beginPath();
	context.roundRect(left, 0, width, 400, [ top, top, 22, 22 ]);
	context.fillStyle = 'white';
	context.fill();
	context.beginPath();
	context.roundRect(left + edge, edge, width - (2 * edge), 400 - (2 * edge), [ Math.max(0, top - edge), Math.max(0, top - edge), 16, 16 ]);
	context.fillStyle = `color-mix(in srgb, ${color} 22%, white)`;
	context.fill();
	context.lineWidth = 8;
	context.strokeStyle = color;
	context.stroke();

	const ink = '#3a1010';
	const family = getComputedStyle(document.body).fontFamily;
	context.textAlign = 'center';
	context.textBaseline = 'middle';

	// The number's badge follows the card's top corners: a circle where the top is a semicircle, and wider than it's tall where it isn't
	const inset = 24;
	const badgeWidth = width - (2 * inset);
	const badgeHeight = Math.max(64, Math.min(badgeWidth, 2 * (top - inset)));
	if (number) {
		context.beginPath();
		context.roundRect(left + inset, inset, badgeWidth, badgeHeight, badgeHeight / 2);
		context.fillStyle = color;
		context.fill();
		context.lineWidth = 4;
		context.strokeStyle = ink;
		context.stroke();

		context.font = `700 100px ${family}`;
		const size = Math.min(badgeHeight * 0.62, (100 * (badgeWidth - 36)) / context.measureText(number).width);
		context.font = `700 ${size}px ${family}`;
		context.fillStyle = ink;
		context.fillText(number, 200, inset + (badgeHeight / 2) + (size * 0.06));
	}

	if (name) {
		// The name has the rest of the card (keeping clear of its top corners, if there's no badge between them)
		const pad = 20;
		const areaTop = number ? inset + badgeHeight + 14 : edge + pad + (top * 0.45);
		const areaBottom = 400 - edge - pad;
		const along = areaBottom - areaTop;
		const across = width - (2 * (edge + pad));
		// It's broken into as many lines as let it be biggest, and no bigger than would suit a short name.
		// A long word is only broken in two if that lets the name be a good deal bigger
		const leading = 1.12;
		context.font = `700 100px ${family}`;
		const fit = (words: string[]) => {
			let fitted = { lines: [ words.join(' ') ], size: 0 };
			for (let count = 1; count <= Math.min(words.length, 3); ++count) {
				breakLines(words, count)
					// (The first part of a broken word ends its line)
					.filter(lines => !lines.some(line => line.includes('- ')))
					.forEach(lines => {
						const longest = Math.max(...lines.map(line => context.measureText(line).width));
						const size = Math.min(72, (100 * along) / longest, across / (count * leading));
						if (size > fitted.size) {
							fitted = { lines: lines, size: size };
						}
					});
			}
			return fitted;
		};
		const whole = name.split(/\s+/);
		const unbroken = fit(whole);
		let best = unbroken;
		hyphenateAll(whole).map(fit).forEach(fitted => {
			if ((fitted.size > unbroken.size * 1.15) && (fitted.size > best.size)) {
				best = fitted;
			}
		});

		context.save();
		context.translate(200, (areaTop + areaBottom) / 2);
		context.rotate(-Math.PI / 2);
		context.font = `700 ${best.size}px ${family}`;
		context.fillStyle = ink;
		const step = best.size * leading;
		best.lines.forEach((line, n) => {
			context.fillText(line, 0, ((n - ((best.lines.length - 1) / 2)) * step) + (best.size * 0.06));
		});
		context.restore();
	}

	return canvas;
};

/**
 * A thick plastic disc with rounded edges and a bar across it that grips the card, with a dark line where the card goes in.
 */
export const createBase = () => {
	const bevel = 0.045;
	const corner = (y: number, from: number) => [ 0, 1, 2, 3, 4, 5, 6 ].map(n => {
		const angle = from + ((n / 6) * (Math.PI / 2));
		return new Vector2(BASE_RADIUS - bevel + (bevel * Math.cos(angle)), y + (bevel * Math.sin(angle)));
	});
	const round = new LatheGeometry([ new Vector2(0, 0), ...corner(bevel, -Math.PI / 2), ...corner(BASE_HEIGHT - bevel, 0), new Vector2(0, BASE_HEIGHT) ], 64);
	const grip = new RoundedBoxGeometry(2 * (BASE_RADIUS - 0.09), GRIP_HEIGHT * 2, 0.17, 4, 0.03);
	grip.translate(0, BASE_HEIGHT, 0);
	// (The two are made one, so that a table full of them is quicker to draw)
	const parts = [ round.toNonIndexed(), grip.index ? grip.toNonIndexed() : grip.clone() ];
	const disc = mergeGeometries(parts);
	[ round, grip, ...parts ].forEach(g => g.dispose());

	const slot = new CylinderGeometry(1, 1, 0.002, 4, 1);
	slot.rotateY(Math.PI / 4);
	slot.scale((BASE_RADIUS - 0.13) * Math.SQRT2, 1, 0.026 * Math.SQRT2);
	slot.translate(0, BASE_HEIGHT + GRIP_HEIGHT, 0);
	const slotMaterial = new MeshStandardMaterial({ color: '#2a2a2a', roughness: 1 });

	return { disc: disc, slot: slot, slotMaterial: slotMaterial, made: [ disc, slot, slotMaterial ] };
};
