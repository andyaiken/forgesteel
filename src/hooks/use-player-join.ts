import { AbilitySpend, ChatVoice, RollSpec } from '@/models/player-chat';
import { AbilityUseMessage, MiniMoveMessage, PlayerMessage } from '@/models/player-message';
import { JoinResult, JoinState, PlayerJoinLogic, PlayerJoinStatus } from '@/logic/player-join-logic';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useDataManager, useHeroes } from '@/contexts/data-context';
import { Characteristic } from '@/enums/characteristic';
import { Hero } from '@/models/hero';
import { HeroSyncLogic } from '@/logic/hero-sync-logic';
import { HeroTokenSpend } from '@/logic/hero-token-logic';
import { MapMeasure } from '@/models/map-measure';
import { PlayerProtocolLogic } from '@/logic/player-protocol-logic';
import { PlayerSyncLogic } from '@/logic/player-sync-logic';
import { ReconnectLogic } from '@/logic/reconnect-logic';
import { RollState } from '@/enums/roll-state';
import { Session } from '@/models/session';
import { TrysteroTransport } from '@/services/player-link/trystero-transport';
import { Utils } from '@/utils/utils';
import { useMapMeasures } from '@/hooks/use-map-measures';
import { useMapPings } from '@/hooks/use-map-pings';

export type { PlayerJoinStatus, SubmitHeroResult } from '@/logic/player-join-logic';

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

// For each hero this device keeps in step with a director, the version (as a HeroSyncLogic key) both last had
const HERO_SYNC_KEY = 'forgesteel-player-hero-sync';

const getSyncBases = (): Record<string, string> => {
	try {
		return JSON.parse(localStorage.getItem(HERO_SYNC_KEY) ?? '{}') as Record<string, string>;
	} catch {
		return {};
	}
};

const getSyncBase = (heroID: string): string | null => getSyncBases()[heroID] ?? null;

const setSyncBase = (heroID: string, key: string) => {
	const bases = getSyncBases();
	if (bases[heroID] !== key) {
		bases[heroID] = key;
		localStorage.setItem(HERO_SYNC_KEY, JSON.stringify(bases));
	}
};

// The session this device has joined, kept so that if the page reloads (or a phone throws it away while it's in the background),
// it rejoins by itself; the director recognises the device (by its client ID), so the player is back as the same hero.
// Forgotten when the player leaves, the director ends the session, or the director removes them.
const JOINED_KEY = 'forgesteel-player-joined';

// A page that has already been connected to a director's session often can't connect again (Trystero keeps something from the
// first connection that stops the second working; reloading clears it). So joining a second time reloads the page first,
// and the reloaded page joins the session kept above.
let pageHasConnected = false;

const getStoredJoin = (): JoinedSession | null => {
	try {
		const joined = JSON.parse(localStorage.getItem(JOINED_KEY) ?? 'null') as JoinedSession | null;
		return joined && (typeof joined.code === 'string') && (typeof joined.name === 'string') ? joined : null;
	} catch {
		return null;
	}
};

const storeJoin = (joined: JoinedSession | null) => {
	if (joined) {
		localStorage.setItem(JOINED_KEY, JSON.stringify(joined));
	} else {
		localStorage.removeItem(JOINED_KEY);
	}
};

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
 * What each message means is worked out by PlayerJoinLogic; this does the sending, the timers and the saving.
 *
 * @param code the director's code, or null to stay disconnected
 * @param name the name the director sees for this player
 */
