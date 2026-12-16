import { Alert, Button, Divider, Select, Space } from 'antd';
import { useEffect, useState } from 'react';
import { CopyOutlined } from '@ant-design/icons';
import { Empty } from '@/components/controls/empty/empty';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { GroupColorDot } from '@/components/controls/group-color/group-color';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { usePlayerHostContext } from '@/hooks/use-player-host';
import { useSession } from '@/contexts/data-context';

import './connected-players-panel.scss';

// A player we haven't heard from for this long is shown as not responding
const NOT_RESPONDING_MS = 20000;

export const getJoinLink = (code: string) => `${window.location.origin}${window.location.pathname}#/session/join/${code}`;

/**
 * Director side: start and stop hosting, and see who is connected.
 */
export const ConnectedPlayersPanel = () => {
	const host = usePlayerHostContext();
	const campaigns = useSession().campaigns;
	// The campaign to host; by default the first one
	const [ selectedCampaignID, setSelectedCampaignID ] = useState<string | null>(null);
	const campaignID = (selectedCampaignID === null) ? (campaigns[0]?.id ?? '') : selectedCampaignID;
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
				<HeaderText level={1}>Hosting</HeaderText>
				{
					host.code ?
						<Space orientation='vertical' style={{ width: '100%' }}>
							<div className='connected-players-code-row'>
								<div className='connected-players-code'>{host.code}</div>
								<Button icon={<CopyOutlined />} onClick={() => copyLink(host.code!)}>
									{copied ? 'Link copied' : 'Copy join link'}
								</Button>
							</div>
							<div className='ds-text'>Campaign: <b>{host.campaign ? (host.campaign.name || 'Unnamed Campaign') : 'None'}</b></div>
							{
								host.campaign ?
									<div className='ds-text dimmed-text'>
										{
											host.campaignHeroes.length === 0 ?
												'This campaign\'s party has no heroes yet.'
												:
												`Unclaimed: ${host.campaignHeroes.filter(h => !Object.values(host.claims).some(c => c.heroID === h.id)).map(h => h.name || 'Unnamed Hero').join(', ') || 'none'}`
										}
									</div>
									: null
							}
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
										const claim = host.claims[player.clientID];
										const hero = claim ? host.campaignHeroes.find(h => h.id === claim.heroID) : undefined;
										return (
											<div key={player.peerID} className='connected-player'>
												<div className='connected-player-name'>
													<GroupColorDot color={player.color} />{player.name || 'Unnamed player'}
													{host.campaign ? <div className='ds-text dimmed-text'>{hero ? `Playing ${hero.name || 'Unnamed Hero'}` : 'No hero yet'}</div> : null}
												</div>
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
							{
								// Hosting is for a campaign: its party are the heroes players play, and what's on the table is for them
								campaigns.length > 0 ?
									<>
										<div className='ds-text'>Campaign:</div>
										<Select
											style={{ width: '100%' }}
											value={campaignID}
											options={campaigns.map(c => ({ value: c.id, label: c.name || 'Unnamed Campaign' }))}
											optionRender={option => <div className='ds-text'>{option.data.label}</div>}
											onChange={setSelectedCampaignID}
										/>
										<Divider />
										<Button type='primary' block={true} disabled={!campaignID} onClick={() => host.startHosting(campaignID)}>
											Start hosting
										</Button>
									</>
									:
									<div className='ds-text dimmed-text'>To host a session, first create a campaign with the party in it; players then choose a hero from its party.</div>
							}
						</Space>
				}
			</div>
		</ErrorBoundary>
	);
};
