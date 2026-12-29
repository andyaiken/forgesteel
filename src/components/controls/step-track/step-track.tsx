import { CSSProperties, useState } from 'react';
import { CountingNumber } from '@/components/controls/counting-number/counting-number';

import './step-track.scss';

interface Props {
	label: string;
	value: number;
	max?: number;
	// The colour of the filled steps; the accent colour if not given
	color?: string;
	// A second value to mark on the track with a tick (where the value started, or what it would be by default)
	mark?: number;
	markLabel?: string;
	// What the value would become if something were done: the steps it would gain or lose are shown as ghosts
	ghost?: number;
}

/**
 * A value drawn as a row of steps, some of them filled.
 * When the value changes the steps fill or empty one after another, so a change of several steps reads as a slide.
 * How much it moves follows the Motion option.
 */
export const StepTrack = (props: Props) => {
	const max = props.max ?? 5;
	const value = Math.min(Math.max(props.value, 0), max);

	// What was drawn last time, to know which steps have just been filled
	const [ seen, setSeen ] = useState({ value: value, landedFrom: value, emptiedFrom: value });
	if (seen.value !== value) {
		setSeen({ value: value, landedFrom: value > seen.value ? seen.value : value, emptiedFrom: value < seen.value ? seen.value : value });
	}

	const ghost = props.ghost === undefined ? value : Math.min(Math.max(props.ghost, 0), max);

	const steps = [];
	for (let n = 0; n < max; ++n) {
		const filled = n < value;
		const landed = filled && (n >= seen.landedFrom);
		// Filling runs up the track and emptying runs back down it, each from the end that's changing
		const style = { '--fill-order': Math.max(n - seen.landedFrom, 0), '--empty-order': Math.max(seen.emptiedFrom - 1 - n, 0) } as CSSProperties;
		const ghosted = filled !== (n < ghost);
		steps.push(<div key={n} className={`step ${filled ? 'filled' : ''} ${landed ? 'landed' : ''} ${ghosted ? (filled ? 'would-empty' : 'would-fill') : ''}`} style={style} />);
	}

	const showMark = (props.mark !== undefined) && (props.mark !== value);

	return (
		<div
			className='step-track'
			role='img'
			aria-label={`${props.label}: ${value} of ${max}`}
			style={props.color ? { '--step-color': props.color } as CSSProperties : undefined}
		>
			<div className='step-track-header'>
				<span className='step-track-label'>{props.label}</span>
				<span className='step-track-figure'><CountingNumber value={value} />{ghost !== value ? <b> → {ghost}</b> : null} / {max}</span>
			</div>
			<div className='steps'>
				{steps}
				{
					props.mark !== undefined ?
						<div className={`step-mark ${showMark ? '' : 'hidden'}`} style={{ left: `${(props.mark / max) * 100}%` }} />
						: null
				}
			</div>
			<div className={`step-track-note ${showMark && props.markLabel ? '' : 'hidden'}`}>
				{props.markLabel ?? ''}
			</div>
		</div>
	);
};
