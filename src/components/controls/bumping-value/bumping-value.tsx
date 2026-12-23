import { useState } from 'react';

import './bumping-value.scss';

interface Props {
	value: number;
}

/**
 * A number that gives a small bump when it changes: up when it rises, down when it falls.
 * For a value that changes by a little at a time, where counting through the numbers between would say nothing.
 * How much it moves follows the Motion option.
 */
export const BumpingValue = (props: Props) => {
	// What was shown last time, to know when the value has just changed, and which way
	const [ seen, setSeen ] = useState({ value: props.value, rose: true, changes: 0 });
	if (seen.value !== props.value) {
		setSeen({ value: props.value, rose: props.value > seen.value, changes: seen.changes + 1 });
	}

	return (
		<span key={seen.changes} className={seen.changes > 0 ? `bumping-value ${seen.rose ? 'rose' : 'fell'}` : 'bumping-value'}>
			{props.value}
		</span>
	);
};
