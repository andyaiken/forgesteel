import { MapFurnitureKind } from '@/models/tactical-map';

// Flat items (rugs, pools) are drawn beneath everything that stands on them
export const furnitureKinds: { kind: MapFurnitureKind, label: string, color: string, flat: boolean }[] = [
	{ kind: 'altar', label: 'Altar', color: '8C8C86', flat: false },
	{ kind: 'barrel', label: 'Barrel', color: '8A5A2B', flat: false },
	{ kind: 'bed', label: 'Bed', color: '7A4A24', flat: false },
	{ kind: 'bookshelf', label: 'Bookshelf', color: '5A3A1E', flat: false },
	{ kind: 'brazier', label: 'Brazier', color: '3A3A3A', flat: false },
	{ kind: 'chair', label: 'Chair', color: '8A5A2B', flat: false },
	{ kind: 'chest', label: 'Chest', color: '8A5A2B', flat: false },
	{ kind: 'crate', label: 'Crate', color: 'A27A45', flat: false },
	{ kind: 'pillar', label: 'Pillar', color: '9A9A94', flat: false },
	{ kind: 'pool', label: 'Pool', color: '3A7CB8', flat: true },
	{ kind: 'rug', label: 'Rug', color: '9A2B2B', flat: true },
	{ kind: 'statue', label: 'Statue', color: '8C8C86', flat: false },
	{ kind: 'table', label: 'Table', color: '8A5A2B', flat: false }
];

export const getFurnitureLabel = (kind: MapFurnitureKind) => furnitureKinds.find(k => k.kind === kind)?.label ?? kind;

export const getFurnitureDefaultColor = (kind: MapFurnitureKind) => furnitureKinds.find(k => k.kind === kind)?.color ?? 'FFFFFF';

export const isFlatFurniture = (kind: MapFurnitureKind) => !!furnitureKinds.find(k => k.kind === kind)?.flat;

const random = (seed: number) => {
	let a = (seed | 0) + 0x6D2B79F5;
	return () => {
		a = (a + 0x6D2B79F5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};

const rgba = (hex: string, alpha = 1, factor = 1) => {
	const clean = hex.replace('#', '');
	const channel = (i: number) => Math.max(0, Math.min(255, Math.round((parseInt(clean.substring(i, i + 2), 16) || 0) * factor)));
	return `rgba(${channel(0)}, ${channel(2)}, ${channel(4)}, ${alpha})`;
};

type Ctx = CanvasRenderingContext2D;

const SHADOW = 'rgba(0, 0, 0, 0.3)';

// Everything below is drawn in squares, centred on the origin, into a w x h box
const inset = 0.06;

const shadowBox = (ctx: Ctx, w: number, h: number, radius: number) => {
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.roundRect((-w / 2) + inset + 0.04, (-h / 2) + inset + 0.05, w - (inset * 2), h - (inset * 2), radius);
	ctx.fill();
};

const woodBox = (ctx: Ctx, x: number, y: number, w: number, h: number, color: string, radius: number, grainAcross: boolean, rnd: () => number) => {
	const g = ctx.createLinearGradient(x, y, x + w, y + h);
	g.addColorStop(0, rgba(color, 1, 1.15));
	g.addColorStop(1, rgba(color, 1, 0.8));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, radius);
	ctx.fill();
	ctx.save();
	ctx.clip();
	ctx.strokeStyle = rgba(color, 0.5, 0.55);
	ctx.lineWidth = 0.008;
	const planks = Math.max(2, Math.round((grainAcross ? w : h) / 0.25));
	for (let n = 1; n < planks; ++n) {
		const t = n / planks;
		ctx.beginPath();
		if (grainAcross) {
			ctx.moveTo(x + (w * t), y);
			ctx.lineTo(x + (w * t) + ((rnd() - 0.5) * 0.01), y + h);
		} else {
			ctx.moveTo(x, y + (h * t));
			ctx.lineTo(x + w, y + (h * t) + ((rnd() - 0.5) * 0.01));
		}
		ctx.stroke();
	}
	ctx.restore();
	ctx.strokeStyle = rgba(color, 1, 0.45);
	ctx.lineWidth = 0.014;
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, radius);
	ctx.stroke();
};

