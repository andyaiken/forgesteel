import { MapFurnitureKind } from '@/models/tactical-map';

// Flat items (rugs, pools, stairs, rails) are drawn beneath everything that stands on them.
// For pieces that glow or hold something (consoles, crystals, reactors, cauldrons, alchemy tables and so on),
// the colour is the glow or the contents; the body keeps its own colours.
export const furnitureKinds: { kind: MapFurnitureKind, label: string, color: string, flat: boolean }[] = [
	{ kind: 'alchemy-table', label: 'Alchemy Table', color: '60E080', flat: false },
	{ kind: 'altar', label: 'Altar', color: '8C8C86', flat: false },
	{ kind: 'anvil', label: 'Anvil', color: '3A3A3E', flat: false },
	{ kind: 'banner', label: 'Banner', color: '8A1F2B', flat: false },
	{ kind: 'bar-counter', label: 'Bar Counter', color: '6A4426', flat: false },
	{ kind: 'barrel', label: 'Barrel', color: '8A5A2B', flat: false },
	{ kind: 'bed', label: 'Bed', color: '7A4A24', flat: false },
	{ kind: 'boiler', label: 'Boiler', color: 'B08040', flat: false },
	{ kind: 'bookshelf', label: 'Bookshelf', color: '5A3A1E', flat: false },
	{ kind: 'brazier', label: 'Brazier', color: '3A3A3A', flat: false },
	{ kind: 'cage', label: 'Cage', color: '3A3A3E', flat: false },
	{ kind: 'campfire', label: 'Campfire', color: '7A7670', flat: false },
	{ kind: 'cannon', label: 'Cannon', color: '3A3A3E', flat: false },
	{ kind: 'cargo-container', label: 'Cargo Container', color: 'B0603A', flat: false },
	{ kind: 'cart', label: 'Cart', color: '8A5A2B', flat: false },
	{ kind: 'cauldron', label: 'Cauldron', color: '60C040', flat: false },
	{ kind: 'chair', label: 'Chair', color: '8A5A2B', flat: false },
	{ kind: 'chest', label: 'Chest', color: '8A5A2B', flat: false },
	{ kind: 'clockwork', label: 'Clockwork', color: 'C8A050', flat: false },
	{ kind: 'coffin', label: 'Coffin', color: '5A3A1E', flat: false },
	{ kind: 'console', label: 'Console', color: '40D8F0', flat: false },
	{ kind: 'crate', label: 'Crate', color: 'A27A45', flat: false },
	{ kind: 'cryo-pod', label: 'Cryo Pod', color: 'A8E0F0', flat: false },
	{ kind: 'crystal', label: 'Crystal', color: '60B8FF', flat: false },
	{ kind: 'fallen-column', label: 'Fallen Column', color: 'C8C2B4', flat: false },
	{ kind: 'fireplace', label: 'Fireplace', color: '8C8C86', flat: false },
	{ kind: 'gallows', label: 'Gallows', color: '8A5A2B', flat: false },
	{ kind: 'grandfather-clock', label: 'Grandfather Clock', color: '5A3A1E', flat: false },
	{ kind: 'gravestone', label: 'Gravestone', color: '8C8C86', flat: false },
	{ kind: 'haystack', label: 'Haystack', color: 'C8A858', flat: false },
	{ kind: 'holo-table', label: 'Holo-Table', color: '50D0FF', flat: false },
	{ kind: 'ladder', label: 'Ladder', color: '8A5A2B', flat: true },
	{ kind: 'machinery', label: 'Machinery', color: '6A7280', flat: false },
	{ kind: 'market-stall', label: 'Market Stall', color: 'B03030', flat: false },
	{ kind: 'mast', label: 'Mast', color: '8A5A2B', flat: false },
	{ kind: 'mine-cart', label: 'Mine Cart', color: '5A5A60', flat: false },
	{ kind: 'orrery', label: 'Orrery', color: 'C8A050', flat: false },
	{ kind: 'piano', label: 'Piano', color: '1E1A1A', flat: false },
	{ kind: 'pillar', label: 'Pillar', color: '9A9A94', flat: false },
	{ kind: 'pipe', label: 'Pipe', color: '9A6A40', flat: false },
	{ kind: 'pool', label: 'Pool', color: '3A7CB8', flat: true },
	{ kind: 'rails', label: 'Rails', color: '7A7A80', flat: true },
	{ kind: 'reactor', label: 'Reactor', color: '40E0FF', flat: false },
	{ kind: 'rubble-pile', label: 'Rubble Pile', color: '8C8880', flat: false },
	{ kind: 'rug', label: 'Rug', color: '9A2B2B', flat: true },
	{ kind: 'sarcophagus', label: 'Sarcophagus', color: 'A8A49A', flat: false },
	{ kind: 'scarecrow', label: 'Scarecrow', color: '6A5A8A', flat: false },
	{ kind: 'ships-wheel', label: 'Ship\'s Wheel', color: '8A5A2B', flat: false },
	{ kind: 'sofa', label: 'Sofa', color: '6A1F2B', flat: false },
	{ kind: 'stairs', label: 'Stairs', color: '8C8C86', flat: true },
	{ kind: 'statue', label: 'Statue', color: '8C8C86', flat: false },
	{ kind: 'support-beam', label: 'Support Beam', color: '7A5030', flat: false },
	{ kind: 'table', label: 'Table', color: '8A5A2B', flat: false },
	{ kind: 'teleport-pad', label: 'Teleport Pad', color: 'A070FF', flat: true },
	{ kind: 'tent', label: 'Tent', color: 'C8B48A', flat: false },
	{ kind: 'tesla-coil', label: 'Tesla Coil', color: '80C8FF', flat: false },
	{ kind: 'throne', label: 'Throne', color: '8A1F2B', flat: false },
	{ kind: 'tree-stump', label: 'Tree Stump', color: '6A4A2A', flat: false },
	{ kind: 'trough', label: 'Trough', color: '4A7A9A', flat: false },
	{ kind: 'turret', label: 'Turret', color: '5A6470', flat: false },
	{ kind: 'weapon-rack', label: 'Weapon Rack', color: '6A4426', flat: false },
	{ kind: 'well', label: 'Well', color: '8C8C86', flat: false },
	{ kind: 'woodpile', label: 'Woodpile', color: '6A4A2A', flat: false },
	{ kind: 'workbench', label: 'Workbench', color: '8A5A2B', flat: false },
	{ kind: 'wreckage', label: 'Wreckage', color: '7A5A3A', flat: false }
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

// #region Sci-fi

const HULL = '3A4450';

// Brushed metal: lit from the top left, darker to the bottom right
const metalBox = (ctx: Ctx, x: number, y: number, w: number, h: number, color: string, radius: number) => {
	const g = ctx.createLinearGradient(x, y, x + w, y + h);
	g.addColorStop(0, rgba(color, 1, 1.3));
	g.addColorStop(1, rgba(color, 1, 0.75));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, radius);
	ctx.fill();
	ctx.strokeStyle = rgba(color, 1, 0.45);
	ctx.lineWidth = 0.016;
	ctx.stroke();
};

// Draws long pieces along x; if the piece has been sized taller than it is wide, turn the drawing to match
const lengthwise = (ctx: Ctx, w: number, h: number, draw: (w: number, h: number) => void) => {
	if (w >= h) {
		draw(w, h);
	} else {
		ctx.save();
		ctx.rotate(Math.PI / 2);
		draw(h, w);
		ctx.restore();
	}
};

const drawConsole = (ctx: Ctx, w: number, h: number, color: string) => {
	shadowBox(ctx, w, h, 0.06);
	lengthwise(ctx, w, h, (w, h) => {
		const x = (-w / 2) + inset;
		const y = (-h / 2) + inset;
		const bw = w - (inset * 2);
		const bh = h - (inset * 2);
		metalBox(ctx, x, y, bw, bh, HULL, 0.06);
		// The screen, towards the back
		const sx = x + 0.12;
		const sy = y + 0.1;
		const sw = bw - 0.24;
		const sh = bh * 0.45;
		ctx.fillStyle = rgba(color, 0.25);
		ctx.beginPath();
		ctx.roundRect(sx - 0.04, sy - 0.04, sw + 0.08, sh + 0.08, 0.06);
		ctx.fill();
		const g = ctx.createLinearGradient(sx, sy, sx, sy + sh);
		g.addColorStop(0, rgba(color, 1, 1.3));
		g.addColorStop(1, rgba(color, 1, 0.7));
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.roundRect(sx, sy, sw, sh, 0.03);
		ctx.fill();
		// Readouts on the screen
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
		ctx.lineWidth = 0.012;
		for (let n = 1; n <= 3; ++n) {
			ctx.beginPath();
			ctx.moveTo(sx + 0.06, sy + ((sh * n) / 4));
			ctx.lineTo(sx + 0.06 + ((sw - 0.12) * (0.4 + (0.15 * n))), sy + ((sh * n) / 4));
			ctx.stroke();
		}
		// A row of buttons along the front
		const lights = [ 'FF5040', 'FFC040', '50E070', color ];
		const by = y + bh - 0.16;
		for (let bx = sx + 0.04, n = 0; bx < sx + sw; bx += 0.14, ++n) {
			ctx.fillStyle = rgba(lights[n % lights.length], 1);
			ctx.beginPath();
			ctx.arc(bx, by, 0.035, 0, Math.PI * 2);
			ctx.fill();
		}
	});
};

const drawCryoPod = (ctx: Ctx, w: number, h: number, color: string) => {
	lengthwise(ctx, w, h, (w, h) => {
		const x = (-w / 2) + inset;
		const y = (-h / 2) + inset;
		const bw = w - (inset * 2);
		const bh = h - (inset * 2);
		ctx.fillStyle = SHADOW;
		ctx.beginPath();
		ctx.roundRect(x + 0.04, y + 0.05, bw, bh, bh / 2);
		ctx.fill();
		metalBox(ctx, x, y, bw, bh, '8A949E', bh / 2);
		// The glass lid, with a figure inside
		const gx = x + 0.16;
		const gy = y + 0.1;
		const gw = bw - 0.32;
		const gh = bh - 0.2;
		const g = ctx.createLinearGradient(gx, gy, gx, gy + gh);
		g.addColorStop(0, rgba(color, 0.95, 1.25));
		g.addColorStop(1, rgba(color, 0.95, 0.7));
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.roundRect(gx, gy, gw, gh, gh / 2);
		ctx.fill();
		ctx.fillStyle = 'rgba(20, 30, 40, 0.25)';
		ctx.beginPath();
		ctx.arc(gx + (gh * 0.55), 0, gh * 0.22, 0, Math.PI * 2);
		ctx.fill();
		ctx.beginPath();
		ctx.ellipse(gx + (gw * 0.58), 0, gw * 0.32, gh * 0.3, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
		ctx.lineWidth = 0.014;
		ctx.beginPath();
		ctx.moveTo(gx + (gh / 2), gy + 0.05);
		ctx.lineTo(gx + gw - (gh / 2), gy + 0.05);
		ctx.stroke();
		// Status light at the foot
		ctx.fillStyle = rgba('50E070', 1);
		ctx.beginPath();
		ctx.arc(x + bw - 0.09, 0, 0.03, 0, Math.PI * 2);
		ctx.fill();
	});
};

const drawReactor = (ctx: Ctx, w: number, h: number, color: string) => {
	const r = (Math.min(w, h) / 2) - 0.06;
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.arc(0.05, 0.06, r, 0, Math.PI * 2);
	ctx.fill();
	// Heavy housing, braced at the diagonals
	const housing = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
	housing.addColorStop(0, rgba('5A646E', 1, 1.2));
	housing.addColorStop(1, rgba('5A646E', 1, 0.6));
	ctx.fillStyle = housing;
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = rgba('2A3038', 1);
	for (let n = 0; n < 4; ++n) {
		ctx.save();
		ctx.rotate((Math.PI / 4) + ((n * Math.PI) / 2));
		ctx.fillRect(r * 0.55, -0.07, r * 0.42, 0.14);
		ctx.restore();
	}
	// Hazard ring
	ctx.lineWidth = 0.07;
	ctx.setLineDash([ 0.12, 0.12 ]);
	ctx.strokeStyle = rgba('E8C030', 1);
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
	ctx.stroke();
	ctx.lineDashOffset = 0.12;
	ctx.strokeStyle = rgba('202020', 1);
	ctx.stroke();
	ctx.setLineDash([]);
	ctx.lineDashOffset = 0;
	// The core
	const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.62);
	core.addColorStop(0, 'rgba(255, 255, 255, 1)');
	core.addColorStop(0.35, rgba(color, 1, 1.2));
	core.addColorStop(1, rgba(color, 1, 0.35));
	ctx.fillStyle = core;
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba(color, 0.8, 1.4);
	ctx.lineWidth = 0.02;
	[ 0.3, 0.45 ].forEach(k => {
		ctx.beginPath();
		ctx.arc(0, 0, r * k, 0, Math.PI * 2);
		ctx.stroke();
	});
};

const drawCargoContainer = (ctx: Ctx, w: number, h: number, color: string) => {
	shadowBox(ctx, w, h, 0.02);
	lengthwise(ctx, w, h, (w, h) => {
		const x = (-w / 2) + inset;
		const y = (-h / 2) + inset;
		const bw = w - (inset * 2);
		const bh = h - (inset * 2);
		metalBox(ctx, x, y, bw, bh, color, 0.02);
		// Corrugated sides
		ctx.lineWidth = 0.02;
		for (let px = x + 0.12, n = 0; px < x + bw - 0.1; px += 0.07, ++n) {
			ctx.strokeStyle = n % 2 === 0 ? rgba(color, 1, 0.6) : rgba(color, 1, 1.25);
			ctx.beginPath();
			ctx.moveTo(px, y + 0.04);
			ctx.lineTo(px, y + bh - 0.04);
			ctx.stroke();
		}
		// End frames and corner castings
		ctx.fillStyle = rgba(color, 1, 0.5);
		ctx.fillRect(x, y, 0.08, bh);
		ctx.fillRect(x + bw - 0.08, y, 0.08, bh);
		ctx.fillStyle = rgba('2A2A2A', 1);
		[ [ x, y ], [ x + bw - 0.08, y ], [ x, y + bh - 0.08 ], [ x + bw - 0.08, y + bh - 0.08 ] ].forEach(([ cx, cy ]) => ctx.fillRect(cx, cy, 0.08, 0.08));
	});
};

