import { Alert, Button, Space } from 'antd';
import { useEffect, useState } from 'react';
import { CopyOutlined } from '@ant-design/icons';
import { Empty } from '@/components/controls/empty/empty';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { usePlayerHostContext } from '@/hooks/use-player-host';

import './connected-players-panel.scss';

// A player we haven't heard from for this long is shown as not responding
const NOT_RESPONDING_MS = 20000;

export const getJoinLink = (code: string) => `${window.location.origin}${window.location.pathname}#/session/join/${code}`;

/**
 * Director side: start and stop hosting, and see who is connected.
 */
export const ConnectedPlayersPanel = () => {
	const host = usePlayerHostContext();
	const [ now, setNow ] = useState(Date.now());
	const [ copied, setCopied ] = useState(false);

	// Tick once a second, so "not responding" stays current
	useEffect(() => {
		const tick = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(tick);
	}, []);

	const copyLink = (code: string) => {
		navigator.clipboard.writeText(getJoinLink(code)).then(() => setCopied(true));
	};

	if (!host.available) {
		return null;
	}

	return (
		<ErrorBoundary>
			<div className='connected-players-panel'>
				<HeaderText>Connected Players</HeaderText>
				{
					host.code ?
						<Space orientation='vertical' style={{ width: '100%' }}>
							<div className='connected-players-code-row'>
								<div className='connected-players-code'>{host.code}</div>
								<Button icon={<CopyOutlined />} onClick={() => copyLink(host.code!)}>
									{copied ? 'Link copied' : 'Copy join link'}
								</Button>
							</div>
							<div className='ds-text'>Players join by opening the join link, or by going to <b>#/session/join</b> and entering the code. They see whatever you've chosen to share under <b>Sharing</b>.</div>
							{
								host.error ?
									<Alert type='warning' showIcon={true} title={host.error} />
									: null
							}
							{
								host.players.length === 0 ?
									<Empty text='No players have joined yet' />
									:
									host.players.map(player => {
										const silentFor = now - player.lastHeardAt;
										return (
											<div key={player.peerID} className='connected-player'>
												<div className='connected-player-name'>{player.name || 'Unnamed player'}</div>
												<div className={silentFor > NOT_RESPONDING_MS ? 'connected-player-status not-responding' : 'connected-player-status'}>
													{silentFor > NOT_RESPONDING_MS ? `Not responding for ${Math.floor(silentFor / 1000)}s` : 'Connected'}
												</div>
												<Button size='small' danger={true} onClick={() => host.removePlayer(player.peerID)}>
													Remove
												</Button>
											</div>
										);
									})
							}
							<Button block={true} danger={true} onClick={host.stopHosting}>
								Stop hosting
							</Button>
						</Space>
						:
						<Space orientation='vertical' style={{ width: '100%' }}>
							<div className='ds-text'>Let players see what you're sharing on their own devices, wherever they are.</div>
							<Button type='primary' block={true} onClick={host.startHosting}>
								Start hosting
							</Button>
						</Space>
				}
			</div>
		</ErrorBoundary>
	);
};
