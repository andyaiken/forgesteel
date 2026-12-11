import { ChatEntry, ChatParticipant } from '@/models/player-chat';
import { useEffect, useRef, useState } from 'react';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerSyncLogic } from '@/logic/player-sync-logic';
import { ReconnectLogic } from '@/logic/reconnect-logic';
import { Session } from '@/models/session';
import { TrysteroTransport } from '@/services/player-link/trystero-transport';
import { Utils } from '@/utils/utils';

const CLIENT_ID_KEY = 'forgesteel-player-client-id';

// How often a player pings the director
const PING_MS = 5000;
// With nothing from the director for this long, say hello again, in case the director's app has restarted;
// keep saying it, waiting longer each time, up to the maximum
const QUIET_MS = 15000;
const HELLO_MAX_MS = 30000;
// With nothing from the director for this long, start again with a fresh connection;
// each fresh connection that doesn't reach the director waits twice as long before the next, up to the maximum
const RESTART_MS = 60000;
const RESTART_MAX_MS = 5 * 60000;
// Assets are sent before the snapshot that refers to them, but can arrive later; wait this long before asking again
const ASSET_WAIT_MS = 5000;

export type PlayerJoinStatus = 'connecting' | 'connected' | 'reconnecting' | 'removed' | 'stopped';

/**
 * Identifies this device to the director, so they recognise a player who reconnects.
 */
export const getClientID = () => {
	let id = localStorage.getItem(CLIENT_ID_KEY);
	if (!id) {
		id = Utils.guid();
		localStorage.setItem(CLIENT_ID_KEY, id);
	}
	return id;
};

/**
 * Player side: join a director's session from another device, with the code they give you.
 *
 * Keeps the connection alive by pinging the director, reconnects by itself, and asks for a fresh copy when the page wakes up.
 *
 * @param code the director's code, or null to stay disconnected
 * @param name the name the director sees for this player
 */
