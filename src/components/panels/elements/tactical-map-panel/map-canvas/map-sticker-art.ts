import { MapStickerKind } from '@/models/tactical-map';

export const stickerKinds: { kind: MapStickerKind, label: string, color: string }[] = [
	{ kind: 'sigil', label: 'Arcane sigil', color: '7A5CFF' },
	{ kind: 'blood-smear', label: 'Blood smear', color: '7A0B10' },
	{ kind: 'blood-splatter', label: 'Blood splatter', color: '8A0F14' },
	{ kind: 'bones', label: 'Bones', color: 'DDD6C0' },
	{ kind: 'broken-glass', label: 'Broken glass', color: 'C8E0E8' },
	{ kind: 'claw-marks', label: 'Claw marks', color: '2A2018' },
	{ kind: 'coins', label: 'Coins', color: 'E0B040' },
	{ kind: 'cracks', label: 'Cracks', color: '1E1E1E' },
	{ kind: 'leaves', label: 'Fallen leaves', color: 'B05A20' },
	{ kind: 'flowers', label: 'Flowers', color: 'E05070' },
	{ kind: 'fog', label: 'Fog', color: 'D0D4DA' },
	{ kind: 'footprints', label: 'Footprints', color: '3B2A1C' },
	{ kind: 'frost', label: 'Frost', color: 'D8F0FF' },
	{ kind: 'grass-tufts', label: 'Grass tufts', color: '6A9A3A' },
	{ kind: 'moss', label: 'Moss', color: '5A7A2A' },
	{ kind: 'mushrooms', label: 'Mushrooms', color: 'B8A27A' },
	{ kind: 'oil-slick', label: 'Oil slick', color: '1A1612' },
	{ kind: 'portal', label: 'Portal', color: '6A5CFF' },
	{ kind: 'pressure-plate', label: 'Pressure plate', color: '8A8478' },
	{ kind: 'puddle', label: 'Puddle', color: '4A7A9A' },
	{ kind: 'roots', label: 'Roots', color: '4A3320' },
	{ kind: 'rubble', label: 'Rubble', color: '8C8C84' },
	{ kind: 'papers', label: 'Scattered papers', color: 'EDE4CC' },
	{ kind: 'scorch', label: 'Scorch mark', color: '121212' },
	{ kind: 'spikes', label: 'Spike trap', color: 'A0A0A8' },
	{ kind: 'summoning-circle', label: 'Summoning circle', color: 'C03030' },
	{ kind: 'trapdoor', label: 'Trapdoor', color: '7A5030' },
	{ kind: 'vines', label: 'Vines', color: '3A7A2A' },
	{ kind: 'webbing', label: 'Webbing', color: 'E8E8E8' },
	{ kind: 'wheel-ruts', label: 'Wheel ruts', color: '4A3420' }
];

export const getStickerLabel = (kind: MapStickerKind) => stickerKinds.find(k => k.kind === kind)?.label ?? kind;

export const getStickerDefaultColor = (kind: MapStickerKind) => stickerKinds.find(k => k.kind === kind)?.color ?? 'FFFFFF';