const drawRug = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const x = (-w / 2) + 0.08;
	const y = (-h / 2) + 0.08;
	const rw = w - 0.16;
	const rh = h - 0.16;
	ctx.fillStyle = SHADOW;
	ctx.fillRect(x + 0.02, y + 0.03, rw, rh);
	// Fringe on the short ends
	ctx.strokeStyle = rgba('E8DCC0', 0.9);
	ctx.lineWidth = 0.012;
	const alongX = rw >= rh;
	const fringes = Math.round((alongX ? rh : rw) / 0.06);
	for (let n = 0; n <= fringes; ++n) {
		const t = n / fringes;
		ctx.beginPath();
		if (alongX) {
			ctx.moveTo(x, y + (rh * t));
			ctx.lineTo(x - 0.06, y + (rh * t) + ((rnd() - 0.5) * 0.02));
			ctx.moveTo(x + rw, y + (rh * t));
			ctx.lineTo(x + rw + 0.06, y + (rh * t) + ((rnd() - 0.5) * 0.02));
		} else {
			ctx.moveTo(x + (rw * t), y);
			ctx.lineTo(x + (rw * t) + ((rnd() - 0.5) * 0.02), y - 0.06);
			ctx.moveTo(x + (rw * t), y + rh);
			ctx.lineTo(x + (rw * t) + ((rnd() - 0.5) * 0.02), y + rh + 0.06);
		}
		ctx.stroke();
	}
	ctx.fillStyle = rgba(color, 1, 0.85);
	ctx.fillRect(x, y, rw, rh);
	ctx.fillStyle = rgba(color, 1, 1.15);
	ctx.fillRect(x + 0.1, y + 0.1, rw - 0.2, rh - 0.2);
	ctx.strokeStyle = rgba('E8C060', 0.9);
	ctx.lineWidth = 0.02;
	ctx.strokeRect(x + 0.18, y + 0.18, rw - 0.36, rh - 0.36);
	// A diamond lattice in the field
	ctx.save();
	ctx.beginPath();
	ctx.rect(x + 0.2, y + 0.2, rw - 0.4, rh - 0.4);
	ctx.clip();
	ctx.strokeStyle = rgba(color, 0.7, 0.6);
	ctx.lineWidth = 0.014;
	const step = 0.3;
	for (let d = -rh; d < rw + rh; d += step) {
		ctx.beginPath();
		ctx.moveTo(x + d, y);
		ctx.lineTo(x + d + rh, y + rh);
		ctx.moveTo(x + d + rh, y);
		ctx.lineTo(x + d, y + rh);
		ctx.stroke();
	}
	ctx.restore();
	ctx.strokeStyle = rgba(color, 1, 0.5);
	ctx.lineWidth = 0.014;
	ctx.strokeRect(x, y, rw, rh);
};