const drawMachinery = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	shadowBox(ctx, w, h, 0.04);
	const x = (-w / 2) + inset;
	const y = (-h / 2) + inset;
	const bw = w - (inset * 2);
	const bh = h - (inset * 2);
	// Pipe stubs out of the sides
	ctx.fillStyle = rgba('8A8A84', 1);
	ctx.fillRect(-0.06, (-h / 2) + 0.01, 0.12, 0.1);
	ctx.fillRect((-w / 2) + 0.01, -0.06, 0.1, 0.12);
	metalBox(ctx, x + 0.04, y + 0.04, bw - 0.08, bh - 0.08, color, 0.05);
	// Fans
	const fan = (cx: number, cy: number, r: number) => {
		ctx.fillStyle = rgba('1A1E24', 1);
		ctx.beginPath();
		ctx.arc(cx, cy, r, 0, Math.PI * 2);
		ctx.fill();
		const turn = rnd() * Math.PI;
		ctx.fillStyle = rgba(color, 1, 1.1);
		for (let n = 0; n < 5; ++n) {
			const a = turn + ((n * Math.PI * 2) / 5);
			ctx.beginPath();
			ctx.moveTo(cx, cy);
			ctx.arc(cx, cy, r * 0.85, a, a + 0.6);
			ctx.closePath();
			ctx.fill();
		}
		ctx.fillStyle = rgba('2A2E34', 1);
		ctx.beginPath();
		ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
		ctx.fill();
	};
	const r = (Math.min(bw, bh) / 4) - 0.04;
	fan(-bw / 4, -bh / 4, r);
	fan(bw / 4, bh / 4, r * 0.8);
	// Warning stripes and indicator lights
	ctx.save();
	ctx.beginPath();
	ctx.rect(x + 0.1, y + bh - 0.26, bw * 0.35, 0.12);
	ctx.clip();
	ctx.fillStyle = rgba('E8C030', 1);
	ctx.fillRect(x + 0.1, y + bh - 0.26, bw * 0.35, 0.12);
	ctx.strokeStyle = rgba('202020', 1);
	ctx.lineWidth = 0.04;
	for (let sx = x; sx < x + bw; sx += 0.1) {
		ctx.beginPath();
		ctx.moveTo(sx, y + bh - 0.14);
		ctx.lineTo(sx + 0.12, y + bh - 0.26);
		ctx.stroke();
	}
	ctx.restore();
	[ 'FF5040', '50E070' ].forEach((c, n) => {
		ctx.fillStyle = rgba(c, 1);
		ctx.beginPath();
		ctx.arc(x + bw - 0.18 - (n * 0.12), y + 0.18, 0.035, 0, Math.PI * 2);
		ctx.fill();
	});
};

const drawHoloTable = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const r = (Math.min(w, h) / 2) - 0.08;
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.arc(0.04, 0.05, r, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = rgba(HULL, 1);
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = rgba('1E252D', 1);
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba(color, 0.9, 1.1);
	ctx.lineWidth = 0.035;
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
	ctx.stroke();
	// The projection: a glow with a wireframe globe in it
	const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.75);
	glow.addColorStop(0, rgba(color, 0.6, 1.2));
	glow.addColorStop(1, rgba(color, 0));
	ctx.fillStyle = glow;
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
	ctx.fill();
	const g = r * 0.42;
	ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
	ctx.lineWidth = 0.012;
	ctx.beginPath();
	ctx.arc(0, 0, g, 0, Math.PI * 2);
	ctx.stroke();
	[ 0.35, 0.75 ].forEach(k => {
		ctx.beginPath();
		ctx.ellipse(0, 0, g * k, g, 0, 0, Math.PI * 2);
		ctx.stroke();
	});
	ctx.beginPath();
	ctx.ellipse(0, 0, g, g * 0.3, 0, 0, Math.PI * 2);
	ctx.stroke();
	ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
	for (let n = 0; n < 6; ++n) {
		const a = rnd() * Math.PI * 2;
		const d = g + (rnd() * r * 0.25);
		ctx.beginPath();
		ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 0.015, 0, Math.PI * 2);
		ctx.fill();
	}
};

const drawTurret = (ctx: Ctx, w: number, h: number, color: string) => {
	const r = (Math.min(w, h) / 2) - 0.1;
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.arc(0.03, 0.04, r + 0.04, 0, Math.PI * 2);
	ctx.fill();
	// Octagonal base plate
	ctx.fillStyle = rgba('2A3038', 1);
	ctx.beginPath();
	for (let n = 0; n < 8; ++n) {
		const a = (Math.PI / 8) + ((n * Math.PI) / 4);
		ctx.lineTo(Math.cos(a) * (r + 0.04), Math.sin(a) * (r + 0.04));
	}
	ctx.closePath();
	ctx.fill();
	// Twin barrels, pointing to the front (away from the wall it is mounted on)
	ctx.fillStyle = rgba('1A1E24', 1);
	ctx.strokeStyle = rgba('8A949E', 1);
	ctx.lineWidth = 0.01;
	[ -0.075, 0.075 ].forEach(bx => {
		ctx.fillRect(bx - 0.035, 0, 0.07, h / 2);
		ctx.strokeRect(bx - 0.035, 0, 0.07, h / 2);
	});
	// Dome, with a sensor eye facing forward
	const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 0.6);
	g.addColorStop(0, rgba(color, 1, 1.5));
	g.addColorStop(1, rgba(color, 1, 0.7));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba(color, 1, 0.4);
	ctx.lineWidth = 0.015;
	ctx.stroke();
	ctx.fillStyle = rgba('FF3030', 1);
	ctx.beginPath();
	ctx.arc(0, r * 0.32, 0.045, 0, Math.PI * 2);
	ctx.fill();
};

const drawTeleportPad = (ctx: Ctx, w: number, h: number, color: string) => {
	const r = (Math.min(w, h) / 2) - 0.05;
	ctx.fillStyle = rgba(HULL, 1);
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba(HULL, 1, 0.5);
	ctx.lineWidth = 0.02;
	ctx.stroke();
	const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.85);
	glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
	glow.addColorStop(0.3, rgba(color, 0.8, 1.2));
	glow.addColorStop(1, rgba(color, 0.1));
	ctx.fillStyle = glow;
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba(color, 0.9, 1.3);
	ctx.lineWidth = 0.025;
	[ 0.45, 0.7 ].forEach(k => {
		ctx.beginPath();
		ctx.arc(0, 0, r * k, 0, Math.PI * 2);
		ctx.stroke();
	});
	// Emitters round the rim
	ctx.fillStyle = rgba(color, 1, 1.4);
	for (let n = 0; n < 8; ++n) {
		const a = (n * Math.PI) / 4;
		ctx.beginPath();
		ctx.arc(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, 0.04, 0, Math.PI * 2);
		ctx.fill();
	}
};

// #endregion

// #region Artificer

const BRASS = 'C8A050';
const COPPER = 'B87333';

const gear = (ctx: Ctx, cx: number, cy: number, rad: number, teeth: number, turn: number, color: string) => {
	const step = (Math.PI * 2) / teeth;
	ctx.beginPath();
	for (let i = 0; i < teeth; ++i) {
		const a = turn + (i * step);
		[ [ 0, 0.82 ], [ 0.15, 1 ], [ 0.45, 1 ], [ 0.6, 0.82 ] ].forEach(([ k, f ]) => {
			ctx.lineTo(cx + (Math.cos(a + (step * k)) * rad * f), cy + (Math.sin(a + (step * k)) * rad * f));
		});
	}
	ctx.closePath();
	const g = ctx.createRadialGradient(cx - (rad * 0.3), cy - (rad * 0.3), rad * 0.1, cx, cy, rad);
	g.addColorStop(0, rgba(color, 1, 1.3));
	g.addColorStop(1, rgba(color, 1, 0.75));
	ctx.fillStyle = g;
	ctx.fill();
	ctx.strokeStyle = rgba(color, 1, 0.45);
	ctx.lineWidth = 0.012;
	ctx.stroke();
	// Recessed web with spokes
	ctx.fillStyle = rgba(color, 1, 0.5);
	ctx.beginPath();
	ctx.arc(cx, cy, rad * 0.62, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba(color, 1, 1.05);
	ctx.lineWidth = rad * 0.16;
	for (let i = 0; i < 4; ++i) {
		const a = turn + ((i * Math.PI) / 2);
		ctx.beginPath();
		ctx.moveTo(cx, cy);
		ctx.lineTo(cx + (Math.cos(a) * rad * 0.62), cy + (Math.sin(a) * rad * 0.62));
		ctx.stroke();
	}
	ctx.fillStyle = rgba(color, 1, 1.2);
	ctx.beginPath();
	ctx.arc(cx, cy, rad * 0.2, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = rgba('202020', 1);
	ctx.beginPath();
	ctx.arc(cx, cy, rad * 0.07, 0, Math.PI * 2);
	ctx.fill();
};

const drawCrystal = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const r = (Math.min(w, h) / 2) - 0.04;
	const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.15);
	glow.addColorStop(0, rgba(color, 0.5, 1.2));
	glow.addColorStop(1, rgba(color, 0));
	ctx.fillStyle = glow;
	ctx.beginPath();
	ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
	ctx.fill();
	// The rock the crystals grow out of
	ctx.fillStyle = rgba('4A4642', 1);
	ctx.beginPath();
	for (let n = 0; n <= 10; ++n) {
		const a = (n / 10) * Math.PI * 2;
		const rad = r * (0.38 + (rnd() * 0.12));
		ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
	}
	ctx.closePath();
	ctx.fill();
	// Prisms leaning out from the base, seen from above; small ones first so the big ones sit on top
	const turn = rnd() * Math.PI * 2;
	const count = 4 + Math.floor(rnd() * 3);
	const shards: { a: number, len: number, half: number }[] = [];
	for (let n = 0; n < count; ++n) {
		shards.push({ a: turn + ((n / count) * Math.PI * 2) + ((rnd() - 0.5) * 0.8), len: r * (0.55 + (rnd() * 0.45)), half: r * (0.14 + (rnd() * 0.1)) });
		shards.push({ a: turn + (((n + 0.5) / count) * Math.PI * 2), len: r * (0.3 + (rnd() * 0.2)), half: r * 0.08 });
	}
	shards.sort((x, y) => x.len - y.len).forEach(sh => {
		const point = sh.len - (sh.half * 1.3);
		ctx.save();
		ctx.rotate(sh.a);
		ctx.fillStyle = rgba(color, 0.95, 1.45);
		ctx.beginPath();
		ctx.moveTo(0, 0);
		ctx.lineTo(0, -sh.half);
		ctx.lineTo(point, -sh.half);
		ctx.lineTo(sh.len, 0);
		ctx.closePath();
		ctx.fill();
		ctx.fillStyle = rgba(color, 0.95, 0.8);
		ctx.beginPath();
		ctx.moveTo(0, 0);
		ctx.lineTo(0, sh.half);
		ctx.lineTo(point, sh.half);
		ctx.lineTo(sh.len, 0);
		ctx.closePath();
		ctx.fill();
		ctx.strokeStyle = rgba(color, 1, 0.45);
		ctx.lineWidth = 0.012;
		ctx.beginPath();
		ctx.moveTo(0, -sh.half);
		ctx.lineTo(point, -sh.half);
		ctx.lineTo(sh.len, 0);
		ctx.lineTo(point, sh.half);
		ctx.lineTo(0, sh.half);
		ctx.stroke();
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
		ctx.beginPath();
		ctx.moveTo(0, 0);
		ctx.lineTo(sh.len, 0);
		ctx.stroke();
		ctx.restore();
	});
	// The tallest shard, seen end-on
	const tip = r * 0.2;
	ctx.beginPath();
	for (let n = 0; n < 6; ++n) {
		const a = turn + ((n * Math.PI) / 3);
		ctx.lineTo(Math.cos(a) * tip, Math.sin(a) * tip);
	}
	ctx.closePath();
	const g = ctx.createRadialGradient(-tip * 0.3, -tip * 0.3, 0, 0, 0, tip);
	g.addColorStop(0, 'rgba(255, 255, 255, 1)');
	g.addColorStop(1, rgba(color, 1, 1.1));
	ctx.fillStyle = g;
	ctx.fill();
	ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
	ctx.lineWidth = 0.01;
	for (let n = 0; n < 6; ++n) {
		const a = turn + ((n * Math.PI) / 3);
		ctx.beginPath();
		ctx.moveTo(0, 0);
		ctx.lineTo(Math.cos(a) * tip, Math.sin(a) * tip);
		ctx.stroke();
	}
};

const drawClockwork = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	shadowBox(ctx, w, h, 0.06);
	metalBox(ctx, (-w / 2) + inset, (-h / 2) + inset, w - (inset * 2), h - (inset * 2), '3A3430', 0.06);
	const sx = (w / 2) - inset;
	const sy = (h / 2) - inset;
	const s = Math.min(sx, sy);
	gear(ctx, -sx * 0.3, -sy * 0.25, s * 0.5, 12, rnd(), color);
	gear(ctx, sx * 0.42, sy * 0.12, s * 0.32, 8, rnd(), COPPER);
	gear(ctx, -sx * 0.15, sy * 0.55, s * 0.24, 7, rnd(), color);
	// Rivets in the corners of the base plate
	ctx.fillStyle = rgba(BRASS, 1, 0.8);
	[ [ -1, -1 ], [ 1, -1 ], [ -1, 1 ], [ 1, 1 ] ].forEach(([ dx, dy ]) => {
		ctx.beginPath();
		ctx.arc(dx * (sx - 0.1), dy * (sy - 0.1), 0.03, 0, Math.PI * 2);
		ctx.fill();
	});
};

