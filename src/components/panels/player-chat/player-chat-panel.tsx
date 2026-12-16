import { Button, Drawer, Input, Select } from 'antd';
import { ChatEntry, ChatParticipant, ChatVoice, RollSpec } from '@/models/player-chat';
import { LockOutlined, SendOutlined } from '@ant-design/icons';
import { useEffect, useRef, useState } from 'react';
import { AbilityCard } from '@/components/panels/session-cards/ability-card/ability-card';
import { Characteristic } from '@/enums/characteristic';
import { Empty } from '@/components/controls/empty/empty';
import { Hero } from '@/models/hero';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerRollModal } from '@/components/modals/player-roll/player-roll-modal';
import { RollCard } from '@/components/panels/session-cards/roll-card/roll-card';
import { RollState } from '@/enums/roll-state';
import { Sourcebook } from '@/models/sourcebook';
import { TableItemCard } from '@/components/panels/table/table-item-card';
import { TableViewer } from '@/logic/table-logic';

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
	/** Make a roll nobody asked for; without this, the panel has no rolls */
	onRoll?: (spec: RollSpec, characteristic: Characteristic | null, rollState: RollState, modifier: number, itemID: string | null) => void;
	/** The heroes this user has, to show a used ability as its hero has it (with their characteristics and kit) */
	heroes?: Hero[];
	/** Who's looking, for the records of what was on the table */
	viewer: TableViewer;
	/** For showing items in the records of item offers */
	sourcebooks?: Sourcebook[];
}

// Messages from the same speaker this close together are shown as one run
const RUN_GAP = 5 * 60 * 1000;

const EVERYONE = '';
// In the voice picker: speaking as yourself, rather than as your hero in one of its languages
const SELF = '';
// The language a hero speaks in, unless the player picks another: the common tongue, if they know it
const COMMON_LANGUAGE = 'Caelian';

/**
 * Chat between connected players and the director: the messages, and a box to send one to everyone or one person.
 */
export const PlayerChatPanel = (props: Props) => {
	const [ to, setTo ] = useState<string>(EVERYONE);
	const [ text, setText ] = useState('');
	// SELF, or the language to speak in as the hero; null until the player picks
	const [ voice, setVoice ] = useState<string | null>(null);
	const listRef = useRef<HTMLDivElement>(null);
	// Whether the roll dialog is open
	const [ rolling, setRolling ] = useState(false);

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

	const getName = (participant: ChatParticipant) => PlayerChatLogic.getName(participant, props.selfID);
	const getSpeaker = (entry: ChatEntry) => PlayerChatLogic.getSpeaker(entry, props.selfID);

	// Rolls, abilities and the records of what was on the table are game items: cards across the whole width rather than speech
	const getCard = (entry: ChatEntry) => {
		if (entry.record) {
			return <TableItemCard item={entry.record} viewer={props.viewer} sentAt={entry.sentAt} record={true} sourcebooks={props.sourcebooks ?? []} />;
		}
		if (entry.ability) {
			return <AbilityCard entry={entry} ability={entry.ability} selfID={props.selfID} heroes={props.heroes} />;
		}
		if (entry.roll) {
			return <RollCard entry={entry} roll={entry.roll} selfID={props.selfID} />;
		}
		return null;
	};

	// A message someone said (not a game item)
	const isMessage = (entry: ChatEntry | undefined) => !!entry && !entry.notice && !entry.roll && !entry.ability && !entry.record;

	// Whether two messages in a row are from the same speaker, to the same people, in the same language, within a few minutes:
	// if so they're shown as one run of bubbles, with the speaker named once and the tail only on the last
	const isSameRun = (a: ChatEntry | undefined, b: ChatEntry | undefined) => isMessage(a) && isMessage(b)
		&& (a!.from.id === b!.from.id) && ((a!.hero ?? null) === (b!.hero ?? null)) && ((a!.to?.id ?? null) === (b!.to?.id ?? null))
		&& ((a!.language ?? null) === (b!.language ?? null)) && (Math.abs(b!.sentAt - a!.sentAt) < RUN_GAP);

	// Something someone said: a speech bubble, like a phone's messages (yours on the right)
	const getMessage = (entry: ChatEntry, n: number) => {
		const mine = entry.from.id === props.selfID;
		const first = !isSameRun(props.entries[n - 1], entry);
		const last = !isSameRun(entry, props.entries[n + 1]);
		return (
			<div
				key={entry.id}
				className={`player-chat-entry ${mine ? 'mine' : ''} ${entry.to ? 'private' : ''}`}
				data-first={first || undefined}
				data-last={last || undefined}
			>
				{
					first ?
						<div className='player-chat-entry-header'>
							{entry.to ? <LockOutlined className='player-chat-entry-private' title='Only the two of you can see this' /> : null}
							{mine && !entry.hero ? null : <span className='player-chat-entry-from'>{getSpeaker(entry)}</span>}
							{entry.to ? <span className='player-chat-entry-to'> to {getName(entry.to)}</span> : null}
							{entry.language ? <span className='player-chat-entry-language'> in {entry.language}</span> : null}
							<span className='player-chat-entry-time'>{PlayerChatLogic.formatTime(entry.sentAt)}</span>
						</div>
						: null
				}
				<div
					className={`player-chat-entry-text ${entry.garbled ? 'garbled' : ''}`}
					title={entry.garbled ? `You don't know ${entry.language}` : undefined}
				>
					{entry.text}
				</div>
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
						props.entries.map((entry, n) => entry.notice
							// Something that happened in the game: a line across the chat, not a speech bubble
							? <div key={entry.id} className='player-chat-notice'>{entry.notice} <span className='player-chat-entry-time'>{PlayerChatLogic.formatTime(entry.sentAt)}</span></div>
							: (entry.roll || entry.ability || entry.record)
								? <div key={entry.id}>{getCard(entry)}</div>
								: getMessage(entry, n))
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
							<Button disabled={props.disabled} onClick={() => setRolling(true)}>Roll</Button>
							: null
					}
				</div>
			</div>
			{
				props.onRoll ?
					<Drawer open={rolling} onClose={() => setRolling(false)} closeIcon={null} size={500} destroyOnHidden={true}>
						<PlayerRollModal
							characteristics={hero ? hero.characteristics : null}
							onRoll={props.onRoll}
							onClose={() => setRolling(false)}
						/>
					</Drawer>
					: null
			}
		</div>
	);
};
