import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';
import { CountingNumber } from '@/components/controls/counting-number/counting-number';
import { getMotion } from '@/utils/motion';

import './pip-tracks.scss';

// Past this many pips at once, a track just redraws: stepping there one at a time would take too long to watch
const maxSteps = 12;

// Follows a number one step at a time, so that pips are added and taken away one by one
const useStepped = (target: number) => {
	const [ shown, setShown ] = useState(target);

	useEffect(() => {
		if (shown === target) {
			return;
		}

		const jump = (getMotion() === 'off') || (Math.abs(target - shown) > maxSteps);
		const timer = setTimeout(() => setShown(jump ? target : shown + Math.sign(target - shown)), jump ? 0 : 70);
		return () => clearTimeout(timer);
	}, [ shown, target ]);

	return shown;
};

interface TrackProps {
	type: 'success' | 'failure';
	limit: number;
	filled: number;
	showProgress: boolean;
}

const Track = (props: TrackProps) => {
	const count = useStepped(props.limit);
	const filled = Math.min(props.filled, props.limit);

	// What was drawn last time, to know which pips have just been filled and whether a pip has just been taken away
	const [ seen, setSeen ] = useState({ count: count, filled: filled, landedFrom: filled, arrivedFrom: count, leaving: 0 });
	if ((seen.count !== count) || (seen.filled !== filled)) {
		setSeen({
			count: count,
			filled: filled,
			landedFrom: filled > seen.filled ? seen.filled : filled,
			arrivedFrom: count > seen.count ? seen.count : count,
			leaving: (count < seen.count) && (getMotion() !== 'off') ? seen.leaving + 1 : 0
		});
	}

	const pips = [];
	for (let n = 0; n < count; ++n) {
		const isFilled = n < filled;
		const landed = isFilled && (n >= seen.landedFrom);
		const arrived = n >= seen.arrivedFrom;
		pips.push(
			<div key={n} className={`pip ${isFilled ? 'filled' : 'empty'} ${landed ? 'landed' : ''} ${arrived ? 'arrived' : ''}`}>
				{props.type === 'success' ? <CheckOutlined /> : <CloseOutlined />}
			</div>
		);
	}
	if (seen.leaving > 0) {
		// The pip that has just been taken away, shrinking out of the end of the track
		pips.push(
			<div key={`leaving-${seen.leaving}`} className='pip empty leaving' onAnimationEnd={() => setSeen({ ...seen, leaving: 0 })}>
				{props.type === 'success' ? <CheckOutlined /> : <CloseOutlined />}
			</div>
		);
	}

	const noun = props.type === 'success' ?
		(props.limit === 1 ? 'success' : 'successes')
		: (props.limit === 1 ? 'failure' : 'failures');
	const complete = props.showProgress && (filled >= props.limit);

	return (
		<div className={`pip-track ${props.type} ${complete ? 'complete' : ''}`}>
			<div className='pips'>
				{pips}
			</div>
			<div className='pip-track-label'>
				{props.showProgress ? <><CountingNumber value={filled} /> / </> : null}
				<CountingNumber value={props.limit} /> {noun}
			</div>
		</div>
	);
};

interface Props {
	successLimit: number;
	failureLimit: number;
	// Leave these out to show the limits alone, as when a test is being planned rather than run
	successes?: number;
	failures?: number;
}

/**
 * The two limits of a test, drawn as two tracks of pips facing each other: successes to earn against failures to spare.
 * Pips are added and taken away one at a time when a limit changes, and fill from the outside in as the test is run.
 * How much it moves follows the Motion option.
 */
export const PipTracks = (props: Props) => {
	const showProgress = (props.successes !== undefined) || (props.failures !== undefined);
	const successes = props.successes ?? 0;
	const failures = props.failures ?? 0;

	const label = showProgress ?
		`${successes} of ${props.successLimit} successes, ${failures} of ${props.failureLimit} failures`
		: `${props.successLimit} successes before ${props.failureLimit} failures`;

	return (
		<div className='pip-tracks' role='img' aria-label={label}>
			<Track type='success' limit={props.successLimit} filled={successes} showProgress={showProgress} />
			<div className='pip-tracks-versus'>before</div>
			<Track type='failure' limit={props.failureLimit} filled={failures} showProgress={showProgress} />
		</div>
	);
};