const drawTeslaCoil = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const r = (Math.min(w, h) / 2) - 0.08;
	const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.2);
	glow.addColorStop(0, rgba(color, 0.45, 1.2));
	glow.addColorStop(1, rgba(color, 0));
	ctx.fillStyle = glow;
	ctx.beginPath();
	ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = rgba('2A2A2A', 1);
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
	ctx.fill();
	// Copper windings
	for (let k = 0.7; k > 0.25; k -= 0.09) {
		ctx.strokeStyle = rgba(COPPER, 1, k > 0.5 ? 0.8 : 1.15);
		ctx.lineWidth = 0.035;
		ctx.beginPath();
		ctx.arc(0, 0, r * k, 0, Math.PI * 2);
		ctx.stroke();
	}
	// Arcs leaping from the top
	ctx.strokeStyle = rgba(color, 1, 1.4);
	ctx.lineWidth = 0.018;
	ctx.lineJoin = 'round';
	for (let n = 0; n < 3; ++n) {
		const a = rnd() * Math.PI * 2;
		ctx.beginPath();
		for (let t = 0; t <= 5; ++t) {
			const d = r * (0.2 + (t * 0.17));
			const jitter = (rnd() - 0.5) * 0.25;
			ctx.lineTo(Math.cos(a + jitter) * d, Math.sin(a + jitter) * d);
		}
		ctx.stroke();
	}
	ctx.lineJoin = 'miter';
	// The terminal
	const g = ctx.createRadialGradient(-0.04, -0.04, 0, 0, 0, r * 0.25);
	g.addColorStop(0, 'rgba(255, 255, 255, 1)');
	g.addColorStop(1, rgba('9AA0A6', 1));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
	ctx.fill();
};

const drawBoiler = (ctx: Ctx, w: number, h: number, color: string) => {
	const r = (Math.min(w, h) / 2) - 0.08;
	// A pipe out of the back
	ctx.fillStyle = rgba(COPPER, 1, 0.9);
	ctx.fillRect(-0.08, (-h / 2) + 0.02, 0.16, (h / 2) - r + 0.1);
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.arc(0.05, 0.06, r, 0, Math.PI * 2);
	ctx.fill();
	const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
	g.addColorStop(0, rgba(color, 1, 1.35));
	g.addColorStop(1, rgba(color, 1, 0.6));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba(color, 1, 0.4);
	ctx.lineWidth = 0.02;
	ctx.stroke();
	// Riveted bands
	[ 0.88, 0.55 ].forEach(k => {
		ctx.strokeStyle = rgba(color, 1, 0.55);
		ctx.lineWidth = 0.03;
		ctx.beginPath();
		ctx.arc(0, 0, r * k, 0, Math.PI * 2);
		ctx.stroke();
		ctx.fillStyle = rgba(color, 1, 1.4);
		const rivets = Math.round(k * 24);
		for (let n = 0; n < rivets; ++n) {
			const a = (n / rivets) * Math.PI * 2;
			ctx.beginPath();
			ctx.arc(Math.cos(a) * r * k, Math.sin(a) * r * k, 0.018, 0, Math.PI * 2);
			ctx.fill();
		}
	});
	// Chimney
	ctx.fillStyle = rgba('1E1E1E', 1);
	ctx.beginPath();
	ctx.arc(-r * 0.3, -r * 0.25, r * 0.2, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba('4A4A4A', 1);
	ctx.lineWidth = 0.03;
	ctx.stroke();
	// Pressure gauges on the front
	[ -0.2, 0.2 ].forEach((gx, n) => {
		const gy = r * 0.45;
		ctx.fillStyle = rgba('F0E6C8', 1);
		ctx.strokeStyle = rgba(BRASS, 1, 0.7);
		ctx.lineWidth = 0.02;
		ctx.beginPath();
		ctx.arc(gx, gy, 0.08, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
		ctx.strokeStyle = rgba(n === 0 ? '202020' : 'C02020', 1);
		ctx.lineWidth = 0.012;
		ctx.beginPath();
		ctx.moveTo(gx, gy);
		ctx.lineTo(gx + (n === 0 ? 0.05 : 0.04), gy - (n === 0 ? 0.03 : 0.05));
		ctx.stroke();
	});
};

const drawWorkbench = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	shadowBox(ctx, w, h, 0.03);
	lengthwise(ctx, w, h, (w, h) => {
		const x = (-w / 2) + inset;
		const y = (-h / 2) + inset;
		const bw = w - (inset * 2);
		const bh = h - (inset * 2);
		woodBox(ctx, x, y, bw, bh, color, 0.03, false, rnd);
		// A vice on the front edge
		ctx.fillStyle = rgba('5A5A5A', 1);
		ctx.fillRect(x + bw - 0.34, y + bh - 0.16, 0.24, 0.2);
		ctx.fillStyle = rgba('8A8A8A', 1);
		ctx.fillRect(x + bw - 0.3, y + bh - 0.04, 0.16, 0.06);
		// A hammer
		ctx.save();
		ctx.translate(x + 0.35, y + (bh * 0.55));
		ctx.rotate(-0.5 + (rnd() * 0.4));
		ctx.fillStyle = rgba('A07040', 1);
		ctx.fillRect(-0.18, -0.02, 0.3, 0.04);
		ctx.fillStyle = rgba('4A4A4A', 1);
		ctx.fillRect(0.1, -0.07, 0.06, 0.14);
		ctx.restore();
		// Parts: a gear, a coil spring and some bolts
		gear(ctx, x + (bw * 0.5), y + (bh * 0.35), 0.13, 8, rnd(), BRASS);
		ctx.strokeStyle = rgba(COPPER, 1);
		ctx.lineWidth = 0.012;
		ctx.beginPath();
		for (let t = 0; t <= 40; ++t) {
			const a = t * 0.6;
			ctx.lineTo(x + (bw * 0.68) + (t * 0.004) + (Math.cos(a) * 0.035), y + (bh * 0.6) + (Math.sin(a) * 0.035));
		}
		ctx.stroke();
		ctx.fillStyle = rgba('7A7A7A', 1);
		for (let n = 0; n < 5; ++n) {
			ctx.beginPath();
			ctx.arc(x + 0.15 + (rnd() * (bw - 0.6)), y + 0.12 + (rnd() * (bh - 0.24)), 0.018, 0, Math.PI * 2);
			ctx.fill();
		}
	});
};

const drawAlchemyTable = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	shadowBox(ctx, w, h, 0.03);
	lengthwise(ctx, w, h, (w, h) => {
		const x = (-w / 2) + inset;
		const y = (-h / 2) + inset;
		const bw = w - (inset * 2);
		const bh = h - (inset * 2);
		woodBox(ctx, x, y, bw, bh, '4A3020', 0.03, false, rnd);
		const liquids = [ color, 'E05050', '5080E0', color, 'E0C040' ];
		const flask = (cx: number, cy: number, r: number, liquid: string) => {
			ctx.fillStyle = 'rgba(220, 235, 240, 0.35)';
			ctx.beginPath();
			ctx.arc(cx, cy, r, 0, Math.PI * 2);
			ctx.fill();
			const g = ctx.createRadialGradient(cx - (r * 0.3), cy - (r * 0.3), 0, cx, cy, r * 0.8);
			g.addColorStop(0, rgba(liquid, 1, 1.4));
			g.addColorStop(1, rgba(liquid, 1, 0.8));
			ctx.fillStyle = g;
			ctx.beginPath();
			ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
			ctx.fill();
			ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
			ctx.lineWidth = 0.01;
			ctx.beginPath();
			ctx.arc(cx, cy, r, Math.PI * 1.1, Math.PI * 1.5);
			ctx.stroke();
		};
		// A retort over a burner
		const rx = x + (bw * 0.25);
		const ry = y + (bh * 0.5);
		const burner = ctx.createRadialGradient(rx, ry, 0, rx, ry, 0.2);
		burner.addColorStop(0, 'rgba(255, 170, 60, 0.7)');
		burner.addColorStop(1, 'rgba(255, 170, 60, 0)');
		ctx.fillStyle = burner;
		ctx.beginPath();
		ctx.arc(rx, ry, 0.2, 0, Math.PI * 2);
		ctx.fill();
		ctx.strokeStyle = 'rgba(220, 235, 240, 0.6)';
		ctx.lineWidth = 0.025;
		ctx.beginPath();
		ctx.moveTo(rx, ry);
		ctx.quadraticCurveTo(rx + 0.2, ry - 0.2, rx + 0.4, ry - 0.05);
		ctx.stroke();
		flask(rx, ry, 0.13, liquids[0]);
		// Flasks and a rack of test tubes
		flask(x + (bw * 0.62), y + (bh * 0.6), 0.09, liquids[1 + Math.floor(rnd() * 3)]);
		flask(x + (bw * 0.8), y + (bh * 0.35), 0.07, liquids[1 + Math.floor(rnd() * 4)]);
		ctx.fillStyle = rgba('6A4A2A', 1);
		ctx.fillRect(x + (bw * 0.55), y + 0.06, bw * 0.38, 0.1);
		for (let n = 0; n < 5; ++n) {
			ctx.fillStyle = rgba(liquids[Math.floor(rnd() * liquids.length)], 1, 1.1);
			ctx.beginPath();
			ctx.arc(x + (bw * 0.58) + (n * bw * 0.075), y + 0.11, 0.025, 0, Math.PI * 2);
			ctx.fill();
		}
	});
};

const drawOrrery = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const r = (Math.min(w, h) / 2) - 0.06;
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.arc(0.04, 0.05, r, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = rgba('3A2414', 1);
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba(color, 1, 0.8);
	ctx.lineWidth = 0.025;
	ctx.stroke();
	const planets = [ 'B0B0B0', 'E0B070', '4080D0', 'C05030', 'D0A060' ];
	[ 0.3, 0.45, 0.6, 0.75, 0.88 ].forEach((k, n) => {
		ctx.strokeStyle = rgba(color, 0.9, 1);
		ctx.lineWidth = 0.012;
		ctx.beginPath();
		ctx.arc(0, 0, r * k, 0, Math.PI * 2);
		ctx.stroke();
		const a = rnd() * Math.PI * 2;
		const px = Math.cos(a) * r * k;
		const py = Math.sin(a) * r * k;
		ctx.strokeStyle = rgba(color, 1, 1.2);
		ctx.lineWidth = 0.014;
		ctx.beginPath();
		ctx.moveTo(0, 0);
		ctx.lineTo(px, py);
		ctx.stroke();
		const pr = 0.035 + ((n % 3) * 0.012);
		const g = ctx.createRadialGradient(px - (pr * 0.4), py - (pr * 0.4), 0, px, py, pr);
		g.addColorStop(0, rgba(planets[n], 1, 1.4));
		g.addColorStop(1, rgba(planets[n], 1, 0.7));
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.arc(px, py, pr, 0, Math.PI * 2);
		ctx.fill();
	});
	const sun = ctx.createRadialGradient(-0.02, -0.02, 0, 0, 0, r * 0.16);
	sun.addColorStop(0, 'rgba(255, 250, 220, 1)');
	sun.addColorStop(1, rgba('E0A020', 1));
	ctx.fillStyle = sun;
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
	ctx.fill();
};

const drawPipe = (ctx: Ctx, w: number, h: number, color: string) => {
	lengthwise(ctx, w, h, (w, h) => {
		const t = Math.min(0.42, h * 0.42);
		ctx.fillStyle = SHADOW;
		ctx.fillRect((-w / 2) + 0.04, (-t / 2) + 0.05, w - 0.04, t);
		const g = ctx.createLinearGradient(0, -t / 2, 0, t / 2);
		g.addColorStop(0, rgba(color, 1, 0.8));
		g.addColorStop(0.3, rgba(color, 1, 1.45));
		g.addColorStop(1, rgba(color, 1, 0.55));
		ctx.fillStyle = g;
		ctx.fillRect(-w / 2, -t / 2, w, t);
		// Flanged joints, one per square
		for (let fx = -w / 2; fx <= (w / 2) + 0.001; fx += 1) {
			const x = Math.min(Math.max(fx, (-w / 2) + 0.04), (w / 2) - 0.04);
			ctx.fillStyle = rgba(color, 1, 0.7);
			ctx.fillRect(x - 0.04, (-t / 2) - 0.05, 0.08, t + 0.1);
			ctx.fillStyle = rgba(color, 1, 1.5);
			[ (-t / 2) - 0.02, (t / 2) + 0.02 ].forEach(by => {
				ctx.beginPath();
				ctx.arc(x, by, 0.015, 0, Math.PI * 2);
				ctx.fill();
			});
		}
	});
};

// #endregion

// #region Victorian

const drawSofa = (ctx: Ctx, w: number, h: number, color: string) => {
	shadowBox(ctx, w, h, 0.1);
	lengthwise(ctx, w, h, (w, h) => {
		const x = (-w / 2) + inset;
		const y = (-h / 2) + inset;
		const bw = w - (inset * 2);
		const bh = h - (inset * 2);
		const leather = (lx: number, ly: number, lw: number, lh: number, radius: number, factor: number) => {
			const g = ctx.createLinearGradient(lx, ly, lx + lw, ly + lh);
			g.addColorStop(0, rgba(color, 1, factor * 1.3));
			g.addColorStop(1, rgba(color, 1, factor * 0.8));
			ctx.fillStyle = g;
			ctx.beginPath();
			ctx.roundRect(lx, ly, lw, lh, radius);
			ctx.fill();
			ctx.strokeStyle = rgba(color, 1, 0.45);
			ctx.lineWidth = 0.012;
			ctx.stroke();
		};
		const arm = 0.2;
		const back = bh * 0.32;
		leather(x, y, bw, back, 0.08, 0.9);
		leather(x, y, arm, bh, 0.08, 0.95);
		leather(x + bw - arm, y, arm, bh, 0.08, 0.95);
		// Button tufting on the back
		ctx.fillStyle = rgba(color, 1, 0.5);
		for (let bx = x + arm + 0.1; bx < x + bw - arm - 0.05; bx += 0.14) {
			[ 0.35, 0.7 ].forEach((k, row) => {
				ctx.beginPath();
				ctx.arc(bx + (row * 0.07), y + (back * k), 0.014, 0, Math.PI * 2);
				ctx.fill();
			});
		}
		// Seat cushions
		const seats = Math.max(1, Math.round((bw - (arm * 2)) / 0.6));
		const sw = (bw - (arm * 2)) / seats;
		for (let n = 0; n < seats; ++n) {
			leather(x + arm + (n * sw) + 0.01, y + back + 0.01, sw - 0.02, bh - back - 0.02, 0.06, 1.05);
		}
	});
};

