import { Alert, Button, Drawer, Input, Space } from 'antd';
import { AppFooter, FooterParams } from '@/components/panels/app-footer/app-footer';
import { LogoutOutlined, UserOutlined } from '@ant-design/icons';
import { PlayerConnection, getClientID, getPlayerJoinStatusText, usePlayerJoinContext } from '@/hooks/use-player-join';
import { ReactNode, useMemo, useState } from 'react';
import { useHeroes, useSourcebooks } from '@/contexts/data-context';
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
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerChatPanel } from '@/components/panels/player-chat/player-chat-panel';
import { PlayerViewContent } from '@/components/panels/player-view-content/player-view-content';
import { Sourcebook } from '@/models/sourcebook';
import { useIsSmall } from '@/hooks/use-is-small';
import { useParams } from 'react-router';

import './session-join-page.scss';

const PLAYER_NAME_KEY = 'forgesteel-player-name';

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
	const finished = [ 'removed', 'stopped', 'outdated', 'director-outdated' ].includes(status);
	const clientID = getClientID();

	const yourHero = heroes.find(h => h.yours) ?? null;
	// A hero already in the party is chosen from the party, unless it's this player's, when their copy can replace the director's
	const bringable = ownHeroes.filter(own => !heroes.some(h => (h.id === own.id) && !h.yours));
	const heroLabel = yourHero ? yourHero.name : 'Choose a hero';
	const showHeroMenu = !!rules || (heroes.length > 0);

	const leaveLabel = finished ? 'Back' : 'Leave';
	const header = (
		<ButtonGroup
			buttons={[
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
									<PlayerViewContent session={session} sourcebooks={props.sourcebooks} heroID={yourHero?.id} onMoveMini={props.connection.moveMini} pings={props.connection.pings} onPing={props.connection.sendPing} />
									:
									<Empty text={finished ? getPlayerJoinStatusText(status) : 'Waiting for your director...'} />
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
