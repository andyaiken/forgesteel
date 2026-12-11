import { Alert, Button, Drawer, Input, Segmented, Space } from 'antd';
import { AppFooter, FooterParams } from '@/components/panels/app-footer/app-footer';
import { LogoutOutlined, UserOutlined } from '@ant-design/icons';
import { OptionsContext, useHeroes, useOptions, useSourcebooks } from '@/contexts/data-context';
import { PlayerJoinStatus, getClientID, usePlayerJoin } from '@/hooks/use-player-join';
import { ReactNode, useMemo, useState } from 'react';
import { AppHeader } from '@/components/panels/app-header/app-header';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { ChooseHeroModal } from '@/components/modals/choose-hero/choose-hero-modal';
import { Empty } from '@/components/controls/empty/empty';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { FeatureFlags } from '@/utils/feature-flags';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroSheetPage } from '@/components/pages/heroes/hero-sheet/hero-sheet-page';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerChatPanel } from '@/components/panels/player-chat/player-chat-panel';
import { PlayerViewContent } from '@/components/panels/player-view-content/player-view-content';
import { Sourcebook } from '@/models/sourcebook';
import { useIsSmall } from '@/hooks/use-is-small';
import { useParams } from 'react-router';

import './session-join-page.scss';

const PLAYER_NAME_KEY = 'forgesteel-player-name';

const getStatusText = (status: PlayerJoinStatus) => {
	switch (status) {
		case 'connecting':
			return 'Looking for your director...';
		case 'connected':
			return 'Connected';
		case 'reconnecting':
			return 'Lost touch with your director; reconnecting...';
		case 'removed':
			return 'Your director has removed you from the session.';
		case 'stopped':
			return 'Your director has stopped hosting.';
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
	code: string;
	name: string;
	sourcebooks: Sourcebook[];
	params: FooterParams;
	onLeave: () => void;
}

const Joined = (props: JoinedProps) => {
	const isSmall = useIsSmall();
	const { session, status, error, chat, participants, sendChat, sendRoll, heroes, claimHero, hero, rules, submitHero, submitResult, syncNotice, clearSyncNotice } = usePlayerJoin(props.code, props.name);
	// This device's own heroes, any of which the player can bring into the campaign
	const ownHeroes = useHeroes();
	const ownSourcebooks = useSourcebooks();
	// The hero this player is playing, for speaking as it in chat
	const chatHero = useMemo(
		() => hero ? { name: hero.name || 'Unnamed Hero', languages: HeroLogic.getLanguages(hero, [ ...props.sourcebooks, ...ownSourcebooks ]).map(l => l.name) } : null,
		[ hero, props.sourcebooks, ownSourcebooks ]
	);
	// A hero already in the party is chosen from the party, unless it's this player's, when their copy can replace the director's
	// What the main area shows: what the director is sharing, or this player's hero
	const [ view, setView ] = useState<'table' | 'hero'>('table');
	const showingHero = (view === 'hero') && !!hero;
	const [ choosingHero, setChoosingHero ] = useState(false);
	const options = useOptions();
	const sheetOptions = useMemo(() => ({ ...options, includePlayState: true }), [ options ]);
	const finished = (status === 'removed') || (status === 'stopped');
	const clientID = getClientID();

	const yourHero = heroes.find(h => h.yours) ?? null;
	const bringable = ownHeroes.filter(own => !heroes.some(h => (h.id === own.id) && !h.yours));
	const heroLabel = yourHero ? yourHero.name : 'Choose a hero';
	const showHeroMenu = !!rules || (heroes.length > 0);

	const leaveLabel = finished ? 'Back' : 'Leave';
	const header = (
		<ButtonGroup
			buttons={[
				showHeroMenu && !finished ? { type: 'button', label: isSmall ? undefined : heroLabel, tooltip: heroLabel, icon: <UserOutlined />, primary: !yourHero, onClick: () => setChoosingHero(true) } : null,
				{ type: 'button', label: isSmall ? undefined : leaveLabel, tooltip: leaveLabel, icon: <LogoutOutlined />, onClick: props.onLeave }
			]}
		/>
	);

	return (
		<JoinPageFrame
			params={props.params}
			header={header}
			status={<span className={`session-join-status ${status}`}>{getStatusText(status)}</span>}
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
					syncNotice && !finished ?
						<Alert type='warning' showIcon={true} closable={{ onClose: clearSyncNotice }} title={syncNotice} />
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
						{
							hero ?
								<div className='session-join-view-selector'>
									<Segmented
										block={true}
										options={[ { value: 'table', label: 'Table' }, { value: 'hero', label: hero.name || 'Hero' } ]}
										value={showingHero ? 'hero' : 'table'}
										onChange={value => setView(value as 'table' | 'hero')}
									/>
								</div>
								: null
						}
						<div className='session-join-content'>
							{
								showingHero ?
									<ErrorBoundary>
										{/* This is the hero in play, so always show its current stamina, conditions and so on */}
										<OptionsContext value={sheetOptions}>
											<HeroSheetPage hero={hero} sourcebooks={props.sourcebooks} />
										</OptionsContext>
									</ErrorBoundary>
									:
									(
										session ?
											<PlayerViewContent session={session} sourcebooks={props.sourcebooks} />
											:
											(finished ? null : <Empty text='Waiting for your director...' />)
									)
							}
						</div>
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
						/>
					</div>
				</div>
			</div>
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
	const [ joined, setJoined ] = useState<{ code: string, name: string } | null>(null);

	const join = () => {
		localStorage.setItem(PLAYER_NAME_KEY, name.trim());
		setJoined({ code: code, name: name.trim() });
	};

	if (!FeatureFlags.hasFlag(FeatureFlags.connectedPlayers.code)) {
		return (
			<JoinPageFrame params={props.params}>
				<Empty text='This feature is not enabled.' />
			</JoinPageFrame>
		);
	}

	if (joined) {
		return (
			<Joined
				key={joined.code}
				code={joined.code}
				name={joined.name}
				sourcebooks={props.sourcebooks}
				params={props.params}
				onLeave={() => setJoined(null)}
			/>
		);
	}

	return (
		<JoinPageFrame params={props.params}>
			<div className='session-join-form'>
				<Space orientation='vertical' style={{ width: '100%' }}>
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
