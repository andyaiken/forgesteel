import { TableLogic, TableViewer } from '@/logic/table-logic';
import { Button } from 'antd';
import { SessionCardHeader } from '@/components/panels/session-cards/session-card/session-card';
import { TableItem } from '@/models/table';

import './initiative-card.scss';

interface Props {
	item: TableItem;
	viewer: TableViewer;
	/** When it was put on the table (or, as a record, when it left) */
	sentAt: number;
	disabled?: boolean;
	/** Roll it; without this, whoever is looking can't */
	onRoll?: () => void;
	/** Take it off the table without rolling; only the director can */
	onRemove?: () => void;
}

/**
 * The director asking for initiative: anyone can roll it, once; the first roll sets which side acts first.
 */
export const InitiativeCard = (props: Props) => {
	const initiative = props.item.initiative!;

	return (
		<div className='player-chat-card player-chat-initiative' data-item-id={props.item.id} data-rolled={initiative.roll ? true : undefined}>
			<SessionCardHeader label={<><b>{TableLogic.getActorName(props.item.from, props.viewer)}</b> asked for initiative</>} sentAt={props.sentAt} />
			<div className='player-chat-card-title'>Initiative: {initiative.encounterName}</div>
			{
				initiative.roll && initiative.roller ?
					<>
						<div>{TableLogic.getActorName(initiative.roller, props.viewer)} rolled <b>{initiative.roll.total}</b> on a d10</div>
						<div className='player-chat-initiative-side'>
							{initiative.side === 'heroes' ? 'The heroes act first' : 'The monsters act first'}
						</div>
					</>
					:
					<div className='player-chat-card-row'>
						<span className='ds-text dimmed-text'>{props.onRoll || props.onRemove ? 'Roll a d10: on 6 or more, the heroes act first' : 'Nobody rolled'}</span>
						<span className='player-chat-card-buttons'>
							{props.onRemove ? <Button size='small' onClick={props.onRemove}>Remove</Button> : null}
							{props.onRoll ? <Button size='small' type='primary' disabled={props.disabled} onClick={props.onRoll}>Roll</Button> : null}
						</span>
					</div>
			}
		</div>
	);
};
