import { Button, Drawer, Input, Select, Tag } from 'antd';
import { ChatAbility, ChatEntry, ChatOutcome, ChatParticipant, ChatRoll, ChatRollRequest, ChatVoice, DIRECTOR_CHAT_ID, RollSpec } from '@/models/player-chat';
import { useEffect, useRef, useState } from 'react';
import { AbilityModal } from '@/components/modals/ability/ability-modal';
import { AbilityOutcomeLogic } from '@/logic/ability-outcome-logic';
import { Characteristic } from '@/enums/characteristic';
import { Empty } from '@/components/controls/empty/empty';
import { Hero } from '@/models/hero';
import { Markdown } from '@/components/controls/markdown/markdown';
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
	/** The heroes this user has, to show a used ability as its hero has it (with their characteristics and kit) */
	heroes?: Hero[];
	/** Deal with what an ability did (by chat entry): one part of one target's (by its mini), or all of them; accepting, or skipping; only the director can */
	onResolveOutcome?: (entryID: string, miniID: string | null, part: number | null, accept: boolean) => void;
	/** Roll the initiative the director asked for (by chat entry); anyone can */
	onRollInitiative?: (entryID: string) => void;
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
	// The used ability being looked at, if any
	const [ shownAbility, setShownAbility ] = useState<ChatAbility | null>(null);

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
			<span>{PlayerRollLogic.formatRoll(roll)}</span>
			{getRollTags(roll).map(t => <Tag key={t.label} color={t.color}>{t.label}</Tag>)}
		</div>
	);

	// Rolls and requests for them are game items, shown across the whole width rather than as speech
	// What an ability did to each of its targets, part by part; the director deals with each part, or all of them at once
	const getOutcomes = (entryID: string, outcomes: ChatOutcome[]) => {
		const resolve = props.onResolveOutcome;
		const waiting = outcomes.flatMap(o => o.parts).filter(p => p.status === 'pending');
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
													<Button size='small' type='primary' onClick={() => resolve(entryID, outcome.miniID, n, true)}>{part.kind === 'auto' ? 'Apply' : 'Done'}</Button>
													<Button size='small' onClick={() => resolve(entryID, outcome.miniID, n, false)}>Skip</Button>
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
					resolve && (waiting.length > 1) ?
						<div className='player-chat-outcome-all'>
							{
								(waiting.filter(p => p.kind === 'auto').length > 1) ?
									<Button size='small' type='primary' onClick={() => resolve(entryID, null, null, true)}>Apply all</Button>
									: null
							}
							<Button size='small' onClick={() => resolve(entryID, null, null, false)}>Skip all</Button>
						</div>
						: null
				}
			</div>
		);
	};

	const getCard = (entry: ChatEntry) => {
		if (entry.initiative) {
			// Anyone can roll it, once; the first roll sets which side acts first
			const initiative = entry.initiative;
			return (
				<div className='player-chat-card player-chat-initiative' data-rolled={initiative.roll ? true : undefined}>
					<div className='player-chat-card-header'>
						<span><b>{getSpeaker(entry)}</b> asked for initiative</span>
						<span className='player-chat-entry-time'>{formatTime(entry.sentAt)}</span>
					</div>
					<div className='player-chat-card-title'>Initiative: {initiative.encounterName}</div>
					{
						initiative.roll && initiative.roller ?
							<>
								<div>{getName(initiative.roller)} rolled <b>{initiative.roll.total}</b> on a d10</div>
								<div className='player-chat-initiative-side'>
									{initiative.side === 'heroes' ? 'The heroes act first' : 'The monsters act first'}
								</div>
							</>
							:
							<div className='player-chat-card-row'>
								<span className='ds-text dimmed-text'>Roll a d10: on 6 or more, the heroes act first</span>
								{props.onRollInitiative ? <Button size='small' type='primary' disabled={props.disabled} onClick={() => props.onRollInitiative!(entry.id)}>Roll</Button> : null}
							</div>
					}
				</div>
			);
		}

		if (entry.ability) {
			// A summary; clicking it shows the whole ability
			const used = entry.ability;
			// What's still for the director to deal with, if anything
			const waiting = AbilityOutcomeLogic.getPendingCount(used.outcomes);
			const finished = AbilityOutcomeLogic.isFinished(used.outcomes);
			return (
				<div className='player-chat-card player-chat-ability' data-entry-id={entry.id} data-waiting={waiting || undefined} data-finished={finished || undefined}>
					<button type='button' className='player-chat-ability-summary' title='Show the ability' onClick={() => setShownAbility(used)}>
						<div className='player-chat-card-header'>
							<span><b>{getSpeaker(entry)}</b> used</span>
							<span className='player-chat-card-header-tags'>
								{finished ? <Tag color='green'>Done</Tag> : null}
								{(waiting > 0) && props.onResolveOutcome ? <Tag color='gold'>{waiting} to do</Tag> : null}
								<span className='player-chat-entry-time'>{formatTime(entry.sentAt)}</span>
							</span>
						</div>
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
						{used.roll ? getRollResult(used.roll) : null}
						{/* (Worked out as the hero's sheet does it, with conditions in bold) */}
						<Markdown className='player-chat-ability-effect' text={used.effect} />
					</button>
					{used.outcomes && (used.outcomes.length > 0) ? getOutcomes(entry.id, used.outcomes) : null}
				</div>
			);
		}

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
						props.entries.map(entry => entry.notice
							// Something that happened in the game: a line across the chat, not a speech bubble
							? <div key={entry.id} className='player-chat-notice'>{entry.notice} <span className='player-chat-entry-time'>{formatTime(entry.sentAt)}</span></div>
							: (entry.roll || entry.request || entry.ability || entry.initiative)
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
			<Drawer open={!!shownAbility} onClose={() => setShownAbility(null)} closeIcon={null} size={500} destroyOnHidden={true}>
				{
					shownAbility ?
						<AbilityModal
							ability={shownAbility.ability}
							hero={props.heroes?.find(h => h.id === shownAbility.heroID)}
							roll={shownAbility.roll}
							onClose={() => setShownAbility(null)}
						/>
						: null
				}
			</Drawer>
		</div>
	);
};