const drawFireplace = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	lengthwise(ctx, w, h, (w, h) => {
		const x = (-w / 2) + inset;
		const y = (-h / 2) + inset;
		const bw = w - (inset * 2);
		const bh = h - (inset * 2);
		// Warm light spilling onto the floor in front
		const glow = ctx.createRadialGradient(0, y + bh, 0, 0, y + bh, bw * 0.6);
		glow.addColorStop(0, 'rgba(255, 140, 40, 0.45)');
		glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
		ctx.fillStyle = glow;
		ctx.beginPath();
		ctx.arc(0, y + bh, bw * 0.6, Math.PI, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = SHADOW;
		ctx.fillRect(x + 0.04, y + 0.05, bw, bh * 0.75);
		// The stone surround, in blocks
		ctx.fillStyle = rgba(color, 1, 1);
		ctx.fillRect(x, y, bw, bh * 0.75);
		ctx.strokeStyle = rgba(color, 1, 0.6);
		ctx.lineWidth = 0.012;
		ctx.strokeRect(x, y, bw, bh * 0.75);
		for (let row = 0; row < 3; ++row) {
			const ry = y + ((row * bh * 0.75) / 3);
			ctx.beginPath();
			ctx.moveTo(x, ry);
			ctx.lineTo(x + bw, ry);
			ctx.stroke();
			for (let bx = x + ((row % 2) * 0.15) + 0.3; bx < x + bw; bx += 0.3) {
				ctx.beginPath();
				ctx.moveTo(bx, ry);
				ctx.lineTo(bx, ry + ((bh * 0.75) / 3));
				ctx.stroke();
			}
		}
		// Hearth slab
		ctx.fillStyle = rgba(color, 1, 0.8);
		ctx.fillRect(x + (bw * 0.12), y + (bh * 0.75), bw * 0.76, bh * 0.25);
		// The firebox and the fire in it
		const fx = x + (bw * 0.25);
		const fw = bw * 0.5;
		const fy = y + (bh * 0.25);
		const fh = bh * 0.5;
		ctx.fillStyle = rgba('1A1410', 1);
		ctx.fillRect(fx, fy, fw, fh);
		const fire = ctx.createRadialGradient(0, fy + (fh * 0.6), 0, 0, fy + (fh * 0.6), fw * 0.45);
		fire.addColorStop(0, 'rgba(255, 240, 160, 1)');
		fire.addColorStop(0.45, 'rgba(255, 150, 30, 1)');
		fire.addColorStop(1, 'rgba(160, 40, 10, 0)');
		ctx.fillStyle = fire;
		ctx.beginPath();
		for (let n = 0; n <= 14; ++n) {
			const a = (n / 14) * Math.PI * 2;
			const rad = fw * 0.4 * (0.6 + (rnd() * 0.4));
			ctx.lineTo(Math.cos(a) * rad, fy + (fh * 0.6) + (Math.sin(a) * rad * 0.5));
		}
		ctx.closePath();
		ctx.fill();
	});
};

const drawGrandfatherClock = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const cw = Math.min(w, h) * 0.78;
	const ch = Math.min(w, h) * 0.62;
	const x = -cw / 2;
	const y = (-h / 2) + inset;
	ctx.fillStyle = SHADOW;
	ctx.fillRect(x + 0.03, y + 0.04, cw, ch);
	woodBox(ctx, x, y, cw, ch, color, 0.03, false, rnd);
	// The face
	const r = ch * 0.36;
	const cy = y + (ch / 2);
	ctx.fillStyle = rgba('F0E6C8', 1);
	ctx.strokeStyle = rgba(BRASS, 1);
	ctx.lineWidth = 0.025;
	ctx.beginPath();
	ctx.arc(0, cy, r, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();
	ctx.strokeStyle = rgba('3A3A3A', 1);
	ctx.lineWidth = 0.008;
	for (let n = 0; n < 12; ++n) {
		const a = (n * Math.PI) / 6;
		ctx.beginPath();
		ctx.moveTo(Math.cos(a) * r * 0.75, cy + (Math.sin(a) * r * 0.75));
		ctx.lineTo(Math.cos(a) * r * 0.9, cy + (Math.sin(a) * r * 0.9));
		ctx.stroke();
	}
	ctx.lineWidth = 0.014;
	const hour = rnd() * Math.PI * 2;
	const minute = rnd() * Math.PI * 2;
	[ [ hour, 0.45 ], [ minute, 0.7 ] ].forEach(([ a, k ]) => {
		ctx.beginPath();
		ctx.moveTo(0, cy);
		ctx.lineTo(Math.cos(a) * r * k, cy + (Math.sin(a) * r * k));
		ctx.stroke();
	});
};

const drawPiano = (ctx: Ctx, w: number, h: number, color: string) => {
	const sx = (w / 2) - inset;
	const sy = (h / 2) - inset;
	const front = sy * 0.62;
	// Body: straight on the left, curving in on the right to the tail
	const body = () => {
		ctx.beginPath();
		ctx.moveTo(-sx, front);
		ctx.lineTo(sx, front);
		ctx.bezierCurveTo(sx, -sy * 0.1, sx * 0.25, -sy * 0.2, sx * 0.1, -sy * 0.7);
		ctx.quadraticCurveTo(0, -sy, -sx * 0.5, -sy);
		ctx.lineTo(-sx, -sy);
		ctx.closePath();
	};
	ctx.save();
	ctx.translate(0.04, 0.05);
	body();
	ctx.fillStyle = SHADOW;
	ctx.fill();
	ctx.restore();
	body();
	const g = ctx.createLinearGradient(-sx, -sy, sx, sy);
	g.addColorStop(0, rgba(color, 1, 2.2));
	g.addColorStop(0.5, rgba(color, 1, 1));
	g.addColorStop(1, rgba(color, 1, 0.8));
	ctx.fillStyle = g;
	ctx.fill();
	ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
	ctx.lineWidth = 0.012;
	ctx.stroke();
	// The open lid's edge
	ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
	ctx.beginPath();
	ctx.moveTo(-sx + 0.08, front - 0.08);
	ctx.lineTo(sx * 0.1, -sy * 0.62);
	ctx.stroke();
	// Keyboard
	const kh = sy - front;
	ctx.fillStyle = rgba('F4F0E6', 1);
	ctx.fillRect(-sx + 0.06, front, (sx * 2) - 0.12, kh);
	ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
	ctx.lineWidth = 0.004;
	const keyW = 0.05;
	let n = 0;
	for (let kx = -sx + 0.06; kx < sx - 0.06 - keyW; kx += keyW, ++n) {
		ctx.beginPath();
		ctx.moveTo(kx + keyW, front);
		ctx.lineTo(kx + keyW, front + kh);
		ctx.stroke();
		if ([ 0, 1, 3, 4, 5 ].includes(n % 7)) {
			ctx.fillStyle = rgba('141414', 1);
			ctx.fillRect(kx + (keyW * 0.7), front, keyW * 0.6, kh * 0.6);
		}
	}
};

// #endregion

// #region Tactical, camp, grim, grand, working and nautical pieces

const IRON = '3A3A3E';

// Steps running from the front (bottom) up to the back (top); darker towards the bottom
const drawStairs = (ctx: Ctx, w: number, h: number, color: string) => {
	const x = -w / 2;
	const y = -h / 2;
	const steps = Math.max(3, Math.round(h * 4));
	const step = h / steps;
	for (let n = 0; n < steps; ++n) {
		const f = 1.25 - ((n / steps) * 0.55);
		ctx.fillStyle = rgba(color, 1, f);
		ctx.fillRect(x, y + (n * step), w, step);
		ctx.fillStyle = rgba(color, 1, f * 1.25);
		ctx.fillRect(x, y + (n * step), w, step * 0.15);
		ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
		ctx.lineWidth = 0.01;
		ctx.beginPath();
		ctx.moveTo(x, y + ((n + 1) * step));
		ctx.lineTo(x + w, y + ((n + 1) * step));
		ctx.stroke();
	}
	// Side walls
	ctx.fillStyle = rgba(color, 1, 0.5);
	ctx.fillRect(x, y, 0.06, h);
	ctx.fillRect(x + w - 0.06, y, 0.06, h);
	// An arrow pointing up the stairs
	ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
	ctx.beginPath();
	ctx.moveTo(0, y + 0.12);
	ctx.lineTo(0.1, y + 0.28);
	ctx.lineTo(-0.1, y + 0.28);
	ctx.closePath();
	ctx.fill();
};

const drawLadder = (ctx: Ctx, w: number, h: number, color: string) => {
	lengthwise(ctx, h, w, (h, w) => {
		// Drawn with its rails running up the page
		const x = -w / 2;
		const y = -h / 2;
		ctx.fillStyle = SHADOW;
		ctx.fillRect(x + 0.22, y + 0.06, 0.08, h - 0.08);
		ctx.fillRect(x + w - 0.26, y + 0.06, 0.08, h - 0.08);
		ctx.fillStyle = rgba(color, 1, 0.9);
		for (let ry = y + 0.15; ry < y + h - 0.05; ry += 0.2) {
			ctx.fillRect(x + 0.2, ry, w - 0.4, 0.05);
		}
		ctx.fillStyle = rgba(color, 1, 1.1);
		ctx.fillRect(x + 0.18, y + 0.04, 0.07, h - 0.08);
		ctx.fillRect(x + w - 0.25, y + 0.04, 0.07, h - 0.08);
	});
};

const drawTent = (ctx: Ctx, w: number, h: number, color: string) => {
	const x = (-w / 2) + inset;
	const y = (-h / 2) + inset;
	const tw = w - (inset * 2);
	const th = h - (inset * 2);
	ctx.fillStyle = SHADOW;
	ctx.fillRect(x + 0.06, y + 0.08, tw, th);
	// Two slopes meeting at a ridge along the long axis
	const alongX = tw >= th;
	const halves = alongX ? [ [ x, y, tw, th / 2, 1.25 ], [ x, y + (th / 2), tw, th / 2, 0.8 ] ] : [ [ x, y, tw / 2, th, 1.25 ], [ x + (tw / 2), y, tw / 2, th, 0.8 ] ];
	halves.forEach(([ hx, hy, hw, hh, f ]) => {
		const g = alongX ? ctx.createLinearGradient(0, hy, 0, hy + hh) : ctx.createLinearGradient(hx, 0, hx + hw, 0);
		g.addColorStop(0, rgba(color, 1, f > 1 ? 1.05 : 0.95));
		g.addColorStop(1, rgba(color, 1, f > 1 ? 1.35 : 0.65));
		ctx.fillStyle = g;
		ctx.fillRect(hx, hy, hw, hh);
	});
	// Guy ropes out to pegs at the corners
	ctx.strokeStyle = rgba('C8B080', 0.9);
	ctx.lineWidth = 0.012;
	ctx.fillStyle = rgba('5A3A1E', 1);
	[ [ -1, -1 ], [ 1, -1 ], [ -1, 1 ], [ 1, 1 ] ].forEach(([ dx, dy ]) => {
		const cx = dx * ((w / 2) - 0.02);
		const cy = dy * ((h / 2) - 0.02);
		ctx.beginPath();
		ctx.moveTo(dx * tw * 0.35, dy * th * 0.35);
		ctx.lineTo(cx, cy);
		ctx.stroke();
		ctx.beginPath();
		ctx.arc(cx, cy, 0.025, 0, Math.PI * 2);
		ctx.fill();
	});
	ctx.strokeStyle = rgba(color, 1, 0.45);
	ctx.lineWidth = 0.02;
	ctx.strokeRect(x, y, tw, th);
	ctx.beginPath();
	if (alongX) {
		ctx.moveTo(x, 0);
		ctx.lineTo(x + tw, 0);
	} else {
		ctx.moveTo(0, y);
		ctx.lineTo(0, y + th);
	}
	ctx.stroke();
	// Seams and guy ropes
	ctx.strokeStyle = rgba(color, 0.5, 0.6);
	ctx.lineWidth = 0.01;
	for (let d = 0.5; d < (alongX ? tw : th); d += 0.5) {
		ctx.beginPath();
		if (alongX) {
			ctx.moveTo(x + d, y);
			ctx.lineTo(x + d, y + th);
		} else {
			ctx.moveTo(x, y + d);
			ctx.lineTo(x + tw, y + d);
		}
		ctx.stroke();
	}
	// The open flap at the front
	ctx.fillStyle = 'rgba(20, 14, 8, 0.85)';
	ctx.beginPath();
	if (alongX) {
		ctx.moveTo(x + tw, -th * 0.2);
		ctx.lineTo(x + tw - 0.25, 0);
		ctx.lineTo(x + tw, th * 0.2);
	} else {
		ctx.moveTo(-tw * 0.2, y + th);
		ctx.lineTo(0, y + th - 0.25);
		ctx.lineTo(tw * 0.2, y + th);
	}
	ctx.closePath();
	ctx.fill();
};

const drawCampfire = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const r = (Math.min(w, h) / 2) - 0.06;
	const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.3);
	glow.addColorStop(0, 'rgba(255, 150, 40, 0.5)');
	glow.addColorStop(1, 'rgba(255, 150, 40, 0)');
	ctx.fillStyle = glow;
	ctx.beginPath();
	ctx.arc(0, 0, r * 1.3, 0, Math.PI * 2);
	ctx.fill();
	// Ring of stones
	for (let n = 0; n < 9; ++n) {
		const a = (n / 9) * Math.PI * 2;
		ctx.fillStyle = rgba(color, 1, 0.8 + (rnd() * 0.4));
		ctx.beginPath();
		ctx.arc(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, r * 0.18, 0, Math.PI * 2);
		ctx.fill();
	}
	// Logs, crossed
	ctx.strokeStyle = rgba('5A3A1E', 1);
	ctx.lineWidth = r * 0.16;
	ctx.lineCap = 'round';
	for (let n = 0; n < 3; ++n) {
		const a = (n / 3) * Math.PI + (rnd() * 0.3);
		ctx.beginPath();
		ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
		ctx.lineTo(-Math.cos(a) * r * 0.55, -Math.sin(a) * r * 0.55);
		ctx.stroke();
	}
	ctx.lineCap = 'butt';
	const fire = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.5);
	fire.addColorStop(0, 'rgba(255, 240, 160, 1)');
	fire.addColorStop(0.5, 'rgba(255, 150, 30, 0.95)');
	fire.addColorStop(1, 'rgba(200, 50, 10, 0)');
	ctx.fillStyle = fire;
	ctx.beginPath();
	for (let n = 0; n <= 12; ++n) {
		const a = (n / 12) * Math.PI * 2;
		const rad = r * (0.3 + (rnd() * 0.25));
		ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
	}
	ctx.closePath();
	ctx.fill();
};

