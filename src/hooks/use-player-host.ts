import { ChatEntry, ChatParticipant, DIRECTOR_CHAT_ID } from '@/models/player-chat';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { FeatureFlags } from '@/utils/feature-flags';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerSyncLogic } from '@/logic/player-sync-logic';
import { PlayerTransport } from '@/services/player-link/player-transport';
import { PlayerViewLogic } from '@/logic/player-view-logic';
import { ReconnectLogic } from '@/logic/reconnect-logic';
import { Session } from '@/models/session';
import { TrysteroTransport } from '@/services/player-link/trystero-transport';
import { useSession } from '@/contexts/data-context';

const HOSTING_CODE_KEY = 'forgesteel-hosting-code';
// The chat while hosting, kept so it survives the director's tab reloading
const HOSTING_CHAT_KEY = 'forgesteel-hosting-chat';

const DIRECTOR: ChatParticipant = { id: DIRECTOR_CHAT_ID, name: 'Director' };

const loadChat = (): ChatEntry[] => {
	try {
		return JSON.parse(localStorage.getItem(HOSTING_CHAT_KEY) ?? '[]') as ChatEntry[];
	} catch {
		return [];
	}
};

// If no player has been heard from for this long, start again with a fresh connection;
// each fresh connection that hears from nobody waits twice as long before the next, up to the maximum
const RESTART_MS = 30000;
const RESTART_MAX_MS = 5 * 60000;
// How often to check
const CHECK_MS = 5000;

// Send a patch only if it's smaller than this fraction of a full snapshot
const PATCH_SIZE_LIMIT = 0.5;

/**
 * What players were last sent: the shared session with its assets replaced by references, and the assets.
 */
interface SyncState {
	revision: number;
	value: Session;
	assets: Record<string, string>;
}

export interface ConnectedPlayer {
	peerID: string;
	clientID: string;
	name: string;
	joinedAt: number;
	lastHeardAt: number;
}

export interface PlayerHost {
	/** Whether this user can host at all (the connected players feature flag) */
	available: boolean;
	/** The join code, while hosting */
	code: string | null;
	players: ConnectedPlayer[];
	/** The most recent problem, if any */
	error: string | null;
	startHosting: () => void;
	stopHosting: () => void;
	removePlayer: (peerID: string) => void;
	/** The chat the director can see: to everyone, to the director, or from the director */
	chat: ChatEntry[];
	/** Who the director can send chat to */
	chatRecipients: ChatParticipant[];
	/** Send chat to everyone (null) or to one player, by client ID */
	sendChat: (to: string | null, text: string) => void;
}

type PeerAssets = Record<string, Set<string>>;

/**
 * Send a player the assets in the list that they don't have yet.
 */
const sendAssets = (transport: PlayerTransport, sync: SyncState, peerAssets: PeerAssets, peerID: string, ids: string[]) => {
	const known = peerAssets[peerID] ?? new Set<string>();
	peerAssets[peerID] = known;
	ids
		.filter(id => !known.has(id) && (sync.assets[id] !== undefined))
		.forEach(id => {
			known.add(id);
			transport.send({ kind: 'asset', id: id, data: sync.assets[id] }, peerID);
		});
};

/**
 * Send a player everything: the assets they don't have yet, then a snapshot.
 */
const sendSnapshot = (transport: PlayerTransport, sync: SyncState, peerAssets: PeerAssets, peerID: string) => {
	sendAssets(transport, sync, peerAssets, peerID, Object.keys(sync.assets));
	transport.send({ kind: 'session-snapshot', session: sync.value, revision: sync.revision }, peerID);
};

