import { Alert, Button, Input, Space } from 'antd';
import { AppFooter, FooterParams } from '@/components/panels/app-footer/app-footer';
import { PlayerJoinStatus, getClientID, usePlayerJoin } from '@/hooks/use-player-join';
import { ReactNode, useState } from 'react';
import { AppHeader } from '@/components/panels/app-header/app-header';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { Empty } from '@/components/controls/empty/empty';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { FeatureFlags } from '@/utils/feature-flags';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { LogoutOutlined } from '@ant-design/icons';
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
	const { session, status, error, chat, participants, sendChat } = usePlayerJoin(props.code, props.name);
	const finished = (status === 'removed') || (status === 'stopped');
	const clientID = getClientID();

	const leaveLabel = finished ? 'Back' : 'Leave';
	const header = (
		<ButtonGroup
			buttons={[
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
				<div className='session-join-body'>
					<div className='session-join-content'>
						{
							session ?
								<PlayerViewContent session={session} sourcebooks={props.sourcebooks} />
								:
								(finished ? null : <Empty text='Waiting for your director...' />)
						}
					</div>
					<div className='session-join-chat'>
						<HeaderText>Chat</HeaderText>
						<PlayerChatPanel
							entries={chat}
							selfID={clientID}
							recipients={PlayerChatLogic.getRecipients(participants, clientID)}
							disabled={status !== 'connected'}
							onSend={sendChat}
						/>
					</div>
				</div>
			</div>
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
