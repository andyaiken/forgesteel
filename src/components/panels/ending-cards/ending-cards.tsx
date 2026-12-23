import { CSSProperties } from 'react';
import { Markdown } from '@/components/controls/markdown/markdown';
import { Montage } from '@/models/montage';
import { MontageLogic } from '@/logic/montage-logic';
import { ScaleColors } from '@/utils/scale-colors';
import { useChangeCount } from '@/hooks/use-change-count';

import './ending-cards.scss';

export type MontageEnding = 'Total Success' | 'Partial Success' | 'Total Failure';

const endings: { name: MontageEnding, key: keyof Montage['outcomes'], color: string }[] = [
	{ name: 'Total Success', key: 'totalSuccess', color: ScaleColors.good },
	{ name: 'Partial Success', key: 'partialSuccess', color: ScaleColors.middling },
	{ name: 'Total Failure', key: 'totalFailure', color: ScaleColors.bad }
];

interface Props {
	montage: Montage;
	// While a montage is being run: the ending it has reached, or null if it's still going
	ending?: MontageEnding | null;
	// The card being edited, which is lifted
	selected?: MontageEnding;
	onSelect?: (ending: MontageEnding) => void;
}

/**
 * The three ways a montage test can end, as three cards side by side.
 * When a test that's being run ends, the card for its ending is lifted and the other two step back.
 * How much it moves follows the Motion option.
 */
export const EndingCards = (props: Props) => {
	// What was drawn last time, to know when the test has just ended
	const changes = useChangeCount(props.ending);

	const cards = endings.map(ending => {
		const text = (props.montage.outcomes[ending.key] ?? '').trim();
		const victories = MontageLogic.getVictories(props.montage, ending.name);
		const reached = props.ending === ending.name;

		const classNames = [ 'ending-card' ];
		if (reached) {
			classNames.push('reached');
			if (changes > 0) {
				classNames.push('revealed');
			}
		} else if (props.ending) {
			classNames.push('missed');
		}
		if (props.selected === ending.name) {
			classNames.push('selected');
		}
		if (props.onSelect) {
			classNames.push('selectable');
		}

		const content = (
			<>
				<div className='ending-card-header'>
					{
						// When a card can be chosen, its name is the button: the text below can hold links and lists, which can't go inside one.
						// Clicking anywhere on the card chooses it too.
						props.onSelect ?
							<button type='button' className='ending-card-name card-select' aria-pressed={props.selected === ending.name} onClick={() => props.onSelect!(ending.name)}>
								{ending.name}
							</button>
							:
							<span className='ending-card-name'>{ending.name}</span>
					}
					<span className='ending-card-victories'>{victories === 0 ? 'No Victories' : `${victories} ${victories === 1 ? 'Victory' : 'Victories'}`}</span>
				</div>
				<div className='ending-card-text'>
					{text ? <Markdown text={text} useSpan={true} /> : <span className='ending-card-empty'>Nothing written yet</span>}
				</div>
			</>
		);

		const style = { '--ending-color': ending.color } as CSSProperties;
		return props.onSelect ?
			<div key={ending.name} className={classNames.join(' ')} style={style} onClick={() => props.onSelect!(ending.name)}>
				{content}
			</div>
			:
			<div key={ending.name} className={classNames.join(' ')} style={style}>
				{content}
			</div>;
	});

	return (
		<div className='ending-cards'>
			{cards}
		</div>
	);
};
