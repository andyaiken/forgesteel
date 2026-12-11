import { Button, Input, Select } from 'antd';
import { ChatEntry, ChatParticipant } from '@/models/player-chat';
import { useEffect, useRef, useState } from 'react';
import { Empty } from '@/components/controls/empty/empty';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { SendOutlined } from '@ant-design/icons';

import './player-chat-panel.scss';

interface Props {
	entries: ChatEntry[];
	/** The participant ID of whoever is using this panel */
	selfID: string;
	/** Who they can send to (everyone else connected) */
	recipients: ChatParticipant[];
	disabled?: boolean;
	onSend: (to: string | null, text: string) => void;
}

const EVERYONE = '';

const formatTime = (time: number) => new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/**
 * Chat between connected players and the director: the messages, and a box to send one to everyone or one person.
 */
export const PlayerChatPanel = (props: Props) => {
	const [ to, setTo ] = useState<string>(EVERYONE);
	const [ text, setText ] = useState('');
	const listRef = useRef<HTMLDivElement>(null);

	// If the person being talked to leaves, go back to everyone
	const recipient = props.recipients.some(r => r.id === to) ? to : EVERYONE;

	// Keep the latest message in view
	useEffect(() => {
		const list = listRef.current;
		if (list) {
			list.scrollTop = list.scrollHeight;
		}
	}, [ props.entries.length ]);

	const send = () => {
		if (!text.trim() || props.disabled) {
			return;
		}
		props.onSend(recipient === EVERYONE ? null : recipient, text);
		setText('');
	};

	const getName = (participant: ChatParticipant) => participant.id === props.selfID ? 'You' : participant.name;

	return (
		<div className='player-chat-panel'>
			<div className='player-chat-entries' ref={listRef}>
				{
					props.entries.length === 0 ?
						<Empty text='No messages yet' />
						:
						props.entries.map(entry => (
							<div key={entry.id} className={`player-chat-entry ${entry.from.id === props.selfID ? 'mine' : ''} ${entry.to ? 'private' : ''}`}>
								<div className='player-chat-entry-header'>
									<span className='player-chat-entry-from'>{getName(entry.from)}</span>
									{entry.to ? <span className='player-chat-entry-to'> to {getName(entry.to)}</span> : null}
									<span className='player-chat-entry-time'>{formatTime(entry.sentAt)}</span>
								</div>
								<div className='player-chat-entry-text'>{entry.text}</div>
							</div>
						))
				}
			</div>
			<div className='player-chat-compose'>
				<Select
					className='player-chat-to'
					value={recipient}
					options={[
						{ value: EVERYONE, label: 'To everyone' },
						...props.recipients.map(r => ({ value: r.id, label: `To ${r.name}` }))
					]}
					optionRender={option => <div className='ds-text'>{option.data.label}</div>}
					onChange={setTo}
				/>
				<div className='player-chat-send'>
					<Input
						placeholder='Message'
						value={text}
						maxLength={PlayerChatLogic.MAX_LENGTH}
						disabled={props.disabled}
						onChange={e => setText(e.target.value)}
						onPressEnter={send}
					/>
					<Button type='primary' icon={<SendOutlined />} title='Send' disabled={props.disabled || !text.trim()} onClick={send} />
				</div>
			</div>
		</div>
	);
};
