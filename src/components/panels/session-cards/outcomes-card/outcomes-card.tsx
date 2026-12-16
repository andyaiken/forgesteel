import { Button, Tag } from 'antd';
import { AbilityOutcomeLogic } from '@/logic/ability-outcome-logic';
import { SessionCardHeader } from '@/components/panels/session-cards/session-card/session-card';
import { TableItem } from '@/models/table';

import './outcomes-card.scss';

interface Props {
	item: TableItem;
	/** When it was put on the table (or, as a record, when it left) */
	sentAt: number;
	/** Deal with what the ability did: one part of one target's (by its mini), or all of them; accepting, or skipping */
	onResolve?: (miniID: string | null, part: number | null, accept: boolean) => void;
	/** Take it off the table, leaving what's left undone; only the director can */
	onRemove?: () => void;
}

/**
 * What an ability did to each of its targets, part by part, for the director to apply or skip (only the director sees this).
 */
export const OutcomesCard = (props: Props) => {
	const outcomes = props.item.outcomes!;
	const resolve = props.onResolve;
	const waiting = AbilityOutcomeLogic.getPendingCount(outcomes.outcomes);
	const pending = outcomes.outcomes.flatMap(o => o.parts).filter(p => p.status === 'pending');

	return (
		<div className='player-chat-card player-chat-outcomes-card' data-item-id={props.item.id}>
			<SessionCardHeader
				label={<><b>{outcomes.actorName}</b> used {outcomes.abilityName || 'an ability'}</>}
				sentAt={props.sentAt}
				tags={(waiting > 0) && resolve ? <Tag color='gold'>{waiting} to do</Tag> : (waiting === 0 ? <Tag color='green'>Done</Tag> : null)}
			/>
			<div className='player-chat-outcomes'>
				{
					outcomes.outcomes.map(outcome => (
						<div key={outcome.miniID} className='player-chat-outcome'>
							<div className='player-chat-outcome-name'>{outcome.name}</div>
							{outcome.parts.length === 0 ? <div className='player-chat-outcome-part' data-status='none'><span className='player-chat-outcome-text'>No effect</span></div> : null}
							{
								outcome.parts.map((part, n) => (
									<div key={n} className='player-chat-outcome-part' data-kind={part.kind} data-status={part.status}>
										<span className='player-chat-outcome-text'>{part.text}</span>
										{
											(part.status === 'pending') && resolve ?
												<span className='player-chat-outcome-buttons'>
													<Button size='small' type='primary' onClick={() => resolve(outcome.miniID, n, true)}>{part.kind === 'auto' ? 'Apply' : 'Done'}</Button>
													<Button size='small' onClick={() => resolve(outcome.miniID, n, false)}>Skip</Button>
												</span>
												:
												<span className='player-chat-outcome-status'>
													{
														{
															pending: resolve ? 'Waiting for the director' : 'Not done',
															done: (part.kind === 'auto') ? 'Applied' : 'Done',
															dismissed: 'Skipped',
															none: ''
														}[part.status]
													}
												</span>
										}
									</div>
								))
							}
						</div>
					))
				}
				{
					resolve && (pending.length > 1) ?
						<div className='player-chat-outcome-all'>
							{
								(pending.filter(p => p.kind === 'auto').length > 1) ?
									<Button size='small' type='primary' onClick={() => resolve(null, null, true)}>Apply all</Button>
									: null
							}
							<Button size='small' onClick={() => resolve(null, null, false)}>Skip all</Button>
						</div>
						: null
				}
			</div>
			{
				props.onRemove ?
					<div className='player-chat-card-row player-chat-card-actions'>
						<Button size='small' onClick={props.onRemove}>Remove</Button>
					</div>
					: null
			}
		</div>
	);
};