const createCode = () => {
	const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
	return Array.from({ length: 6 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
};

/**
 * Director side: host the session for players on other devices.
 *
 * Players join with the code; each one gets what the director is sharing, and again whenever it changes.
 * If the director's tab reloads, hosting resumes with the same code, so players reconnect by themselves.
 *
 * Pass active = false in a window that is itself a player view (a second screen, or a joined player), so it doesn't host.
 */
export const usePlayerHost = (active: boolean): PlayerHost => {
	const session = useSession();
	const available = FeatureFlags.hasFlag(FeatureFlags.connectedPlayers.code);

	const [ code, setCode ] = useState<string | null>(() => available ? localStorage.getItem(HOSTING_CODE_KEY) : null);
	const [ players, setPlayers ] = useState<Record<string, ConnectedPlayer>>({});
	const [ error, setError ] = useState<string | null>(null);

	// Every chat message, including those between players, which the director passes on but doesn't see
	const [ chatLog, setChatLog ] = useState<ChatEntry[]>(() => (available && localStorage.getItem(HOSTING_CODE_KEY)) ? loadChat() : []);
	const chatLogRef = useRef(chatLog);
	chatLogRef.current = chatLog;

	// Changing this starts a fresh connection
	const [ attempt, setAttempt ] = useState(0);
	// How many fresh connections in a row have heard from no player;
	// while this is above zero, players are expected back, even though none are connected
	const failedAttemptsRef = useRef(0);

	const transportRef = useRef<PlayerTransport | null>(null);
	const blockedClientIDsRef = useRef(new Set<string>());
	const playersRef = useRef(players);
	playersRef.current = players;

	// What's shared, with large files (such as map images) taken out, to be sent separately
	const prepared = useMemo(() => PlayerSyncLogic.extractAssets(PlayerViewLogic.getSharedSession(session)), [ session ]);
	const syncRef = useRef<SyncState>({ revision: 1, value: prepared.value, assets: prepared.assets });
	// The assets each player already has, by peer ID
	const peerAssetsRef = useRef<PeerAssets>({});

	const getParticipants = (current: Record<string, ConnectedPlayer>): ChatParticipant[] => {
		const byClient = new Map<string, ChatParticipant>();
		Object.values(current).forEach(p => byClient.set(p.clientID, { id: p.clientID, name: p.name }));
		return [ DIRECTOR, ...byClient.values() ];
	};

	// Record a chat message, and send it to each connected player who can see it
	const deliverChat = (transport: PlayerTransport, entry: ChatEntry) => {
		const log = PlayerChatLogic.addEntry(chatLogRef.current, entry);
		chatLogRef.current = log;
		setChatLog(log);
		localStorage.setItem(HOSTING_CHAT_KEY, JSON.stringify(log));

		const peerIDs = Object.values(playersRef.current)
			.filter(p => PlayerChatLogic.isVisibleTo(entry, p.clientID))
			.map(p => p.peerID);
		if (peerIDs.length > 0) {
			transport.send({ kind: 'chat', entry: entry }, peerIDs);
		}
	};

	useEffect(() => {
		if (!code || !active) {
			return;
		}

		const transport = new TrysteroTransport(code);
		transportRef.current = transport;

		// Back off: the longer it's been since any player was heard from, the longer to wait between tries
		const restartAfter = ReconnectLogic.getDelay(failedAttemptsRef.current, RESTART_MS, RESTART_MAX_MS);
		let lastHeardAt = Date.now();

		const unsubscribe = transport.subscribe((message, from) => {
			if ((message.kind === 'hello') || playersRef.current[from]) {
				lastHeardAt = Date.now();
				if (failedAttemptsRef.current > 0) {
					failedAttemptsRef.current = 0;
					setError(null);
				}
			}

			switch (message.kind) {
				case 'hello': {
					if (blockedClientIDsRef.current.has(message.clientID)) {
						transport.send({ kind: 'removed' }, from);
						return;
					}

					peerAssetsRef.current[from] = new Set(message.assetIDs);
					const now = Date.now();
					setPlayers(current => {
						// A player who reconnects arrives with a new peer ID; drop their old one
						const copy = Object.fromEntries(Object.entries(current).filter(([ , p ]) => p.clientID !== message.clientID));
						const existing = Object.values(current).find(p => p.clientID === message.clientID);
						copy[from] = { peerID: from, clientID: message.clientID, name: message.name, joinedAt: existing?.joinedAt ?? now, lastHeardAt: now };
						return copy;
					});
					sendSnapshot(transport, syncRef.current, peerAssetsRef.current, from);
					transport.send({ kind: 'chat-history', entries: chatLogRef.current.filter(e => PlayerChatLogic.isVisibleTo(e, message.clientID)) }, from);
					break;
				}
				case 'chat-send': {
					const player = playersRef.current[from];
					if (!player) {
						break;
					}
					const entry = PlayerChatLogic.createEntry({ id: player.clientID, name: player.name }, message.to, message.text, getParticipants(playersRef.current));
					if (entry) {
						deliverChat(transport, entry);
					}
					break;
				}
				case 'snapshot-request':
					if (playersRef.current[from]) {
						sendSnapshot(transport, syncRef.current, peerAssetsRef.current, from);
					}
					break;
				case 'asset-request':
					if (playersRef.current[from]) {
						// They've asked, so they don't have them, whatever we think
						message.ids.forEach(id => peerAssetsRef.current[from]?.delete(id));
						sendAssets(transport, syncRef.current, peerAssetsRef.current, from, message.ids);
					}
					break;
				case 'ping':
					// Ignore pings from devices that haven't said hello; with no reply, they say hello again
					if (playersRef.current[from]) {
						setPlayers(current => current[from] ? { ...current, [from]: { ...current[from], lastHeardAt: Date.now() } } : current);
						transport.send({ kind: 'pong', sentAt: message.sentAt }, from);
					}
					break;
			}
		});

		const unsubscribeEvents = transport.subscribeEvents({
			onPeerLeave: peerID => setPlayers(current => {
				delete peerAssetsRef.current[peerID];
				if (!current[peerID]) {
					return current;
				}
				const copy = { ...current };
				delete copy[peerID];
				return copy;
			}),
			onError: (_code, message) => setError(message)
		});

		// Players ping every few seconds, so if every one of them has gone quiet, it's probably this end that has lost its connection
		const timer = setInterval(() => {
			const expectingPlayers = (Object.keys(playersRef.current).length > 0) || (failedAttemptsRef.current > 0);
			if (expectingPlayers && (Date.now() - lastHeardAt > restartAfter)) {
				failedAttemptsRef.current += 1;
				setError('Lost touch with every player; reconnecting...');
				setAttempt(current => current + 1);
			}
		}, CHECK_MS);

		return () => {
			clearInterval(timer);
			unsubscribe();
			unsubscribeEvents();
			transport.close();
			transportRef.current = null;
			peerAssetsRef.current = {};
			setPlayers({});
		};
	}, [ code, active, attempt ]);

	// Whenever someone joins or leaves, tell everyone who they can send chat to
	const participantsKey = JSON.stringify(getParticipants(players));
	useEffect(() => {
		const transport = transportRef.current;
		const peerIDs = Object.keys(playersRef.current);
		if (transport && (peerIDs.length > 0)) {
			transport.send({ kind: 'participants', participants: JSON.parse(participantsKey) as ChatParticipant[] }, peerIDs);
		}
	}, [ participantsKey ]);

	// Whenever what's shared changes, send players any new assets, then the changes (or, if that's not much smaller, all of it)
	useEffect(() => {
		const previous = syncRef.current;
		const operations = PlayerSyncLogic.diff(previous.value, prepared.value);
		if (operations.length === 0) {
			return;
		}

		const next: SyncState = { revision: previous.revision + 1, value: prepared.value, assets: prepared.assets };
		syncRef.current = next;

		const transport = transportRef.current;
		const peerIDs = Object.keys(playersRef.current);
		if (!transport || (peerIDs.length === 0)) {
			return;
		}

		peerIDs.forEach(peerID => sendAssets(transport, next, peerAssetsRef.current, peerID, Object.keys(next.assets)));

		const patchSize = JSON.stringify(operations).length;
		const snapshotSize = JSON.stringify(next.value).length;
		if (patchSize < snapshotSize * PATCH_SIZE_LIMIT) {
			transport.send({ kind: 'session-patch', baseRevision: previous.revision, revision: next.revision, operations: operations }, peerIDs);
		} else {
			transport.send({ kind: 'session-snapshot', session: next.value, revision: next.revision }, peerIDs);
		}
	}, [ prepared ]);

	const startHosting = () => {
		if (!available) {
			return;
		}

		const newCode = createCode();
		localStorage.setItem(HOSTING_CODE_KEY, newCode);
		blockedClientIDsRef.current.clear();
		failedAttemptsRef.current = 0;
		localStorage.removeItem(HOSTING_CHAT_KEY);
		chatLogRef.current = [];
		setChatLog([]);
		setError(null);
		setCode(newCode);
	};

	const stopHosting = () => {
		localStorage.removeItem(HOSTING_CODE_KEY);
		localStorage.removeItem(HOSTING_CHAT_KEY);
		const transport = transportRef.current;
		const stop = () => {
			failedAttemptsRef.current = 0;
			setCode(null);
			setError(null);
			chatLogRef.current = [];
			setChatLog([]);
		};
		if (transport) {
			transport.send({ kind: 'hosting-stopped' }, Object.keys(playersRef.current)).finally(stop);
		} else {
			stop();
		}
	};

	const removePlayer = (peerID: string) => {
		const player = playersRef.current[peerID];
		if (!player) {
			return;
		}

		blockedClientIDsRef.current.add(player.clientID);
		delete peerAssetsRef.current[peerID];
		transportRef.current?.send({ kind: 'removed' }, peerID);
		setPlayers(current => {
			const copy = { ...current };
			delete copy[peerID];
			return copy;
		});
	};

	const sendChat = (to: string | null, text: string) => {
		const transport = transportRef.current;
		if (!transport) {
			return;
		}
		const entry = PlayerChatLogic.createEntry(DIRECTOR, to, text, getParticipants(playersRef.current));
		if (entry) {
			deliverChat(transport, entry);
		}
	};

	return {
		available: available,
		code: active ? code : null,
		players: Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt),
		error: error,
		startHosting: startHosting,
		stopHosting: stopHosting,
		removePlayer: removePlayer,
		chat: chatLog.filter(e => PlayerChatLogic.isVisibleTo(e, DIRECTOR_CHAT_ID)),
		chatRecipients: PlayerChatLogic.getRecipients(getParticipants(players), DIRECTOR_CHAT_ID),
		sendChat: sendChat
	};
};

export const PlayerHostContext = createContext<PlayerHost | null>(null);

export const usePlayerHostContext = () => {
	const context = useContext(PlayerHostContext);
	if (!context) {
		throw new Error('usePlayerHostContext may only be used within <PlayerHostContext>');
	}
	return context;
};
