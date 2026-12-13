import { ChatEntry, ChatRollRequest } from '@/models/player-chat';
import { Button } from 'antd';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { RollResult } from '@/components/panels/session-cards/roll-result/roll-result';
import { RollState } from '@/enums/roll-state';
import { SessionCardHeader } from '@/components/panels/session-cards/session-card/session-card';

interface Props {
	entry: ChatEntry;
	request: ChatRollRequest;
	/** The participant ID of whoever is looking */
	selfID: string;
	disabled?: boolean;
	/** Answer the request; without this, whoever is looking can't (such as the director) */
	onRoll?: (request: ChatRollRequest) => void;
}

/**
 * The director asking some players for a roll, in the session chat: a line for each player, with their result once they've rolled.
 */
export const RollRequestCard = (props: Props) => {
	const request = props.request;
	const results = request.results ?? [];
	const edges = (request.spec.kind === 'power') && (request.rollState !== RollState.Standard) ? ` (${request.rollState.toLowerCase()})` : '';

	return (
		<div className='player-chat-card'>
			<SessionCardHeader label={<><b>{PlayerChatLogic.getSpeaker(props.entry, props.selfID)}</b> asked for a roll</>} sentAt={props.entry.sentAt} />
			<div className='player-chat-card-title'>{PlayerRollLogic.describe(request.spec)}{edges}</div>
			{
				request.players.map(player => {
					const result = results.find(r => r.player.id === player.id);
					const pendingForMe = !result && (player.id === props.selfID) && !!props.onRoll;
					return (
						<div key={player.id} className='player-chat-card-row'>
							<div className='player-chat-card-roller'>
								{player.id === props.selfID ? 'You' : (result && result.hero ? `${result.hero} (${result.player.name})` : PlayerChatLogic.getName(player, props.selfID))}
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
										pendingForMe ?
											<Button size='small' type='primary' disabled={props.disabled} onClick={() => props.onRoll!(request)}>Roll</Button>
											: <div className='ds-text dimmed-text'>Waiting...</div>
									)
							}
						</div>
					);
				})
			}
		</div>
	);
};
