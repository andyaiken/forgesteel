import { useMediaQuery } from '@/hooks/use-media-query';

// Whether there's room for the hero sheet's header beside its tabs, as a rail: a wide window that's wider than it is tall.
// Otherwise the header lies across the top.
export const useIsDocked = () => {
	return useMediaQuery('(min-width: 1001px) and (orientation: landscape)');
};
