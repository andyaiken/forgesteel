import { Button, Drawer, Input, Select, Tag } from 'antd';
import { ChatEntry, ChatParticipant, ChatRoll, ChatRollRequest, ChatVoice, DIRECTOR_CHAT_ID, RollSpec } from '@/models/player-chat';
import { useEffect, useRef, useState } from 'react';
import { Characteristic } from '@/enums/characteristic';
import { Empty } from '@/components/controls/empty/empty';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { PlayerRollModal } from '@/components/modals/player-roll/player-roll-modal';
import { RollState } from '@/enums/roll-state';
import { SendOutlined } from '@ant-design/icons';

import './player-chat-panel.scss';

interface Props {
	entries: ChatEntry[];
	/** The participant ID of whoever is using this panel */
	selfID: string;
	/** Who they can send to (everyone else connected) */
	recipients: ChatParticipant[];
	disabled?: boolean;
	/**
	 * If the user is playing a hero: its name and the languages it knows (to say things as it),
	 * and its characteristics (to add to rolls)
	 */
	hero?: { name: string, languages: string[], characteristics: Partial<Record<Characteristic, number>> } | null;
	onSend: (to: string | null, text: string, voice: ChatVoice | null) => void;
	/** Make a roll (answering a request, or not); without this, the panel has no rolls */
	onRoll?: (spec: RollSpec, characteristic: Characteristic | null, rollState: RollState, modifier: number, requestID: string | null) => void;
	/** Ask some players for a roll, with these edges or banes; only the director can */
	onRequestRoll?: (spec: RollSpec, rollState: RollState, playerIDs: string[]) => void;
}

const EVERYONE = '';
// In the voice picker: speaking as yourself, rather than as your hero in one of its languages
const SELF = '';
// The language a hero speaks in, unless the player picks another: the common tongue, if they know it
const COMMON_LANGUAGE = 'Caelian';

const formatTime = (time: number) => new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/**
 * Chat between connected players and the director: the messages, and a box to send one to everyone or one person.
 */
