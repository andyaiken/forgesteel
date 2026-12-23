import { ReactNode, createContext, useContext, useEffect, useRef, useState } from 'react';

import { getMotion } from '@/utils/motion';

import './counting-number.scss';

/**
 * Set this to true above a CountingNumber to make it wait: it keeps showing its old value until this is false again, then counts.
 * For when something is covering the number, so that the change is seen when it comes back into view.
 */
export const CountingHoldContext = createContext(false);

interface Props {
	value: number;
	// Lifts the size of the change off the number as it counts ("−7" for a loss, "+5" for a gain)
	showChange?: boolean;
	// How to show the number as it counts, if not just as the number: so that anything written around it keeps in step with it
	format?: (value: number) => ReactNode;
}

/**
 * A number that counts to its new value when the value changes, rather than swapping.
 * It doesn't count when it first appears. How much it does follows the Motion option: off, it just swaps;
 * subtle, it counts; full, it can lift the size of the change off the number too.
 */
export const CountingNumber = (props: Props) => {
	const hold = useContext(CountingHoldContext);
	const [ shown, setShown ] = useState(props.value);
	const [ change, setChange ] = useState<{ id: number, amount: number } | null>(null);
	// Where the count is now, and where it was last heading, for when the value changes again mid-count
	const current = useRef(props.value);
	const target = useRef(props.value);

	useEffect(() => {
		// Nothing to do if it's already showing the value. (Heading for it isn't enough: a count that was stopped part-way,
		// by something covering the number, has to be picked up again.)
		if (hold || ((props.value === target.current) && (props.value === current.current))) {
			return;
		}

		const from = current.current;
		const to = props.value;
		const amount = to - target.current;
		target.current = to;

		// Bigger changes take a little longer, but never long
		const motion = getMotion();
		const duration = motion === 'off' ? 0 : Math.min(200 + (Math.abs(to - from) * 15), 600);
		let start: number | null = null;
		let frame = requestAnimationFrame(function tick(now) {
			if (start === null) {
				start = now;
				setChange(motion === 'full' ? { id: now, amount: amount } : null);
			}
			const t = duration === 0 ? 1 : Math.min((now - start) / duration, 1);
			// Ease out, so the number settles onto its value
			const value = Math.round(from + ((to - from) * (1 - Math.pow(1 - t, 3))));
			current.current = value;
			setShown(value);
			if (t < 1) {
				frame = requestAnimationFrame(tick);
			}
		});

		return () => cancelAnimationFrame(frame);
	}, [ props.value, hold ]);

	return (
		<span className='counting-number'>
			{props.format ? props.format(shown) : shown}
			{
				props.showChange && change && (change.amount !== 0) ?
					<span
						key={change.id}
						className={change.amount < 0 ? 'counting-number-change loss' : 'counting-number-change gain'}
						aria-hidden={true}
						onAnimationEnd={() => setChange(null)}
					>
						{change.amount < 0 ? `−${-change.amount}` : `+${change.amount}`}
					</span>
					: null
			}
		</span>
	);
};
