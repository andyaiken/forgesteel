import { CSSProperties } from 'react';
import { Markdown } from '@/components/controls/markdown/markdown';
import { NegotiationLogic } from '@/logic/negotiation-logic';
import { ScaleColors } from '@/utils/scale-colors';
import { useChangeCount } from '@/hooks/use-change-count';

import './outcome-ladder.scss';

// Interest runs from 0 ("No, and...") to 5 ("Yes, and..."): its colour says which kind of answer that is.
// The two "no"s are bad, the two answers with a "but" are middling, and the two "yes"es are good.
export const getInterestColor = (interest: number) => {
	if (interest <= 1) {
		return ScaleColors.bad;
	}
	return interest >= 4 ? ScaleColors.good : ScaleColors.middling;
};

interface Props {
	outcomes: string[];
	// The NPC's interest now: its rung is the one the negotiation would end on
	interest?: number;
	// The interest the negotiation starts at, marked on its rung
	start?: number;
	// The rung being edited, which is lifted
	selected?: number;
	onSelect?: (interest: number) => void;
}

/**
 * The six ways a negotiation can end, as rungs of a ladder from "Yes, and..." at the top to "No, and..." at the bottom.
 * How much it moves follows the Motion option.
 */
export const OutcomeLadder = (props: Props) => {
	// What was drawn last time, to know when the interest has just reached a rung
	const changes = useChangeCount(props.interest);

	const rungs = [];
	for (let n = 5; n >= 0; --n) {
		const name = NegotiationLogic.getDefaultOutcome(n);
		const text = (props.outcomes[n] ?? '').trim();
		const current = props.interest === n;
		const classNames = [ 'rung' ];
		if (current) {
			classNames.push('current');
			if (changes > 0) {
				classNames.push('reached');
			}
		}
		if (props.selected === n) {
			classNames.push('selected');
		}
		if (props.onSelect) {
			classNames.push('selectable');
		}

		const content = (
			<>
				<div className='rung-step'>{n}</div>
				<div className='rung-content'>
					<div className='rung-name'>
						{
							// When a rung can be chosen, its name is the button: the text below can hold links and lists, which can't go inside one.
							// Clicking anywhere on the rung chooses it too.
							props.onSelect ?
								<button type='button' className='card-select' aria-pressed={props.selected === n} onClick={() => props.onSelect!(n)}>
									{name}
								</button>
								:
								name
						}
						{props.start === n ? <span className='rung-tag'>starts here</span> : null}
						{current && (props.start !== undefined) ? <span className='rung-tag now'>now</span> : null}
					</div>
					{text && (text !== name) ? <div className='rung-text'><Markdown text={text} useSpan={true} /></div> : null}
				</div>
			</>
		);

		const style = { '--rung-color': getInterestColor(n) } as CSSProperties;
		rungs.push(
			props.onSelect ?
				<div key={n} className={classNames.join(' ')} style={style} onClick={() => props.onSelect!(n)}>
					{content}
				</div>
				:
				<div key={current ? `${n}-${changes}` : n} className={classNames.join(' ')} style={style}>
					{content}
				</div>
		);
	}

	return (
		<div className={`outcome-ladder ${props.interest !== undefined ? 'running' : ''}`}>
			{rungs}
		</div>
	);
};
