import { Alert, Button, Drawer, Input, Segmented, Space } from 'antd';
import { AppFooter, FooterParams } from '@/components/panels/app-footer/app-footer';
import { LogoutOutlined, ThunderboltOutlined, UserOutlined } from '@ant-design/icons';
import { PlayerConnection, getClientID, getPlayerJoinStatusText, usePlayerJoinContext } from '@/hooks/use-player-join';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { useHeroes, useOptions, useSourcebooks } from '@/contexts/data-context';
import { Ability } from '@/models/ability';
import { AppHeader } from '@/components/panels/app-header/app-header';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { Characteristic } from '@/enums/characteristic';
import { ChooseHeroModal } from '@/components/modals/choose-hero/choose-hero-modal';
import { CreatureLogic } from '@/logic/creature-logic';
import { Empty } from '@/components/controls/empty/empty';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { FeatureFlags } from '@/utils/feature-flags';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { HeroLogic } from '@/logic/hero-logic';
import { PlayerAbilitiesModal } from '@/components/modals/player-abilities/player-abilities-modal';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerChatPanel } from '@/components/panels/player-chat/player-chat-panel';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { PlayerViewContent } from '@/components/panels/player-view-content/player-view-content';
import { ROLL_STATES } from '@/components/modals/player-roll/player-roll-modal';
import { RollState } from '@/enums/roll-state';
import { Sourcebook } from '@/models/sourcebook';
import { useIsSmall } from '@/hooks/use-is-small';
import { useParams } from 'react-router';

import './session-join-page.scss';

const PLAYER_NAME_KEY = 'forgesteel-player-name';

// The ability a player is using (choosing its targets), kept for this tab so it survives the page reloading
const USING_KEY = 'forgesteel-player-using';

interface UsingPick {
	/** The session it's in, so it isn't carried into another */
	code: string;
	abilityID: string;
	rollState: RollState;
	/** The minis chosen as its targets */
	targetIDs: string[];
}

const getStoredPick = (code: string): UsingPick | null => {
	try {
		const pick = JSON.parse(sessionStorage.getItem(USING_KEY) ?? 'null') as UsingPick | null;
		return pick && (pick.code === code) && (typeof pick.abilityID === 'string') && Array.isArray(pick.targetIDs) ? pick : null;
	} catch {
		return null;
	}
};

const storePick = (pick: UsingPick | null) => {
	if (pick) {
		sessionStorage.setItem(USING_KEY, JSON.stringify(pick));
	} else {
		sessionStorage.removeItem(USING_KEY);
	}
};

interface FrameProps {
	params: FooterParams;
	header?: ReactNode;
	status?: ReactNode;
	children: ReactNode;
}

/**
 * The page around the join form and the joined view; each supplies its own header buttons.
 */
const JoinPageFrame = (props: FrameProps) => {
	return (
		<ErrorBoundary>
			<div className='session-join-page'>
				<AppHeader subheader='Join a Session'>
					{props.header}
				</AppHeader>
				<ErrorBoundary>
					<div className='session-join-page-content'>
						{props.children}
					</div>
				</ErrorBoundary>
				<AppFooter
					page='player-view'
					hero={null}
					params={props.params}
					status={props.status}
				/>
			</div>
		</ErrorBoundary>
	);
};

interface JoinedProps {
	connection: PlayerConnection;
	sourcebooks: Sourcebook[];
	params: FooterParams;
}

