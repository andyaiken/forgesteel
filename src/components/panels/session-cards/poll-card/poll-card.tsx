import { Button, Tag } from 'antd';
import { ChatEntry, ChatPoll } from '@/models/player-chat';
import { CheckOutlined } from '@ant-design/icons';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerPollLogic } from '@/logic/player-poll-logic';
import { SessionCardHeader } from '@/components/panels/session-cards/session-card/session-card';

import './poll-card.scss';

interface Props {
	entry: ChatEntry;
	poll: ChatPoll;
	/** The participant ID of whoever is looking */
	selfID: string;
	disabled?: boolean;
	/** Answer the poll (with an option, by index); without this, whoever is looking can't (such as the director) */
	onVote?: (option: number) => void;
	/** End the poll; only the director can */
	onClose?: () => void;
}

/**
 * The director asking players a question, in the session chat: its options, how many chose each, and (unless it's anonymous) who.
 * In an anonymous poll, players only see how it came out once it has ended.
 */
export const PollCard = (props: Props) => {
	const poll = props.poll;
	const tally = PlayerPollLogic.getTally(poll);
	const answered = poll.votes.length;
	const canVote = !!props.onVote && PlayerPollLogic.canVote(poll, props.selfID);
	const mine = poll.votes.find(v => v.player?.id === props.selfID)?.option ?? null;
	// The director's copy has everything; a player's copy of an open anonymous poll has only their own answer
	const showCounts = !poll.anonymous || poll.closed || !!props.onClose;
	const waiting = poll.players.filter(p => !poll.votes.some(v => v.player?.id === p.id));

	return (
		<div className='player-chat-card player-chat-poll' data-closed={poll.closed || undefined}>
			<SessionCardHeader
				label={<><b>{PlayerChatLogic.getSpeaker(props.entry, props.selfID)}</b> asked a question</>}
				sentAt={props.entry.sentAt}
				tags={
					(poll.anonymous || poll.closed) ?
						<>
							{poll.anonymous ? <Tag>Anonymous</Tag> : null}
							{poll.closed ? <Tag color='green'>Ended</Tag> : null}
						</>
						: null
				}
			/>
			<div className='player-chat-card-title'>{poll.question}</div>
			{
				poll.options.map((option, n) => {
					const count = tally[n];
					const voters = poll.anonymous ? [] : poll.votes.filter(v => (v.option === n) && v.player).map(v => PlayerChatLogic.getName(v.player!, props.selfID));
					const share = showCounts && (answered > 0) ? Math.round(100 * count / answered) : 0;
					return (
						<div key={n} className='player-chat-poll-option' data-mine={mine === n || undefined}>
							<div className='player-chat-poll-bar' style={{ width: `${share}%` }} />
							<div className='player-chat-poll-option-main'>
								<span className='player-chat-poll-option-text'>
									{mine === n ? <CheckOutlined title='Your answer' /> : null} {option}
								</span>
								{
									canVote ?
										<Button size='small' type='primary' disabled={props.disabled} onClick={() => props.onVote!(n)}>Choose</Button>
										: (showCounts ? <span className='player-chat-poll-count'>{count}</span> : null)
								}
							</div>
							{voters.length > 0 ? <div className='ds-text dimmed-text player-chat-poll-voters'>{voters.join(', ')}</div> : null}
						</div>
					);
				})
			}
			{
				poll.closed ?
					null
					:
					<div className='player-chat-card-row'>
						<span className='ds-text dimmed-text'>
							{
								poll.anonymous
									? `${answered} of ${poll.players.length} answered`
									: `Waiting for ${waiting.map(p => PlayerChatLogic.getName(p, props.selfID)).join(', ')}`
							}
						</span>
						{props.onClose ? <Button size='small' onClick={props.onClose}>End Poll</Button> : null}
					</div>
			}
		</div>
	);
};