export const PlayerChatPanel = (props: Props) => {
	const [ to, setTo ] = useState<string>(EVERYONE);
	const [ text, setText ] = useState('');
	// SELF, or the language to speak in as the hero; null until the player picks
	const [ voice, setVoice ] = useState<string | null>(null);
	const listRef = useRef<HTMLDivElement>(null);
	// The roll dialog: open to roll (answering a request, if there is one), or closed
	const [ rolling, setRolling ] = useState<{ request: ChatRollRequest | null } | null>(null);

	// If the person being talked to leaves, go back to everyone
	const recipient = props.recipients.some(r => r.id === to) ? to : EVERYONE;

	// Keep the latest message in view
	useEffect(() => {
		const list = listRef.current;
		if (list) {
			list.scrollTop = list.scrollHeight;
		}
	}, [ props.entries.length ]);

	// Speaking as yourself, or as the hero (when there is one) in a language it knows: the one picked, if the hero still knows it;
	// otherwise the common tongue, or failing that its first language
	const hero = props.hero ?? null;
	const languages = hero ? hero.languages : [];
	const defaultVoice = languages.includes(COMMON_LANGUAGE) ? COMMON_LANGUAGE : (languages[0] ?? SELF);
	const currentVoice = (voice !== null) && ((voice === SELF) || languages.includes(voice)) ? voice : defaultVoice;

	const send = () => {
		if (!text.trim() || props.disabled) {
			return;
		}
		props.onSend(recipient === EVERYONE ? null : recipient, text, currentVoice === SELF ? null : { language: currentVoice });
		setText('');
	};

	const getName = (participant: ChatParticipant) => {
		if (participant.id === props.selfID) {
			return 'You';
		}
		return participant.heroName ? `${participant.heroName} (${participant.name})` : participant.name;
	};

	// Who said a message: the hero, if it was said in character; otherwise just the player
	const getSpeaker = (entry: ChatEntry) => {
		if (entry.hero) {
			return entry.from.id === props.selfID ? `${entry.hero} (you)` : `${entry.hero} (${entry.from.name})`;
		}
		return entry.from.id === props.selfID ? 'You' : entry.from.name;
	};

	// Requests for a roll this user hasn't answered yet
	const pending = props.onRoll ? PlayerRollLogic.getPending(props.entries, props.selfID) : [];

	const formatBonus = (value: number) => value >= 0 ? `+ ${value}` : `- ${-value}`;

	const getRollText = (roll: ChatRoll) => {
		// The dice in brackets, if there's more than one and anything is added to them: (3 + 1) + 2 Might = 6
		const dice = roll.dice.join(' + ');
		if ((roll.dice.length === 1) && (roll.bonuses.length === 0)) {
			return dice;
		}
		const parts = [
			(roll.dice.length > 1) && (roll.bonuses.length > 0) ? `(${dice})` : dice,
			...roll.bonuses.map(b => `${formatBonus(b.value)} ${b.label}`)
		];
		return `${parts.join(' ')} = ${roll.total}`;
	};

	const getRollTags = (roll: ChatRoll) => {
		const tags: { label: string, color?: string }[] = [];
		if (roll.tier !== null) {
			tags.push({ label: `Tier ${roll.tier}` });
		}
		if ((roll.rollState === RollState.DoubleEdge) || (roll.rollState === RollState.DoubleBane)) {
			tags.push({ label: roll.rollState });
		}
		if (roll.critical) {
			tags.push({ label: 'Critical', color: 'green' });
		}
		if (roll.success !== null) {
			tags.push(roll.success ? { label: 'Success', color: 'green' } : { label: 'Failure', color: 'red' });
		}
		return tags;
	};

	// What was rolled, with the characteristic the roller chose (when there was a choice)
	const getRollTitle = (roll: ChatRoll) => roll.characteristic ? `Power roll + ${roll.characteristic}` : PlayerRollLogic.describe(roll.spec);

	const getRollResult = (roll: ChatRoll) => (
		<div className='player-chat-roll-result'>
			<span>{getRollText(roll)}</span>
			{getRollTags(roll).map(t => <Tag key={t.label} color={t.color}>{t.label}</Tag>)}
		</div>
	);

	// Rolls and requests for them are game items, shown across the whole width rather than as speech
	const getCard = (entry: ChatEntry) => {
		if (entry.roll) {
			return (
				<div className='player-chat-card'>
					<div className='player-chat-card-header'>
						<span><b>{getSpeaker(entry)}</b> rolled</span>
						<span className='player-chat-entry-time'>{formatTime(entry.sentAt)}</span>
					</div>
					<div className='player-chat-card-title'>{getRollTitle(entry.roll)}</div>
					{getRollResult(entry.roll)}
				</div>
			);
		}

		if (entry.request) {
			const request = entry.request;
			const results = request.results ?? [];
			const edges = (request.spec.kind === 'power') && (request.rollState !== RollState.Standard) ? ` (${request.rollState.toLowerCase()})` : '';
			return (
				<div className='player-chat-card'>
					<div className='player-chat-card-header'>
						<span><b>{getSpeaker(entry)}</b> asked for a roll</span>
						<span className='player-chat-entry-time'>{formatTime(entry.sentAt)}</span>
					</div>
					<div className='player-chat-card-title'>{PlayerRollLogic.describe(request.spec)}{edges}</div>
					{
						request.players.map(player => {
							const result = results.find(r => r.player.id === player.id);
							const pendingForMe = !result && (player.id === props.selfID) && !!props.onRoll;
							return (
								<div key={player.id} className='player-chat-card-row'>
									<div className='player-chat-card-roller'>
										{player.id === props.selfID ? 'You' : (result && result.hero ? `${result.hero} (${result.player.name})` : getName(player))}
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
												{getRollResult(result.roll)}
											</div>
											:
											(
												pendingForMe ?
													<Button size='small' type='primary' disabled={props.disabled} onClick={() => setRolling({ request: request })}>Roll</Button>
													: <div className='ds-text dimmed-text'>Waiting...</div>
											)
									}
								</div>
							);
						})
					}
				</div>
			);
		}

		return null;
	};

	const getEntryContent = (entry: ChatEntry) => {
		return (
			<div
				className={`player-chat-entry-text ${entry.garbled ? 'garbled' : ''}`}
				title={entry.garbled ? `You don't know ${entry.language}` : undefined}
			>
				{entry.text}
			</div>
		);
	};

	return (
		<div className='player-chat-panel'>
			<div className='player-chat-entries' ref={listRef}>
				{
					props.entries.length === 0 ?
						<Empty text='No messages yet' />
						:
						props.entries.map(entry => (entry.roll || entry.request)
							? <div key={entry.id}>{getCard(entry)}</div>
							: (
								<div key={entry.id} className={`player-chat-entry ${entry.from.id === props.selfID ? 'mine' : ''} ${entry.to ? 'private' : ''}`}>
									<div className='player-chat-entry-header'>
										<span className='player-chat-entry-from'>{getSpeaker(entry)}</span>
										{entry.to ? <span className='player-chat-entry-to'> to {getName(entry.to)}</span> : null}
										{entry.language ? <span className='player-chat-entry-language'> in {entry.language}</span> : null}
										<span className='player-chat-entry-time'>{formatTime(entry.sentAt)}</span>
									</div>
									{getEntryContent(entry)}
								</div>
							))
				}
			</div>
			{
				pending.map(request => (
					<div key={request.id} className='player-chat-request'>
						<div>The director asks you for a <b>{PlayerRollLogic.describe(request.spec)}</b></div>
						<Button type='primary' disabled={props.disabled} onClick={() => setRolling({ request: request })}>Roll</Button>
					</div>
				))
			}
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
				{
					hero && (languages.length > 0) ?
						<Select
							className='player-chat-voice'
							value={currentVoice}
							options={[
								{ value: SELF, label: 'As yourself' },
								...languages.map(l => ({ value: l, label: `As ${hero.name} in ${l}` }))
							]}
							optionRender={option => <div className='ds-text'>{option.data.label}</div>}
							onChange={setVoice}
						/>
						: null
				}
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
					{
						props.onRoll ?
							<Button title={props.onRequestRoll ? 'Roll, or ask players for a roll' : 'Roll'} disabled={props.disabled} onClick={() => setRolling({ request: null })}>Roll</Button>
							: null
					}
				</div>
			</div>
			{
				props.onRoll ?
					<Drawer open={!!rolling} onClose={() => setRolling(null)} closeIcon={null} size={500} destroyOnHidden={true}>
						<PlayerRollModal
							request={rolling?.request ?? null}
							characteristics={hero ? hero.characteristics : null}
							players={props.recipients.filter(r => r.id !== DIRECTOR_CHAT_ID)}
							onRoll={props.onRoll}
							onRequest={props.onRequestRoll}
							onClose={() => setRolling(null)}
						/>
					</Drawer>
					: null
			}
		</div>
	);
};
