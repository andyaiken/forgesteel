import { Alert, Button, Input, Space } from 'antd';
import { AppFooter, FooterParams } from '@/components/panels/app-footer/app-footer';
import { MessageAction, Room, joinRoom } from 'trystero';
import { useEffect, useRef, useState } from 'react';
import { AppHeader } from '@/components/panels/app-header/app-header';
import { Empty } from '@/components/controls/empty/empty';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { FeatureFlags } from '@/utils/feature-flags';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Session } from '@/models/session';
import { useSession } from '@/contexts/data-context';

import './connection-test-page.scss';

/*
 * A throwaway test of peer-to-peer connections (Trystero), for the connected players work.
 * One device hosts and sends the real session; others join with the code.
 * It measures whether peers connect, how long a full session snapshot takes, and whether the connection lasts.
 */

const APP_ID = 'forgesteel-connection-test';
const HEARTBEAT_MS = 5000;
const MAX_LOG = 300;

interface Heartbeat {
	seq: number;
	sentAt: number;
}

interface Snapshot {
	seq: number;
	sentAt: number;
	json: string;
}

interface PeerStatus {
	joinedAt: number;
	lastHeardAt: number;
	rttMs: number | null;
}

interface LogEntry {
	id: number;
	time: number;
	text: string;
}

interface Actions {
	heartbeat: MessageAction<Heartbeat>;
	heartbeatAck: MessageAction<Heartbeat>;
	snapshot: MessageAction<Snapshot>;
	snapshotAck: MessageAction<Heartbeat>;
}

interface Props {
	params: FooterParams;
}

