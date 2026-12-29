import { getMotion } from '@/utils/motion';

import './resource-motes.scss';

export type MoteKind = 'resource' | 'surge' | 'malice';

// How long a claimed gain takes to reach its counter; the counter changes as it lands
export const GAIN_FLIGHT_TIME = 420;

const MAX_MOTES = 8;

// What flies is drawn above the page, not in it: it's small and gone in under half a second, and it has to cross from one part of the sheet to another
const getLayer = () => {
	let layer = document.querySelector<HTMLElement>('.resource-motes-layer');
	if (!layer) {
		layer = document.createElement('div');
		layer.className = 'resource-motes-layer';
		layer.setAttribute('aria-hidden', 'true');
		document.body.appendChild(layer);
	}
	return layer;
};

const center = (rect: DOMRect) => ({ x: rect.left + (rect.width / 2), y: rect.top + (rect.height / 2) });

const onScreen = (rect: DOMRect) => (rect.width > 0) && (rect.bottom > 0) && (rect.top < window.innerHeight) && (rect.right > 0) && (rect.left < window.innerWidth);

const add = (className: string, x: number, y: number, text?: string) => {
	const element = document.createElement('div');
	element.className = className;
	element.style.left = `${x}px`;
	element.style.top = `${y}px`;
	if (text) {
		element.textContent = text;
	}
	getLayer().appendChild(element);
	if (text) {
		// Written things sit centred on their point, however long they are
		element.style.marginLeft = `${-element.offsetWidth / 2}px`;
	}
	return element;
};

// Across and down are eased differently, so the path between two points is a curve
const travel = (element: HTMLElement, dx: number, dy: number, duration: number, delay: number, fade: Keyframe[], bend: boolean) => {
	const timing: KeyframeAnimationOptions = { duration: duration, delay: delay, fill: 'both' };
	element.animate([ { transform: 'translateX(0)' }, { transform: `translateX(${dx}px)` } ], { ...timing, easing: bend ? 'cubic-bezier(0.5, 0, 0.9, 0.5)' : 'cubic-bezier(0.3, 0, 0.4, 1)' });
	element.animate([ { transform: 'translateY(0)' }, { transform: `translateY(${dy}px)` } ], { ...timing, easing: bend ? 'cubic-bezier(0.1, 0.5, 0.5, 1)' : 'cubic-bezier(0.3, 0, 0.4, 1)', composite: 'add' });
	// Any change of size is added after where it has got to, so that it grows and shrinks on the spot.
	// (The 'scale' and 'rotate' properties come before 'transform': they'd scale and turn the way it's going, too, and it would never arrive)
	if (fade.some(frame => 'scale' in frame)) {
		const sizes = fade.map(frame => ({ transform: `scale(${frame.scale ?? 1})`, ...(frame.offset === undefined ? {} : { offset: frame.offset }) }));
		element.animate(sizes, { ...timing, composite: 'add' });
		fade = fade.map(frame => {
			const copy = { ...frame };
			delete copy.scale;
			return copy;
		});
	}
	const last = element.animate(fade, timing);
	last.onfinish = () => element.remove();
	last.oncancel = () => element.remove();
};

/**
 * A claimed gain goes to its counter: its amount at subtle; at full, motes go with it.
 * Returns how long the counter should wait before it changes, so that it changes as the gain lands.
 */
