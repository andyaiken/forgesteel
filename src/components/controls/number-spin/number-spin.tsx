import { CSSProperties, ReactNode, useState } from 'react';
import { MinusCircleOutlined, PlusCircleOutlined } from '@ant-design/icons';
import { Popover, Statistic } from 'antd';

import './number-spin.scss';

interface Props {
	disabled?: boolean;
	label?: string;
	value: number;
	suffix?: ReactNode;
	steps?: number[];
	min?: number;
	max?: number;
	children?: ReactNode;
	style?: CSSProperties;
	format?: (value: number) => string;
	// The range the value is suggested to be in, shown as a faint tick under the figure
	suggested?: { min: number, max: number } | null;
	onChange: (value: number) => void;
}

/**
 * Where a value is beside what's suggested for it: the suggestion is a tick in the middle of a short line, and the value is a dot that slides along it.
 */
const SuggestionTick = (props: { value: number, min: number, max: number }) => {
	const middle = (props.min + props.max) / 2;
	// From nothing to twice what's suggested. A small number still has some room either side
	const reach = Math.max(middle, 5);
	const getPosition = (value: number) => Math.min(Math.max(50 + (((value - middle) / reach) * 50), 0), 100);

	return (
		<div className='suggestion-tick'>
			<div className='suggestion-line'>
				<div className='suggestion-range' style={{ left: `${getPosition(props.min)}%`, right: `${100 - getPosition(props.max)}%` }} />
				<div className='suggestion-value' style={{ left: `${getPosition(props.value)}%` }} />
			</div>
			<div className='suggestion-label'>Suggested {props.min === props.max ? props.min : `${props.min}–${props.max}`}</div>
		</div>
	);
};

export const NumberSpin = (props: Props) => {
	// Which way the value last went while it was being shown, and how many times it has changed: the figure rolls in from that side.
	// A value that's there from the start doesn't roll
	const [ seen, setSeen ] = useState({ value: props.value, direction: '', changes: 0 });
	if (seen.value !== props.value) {
		setSeen({ value: props.value, direction: (props.value > seen.value) ? 'up' : 'down', changes: seen.changes + 1 });
	}
	// The class alternates so that the same direction twice running rolls twice
	const rolled = seen.direction ? ` rolled-${seen.direction}-${seen.changes % 2}` : '';

	const onChange = (step: number, delta: number) => {
		const change = step * delta;
		let value = props.value + change;
		if (props.min !== undefined) {
			value = Math.max(value, props.min);
		}
		if (props.max !== undefined) {
			value = Math.min(value, props.max);
		}
		props.onChange(value);
	};

	let canDown = true;
	if (props.min !== undefined) {
		canDown = props.value > props.min;
	}
	let canUp = true;
	if (props.max !== undefined) {
		canUp = props.value < props.max;
	}

	const steps = props.steps || [ 1 ];
	const ascending = [ ...steps ].sort((a, b) => a - b);
	const descending = [ ...steps ].sort((a, b) => b - a);

	return (
		<div className={props.disabled ? 'number-spin disabled' : 'number-spin'} style={props.style}>
			<div className='spin-buttons'>
				{
					descending.map((step, n) => (
						<Popover key={n} trigger='hover' content={`-${step}`}>
							<MinusCircleOutlined
								className={canDown ? 'spin-button' : 'spin-button disabled'}
								onClick={() => onChange(step, -1)}
							/>
						</Popover>
					))
				}
			</div>
			{
				props.children ?
					props.children
					:
					<div className={`spin-middle${rolled}`}>
						<Statistic
							title={props.label}
							value={props.format ? props.format(props.value) : props.value}
							suffix={props.suffix}
						/>
						{props.suggested ? <SuggestionTick value={props.value} min={props.suggested.min} max={props.suggested.max} /> : null}
					</div>
			}
			<div className='spin-buttons'>
				{
					ascending.map((step, n) => (
						<Popover key={n} trigger='hover' content={`+${step}`}>
							<PlusCircleOutlined
								className={canUp ? 'spin-button' : 'spin-button disabled'}
								onClick={() => onChange(step, +1)}
							/>
						</Popover>
					))
				}
			</div>
		</div>
	);
};
