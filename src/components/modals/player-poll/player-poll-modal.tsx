import { Button, Checkbox, Input } from 'antd';
import { CloseOutlined, PlusOutlined } from '@ant-design/icons';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Modal } from '@/components/modals/modal/modal';
import { PlayerPollLogic } from '@/logic/player-poll-logic';
import { TableHero } from '@/models/table';
import { useState } from 'react';

import './player-poll-modal.scss';

interface Props {
	/** The heroes who can be asked (the party) */
	heroes: TableHero[];
	onAsk: (question: string, options: string[], anonymous: boolean, heroIDs: string[]) => void;
	onClose: () => void;
}

/**
 * The director asks heroes a question, with a few answers to choose from; it goes on the table.
 */
export const PlayerPollModal = (props: Props) => {
	const [ question, setQuestion ] = useState('');
	const [ options, setOptions ] = useState<string[]>([ '', '' ]);
	const [ anonymous, setAnonymous ] = useState(false);
	// Everyone, unless the director picks
	const [ picked, setPicked ] = useState<string[] | null>(null);

	const players = props.heroes;
	const playerIDs = (picked ?? players.map(p => p.id)).filter(id => players.some(p => p.id === id));
	const checked = PlayerPollLogic.sanitize(question, options);

	const setOption = (n: number, value: string) => setOptions(options.map((o, i) => i === n ? value : o));

	return (
		<Modal
			content={
				<div className='player-poll-modal'>
					<HeaderText level={1}>Ask a Question</HeaderText>
					<Input
						placeholder='Question'
						value={question}
						maxLength={PlayerPollLogic.MAX_QUESTION_LENGTH}
						allowClear={true}
						onChange={e => setQuestion(e.target.value)}
					/>
					<HeaderText>Answers</HeaderText>
					{
						options.map((option, n) => (
							<div key={n} className='player-poll-option'>
								<Input
									placeholder={`Answer ${n + 1}`}
									value={option}
									maxLength={PlayerPollLogic.MAX_OPTION_LENGTH}
									onChange={e => setOption(n, e.target.value)}
								/>
								<Button
									icon={<CloseOutlined />}
									title='Remove this answer'
									disabled={options.length <= PlayerPollLogic.MIN_OPTIONS}
									onClick={() => setOptions(options.filter((_, i) => i !== n))}
								/>
							</div>
						))
					}
					<Button
						icon={<PlusOutlined />}
						disabled={options.length >= PlayerPollLogic.MAX_OPTIONS}
						onClick={() => setOptions([ ...options, '' ])}
					>
						Add an Answer
					</Button>
					<Checkbox checked={anonymous} onChange={e => setAnonymous(e.target.checked)}>
						Anonymous: show how many chose each answer, not who (players see the results when it ends)
					</Checkbox>
					<HeaderText>Who</HeaderText>
					{
						players.length === 0 ?
							<div className='ds-text dimmed-text'>The party has no heroes.</div>
							:
							<Checkbox.Group
								className='player-poll-players'
								value={playerIDs}
								options={players.map(p => ({ value: p.id, label: p.name }))}
								onChange={values => setPicked(values)}
							/>
					}
					<Button
						type='primary'
						block={true}
						disabled={!checked || (playerIDs.length === 0)}
						title={checked ? undefined : 'A question needs at least two different answers'}
						onClick={() => {
							props.onAsk(question, options, anonymous, playerIDs);
							props.onClose();
						}}
					>
						Ask
					</Button>
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
