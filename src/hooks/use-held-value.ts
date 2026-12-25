import { useContext, useState } from 'react';

import { CountingHoldContext } from '@/components/controls/counting-number/counting-number';

/**
 * A value that waits while something covers what shows it (see CountingHoldContext): it stays as it was until that's gone, then catches up.
 * For a change that should be seen to happen, like a number that counts. The value has to be something that compares with ===.
 */
export const useHeldValue = <T>(value: T) => {
	const hold = useContext(CountingHoldContext);
	const [ shown, setShown ] = useState(value);
	if (!hold && (shown !== value)) {
		setShown(value);
	}

	return shown;
};
