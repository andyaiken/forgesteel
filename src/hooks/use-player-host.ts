import { ChatEntry, ChatParticipant, DIRECTOR_CHAT_ID, RollSpec } from '@/models/player-chat';
import { HeroClaimLogic, HeroClaims } from '@/logic/hero-claim-logic';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useDataManager, useHeroes, useSession, useSourcebooks } from '@/contexts/data-context';
import { Campaign } from '@/models/campaign';
import { FeatureFlags } from '@/utils/feature-flags';
import { Hero } from '@/models/hero';
import { HeroLiveLogic } from '@/logic/hero-live-logic';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroSubmitLogic } from '@/logic/hero-submit-logic';
import { HeroSyncLogic } from '@/logic/hero-sync-logic';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { PlayerSyncLogic } from '@/logic/player-sync-logic';
import { PlayerTransport } from '@/services/player-link/player-transport';
import { PlayerViewLogic } from '@/logic/player-view-logic';
import { ReconnectLogic } from '@/logic/reconnect-logic';
import { RollState } from '@/enums/roll-state';
import { Session } from '@/models/session';
import { TrysteroTransport } from '@/services/player-link/trystero-transport';
import { Utils } from '@/utils/utils';

const HOSTING_CODE_KEY = 'forgesteel-hosting-code';
// The campaign being hosted, if any
const HOSTING_CAMPAIGN_KEY = 'forgesteel-hosting-campaign';
// The chat while hosting, kept so it survives the director's tab reloading
const HOSTING_CHAT_KEY = 'forgesteel-hosting-chat';
// Which player has claimed which hero, kept so it survives the director's tab reloading
const HOSTING_CLAIMS_KEY = 'forgesteel-hosting-claims';

const DIRECTOR: ChatParticipant = { id: DIRECTOR_CHAT_ID, name: 'Director' };

const loadClaims = (): HeroClaims => {
	try {
		return JSON.parse(localStorage.getItem(HOSTING_CLAIMS_KEY) ?? '{}') as HeroClaims;
	} catch {
		return {};
	}
};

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
	/** The campaign being hosted, if any */
	campaign: Campaign | null;
	/** The campaign's heroes, which players can claim */
	campaignHeroes: Hero[];
	/** Which player (by client ID) has claimed which hero */
	claims: HeroClaims;
	startHosting: (campaignID: string | null) => void;
	stopHosting: () => void;
	removePlayer: (peerID: string) => void;
	/** The chat the director can see: to everyone, to the director, or from the director */
	chat: ChatEntry[];
	/** Who the director can send chat to */
	chatRecipients: ChatParticipant[];
	/** Send chat to everyone (null) or to one player, by client ID */
	sendChat: (to: string | null, text: string) => void;
	/** Make a roll as the director, and tell everyone how it came out */
	sendRoll: (spec: RollSpec, rollState: RollState, modifier: number) => void;
	/** Ask some players (by client ID) for a roll */
	requestRoll: (spec: RollSpec, playerIDs: string[]) => void;
	/** Tell the host which session element the director has selected; a claimed hero in that encounter is played from it */
	setSelectedElementID: (id: string | null) => void;
}

type PeerAssets = Record<string, Set<string>>;

/**
 * Send a player the assets in the list that they don't have yet.
 */
const sendAssets = (transport: PlayerTransport, assets: Record<string, string>, peerAssets: PeerAssets, peerID: string, ids: string[]) => {
	const known = peerAssets[peerID] ?? new Set<string>();
	peerAssets[peerID] = known;
	ids
		.filter(id => !known.has(id) && (assets[id] !== undefined))
		.forEach(id => {
			known.add(id);
			transport.send({ kind: 'asset', id: id, data: assets[id] }, peerID);
		});
};

/**
 * Send a player everything: the assets they don't have yet, then a snapshot.
 */