const wheel = (ctx: Ctx, x: number, y: number, w: number, h: number) => {
	ctx.fillStyle = rgba('2A1E14', 1);
	ctx.fillRect(x - (w / 2), y - (h / 2), w, h);
	ctx.fillStyle = rgba('6A6A6A', 1);
	ctx.fillRect(x - (w / 2), y - 0.015, w, 0.03);
};

const drawCart = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	lengthwise(ctx, w, h, (w, h) => {
		const bw = w - 0.45;
		const bh = h - 0.4;
		const x = (-w / 2) + 0.05;
		const y = -bh / 2;
		// Wheels either side, sticking out past the bed
		[ x + (bw * 0.28), x + (bw * 0.75) ].forEach(wx => {
			wheel(ctx, wx, y - 0.06, 0.36, 0.12);
			wheel(ctx, wx, y + bh + 0.06, 0.36, 0.12);
		});
		ctx.fillStyle = SHADOW;
		ctx.fillRect(x + 0.05, y + 0.06, bw, bh);
		woodBox(ctx, x, y, bw, bh, color, 0.03, true, rnd);
		ctx.strokeStyle = rgba(color, 1, 0.5);
		ctx.lineWidth = 0.05;
		ctx.strokeRect(x + 0.03, y + 0.03, bw - 0.06, bh - 0.06);
		// Shafts out of the front
		ctx.fillStyle = rgba(color, 1, 0.8);
		ctx.fillRect(x + bw, -bh * 0.3, 0.38, 0.05);
		ctx.fillRect(x + bw, (bh * 0.3) - 0.05, 0.38, 0.05);
		// A load of sacks
		for (let n = 0; n < 3; ++n) {
			ctx.fillStyle = rgba('C8B080', 1, 0.85 + (rnd() * 0.25));
			ctx.beginPath();
			ctx.ellipse(x + 0.25 + (n * bw * 0.28), (rnd() - 0.5) * bh * 0.3, 0.14, 0.1, rnd(), 0, Math.PI * 2);
			ctx.fill();
		}
	});
};

const drawMarketStall = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	shadowBox(ctx, w, h, 0.03);
	lengthwise(ctx, w, h, (w, h) => {
		const x = (-w / 2) + inset;
		const y = (-h / 2) + inset;
		const bw = w - (inset * 2);
		const bh = h - (inset * 2);
		// Wares on the counter at the front
		woodBox(ctx, x, y + (bh * 0.55), bw, bh * 0.45, '8A5A2B', 0.02, false, rnd);
		const wares = [ 'D04030', 'E0A030', '60A040', 'C8B080' ];
		for (let px = x + 0.1; px < x + bw - 0.08; px += 0.14) {
			ctx.fillStyle = rgba(wares[Math.floor(rnd() * wares.length)], 1);
			ctx.beginPath();
			ctx.arc(px, y + (bh * 0.75) + ((rnd() - 0.5) * 0.08), 0.045, 0, Math.PI * 2);
			ctx.fill();
		}
		// A striped awning over the back
		const stripes = Math.max(3, Math.round(bw / 0.2));
		for (let n = 0; n < stripes; ++n) {
			ctx.fillStyle = n % 2 === 0 ? rgba(color, 1) : rgba('F0EAD8', 1);
			ctx.fillRect(x + ((bw * n) / stripes), y, bw / stripes, bh * 0.55);
		}
		ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
		ctx.fillRect(x, y + (bh * 0.45), bw, bh * 0.1);
		ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
		ctx.lineWidth = 0.012;
		ctx.strokeRect(x, y, bw, bh * 0.55);
	});
};

const drawGravestone = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const gw = Math.min(w, h) * 0.6;
	const gh = Math.min(w, h) * 0.28;
	const y = (-h / 2) + 0.12;
	// The grave in front of the stone
	ctx.fillStyle = 'rgba(70, 55, 40, 0.45)';
	ctx.beginPath();
	ctx.roundRect(-gw * 0.42, y + gh + 0.02, gw * 0.84, (h / 2) - y - gh - 0.06, 0.08);
	ctx.fill();
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.roundRect((-gw / 2) + 0.03, y + 0.04, gw, gh, [ gw / 2, gw / 2, 0.02, 0.02 ]);
	ctx.fill();
	const g = ctx.createLinearGradient(-gw / 2, y, gw / 2, y + gh);
	g.addColorStop(0, rgba(color, 1, 1.25));
	g.addColorStop(1, rgba(color, 1, 0.75));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.roundRect(-gw / 2, y, gw, gh, [ gw / 2, gw / 2, 0.02, 0.02 ]);
	ctx.fill();
	ctx.strokeStyle = rgba(color, 1, 0.45);
	ctx.lineWidth = 0.015;
	ctx.stroke();
	// Lichen
	ctx.fillStyle = rgba('7A8A4A', 0.5);
	ctx.beginPath();
	ctx.arc((rnd() - 0.5) * gw * 0.6, y + (gh * 0.6), 0.04, 0, Math.PI * 2);
	ctx.fill();
};

const coffinPath = (ctx: Ctx, w: number, h: number) => {
	// Head at the top: wide at the shoulders, tapering to the feet
	ctx.beginPath();
	ctx.moveTo(-w * 0.32, -h / 2);
	ctx.lineTo(w * 0.32, -h / 2);
	ctx.lineTo(w / 2, -h * 0.28);
	ctx.lineTo(w * 0.3, h / 2);
	ctx.lineTo(-w * 0.3, h / 2);
	ctx.lineTo(-w / 2, -h * 0.28);
	ctx.closePath();
};

const drawCoffin = (ctx: Ctx, w: number, h: number, color: string) => {
	lengthwise(ctx, h, w, (h, w) => {
		const cw = w - 0.3;
		const ch = h - 0.16;
		ctx.save();
		ctx.translate(0.04, 0.05);
		coffinPath(ctx, cw, ch);
		ctx.fillStyle = SHADOW;
		ctx.fill();
		ctx.restore();
		coffinPath(ctx, cw, ch);
		const g = ctx.createLinearGradient(-cw / 2, 0, cw / 2, 0);
		g.addColorStop(0, rgba(color, 1, 1.2));
		g.addColorStop(1, rgba(color, 1, 0.7));
		ctx.fillStyle = g;
		ctx.fill();
		ctx.strokeStyle = rgba(color, 1, 0.4);
		ctx.lineWidth = 0.02;
		ctx.stroke();
		ctx.save();
		ctx.scale(0.8, 0.88);
		coffinPath(ctx, cw, ch);
		ctx.strokeStyle = rgba(color, 0.7, 0.55);
		ctx.lineWidth = 0.012;
		ctx.stroke();
		ctx.restore();
		// A cross on the lid
		ctx.fillStyle = rgba('C8A050', 1);
		ctx.fillRect(-0.02, -ch * 0.3, 0.04, ch * 0.32);
		ctx.fillRect(-0.08, -ch * 0.22, 0.16, 0.04);
	});
};

const drawSarcophagus = (ctx: Ctx, w: number, h: number, color: string) => {
	shadowBox(ctx, w, h, 0.04);
	lengthwise(ctx, h, w, (h, w) => {
		const x = (-w / 2) + inset + 0.04;
		const y = (-h / 2) + inset;
		const bw = w - (inset * 2) - 0.08;
		const bh = h - (inset * 2);
		const g = ctx.createLinearGradient(x, y, x + bw, y + bh);
		g.addColorStop(0, rgba(color, 1, 1.25));
		g.addColorStop(1, rgba(color, 1, 0.75));
		ctx.fillStyle = g;
		ctx.fillRect(x, y, bw, bh);
		ctx.strokeStyle = rgba(color, 1, 0.45);
		ctx.lineWidth = 0.02;
		ctx.strokeRect(x, y, bw, bh);
		// The carved figure on the lid: head, body and folded hands
		ctx.fillStyle = rgba(color, 1, 1.4);
		ctx.beginPath();
		ctx.arc(0, y + 0.22, bw * 0.16, 0, Math.PI * 2);
		ctx.fill();
		ctx.beginPath();
		ctx.ellipse(0, y + (bh * 0.58), bw * 0.24, bh * 0.32, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.strokeStyle = rgba(color, 0.8, 0.6);
		ctx.lineWidth = 0.012;
		ctx.stroke();
		ctx.beginPath();
		ctx.moveTo(-bw * 0.08, y + (bh * 0.45));
		ctx.lineTo(0, y + (bh * 0.4));
		ctx.lineTo(bw * 0.08, y + (bh * 0.45));
		ctx.stroke();
	});
};

const drawCage = (ctx: Ctx, w: number, h: number, color: string) => {
	const x = (-w / 2) + inset + 0.04;
	const y = (-h / 2) + inset + 0.04;
	const cw = w - (inset * 2) - 0.08;
	const ch = h - (inset * 2) - 0.08;
	ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
	ctx.fillRect(x, y, cw, ch);
	ctx.strokeStyle = rgba(color, 1, 0.9);
	ctx.lineWidth = 0.025;
	for (let d = 0; d <= cw + 0.001; d += cw / Math.max(3, Math.round(cw / 0.15))) {
		ctx.beginPath();
		ctx.moveTo(x + d, y);
		ctx.lineTo(x + d, y + ch);
		ctx.stroke();
	}
	for (let d = 0; d <= ch + 0.001; d += ch / Math.max(3, Math.round(ch / 0.15))) {
		ctx.beginPath();
		ctx.moveTo(x, y + d);
		ctx.lineTo(x + cw, y + d);
		ctx.stroke();
	}
	ctx.lineWidth = 0.05;
	ctx.strokeStyle = rgba(color, 1, 0.6);
	ctx.strokeRect(x, y, cw, ch);
	// A ring on top to hang it from
	ctx.strokeStyle = rgba(color, 1, 1.3);
	ctx.lineWidth = 0.025;
	ctx.beginPath();
	ctx.arc(0, 0, 0.08, 0, Math.PI * 2);
	ctx.stroke();
};

const drawGallows = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	shadowBox(ctx, w, h, 0.03);
	const x = (-w / 2) + inset;
	const y = (-h / 2) + inset;
	const bw = w - (inset * 2);
	const bh = h - (inset * 2);
	woodBox(ctx, x, y, bw, bh, color, 0.03, false, rnd);
	// The trapdoor
	ctx.fillStyle = rgba(color, 1, 0.55);
	ctx.fillRect(-0.25, -0.05, 0.5, 0.4);
	ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
	ctx.lineWidth = 0.015;
	ctx.strokeRect(-0.25, -0.05, 0.5, 0.4);
	ctx.beginPath();
	ctx.moveTo(0, -0.05);
	ctx.lineTo(0, 0.35);
	ctx.stroke();
	// The post at the back and the beam reaching over the trapdoor
	ctx.fillStyle = rgba(color, 1, 0.7);
	ctx.fillRect(-0.09, y + 0.05, 0.18, 0.18);
	ctx.fillRect(-0.05, y + 0.1, 0.1, 0.4 + (-y - 0.35));
	// Noose
	ctx.strokeStyle = rgba('C8B080', 1);
	ctx.lineWidth = 0.02;
	ctx.beginPath();
	ctx.arc(0, 0.15, 0.06, 0, Math.PI * 2);
	ctx.stroke();
	// Steps at the front
	for (let n = 0; n < 3; ++n) {
		ctx.fillStyle = rgba(color, 1, 1.15 - (n * 0.1));
		ctx.fillRect(x + bw - 0.3, y + bh - 0.1 - (n * 0.1), 0.25, 0.08);
	}
};

const drawThrone = (ctx: Ctx, w: number, h: number, color: string) => {
	const s = Math.min(w, h);
	const tw = s * 0.82;
	const th = s * 0.82;
	ctx.fillStyle = SHADOW;
	ctx.fillRect((-tw / 2) + 0.04, (-th / 2) + 0.05, tw, th);
	// High back, with a gilded crest
	const back = ctx.createLinearGradient(-tw / 2, -th / 2, tw / 2, -th / 2 + 0.2);
	back.addColorStop(0, rgba('D8B050', 1, 1.2));
	back.addColorStop(1, rgba('D8B050', 1, 0.7));
	ctx.fillStyle = back;
	ctx.beginPath();
	ctx.moveTo(-tw / 2, -th / 2 + 0.22);
	ctx.lineTo(-tw / 2, -th / 2 + 0.06);
	ctx.lineTo(0, -th / 2 - 0.02);
	ctx.lineTo(tw / 2, -th / 2 + 0.06);
	ctx.lineTo(tw / 2, -th / 2 + 0.22);
	ctx.closePath();
	ctx.fill();
	// Arms
	ctx.fillStyle = rgba('B89040', 1);
	ctx.fillRect(-tw / 2, -th / 2 + 0.2, 0.12, th - 0.2);
	ctx.fillRect((tw / 2) - 0.12, -th / 2 + 0.2, 0.12, th - 0.2);
	// The cushion
	const seat = ctx.createRadialGradient(-0.05, 0, 0, 0, 0.06, tw * 0.4);
	seat.addColorStop(0, rgba(color, 1, 1.35));
	seat.addColorStop(1, rgba(color, 1, 0.75));
	ctx.fillStyle = seat;
	ctx.beginPath();
	ctx.roundRect((-tw / 2) + 0.13, -th / 2 + 0.22, tw - 0.26, th - 0.24, 0.05);
	ctx.fill();
	ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
	ctx.lineWidth = 0.012;
	ctx.strokeRect(-tw / 2, -th / 2 + 0.06, tw, th - 0.06);
	ctx.fillStyle = rgba('C02030', 1);
	ctx.beginPath();
	ctx.arc(0, -th / 2 + 0.1, 0.035, 0, Math.PI * 2);
	ctx.fill();
};

