import { ChatEntry, ChatInitiative } from '@/models/player-chat';
import { Button } from 'antd';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { SessionCardHeader } from '@/components/panels/session-cards/session-card/session-card';

import './initiative-card.scss';

interface Props {
	entry: ChatEntry;
	initiative: ChatInitiative;
	/** The participant ID of whoever is looking */
	selfID: string;
	disabled?: boolean;
	/** Roll it; without this, whoever is looking can't */
	onRoll?: () => void;
}

/**
 * The director asking for initiative, in the session chat: anyone can roll it, once; the first roll sets which side acts first.
 */
export const InitiativeCard = (props: Props) => {
	const initiative = props.initiative;

	return (
		<div className='player-chat-card player-chat-initiative' data-rolled={initiative.roll ? true : undefined}>
			<SessionCardHeader label={<><b>{PlayerChatLogic.getSpeaker(props.entry, props.selfID)}</b> asked for initiative</>} sentAt={props.entry.sentAt} />
			<div className='player-chat-card-title'>Initiative: {initiative.encounterName}</div>
			{
				initiative.roll && initiative.roller ?
					<>
						<div>{PlayerChatLogic.getName(initiative.roller, props.selfID)} rolled <b>{initiative.roll.total}</b> on a d10</div>
						<div className='player-chat-initiative-side'>
							{initiative.side === 'heroes' ? 'The heroes act first' : 'The monsters act first'}
						</div>
					</>
					:
					<div className='player-chat-card-row'>
						<span className='ds-text dimmed-text'>Roll a d10: on 6 or more, the heroes act first</span>
						{props.onRoll ? <Button size='small' type='primary' disabled={props.disabled} onClick={props.onRoll}>Roll</Button> : null}
					</div>
			}
		</div>
	);
};
