import { useEffect, useRef, useState } from 'react';
import { Characteristic } from '@/enums/characteristic';
import { getMotion } from '@/utils/motion';

import './characteristic-radar.scss';

interface Props {
	// The five scores, in the order Might, Agility, Reason, Intuition, Presence
	values: number[];
	// The scores to compare them with, in the same order, if there are any: drawn as a dashed outline behind
	ghost?: number[] | null;
	// What the ghost is, for the key under the radar ("the average of 6 similar monsters")
	ghostLabel?: string;
	// What to say in the key when there's nothing to compare with
	noGhostLabel?: string;
}

const characteristics = [ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ];

// A score runs from -5 at the centre to +5 at the rim, so 0 is the ring halfway out
const MIN = -5;
const MAX = 5;
const CX = 150;
const CY = 140;
const RADIUS = 100;
const RINGS = [ -4, -2, 0, 2, 4, 5 ];

const getPoint = (index: number, value: number, radius: number = RADIUS) => {
	const angle = (-Math.PI / 2) + ((index * 2 * Math.PI) / characteristics.length);
	const r = radius * ((Math.min(Math.max(value, MIN), MAX) - MIN) / (MAX - MIN));
	return { x: CX + (r * Math.cos(angle)), y: CY + (r * Math.sin(angle)) };
};

const getPoints = (values: number[]) => values.map((v, n) => getPoint(n, v)).map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

const format = (value: number) => (value > 0 ? `+${value}` : `${value}`);

// The values as they are drawn: they ease to new values, not jump. How they move follows the Motion option:
// off, they jump; subtle, they ease; full, they overshoot a little before settling.
const useEased = (target: number[]) => {
	const [ shown, setShown ] = useState(target);
	const current = useRef(target);
	const key = target.join(',');

	useEffect(() => {
		const from = current.current;
		const to = target;
		if (from.join(',') === key) {
			return;
		}

		const motion = getMotion();
		const duration = motion === 'off' ? 0 : (motion === 'full' ? 400 : 250);
		// Ease out; at full, go a little past the value and come back
		const overshoot = motion === 'full' ? 1.7 : 0;
		const ease = (t: number) => 1 + ((overshoot + 1) * Math.pow(t - 1, 3)) + (overshoot * Math.pow(t - 1, 2));
		let start: number | null = null;
		let frame = requestAnimationFrame(function tick(now) {
			if (start === null) {
				start = now;
			}
			const t = duration === 0 ? 1 : Math.min((now - start) / duration, 1);
			const e = t === 1 ? 1 : ease(t);
			const values = to.map((v, n) => (from[n] ?? v) + ((v - (from[n] ?? v)) * e));
			current.current = values;
			setShown(values);
			if (t < 1) {
				frame = requestAnimationFrame(tick);
			}
		});

		return () => cancelAnimationFrame(frame);
		// The key stands for the target's values
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ key ]);

	return shown;
};

/**
 * A creature's five characteristics as one shape, so that its build can be seen at a glance: a spike toward Might, a lean to Reason and Intuition.
 * A second set of scores can be drawn behind it as a dashed outline, to compare it with.
 * The shape eases to new scores as they change. How much it moves follows the Motion option.
 */
export const CharacteristicRadar = (props: Props) => {
	const shown = useEased(props.values);
	// With no ghost the outline rests on the shape itself, so that it grows out of it when one arrives
	const shownGhost = useEased(props.ghost ?? props.values);

	const description = characteristics.map((ch, n) => `${ch} ${format(props.values[n])}`).join(', ');

	return (
		<div className='characteristic-radar'>
			<svg viewBox='0 0 300 270' role='img' aria-label={`Characteristics: ${description}`}>
				{
					RINGS.map(ring => (
						<polygon key={ring} className={ring === 0 ? 'radar-ring zero' : 'radar-ring'} points={getPoints(characteristics.map(() => ring))} />
					))
				}
				{
					characteristics.map((ch, n) => {
						const rim = getPoint(n, MAX);
						return <line key={ch} className='radar-axis' x1={CX} y1={CY} x2={rim.x} y2={rim.y} />;
					})
				}
				<text className='radar-zero-label' x={getPoint(0, 0).x + 4} y={getPoint(0, 0).y - 3}>0</text>
				{props.ghost ? <polygon className='radar-ghost' points={getPoints(shownGhost)} /> : null}
				<polygon className='radar-shape' points={getPoints(shown)} />
				{
					characteristics.map((ch, n) => {
						const point = getPoint(n, shown[n]);
						return <circle key={ch} className='radar-point' cx={point.x} cy={point.y} r={4} />;
					})
				}
				{
					characteristics.map((ch, n) => {
						const label = getPoint(n, MAX, RADIUS + 22);
						return (
							<text key={ch} className='radar-label' x={label.x} y={label.y + 4} textAnchor='middle'>
								{ch.substring(0, 1)} <tspan className='radar-label-value'>{format(props.values[n])}</tspan>
							</text>
						);
					})
				}
			</svg>
			<div className='radar-key'>
				{
					props.ghost ?
						<><span className='radar-key-line' aria-hidden={true} /> {props.ghostLabel}</>
						:
						props.noGhostLabel
				}
			</div>
		</div>
	);
};