// A banner on a pole by the wall, the cloth hanging forward
const drawBanner = (ctx: Ctx, w: number, h: number, color: string) => {
	const bw = Math.min(w, 1) * 0.55;
	const y = (-h / 2) + 0.1;
	ctx.fillStyle = SHADOW;
	ctx.fillRect((-bw / 2) + 0.04, y + 0.05, bw, 0.6);
	const g = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
	g.addColorStop(0, rgba(color, 1, 0.7));
	g.addColorStop(0.5, rgba(color, 1, 1.2));
	g.addColorStop(1, rgba(color, 1, 0.7));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.moveTo(-bw / 2, y);
	ctx.lineTo(bw / 2, y);
	ctx.lineTo(bw / 2, y + 0.6);
	ctx.lineTo(0, y + 0.48);
	ctx.lineTo(-bw / 2, y + 0.6);
	ctx.closePath();
	ctx.fill();
	ctx.strokeStyle = rgba('D8B050', 1);
	ctx.lineWidth = 0.02;
	ctx.stroke();
	// A device on the cloth
	ctx.fillStyle = rgba('D8B050', 1);
	ctx.beginPath();
	ctx.arc(0, y + 0.24, 0.07, 0, Math.PI * 2);
	ctx.fill();
	// The crossbar
	ctx.fillStyle = rgba('5A3A1E', 1);
	ctx.fillRect((-bw / 2) - 0.06, y - 0.04, bw + 0.12, 0.06);
	ctx.fillStyle = rgba('D8B050', 1);
	[ (-bw / 2) - 0.06, (bw / 2) + 0.06 ].forEach(px => {
		ctx.beginPath();
		ctx.arc(px, y - 0.01, 0.035, 0, Math.PI * 2);
		ctx.fill();
	});
};

const drawWeaponRack = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	shadowBox(ctx, w, h * 0.6, 0.02);
	lengthwise(ctx, w, h, (w, h) => {
		const x = (-w / 2) + inset;
		const y = (-h / 2) + inset;
		const bw = w - (inset * 2);
		woodBox(ctx, x, y, bw, 0.16, color, 0.02, false, rnd);
		// Weapons leaning forward out of the rack
		let px = x + 0.15;
		while (px < x + bw - 0.1) {
			const kind = Math.floor(rnd() * 3);
			ctx.save();
			ctx.translate(px, y + 0.08);
			ctx.rotate((rnd() - 0.5) * 0.2);
			if (kind === 0) {
				// Spear
				ctx.fillStyle = rgba('8A5A2B', 1);
				ctx.fillRect(-0.015, 0, 0.03, h * 0.55);
				ctx.fillStyle = rgba('B0B0B8', 1);
				ctx.beginPath();
				ctx.moveTo(-0.04, h * 0.55);
				ctx.lineTo(0, h * 0.72);
				ctx.lineTo(0.04, h * 0.55);
				ctx.closePath();
				ctx.fill();
			} else if (kind === 1) {
				// Sword
				ctx.fillStyle = rgba('C8C8D0', 1);
				ctx.fillRect(-0.02, 0.08, 0.04, h * 0.5);
				ctx.fillStyle = rgba('8A6A30', 1);
				ctx.fillRect(-0.07, 0.06, 0.14, 0.03);
				ctx.fillRect(-0.015, 0, 0.03, 0.07);
			} else {
				// Axe
				ctx.fillStyle = rgba('8A5A2B', 1);
				ctx.fillRect(-0.015, 0, 0.03, h * 0.5);
				ctx.fillStyle = rgba('9A9AA2', 1);
				ctx.beginPath();
				ctx.moveTo(0.01, h * 0.35);
				ctx.quadraticCurveTo(0.14, h * 0.42, 0.01, h * 0.5);
				ctx.closePath();
				ctx.fill();
			}
			ctx.restore();
			px += 0.16;
		}
	});
};

const drawBarCounter = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	shadowBox(ctx, w, h, 0.03);
	lengthwise(ctx, w, h, (w, h) => {
		const x = (-w / 2) + inset;
		const y = (-h / 2) + inset;
		const bw = w - (inset * 2);
		const bh = h - (inset * 2);
		woodBox(ctx, x, y, bw, bh, color, 0.04, false, rnd);
		// A brass foot rail along the front
		ctx.strokeStyle = rgba('C8A050', 1);
		ctx.lineWidth = 0.03;
		ctx.beginPath();
		ctx.moveTo(x + 0.05, y + bh - 0.04);
		ctx.lineTo(x + bw - 0.05, y + bh - 0.04);
		ctx.stroke();
		// Tankards and a bottle or two
		for (let px = x + 0.2; px < x + bw - 0.15; px += 0.3 + (rnd() * 0.3)) {
			const py = y + (bh * (0.35 + (rnd() * 0.3)));
			if (rnd() > 0.3) {
				ctx.fillStyle = rgba('8A8A90', 1);
				ctx.beginPath();
				ctx.arc(px, py, 0.06, 0, Math.PI * 2);
				ctx.fill();
				ctx.fillStyle = rgba('F0E0B0', 1);
				ctx.beginPath();
				ctx.arc(px, py, 0.045, 0, Math.PI * 2);
				ctx.fill();
				ctx.fillStyle = rgba('8A8A90', 1);
				ctx.fillRect(px + 0.05, py - 0.015, 0.04, 0.03);
			} else {
				ctx.fillStyle = rgba('2A6A3A', 0.9);
				ctx.beginPath();
				ctx.arc(px, py, 0.045, 0, Math.PI * 2);
				ctx.fill();
				ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
				ctx.beginPath();
				ctx.arc(px - 0.012, py - 0.012, 0.012, 0, Math.PI * 2);
				ctx.fill();
			}
		}
	});
};

const drawWell = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const r = (Math.min(w, h) / 2) - 0.06;
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.arc(0.04, 0.05, r, 0, Math.PI * 2);
	ctx.fill();
	const stones = 12;
	for (let n = 0; n < stones; ++n) {
		const a0 = (n / stones) * Math.PI * 2;
		const a1 = ((n + 1) / stones) * Math.PI * 2;
		ctx.fillStyle = rgba(color, 1, 0.8 + (rnd() * 0.4));
		ctx.beginPath();
		ctx.arc(0, 0, r, a0 + 0.02, a1 - 0.02);
		ctx.arc(0, 0, r * 0.68, a1 - 0.02, a0 + 0.02, true);
		ctx.closePath();
		ctx.fill();
	}
	const water = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.66);
	water.addColorStop(0, rgba('0A1A22', 1));
	water.addColorStop(1, rgba('2A4A5A', 1));
	ctx.fillStyle = water;
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2);
	ctx.fill();
	// Winch beam and bucket
	ctx.fillStyle = rgba('6A4426', 1);
	ctx.fillRect(-r, -0.04, r * 2, 0.08);
	ctx.fillStyle = rgba('8A5A2B', 1);
	ctx.beginPath();
	ctx.arc(r * 0.25, 0.12, 0.07, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba('3A3A3A', 1);
	ctx.lineWidth = 0.015;
	ctx.stroke();
};

const drawAnvil = (ctx: Ctx, w: number, h: number, color: string) => {
	const s = Math.min(w, h);
	// The wooden block it stands on
	ctx.fillStyle = rgba('6A4426', 1);
	ctx.beginPath();
	ctx.arc(0, 0, s * 0.36, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba('3A2414', 1);
	ctx.lineWidth = 0.012;
	[ 0.25, 0.15 ].forEach(k => {
		ctx.beginPath();
		ctx.arc(0, 0, s * k, 0, Math.PI * 2);
		ctx.stroke();
	});
	// The anvil: a body with a horn to one side
	ctx.fillStyle = SHADOW;
	ctx.fillRect((-s * 0.25) + 0.03, (-s * 0.12) + 0.04, s * 0.5, s * 0.24);
	const g = ctx.createLinearGradient(0, -s * 0.12, 0, s * 0.12);
	g.addColorStop(0, rgba(color, 1, 1.8));
	g.addColorStop(1, rgba(color, 1, 0.9));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.moveTo(-s * 0.22, -s * 0.12);
	ctx.lineTo(s * 0.15, -s * 0.12);
	ctx.quadraticCurveTo(s * 0.3, -s * 0.08, s * 0.42, 0);
	ctx.quadraticCurveTo(s * 0.3, s * 0.08, s * 0.15, s * 0.12);
	ctx.lineTo(-s * 0.22, s * 0.12);
	ctx.closePath();
	ctx.fill();
	ctx.strokeStyle = rgba(color, 1, 0.5);
	ctx.lineWidth = 0.015;
	ctx.stroke();
	ctx.fillStyle = rgba(color, 1, 0.6);
	ctx.fillRect(-s * 0.16, -s * 0.04, s * 0.06, s * 0.06);
};

const drawCauldron = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const r = (Math.min(w, h) / 2) - 0.1;
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.arc(0.04, 0.05, r, 0, Math.PI * 2);
	ctx.fill();
	// Embers beneath
	const embers = ctx.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 1.25);
	embers.addColorStop(0, 'rgba(255, 120, 30, 0.5)');
	embers.addColorStop(1, 'rgba(255, 120, 30, 0)');
	ctx.fillStyle = embers;
	ctx.beginPath();
	ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
	ctx.fill();
	const pot = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
	pot.addColorStop(0, rgba(IRON, 1, 1.6));
	pot.addColorStop(1, rgba(IRON, 1, 0.6));
	ctx.fillStyle = pot;
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, Math.PI * 2);
	ctx.fill();
	// The brew, with bubbles
	const brew = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.78);
	brew.addColorStop(0, rgba(color, 1, 1.4));
	brew.addColorStop(1, rgba(color, 1, 0.7));
	ctx.fillStyle = brew;
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba(color, 0.9, 1.7);
	ctx.lineWidth = 0.012;
	for (let n = 0; n < 5; ++n) {
		const a = rnd() * Math.PI * 2;
		const d = rnd() * r * 0.55;
		ctx.beginPath();
		ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 0.02 + (rnd() * 0.03), 0, Math.PI * 2);
		ctx.stroke();
	}
	// Handles
	ctx.strokeStyle = rgba(IRON, 1, 1.2);
	ctx.lineWidth = 0.03;
	[ -1, 1 ].forEach(side => {
		ctx.beginPath();
		ctx.arc(side * r, 0, 0.06, side > 0 ? -Math.PI / 2 : Math.PI / 2, side > 0 ? Math.PI / 2 : Math.PI * 1.5);
		ctx.stroke();
	});
};

const drawHaystack = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const rx = (w / 2) - 0.08;
	const ry = (h / 2) - 0.08;
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.ellipse(0.05, 0.06, rx, ry, 0, 0, Math.PI * 2);
	ctx.fill();
	const g = ctx.createRadialGradient(-rx * 0.3, -ry * 0.3, 0, 0, 0, Math.max(rx, ry));
	g.addColorStop(0, rgba(color, 1, 1.3));
	g.addColorStop(1, rgba(color, 1, 0.7));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
	ctx.fill();
	// Loose straws, radiating out from the top
	ctx.lineWidth = 0.01;
	for (let n = 0; n < 70; ++n) {
		const a = rnd() * Math.PI * 2;
		const d = rnd();
		const x = Math.cos(a) * rx * d;
		const y = Math.sin(a) * ry * d;
		ctx.strokeStyle = rgba(color, 0.8, 0.7 + (rnd() * 0.7));
		ctx.beginPath();
		ctx.moveTo(x, y);
		ctx.lineTo(x + (Math.cos(a) * 0.1), y + (Math.sin(a) * 0.1));
		ctx.stroke();
	}
};

const drawMineCart = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	lengthwise(ctx, h, w, (h, w) => {
		// Wheels at the sides, a riveted iron tub full of ore
		const cw = w - 0.3;
		const ch = h - 0.2;
		[ -ch * 0.3, ch * 0.3 ].forEach(wy => {
			wheel(ctx, -cw / 2 - 0.03, wy, 0.08, 0.22);
			wheel(ctx, cw / 2 + 0.03, wy, 0.08, 0.22);
		});
		ctx.fillStyle = SHADOW;
		ctx.fillRect((-cw / 2) + 0.04, (-ch / 2) + 0.05, cw, ch);
		metalBox(ctx, -cw / 2, -ch / 2, cw, ch, color, 0.04);
		ctx.fillStyle = rgba('2A2622', 1);
		ctx.fillRect((-cw / 2) + 0.06, (-ch / 2) + 0.06, cw - 0.12, ch - 0.12);
		for (let n = 0; n < 12; ++n) {
			ctx.fillStyle = rgba(n % 4 === 0 ? 'C8A040' : '6A6460', 1, 0.8 + (rnd() * 0.4));
			ctx.beginPath();
			ctx.arc((rnd() - 0.5) * (cw - 0.2), (rnd() - 0.5) * (ch - 0.2), 0.04 + (rnd() * 0.04), 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.fillStyle = rgba(color, 1, 1.5);
		[ [ -1, -1 ], [ 1, -1 ], [ -1, 1 ], [ 1, 1 ] ].forEach(([ dx, dy ]) => {
			ctx.beginPath();
			ctx.arc(dx * ((cw / 2) - 0.03), dy * ((ch / 2) - 0.03), 0.015, 0, Math.PI * 2);
			ctx.fill();
		});
	});
};

const drawTreeStump = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const r = (Math.min(w, h) / 2) - 0.12;
	// Roots spreading out
	ctx.strokeStyle = rgba(color, 1, 0.7);
	ctx.lineCap = 'round';
	for (let n = 0; n < 5; ++n) {
		const a = ((n / 5) * Math.PI * 2) + (rnd() * 0.5);
		ctx.lineWidth = 0.06;
		ctx.beginPath();
		ctx.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
		ctx.lineTo(Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35);
		ctx.stroke();
	}
	ctx.lineCap = 'butt';
	ctx.fillStyle = rgba(color, 1, 0.75);
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = rgba('C8A878', 1);
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba('8A6A40', 0.8);
	ctx.lineWidth = 0.008;
	for (let k = 0.15; k < 0.8; k += 0.13) {
		ctx.beginPath();
		ctx.arc(0.01, 0.01, r * k, 0, Math.PI * 2);
		ctx.stroke();
	}
	ctx.strokeStyle = 'rgba(40, 24, 10, 0.6)';
	ctx.lineWidth = 0.01;
	ctx.beginPath();
	ctx.moveTo(0, 0);
	ctx.lineTo(r * 0.7, -r * 0.3);
	ctx.stroke();
};

