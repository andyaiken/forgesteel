import { describe, expect, it } from 'vitest';
import { getDieStyle, getFlourishStyle, getHighlightStyle, toColor } from '@/components/panels/dice-stage/dice-look';
import type { DiceLook } from '@/components/panels/dice-stage/dice-look';
import { hasMarkings } from '@/components/panels/dice-stage/dice-markings';

const LOOKS: DiceLook[] = [ 'plastic', 'metal', 'stone', 'marble', 'gem', 'glass', 'pearl', 'glitter', 'iridescent', 'velvet', 'liquid' ];
const COLORS = [ '#000000', '#1c1c1e', '#ffffff', '#c4123c', '#d4a017', '#1844d0', '#3f9c5a', '#808080' ];

const getBrightness = (style: string) => {
	const { r, g, b } = toColor(style);
	return (r * 0.2126) + (g * 0.7152) + (b * 0.0722);
};
const getContrast = (a: string, b: string) => {
	const [ dark, light ] = [ getBrightness(a), getBrightness(b) ].sort((x, y) => x - y);
	return (light + 0.05) / (dark + 0.05);
};

describe('getDieStyle', () => {
	it.each(LOOKS)('has numbers that can be read on %s of any colour', look => {
		COLORS.forEach(color => [ false, true ].forEach(onDark => {
			const style = getDieStyle(look, color, onDark);

			expect(getContrast(style.face, style.ink)).toBeGreaterThan(2.5);
		}));
	});

	it('leaves a plastic die the colour that was chosen', () => {
		expect(getDieStyle('plastic', '#1844d0', false).face).toBe('#1844d0');
	});

	it('does not lose a black die on a dark page', () => {
		LOOKS.filter(look => (look !== 'gem') && (look !== 'glitter')).forEach(look => {
			expect(getBrightness(getDieStyle(look, '#000000', true).face)).toBeGreaterThan(0.08);
		});
	});

	it('gives each material, colour and page a name of its own, as that is what its drawings are kept under', () => {
		const names = LOOKS.flatMap(look => [ '#c4123c', '#1844d0' ].flatMap(color => [ false, true ].map(onDark => getDieStyle(look, color, onDark).name)));

		expect(new Set(names).size).toBe(names.length);
	});

	it('lets through a gemstone only the light it could', () => {
		COLORS.forEach(color => {
			const gem = getDieStyle('gem', color, false).gem!;

			[ ...gem.across, ...gem.along ].forEach(part => {
				expect(part).toBeGreaterThan(0);
				expect(part).toBeLessThan(1);
			});
		});
	});
});

describe('getDieStyle, with a colour for the markings', () => {
	it('draws the markings in it', () => {
		expect(getDieStyle('marble', '#1c1c1e', false, '#d4a017').pattern!.colors[0]).toContain('212, 160, 23');
		expect(getDieStyle('glitter', '#1c1c1e', false, '#d4a017').pattern!.colors).toContain('#d4a017');
		expect(getDieStyle('stone', '#1c1c1e', false, '#d4a017').pattern!.colors).toContain('#d4a017');
	});

	it('is a different style from the same die without it, and leaves the die its own colour', () => {
		const plain = getDieStyle('marble', '#1c1c1e', false);
		const veined = getDieStyle('marble', '#1c1c1e', false, '#d4a017');

		expect(veined.name).not.toBe(plain.name);
		expect(veined.face).toBe(plain.face);
	});

	it('changes nothing for a material without markings', () => {
		LOOKS.filter(look => !hasMarkings(look)).forEach(look => {
			expect(getDieStyle(look, '#c4123c', false, '#d4a017')).toEqual(getDieStyle(look, '#c4123c', false));
		});
	});
});

describe('getFlourishStyle', () => {
	it('outlines gold numbers on a gold die, and not on a black one', () => {
		expect(getFlourishStyle(getDieStyle('plastic', '#d4a017', false), 'crit').halo).toBeDefined();
		expect(getFlourishStyle(getDieStyle('plastic', '#1c1c1e', false), 'crit').halo).toBeUndefined();
	});
});

describe('getHighlightStyle', () => {
	it('does not pick out a blue die in the same blue', () => {
		expect(getHighlightStyle(getDieStyle('plastic', '#1c5ab8', false), '#1c5ab8').rim).not.toBe('#1c5ab8');
		expect(getHighlightStyle(getDieStyle('plastic', '#1c1c1e', false), '#1c5ab8').rim).toBe('#1c5ab8');
	});
});
