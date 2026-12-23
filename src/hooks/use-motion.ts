import { Options } from '@/models/options';
import { useMediaQuery } from '@/hooks/use-media-query';

/**
 * How much the app should move: the Motion option, or 'off' if the device asks for reduced motion, whatever the option says.
 * Updates if the device's setting changes while the app is open.
 */
export const useMotion = (option: Options['motion']): Options['motion'] => {
	const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
	return reduced ? 'off' : option;
};