const drawPool = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const rw = (w / 2) - 0.06;
	const rh = (h / 2) - 0.06;
	const radius = Math.min(rw, rh);
	// Rim stones
	ctx.fillStyle = 'rgba(95, 95, 90, 1)';
	ctx.beginPath();
	ctx.roundRect(-rw, -rh, rw * 2, rh * 2, radius);
	ctx.fill();
	const stones = Math.round(((rw + rh) * Math.PI) / 0.18);
	for (let n = 0; n < stones; ++n) {
		const a = (n / stones) * Math.PI * 2;
		ctx.fillStyle = rgba('A0A09A', 1, 0.8 + (rnd() * 0.3));
		ctx.beginPath();
		ctx.arc(Math.cos(a) * (rw - 0.05) * (Math.abs(Math.cos(a)) > 0.7 ? 1 : 0.98), Math.sin(a) * (rh - 0.05) * (Math.abs(Math.sin(a)) > 0.7 ? 1 : 0.98), 0.05 + (rnd() * 0.02), 0, Math.PI * 2);
		ctx.fill();
	}
	const iw = rw - 0.12;
	const ih = rh - 0.12;
	const g = ctx.createRadialGradient(0, 0, 0.05, 0, 0, Math.max(iw, ih));
	g.addColorStop(0, rgba(color, 1, 1.25));
	g.addColorStop(1, rgba(color, 1, 0.6));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.roundRect(-iw, -ih, iw * 2, ih * 2, Math.max(0.05, radius - 0.12));
	ctx.fill();
	ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
	ctx.lineWidth = 0.012;
	for (let n = 0; n < 3; ++n) {
		const k = 0.35 + (n * 0.22);
		ctx.beginPath();
		ctx.ellipse((rnd() - 0.5) * iw * 0.3, (rnd() - 0.5) * ih * 0.3, iw * k, ih * k, 0, 0, Math.PI * 2);
		ctx.stroke();
	}
};

const drawTable = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	shadowBox(ctx, w, h, 0.06);
	woodBox(ctx, (-w / 2) + inset, (-h / 2) + inset, w - (inset * 2), h - (inset * 2), color, 0.05, w < h, rnd);
	ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
	ctx.lineWidth = 0.012;
	ctx.strokeRect((-w / 2) + inset + 0.05, (-h / 2) + inset + 0.05, w - (inset * 2) - 0.1, h - (inset * 2) - 0.1);
};

const drawChair = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const s = Math.min(w, h) * 0.62;
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.roundRect((-s / 2) + 0.03, (-s / 2) + 0.04, s, s, 0.05);
	ctx.fill();
	woodBox(ctx, -s / 2, -s / 2, s, s, color, 0.05, false, rnd);
	ctx.fillStyle = rgba(color, 1, 1.3);
	ctx.beginPath();
	ctx.roundRect((-s / 2) + 0.05, (-s / 2) + 0.12, s - 0.1, s - 0.19, 0.04);
	ctx.fill();
	// The chair back, along the top edge
	woodBox(ctx, -s / 2, (-s / 2) - 0.02, s, 0.09, color, 0.03, false, rnd);
};

const drawBed = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	shadowBox(ctx, w, h, 0.05);
	woodBox(ctx, (-w / 2) + inset, (-h / 2) + inset, w - (inset * 2), h - (inset * 2), color, 0.05, true, rnd);
	const mx = (-w / 2) + inset + 0.07;
	const my = (-h / 2) + inset + 0.07;
	const mw = w - (inset * 2) - 0.14;
	const mh = h - (inset * 2) - 0.14;
	ctx.fillStyle = 'rgba(232, 226, 210, 1)';
	ctx.beginPath();
	ctx.roundRect(mx, my, mw, mh, 0.05);
	ctx.fill();
	// Blanket over the lower part
	ctx.fillStyle = rgba('5A6FA0', 1, 0.9 + (rnd() * 0.2));
	ctx.beginPath();
	ctx.roundRect(mx, my + (mh * 0.38), mw, mh * 0.62, 0.05);
	ctx.fill();
	ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
	ctx.lineWidth = 0.014;
	ctx.beginPath();
	ctx.moveTo(mx, my + (mh * 0.38));
	ctx.lineTo(mx + mw, my + (mh * 0.38));
	ctx.stroke();
	// Pillow
	ctx.fillStyle = 'rgba(250, 248, 240, 1)';
	ctx.strokeStyle = 'rgba(150, 145, 130, 0.8)';
	ctx.lineWidth = 0.01;
	ctx.beginPath();
	ctx.roundRect(mx + (mw * 0.12), my + 0.04, mw * 0.76, mh * 0.24, 0.05);
	ctx.fill();
	ctx.stroke();
};