const Joined = (props: JoinedProps) => {
	const isSmall = useIsSmall();
	const { session, status, error, chat, participants, sendChat, sendRoll, heroes, claimHero, hero, rules, submitHero, submitResult, syncNotice, clearSyncNotice, leaveSession } = props.connection;
	// This device's own heroes, any of which the player can bring into the campaign
	const ownHeroes = useHeroes();
	const ownSourcebooks = useSourcebooks();
	// The hero this player is playing, for speaking as it in chat
	const chatHero = useMemo(
		() => hero ?
			{
				name: hero.name || 'Unnamed Hero',
				languages: HeroLogic.getLanguages(hero, [ ...props.sourcebooks, ...ownSourcebooks ]).map(l => l.name),
				characteristics: Object.fromEntries(Object.values(Characteristic).map(ch => [ ch, CreatureLogic.getCharacteristic(hero, ch) ]))
			}
			: null,
		[ hero, props.sourcebooks, ownSourcebooks ]
	);
	const [ choosingHero, setChoosingHero ] = useState(false);
	const options = useOptions();
	// The hero's abilities: the list open to pick one, and the one picked (with its edges or banes, and the minis chosen as its targets)
	const [ choosingAbility, setChoosingAbility ] = useState(false);
	// Waiting for the director to end the hero's turn, after the player said so
	const [ endingTurn, setEndingTurn ] = useState(false);
	// (Kept for this tab, with the session's code, so that if the page reloads mid-pick the player carries on where they were)
	const code = props.connection.joined?.code ?? '';
	const [ usingPick, setUsingPick ] = useState<UsingPick | null>(() => getStoredPick(code));
	useEffect(() => storePick(usingPick), [ usingPick ]);
	const abilities = useMemo(
		() => hero ? PlayerRollLogic.getUsableAbilities(hero, [ ...props.sourcebooks, ...ownSourcebooks ], options.shownStandardAbilities) : [],
		[ hero, props.sourcebooks, ownSourcebooks, options.shownStandardAbilities ]
	);
	// The ability being used, once the hero (with it) is here
	const usingAbility = usingPick ? (abilities.find(a => a.ability.id === usingPick.abilityID)?.ability ?? null) : null;
	const using = usingPick && usingAbility ? { ability: usingAbility, rollState: usingPick.rollState, targetIDs: usingPick.targetIDs } : null;
	const finished = [ 'removed', 'stopped', 'outdated', 'director-outdated' ].includes(status);
	const clientID = getClientID();

	const yourHero = heroes.find(h => h.yours) ?? null;
	// A hero already in the party is chosen from the party, unless it's this player's, when their copy can replace the director's
	const bringable = ownHeroes.filter(own => !heroes.some(h => (h.id === own.id) && !h.yours));
	const heroLabel = yourHero ? yourHero.name : 'Choose a hero';
	const showHeroMenu = !!rules || (heroes.length > 0);

	const leaveLabel = finished ? 'Back' : 'Leave';
	const canUseAbilities = !!hero && (status === 'connected');
	// Targets are minis on the shared map, so there are only targets to choose when a map is shared
	const mapShared = !!session && session.tacticalMaps.some(m => m.id === session.playerViewID);
	const usingNow = canUseAbilities ? using : null;
	// It's the player's turn when the director has started their hero's turn in the encounter
	const isTurn = !!hero && canUseAbilities && (hero.state.encounterState === 'current');
	const endingTurnNow = isTurn && endingTurn;

	// Once the turn has moved on, End turn is ready for the hero's next turn
	useEffect(() => {
		if (!isTurn) {
			setEndingTurn(false);
		}
	}, [ isTurn ]);

	const endTurn = () => {
		setEndingTurn(true);
		props.connection.sendEndTurn();
	};

	const pickAbility = (ability: Ability) => {
		setUsingPick({ code: code, abilityID: ability.id, rollState: RollState.Standard, targetIDs: [] });
		setChoosingAbility(false);
	};

	const toggleTarget = (miniID: string) => {
		setUsingPick(u => u ? { ...u, targetIDs: u.targetIDs.includes(miniID) ? u.targetIDs.filter(id => id !== miniID) : [ ...u.targetIDs, miniID ] } : u);
	};

	const submitAbility = () => {
		if (usingNow) {
			props.connection.sendAbility(usingNow.ability.id, usingNow.rollState, mapShared ? usingNow.targetIDs : []);
			setUsingPick(null);
		}
	};
	const header = (
		<ButtonGroup
			buttons={[
				canUseAbilities && !finished ? { type: 'button', label: isSmall ? undefined : 'Abilities', tooltip: 'Abilities', icon: <ThunderboltOutlined />, onClick: () => setChoosingAbility(true) } : null,
				showHeroMenu && !finished ? { type: 'button', label: isSmall ? undefined : heroLabel, tooltip: heroLabel, icon: <UserOutlined />, primary: !yourHero, onClick: () => setChoosingHero(true) } : null,
				{ type: 'button', label: isSmall ? undefined : leaveLabel, tooltip: leaveLabel, icon: <LogoutOutlined />, onClick: leaveSession }
			]}
		/>
	);

	return (
		<JoinPageFrame
			params={props.params}
			header={header}
		>
			<div className='session-join-joined'>
				{
					error === 'peer-connect-failed' ?
						<Alert
							type='warning'
							showIcon={true}
							title={
								<span>
									This device couldn't connect to your director's. This usually happens on mobile data, or on networks that block direct connections. <a href='#/help/faq-connected-players'>Find out more</a>.
								</span>
							}
						/>
						: null
				}
				{
					status === 'away' ?
						<Alert type='info' showIcon={true} title={getPlayerJoinStatusText('away')} />
						: null
				}
				{
					syncNotice && !finished ?
						<Alert type={syncNotice.type} showIcon={true} closable={{ onClose: clearSyncNotice }} title={syncNotice.text} />
						: null
				}
				{
					submitResult && !finished ?
						<Alert
							type={submitResult.problems.length === 0 ? 'success' : 'warning'}
							showIcon={true}
							closable={true}
							title={
								submitResult.problems.length === 0 ?
									`${submitResult.heroName || 'Your hero'} is in the party, and you're playing them.`
									:
									(
										submitResult.update ?
											`Your changes to ${submitResult.heroName || 'your hero'} weren't accepted by your director's app: ${submitResult.problems.join(' ')}`
											:
											`Your director's app didn't accept ${submitResult.heroName || 'your hero'}: ${submitResult.problems.join(' ')}`
									)
							}
						/>
						: null
				}
				<div className='session-join-body'>
					<div className='session-join-main'>
						<div className='session-join-content'>
							{
								session ?
									<PlayerViewContent
										session={session}
										sourcebooks={props.sourcebooks}
										heroID={yourHero?.id}
										onMoveMini={props.connection.moveMini}
										pings={props.connection.pings}
										onPing={props.connection.sendPing}
										targetIDs={usingNow ? usingNow.targetIDs : undefined}
										onToggleTarget={usingNow ? toggleTarget : undefined}
									/>
									:
									<Empty text={finished ? getPlayerJoinStatusText(status) : 'Waiting for your director...'} />
							}
						</div>
						{
							isTurn ?
								<div className='session-join-turn-bar'>
									<div className='session-join-turn-bar-text'>
										<b>It's your turn</b>
										<span className='ds-text dimmed-text'> · Move, use abilities, then end your turn</span>
									</div>
									<Button type='primary' loading={endingTurnNow} onClick={endTurn}>End turn</Button>
								</div>
								: null
						}
						{
							usingNow ?
								<div className='session-join-ability-bar'>
									<div className='session-join-ability-bar-text'>
										<div><b>{usingNow.ability.name || 'Unnamed Ability'}</b>{usingNow.ability.target ? <span className='ds-text dimmed-text'> · {usingNow.ability.target}</span> : null}</div>
										<div className='ds-text dimmed-text'>
											{
												mapShared ?
													(usingNow.targetIDs.length > 0 ? `${usingNow.targetIDs.length} target${usingNow.targetIDs.length === 1 ? '' : 's'} chosen; click a mini to add or remove one` : 'Click minis on the map to choose its targets')
													: 'There\'s no map shared, so there are no targets to choose'
											}
										</div>
									</div>
									{
										usingNow.ability.sections.some(s => s.type === 'roll') ?
											<Segmented
												size='small'
												options={ROLL_STATES}
												value={usingNow.rollState}
												onChange={rollState => setUsingPick(u => u ? { ...u, rollState: rollState } : u)}
											/>
											: null
									}
									<div className='session-join-ability-bar-buttons'>
										<Button onClick={() => setUsingPick(null)}>Cancel</Button>
										<Button type='primary' onClick={submitAbility}>{usingNow.ability.sections.some(s => s.type === 'roll') ? 'Use and roll' : 'Use'}</Button>
									</div>
								</div>
								: null
						}
					</div>
					<div className='session-join-chat'>
						<HeaderText>Chat</HeaderText>
						<PlayerChatPanel
							entries={chat}
							selfID={clientID}
							recipients={PlayerChatLogic.getRecipients(participants, clientID)}
							disabled={status !== 'connected'}
							hero={chatHero}
							onSend={sendChat}
							onRoll={sendRoll}
							onRollInitiative={props.connection.sendInitiativeRoll}
							heroes={hero ? [ hero ] : []}
						/>
					</div>
				</div>
			</div>
			<Drawer open={choosingAbility && canUseAbilities && !finished} onClose={() => setChoosingAbility(false)} closeIcon={null} size={500} destroyOnHidden={true}>
				{
					hero ?
						<PlayerAbilitiesModal
							hero={hero}
							abilities={abilities}
							onPick={pickAbility}
							onClose={() => setChoosingAbility(false)}
						/>
						: null
				}
			</Drawer>
			<Drawer open={choosingHero && !finished} onClose={() => setChoosingHero(false)} closeIcon={null} size={500}>
				<ChooseHeroModal
					heroes={heroes}
					rules={rules}
					ownHeroes={bringable}
					sourcebooks={ownSourcebooks}
					connected={status === 'connected'}
					onClaim={claimHero}
					onSubmit={submitHero}
					onClose={() => setChoosingHero(false)}
				/>
			</Drawer>
		</JoinPageFrame>
	);
};

