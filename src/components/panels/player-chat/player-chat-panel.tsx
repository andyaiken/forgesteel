import { Button, Drawer, Dropdown, Input, Select } from 'antd';
import { ChatEntry, ChatParticipant, ChatRollRequest, ChatVoice, DIRECTOR_CHAT_ID, RollSpec } from '@/models/player-chat';
import { LockOutlined, PlusOutlined, SendOutlined } from '@ant-design/icons';
import { useEffect, useRef, useState } from 'react';
import { AbilityCard } from '@/components/panels/session-cards/ability-card/ability-card';
import { Characteristic } from '@/enums/characteristic';
import { Empty } from '@/components/controls/empty/empty';
import { Hero } from '@/models/hero';
import { InitiativeCard } from '@/components/panels/session-cards/initiative-card/initiative-card';
import { Item } from '@/models/item';
import { OfferCard } from '@/components/panels/session-cards/offer-card/offer-card';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerItemOfferModal } from '@/components/modals/player-item-offer/player-item-offer-modal';
import { PlayerPollLogic } from '@/logic/player-poll-logic';
import { PlayerPollModal } from '@/components/modals/player-poll/player-poll-modal';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { PlayerRollModal } from '@/components/modals/player-roll/player-roll-modal';
import { PollCard } from '@/components/panels/session-cards/poll-card/poll-card';
import { RollCard } from '@/components/panels/session-cards/roll-card/roll-card';
import { RollRequestCard } from '@/components/panels/session-cards/roll-request-card/roll-request-card';
import { RollState } from '@/enums/roll-state';
import { Sourcebook } from '@/models/sourcebook';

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
	/** The heroes this user has, to show a used ability as its hero has it (with their characteristics and kit) */
	heroes?: Hero[];
	/** Deal with what an ability did (by chat entry): one part of one target's (by its mini), or all of them; accepting, or skipping; only the director can */
	onResolveOutcome?: (entryID: string, miniID: string | null, part: number | null, accept: boolean) => void;
	/** Roll the initiative the director asked for (by chat entry); anyone can */
	onRollInitiative?: (entryID: string) => void;
	/** Ask some players a question with options to choose from; only the director can */
	onRequestPoll?: (question: string, options: string[], anonymous: boolean, playerIDs: string[]) => void;
	/** Answer a poll (by chat entry) with one of its options (by index) */
	onVote?: (entryID: string, option: number) => void;
	/** End a poll (by chat entry); only the director can */
	onClosePoll?: (entryID: string) => void;
	/** For showing items, and (for the director) choosing them to offer */
	sourcebooks?: Sourcebook[];
	/** Offer some items to some players, with a note; only the director can */
	onOfferItems?: (note: string, lots: { item: Item, count: number }[], playerIDs: string[]) => void;
	/** Take one of an offer's items (by chat entry and lot) for your hero */
	onTakeItem?: (entryID: string, lotID: string) => void;
	/** End an item offer (by chat entry); only the director can */
	onCloseOffer?: (entryID: string) => void;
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
	// The roll dialog: open to roll (answering a request, if there is one), or closed
	const [ rolling, setRolling ] = useState<{ request: ChatRollRequest | null, mode?: 'roll' | 'ask' } | null>(null);
	// The director's dialog for asking a question
	const [ polling, setPolling ] = useState(false);
	// The director's dialog for offering items
	const [ offering, setOffering ] = useState(false);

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

	// Requests for a roll this user hasn't answered yet
	const pending = props.onRoll ? PlayerRollLogic.getPending(props.entries, props.selfID) : [];
	// Polls this user hasn't answered yet
	const pendingPolls = props.onVote ? PlayerPollLogic.getPending(props.entries, props.selfID) : [];

	// What can be done beside sending a message
	const actions: { key: string, label: string, onClick: () => void }[] = [];
	if (props.onRoll) {
		actions.push({ key: 'roll', label: props.onRequestRoll ? 'Send a Roll' : 'Roll', onClick: () => setRolling({ request: null, mode: 'roll' }) });
	}
	if (props.onRoll && props.onRequestRoll) {
		actions.push({ key: 'ask', label: 'Ask for a Roll', onClick: () => setRolling({ request: null, mode: 'ask' }) });
	}
	if (props.onRequestPoll) {
		actions.push({ key: 'poll', label: 'Ask a Question', onClick: () => setPolling(true) });
	}
	if (props.onOfferItems) {
		actions.push({ key: 'offer', label: 'Offer Items', onClick: () => setOffering(true) });
	}

	// Rolls, requests for them, abilities and initiative are game items: cards across the whole width rather than speech
	const getCard = (entry: ChatEntry) => {
		if (entry.initiative) {
			return (
				<InitiativeCard
					entry={entry}
					initiative={entry.initiative}
					selfID={props.selfID}
					disabled={props.disabled}
					onRoll={props.onRollInitiative ? () => props.onRollInitiative!(entry.id) : undefined}
				/>
			);
		}
		if (entry.poll) {
			return (
				<PollCard
					entry={entry}
					poll={entry.poll}
					selfID={props.selfID}
					disabled={props.disabled}
					onVote={props.onVote ? option => props.onVote!(entry.id, option) : undefined}
					onClose={props.onClosePoll ? () => props.onClosePoll!(entry.id) : undefined}
				/>
			);
		}
		if (entry.offer) {
			return (
				<OfferCard
					entry={entry}
					offer={entry.offer}
					selfID={props.selfID}
					sourcebooks={props.sourcebooks ?? []}
					disabled={props.disabled}
					onTake={props.onTakeItem ? lotID => props.onTakeItem!(entry.id, lotID) : undefined}
					onClose={props.onCloseOffer ? () => props.onCloseOffer!(entry.id) : undefined}
				/>
			);
		}
		if (entry.ability) {
			return (
				<AbilityCard
					entry={entry}
					ability={entry.ability}
					selfID={props.selfID}
					heroes={props.heroes}
					onResolveOutcome={props.onResolveOutcome ? (miniID, part, accept) => props.onResolveOutcome!(entry.id, miniID, part, accept) : undefined}
				/>
			);
		}
		if (entry.roll) {
			return <RollCard entry={entry} roll={entry.roll} selfID={props.selfID} />;
		}
		if (entry.request) {
			return (
				<RollRequestCard
					entry={entry}
					request={entry.request}
					selfID={props.selfID}
					disabled={props.disabled}
					onRoll={props.onRoll ? request => setRolling({ request: request }) : undefined}
				/>
			);
		}
		return null;
	};

	// A message someone said (not a game item)
	const isMessage = (entry: ChatEntry | undefined) => !!entry && !entry.notice && !entry.roll && !entry.request && !entry.ability && !entry.initiative && !entry.poll && !entry.offer;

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
							: (entry.roll || entry.request || entry.ability || entry.initiative || entry.poll || entry.offer)
								? <div key={entry.id}>{getCard(entry)}</div>
								: getMessage(entry, n))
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
			{
				pendingPolls.map(entry => (
					<div key={entry.id} className='player-chat-request player-chat-request-poll'>
						<div>The director asks: <b>{entry.poll!.question}</b></div>
						<div className='player-chat-request-options'>
							{
								entry.poll!.options.map((option, n) => (
									<Button key={n} size='small' type='primary' disabled={props.disabled} onClick={() => props.onVote!(entry.id, n)}>{option}</Button>
								))
							}
						</div>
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
						// With only a roll to make (as a player), a button for it; with more to do (as the director), a menu
						actions.length === 1 ?
							<Button disabled={props.disabled} onClick={actions[0].onClick}>{actions[0].label}</Button>
							: null
					}
					{
						actions.length > 1 ?
							<Dropdown
								menu={{
									items: actions.map(a => ({ key: a.key, label: a.label })),
									onClick: e => actions.find(a => a.key === e.key)?.onClick()
								}}
								trigger={[ 'click' ]}
								placement='topRight'
								rootClassName='player-chat-actions-menu'
								disabled={props.disabled}
							>
								<Button className='player-chat-actions' icon={<PlusOutlined />} title='Roll, ask for a roll, ask a question, or offer items' />
							</Dropdown>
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
							mode={rolling?.mode}
							onClose={() => setRolling(null)}
						/>
					</Drawer>
					: null
			}
			{
				props.onRequestPoll ?
					<Drawer open={polling} onClose={() => setPolling(false)} closeIcon={null} size={500} destroyOnHidden={true}>
						<PlayerPollModal
							players={props.recipients.filter(r => r.id !== DIRECTOR_CHAT_ID)}
							onAsk={props.onRequestPoll}
							onClose={() => setPolling(false)}
						/>
					</Drawer>
					: null
			}
			{
				props.onOfferItems ?
					<Drawer open={offering} onClose={() => setOffering(false)} closeIcon={null} size={500} destroyOnHidden={true}>
						<PlayerItemOfferModal
							players={props.recipients.filter(r => r.id !== DIRECTOR_CHAT_ID)}
							sourcebooks={props.sourcebooks ?? []}
							onOffer={props.onOfferItems}
							onClose={() => setOffering(false)}
						/>
					</Drawer>
					: null
			}
		</div>
	);
};
