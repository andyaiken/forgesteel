import { ChatEntry, ChatParticipant, ChatVoice, RollSpec } from '@/models/player-chat';
import { useDataManager, useHeroes } from '@/contexts/data-context';
import { useEffect, useRef, useState } from 'react';
import { CampaignRules } from '@/logic/hero-submit-logic';
import { ClaimableHero } from '@/models/hero-claim';
import { Hero } from '@/models/hero';
import { HeroSyncLogic } from '@/logic/hero-sync-logic';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerSyncLogic } from '@/logic/player-sync-logic';
import { ReconnectLogic } from '@/logic/reconnect-logic';
import { RollState } from '@/enums/roll-state';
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

/** What the director said about a hero this player submitted: accepted if there are no problems */
export interface SubmitHeroResult {
	heroName: string;
	/** True when this was a change to the hero being played, rather than bringing a hero */
	update: boolean;
	problems: string[];
}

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
	// The campaign's heroes this player can claim, and which is theirs
	const [ heroes, setHeroes ] = useState<ClaimableHero[]>([]);
	// This player's hero, as it stands now
	const [ hero, setHero ] = useState<Hero | null>(null);
	// Whether all of the hero's files (such as its portrait) have arrived, so it can be stored
	const [ heroComplete, setHeroComplete ] = useState(false);
	// Something to tell the player about keeping their hero in step
	const [ syncNotice, setSyncNotice ] = useState<string | null>(null);
	// What a hero needs to join the hosted campaign (null if there's no campaign)
	const [ rules, setRules ] = useState<CampaignRules | null>(null);
	// What the director said about the last hero this player submitted
	const [ submitResult, setSubmitResult ] = useState<SubmitHeroResult | null>(null);
	// Sends chat to the director, while connected
	const sendChatRef = useRef<((to: string | null, text: string, voice: ChatVoice | null) => void) | null>(null);
	const sendRollRef = useRef<((spec: RollSpec, rollState: RollState, modifier: number, requestID: string | null) => void) | null>(null);
	// Claims a hero (or gives it up), while connected
	const claimHeroRef = useRef<((heroID: string | null) => void) | null>(null);
	const submitHeroRef = useRef<((hero: Hero, update: boolean) => void) | null>(null);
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
		// This player's hero, as the director last sent it, with assets as references
		let syncedHero: Hero | null = null;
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

		// The assets still missing from what the director has sent (the session and this player's hero)
		const getMissing = () => [
			...(synced ? PlayerSyncLogic.restoreAssets(synced, getAsset).missing : []),
			...(syncedHero ? PlayerSyncLogic.restoreAssets(syncedHero, getAsset).missing : [])
		];

		// Show what the director sent, with whatever assets have arrived; ask for any still missing after a while
		const render = (parts: { session?: boolean, hero?: boolean } = { session: true, hero: true }) => {
			if (parts.session && synced) {
				setSession(PlayerSyncLogic.restoreAssets(synced, getAsset).value);
			}
			if (parts.hero) {
				const restored = syncedHero ? PlayerSyncLogic.restoreAssets(syncedHero, getAsset) : null;
				setHero(restored ? restored.value : null);
				setHeroComplete(!!restored && (restored.missing.length === 0));
			}

			if ((getMissing().length > 0) && !assetTimer) {
				assetTimer = setTimeout(() => {
					assetTimer = null;
					if (finished || !hostID) {
						return;
					}
					const missing = getMissing();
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
					render({ session: true });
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
						render({ session: true });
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
				case 'heroes':
					if (from === hostID) {
						setHeroes(message.heroes);
						setRules(message.rules ?? null);
					}
					break;
				case 'submit-hero-result':
					// An accepted change to the hero being played needs no comment
					if ((from === hostID) && (!message.update || (message.problems.length > 0))) {
						setSubmitResult({ heroName: message.heroName, update: !!message.update, problems: message.problems });
					}
					break;
				case 'your-hero':
					if (from === hostID) {
						syncedHero = message.hero;
						render({ hero: true });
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

		sendChatRef.current = (to, text, voice) => {
			if (!finished && hostID) {
				transport.send({ kind: 'chat-send', to: to, text: text, asHero: !!voice, language: voice ? voice.language : null }, hostID);
			}
		};
		sendRollRef.current = (spec, rollState, modifier, requestID) => {
			if (!finished && hostID) {
				transport.send({ kind: 'roll-send', spec: spec, rollState: rollState, modifier: modifier, requestID: requestID }, hostID);
			}
		};
		claimHeroRef.current = heroID => {
			if (!finished && hostID) {
				transport.send({ kind: 'claim-hero', heroID: heroID }, hostID);
			}
		};
		submitHeroRef.current = (hero, update) => {
			if (!finished && hostID) {
				transport.send({ kind: 'submit-hero', hero: hero, update: update }, hostID);
			}
		};

		return () => {
			finished = true;
			sendChatRef.current = null;
			sendRollRef.current = null;
			claimHeroRef.current = null;
			submitHeroRef.current = null;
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

	const sendChat = (to: string | null, text: string, voice: ChatVoice | null = null) => sendChatRef.current?.(to, text, voice);

	// Ask the director's app to make a roll (answering one of its requests, or not)
	const sendRoll = (spec: RollSpec, rollState: RollState, modifier: number, requestID: string | null) => sendRollRef.current?.(spec, rollState, modifier, requestID);

	const claimHero = (heroID: string | null) => claimHeroRef.current?.(heroID);
	const submitHero = (hero: Hero) => {
		setSubmitResult(null);
		// Once the director has it, this is the version both sides have
		setSyncBase(hero.id, HeroSyncLogic.getKey(hero));
		submitHeroRef.current?.(hero, false);
	};

	// Keep this device's own copy of the hero being played in step with the director's:
	// the director's changes are stored here, and this player's changes are sent to the director.
	// The director's copy is wherever the hero is live: in an encounter if it's in one, otherwise in the director's hero list.
	const ownHeroes = useHeroes();
	const dataManager = useDataManager();
	const ownHero = (hero && heroComplete) ? (ownHeroes.find(h => h.id === hero.id) ?? null) : null;
	const lastSentRef = useRef<string | null>(null);
	useEffect(() => {
		if (!hero || !ownHero || !heroComplete || (status !== 'connected')) {
			return;
		}

		const base = getSyncBase(hero.id);
		const action = HeroSyncLogic.getAction(ownHero, hero, base);
		switch (action) {
			case 'none':
				setSyncBase(hero.id, HeroSyncLogic.getKey(hero));
				break;
			case 'take':
			case 'conflict':
				setSyncBase(hero.id, HeroSyncLogic.getKey(hero));
				dataManager.saveHero(HeroSyncLogic.toOwnCopy(hero, ownHero)).catch(err => console.error(err));
				if (action === 'conflict') {
					setSyncNotice(`${hero.name || 'Your hero'} was changed on your director's device and on yours; their version has been kept.`);
				}
				break;
			case 'send': {
				const key = HeroSyncLogic.getKey(ownHero);
				if (lastSentRef.current !== key) {
					lastSentRef.current = key;
					submitHeroRef.current?.(ownHero, true);
				}
				break;
			}
		}
	}, [ hero, ownHero, heroComplete, status, dataManager ]);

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

	return { session, status, error, chat, participants, sendChat, sendRoll, heroes, claimHero, hero, rules, submitHero, submitResult, syncNotice, clearSyncNotice: () => setSyncNotice(null) };
};