const createCode = () => {
	const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
	return Array.from({ length: 6 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
};

const formatDuration = (ms: number) => {
	const seconds = Math.floor(ms / 1000);
	const h = Math.floor(seconds / 3600);
	const m = Math.floor((seconds % 3600) / 60);
	const s = seconds % 60;
	return h > 0 ? `${h}h ${m}m ${s}s` : (m > 0 ? `${m}m ${s}s` : `${s}s`);
};

const formatBytes = (bytes: number) => {
	if (bytes < 1024) {
		return `${bytes} B`;
	}
	if (bytes < 1024 * 1024) {
		return `${(bytes / 1024).toFixed(1)} KB`;
	}
	return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const formatTime = (time: number) => new Date(time).toLocaleTimeString();

export const ConnectionTestPage = (props: Props) => {
	const session = useSession();

	const [ role, setRole ] = useState<'host' | 'join' | null>(null);
	const [ code, setCode ] = useState('');
	const [ startedAt, setStartedAt ] = useState<number | null>(null);
	const [ peers, setPeers ] = useState<Record<string, PeerStatus>>({});
	const [ lastHeartbeatAt, setLastHeartbeatAt ] = useState<number | null>(null);
	const [ log, setLog ] = useState<LogEntry[]>([]);
	const [ now, setNow ] = useState(Date.now());

	const roomRef = useRef<Room | null>(null);
	const actionsRef = useRef<Actions | null>(null);
	const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
	const seqRef = useRef(0);
	const logIDRef = useRef(0);
	const sessionRef = useRef<Session>(session);
	sessionRef.current = session;

	// Tick once a second, so ages and uptime stay current
	useEffect(() => {
		const tick = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(tick);
	}, []);

	// Leave the room if the page closes
	useEffect(() => {
		return () => {
			if (timerRef.current) {
				clearInterval(timerRef.current);
			}
			roomRef.current?.leave();
		};
	}, []);

	const addLog = (text: string) => {
		const entry: LogEntry = { id: logIDRef.current++, time: Date.now(), text: text };
		setLog(current => [ entry, ...current ].slice(0, MAX_LOG));
	};

	const heardFrom = (peerId: string, rttMs: number | null) => {
		setPeers(current => {
			const existing = current[peerId] ?? { joinedAt: Date.now(), lastHeardAt: Date.now(), rttMs: null };
			return { ...current, [peerId]: { ...existing, lastHeardAt: Date.now(), rttMs: rttMs ?? existing.rttMs } };
		});
	};

	const connect = (asRole: 'host' | 'join', roomCode: string) => {
		const room = joinRoom({ appId: APP_ID }, roomCode);
		const actions: Actions = {
			heartbeat: room.makeAction<Heartbeat>('heartbeat'),
			heartbeatAck: room.makeAction<Heartbeat>('heartbeat-ack'),
			snapshot: room.makeAction<Snapshot>('snapshot'),
			snapshotAck: room.makeAction<Heartbeat>('snapshot-ack')
		};

		roomRef.current = room;
		actionsRef.current = actions;
		setRole(asRole);
		setCode(roomCode);
		setStartedAt(Date.now());
		setNow(Date.now());
		addLog(asRole === 'host' ? `Hosting with code ${roomCode}` : `Joining ${roomCode}`);

		room.onPeerJoin(context => {
			addLog(`Peer connected: ${context.peerId}`);
			heardFrom(context.peerId, null);
			if (asRole === 'host') {
				sendSnapshot(context.peerId);
			}
		});

		room.onPeerLeave(context => {
			addLog(`Peer disconnected: ${context.peerId}`);
			setPeers(current => {
				const copy = { ...current };
				delete copy[context.peerId];
				return copy;
			});
		});

		room.onError(error => addLog(`Error (${error.code}): ${error.message}`));

		if (asRole === 'host') {
			actions.heartbeatAck.onMessage((data, context) => heardFrom(context.peerId, Date.now() - data.sentAt));
			actions.snapshotAck.onMessage((data, context) => {
				heardFrom(context.peerId, null);
				addLog(`Snapshot ${data.seq} received by ${context.peerId}, ${Date.now() - data.sentAt} ms after sending`);
			});

			// Heartbeats show how long the connection lasts; a hidden tab will slow these down, which is part of the test
			timerRef.current = setInterval(() => {
				actions.heartbeat.send({ seq: seqRef.current++, sentAt: Date.now() }).catch(err => addLog(`Heartbeat failed: ${err}`));
			}, HEARTBEAT_MS);
		} else {
			actions.heartbeat.onMessage((data, context) => {
				setLastHeartbeatAt(Date.now());
				heardFrom(context.peerId, null);
				actions.heartbeatAck.send(data, { target: context.peerId });
			});
			actions.snapshot.onMessage((data, context) => {
				heardFrom(context.peerId, null);
				try {
					const received = JSON.parse(data.json) as Session;
					addLog(`Snapshot ${data.seq} received: ${formatBytes(data.json.length)}, ${received.encounters.length} encounter(s), ${received.tacticalMaps.length} map(s)`);
				} catch (err) {
					addLog(`Snapshot ${data.seq} could not be read: ${err}`);
				}
				actions.snapshotAck.send({ seq: data.seq, sentAt: data.sentAt }, { target: context.peerId });
			});
		}
	};

	const sendSnapshot = (target?: string) => {
		const actions = actionsRef.current;
		if (!actions) {
			return;
		}

		const json = JSON.stringify(sessionRef.current);
		const seq = seqRef.current++;
		addLog(`Sending snapshot ${seq} (${formatBytes(json.length)}) to ${target ?? 'everyone'}`);
		actions.snapshot
			.send({ seq: seq, sentAt: Date.now(), json: json }, { target: target ?? null })
			.catch(err => addLog(`Snapshot ${seq} failed: ${err}`));
	};

	const disconnect = () => {
		if (timerRef.current) {
			clearInterval(timerRef.current);
			timerRef.current = null;
		}
		roomRef.current?.leave();
		roomRef.current = null;
		actionsRef.current = null;
		addLog('Left the room');
		setRole(null);
		setStartedAt(null);
		setPeers({});
		setLastHeartbeatAt(null);
	};

	const getSetup = () => {
		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<HeaderText>Host</HeaderText>
				<p>Host on the director's device. It sends this device's session to everyone who joins.</p>
				<Button type='primary' block={true} onClick={() => connect('host', createCode())}>
					Host a test
				</Button>
				<HeaderText>Join</HeaderText>
				<p>Join on a player's device, with the code the host shows.</p>
				<Space.Compact style={{ width: '100%' }}>
					<Input
						placeholder='Code'
						value={code}
						onChange={e => setCode(e.target.value.toUpperCase().trim())}
					/>
					<Button disabled={code.length === 0} onClick={() => connect('join', code)}>
						Join
					</Button>
				</Space.Compact>
			</Space>
		);
	};

	const getRunning = () => {
		const peerIDs = Object.keys(peers);
		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<HeaderText>{role === 'host' ? 'Hosting' : 'Joined'}: {code}</HeaderText>
				<div>Running for {startedAt ? formatDuration(now - startedAt) : '-'}</div>
				{
					role === 'join' ?
						<div>Last heartbeat from host: {lastHeartbeatAt ? `${formatDuration(now - lastHeartbeatAt)} ago` : 'none yet'}</div>
						: null
				}
				<HeaderText>Connected peers ({peerIDs.length})</HeaderText>
				{
					peerIDs.length === 0 ?
						<Empty text='No one yet' />
						:
						peerIDs.map(id => (
							<div key={id} className='connection-test-peer'>
								<code>{id}</code>
								<span>connected {formatDuration(now - peers[id].joinedAt)}</span>
								<span>last heard {formatDuration(now - peers[id].lastHeardAt)} ago</span>
								{peers[id].rttMs !== null ? <span>round trip {peers[id].rttMs} ms</span> : null}
							</div>
						))
				}
				{
					role === 'host' ?
						<Button block={true} onClick={() => sendSnapshot()}>
							Send session to everyone ({formatBytes(JSON.stringify(session).length)})
						</Button>
						: null
				}
				<Button danger={true} block={true} onClick={disconnect}>
					Leave
				</Button>
			</Space>
		);
	};

	const getContent = () => {
		if (!FeatureFlags.hasFlag(FeatureFlags.connectedPlayers.code)) {
			return <Empty text='This feature is not enabled.' />;
		}

		return (
			<div className='connection-test-columns'>
				<div className='connection-test-controls'>
					<Alert
						type='info'
						showIcon={true}
						title='A test of direct connections between devices, for connected players. It is not part of the app yet.'
					/>
					{role ? getRunning() : getSetup()}
				</div>
				<div className='connection-test-log'>
					<HeaderText>Log</HeaderText>
					{
						log.length === 0 ?
							<Empty text='Nothing yet' />
							:
							log.map(entry => (
								<div key={entry.id} className='connection-test-log-entry'>
									<span className='connection-test-log-time'>{formatTime(entry.time)}</span>
									<span>{entry.text}</span>
								</div>
							))
					}
				</div>
			</div>
		);
	};

	return (
		<ErrorBoundary>
			<div className='connection-test-page'>
				<AppHeader subheader='Connection Test' />
				<ErrorBoundary>
					<div className='connection-test-page-content'>
						{getContent()}
					</div>
				</ErrorBoundary>
				<AppFooter
					page='player-view'
					hero={null}
					params={props.params}
				/>
			</div>
		</ErrorBoundary>
	);
};