const random = (seed: number) => {
	let a = (seed | 0) + 0x6D2B79F5;
	return () => {
		a = (a + 0x6D2B79F5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};

const rgba = (hex: string, alpha: number, factor = 1) => {
	const clean = hex.replace('#', '');
	const channel = (i: number) => Math.max(0, Math.min(255, Math.round((parseInt(clean.substring(i, i + 2), 16) || 0) * factor)));
	return `rgba(${channel(0)}, ${channel(2)}, ${channel(4)}, ${alpha})`;
};

type Ctx = CanvasRenderingContext2D;

const blob = (ctx: Ctx, x: number, y: number, r: number, rnd: () => number) => {
	const points = 10;
	ctx.beginPath();
	for (let n = 0; n <= points; ++n) {
		const angle = (n / points) * Math.PI * 2;
		const radius = r * (0.75 + (rnd() * 0.5));
		const px = x + (Math.cos(angle) * radius);
		const py = y + (Math.sin(angle) * radius);
		if (n === 0) {
			ctx.moveTo(px, py);
		} else {
			ctx.lineTo(px, py);
		}
	}
	ctx.closePath();
	ctx.fill();
};

const drawSplatter = (ctx: Ctx, color: string, rnd: () => number) => {
	ctx.fillStyle = rgba(color, 0.9);
	blob(ctx, 0, 0, 0.17, rnd);
	ctx.fillStyle = rgba(color, 0.85, 0.85);
	for (let n = 0; n < 26; ++n) {
		const angle = rnd() * Math.PI * 2;
		const dist = 0.12 + (rnd() * 0.3);
		const r = 0.07 * (1 - (dist / 0.5)) + 0.008;
		// Streak the drops outward from the centre
		ctx.save();
		ctx.translate(Math.cos(angle) * dist, Math.sin(angle) * dist);
		ctx.rotate(angle);
		ctx.beginPath();
		ctx.ellipse(0, 0, r * 2, r, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.restore();
	}
};

const drawSmear = (ctx: Ctx, color: string, rnd: () => number) => {
	ctx.lineCap = 'round';
	for (let n = 0; n < 5; ++n) {
		const offset = (n - 2) * 0.05;
		ctx.strokeStyle = rgba(color, 0.55 + (rnd() * 0.3), 0.7 + (rnd() * 0.4));
		ctx.lineWidth = 0.07 + (rnd() * 0.05);
		ctx.beginPath();
		ctx.moveTo(-0.45, offset);
		ctx.bezierCurveTo(-0.2, offset + ((rnd() - 0.5) * 0.12), 0.15, offset + ((rnd() - 0.5) * 0.12), 0.1 + (rnd() * 0.35), offset + ((rnd() - 0.5) * 0.06));
		ctx.stroke();
	}
	ctx.fillStyle = rgba(color, 0.85);
	blob(ctx, -0.4, 0, 0.1, rnd);
};

const drawFootprints = (ctx: Ctx, color: string, rnd: () => number) => {
	ctx.fillStyle = rgba(color, 0.7);
	for (let n = 0; n < 6; ++n) {
		const left = n % 2 === 0;
		const x = -0.4 + (n * 0.16);
		const y = (left ? -0.07 : 0.07) + ((rnd() - 0.5) * 0.02);
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate((rnd() - 0.5) * 0.3);
		ctx.beginPath();
		ctx.ellipse(0, 0, 0.065, 0.035, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.beginPath();
		ctx.ellipse(0.07, 0, 0.035, 0.03, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.restore();
	}
};

const drawClawMarks = (ctx: Ctx, color: string, rnd: () => number) => {
	ctx.lineCap = 'round';
	for (let n = 0; n < 4; ++n) {
		const x = (n - 1.5) * 0.1;
		const bend = (rnd() - 0.5) * 0.04;
		ctx.strokeStyle = rgba(color, 0.9);
		ctx.lineWidth = 0.025;
		ctx.beginPath();
		ctx.moveTo(x - 0.02, -0.38 + (rnd() * 0.03));
		ctx.quadraticCurveTo(x + bend + 0.03, 0, x, 0.38 - (rnd() * 0.04));
		ctx.stroke();
		ctx.strokeStyle = rgba(color, 0.35);
		ctx.lineWidth = 0.05;
		ctx.beginPath();
		ctx.moveTo(x - 0.02, -0.34);
		ctx.quadraticCurveTo(x + bend + 0.03, 0, x, 0.34);
		ctx.stroke();
	}
};

const drawScorch = (ctx: Ctx, color: string, rnd: () => number) => {
	const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.5);
	gradient.addColorStop(0, rgba(color, 0.85));
	gradient.addColorStop(0.55, rgba(color, 0.55));
	gradient.addColorStop(1, rgba(color, 0));
	ctx.fillStyle = gradient;
	ctx.beginPath();
	for (let n = 0; n <= 20; ++n) {
		const angle = (n / 20) * Math.PI * 2;
		const radius = 0.38 + (rnd() * 0.12);
		const px = Math.cos(angle) * radius;
		const py = Math.sin(angle) * radius;
		if (n === 0) {
			ctx.moveTo(px, py);
		} else {
			ctx.lineTo(px, py);
		}
	}
	ctx.fill();
};

const drawCracks = (ctx: Ctx, color: string, rnd: () => number) => {
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	const branch = (x: number, y: number, angle: number, length: number, width: number, depth: number) => {
		if ((depth <= 0) || (length < 0.03)) {
			return;
		}
		ctx.strokeStyle = rgba(color, 0.85);
		ctx.lineWidth = width;
		ctx.beginPath();
		ctx.moveTo(x, y);
		let cx = x;
		let cy = y;
		let a = angle;
		const segments = 4;
		for (let n = 0; n < segments; ++n) {
			a += (rnd() - 0.5) * 0.9;
			cx += Math.cos(a) * (length / segments);
			cy += Math.sin(a) * (length / segments);
			ctx.lineTo(cx, cy);
		}
		ctx.stroke();
		branch(cx, cy, a + 0.5, length * 0.6, width * 0.7, depth - 1);
		if (rnd() < 0.7) {
			branch(x + ((cx - x) * 0.5), y + ((cy - y) * 0.5), a - 0.7, length * 0.5, width * 0.7, depth - 1);
		}
	};
	const arms = 5;
	for (let n = 0; n < arms; ++n) {
		branch(0, 0, ((n / arms) * Math.PI * 2) + (rnd() * 0.5), 0.3, 0.02, 3);
	}
};

const drawRubble = (ctx: Ctx, color: string, rnd: () => number) => {
	for (let n = 0; n < 16; ++n) {
		const x = (rnd() - 0.5) * 0.8;
		const y = (rnd() - 0.5) * 0.8;
		const r = 0.03 + (rnd() * 0.07);
		const sides = 5 + Math.floor(rnd() * 2);
		const rot = rnd() * Math.PI;
		const factor = 0.7 + (rnd() * 0.5);
		ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
		ctx.beginPath();
		ctx.ellipse(x + 0.012, y + 0.015, r, r * 0.8, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = rgba(color, 1, factor);
		ctx.beginPath();
		for (let s = 0; s < sides; ++s) {
			const angle = rot + ((s / sides) * Math.PI * 2);
			const radius = r * (0.7 + (rnd() * 0.4));
			ctx.lineTo(x + (Math.cos(angle) * radius), y + (Math.sin(angle) * radius));
		}
		ctx.closePath();
		ctx.fill();
		ctx.strokeStyle = rgba(color, 0.6, 0.5);
		ctx.lineWidth = 0.006;
		ctx.stroke();
	}
};

const drawBone = (ctx: Ctx, color: string, x: number, y: number, angle: number, length: number) => {
	ctx.save();
	ctx.translate(x, y);
	ctx.rotate(angle);
	ctx.fillStyle = rgba(color, 1);
	ctx.strokeStyle = rgba(color, 1, 0.55);
	ctx.lineWidth = 0.006;
	const w = length * 0.09;
	ctx.beginPath();
	ctx.rect(-length / 2, -w / 2, length, w);
	ctx.fill();
	ctx.stroke();
	[ -1, 1 ].forEach(side => {
		[ -1, 1 ].forEach(v => {
			ctx.beginPath();
			ctx.arc(side * length / 2, v * w * 0.6, w * 0.8, 0, Math.PI * 2);
			ctx.fill();
			ctx.stroke();
		});
	});
	ctx.restore();
};

const drawBones = (ctx: Ctx, color: string, rnd: () => number) => {
	const bones = [
		{ x: -0.12, y: -0.22, angle: 0.3, length: 0.5 },
		{ x: 0.12, y: -0.02, angle: -0.5, length: 0.45 },
		{ x: -0.1, y: 0.2, angle: 0.9, length: 0.4 },
		{ x: 0.2, y: 0.26, angle: 0.1, length: 0.3 },
		{ x: -0.28, y: 0.02, angle: -1.1, length: 0.28 }
	];
	bones.forEach(b => drawBone(ctx, color, b.x, b.y, b.angle + ((rnd() - 0.5) * 0.4), b.length));
};

const drawWebbing = (ctx: Ctx, color: string, rnd: () => number) => {
	// A corner web, anchored at the top-left of the sticker
	const origin = { x: -0.5, y: -0.5 };
	const spokes = 6;
	const radius = 0.95;
	const angles: number[] = [];
	for (let n = 0; n < spokes; ++n) {
		angles.push((Math.PI / 2) * ((n + (rnd() * 0.3)) / (spokes - 1)));
	}
	ctx.lineCap = 'round';
	ctx.strokeStyle = rgba(color, 0.7);
	ctx.lineWidth = 0.007;
	angles.forEach(a => {
		ctx.beginPath();
		ctx.moveTo(origin.x, origin.y);
		ctx.lineTo(origin.x + (Math.cos(a) * radius), origin.y + (Math.sin(a) * radius));
		ctx.stroke();
	});
	ctx.strokeStyle = rgba(color, 0.55);
	ctx.lineWidth = 0.005;
	for (let ring = 1; ring <= 6; ++ring) {
		const r = (ring / 6) * radius * 0.9;
		ctx.beginPath();
		angles.forEach((a, n) => {
			const px = origin.x + (Math.cos(a) * r);
			const py = origin.y + (Math.sin(a) * r);
			if (n === 0) {
				ctx.moveTo(px, py);
			} else {
				const prev = angles[n - 1];
				const mx = origin.x + (Math.cos((a + prev) / 2) * r * 0.93);
				const my = origin.y + (Math.sin((a + prev) / 2) * r * 0.93);
				ctx.quadraticCurveTo(mx, my, px, py);
			}
		});
		ctx.stroke();
	}
};

const drawRoots = (ctx: Ctx, color: string, rnd: () => number) => {
	ctx.lineCap = 'round';
	const grow = (x: number, y: number, angle: number, length: number, width: number, depth: number) => {
		if ((depth <= 0) || (length < 0.04)) {
			return;
		}
		const segments = 5;
		let cx = x;
		let cy = y;
		let a = angle;
		for (let n = 0; n < segments; ++n) {
			const nx = cx + (Math.cos(a) * length / segments);
			const ny = cy + (Math.sin(a) * length / segments);
			ctx.strokeStyle = rgba(color, 0.95, 0.8 + (rnd() * 0.4));
			ctx.lineWidth = width * (1 - (n / (segments * 1.6)));
			ctx.beginPath();
			ctx.moveTo(cx, cy);
			ctx.lineTo(nx, ny);
			ctx.stroke();
			cx = nx;
			cy = ny;
			a += (rnd() - 0.5) * 0.7;
			if ((n === 2) && (rnd() < 0.8)) {
				grow(cx, cy, a + 0.6 + (rnd() * 0.5), length * 0.55, width * 0.65, depth - 1);
			}
		}
		grow(cx, cy, a - 0.4, length * 0.5, width * 0.6, depth - 1);
	};
	for (let n = 0; n < 3; ++n) {
		grow(-0.48, (n - 1) * 0.22, (rnd() - 0.5) * 0.6, 0.7, 0.05, 3);
	}
};

const drawMushrooms = (ctx: Ctx, color: string, rnd: () => number) => {
	const count = 5;
	for (let n = 0; n < count; ++n) {
		const x = (rnd() - 0.5) * 0.6;
		const y = (rnd() - 0.5) * 0.6;
		const r = 0.07 + (rnd() * 0.08);
		ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
		ctx.beginPath();
		ctx.ellipse(x + 0.02, y + (r * 0.9), r * 1.1, r * 0.4, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = rgba(color, 1, 1.1);
		ctx.fillRect(x - (r * 0.25), y, r * 0.5, r * 0.9);
		const cap = ctx.createRadialGradient(x - (r * 0.3), y - (r * 0.4), r * 0.1, x, y - (r * 0.1), r * 1.2);
		cap.addColorStop(0, rgba(color, 1, 1.25));
		cap.addColorStop(1, rgba(color, 1, 0.6));
		ctx.fillStyle = cap;
		ctx.beginPath();
		ctx.ellipse(x, y - (r * 0.1), r, r * 0.7, 0, Math.PI, 0);
		ctx.closePath();
		ctx.fill();
		ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
		[ -0.4, 0.1, 0.45 ].forEach(dx => {
			ctx.beginPath();
			ctx.arc(x + (dx * r), y - (r * 0.35) - (Math.abs(dx) * r * 0.1), r * 0.1, 0, Math.PI * 2);
			ctx.fill();
		});
	}
};

// Strokes for a handful of Elder Futhark runes, on a -0.5..0.5 grid (x, y pairs per stroke)
const runes: number[][][] = [
	// Fehu
	[ [ -0.12, 0.3, -0.12, -0.3 ], [ -0.12, -0.1, 0.16, -0.3 ], [ -0.12, 0.1, 0.16, -0.1 ] ],
	// Uruz
	[ [ -0.14, 0.3, -0.14, -0.3, 0.14, -0.12, 0.14, 0.3 ] ],
	// Thurisaz
	[ [ -0.1, 0.3, -0.1, -0.3 ], [ -0.1, -0.15, 0.16, 0, -0.1, 0.15 ] ],
	// Ansuz
	[ [ -0.12, 0.3, -0.12, -0.3 ], [ -0.12, -0.3, 0.16, -0.12 ], [ -0.12, -0.08, 0.16, 0.1 ] ],
	// Kenaz
	[ [ 0.15, -0.28, -0.12, 0, 0.15, 0.28 ] ],
	// Gebo
	[ [ -0.18, -0.28, 0.18, 0.28 ], [ 0.18, -0.28, -0.18, 0.28 ] ],
	// Wunjo
	[ [ -0.12, 0.3, -0.12, -0.3, 0.16, -0.14, -0.12, 0.02 ] ],
	// Hagalaz
	[ [ -0.14, -0.3, -0.14, 0.3 ], [ 0.14, -0.3, 0.14, 0.3 ], [ -0.14, -0.08, 0.14, 0.1 ] ],
	// Isa and Sowilo style bind
	[ [ 0.1, -0.3, -0.12, -0.08, 0.1, 0.02, -0.12, 0.3 ] ],
	// Algiz
	[ [ 0, 0.3, 0, -0.3 ], [ -0.2, -0.28, 0, -0.04, 0.2, -0.28 ] ],
	// Tiwaz
	[ [ 0, 0.3, 0, -0.3 ], [ -0.2, -0.1, 0, -0.3, 0.2, -0.1 ] ],
	// Othala
	[ [ 0, -0.3, -0.2, -0.1, 0.2, 0.3 ], [ 0, -0.3, 0.2, -0.1, -0.2, 0.3 ] ]
];

const drawSigil = (ctx: Ctx, color: string, rnd: () => number) => {
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	const rune = runes[Math.floor(rnd() * runes.length)];
	const trace = (width: number, alpha: number, factor: number) => {
		ctx.strokeStyle = rgba(color, alpha, factor);
		ctx.lineWidth = width;
		rune.forEach(stroke => {
			ctx.beginPath();
			for (let n = 0; n < stroke.length; n += 2) {
				if (n === 0) {
					ctx.moveTo(stroke[n], stroke[n + 1]);
				} else {
					ctx.lineTo(stroke[n], stroke[n + 1]);
				}
			}
			ctx.stroke();
		});
	};
	const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.5);
	halo.addColorStop(0, rgba(color, 0.3));
	halo.addColorStop(1, rgba(color, 0));
	ctx.fillStyle = halo;
	ctx.beginPath();
	ctx.arc(0, 0, 0.5, 0, Math.PI * 2);
	ctx.fill();
	// Layered glow, then a bright core
	trace(0.14, 0.12, 1);
	trace(0.09, 0.25, 1);
	trace(0.05, 0.5, 1.2);
	trace(0.02, 1, 1.7);
};

const drawSummoningCircle = (ctx: Ctx, color: string, rnd: () => number) => {
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	const points = 6;
	const trace = (width: number, alpha: number) => {
		ctx.strokeStyle = rgba(color, alpha);
		ctx.lineWidth = width;
		ctx.beginPath();
		ctx.arc(0, 0, 0.47, 0, Math.PI * 2);
		ctx.stroke();
		ctx.beginPath();
		ctx.arc(0, 0, 0.41, 0, Math.PI * 2);
		ctx.stroke();
		[ 0, 1 ].forEach(tri => {
			ctx.beginPath();
			for (let n = 0; n <= 3; ++n) {
				const angle = (((n * 2) + tri) / points) * Math.PI * 2 - (Math.PI / 2);
				const px = Math.cos(angle) * 0.41;
				const py = Math.sin(angle) * 0.41;
				if (n === 0) {
					ctx.moveTo(px, py);
				} else {
					ctx.lineTo(px, py);
				}
			}
			ctx.stroke();
		});
		ctx.beginPath();
		ctx.arc(0, 0, 0.2, 0, Math.PI * 2);
		ctx.stroke();
	};
	trace(0.05, 0.25);
	trace(0.016, 0.9);
	// Candle-like marks around the outer ring
	ctx.fillStyle = rgba(color, 0.95);
	for (let n = 0; n < 12; ++n) {
		const angle = (n / 12) * Math.PI * 2;
		ctx.beginPath();
		ctx.arc(Math.cos(angle) * 0.44, Math.sin(angle) * 0.44, 0.011 + (rnd() * 0.006), 0, Math.PI * 2);
		ctx.fill();
	}
};

const drawPortal = (ctx: Ctx, color: string, rnd: () => number) => {
	const glow = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 0.5);
	glow.addColorStop(0, rgba(color, 0.95, 1.5));
	glow.addColorStop(0.45, rgba(color, 0.8));
	glow.addColorStop(0.85, rgba(color, 0.35, 0.8));
	glow.addColorStop(1, rgba(color, 0));
	ctx.fillStyle = glow;
	ctx.beginPath();
	ctx.arc(0, 0, 0.5, 0, Math.PI * 2);
	ctx.fill();
	ctx.lineCap = 'round';
	for (let arm = 0; arm < 4; ++arm) {
		ctx.strokeStyle = rgba(color, 0.7, 1.4 + (rnd() * 0.2));
		ctx.lineWidth = 0.02;
		ctx.beginPath();
		for (let n = 0; n <= 30; ++n) {
			const t = n / 30;
			const angle = ((arm / 4) * Math.PI * 2) + (t * 3.2);
			const radius = 0.05 + (t * 0.38);
			const px = Math.cos(angle) * radius;
			const py = Math.sin(angle) * radius;
			if (n === 0) {
				ctx.moveTo(px, py);
			} else {
				ctx.lineTo(px, py);
			}
		}
		ctx.stroke();
	}
	ctx.fillStyle = 'rgba(10, 5, 25, 0.8)';
	ctx.beginPath();
	ctx.arc(0, 0, 0.07, 0, Math.PI * 2);
	ctx.fill();
};

// Draws into a unit square centred on the origin (-0.5 to 0.5), already positioned, rotated and scaled by the caller
// #region Traps

const drawPressurePlate = (ctx: Ctx, color: string) => {
	ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
	ctx.fillRect(-0.36, -0.36, 0.72, 0.72);
	const g = ctx.createLinearGradient(-0.32, -0.32, 0.32, 0.32);
	g.addColorStop(0, rgba(color, 1, 1.2));
	g.addColorStop(1, rgba(color, 1, 0.8));
	ctx.fillStyle = g;
	ctx.fillRect(-0.32, -0.32, 0.64, 0.64);
	ctx.strokeStyle = rgba(color, 1, 0.45);
	ctx.lineWidth = 0.02;
	ctx.strokeRect(-0.32, -0.32, 0.64, 0.64);
	ctx.strokeStyle = rgba(color, 0.6, 0.6);
	ctx.lineWidth = 0.012;
	ctx.strokeRect(-0.24, -0.24, 0.48, 0.48);
};

const drawTrapdoor = (ctx: Ctx, color: string, rnd: () => number) => {
	ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
	ctx.fillRect(-0.4, -0.4, 0.8, 0.8);
	for (let n = 0; n < 4; ++n) {
		ctx.fillStyle = rgba(color, 1, 0.85 + (rnd() * 0.3));
		ctx.fillRect(-0.36 + (n * 0.18), -0.36, 0.17, 0.72);
	}
	ctx.fillStyle = rgba('2A2A2A', 1);
	[ -0.22, 0.22 ].forEach(y => ctx.fillRect(-0.36, y - 0.03, 0.72, 0.06));
	ctx.strokeStyle = rgba('C0C0C0', 1);
	ctx.lineWidth = 0.02;
	ctx.beginPath();
	ctx.arc(0.24, 0, 0.05, 0, Math.PI * 2);
	ctx.stroke();
	ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
	ctx.lineWidth = 0.015;
	ctx.strokeRect(-0.36, -0.36, 0.72, 0.72);
};

// The holes that hidden spikes shoot up from
const drawSpikes = (ctx: Ctx, color: string) => {
	ctx.fillStyle = rgba(color, 0.25);
	ctx.fillRect(-0.4, -0.4, 0.8, 0.8);
	for (let x = -0.3; x <= 0.31; x += 0.15) {
		for (let y = -0.3; y <= 0.31; y += 0.15) {
			ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
			ctx.beginPath();
			ctx.arc(x, y, 0.03, 0, Math.PI * 2);
			ctx.fill();
			ctx.fillStyle = rgba(color, 1, 1.3);
			ctx.beginPath();
			ctx.moveTo(x, y - 0.025);
			ctx.lineTo(x + 0.012, y + 0.01);
			ctx.lineTo(x - 0.012, y + 0.01);
			ctx.closePath();
			ctx.fill();
		}
	}
};

// #endregion

// #region Hazards

const pool = (ctx: Ctx, rnd: () => number, scale = 1) => {
	ctx.beginPath();
	const points = 14;
	for (let n = 0; n <= points; ++n) {
		const angle = (n / points) * Math.PI * 2;
		const radius = scale * (0.3 + (rnd() * 0.15));
		ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.8);
	}
	ctx.closePath();
};

const drawOilSlick = (ctx: Ctx, color: string, rnd: () => number) => {
	pool(ctx, rnd);
	ctx.fillStyle = rgba(color, 0.85);
	ctx.fill();
	ctx.save();
	ctx.clip();
	// Rainbow sheen
	[ 'FF60A0', '60C0FF', 'A0FF60' ].forEach((c, n) => {
		ctx.strokeStyle = rgba(c, 0.3);
		ctx.lineWidth = 0.03;
		ctx.beginPath();
		ctx.ellipse(-0.05 + (n * 0.03), -0.04, 0.18 + (n * 0.05), 0.12 + (n * 0.04), 0.4, 0, Math.PI * 2);
		ctx.stroke();
	});
	ctx.restore();
};

const drawPuddle = (ctx: Ctx, color: string, rnd: () => number) => {
	pool(ctx, rnd);
	const g = ctx.createRadialGradient(-0.05, -0.05, 0, 0, 0, 0.45);
	g.addColorStop(0, rgba(color, 0.7, 1.2));
	g.addColorStop(1, rgba(color, 0.5, 0.8));
	ctx.fillStyle = g;
	ctx.fill();
	ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
	ctx.lineWidth = 0.012;
	ctx.beginPath();
	ctx.ellipse(-0.08, -0.06, 0.12, 0.05, -0.3, Math.PI, Math.PI * 1.8);
	ctx.stroke();
};

const drawFrost = (ctx: Ctx, color: string, rnd: () => number) => {
	const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.5);
	g.addColorStop(0, rgba(color, 0.7));
	g.addColorStop(1, rgba(color, 0));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.arc(0, 0, 0.5, 0, Math.PI * 2);
	ctx.fill();
	// Feathery ice crystals
	ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
	ctx.lineWidth = 0.008;
	for (let n = 0; n < 9; ++n) {
		const x = (rnd() - 0.5) * 0.6;
		const y = (rnd() - 0.5) * 0.6;
		const r = 0.04 + (rnd() * 0.06);
		for (let arm = 0; arm < 6; ++arm) {
			const a = (arm * Math.PI) / 3;
			ctx.beginPath();
			ctx.moveTo(x, y);
			ctx.lineTo(x + (Math.cos(a) * r), y + (Math.sin(a) * r));
			ctx.stroke();
		}
	}
};

const drawBrokenGlass = (ctx: Ctx, color: string, rnd: () => number) => {
	for (let n = 0; n < 14; ++n) {
		const x = (rnd() - 0.5) * 0.8;
		const y = (rnd() - 0.5) * 0.8;
		const r = 0.02 + (rnd() * 0.06);
		const rot = rnd() * Math.PI * 2;
		ctx.fillStyle = rgba(color, 0.55, 0.9 + (rnd() * 0.3));
		ctx.beginPath();
		ctx.moveTo(x + (Math.cos(rot) * r), y + (Math.sin(rot) * r));
		ctx.lineTo(x + (Math.cos(rot + 2.3) * r * 0.6), y + (Math.sin(rot + 2.3) * r * 0.6));
		ctx.lineTo(x + (Math.cos(rot + 3.9) * r * 0.8), y + (Math.sin(rot + 3.9) * r * 0.8));
		ctx.closePath();
		ctx.fill();
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
		ctx.lineWidth = 0.006;
		ctx.stroke();
	}
};

const drawFog = (ctx: Ctx, color: string, rnd: () => number) => {
	for (let n = 0; n < 9; ++n) {
		const x = (rnd() - 0.5) * 0.5;
		const y = (rnd() - 0.5) * 0.5;
		const r = 0.18 + (rnd() * 0.15);
		const g = ctx.createRadialGradient(x, y, 0, x, y, r);
		g.addColorStop(0, rgba(color, 0.5));
		g.addColorStop(1, rgba(color, 0));
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.arc(x, y, r, 0, Math.PI * 2);
		ctx.fill();
	}
};

// #endregion

// #region Treasure and clutter

const drawCoins = (ctx: Ctx, color: string, rnd: () => number) => {
	for (let n = 0; n < 18; ++n) {
		const a = rnd() * Math.PI * 2;
		const d = Math.pow(rnd(), 0.7) * 0.35;
		const x = Math.cos(a) * d;
		const y = Math.sin(a) * d;
		const r = 0.035 + (rnd() * 0.01);
		ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
		ctx.beginPath();
		ctx.arc(x + 0.008, y + 0.01, r, 0, Math.PI * 2);
		ctx.fill();
		const g = ctx.createRadialGradient(x - (r * 0.3), y - (r * 0.3), 0, x, y, r);
		g.addColorStop(0, rgba(color, 1, 1.4));
		g.addColorStop(1, rgba(color, 1, 0.75));
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.arc(x, y, r, 0, Math.PI * 2);
		ctx.fill();
		ctx.strokeStyle = rgba(color, 1, 0.55);
		ctx.lineWidth = 0.006;
		ctx.stroke();
	}
};

const drawPapers = (ctx: Ctx, color: string, rnd: () => number) => {
	for (let n = 0; n < 6; ++n) {
		ctx.save();
		ctx.translate((rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.5);
		ctx.rotate(rnd() * Math.PI * 2);
		ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
		ctx.fillRect(-0.09, -0.12, 0.2, 0.26);
		ctx.fillStyle = rgba(color, 1, 0.9 + (rnd() * 0.15));
		ctx.fillRect(-0.1, -0.13, 0.2, 0.26);
		ctx.strokeStyle = 'rgba(60, 50, 40, 0.5)';
		ctx.lineWidth = 0.006;
		ctx.beginPath();
		for (let l = 0; l < 6; ++l) {
			ctx.moveTo(-0.07, -0.09 + (l * 0.04));
			ctx.lineTo(0.04 + (rnd() * 0.03), -0.09 + (l * 0.04));
		}
		ctx.stroke();
		ctx.restore();
	}
};

const drawWheelRuts = (ctx: Ctx, color: string, rnd: () => number) => {
	ctx.lineCap = 'round';
	[ -0.2, 0.2 ].forEach(y => {
		ctx.strokeStyle = rgba(color, 0.8);
		ctx.lineWidth = 0.07;
		ctx.beginPath();
		ctx.moveTo(-0.5, y + ((rnd() - 0.5) * 0.04));
		ctx.bezierCurveTo(-0.15, y + ((rnd() - 0.5) * 0.06), 0.15, y + ((rnd() - 0.5) * 0.06), 0.5, y + ((rnd() - 0.5) * 0.04));
		ctx.stroke();
		ctx.strokeStyle = rgba(color, 0.6, 0.5);
		ctx.lineWidth = 0.025;
		ctx.stroke();
	});
	ctx.lineCap = 'butt';
};

// #endregion

// #region Plants

const drawLeaves = (ctx: Ctx, color: string, rnd: () => number) => {
	const palette = [ color, 'C8782A', 'A0401E', 'D8B040', '7A5A2A' ];
	for (let n = 0; n < 16; ++n) {
		const x = (rnd() - 0.5) * 0.8;
		const y = (rnd() - 0.5) * 0.8;
		const l = 0.05 + (rnd() * 0.04);
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(rnd() * Math.PI * 2);
		ctx.fillStyle = rgba(palette[Math.floor(rnd() * palette.length)], 0.9);
		ctx.beginPath();
		ctx.moveTo(-l, 0);
		ctx.quadraticCurveTo(0, -l * 0.6, l, 0);
		ctx.quadraticCurveTo(0, l * 0.6, -l, 0);
		ctx.fill();
		ctx.strokeStyle = 'rgba(60, 30, 10, 0.5)';
		ctx.lineWidth = 0.005;
		ctx.beginPath();
		ctx.moveTo(-l, 0);
		ctx.lineTo(l, 0);
		ctx.stroke();
		ctx.restore();
	}
};

const drawFlowers = (ctx: Ctx, color: string, rnd: () => number) => {
	const palette = [ color, 'F0F0F0', 'F0D040', 'A070E0' ];
	for (let n = 0; n < 12; ++n) {
		const x = (rnd() - 0.5) * 0.75;
		const y = (rnd() - 0.5) * 0.75;
		const r = 0.025 + (rnd() * 0.02);
		ctx.fillStyle = rgba('3A6A2A', 0.8);
		ctx.beginPath();
		ctx.ellipse(x + r, y + r, r * 1.2, r * 0.5, 0.6, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = rgba(palette[Math.floor(rnd() * palette.length)], 1);
		for (let p = 0; p < 5; ++p) {
			const a = (p / 5) * Math.PI * 2;
			ctx.beginPath();
			ctx.arc(x + (Math.cos(a) * r), y + (Math.sin(a) * r), r * 0.7, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.fillStyle = rgba('F0C030', 1);
		ctx.beginPath();
		ctx.arc(x, y, r * 0.5, 0, Math.PI * 2);
		ctx.fill();
	}
};

const drawGrassTufts = (ctx: Ctx, color: string, rnd: () => number) => {
	ctx.lineCap = 'round';
	for (let n = 0; n < 7; ++n) {
		const x = (rnd() - 0.5) * 0.7;
		const y = (rnd() - 0.5) * 0.7;
		for (let b = 0; b < 7; ++b) {
			const a = -Math.PI / 2 + ((rnd() - 0.5) * 2.2);
			const l = 0.06 + (rnd() * 0.06);
			ctx.strokeStyle = rgba(color, 0.9, 0.8 + (rnd() * 0.5));
			ctx.lineWidth = 0.012;
			ctx.beginPath();
			ctx.moveTo(x, y);
			ctx.quadraticCurveTo(x + (Math.cos(a) * l * 0.5), y + (Math.sin(a) * l * 0.3), x + (Math.cos(a) * l), y + (Math.sin(a) * l));
			ctx.stroke();
		}
	}
	ctx.lineCap = 'butt';
};

const drawMoss = (ctx: Ctx, color: string, rnd: () => number) => {
	for (let n = 0; n < 10; ++n) {
		const x = (rnd() - 0.5) * 0.5;
		const y = (rnd() - 0.5) * 0.5;
		const r = 0.08 + (rnd() * 0.1);
		ctx.fillStyle = rgba(color, 0.55, 0.8 + (rnd() * 0.4));
		blob(ctx, x, y, r, rnd);
	}
	ctx.fillStyle = rgba(color, 0.8, 1.4);
	for (let n = 0; n < 30; ++n) {
		ctx.beginPath();
		ctx.arc((rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.6, 0.01, 0, Math.PI * 2);
		ctx.fill();
	}
};

const drawVines = (ctx: Ctx, color: string, rnd: () => number) => {
	for (let v = 0; v < 3; ++v) {
		let x = -0.45;
		let y = (rnd() - 0.5) * 0.6;
		ctx.strokeStyle = rgba(color, 1, 0.7);
		ctx.lineWidth = 0.015;
		const points: { x: number, y: number }[] = [];
		ctx.beginPath();
		ctx.moveTo(x, y);
		for (let n = 0; n < 6; ++n) {
			const nx = x + 0.15;
			const ny = y + ((rnd() - 0.5) * 0.25);
			ctx.quadraticCurveTo(x + 0.075, y + ((rnd() - 0.5) * 0.3), nx, ny);
			points.push({ x: nx, y: ny });
			x = nx;
			y = ny;
		}
		ctx.stroke();
		points.forEach(p => {
			ctx.save();
			ctx.translate(p.x, p.y);
			ctx.rotate(rnd() * Math.PI * 2);
			ctx.fillStyle = rgba(color, 1, 0.9 + (rnd() * 0.4));
			ctx.beginPath();
			ctx.ellipse(0.03, 0, 0.035, 0.018, 0, 0, Math.PI * 2);
			ctx.fill();
			ctx.restore();
		});
	}
};

// #endregion

export const drawStickerArt = (ctx: Ctx, kind: MapStickerKind, seed: number, color: string) => {
	const rnd = random(seed);
	const c = color || getStickerDefaultColor(kind);
	switch (kind) {
		case 'blood-splatter':
			drawSplatter(ctx, c, rnd);
			break;
		case 'blood-smear':
			drawSmear(ctx, c, rnd);
			break;
		case 'footprints':
			drawFootprints(ctx, c, rnd);
			break;
		case 'claw-marks':
			drawClawMarks(ctx, c, rnd);
			break;
		case 'scorch':
			drawScorch(ctx, c, rnd);
			break;
		case 'cracks':
			drawCracks(ctx, c, rnd);
			break;
		case 'rubble':
			drawRubble(ctx, c, rnd);
			break;
		case 'bones':
			drawBones(ctx, c, rnd);
			break;
		case 'webbing':
			drawWebbing(ctx, c, rnd);
			break;
		case 'roots':
			drawRoots(ctx, c, rnd);
			break;
		case 'mushrooms':
			drawMushrooms(ctx, c, rnd);
			break;
		case 'sigil':
			drawSigil(ctx, c, rnd);
			break;
		case 'summoning-circle':
			drawSummoningCircle(ctx, c, rnd);
			break;
		case 'portal':
			drawPortal(ctx, c, rnd);
			break;
		case 'pressure-plate':
			drawPressurePlate(ctx, c);
			break;
		case 'trapdoor':
			drawTrapdoor(ctx, c, rnd);
			break;
		case 'spikes':
			drawSpikes(ctx, c);
			break;
		case 'oil-slick':
			drawOilSlick(ctx, c, rnd);
			break;
		case 'puddle':
			drawPuddle(ctx, c, rnd);
			break;
		case 'frost':
			drawFrost(ctx, c, rnd);
			break;
		case 'broken-glass':
			drawBrokenGlass(ctx, c, rnd);
			break;
		case 'fog':
			drawFog(ctx, c, rnd);
			break;
		case 'coins':
			drawCoins(ctx, c, rnd);
			break;
		case 'papers':
			drawPapers(ctx, c, rnd);
			break;
		case 'wheel-ruts':
			drawWheelRuts(ctx, c, rnd);
			break;
		case 'leaves':
			drawLeaves(ctx, c, rnd);
			break;
		case 'flowers':
			drawFlowers(ctx, c, rnd);
			break;
		case 'grass-tufts':
			drawGrassTufts(ctx, c, rnd);
			break;
		case 'moss':
			drawMoss(ctx, c, rnd);
			break;
		case 'vines':
			drawVines(ctx, c, rnd);
			break;
	}
};
