import { ChatAbility, ChatEntry } from '@/models/player-chat';
import { AbilityModal } from '@/components/modals/ability/ability-modal';
import { Drawer } from 'antd';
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
}

/**
 * An ability someone used, in the session chat: a summary (click it to see the whole ability).
 * What it did to each target goes on the table, for the director (see OutcomesCard).
 */
export const AbilityCard = (props: Props) => {
	const [ showing, setShowing ] = useState(false);
	const used = props.ability;
	const riders = used.cost?.riders ?? [];
	const surges = used.surges ?? null;
	const surgesSpent = surges ? surges.damage + (surges.potency ? 2 : 0) : 0;
	const surgeEffects = surges ? [ surges.damage > 0 ? `+${surges.damage * surges.each} damage` : '', surges.potency ? 'potency +1' : '' ].filter(e => !!e) : [];

	return (
		<div className='player-chat-card player-chat-ability' data-entry-id={props.entry.id}>
			<button type='button' className='player-chat-ability-summary' title='Show the ability' onClick={() => setShowing(true)}>
				<SessionCardHeader
					label={<><b>{PlayerChatLogic.getSpeaker(props.entry, props.selfID)}</b> used</>}
					sentAt={props.entry.sentAt}
				/>
				<div className='player-chat-card-title'>{used.ability.name || 'Unnamed Ability'}</div>
				{used.targets.length > 0 ? <div className='player-chat-ability-targets'>Targets: {used.targets.join(', ')}</div> : null}
				{
					used.cost ?
						(
							used.cost.paid ?
								<div className='player-chat-ability-cost'>Spent {used.cost.amount} {used.cost.resource} ({used.cost.before} → {used.cost.before - used.cost.amount})</div>
								: <div className='player-chat-ability-cost short'>Not enough {used.cost.resource}: it costs {used.cost.amount}, and they had {used.cost.before} (nothing was spent{riders.length > 0 ? ', so its extra costs don\'t apply' : ''})</div>
						)
						: null
				}
				{
					used.cost && used.cost.paid && (riders.length > 0) ?
						<ul className='player-chat-ability-riders'>
							{riders.map((r, n) => <li key={n}><b>{r.name || 'Extra'}{r.times > 1 ? ` ×${r.times}` : ''}</b> ({r.amount * r.times}){r.effect ? <>: {r.effect}</> : null}</li>)}
						</ul>
						: null
				}
				{
					surges ?
						<div className='player-chat-ability-cost'>
							Spent {surgesSpent} surge{surgesSpent === 1 ? '' : 's'} ({surges.before} → {surges.before - surgesSpent}): {surgeEffects.join(' and ')} for {surges.target ?? 'one target'}
						</div>
						: null
				}
				{used.roll ? <RollResult roll={used.roll} /> : null}
				{/* (Worked out as the hero's sheet does it, with conditions in bold) */}
				<Markdown className='player-chat-ability-effect' text={used.effect} />
			</button>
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