const drawChest = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const cw = w - 0.24;
	const ch = h - 0.32;
	const x = -cw / 2;
	const y = -ch / 2;
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.roundRect(x + 0.03, y + 0.04, cw, ch, 0.05);
	ctx.fill();
	woodBox(ctx, x, y, cw, ch, color, 0.05, false, rnd);
	ctx.fillStyle = rgba('3A3A3A', 0.9);
	[ 0.18, 0.82 ].forEach(t => {
		ctx.fillRect(x + (cw * t) - 0.03, y, 0.06, ch);
	});
	ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
	ctx.lineWidth = 0.012;
	ctx.beginPath();
	ctx.moveTo(x, y + (ch * 0.4));
	ctx.lineTo(x + cw, y + (ch * 0.4));
	ctx.stroke();
	ctx.fillStyle = rgba('D8B040', 1);
	ctx.strokeStyle = rgba('6A4A10', 1);
	ctx.lineWidth = 0.01;
	ctx.beginPath();
	ctx.roundRect(-0.04, y + (ch * 0.4) - 0.02, 0.08, 0.1, 0.02);
	ctx.fill();
	ctx.stroke();
};

const drawBarrel = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const r = (Math.min(w, h) / 2) - 0.08;
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.arc(0.03, 0.04, r, 0, Math.PI * 2);
	ctx.fill();
	const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
	g.addColorStop(0, rgba(color, 1, 1.3));
	g.addColorStop(1, rgba(color, 1, 0.75));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, Math.PI * 2);
	ctx.fill();
	ctx.save();
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
	ctx.clip();
	ctx.strokeStyle = rgba(color, 0.7, 0.5);
	ctx.lineWidth = 0.01;
	const tilt = rnd() * Math.PI;
	for (let n = -3; n <= 3; ++n) {
		ctx.beginPath();
		ctx.moveTo(Math.cos(tilt) * -r + (Math.sin(tilt) * n * r * 0.28), Math.sin(tilt) * -r - (Math.cos(tilt) * n * r * 0.28));
		ctx.lineTo(Math.cos(tilt) * r + (Math.sin(tilt) * n * r * 0.28), Math.sin(tilt) * r - (Math.cos(tilt) * n * r * 0.28));
		ctx.stroke();
	}
	ctx.restore();
	ctx.strokeStyle = rgba('4A4A4A', 1);
	ctx.lineWidth = 0.03;
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
	ctx.stroke();
	ctx.strokeStyle = rgba(color, 1, 0.4);
	ctx.lineWidth = 0.012;
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, Math.PI * 2);
	ctx.stroke();
};

const drawCrate = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	shadowBox(ctx, w, h, 0.03);
	const x = (-w / 2) + inset + 0.03;
	const y = (-h / 2) + inset + 0.03;
	const cw = w - (inset * 2) - 0.06;
	const ch = h - (inset * 2) - 0.06;
	woodBox(ctx, x, y, cw, ch, color, 0.02, true, rnd);
	ctx.strokeStyle = rgba(color, 1, 0.5);
	ctx.lineWidth = 0.05;
	ctx.strokeRect(x + 0.04, y + 0.04, cw - 0.08, ch - 0.08);
	ctx.lineWidth = 0.035;
	ctx.beginPath();
	ctx.moveTo(x + 0.05, y + 0.05);
	ctx.lineTo(x + cw - 0.05, y + ch - 0.05);
	ctx.moveTo(x + cw - 0.05, y + 0.05);
	ctx.lineTo(x + 0.05, y + ch - 0.05);
	ctx.stroke();
};

const drawPillar = (ctx: Ctx, w: number, h: number, color: string) => {
	const r = (Math.min(w, h) / 2) - 0.06;
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.arc(0.04, 0.05, r, 0, Math.PI * 2);
	ctx.fill();
	const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
	g.addColorStop(0, rgba(color, 1, 1.25));
	g.addColorStop(1, rgba(color, 1, 0.65));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba(color, 1, 0.45);
	ctx.lineWidth = 0.02;
	ctx.stroke();
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
	ctx.stroke();
};

