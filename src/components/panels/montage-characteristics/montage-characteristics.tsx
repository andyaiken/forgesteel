import { MontageLogic } from '@/logic/montage-logic';
import { MontageSection } from '@/models/montage';

import './montage-characteristics.scss';

interface Props {
	section: MontageSection;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/**
 * How often a section of a montage calls on each characteristic, as five bars, so that one it leans on or leaves out can be seen at a glance.
 * Twists might not come up, so they're a fainter part at the end of each bar.
 */
export const MontageCharacteristics = (props: Props) => {
	const counts = MontageLogic.getCharacteristicCounts(props.section);
	const max = Math.max(...counts.map(c => c.challenges + c.twists));
	if (max === 0) {
		return null;
	}

	const hasTwists = counts.some(c => c.twists > 0);

	return (
		<div className='montage-characteristics'>
			<div className='characteristic-counts' role='list'>
				{
					counts.map(c => {
						const total = c.challenges + c.twists;
						const parts = [ plural(c.challenges, 'challenge') ];
						if (hasTwists) {
							parts.push(plural(c.twists, 'twist'));
						}
						const description = `${c.characteristic}: ${parts.join(', ')}`;
						return (
							<div key={c.characteristic} className={total === 0 ? 'characteristic-count unused' : 'characteristic-count'} role='listitem' aria-label={description} title={description}>
								<div className='count-label'>
									<span>{c.characteristic}</span>
									<span className='count-value'>{total}</span>
								</div>
								<div className='count-bar'>
									<div className='count-challenges' style={{ width: `${(100 * c.challenges) / max}%` }} />
									<div className='count-twists' style={{ width: `${(100 * c.twists) / max}%` }} />
								</div>
							</div>
						);
					})
				}
			</div>
			<div className='count-key'>
				{hasTwists ? 'Challenges and twists (fainter) that call on each characteristic' : 'Challenges that call on each characteristic'}
			</div>
		</div>
	);
};