const drawMast = (ctx: Ctx, w: number, h: number, color: string) => {
	const r = Math.min(w, h) * 0.22;
	// Rigging lines out to the corners
	ctx.strokeStyle = rgba('C8B080', 0.8);
	ctx.lineWidth = 0.012;
	[ [ -1, -1 ], [ 1, -1 ], [ -1, 1 ], [ 1, 1 ] ].forEach(([ dx, dy ]) => {
		ctx.beginPath();
		ctx.moveTo(0, 0);
		ctx.lineTo(dx * ((w / 2) - 0.04), dy * ((h / 2) - 0.04));
		ctx.stroke();
	});
	// The yard (spar) across, then the mast
	ctx.fillStyle = rgba(color, 1, 0.8);
	ctx.fillRect((-w / 2) + 0.06, -0.04, w - 0.12, 0.08);
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.arc(0.03, 0.04, r, 0, Math.PI * 2);
	ctx.fill();
	const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
	g.addColorStop(0, rgba(color, 1, 1.3));
	g.addColorStop(1, rgba(color, 1, 0.7));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba(color, 1, 0.45);
	ctx.lineWidth = 0.012;
	ctx.stroke();
};

// A ship's wheel, shown (as maps usually show it) as a spoked ring with handles, on a dark post
const drawShipsWheel = (ctx: Ctx, w: number, h: number, color: string) => {
	const r = Math.min(w, h) * 0.3;
	const outline = rgba(color, 1, 0.35);
	// Shadow and post
	ctx.fillStyle = SHADOW;
	ctx.beginPath();
	ctx.arc(0.03, 0.04, r * 1.3, 0, Math.PI * 2);
	ctx.fill();
	// Spokes, running out past the rim as handles
	ctx.lineCap = 'round';
	for (let i = 0; i < 8; ++i) {
		const a = (i / 8) * Math.PI * 2;
		ctx.strokeStyle = outline;
		ctx.lineWidth = r * 0.26;
		ctx.beginPath();
		ctx.moveTo(0, 0);
		ctx.lineTo(Math.cos(a) * r * 1.32, Math.sin(a) * r * 1.32);
		ctx.stroke();
		ctx.strokeStyle = rgba(color, 1, 1.35);
		ctx.lineWidth = r * 0.14;
		ctx.stroke();
	}
	// The rim
	ctx.strokeStyle = outline;
	ctx.lineWidth = r * 0.32;
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, Math.PI * 2);
	ctx.stroke();
	ctx.strokeStyle = rgba(color, 1, 1.2);
	ctx.lineWidth = r * 0.18;
	ctx.stroke();
	ctx.lineCap = 'butt';
	// The brass hub
	ctx.fillStyle = rgba(BRASS, 1);
	ctx.beginPath();
	ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = outline;
	ctx.lineWidth = 0.012;
	ctx.stroke();
};

// A heap of broken stone: a loose spill of small pieces round the edge, building up to big chunks in the middle
const drawRubblePile = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const rx = (w / 2) - 0.08;
	const ry = (h / 2) - 0.08;
	// The dusty footprint of the heap
	const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry));
	g.addColorStop(0, rgba(color, 0.55, 0.7));
	g.addColorStop(1, rgba(color, 0));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
	ctx.fill();
	// Chunks, from the outside in, so the big central ones sit on top
	const count = Math.round(14 * w * h);
	const chunks = Array.from({ length: count }, () => {
		const d = Math.sqrt(rnd());
		const a = rnd() * Math.PI * 2;
		return { x: Math.cos(a) * d * rx * 0.92, y: Math.sin(a) * d * ry * 0.92, d: d };
	}).sort((p, q) => q.d - p.d);
	chunks.forEach(chunk => {
		const size = (0.05 + ((1 - chunk.d) * 0.2)) * (0.7 + (rnd() * 0.6));
		const sides = 4 + Math.floor(rnd() * 3);
		const turn = rnd() * Math.PI;
		const points = Array.from({ length: sides }, (_, i) => {
			const a = turn + ((i / sides) * Math.PI * 2);
			const r = size * (0.65 + (rnd() * 0.5));
			return [ chunk.x + (Math.cos(a) * r), chunk.y + (Math.sin(a) * r) ];
		});
		const path = () => {
			ctx.beginPath();
			points.forEach(([ x, y ], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
			ctx.closePath();
		};
		ctx.save();
		ctx.translate(size * 0.25, size * 0.3);
		ctx.fillStyle = SHADOW;
		path();
		ctx.fill();
		ctx.restore();
		const tone = 0.75 + ((1 - chunk.d) * 0.35) + (rnd() * 0.25);
		const fill = ctx.createLinearGradient(chunk.x - size, chunk.y - size, chunk.x + size, chunk.y + size);
		fill.addColorStop(0, rgba(color, 1, tone * 1.2));
		fill.addColorStop(1, rgba(color, 1, tone * 0.75));
		ctx.fillStyle = fill;
		path();
		ctx.fill();
		ctx.strokeStyle = rgba(color, 0.9, 0.4);
		ctx.lineWidth = 0.01;
		ctx.stroke();
	});
	// A few dressed blocks show it was once a wall
	for (let n = 0; n < Math.round(w * h * 0.75); ++n) {
		const a = rnd() * Math.PI * 2;
		const d = rnd() * 0.6;
		ctx.save();
		ctx.translate(Math.cos(a) * d * rx, Math.sin(a) * d * ry);
		ctx.rotate((rnd() - 0.5) * 1.2);
		ctx.fillStyle = SHADOW;
		ctx.fillRect(-0.1, -0.05, 0.24, 0.14);
		ctx.fillStyle = rgba(color, 1, 1.15);
		ctx.fillRect(-0.12, -0.07, 0.24, 0.13);
		ctx.strokeStyle = rgba(color, 1, 0.45);
		ctx.lineWidth = 0.012;
		ctx.strokeRect(-0.12, -0.07, 0.24, 0.13);
		ctx.restore();
	}
};

// A tangle of splintered beams and planks with iron fittings; the colour is the material (wood by default, grey for metal)
const drawWreckage = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const rx = (w / 2) - 0.1;
	const ry = (h / 2) - 0.1;
	// Splinters and scraps on the ground
	ctx.strokeStyle = rgba(color, 0.8, 0.8);
	ctx.lineCap = 'round';
	for (let n = 0; n < Math.round(10 * w * h); ++n) {
		const x = (rnd() - 0.5) * 2 * rx;
		const y = (rnd() - 0.5) * 2 * ry;
		const a = rnd() * Math.PI;
		const l = 0.04 + (rnd() * 0.08);
		ctx.lineWidth = 0.015 + (rnd() * 0.015);
		ctx.beginPath();
		ctx.moveTo(x, y);
		ctx.lineTo(x + (Math.cos(a) * l), y + (Math.sin(a) * l));
		ctx.stroke();
	}
	ctx.lineCap = 'butt';
	// Broken boards, each with a jagged end, lying across each other; the first two are heavy beams
	// They lie roughly along the piece's long side, and stay inside its footprint
	const along = w >= h ? 0 : Math.PI / 2;
	const long = Math.max(rx, ry);
	const short = Math.min(rx, ry);
	const boards = Math.round(3 + (w * h * 0.9));
	for (let n = 0; n < boards; ++n) {
		const beam = n < 2;
		const angle = along + ((rnd() - 0.5) * (beam ? 0.7 : 1.5));
		const reach = Math.abs(Math.cos(angle - along)) > 0.6 ? long : short;
		const len = Math.min(reach * 1.7, reach * (beam ? 1.6 : 0.9 + (rnd() * 0.6)));
		const thick = beam ? 0.24 : 0.13 + (rnd() * 0.06);
		ctx.save();
		ctx.translate((rnd() - 0.5) * rx * 0.5, (rnd() - 0.5) * ry * 0.5);
		ctx.rotate(angle);
		const jag = Array.from({ length: 4 }, () => rnd() * 0.12);
		const outline = () => {
			ctx.beginPath();
			ctx.moveTo(-len / 2, -thick / 2);
			ctx.lineTo((len / 2) - jag[0], -thick / 2);
			ctx.lineTo((len / 2) + jag[1], -thick / 6);
			ctx.lineTo((len / 2) - jag[2], thick / 6);
			ctx.lineTo((len / 2) + jag[3] - 0.06, thick / 2);
			ctx.lineTo(-len / 2, thick / 2);
			ctx.closePath();
		};
		ctx.save();
		ctx.translate(0.035, 0.045);
		ctx.fillStyle = SHADOW;
		outline();
		ctx.fill();
		ctx.restore();
		const g = ctx.createLinearGradient(0, -thick / 2, 0, thick / 2);
		const tone = 0.85 + (rnd() * 0.35);
		g.addColorStop(0, rgba(color, 1, tone * 1.2));
		g.addColorStop(1, rgba(color, 1, tone * 0.75));
		ctx.fillStyle = g;
		outline();
		ctx.fill();
		ctx.strokeStyle = rgba(color, 1, 0.4);
		ctx.lineWidth = 0.012;
		ctx.stroke();
		// Grain, and a nail or bolt
		ctx.strokeStyle = rgba(color, 0.5, 0.6);
		ctx.lineWidth = 0.006;
		ctx.beginPath();
		ctx.moveTo(-len / 2, 0);
		ctx.lineTo((len / 2) - 0.08, 0);
		ctx.stroke();
		ctx.fillStyle = rgba(IRON, 1);
		ctx.beginPath();
		ctx.arc((-len / 2) + 0.06, 0, thick * 0.15, 0, Math.PI * 2);
		ctx.fill();
		ctx.restore();
	}
	// A bent iron strap over the top
	const sx = (rnd() - 0.5) * rx;
	const sy = (rnd() - 0.5) * ry;
	ctx.strokeStyle = rgba(IRON, 1, 1.1);
	ctx.lineWidth = 0.035;
	ctx.beginPath();
	ctx.moveTo(sx - 0.25, sy - 0.1);
	ctx.quadraticCurveTo(sx, sy + 0.2, sx + 0.3, sy - 0.05);
	ctx.stroke();
};

// A plank water trough, the colour being the water
const drawTrough = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	shadowBox(ctx, w, h, 0.04);
	lengthwise(ctx, w, h, (w, h) => {
		const x = (-w / 2) + inset;
		const y = (-h / 2) + inset + 0.08;
		const bw = w - (inset * 2);
		const bh = h - (inset * 2) - 0.16;
		woodBox(ctx, x, y, bw, bh, '7A5A3A', 0.03, true, rnd);
		const wx = x + 0.07;
		const wy = y + 0.07;
		const ww = bw - 0.14;
		const wh = bh - 0.14;
		const g = ctx.createLinearGradient(0, wy, 0, wy + wh);
		g.addColorStop(0, rgba(color, 1, 0.7));
		g.addColorStop(1, rgba(color, 1, 1.15));
		ctx.fillStyle = g;
		ctx.fillRect(wx, wy, ww, wh);
		ctx.strokeStyle = rgba('FFFFFF', 0.35);
		ctx.lineWidth = 0.01;
		for (let n = 0; n < 3; ++n) {
			const rx = wx + (rnd() * ww * 0.7);
			const ry = wy + (wh * (0.3 + (rnd() * 0.4)));
			ctx.beginPath();
			ctx.moveTo(rx, ry);
			ctx.quadraticCurveTo(rx + 0.06, ry - 0.02, rx + 0.12, ry);
			ctx.stroke();
		}
		// Iron bands at each end
		ctx.fillStyle = rgba(IRON, 1);
		ctx.fillRect(x + 0.04, y, 0.03, bh);
		ctx.fillRect(x + bw - 0.07, y, 0.03, bh);
	});
};