const drawStatue = (ctx: Ctx, w: number, h: number, color: string) => {
	const s = Math.min(w, h) - (inset * 2);
	ctx.fillStyle = SHADOW;
	ctx.fillRect((-s / 2) + 0.04, (-s / 2) + 0.05, s, s);
	ctx.fillStyle = rgba(color, 1, 0.8);
	ctx.fillRect(-s / 2, -s / 2, s, s);
	ctx.strokeStyle = rgba(color, 1, 0.5);
	ctx.lineWidth = 0.014;
	ctx.strokeRect(-s / 2, -s / 2, s, s);
	ctx.fillStyle = rgba(color, 1, 1.1);
	ctx.fillRect((-s / 2) + 0.05, (-s / 2) + 0.05, s - 0.1, s - 0.1);
	// A figure seen from above: shoulders, then a head
	ctx.fillStyle = rgba(color, 1, 0.6);
	ctx.beginPath();
	ctx.ellipse(0.02, 0.02, s * 0.36, s * 0.2, 0, 0, Math.PI * 2);
	ctx.fill();
	const g = ctx.createRadialGradient(-0.04, -0.04, 0.01, 0, 0, s * 0.18);
	g.addColorStop(0, rgba(color, 1, 1.35));
	g.addColorStop(1, rgba(color, 1, 0.8));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.arc(0, 0, s * 0.17, 0, Math.PI * 2);
	ctx.fill();
};

const drawAltar = (ctx: Ctx, w: number, h: number, color: string) => {
	shadowBox(ctx, w, h, 0.04);
	const x = (-w / 2) + inset;
	const y = (-h / 2) + inset;
	const aw = w - (inset * 2);
	const ah = h - (inset * 2);
	ctx.fillStyle = rgba(color, 1, 0.8);
	ctx.fillRect(x, y, aw, ah);
	ctx.fillStyle = rgba(color, 1, 1.1);
	ctx.fillRect(x + 0.05, y + 0.05, aw - 0.1, ah - 0.1);
	ctx.strokeStyle = rgba(color, 1, 0.5);
	ctx.lineWidth = 0.014;
	ctx.strokeRect(x, y, aw, ah);
	// An altar cloth down the long axis
	ctx.fillStyle = rgba('8A1C1C', 1);
	const alongX = aw >= ah;
	if (alongX) {
		ctx.fillRect(x + 0.14, y + (ah * 0.3), aw - 0.28, ah * 0.4);
	} else {
		ctx.fillRect(x + (aw * 0.3), y + 0.14, aw * 0.4, ah - 0.28);
	}
	ctx.strokeStyle = rgba('E8C060', 0.9);
	ctx.lineWidth = 0.01;
	if (alongX) {
		ctx.strokeRect(x + 0.14, y + (ah * 0.3), aw - 0.28, ah * 0.4);
	} else {
		ctx.strokeRect(x + (aw * 0.3), y + 0.14, aw * 0.4, ah - 0.28);
	}
	// Candles at each end
	const candle = (cx: number, cy: number) => {
		const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 0.14);
		glow.addColorStop(0, 'rgba(255, 210, 120, 0.75)');
		glow.addColorStop(1, 'rgba(255, 210, 120, 0)');
		ctx.fillStyle = glow;
		ctx.beginPath();
		ctx.arc(cx, cy, 0.14, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = 'rgba(245, 235, 210, 1)';
		ctx.beginPath();
		ctx.arc(cx, cy, 0.035, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = 'rgba(255, 190, 60, 1)';
		ctx.beginPath();
		ctx.arc(cx, cy, 0.015, 0, Math.PI * 2);
		ctx.fill();
	};
	if (alongX) {
		candle(x + 0.1, 0);
		candle(x + aw - 0.1, 0);
	} else {
		candle(0, y + 0.1);
		candle(0, y + ah - 0.1);
	}
};

const drawBookshelf = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	shadowBox(ctx, w, h, 0.03);
	const x = (-w / 2) + inset;
	const y = (-h / 2) + inset;
	const bw = w - (inset * 2);
	const bh = h - (inset * 2);
	ctx.fillStyle = rgba(color, 1, 0.8);
	ctx.fillRect(x, y, bw, bh);
	ctx.strokeStyle = rgba(color, 1, 0.45);
	ctx.lineWidth = 0.014;
	ctx.strokeRect(x, y, bw, bh);
	// Books seen from above, as a row of spines along the long axis
	const alongX = bw >= bh;
	const length = alongX ? bw : bh;
	const depth = alongX ? bh : bw;
	const palette = [ '8A2B2B', '2B4A8A', '2B6A3A', '8A6A2B', '5A2B6A', '6A6A6A' ];
	let pos = 0.05;
	while (pos < length - 0.1) {
		const bookW = 0.05 + (rnd() * 0.05);
		const inner = depth - 0.12 - (rnd() * 0.04);
		ctx.fillStyle = rgba(palette[Math.floor(rnd() * palette.length)], 1, 0.9 + (rnd() * 0.3));
		if (alongX) {
			ctx.fillRect(x + pos, y + 0.06, bookW, inner);
		} else {
			ctx.fillRect(x + 0.06, y + pos, inner, bookW);
		}
		pos += bookW + 0.008;
	}
};

