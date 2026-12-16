import { Button, Tag } from 'antd';
import { TableLogic, TableViewer } from '@/logic/table-logic';
import { CheckOutlined } from '@ant-design/icons';
import { PlayerPollLogic } from '@/logic/player-poll-logic';
import { SessionCardHeader } from '@/components/panels/session-cards/session-card/session-card';
import { TableItem } from '@/models/table';

import './poll-card.scss';

interface Props {
	item: TableItem;
	viewer: TableViewer;
	/** When it was put on the table (or, as a record, when it left) */
	sentAt: number;
	disabled?: boolean;
	/** Answer the poll (with an option, by index); without this, whoever is looking can't (such as the director) */
	onVote?: (option: number) => void;
	/** End the poll; only the director can */
	onRemove?: () => void;
}

/**
 * The director asking heroes a question: its options, how many chose each, and (unless it's anonymous) who.
 * In an anonymous poll, players only see how it came out once it has ended.
 */
export const PollCard = (props: Props) => {
	const poll = props.item.poll!;
	const viewer = props.viewer;
	const heroID = viewer.director ? null : viewer.heroID;
	const tally = PlayerPollLogic.getTally(poll);
	const answered = poll.votes.length;
	const canVote = !!props.onVote && PlayerPollLogic.canVote(props.item, heroID);
	const mine = heroID ? (poll.votes.find(v => v.actor?.heroID === heroID)?.option ?? null) : null;
	// The director's copy has everything; a player's copy of an open anonymous poll has only their own answer
	const showCounts = !poll.anonymous || poll.closed || viewer.director;
	const waiting = props.item.heroes.filter(h => !PlayerPollLogic.hasVoted(poll, h.id));

	return (
		<div className='player-chat-card player-chat-poll' data-item-id={props.item.id} data-closed={poll.closed || undefined}>
			<SessionCardHeader
				label={<><b>{TableLogic.getActorName(props.item.from, viewer)}</b> asked a question</>}
				sentAt={props.sentAt}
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
					const voters = poll.anonymous ? [] : poll.votes.filter(v => (v.option === n) && v.actor).map(v => TableLogic.getActorName(v.actor!, viewer));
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
									? `${answered} of ${props.item.heroes.length} answered`
									: `Waiting for ${waiting.map(h => TableLogic.getHeroName(h, viewer)).join(', ').replace(/^You\b/, 'you')}`
							}
						</span>
						{props.onRemove ? <Button size='small' onClick={props.onRemove}>End Poll</Button> : null}
					</div>
			}
		</div>
	);
};
