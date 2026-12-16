import { TableLogic, TableViewer } from '@/logic/table-logic';
import { Button } from 'antd';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { RollResult } from '@/components/panels/session-cards/roll-result/roll-result';
import { RollState } from '@/enums/roll-state';
import { SessionCardHeader } from '@/components/panels/session-cards/session-card/session-card';
import { TableItem } from '@/models/table';

interface Props {
	item: TableItem;
	viewer: TableViewer;
	/** When it was put on the table (or, as a record, when it left) */
	sentAt: number;
	/** True for its record in the log, once it has left the table */
	record?: boolean;
	disabled?: boolean;
	/** Answer the request; without this, whoever is looking can't (such as the director) */
	onRoll?: () => void;
	/** Stop waiting for it; only the director can */
	onRemove?: () => void;
}

/**
 * The director asking some heroes for a roll: a line for each hero, with their result once they've rolled.
 */
export const RollRequestCard = (props: Props) => {
	const request = props.item.request!;
	const edges = (request.spec.kind === 'power') && (request.rollState !== RollState.Standard) ? ` (${request.rollState.toLowerCase()})` : '';

	return (
		<div className='player-chat-card' data-item-id={props.item.id}>
			<SessionCardHeader label={<><b>{TableLogic.getActorName(props.item.from, props.viewer)}</b> asked for a roll</>} sentAt={props.sentAt} />
			<div className='player-chat-card-title'>{PlayerRollLogic.describe(request.spec)}{edges}</div>
			{
				props.item.heroes.map(hero => {
					const result = request.results.find(r => r.actor.heroID === hero.id);
					const mine = !props.viewer.director && (props.viewer.heroID === hero.id);
					return (
						<div key={hero.id} className='player-chat-card-row'>
							<div className='player-chat-card-roller'>
								{result ? TableLogic.getActorName(result.actor, props.viewer) : TableLogic.getHeroName(hero, props.viewer)}
							</div>
							{
								result ?
									<div>
										{
											// Which characteristic they chose, when the sum doesn't already show it (it added nothing)
											result.roll.characteristic && (request.spec.characteristics.length > 1) && !result.roll.bonuses.some(b => b.label === result.roll.characteristic) ?
												<div className='ds-text dimmed-text'>+ {result.roll.characteristic}</div>
												: null
										}
										<RollResult roll={result.roll} />
									</div>
									:
									(
										mine && props.onRoll ?
											<Button size='small' type='primary' disabled={props.disabled} onClick={props.onRoll}>Roll</Button>
											: <div className='ds-text dimmed-text'>{props.record ? 'Didn\'t roll' : 'Waiting...'}</div>
									)
							}
						</div>
					);
				})
			}
			{
				props.onRemove ?
					<div className='player-chat-card-row player-chat-card-actions'>
						<Button size='small' onClick={props.onRemove}>Stop Waiting</Button>
					</div>
					: null
			}
		</div>
	);
};