const drawBrazier = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const r = (Math.min(w, h) / 2) - 0.12;
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.arc(0.03, 0.04, r, 0, Math.PI * 2);
	ctx.fill();
	const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.5);
	glow.addColorStop(0, 'rgba(255, 150, 40, 0.5)');
	glow.addColorStop(1, 'rgba(255, 150, 40, 0)');
	ctx.fillStyle = glow;
	ctx.beginPath();
	ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = rgba(color, 1, 1);
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba(color, 1, 1.8);
	ctx.lineWidth = 0.03;
	ctx.stroke();
	const fire = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.85);
	fire.addColorStop(0, 'rgba(255, 240, 160, 1)');
	fire.addColorStop(0.45, 'rgba(255, 150, 30, 1)');
	fire.addColorStop(1, 'rgba(160, 40, 10, 1)');
	ctx.fillStyle = fire;
	ctx.beginPath();
	for (let n = 0; n <= 12; ++n) {
		const a = (n / 12) * Math.PI * 2;
		const rad = r * (0.65 + (rnd() * 0.25));
		ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
	}
	ctx.closePath();
	ctx.fill();
};

// Draws into a w x h box (in squares) centred on the origin; the caller positions, rotates and scales
export const drawFurnitureArt = (ctx: Ctx, kind: MapFurnitureKind, w: number, h: number, seed: number, color: string) => {
	const rnd = random(seed);
	const c = color || getFurnitureDefaultColor(kind);
	switch (kind) {
		case 'altar':
			drawAltar(ctx, w, h, c);
			break;
		case 'barrel':
			drawBarrel(ctx, w, h, c, rnd);
			break;
		case 'bed':
			drawBed(ctx, w, h, c, rnd);
			break;
		case 'bookshelf':
			drawBookshelf(ctx, w, h, c, rnd);
			break;
		case 'brazier':
			drawBrazier(ctx, w, h, c, rnd);
			break;
		case 'chair':
			drawChair(ctx, w, h, c, rnd);
			break;
		case 'chest':
			drawChest(ctx, w, h, c, rnd);
			break;
		case 'crate':
			drawCrate(ctx, w, h, c, rnd);
			break;
		case 'pillar':
			drawPillar(ctx, w, h, c);
			break;
		case 'pool':
			drawPool(ctx, w, h, c, rnd);
			break;
		case 'rug':
			drawRug(ctx, w, h, c, rnd);
			break;
		case 'statue':
			drawStatue(ctx, w, h, c);
			break;
		case 'table':
			drawTable(ctx, w, h, c, rnd);
			break;
	}
};
