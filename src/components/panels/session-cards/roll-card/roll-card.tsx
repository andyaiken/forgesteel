import { ChatEntry, ChatRoll } from '@/models/player-chat';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { RollResult } from '@/components/panels/session-cards/roll-result/roll-result';
import { SessionCardHeader } from '@/components/panels/session-cards/session-card/session-card';

interface Props {
	entry: ChatEntry;
	roll: ChatRoll;
	/** The participant ID of whoever is looking */
	selfID: string;
}

/**
 * A roll someone made, in the session chat.
 */
export const RollCard = (props: Props) => {
	return (
		<div className='player-chat-card'>
			<SessionCardHeader label={<><b>{PlayerChatLogic.getSpeaker(props.entry, props.selfID)}</b> rolled</>} sentAt={props.entry.sentAt} />
			{/* What was rolled, with the characteristic the roller chose (when there was a choice) */}
			<div className='player-chat-card-title'>{props.roll.characteristic ? `Power roll + ${props.roll.characteristic}` : PlayerRollLogic.describe(props.roll.spec)}</div>
			<RollResult roll={props.roll} />
		</div>
	);
};
