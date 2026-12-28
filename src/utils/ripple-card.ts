// How far across a card's surface a ripple spreads, in pixels, from the gentlest knock to the hardest
const MIN_REACH = 35;
const MAX_REACH = 85;

// Anything smaller than this is a button or a tag, not a card
const MIN_WIDTH = 90;
const MIN_HEIGHT = 44;

// The card at a point on the screen: the nearest thing there with rounded corners and a surface or an outline of its own
const getCardAt = (x: number, y: number) => {
	let element = document.elementFromPoint(x, y);
	while (element && (element !== document.body)) {
		const rect = element.getBoundingClientRect();
		if ((rect.width >= MIN_WIDTH) && (rect.height >= MIN_HEIGHT)) {
			const style = getComputedStyle(element);
			const surface = (style.borderTopWidth !== '0px') || !/^(transparent|rgba\(.*, 0\))$/.test(style.backgroundColor);
			if ((parseFloat(style.borderTopLeftRadius) >= 4) && surface) {
				return { element: element, rect: rect, radius: style.borderRadius };
			}
		}
		element = element.parentElement;
	}

	return null;
};

/**
 * Sends a ripple across the card at a point on the screen, from there: a die has just landed on it.
 * If there's no card there, nothing happens. A flourish, so only for the Motion option at full.
 *
 * The ripple is drawn above the page and cut to the card's shape, so the card itself isn't touched.
 *
 * @param x where it was hit, in client coordinates
 * @param y where it was hit, in client coordinates
 * @param strength how hard, from 0 to 1
 */
export const rippleCard = (x: number, y: number, strength: number) => {
	const card = getCardAt(x, y);
	if (!card) {
		return;
	}

	// Part of the card may be scrolled out of sight
	let { left, top, right, bottom } = card.rect;
	for (let parent = card.element.parentElement; parent && (parent !== document.body); parent = parent.parentElement) {
		if (getComputedStyle(parent).overflow !== 'visible') {
			const rect = parent.getBoundingClientRect();
			left = Math.max(left, rect.left);
			top = Math.max(top, rect.top);
			right = Math.min(right, rect.right);
			bottom = Math.min(bottom, rect.bottom);
		}
	}

	const surface = document.createElement('div');
	surface.setAttribute('aria-hidden', 'true');
	Object.assign(surface.style, {
		position: 'fixed',
		left: `${card.rect.left}px`,
		top: `${card.rect.top}px`,
		width: `${card.rect.width}px`,
		height: `${card.rect.height}px`,
		borderRadius: card.radius,
		overflow: 'hidden',
		pointerEvents: 'none',
		// Above drawers and modals, and below the dice
		zIndex: '2900',
		clipPath: `inset(${top - card.rect.top}px ${card.rect.right - right}px ${card.rect.bottom - bottom}px ${left - card.rect.left}px)`
	});

	const reach = MIN_REACH + ((MAX_REACH - MIN_REACH) * strength);
	const ring = document.createElement('div');
	Object.assign(ring.style, {
		position: 'absolute',
		left: `${x - card.rect.left - reach}px`,
		top: `${y - card.rect.top - reach}px`,
		width: `${reach * 2}px`,
		height: `${reach * 2}px`,
		borderRadius: '50%',
		// In the accent colour, so that it shows on a pale card and a dark one
		background: 'radial-gradient(closest-side, transparent 72%, var(--fs-accent) 88%, transparent 100%)'
	});
	surface.appendChild(ring);
	document.body.appendChild(surface);

	const animation = ring.animate(
		[
			{ transform: 'scale(0.2)', opacity: 0.12 + (strength * 0.16) },
			{ transform: 'scale(1)', opacity: 0 }
		],
		{ duration: 320 + (strength * 100), easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)', fill: 'forwards' }
	);
	const done = () => surface.remove();
	animation.onfinish = done;
	animation.oncancel = done;
};
