import { ChatRoll } from '@/models/player-chat';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { RollState } from '@/enums/roll-state';
import { Tag } from 'antd';

import './roll-result.scss';

interface Props {
	roll: ChatRoll;
}

/**
 * How a roll came out, as the session chat shows it: the sum, then its tier, any double edge or bane, a critical, or a save's success.
 */
export const RollResult = (props: Props) => {
	const roll = props.roll;

	const tags: { label: string, color?: string }[] = [];
	if (roll.tier !== null) {
		tags.push({ label: `Tier ${roll.tier}` });
	}
	if ((roll.rollState === RollState.DoubleEdge) || (roll.rollState === RollState.DoubleBane)) {
		tags.push({ label: roll.rollState });
	}
	if (roll.critical) {
		tags.push({ label: 'Critical', color: 'green' });
	}
	if (roll.success !== null) {
		tags.push(roll.success ? { label: 'Success', color: 'green' } : { label: 'Failure', color: 'red' });
	}

	return (
		<div className='player-chat-roll-result'>
			<span>{PlayerRollLogic.formatRoll(roll)}</span>
			{tags.map(t => <Tag key={t.label} color={t.color}>{t.label}</Tag>)}
		</div>
	);
};
