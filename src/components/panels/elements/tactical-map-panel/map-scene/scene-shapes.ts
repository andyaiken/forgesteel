import { BufferGeometry, Color, Float32BufferAttribute } from 'three';

export interface Point3 {
	x: number;
	y: number;
	z: number;
}

type UV = [ number, number ];

const NO_UV: UV = [ 0, 0 ];

/**
 * Collects flat faces (each with a colour, and a place on a picture if it has one) to make into a single shape.
 * Faces are seen from both sides, so it doesn't matter which way round their corners are given.
 */
export class ShapeBuilder {
	private readonly positions: number[] = [];
	private readonly uvs: number[] = [];
	private readonly colors: number[] = [];
	private readonly color = new Color();

	get isEmpty() {
		return this.positions.length === 0;
	}

	triangle = (a: Point3, b: Point3, c: Point3, color: number | string = 0xffffff, uvs: UV[] = [ NO_UV, NO_UV, NO_UV ]) => {
		this.color.set(color);
		[ a, b, c ].forEach((p, n) => {
			this.positions.push(p.x, p.y, p.z);
			this.uvs.push(uvs[n][0], uvs[n][1]);
			this.colors.push(this.color.r, this.color.g, this.color.b);
		});
	};

	// Its corners in order round its edge
	quad = (a: Point3, b: Point3, c: Point3, d: Point3, color: number | string = 0xffffff, uvs: UV[] = [ NO_UV, NO_UV, NO_UV, NO_UV ]) => {
		this.triangle(a, b, c, color, [ uvs[0], uvs[1], uvs[2] ]);
		this.triangle(a, c, d, color, [ uvs[0], uvs[2], uvs[3] ]);
	};

	toGeometry = () => {
		const geometry = new BufferGeometry();
		geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
		geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
		geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
		geometry.computeVertexNormals();
		return geometry;
	};
}

// A number from 0 to 1 that's always the same for the same seed
export const seededRandom = (seed: number) => {
	let s = (Math.floor(seed) % 2147483647) || 1;
	return () => {
		s = (s * 16807) % 2147483647;
		return (s - 1) / 2147483646;
	};
};

// A colour, lighter or darker
export const shade = (color: number | string, factor: number) => {
	const c = new Color(color);
	return new Color(Math.min(1, c.r * factor), Math.min(1, c.g * factor), Math.min(1, c.b * factor)).getHex();
};
