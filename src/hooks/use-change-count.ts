import { useState } from 'react';

/**
 * How many times a value has changed since the component first appeared: 0 until it changes.
 * For playing a flourish only for a change made while the screen is open, never for the state it opened in:
 * add a class when the count is above 0, and use the count as a key to restart the animation on each change.
 */
export const useChangeCount = <T>(value: T) => {
	// What was drawn last time
	const [ seen, setSeen ] = useState({ value: value, changes: 0 });
	if (seen.value !== value) {
		setSeen({ value: value, changes: seen.changes + 1 });
	}

	return seen.changes;
};