export const sendGain = (from: Element | null, to: Element | null, text: string, amount: number, kind: MoteKind) => {
	const motion = getMotion();
	if ((motion === 'off') || !from || !to) {
		return 0;
	}

	const a = from.getBoundingClientRect();
	const b = to.getBoundingClientRect();
	if (!onScreen(a) || !onScreen(b)) {
		return 0;
	}

	const start = center(a);
	const end = center(b);

	if (motion === 'subtle') {
		// The amount shows beside the counter and fades into it
		const label = add(`resource-mote-label ${kind}`, end.x, end.y, text);
		travel(label, 0, 0, 320, 0, [ { opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 4px', offset: 0.4 }, { opacity: 0, translate: '0 0' } ], false);
		return 0;
	}

	const dx = end.x - start.x;
	const dy = end.y - start.y;

	const label = add(`resource-mote-label ${kind}`, start.x, start.y, text);
	travel(label, dx, dy, GAIN_FLIGHT_TIME, 0, [ { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1.25, offset: 0.2 }, { opacity: 1, scale: 1, offset: 0.8 }, { opacity: 0, scale: 0.6 } ], false);

	const count = Math.max(Math.min(Math.abs(amount) + 2, MAX_MOTES), 3);
	for (let n = 0; n < count; n += 1) {
		const x = start.x + ((Math.random() - 0.5) * a.width);
		const y = start.y + ((Math.random() - 0.5) * a.height);
		const mote = add(`resource-mote ${kind}`, x, y);
		const duration = GAIN_FLIGHT_TIME - 80 + (Math.random() * 80);
		travel(mote, end.x - x, end.y - y, duration, (n * 25), [ { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, offset: 0.25 }, { opacity: 1, scale: 1, offset: 0.85 }, { opacity: 0, scale: 0.3 } ], true);
	}

	return GAIN_FLIGHT_TIME - 40;
};

// How much of each kind has been shown going to what it was spent on, and when that was last added to.
// Their counter may only show the drop later (when what covers the sheet has gone, say), and doesn't then show the same points leaving again
const shown: Record<string, number> = {};
const shownAt: Record<string, number> = {};
const SHOWN_TIME = 30000;

const takeShown = (kind: MoteKind, amount: number) => {
	if (performance.now() - (shownAt[kind] || 0) > SHOWN_TIME) {
		shown[kind] = 0;
	}
	const taken = Math.max(Math.min(shown[kind] || 0, amount), 0);
	shown[kind] = (shown[kind] || 0) - taken;
	return taken;
};

/**
 * What's spent leaves its counter, toward the given place if there is one (where it's spent), and is gone before it gets there. Only at full.
 */
export const sendSpent = (from: Element | null, toward: Element | null, amount: number, kind: MoteKind) => {
	// Only the counter itself answers for what has already been shown: this may be called for somewhere it isn't
	if (!from) {
		return;
	}
	amount -= takeShown(kind, amount);
	if ((getMotion() !== 'full') || (amount <= 0)) {
		return;
	}

	const a = from.getBoundingClientRect();
	if (!onScreen(a)) {
		return;
	}

	const start = center(a);
	let angle = Math.PI / 2;
	if (toward) {
		const b = toward.getBoundingClientRect();
		if (onScreen(b)) {
			const end = center(b);
			angle = Math.atan2(end.y - start.y, end.x - start.x);
		}
	}

	const count = Math.max(Math.min(Math.abs(amount), MAX_MOTES), 1);
	for (let n = 0; n < count; n += 1) {
		const direction = angle + ((Math.random() - 0.5) * 0.9);
		const distance = 60 + (Math.random() * 50);
		const mote = add(`resource-mote ${kind}`, start.x + ((Math.random() - 0.5) * 8), start.y + ((Math.random() - 0.5) * 8));
		travel(mote, Math.cos(direction) * distance, Math.sin(direction) * distance, 420 + (Math.random() * 100), n * 40, [ { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1.2, offset: 0.15 }, { opacity: 1, scale: 1, offset: 0.6 }, { opacity: 0, scale: 0.4 } ], true);
		if (kind === 'surge') {
			// A crystal is flicked: it turns over as it goes
			mote.animate([ { transform: 'rotate(0deg)' }, { transform: `rotate(${(Math.random() < 0.5 ? -1 : 1) * (360 + (Math.random() * 360))}deg)` } ], { duration: 520, delay: n * 40, fill: 'both', composite: 'add' });
		}
	}
};

/**
 * What's paid goes from where it's held to the cost it pays. The motes are only at full.
 */
export const sendPaid = (held: Element | null, cost: Element | null, amount: number, kind: MoteKind) => {
	sendTokens(held, cost, amount, kind);
};

/**
 * Says that a payment is about to be made that will be shown going to its cost (with sendPaid), so that the counter it comes from doesn't show it leaving as well.
 * Call it before the payment is made: the counter may be drawn again, with the new amount, before the payment returns. Returns what to call if it isn't made after all.
 */
export const expectPaid = (amount: number, kind: MoteKind) => {
	takeShown(kind, 0);
	shown[kind] = (shown[kind] || 0) + amount;
	shownAt[kind] = performance.now();
	return () => {
		takeShown(kind, amount);
	};
};

/**
 * What's taken back goes from the cost to where it's held.
 */
export const sendRefunded = (cost: Element | null, held: Element | null, amount: number, kind: MoteKind) => {
	takeShown(kind, amount);
	sendTokens(cost, held, amount, kind);
};

/**
 * One number is turned into another (Victories into XP): it goes across to it. The motes are only at full.
 * Returns how long the second number should wait before it changes, so that it changes as they land.
 */
export const sendPoured = (from: Element | null, to: Element | null, amount: number) => {
	return sendTokens(from, to, amount, 'resource') ? GAIN_FLIGHT_TIME - 40 : 0;
};

// Returns whether there was anything to see
const sendTokens = (from: Element | null, to: Element | null, amount: number, kind: MoteKind) => {
	if ((getMotion() !== 'full') || !from || !to) {
		return false;
	}

	const a = from.getBoundingClientRect();
	const b = to.getBoundingClientRect();
	if (!onScreen(a) || !onScreen(b)) {
		return false;
	}

	const start = center(a);
	const end = center(b);
	const count = Math.max(Math.min(Math.abs(amount), MAX_MOTES), 1);
	for (let n = 0; n < count; n += 1) {
		const x = start.x + ((Math.random() - 0.5) * 6);
		const y = start.y + ((Math.random() - 0.5) * 6);
		const mote = add(`resource-mote ${kind}`, x, y);
		const duration = GAIN_FLIGHT_TIME - 60 + (Math.random() * 80);
		travel(mote, end.x - x, end.y - y, duration, n * 45, [ { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1.2, offset: 0.2 }, { opacity: 1, scale: 1, offset: 0.85 }, { opacity: 0, scale: 0.4 } ], true);
		if (kind !== 'resource') {
			// A crystal or a shard turns as it goes. That's added after where it has got to, so that it turns on the spot:
			// the 'rotate' property would turn the way it's going as well, and send it round in a spiral
			mote.animate([ { transform: 'rotate(0deg)' }, { transform: `rotate(${(Math.random() < 0.5 ? -1 : 1) * 360}deg)` } ], { duration: duration, delay: n * 45, fill: 'both', composite: 'add' });
		}
	}

	return true;
};