interface Props {
	sourcebooks: Sourcebook[];
	params: FooterParams;
}

export const SessionJoinPage = (props: Props) => {
	const { code: codeParam } = useParams<{ code: string }>();
	const [ code, setCode ] = useState((codeParam ?? '').toUpperCase());
	const [ name, setName ] = useState(localStorage.getItem(PLAYER_NAME_KEY) ?? '');
	// The connection lasts across the app, so the player can go to their hero and come back
	const connection = usePlayerJoinContext();

	const join = () => {
		localStorage.setItem(PLAYER_NAME_KEY, name.trim());
		connection?.joinSession(code, name.trim());
	};

	if (!FeatureFlags.hasFlag(FeatureFlags.connectedPlayers.code)) {
		return (
			<JoinPageFrame params={props.params}>
				<Empty text='This feature is not enabled.' />
			</JoinPageFrame>
		);
	}

	if (connection && connection.joined) {
		return (
			<Joined
				connection={connection}
				sourcebooks={props.sourcebooks}
				params={props.params}
			/>
		);
	}

	return (
		<JoinPageFrame params={props.params}>
			<div className='session-join-form'>
				<Space orientation='vertical' style={{ width: '100%' }}>
					{
						connection && connection.ended ?
							<Alert className='session-join-ended' type='info' showIcon={true} closable={{ onClose: connection.clearEnded }} title={connection.ended} />
							: null
					}
					<HeaderText>Join your director's session</HeaderText>
					<p>Enter the code your director gives you. You'll see whatever they're sharing.</p>
					<Input
						placeholder='Code'
						value={code}
						onChange={e => setCode(e.target.value.toUpperCase().trim())}
					/>
					<Input
						placeholder='Your name'
						value={name}
						onChange={e => setName(e.target.value)}
						onPressEnter={() => code && name.trim() && join()}
					/>
					<Button type='primary' block={true} disabled={!code || !name.trim()} onClick={join}>
						Join
					</Button>
				</Space>
			</div>
		</JoinPageFrame>
	);
};
