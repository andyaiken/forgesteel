import { Options } from '@/models/options';
import { useEffect } from 'react';

const properties = [ '--foil-x', '--foil-y', '--foil-angle', '--foil-tilt-x', '--foil-tilt-y' ];

const isCard = (element: HTMLElement) => element.matches('.selectable-panel:has(> .ability-panel[data-cost="signature"]), .ability-pick-row[data-cost="signature"]');

// The cards a finish is drawn on: an ability card is the panel around a signature ability, and a row of the ability pick list is the row itself
const getCards = () => {
	const cards: HTMLElement[] = [];
	document.querySelectorAll<HTMLElement>('[data-cost="signature"]').forEach(element => {
		const card = element.classList.contains('ability-panel') ? element.parentElement : element;
		if (card && isCard(card)) {
			cards.push(card);
		}
	});
	return cards;
};

const getCardAt = (target: EventTarget | null) => {
	const card = (target instanceof Element) ? target.closest<HTMLElement>('.selectable-panel, .ability-pick-row') : null;
	return (card && isCard(card)) ? card : null;
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));

// x and y are where the light falls on the card, from 0 to 1 across and down it
const light = (card: HTMLElement, x: number, y: number, lean: boolean) => {
	// Stops the idle drift, which would otherwise override the inline values
	card.setAttribute('data-foil-live', '');
	card.style.setProperty('--foil-x', `${(x * 100).toFixed(1)}%`);
	card.style.setProperty('--foil-y', `${(y * 100).toFixed(1)}%`);
	card.style.setProperty('--foil-angle', `${((Math.atan2(y - 0.5, x - 0.5) * 180 / Math.PI) + 90).toFixed(1)}deg`);
	if (lean) {
		card.style.setProperty('--foil-tilt-x', ((x - 0.5) * 2).toFixed(3));
		card.style.setProperty('--foil-tilt-y', ((y - 0.5) * 2).toFixed(3));
	}
};

const release = (card: HTMLElement) => {
	card.removeAttribute('data-foil-live');
	properties.forEach(p => card.style.removeProperty(p));
};

interface OrientationPermission {
	requestPermission?: () => Promise<'granted' | 'denied'>;
}

/**
 * Applies the Signature Display option to the document.
 *
 * The option goes on the root element as `data-signature`, which is what the
 * styles in style/signature-display.scss key off. For 'gilt' and 'foil' it also
 * moves the light on the signature cards: on the card under the pointer, the
 * light follows the pointer and the card leans towards it; on a device that
 * reports its orientation, the light on every card follows the tilt of the
 * device. A card that neither has hold of is left to drift by itself.
 */
export const useSignatureDisplay = (display: Options['signatureDisplay']) => {
	useEffect(() => {
		document.documentElement.setAttribute('data-signature', display.replace(' ', '-'));

		if ((display !== 'gilt') && (display !== 'foil')) {
			return;
		}

		let frame = 0;
		// The card under the pointer, and where on the screen the pointer is
		let hovered: HTMLElement | null = null;
		let pointer = { x: 0, y: 0 };
		let tilt: { x: number, y: number } | null = null;
		let tilted: HTMLElement[] = [];

		const apply = () => {
			frame = 0;
			if (tilt) {
				const cards = getCards();
				tilted.filter(card => !cards.includes(card)).forEach(release);
				tilted = cards;
				cards.forEach(card => light(card, tilt!.x, tilt!.y, false));
			} else if (hovered) {
				const rect = hovered.getBoundingClientRect();
				if (rect.width > 0) {
					light(hovered, clamp((pointer.x - rect.left) / rect.width), clamp((pointer.y - rect.top) / rect.height), true);
				}
			}
		};

		const schedule = () => {
			if (frame === 0) {
				frame = requestAnimationFrame(apply);
			}
		};

		const setHovered = (card: HTMLElement | null) => {
			if (hovered && (hovered !== card)) {
				release(hovered);
			}
			hovered = card;
		};

		const onPointerMove = (e: PointerEvent) => {
			// On a tilting device, the tilt moves the light
			if (tilt) {
				return;
			}
			setHovered(getCardAt(e.target));
			pointer = { x: e.clientX, y: e.clientY };
			if (hovered) {
				schedule();
			}
		};

		// A finger that lifts, or a pointer that leaves the window, has let go of its card
		const onPointerGone = (e: PointerEvent) => {
			if (!tilt && ((e.type !== 'pointerup') || (e.pointerType !== 'mouse'))) {
				setHovered(null);
			}
		};

		const onOrientation = (e: DeviceOrientationEvent) => {
			if ((e.beta === null) || (e.gamma === null)) {
				return;
			}
			setHovered(null);
			// Held at about 45 degrees and level is the light in the middle of the card; 30 degrees either way takes it to an edge
			tilt = {
				x: clamp(0.5 + (e.gamma / 60)),
				y: clamp(0.5 + ((e.beta - 45) / 60))
			};
			schedule();
		};

		// iOS only reports orientation once it's been asked for, and only lets a tap do the asking
		const permission = (typeof DeviceOrientationEvent === 'undefined') ? null : DeviceOrientationEvent as unknown as OrientationPermission;
		const onFirstTap = (e: PointerEvent) => {
			if (e.pointerType !== 'touch') {
				return;
			}
			window.removeEventListener('pointerup', onFirstTap);
			permission?.requestPermission?.()
				.then(result => {
					if (result === 'granted') {
						window.addEventListener('deviceorientation', onOrientation);
					}
				})
				.catch(() => undefined);
		};

		window.addEventListener('pointermove', onPointerMove, { passive: true });
		window.addEventListener('pointerup', onPointerGone);
		window.addEventListener('pointercancel', onPointerGone);
		document.documentElement.addEventListener('pointerleave', onPointerGone);
		if (permission?.requestPermission) {
			window.addEventListener('pointerup', onFirstTap);
		} else if (permission) {
			window.addEventListener('deviceorientation', onOrientation);
		}

		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener('pointermove', onPointerMove);
			window.removeEventListener('pointerup', onPointerGone);
			window.removeEventListener('pointercancel', onPointerGone);
			document.documentElement.removeEventListener('pointerleave', onPointerGone);
			window.removeEventListener('pointerup', onFirstTap);
			window.removeEventListener('deviceorientation', onOrientation);
			setHovered(null);
			tilted.forEach(release);
		};
	}, [ display ]);
};