const sendSnapshot = (transport: PlayerTransport, sync: SyncState, peerAssets: PeerAssets, peerID: string) => {
	sendAssets(transport, sync.assets, peerAssets, peerID, Object.keys(sync.assets));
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
	const heroes = useHeroes();
	const sessionRef = useRef(session);
	sessionRef.current = session;
	const heroesRef = useRef(heroes);
	heroesRef.current = heroes;
	const sourcebooks = useSourcebooks();
	const sourcebooksRef = useRef(sourcebooks);
	sourcebooksRef.current = sourcebooks;
	const dataManager = useDataManager();
	const dataManagerRef = useRef(dataManager);
	dataManagerRef.current = dataManager;
	const available = FeatureFlags.hasFlag(FeatureFlags.connectedPlayers.code);

	const [ code, setCode ] = useState<string | null>(() => available ? localStorage.getItem(HOSTING_CODE_KEY) : null);
	const [ campaignID, setCampaignID ] = useState<string | null>(() => available ? localStorage.getItem(HOSTING_CAMPAIGN_KEY) : null);
	const [ players, setPlayers ] = useState<Record<string, ConnectedPlayer>>({});
	const [ error, setError ] = useState<string | null>(null);

	const campaign = (active && code) ? (session.campaigns.find(c => c.id === campaignID) ?? null) : null;
	const campaignHeroes = useMemo(() => HeroClaimLogic.getCampaignHeroes(heroes, campaign), [ heroes, campaign ]);
	const campaignRef = useRef(campaign);
	campaignRef.current = campaign;
	const campaignHeroesRef = useRef(campaignHeroes);
	campaignHeroesRef.current = campaignHeroes;

	// The session element the director has selected, if any
	const [ selectedElementID, setSelectedElementID ] = useState<string | null>(null);
	const selectedElementIDRef = useRef(selectedElementID);
	selectedElementIDRef.current = selectedElementID;
	const [ claims, setClaims ] = useState<HeroClaims>(() => (available && localStorage.getItem(HOSTING_CODE_KEY)) ? loadClaims() : {});
	const claimsRef = useRef(claims);
	claimsRef.current = claims;

	const updateClaims = (next: HeroClaims) => {
		claimsRef.current = next;
		setClaims(next);
		localStorage.setItem(HOSTING_CLAIMS_KEY, JSON.stringify(next));
	};

	// Tell a player which heroes they can claim, and which is theirs
	const sendHeroes = (transport: PlayerTransport, peerID: string, clientID: string) => {
		const campaign = campaignRef.current;
		transport.send({
			kind: 'heroes',
			heroes: HeroClaimLogic.getClaimableHeroes(campaignHeroesRef.current, claimsRef.current, clientID),
			rules: campaign ? HeroSubmitLogic.getRules(campaign) : null
		}, peerID);
	};

	// A player wants to put one of their own heroes into the campaign: check it, add it to the director's heroes, and give it to them.
	// Returns why it was refused (an empty list if it was accepted).
	const submitHero = (player: ConnectedPlayer, hero: Hero): string[] => {
		const campaign = campaignRef.current;
		if (!campaign) {
			return [ 'The director isn\'t running a campaign.' ];
		}
		if (!hero || (typeof hero.id !== 'string') || !Array.isArray(hero.sourcebookIDs)) {
			return [ 'That isn\'t a hero.' ];
		}

		// The campaign's rules are checked when a hero joins the party; after that, the player's changes to it only need to avoid conflicts
		const playing = (claimsRef.current[player.clientID]?.heroID === hero.id) && campaignHeroesRef.current.some(h => h.id === hero.id);
		const problems = playing ? [] : HeroSubmitLogic.getProblems(hero, HeroSubmitLogic.getRules(campaign), sourcebooksRef.current);
		const conflict = HeroSubmitLogic.getConflict(hero.id, player.clientID, heroesRef.current, campaign, claimsRef.current);
		if (conflict) {
			problems.push(conflict);
		}
		if (problems.length > 0) {
			return problems;
		}

		const prepared = HeroSubmitLogic.prepare(hero, campaign);
		// The change goes wherever the hero is live: the encounter's copy if it's in one, otherwise the hero list
		const live = HeroLiveLogic.getLiveHero(prepared.id, heroesRef.current, sessionRef.current, selectedElementIDRef.current);
		const changed = !live || (HeroSyncLogic.getKey(live) !== HeroSyncLogic.getKey(prepared));
		const party = [ ...campaignHeroesRef.current.filter(h => h.id !== prepared.id), prepared ];
		const next = HeroClaimLogic.claim(claimsRef.current, player.clientID, player.name, prepared.id, party);
		if (!next) {
			return [ 'This hero couldn\'t be claimed.' ];
		}

		if (changed) {
			const session = HeroLiveLogic.setLiveEncounterHero(prepared, sessionRef.current, selectedElementIDRef.current);
			if (session) {
				dataManagerRef.current.saveSession(session).catch(err => console.error(err));
			} else {
				dataManagerRef.current.saveHero(prepared).catch(err => console.error(err));
			}
		}
		// The claim is kept even before the hero list catches up, so it isn't tidied away meanwhile
		updateClaims(next);
		return [];
	};
	const submitHeroRef = useRef(submitHero);
	submitHeroRef.current = submitHero;

	// What each player (by client ID) was last sent as their hero, so it's only sent again when it changes
	const sentHeroesRef = useRef<Record<string, string>>({});
	// Large files from the heroes sent (such as portraits), in case a player asks for them again
	const heroAssetsRef = useRef<Record<string, string>>({});

	// Send a player their hero, as it's live now, if it has changed since they were last sent it (or always, with force)
	const sendHero = (transport: PlayerTransport, peerID: string, clientID: string, force: boolean) => {
		const claim = claimsRef.current[clientID];
		const live = claim ? HeroLiveLogic.getLiveHero(claim.heroID, heroesRef.current, sessionRef.current, selectedElementIDRef.current) : null;
		const prepared = live ? PlayerSyncLogic.extractAssets(live) : { value: null, assets: {} as Record<string, string> };

		const json = JSON.stringify(prepared.value);
		if (!force && (sentHeroesRef.current[clientID] === json)) {
			return;
		}
		sentHeroesRef.current[clientID] = json;

		Object.assign(heroAssetsRef.current, prepared.assets);
		sendAssets(transport, prepared.assets, peerAssetsRef.current, peerID, Object.keys(prepared.assets));
		transport.send({ kind: 'your-hero', hero: prepared.value }, peerID);
	};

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

	// The hero a player (by client ID) is playing, as it's live now
	const getPlayerHero = (clientID: string) => {
		const claim = claimsRef.current[clientID];
		return claim ? HeroLiveLogic.getLiveHero(claim.heroID, heroesRef.current, sessionRef.current, selectedElementIDRef.current) : null;
	};

	// The languages a player's hero knows (none, if they aren't playing one)
	const getPlayerLanguages = (clientID: string) => {
		const hero = getPlayerHero(clientID);
		return hero ? HeroLogic.getLanguages(hero, sourcebooksRef.current).map(l => l.name) : [];
	};

	// Whether a player can understand a language: their hero knows it
	const getKnows = (clientID: string) => {
		let languages: string[] | null = null;
		return (language: string) => {
			languages = languages ?? getPlayerLanguages(clientID);
			return languages.includes(language);
		};
	};

	const getParticipants = (current: Record<string, ConnectedPlayer>): ChatParticipant[] => {
		const byClient = new Map<string, ChatParticipant>();
		Object.values(current).forEach(p => {
			const claim = claimsRef.current[p.clientID];
			const hero = claim ? campaignHeroesRef.current.find(h => h.id === claim.heroID) : undefined;
			byClient.set(p.clientID, { id: p.clientID, name: p.name, heroName: hero ? (hero.name || 'Unnamed Hero') : null });
		});
		return [ DIRECTOR, ...byClient.values() ];
	};

	// Record a chat message, and send it to each connected player who can see it (garbled, for those who don't know its language)
	const deliverChat = (transport: PlayerTransport, entry: ChatEntry) => {
		const log = PlayerChatLogic.addEntry(chatLogRef.current, entry);
		chatLogRef.current = log;
		setChatLog(log);
		localStorage.setItem(HOSTING_CHAT_KEY, JSON.stringify(log));

		Object.values(playersRef.current)
			.filter(p => PlayerChatLogic.isVisibleTo(entry, p.clientID))
			.forEach(p => transport.send({ kind: 'chat', entry: PlayerChatLogic.forReader(entry, p.clientID, getKnows(p.clientID)) }, p.peerID));
	};
	// The connection's message handler is set up once, so it reaches these through a ref
	const chatHelpersRef = useRef({ deliverChat, getKnows, getPlayerHero, getPlayerLanguages });
	chatHelpersRef.current = { deliverChat, getKnows, getPlayerHero, getPlayerLanguages };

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
					const knows = chatHelpersRef.current.getKnows(message.clientID);
					transport.send({
						kind: 'chat-history',
						entries: chatLogRef.current
							.filter(e => PlayerChatLogic.isVisibleTo(e, message.clientID))
							.map(e => PlayerChatLogic.forReader(e, message.clientID, knows))
					}, from);
					sendHeroes(transport, from, message.clientID);
					sendHero(transport, from, message.clientID, true);
					break;
				}
				case 'claim-hero': {
					const player = playersRef.current[from];
					if (!player) {
						break;
					}
					const next = HeroClaimLogic.claim(claimsRef.current, player.clientID, player.name, message.heroID, campaignHeroesRef.current);
					if (next) {
						// Everyone is told, below, once the claims change
						updateClaims(next);
					} else {
						// Someone else got there first; put this player straight
						sendHeroes(transport, from, player.clientID);
					}
					break;
				}
				case 'submit-hero': {
					const player = playersRef.current[from];
					if (!player) {
						break;
					}
					const result = submitHeroRef.current(player, message.hero);
					transport.send({ kind: 'submit-hero-result', heroName: message.hero?.name || 'Unnamed Hero', update: !!message.update, problems: result }, from);
					break;
				}
				case 'chat-send': {
					const player = playersRef.current[from];
					if (!player) {
						break;
					}
					// Said as their hero: they must be playing one, and a language must be one it knows
					let voice: { hero: string, language: string | null } | null = null;
					if (message.asHero) {
						const hero = chatHelpersRef.current.getPlayerHero(player.clientID);
						if (!hero) {
							break;
						}
						const language = message.language || null;
						if (language && !chatHelpersRef.current.getPlayerLanguages(player.clientID).includes(language)) {
							break;
						}
						voice = { hero: hero.name || 'Unnamed Hero', language: language };
					}
					const self = getParticipants(playersRef.current).find(p => p.id === player.clientID) ?? { id: player.clientID, name: player.name };
					const entry = PlayerChatLogic.createEntry(self, message.to, message.text, getParticipants(playersRef.current), Date.now(), voice);
					if (entry) {
						chatHelpersRef.current.deliverChat(transport, entry);
					}
					break;
				}
				case 'roll-send': {
					const player = playersRef.current[from];
					if (!player) {
						break;
					}
					// Answering a request: roll what was asked for, once; otherwise, whatever they asked to roll
					let spec: RollSpec | null;
					let requestID: string | null = null;
					if (message.requestID) {
						const request = PlayerRollLogic.findPending(chatLogRef.current, message.requestID, player.clientID);
						if (!request) {
							break;
						}
						spec = request.spec;
						requestID = request.id;
					} else {
						spec = PlayerRollLogic.sanitize(message.spec);
					}
					if (!spec) {
						break;
					}
					const hero = chatHelpersRef.current.getPlayerHero(player.clientID);
					const roll = PlayerRollLogic.roll(spec, PlayerRollLogic.sanitizeRollState(message.rollState), PlayerRollLogic.sanitizeModifier(message.modifier), hero, requestID);
					const self = getParticipants(playersRef.current).find(p => p.id === player.clientID) ?? { id: player.clientID, name: player.name };
					chatHelpersRef.current.deliverChat(transport, PlayerRollLogic.createRollEntry(self, roll, hero ? (hero.name || 'Unnamed Hero') : null));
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
						sendAssets(transport, { ...syncRef.current.assets, ...heroAssetsRef.current }, peerAssetsRef.current, from, message.ids);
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

	// If a claimed hero leaves the campaign (moved to another folder, deleted, or the campaign changed), drop the claim
	useEffect(() => {
		const tidied = HeroClaimLogic.tidy(claimsRef.current, campaignHeroes);
		if (Object.keys(tidied).length !== Object.keys(claimsRef.current).length) {
			updateClaims(tidied);
		}
	}, [ campaignHeroes ]);

	// Whenever the claims, the campaign (its heroes or rules) or the players change, tell each player what they can claim
	const heroesKey = JSON.stringify([ claims, campaignHeroes.map(h => [ h.id, h.name, HeroLogic.getHeroDescription(h) ]), Object.keys(players), campaign ? HeroSubmitLogic.getRules(campaign) : null ]);
	useEffect(() => {
		const transport = transportRef.current;
		if (transport) {
			Object.values(playersRef.current).forEach(p => sendHeroes(transport, p.peerID, p.clientID));
		}
	}, [ heroesKey ]);

	// While hosting a campaign, keep each of its heroes' encounter copy and hero-list copy in step, both ways
	// (the encounter's copy wins if both changed); Finish still writes the encounter's copy, with rewards, to the hero list
	// For each hero: the encounter it was last kept in step with, and the version both copies last had
	const encounterSyncBasesRef = useRef<Record<string, { encounterID: string, key: string }>>({});
	useEffect(() => {
		if (!code || !campaign) {
			encounterSyncBasesRef.current = {};
			return;
		}

		let nextSession: Session | null = null;
		campaignHeroes.forEach(listHero => {
			const encounter = HeroLiveLogic.getLiveEncounter(listHero.id, nextSession ?? session, selectedElementID);
			const encounterHero = encounter?.heroes.find(h => h.id === listHero.id);
			if (!encounter || !encounterHero) {
				delete encounterSyncBasesRef.current[listHero.id];
				return;
			}

			// When the hero's live encounter changes (the director selects another encounter it's in), that encounter's copy
			// may be out of date, so it's brought up to date from the hero list rather than the other way round
			const previous = encounterSyncBasesRef.current[listHero.id];
			const base = previous ? (previous.encounterID === encounter.id ? previous.key : HeroSyncLogic.getKey(encounterHero)) : null;
			const setBase = (key: string) => encounterSyncBasesRef.current[listHero.id] = { encounterID: encounter.id, key: key };

			const action = HeroSyncLogic.getEncounterAction(encounterHero, listHero, base);
			switch (action) {
				case 'none':
					setBase(HeroSyncLogic.getKey(listHero));
					break;
				case 'to-list':
					setBase(HeroSyncLogic.getKey(encounterHero));
					dataManagerRef.current.saveHero({ ...Utils.copy(encounterHero), folder: listHero.folder }).catch(err => console.error(err));
					break;
				case 'to-encounter':
					setBase(HeroSyncLogic.getKey(listHero));
					nextSession = HeroLiveLogic.setLiveEncounterHero({ ...Utils.copy(listHero), folder: encounterHero.folder }, nextSession ?? session, selectedElementID);
					break;
			}
		});
		if (nextSession) {
			dataManagerRef.current.saveSession(nextSession).catch(err => console.error(err));
		}
	}, [ code, campaign, campaignHeroes, session, selectedElementID ]);

	// Whenever a claim changes, or a claimed hero changes (in the hero list or in an encounter), send it to its player
	useEffect(() => {
		const transport = transportRef.current;
		if (transport) {
			Object.values(playersRef.current).forEach(p => sendHero(transport, p.peerID, p.clientID, false));
		}
	}, [ claims, heroes, session, players, selectedElementID ]);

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

		peerIDs.forEach(peerID => sendAssets(transport, next.assets, peerAssetsRef.current, peerID, Object.keys(next.assets)));

		const patchSize = JSON.stringify(operations).length;
		const snapshotSize = JSON.stringify(next.value).length;
		if (patchSize < snapshotSize * PATCH_SIZE_LIMIT) {
			transport.send({ kind: 'session-patch', baseRevision: previous.revision, revision: next.revision, operations: operations }, peerIDs);
		} else {
			transport.send({ kind: 'session-snapshot', session: next.value, revision: next.revision }, peerIDs);
		}
	}, [ prepared ]);

	const startHosting = (newCampaignID: string | null) => {
		if (!available) {
			return;
		}

		if (newCampaignID) {
			localStorage.setItem(HOSTING_CAMPAIGN_KEY, newCampaignID);
		} else {
			localStorage.removeItem(HOSTING_CAMPAIGN_KEY);
		}
		setCampaignID(newCampaignID);

		const newCode = createCode();
		localStorage.setItem(HOSTING_CODE_KEY, newCode);
		blockedClientIDsRef.current.clear();
		failedAttemptsRef.current = 0;
		localStorage.removeItem(HOSTING_CHAT_KEY);
		localStorage.removeItem(HOSTING_CLAIMS_KEY);
		claimsRef.current = {};
		setClaims({});
		chatLogRef.current = [];
		setChatLog([]);
		setError(null);
		setCode(newCode);
	};

	const stopHosting = () => {
		localStorage.removeItem(HOSTING_CODE_KEY);
		localStorage.removeItem(HOSTING_CHAT_KEY);
		localStorage.removeItem(HOSTING_CAMPAIGN_KEY);
		localStorage.removeItem(HOSTING_CLAIMS_KEY);
		const transport = transportRef.current;
		const stop = () => {
			failedAttemptsRef.current = 0;
			setCode(null);
			setCampaignID(null);
			claimsRef.current = {};
			setClaims({});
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
		// A removed player's hero is free for someone else
		if (claimsRef.current[player.clientID]) {
			const next = { ...claimsRef.current };
			delete next[player.clientID];
			updateClaims(next);
		}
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

	const sendRoll = (spec: RollSpec, rollState: RollState, modifier: number) => {
		const transport = transportRef.current;
		const checked = PlayerRollLogic.sanitize(spec);
		if (!transport || !checked) {
			return;
		}
		const roll = PlayerRollLogic.roll(checked, rollState, PlayerRollLogic.sanitizeModifier(modifier), null);
		deliverChat(transport, PlayerRollLogic.createRollEntry(DIRECTOR, roll, null));
	};

	const requestRoll = (spec: RollSpec, playerIDs: string[]) => {
		const transport = transportRef.current;
		const checked = PlayerRollLogic.sanitize(spec);
		if (!transport || !checked) {
			return;
		}
		const entry = PlayerRollLogic.createRequestEntry(DIRECTOR, checked, playerIDs, getParticipants(playersRef.current));
		if (entry) {
			deliverChat(transport, entry);
		}
	};

	return {
		available: available,
		code: active ? code : null,
		players: Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt),
		error: error,
		// A campaign deleted while hosting counts as none
		campaign: campaign,
		campaignHeroes: campaignHeroes,
		claims: claims,
		startHosting: startHosting,
		stopHosting: stopHosting,
		removePlayer: removePlayer,
		chat: chatLog.filter(e => PlayerChatLogic.isVisibleTo(e, DIRECTOR_CHAT_ID)),
		chatRecipients: PlayerChatLogic.getRecipients(getParticipants(players), DIRECTOR_CHAT_ID),
		sendChat: sendChat,
		sendRoll: sendRoll,
		requestRoll: requestRoll,
		setSelectedElementID: setSelectedElementID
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
