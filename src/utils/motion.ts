import { Options } from '@/models/options';

/**
 * How much the app should move right now: the Motion option, or 'off' if the device asks for reduced motion, whatever the option says.
 * The data context puts this on the root element as `data-motion`, which styles key off; this is for code that animates by hand.
 * In a component, where the answer should cause a redraw when it changes, use the useMotion hook.
 */
export const getMotion = (): Options['motion'] => {
	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
		return 'off';
	}
	const value = document.documentElement.getAttribute('data-motion');
	return ((value === 'off') || (value === 'subtle')) ? value : 'full';
};