export const usePlayerJoin = (code: string | null, name: string) => {
	const [ state, setState ] = useState<JoinState>(PlayerJoinLogic.createState);
	const { pings, addPing } = useMapPings();
	const addPingRef = useRef(addPing);
	addPingRef.current = addPing;
	const { measures, setMeasure } = useMapMeasures();
	const setMeasureRef = useRef(setMeasure);
	setMeasureRef.current = setMeasure;
	const stateRef = useRef(state);
	stateRef.current = state;
	// What's shown: what the director sent, with whatever large files (such as map images) have arrived
	const [ session, setSession ] = useState<Session | null>(null);
	// This player's hero, as it stands now
	const [ hero, setHero ] = useState<Hero | null>(null);
	// Whether all of the hero's files (such as its portrait) have arrived, so it can be stored
	const [ heroComplete, setHeroComplete ] = useState(false);
	const [ error, setError ] = useState<string | null>(null);
	// Something to tell the player about their own copy of their hero
	const [ syncNotice, setSyncNotice ] = useState<{ type: 'success' | 'warning', text: string } | null>(null);
	// Changing this starts a fresh connection
	const [ attempt, setAttempt ] = useState(0);
	// How many fresh connections in a row haven't reached the director
	const failedAttemptsRef = useRef(0);
	// Sends a message to the director, while connected
	const sendRef = useRef<((message: PlayerMessage) => void) | null>(null);
	// Changes the state, through the connection (which keeps the latest copy) while there is one
	const changeRef = useRef<((change: (state: JoinState) => JoinState) => void) | null>(null);
	// Large files by ID; kept across reconnections, so the director doesn't send them again
	const assetsRef = useRef(new Map<string, string>());

	// Joining another session (or leaving) starts again from nothing
	const [ stateCode, setStateCode ] = useState(code);
	if (stateCode !== code) {
		setStateCode(code);
		setState(PlayerJoinLogic.createState());
		setSession(null);
		setHero(null);
		setHeroComplete(false);
		setError(null);
		setSyncNotice(null);
	}

	useEffect(() => {
		if (!code) {
			return;
		}

		pageHasConnected = true;
		const transport = new TrysteroTransport(code);
		// The state as of this connection; React's copy lags behind while messages arrive together
		let current = PlayerJoinLogic.reconnect(stateRef.current);
		let lastHeardAt = Date.now();
		// Back off: the longer it's been since the director answered, the longer to wait between tries
		const restartAfter = ReconnectLogic.getDelay(failedAttemptsRef.current, RESTART_MS, RESTART_MAX_MS);
		let unansweredHellos = 0;
		let nextHelloAt = 0;
		let closed = false;
		let wakeLock: WakeLockSentinel | null = null;
		let assetTimer: ReturnType<typeof setTimeout> | null = null;

		const assets = assetsRef.current;
		const getAsset = (id: string) => assets.get(id);
		const isFinished = () => closed || PlayerJoinLogic.isFinished(current.status);

		const update = (next: JoinState) => {
			if (next === current) {
				return;
			}
			current = next;
			setState(next);
			if (PlayerJoinLogic.isFinished(next.status)) {
				transport.close();
			}
		};

		const hello = (to?: string) => transport.send({ kind: 'hello', version: PlayerProtocolLogic.VERSION, clientID: getClientID(), name: name, assetIDs: [ ...assets.keys() ] }, to);

		// Show what the director sent, with whatever assets have arrived; ask for any still missing after a while
		const render = (parts: { session: boolean, hero: boolean }) => {
			if (parts.session && current.synced) {
				setSession(PlayerSyncLogic.restoreAssets(current.synced, getAsset).value);
			}
			if (parts.hero) {
				const restored = current.syncedHero ? PlayerSyncLogic.restoreAssets(current.syncedHero, getAsset) : null;
				setHero(restored ? restored.value : null);
				setHeroComplete(!!restored && (restored.missing.length === 0));
			}

			if ((PlayerJoinLogic.getMissing(current, getAsset).length > 0) && !assetTimer) {
				assetTimer = setTimeout(() => {
					assetTimer = null;
					const missing = PlayerJoinLogic.getMissing(current, getAsset);
					if (!isFinished() && current.hostID && (missing.length > 0)) {
						transport.send({ kind: 'asset-request', ids: missing }, current.hostID);
					}
				}, ASSET_WAIT_MS);
			}
		};

		const apply = (result: JoinResult, from: string) => {
			if (result.asset) {
				assets.set(result.asset.id, result.asset.data);
			}
			if (result.ping) {
				addPingRef.current(result.ping);
			}
			if (result.measure) {
				setMeasureRef.current(result.measure.senderID, result.measure.measure);
			}
			if (result.heardFromHost) {
				lastHeardAt = Date.now();
				failedAttemptsRef.current = 0;
				unansweredHellos = 0;
				setError(null);
			}
			update(result.state);
			result.replies.forEach(reply => transport.send(reply, from));
			if (result.changed.session || result.changed.hero) {
				render(result.changed);
			}
		};

		const unsubscribe = transport.subscribe((message, from) => {
			if (!closed) {
				apply(PlayerJoinLogic.receive(current, message, from), from);
			}
		});

		const unsubscribeEvents = transport.subscribeEvents({
			// We can't tell which device is the director until it answers, so say hello to everyone who connects
			onPeerJoin: peerID => hello(peerID),
			onPeerLeave: peerID => {
				update(PlayerJoinLogic.peerLeft(current, peerID));
			},
			onError: code => setError(code)
		});

		// Ask the browser to keep the screen on while connected, so phones don't sleep mid-session
		const requestWakeLock = () => {
			if (!isFinished() && ('wakeLock' in navigator) && (document.visibilityState === 'visible')) {
				navigator.wakeLock.request('screen')
					.then(lock => wakeLock = lock)
					.catch(() => null);
			}
		};

		const timer = setInterval(() => {
			if (isFinished()) {
				return;
			}

			if (current.hostID) {
				transport.send({ kind: 'ping', sentAt: Date.now() }, current.hostID);
			}

			const now = Date.now();
			const quietFor = now - lastHeardAt;
			if (quietFor > restartAfter) {
				update(PlayerJoinLogic.wentQuiet(current));
				failedAttemptsRef.current += 1;
				setAttempt(n => n + 1);
			} else if (quietFor > QUIET_MS) {
				update(PlayerJoinLogic.wentQuiet(current));
				if (now >= nextHelloAt) {
					hello();
					nextHelloAt = now + ReconnectLogic.getDelay(unansweredHellos, PING_MS, HELLO_MAX_MS);
					unansweredHellos += 1;
				}
			}
		}, PING_MS);

		// Browsers slow down or freeze hidden pages, which can miss updates; catch up when the page wakes up
		const onWake = () => {
			if (isFinished() || (document.visibilityState !== 'visible')) {
				return;
			}
			const hostID = current.hostID;
			if (hostID) {
				const requested = PlayerJoinLogic.requestSnapshot(current, true);
				update(requested.state);
				requested.replies.forEach(reply => transport.send(reply, hostID));
			} else {
				hello();
			}
			requestWakeLock();
		};
		document.addEventListener('visibilitychange', onWake);
		document.addEventListener('resume', onWake);
		window.addEventListener('pageshow', onWake);

		requestWakeLock();

		sendRef.current = message => {
			if (!isFinished() && current.hostID) {
				transport.send(message, current.hostID);
			}
		};
		changeRef.current = change => update(change(current));

		return () => {
			closed = true;
			sendRef.current = null;
			changeRef.current = null;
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

	const sendChat = (to: string | null, text: string, voice: ChatVoice | null = null) => {
		sendRef.current?.({ kind: 'chat-send', to: to, text: text, asHero: !!voice, language: voice ? voice.language : null });
	};

	// Ask the director's app to make a roll (answering one of its requests, or not)
	const sendRoll = (spec: RollSpec, characteristic: Characteristic | null, rollState: RollState, modifier: number, itemID: string | null) => {
		sendRef.current?.({ kind: 'roll-send', spec: spec, characteristic: characteristic, rollState: rollState, modifier: modifier, itemID: itemID });
	};

	// Use one of their hero's abilities, on these targets (minis on the shared map); the director's app makes its power roll and tells everyone
	// actorID: who's using it, when it isn't the player's hero (a creature their hero controls)
	// spend: what the hero spends on it beyond its own cost (extra costs, surges)
	const sendAbility = (abilityID: string, rollState: RollState, targetIDs: string[], actorID?: string, spend?: AbilitySpend) => {
		const message: AbilityUseMessage = { kind: 'ability-use', abilityID: abilityID, rollState: rollState, targetIDs: targetIDs };
		if (actorID) {
			message.actorID = actorID;
		}
		if (spend) {
			message.spend = spend;
		}
		sendRef.current?.(message);
	};

	// Roll the initiative the director asked for (by its table item)
	const sendInitiativeRoll = (itemID: string) => sendRef.current?.({ kind: 'initiative-roll', itemID: itemID });
	// Spend some of the party's hero tokens for this player's hero
	const sendHeroTokenSpend = (spend: HeroTokenSpend) => sendRef.current?.({ kind: 'hero-token-spend', spend: spend });

	// Answer a poll the director asked (by its table item), choosing one of its options (by index)
	const sendPollVote = (itemID: string, option: number) => sendRef.current?.({ kind: 'poll-vote', itemID: itemID, option: option });

	// Take one of the items the director offered (by its table item and lot), for this player's hero
	const sendItemTake = (itemID: string, lotID: string) => sendRef.current?.({ kind: 'item-take', itemID: itemID, lotID: lotID });

	// Tell the director this player's hero has finished their turn
	const sendEndTurn = () => sendRef.current?.({ kind: 'end-turn' });

	// Ask the director to move one of this player's minis on the shared map
	const moveMini = (mapID: string, miniID: string, x: number, y: number, z?: number, path?: { x: number, y: number }[], free?: boolean) => {
		const message: MiniMoveMessage = { kind: 'mini-move', mapID: mapID, miniID: miniID, x: x, y: y };
		if (z !== undefined) {
			message.z = z;
		}
		if (path) {
			message.path = path;
		}
		if (free) {
			message.free = true;
		}
		sendRef.current?.(message);
	};

	// Ping a square on the shared map
	const sendPing = (mapID: string, x: number, y: number, z?: number) => sendRef.current?.(z === undefined ? { kind: 'map-ping-send', mapID: mapID, x: x, y: y } : { kind: 'map-ping-send', mapID: mapID, x: x, y: y, z: z });

	// Share what this player is measuring on the shared map (null when they stop)
	const sendMeasure = (measure: MapMeasure | null) => sendRef.current?.({ kind: 'map-measure-send', measure: measure });

	// Send the director an X-card (anonymously)
	const sendXCard = () => sendRef.current?.({ kind: 'x-card' });

	// Ask for another colour on the shared map (an EncounterGroupColors key); the director's app gives it only if it's free
	const setColor = (color: string) => sendRef.current?.({ kind: 'set-color', color: color });

	// Claim a hero (or give it up)
	const claimHero = (heroID: string | null) => sendRef.current?.({ kind: 'claim-hero', heroID: heroID });

	const submitHero = (hero: Hero) => {
		const clear = (current: JoinState) => ({ ...current, submitResult: null });
		if (changeRef.current) {
			changeRef.current(clear);
		} else {
			setState(clear);
		}
		// Once the director has it, this is the version both sides have
		setSyncBase(hero.id, HeroSyncLogic.getKey(hero));
		sendRef.current?.({ kind: 'submit-hero', hero: hero, update: false });
	};

	// Keep this device's own copy of the hero being played in step with the director's (see PlayerJoinLogic.getHeroSyncStep).
	// The director's copy is wherever the hero is live: in an encounter if it's in one, otherwise in the director's hero list.
	const ownHeroes = useHeroes();
	const dataManager = useDataManager();
	const ownHero = (hero && heroComplete) ? (ownHeroes.find(h => h.id === hero.id) ?? null) : null;
	const lastSentRef = useRef<string | null>(null);
	useEffect(() => {
		if (!hero || !heroComplete || (state.status !== 'connected')) {
			return;
		}

		const step = PlayerJoinLogic.getHeroSyncStep(ownHero, hero, getSyncBase(hero.id));
		if (step.base) {
			setSyncBase(hero.id, step.base);
		}
		if (step.save) {
			dataManager.saveHero(step.save).catch(err => console.error(err));
		}
		if (step.notice) {
			setSyncNotice(step.notice);
		}
		if (step.send) {
			// Only once per version, while the director catches up
			const key = HeroSyncLogic.getKey(step.send);
			if (lastSentRef.current !== key) {
				lastSentRef.current = key;
				sendRef.current?.({ kind: 'submit-hero', hero: step.send, update: true });
			}
		}
	}, [ hero, ownHero, heroComplete, state.status, dataManager ]);

	// The player changes their hero in play (their vitals, or a creature they control): their own copy is saved, and the sync above sends it on.
	// If they have no copy of their own, it goes straight to the director
	const updateHero = (value: Hero) => {
		if (ownHero && (ownHero.id === value.id)) {
			dataManager.saveHero({ ...value, folder: ownHero.folder, isActive: ownHero.isActive }).catch(err => console.error(err));
		} else {
			sendRef.current?.({ kind: 'submit-hero', hero: value, update: true });
		}
	};

	// The hero may be edited in another window; look again when this one comes back into view
	const ownHeroRef = useRef(ownHero);
	ownHeroRef.current = ownHero;
	useEffect(() => {
		const onFocus = () => {
			if (ownHeroRef.current && (document.visibilityState === 'visible')) {
				dataManager.refreshHero(ownHeroRef.current).catch(err => console.error(err));
			}
		};
		window.addEventListener('focus', onFocus);
		document.addEventListener('visibilitychange', onFocus);
		return () => {
			window.removeEventListener('focus', onFocus);
			document.removeEventListener('visibilitychange', onFocus);
		};
	}, [ dataManager ]);

	return {
		session: session,
		status: state.status,
		error: error,
		chat: state.chat,
		table: state.table,
		heroTokens: state.heroTokens,
		participants: state.participants,
		sendChat: sendChat,
		sendRoll: sendRoll,
		sendAbility: sendAbility,
		sendEndTurn: sendEndTurn,
		sendInitiativeRoll: sendInitiativeRoll,
		sendHeroTokenSpend: sendHeroTokenSpend,
		sendPollVote: sendPollVote,
		sendItemTake: sendItemTake,
		moveMini: moveMini,
		pings: pings,
		sendPing: sendPing,
		measures: measures,
		sendMeasure: sendMeasure,
		setColor: setColor,
		sendXCard: sendXCard,
		heroes: state.heroes,
		claimHero: claimHero,
		hero: hero,
		rules: state.rules,
		submitHero: submitHero,
		updateHero: updateHero,
		submitResult: state.submitResult,
		syncNotice: syncNotice,
		clearSyncNotice: () => setSyncNotice(null)
	};
};

/**
 * What the player said when joining: the session's code, and their name.
 */
export interface JoinedSession {
	code: string;
	name: string;
}

/**
 * Text describing a connection's status, for the player.
 */
export const getPlayerJoinStatusText = (status: PlayerJoinStatus) => {
	switch (status) {
		case 'connecting':
			return 'Looking for your director...';
		case 'connected':
			return 'Connected';
		case 'reconnecting':
			return 'Lost touch with your director; reconnecting...';
		case 'away':
			return 'Your director has closed Forge Steel; you\'ll reconnect when they\'re back.';
		case 'removed':
			return 'Your director has removed you from the session.';
		case 'stopped':
			return 'Your director has ended the session.';
		case 'outdated':
			return 'Your app is older than your director\'s. Refresh this page to update it, then join again.';
		case 'director-outdated':
			return 'Your director\'s app is older than yours. Ask them to refresh their page, then join again.';
	}
};

/**
 * The player's connection to a director's session, kept for the whole app (not just the join page),
 * so the player can go to their hero and back without losing it.
 */
export const usePlayerConnection = () => {
	// The session this device joined before the page loaded, if any (including after a reload to join again; see joinSession)
	const [ joined, setJoined ] = useState<JoinedSession | null>(getStoredJoin);
	// Whether that's what this page started with, rather than the player joining here
	const [ restored ] = useState(() => !!joined);
	const connection = usePlayerJoin(joined ? joined.code : null, joined ? joined.name : '');
	// Why the player was last logged out of a session by their director, if they were
	const [ ended, setEnded ] = useState<string | null>(null);

	// When the director ends the session, the player is logged out, and told why
	if (joined && (connection.status === 'stopped')) {
		setJoined(null);
		setEnded(getPlayerJoinStatusText('stopped'));
	}

	// Remember the session, unless it has ended for this player (an app that needs refreshing rejoins once it's refreshed)
	const forget = !joined || [ 'stopped', 'removed' ].includes(connection.status);
	useEffect(() => storeJoin(forget ? null : joined), [ joined, forget ]);

	return {
		...connection,
		/** The session this player has joined, or null if they haven't */
		joined: joined,
		/** Whether the player had joined before this page loaded, so it rejoined by itself */
		restored: restored,
		/** Why the player was last logged out of a session by their director (it ended), if they were */
		ended: ended,
		clearEnded: () => setEnded(null),
		joinSession: (code: string, name: string) => {
			setEnded(null);
			if (pageHasConnected) {
				// This page has been connected before, so it might not connect again; reload it, and join from there
				storeJoin({ code: code, name: name });
				window.location.reload();
				return;
			}
			storeJoin({ code: code, name: name });
			setJoined({ code: code, name: name });
		},
		leaveSession: () => {
			storeJoin(null);
			setJoined(null);
		}
	};
};

export type PlayerConnection = ReturnType<typeof usePlayerConnection>;

export const PlayerJoinContext = createContext<PlayerConnection | null>(null);

/**
 * The player's connection to a director's session; null outside the app.
 */
export const usePlayerJoinContext = () => useContext(PlayerJoinContext);