export const usePlayerJoin = (code: string | null, name: string) => {
	const [ session, setSession ] = useState<Session | null>(null);
	const [ status, setStatus ] = useState<PlayerJoinStatus>('connecting');
	const [ error, setError ] = useState<string | null>(null);
	// Changing this starts a fresh connection
	const [ attempt, setAttempt ] = useState(0);
	// How many fresh connections in a row haven't reached the director
	const failedAttemptsRef = useRef(0);
	const [ chat, setChat ] = useState<ChatEntry[]>([]);
	const [ participants, setParticipants ] = useState<ChatParticipant[]>([]);
	// Sends chat to the director, while connected
	const sendChatRef = useRef<((to: string | null, text: string) => void) | null>(null);
	// Large files (such as map images) by ID; kept across reconnections, so the director doesn't send them again
	const assetsRef = useRef(new Map<string, string>());

	useEffect(() => {
		if (!code) {
			return;
		}

		const transport = new TrysteroTransport(code);
		let hostID: string | null = null;
		let lastHeardAt = Date.now();
		// Back off: the longer it's been since the director answered, the longer to wait between tries
		const restartAfter = ReconnectLogic.getDelay(failedAttemptsRef.current, RESTART_MS, RESTART_MAX_MS);
		let unansweredHellos = 0;
		let nextHelloAt = 0;
		let finished = false;
		let wakeLock: WakeLockSentinel | null = null;

		// What the director last sent, with assets as references, and its revision
		let synced: Session | null = null;
		let revision: number | null = null;
		let awaitingSnapshot = false;
		let assetTimer: ReturnType<typeof setTimeout> | null = null;

		const assets = assetsRef.current;
		const getAsset = (id: string) => assets.get(id);

		const hello = (to?: string) => transport.send({ kind: 'hello', clientID: getClientID(), name: name, assetIDs: [ ...assets.keys() ] }, to);

		const requestSnapshot = (to: string) => {
			if (!awaitingSnapshot) {
				awaitingSnapshot = true;
				transport.send({ kind: 'snapshot-request' }, to);
			}
		};

		// Show what the director sent, with whatever assets have arrived; ask for any still missing after a while
		const render = () => {
			if (!synced) {
				return;
			}

			const restored = PlayerSyncLogic.restoreAssets(synced, getAsset);
			setSession(restored.value);

			if ((restored.missing.length > 0) && !assetTimer) {
				assetTimer = setTimeout(() => {
					assetTimer = null;
					if (finished || !synced || !hostID) {
						return;
					}
					const missing = PlayerSyncLogic.restoreAssets(synced, getAsset).missing;
					if (missing.length > 0) {
						transport.send({ kind: 'asset-request', ids: missing }, hostID);
					}
				}, ASSET_WAIT_MS);
			}
		};

		const heardFromHost = (from: string) => {
			hostID = from;
			lastHeardAt = Date.now();
			failedAttemptsRef.current = 0;
			unansweredHellos = 0;
			setStatus('connected');
			setError(null);
		};

		const finish = (newStatus: PlayerJoinStatus) => {
			finished = true;
			setStatus(newStatus);
			transport.close();
		};

		// Ask the browser to keep the screen on while connected, so phones don't sleep mid-session
		const requestWakeLock = () => {
			if (!finished && ('wakeLock' in navigator) && (document.visibilityState === 'visible')) {
				navigator.wakeLock.request('screen')
					.then(lock => wakeLock = lock)
					.catch(() => null);
			}
		};

		// Only the director sends these; players only send hello, ping, snapshot-request and asset-request, which other players ignore
		const unsubscribe = transport.subscribe((message, from) => {
			if (finished) {
				return;
			}

			switch (message.kind) {
				case 'session-snapshot':
					heardFromHost(from);
					synced = message.session;
					revision = message.revision ?? null;
					awaitingSnapshot = false;
					render();
					break;
				case 'session-patch':
					heardFromHost(from);
					if (!synced || (revision !== message.baseRevision)) {
						// We've missed a change, so ask for everything
						requestSnapshot(from);
						break;
					}
					try {
						synced = PlayerSyncLogic.applyPatch(synced, message.operations);
						revision = message.revision;
						render();
					} catch (err) {
						console.error(err);
						requestSnapshot(from);
					}
					break;
				case 'asset':
					assets.set(message.id, message.data);
					render();
					break;
				case 'pong':
					heardFromHost(from);
					break;
				case 'chat':
					// Only the director's app passes on chat; ignore anything another player sends directly
					if (from === hostID) {
						setChat(current => PlayerChatLogic.addEntry(current, message.entry));
					}
					break;
				case 'chat-history':
					if (from === hostID) {
						setChat(current => PlayerChatLogic.mergeEntries(current, message.entries));
					}
					break;
				case 'participants':
					if (from === hostID) {
						setParticipants(message.participants);
					}
					break;
				case 'removed':
					finish('removed');
					break;
				case 'hosting-stopped':
					finish('stopped');
					break;
			}
		});

		const unsubscribeEvents = transport.subscribeEvents({
			// We can't tell which device is the director until it answers, so say hello to everyone who connects
			onPeerJoin: peerID => hello(peerID),
			onPeerLeave: peerID => {
				if (!finished && (peerID === hostID)) {
					hostID = null;
					setStatus('reconnecting');
				}
			},
			onError: code => setError(code)
		});

		const timer = setInterval(() => {
			if (finished) {
				return;
			}

			if (hostID) {
				transport.send({ kind: 'ping', sentAt: Date.now() }, hostID);
			}

			const now = Date.now();
			const quietFor = now - lastHeardAt;
			if (quietFor > restartAfter) {
				setStatus(current => (current === 'connecting') ? current : 'reconnecting');
				failedAttemptsRef.current += 1;
				setAttempt(current => current + 1);
			} else if (quietFor > QUIET_MS) {
				setStatus(current => (current === 'connecting') ? current : 'reconnecting');
				if (now >= nextHelloAt) {
					hello();
					nextHelloAt = now + ReconnectLogic.getDelay(unansweredHellos, PING_MS, HELLO_MAX_MS);
					unansweredHellos += 1;
				}
			}
		}, PING_MS);

		// Browsers slow down or freeze hidden pages, which can miss updates; catch up when the page wakes up
		const onWake = () => {
			if (document.visibilityState !== 'visible') {
				return;
			}
			if (hostID) {
				awaitingSnapshot = false;
				requestSnapshot(hostID);
			} else {
				hello();
			}
			requestWakeLock();
		};
		document.addEventListener('visibilitychange', onWake);
		document.addEventListener('resume', onWake);
		window.addEventListener('pageshow', onWake);

		requestWakeLock();

		sendChatRef.current = (to, text) => {
			if (!finished && hostID) {
				transport.send({ kind: 'chat-send', to: to, text: text }, hostID);
			}
		};

		return () => {
			finished = true;
			sendChatRef.current = null;
			clearInterval(timer);
			if (assetTimer) {
				clearTimeout(assetTimer);
			}
			document.removeEventListener('visibilitychange', onWake);
			document.removeEventListener('resume', onWake);
			window.removeEventListener('pageshow', onWake);
			wakeLock?.release().catch(() => null);
			unsubscribe();
			unsubscribeEvents();
			transport.close();
		};
	}, [ code, name, attempt ]);

	const sendChat = (to: string | null, text: string) => sendChatRef.current?.(to, text);

	return { session, status, error, chat, participants, sendChat };
};
