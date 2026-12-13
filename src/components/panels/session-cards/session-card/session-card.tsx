import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { ReactNode } from 'react';

import './session-card.scss';

interface Props {
	/** Who did what, such as "Keth (Ann) rolled" */
	label: ReactNode;
	sentAt: number;
	/** Shown before the time, such as whether an ability's results are done */
	tags?: ReactNode;
}

/**
 * The top line of a card in the session chat (a roll, a request for one, an ability, initiative): who did what, and when.
 * The card itself is a div with the class `player-chat-card`, which these styles give its frame.
 */
export const SessionCardHeader = (props: Props) => {
	return (
		<div className='player-chat-card-header'>
			<span>{props.label}</span>
			{
				props.tags ?
					<span className='player-chat-card-header-tags'>
						{props.tags}
						<span className='player-chat-entry-time'>{PlayerChatLogic.formatTime(props.sentAt)}</span>
					</span>
					: <span className='player-chat-entry-time'>{PlayerChatLogic.formatTime(props.sentAt)}</span>
			}
		</div>
	);
};
