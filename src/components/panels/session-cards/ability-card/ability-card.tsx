import { Button, Drawer, Tag } from 'antd';
import { ChatAbility, ChatEntry, ChatOutcome } from '@/models/player-chat';
import { AbilityModal } from '@/components/modals/ability/ability-modal';
import { AbilityOutcomeLogic } from '@/logic/ability-outcome-logic';
import { Hero } from '@/models/hero';
import { Markdown } from '@/components/controls/markdown/markdown';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { RollResult } from '@/components/panels/session-cards/roll-result/roll-result';
import { SessionCardHeader } from '@/components/panels/session-cards/session-card/session-card';
import { useState } from 'react';

import './ability-card.scss';

interface Props {
	entry: ChatEntry;
	ability: ChatAbility;
	/** The participant ID of whoever is looking */
	selfID: string;
	/** The heroes whoever is looking has, to show the whole ability as its hero has it (with their characteristics and kit) */
	heroes?: Hero[];
	/** Deal with what the ability did: one part of one target's (by its mini), or all of them; accepting, or skipping; only the director can */
	onResolveOutcome?: (miniID: string | null, part: number | null, accept: boolean) => void;
}

/**
 * An ability someone used, in the session chat: a summary (click it to see the whole ability), and what it did to each target,
 * which the director deals with part by part.
 */
export const AbilityCard = (props: Props) => {
	const [ showing, setShowing ] = useState(false);
	const used = props.ability;
	const resolve = props.onResolveOutcome;

	// What's still for the director to deal with, if anything
	const waiting = AbilityOutcomeLogic.getPendingCount(used.outcomes);
	const finished = AbilityOutcomeLogic.isFinished(used.outcomes);

	// What the ability did to each of its targets, part by part; the director deals with each part, or all of them at once
	const getOutcomes = (outcomes: ChatOutcome[]) => {
		const pending = outcomes.flatMap(o => o.parts).filter(p => p.status === 'pending');
		return (
			<div className='player-chat-outcomes'>
				{
					outcomes.map(outcome => (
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
															pending: 'Waiting for the director',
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
		);
	};

	return (
		<div className='player-chat-card player-chat-ability' data-entry-id={props.entry.id} data-waiting={waiting || undefined} data-finished={finished || undefined}>
			<button type='button' className='player-chat-ability-summary' title='Show the ability' onClick={() => setShowing(true)}>
				<SessionCardHeader
					label={<><b>{PlayerChatLogic.getSpeaker(props.entry, props.selfID)}</b> used</>}
					sentAt={props.entry.sentAt}
					tags={
						<>
							{finished ? <Tag color='green'>Done</Tag> : null}
							{(waiting > 0) && resolve ? <Tag color='gold'>{waiting} to do</Tag> : null}
						</>
					}
				/>
				<div className='player-chat-card-title'>{used.ability.name || 'Unnamed Ability'}</div>
				{used.targets.length > 0 ? <div className='player-chat-ability-targets'>Targets: {used.targets.join(', ')}</div> : null}
				{
					used.cost ?
						(
							used.cost.paid ?
								<div className='player-chat-ability-cost'>Spent {used.cost.amount} {used.cost.resource} ({used.cost.before} → {used.cost.before - used.cost.amount})</div>
								: <div className='player-chat-ability-cost short'>Not enough {used.cost.resource}: it costs {used.cost.amount}, and they had {used.cost.before} (nothing was spent)</div>
						)
						: null
				}
				{used.roll ? <RollResult roll={used.roll} /> : null}
				{/* (Worked out as the hero's sheet does it, with conditions in bold) */}
				<Markdown className='player-chat-ability-effect' text={used.effect} />
			</button>
			{used.outcomes && (used.outcomes.length > 0) ? getOutcomes(used.outcomes) : null}
			<Drawer open={showing} onClose={() => setShowing(false)} closeIcon={null} size={500} destroyOnHidden={true}>
				{
					showing ?
						<AbilityModal
							ability={used.ability}
							hero={props.heroes?.find(h => h.id === used.heroID)}
							roll={used.roll}
							onClose={() => setShowing(false)}
						/>
						: null
				}
			</Drawer>
		</div>
	);
};
