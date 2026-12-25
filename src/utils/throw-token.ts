import { getMotion } from '@/utils/motion';

/**
 * Throws a copy of a token from where it is to somewhere else on the page: the monster picked from a list, to the group it's joining.
 * A flourish, so only with the Motion option at full. The copy is drawn above the page, and is gone when it lands.
 *
 * @param from the element with the token in it (the list's row)
 * @param to where it's going
 * @param within what it should stay inside (a scrolling column, when where it's going may be scrolled out of sight)
 */
export const throwToken = (from: Element | null | undefined, to: Element | null | undefined, within?: Element | null) => {
	const token = from ? from.querySelector('.token') : null;
	if (!token || !to || (getMotion() !== 'full') || !('animate' in token)) {
		return;
	}

	const start = token.getBoundingClientRect();
	const target = to.getBoundingClientRect();
	if ((start.width === 0) || (target.width === 0)) {
		return;
	}

	// It lands near the top left of where it's going (the group's heading), or as near as is on screen
	const endX = target.left + Math.min(28, target.width / 2);
	const bounds = within ? within.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
	const endY = Math.max(Math.min(target.top + Math.min(24, target.height / 2), Math.min(bounds.bottom, window.innerHeight) - 20), Math.max(bounds.top, 0) + 20);
	const dx = endX - (start.left + (start.width / 2));
	const dy = endY - (start.top + (start.height / 2));

	const copy = token.cloneNode(true) as HTMLElement;
	copy.style.position = 'fixed';
	copy.style.left = `${start.left}px`;
	copy.style.top = `${start.top}px`;
	copy.style.width = `${start.width}px`;
	copy.style.height = `${start.height}px`;
	copy.style.margin = '0';
	copy.style.zIndex = '2000';
	copy.style.pointerEvents = 'none';
	copy.setAttribute('aria-hidden', 'true');
	// Rows that move as it flies are drawn above the page (view transitions): it needs a layer of its own to stay in front of them
	copy.style.setProperty('view-transition-name', 'thrown-token');
	document.body.appendChild(copy);

	// An arc: up and across, then down onto the group
	const lift = Math.min(60, 20 + (Math.abs(dx) * 0.12));
	const animation = copy.animate(
		[
			{ transform: 'translate(0, 0) scale(1)', opacity: 1 },
			{ transform: `translate(${dx * 0.5}px, ${(dy * 0.5) - lift}px) scale(1.35)`, opacity: 1, offset: 0.5 },
			{ transform: `translate(${dx}px, ${dy}px) scale(0.7)`, opacity: 0.4 }
		],
		{ duration: 380, easing: 'cubic-bezier(0.3, 0, 0.6, 1)', fill: 'forwards' }
	);
	const done = () => copy.remove();
	animation.onfinish = done;
	animation.oncancel = done;
};