// A scarecrow seen from above: a straw hat on a cross-pole, with ragged sleeves hanging off the arms; the colour is the coat
const drawScarecrow = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const s = Math.min(w, h);
	// Shadow of the whole figure
	ctx.fillStyle = SHADOW;
	ctx.fillRect((-s * 0.42) + 0.04, (-s * 0.06) + 0.05, s * 0.84, s * 0.12);
	ctx.beginPath();
	ctx.arc(0.04, 0.05, s * 0.22, 0, Math.PI * 2);
	ctx.fill();
	// The arm pole
	ctx.fillStyle = rgba('7A5A3A', 1);
	ctx.fillRect(-s * 0.44, -s * 0.03, s * 0.88, s * 0.06);
	// The coat across the shoulders, with tattered sleeves
	ctx.fillStyle = rgba(color, 1);
	ctx.beginPath();
	ctx.moveTo(-s * 0.34, -s * 0.09);
	ctx.lineTo(s * 0.34, -s * 0.09);
	for (let i = 0; i <= 6; ++i) {
		const x = (s * 0.34) - ((i / 6) * s * 0.68);
		ctx.lineTo(x, (s * 0.1) + (rnd() * s * 0.08));
	}
	ctx.closePath();
	ctx.fill();
	ctx.strokeStyle = rgba(color, 1, 0.5);
	ctx.lineWidth = 0.012;
	ctx.stroke();
	// A patch
	ctx.fillStyle = rgba(color, 1, 1.4);
	ctx.fillRect(s * 0.12, -s * 0.05, s * 0.08, s * 0.07);
	// Straw poking out of the cuffs
	ctx.strokeStyle = rgba('D8B860', 1);
	ctx.lineWidth = 0.012;
	[ -1, 1 ].forEach(side => {
		for (let n = 0; n < 5; ++n) {
			ctx.beginPath();
			ctx.moveTo(side * s * 0.34, (rnd() - 0.5) * s * 0.1);
			ctx.lineTo(side * s * (0.4 + (rnd() * 0.07)), (rnd() - 0.5) * s * 0.16);
			ctx.stroke();
		}
	});
	// The wide straw hat
	const g = ctx.createRadialGradient(-s * 0.05, -s * 0.05, 0, 0, 0, s * 0.2);
	g.addColorStop(0, rgba('E0C070', 1));
	g.addColorStop(1, rgba('A08040', 1));
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.arc(0, 0, s * 0.2, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = rgba('6A5020', 1);
	ctx.stroke();
	ctx.fillStyle = rgba('C8A050', 1);
	ctx.beginPath();
	ctx.arc(0, 0, s * 0.1, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();
};

// A stack of split logs, lying along its length with their cut ends showing
const drawWoodpile = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	shadowBox(ctx, w, h, 0.08);
	lengthwise(ctx, w, h, (w, h) => {
		const rows = Math.max(3, Math.round((h - 0.1) / 0.16));
		const lh = (h - (inset * 2)) / rows;
		for (let r = 0; r < rows; ++r) {
			const y = (-h / 2) + inset + (r * lh);
			const shift = (rnd() - 0.5) * 0.12;
			const x = (-w / 2) + inset + 0.02 + Math.max(0, shift);
			const lw = w - (inset * 2) - 0.04 - Math.abs(shift);
			// Bark
			const g = ctx.createLinearGradient(0, y, 0, y + lh);
			g.addColorStop(0, rgba(color, 1, 1.1));
			g.addColorStop(1, rgba(color, 1, 0.6));
			ctx.fillStyle = g;
			ctx.beginPath();
			ctx.roundRect(x, y + 0.01, lw, lh - 0.02, lh / 2);
			ctx.fill();
			ctx.strokeStyle = rgba(color, 1, 0.35);
			ctx.lineWidth = 0.01;
			ctx.stroke();
			// Cut ends: pale wood with rings
			[ x + (lh / 2), x + lw - (lh / 2) ].forEach(cx => {
				ctx.fillStyle = rgba('D8B888', 1);
				ctx.beginPath();
				ctx.ellipse(cx, y + (lh / 2), lh * 0.32, (lh / 2) - 0.015, 0, 0, Math.PI * 2);
				ctx.fill();
				ctx.strokeStyle = rgba('8A6A40', 0.8);
				ctx.lineWidth = 0.006;
				ctx.beginPath();
				ctx.ellipse(cx, y + (lh / 2), lh * 0.16, lh * 0.22, 0, 0, Math.PI * 2);
				ctx.stroke();
			});
		}
	});
};

// A toppled stone column, broken into drums along its length, with its capital at one end
const drawFallenColumn = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	lengthwise(ctx, w, h, (w, h) => {
		const r = (h / 2) - 0.12;
		const left = (-w / 2) + 0.12;
		const right = (w / 2) - 0.12;
		// The capital, a wider block at the left
		const capW = Math.min(0.4, w * 0.15);
		ctx.fillStyle = SHADOW;
		ctx.fillRect(left + 0.04, (-h / 2) + 0.1, capW, h - 0.12);
		ctx.fillRect(left + capW + 0.04, -r + 0.05, right - left - capW, r * 2);
		const capital = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
		capital.addColorStop(0, rgba(color, 1, 1.2));
		capital.addColorStop(1, rgba(color, 1, 0.7));
		ctx.fillStyle = capital;
		ctx.fillRect(left, (-h / 2) + 0.06, capW, h - 0.12);
		ctx.strokeStyle = rgba(color, 1, 0.45);
		ctx.lineWidth = 0.014;
		ctx.strokeRect(left, (-h / 2) + 0.06, capW, h - 0.12);
		// The shaft, in drums with gaps where it broke
		const drums = Math.max(2, Math.round((right - left - capW) / 0.9));
		const each = (right - left - capW) / drums;
		for (let d = 0; d < drums; ++d) {
			const x = left + capW + (d * each) + (d === 0 ? 0 : 0.05);
			const dw = each - (d === 0 ? 0.03 : 0.08);
			const tilt = d === 0 ? 0 : (rnd() - 0.5) * 0.08;
			ctx.save();
			ctx.translate(x + (dw / 2), tilt);
			ctx.rotate(tilt * 0.6);
			const g = ctx.createLinearGradient(0, -r, 0, r);
			g.addColorStop(0, rgba(color, 1, 0.75));
			g.addColorStop(0.35, rgba(color, 1, 1.25));
			g.addColorStop(1, rgba(color, 1, 0.6));
			ctx.fillStyle = g;
			ctx.fillRect(-dw / 2, -r, dw, r * 2);
			// Fluting along the shaft
			ctx.strokeStyle = rgba(color, 0.6, 0.55);
			ctx.lineWidth = 0.008;
			for (let f = 1; f < 5; ++f) {
				const fy = -r + ((f / 5) * r * 2);
				ctx.beginPath();
				ctx.moveTo(-dw / 2, fy);
				ctx.lineTo(dw / 2, fy);
				ctx.stroke();
			}
			ctx.strokeStyle = rgba(color, 1, 0.4);
			ctx.lineWidth = 0.014;
			ctx.strokeRect(-dw / 2, -r, dw, r * 2);
			ctx.restore();
		}
		// Chips of stone where it broke
		for (let n = 0; n < drums * 3; ++n) {
			const x = left + capW + (rnd() * (right - left - capW));
			const y = (rnd() > 0.5 ? 1 : -1) * (r + 0.03 + (rnd() * 0.05));
			ctx.fillStyle = rgba(color, 1, 0.9);
			ctx.beginPath();
			ctx.arc(x, y, 0.015 + (rnd() * 0.02), 0, Math.PI * 2);
			ctx.fill();
		}
	});
};

// A cannon on its carriage, the muzzle pointing to the front
const drawCannon = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	lengthwise(ctx, h, w, (h, w) => {
		const cw = Math.min(w - 0.3, 0.55);
		// Carriage
		ctx.fillStyle = SHADOW;
		ctx.fillRect((-cw / 2) + 0.04, (-h / 2) + 0.1, cw, h * 0.55);
		woodBox(ctx, -cw / 2, (-h / 2) + 0.06, cw, h * 0.55, '7A4A24', 0.02, true, rnd);
		wheel(ctx, (-cw / 2) - 0.04, (-h / 2) + (h * 0.3), 0.08, 0.3);
		wheel(ctx, (cw / 2) + 0.04, (-h / 2) + (h * 0.3), 0.08, 0.3);
		// Barrel
		const bx = 0.14;
		const g = ctx.createLinearGradient(-bx, 0, bx, 0);
		g.addColorStop(0, rgba(color, 1, 0.7));
		g.addColorStop(0.4, rgba(color, 1, 1.6));
		g.addColorStop(1, rgba(color, 1, 0.6));
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.moveTo(-bx, (-h / 2) + 0.12);
		ctx.lineTo(bx, (-h / 2) + 0.12);
		ctx.lineTo(bx * 0.75, (h / 2) - 0.06);
		ctx.lineTo(-bx * 0.75, (h / 2) - 0.06);
		ctx.closePath();
		ctx.fill();
		ctx.fillStyle = rgba(color, 1, 0.5);
		ctx.fillRect(-bx * 0.85, (h / 2) - 0.12, bx * 1.7, 0.06);
		ctx.beginPath();
		ctx.arc(0, (-h / 2) + 0.1, 0.06, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
		ctx.beginPath();
		ctx.arc(0, (h / 2) - 0.07, bx * 0.4, 0, Math.PI * 2);
		ctx.fill();
	});
};

// Mine-cart track: two rails on wooden sleepers, stretched to any length
const drawRails = (ctx: Ctx, w: number, h: number, color: string) => {
	lengthwise(ctx, w, h, (w, h) => {
		const g = Math.min(0.5, h * 0.5);
		for (let x = (-w / 2) + 0.12; x < w / 2; x += 0.25) {
			ctx.fillStyle = rgba('5A3A1E', 1);
			ctx.fillRect(x - 0.05, -g * 0.85, 0.1, g * 1.7);
		}
		[ -g / 2, g / 2 ].forEach(ry => {
			ctx.fillStyle = SHADOW;
			ctx.fillRect(-w / 2, ry - 0.01, w, 0.05);
			ctx.fillStyle = rgba(color, 1);
			ctx.fillRect(-w / 2, ry - 0.025, w, 0.04);
			ctx.fillStyle = rgba(color, 1, 1.6);
			ctx.fillRect(-w / 2, ry - 0.025, w, 0.012);
		});
	});
};

// A timber post propping up the roof of a mine, braced against the wall
const drawSupportBeam = (ctx: Ctx, w: number, h: number, color: string, rnd: () => number) => {
	const s = Math.min(w, h);
	const p = s * 0.36;
	ctx.fillStyle = SHADOW;
	ctx.fillRect((-p / 2) + 0.04, (-p / 2) + 0.05, p, p);
	// Braces to the back corners
	ctx.strokeStyle = rgba(color, 1, 0.75);
	ctx.lineWidth = 0.08;
	ctx.beginPath();
	ctx.moveTo(0, 0);
	ctx.lineTo((-w / 2) + 0.08, (-h / 2) + 0.08);
	ctx.moveTo(0, 0);
	ctx.lineTo((w / 2) - 0.08, (-h / 2) + 0.08);
	ctx.stroke();
	woodBox(ctx, -p / 2, -p / 2, p, p, color, 0.02, false, rnd);
	ctx.strokeStyle = 'rgba(30, 18, 8, 0.5)';
	ctx.lineWidth = 0.01;
	ctx.beginPath();
	ctx.arc(0, 0, p * 0.25, 0, Math.PI * 2);
	ctx.stroke();
};

// #endregion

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
		case 'cargo-container':
			drawCargoContainer(ctx, w, h, c);
			break;
		case 'console':
			drawConsole(ctx, w, h, c);
			break;
		case 'cryo-pod':
			drawCryoPod(ctx, w, h, c);
			break;
		case 'holo-table':
			drawHoloTable(ctx, w, h, c, rnd);
			break;
		case 'machinery':
			drawMachinery(ctx, w, h, c, rnd);
			break;
		case 'reactor':
			drawReactor(ctx, w, h, c);
			break;
		case 'teleport-pad':
			drawTeleportPad(ctx, w, h, c);
			break;
		case 'turret':
			drawTurret(ctx, w, h, c);
			break;
		case 'alchemy-table':
			drawAlchemyTable(ctx, w, h, c, rnd);
			break;
		case 'boiler':
			drawBoiler(ctx, w, h, c);
			break;
		case 'clockwork':
			drawClockwork(ctx, w, h, c, rnd);
			break;
		case 'crystal':
			drawCrystal(ctx, w, h, c, rnd);
			break;
		case 'orrery':
			drawOrrery(ctx, w, h, c, rnd);
			break;
		case 'pipe':
			drawPipe(ctx, w, h, c);
			break;
		case 'tesla-coil':
			drawTeslaCoil(ctx, w, h, c, rnd);
			break;
		case 'workbench':
			drawWorkbench(ctx, w, h, c, rnd);
			break;
		case 'fireplace':
			drawFireplace(ctx, w, h, c, rnd);
			break;
		case 'grandfather-clock':
			drawGrandfatherClock(ctx, w, h, c, rnd);
			break;
		case 'piano':
			drawPiano(ctx, w, h, c);
			break;
		case 'sofa':
			drawSofa(ctx, w, h, c);
			break;
		case 'stairs':
			drawStairs(ctx, w, h, c);
			break;
		case 'ladder':
			drawLadder(ctx, w, h, c);
			break;
		case 'tent':
			drawTent(ctx, w, h, c);
			break;
		case 'campfire':
			drawCampfire(ctx, w, h, c, rnd);
			break;
		case 'cart':
			drawCart(ctx, w, h, c, rnd);
			break;
		case 'market-stall':
			drawMarketStall(ctx, w, h, c, rnd);
			break;
		case 'gravestone':
			drawGravestone(ctx, w, h, c, rnd);
			break;
		case 'coffin':
			drawCoffin(ctx, w, h, c);
			break;
		case 'sarcophagus':
			drawSarcophagus(ctx, w, h, c);
			break;
		case 'cage':
			drawCage(ctx, w, h, c);
			break;
		case 'gallows':
			drawGallows(ctx, w, h, c, rnd);
			break;
		case 'throne':
			drawThrone(ctx, w, h, c);
			break;
		case 'banner':
			drawBanner(ctx, w, h, c);
			break;
		case 'weapon-rack':
			drawWeaponRack(ctx, w, h, c, rnd);
			break;
		case 'bar-counter':
			drawBarCounter(ctx, w, h, c, rnd);
			break;
		case 'well':
			drawWell(ctx, w, h, c, rnd);
			break;
		case 'anvil':
			drawAnvil(ctx, w, h, c);
			break;
		case 'cauldron':
			drawCauldron(ctx, w, h, c, rnd);
			break;
		case 'haystack':
			drawHaystack(ctx, w, h, c, rnd);
			break;
		case 'mine-cart':
			drawMineCart(ctx, w, h, c, rnd);
			break;
		case 'tree-stump':
			drawTreeStump(ctx, w, h, c, rnd);
			break;
		case 'mast':
			drawMast(ctx, w, h, c);
			break;
		case 'cannon':
			drawCannon(ctx, w, h, c, rnd);
			break;
		case 'rails':
			drawRails(ctx, w, h, c);
			break;
		case 'support-beam':
			drawSupportBeam(ctx, w, h, c, rnd);
			break;
		case 'ships-wheel':
			drawShipsWheel(ctx, w, h, c);
			break;
		case 'rubble-pile':
			drawRubblePile(ctx, w, h, c, rnd);
			break;
		case 'wreckage':
			drawWreckage(ctx, w, h, c, rnd);
			break;
		case 'trough':
			drawTrough(ctx, w, h, c, rnd);
			break;
		case 'scarecrow':
			drawScarecrow(ctx, w, h, c, rnd);
			break;
		case 'woodpile':
			drawWoodpile(ctx, w, h, c, rnd);
			break;
		case 'fallen-column':
			drawFallenColumn(ctx, w, h, c, rnd);
			break;
	}
};
