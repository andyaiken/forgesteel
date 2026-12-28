import { AbilitySpend, ChatEntry, ChatParticipant, DIRECTOR_CHAT_ID, RollSpec } from '@/models/player-chat';
import { ConnectedPlayer, HostResult, HostState, HostWorld, PlayerHostLogic } from '@/logic/player-host-logic';
import { HeroClaimLogic, HeroClaims } from '@/logic/hero-claim-logic';
import { MapMeasure, SharedMapMeasure } from '@/models/map-measure';
import { SharedFile, SharedParty } from '@/models/session';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useDataManager, useHeroes, useOptions, useSession, useSourcebooks } from '@/contexts/data-context';
import { Campaign } from '@/models/campaign';
import { CampaignHeroSync } from '@/logic/campaign-hero-sync';
import { ChangeLogic } from '@/logic/change-logic';
import { FeatureFlags } from '@/utils/feature-flags';
import { Hero } from '@/models/hero';
import { HeroTokenSpend } from '@/logic/hero-token-logic';
import { Item } from '@/models/item';
import { MapPing } from '@/models/map-ping';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerSyncLogic } from '@/logic/player-sync-logic';
import { PlayerTransport } from '@/services/player-link/player-transport';
import { PlayerViewLogic } from '@/logic/player-view-logic';
import { ReconnectLogic } from '@/logic/reconnect-logic';
import { RemoteChanges } from '@/logic/remote-changes';
import { RollState } from '@/enums/roll-state';
import { SessionLogic } from '@/logic/session-logic';
import { TableItem } from '@/models/table';
import { TrysteroTransport } from '@/services/player-link/trystero-transport';
import { useMapMeasures } from '@/hooks/use-map-measures';
import { useMapPings } from '@/hooks/use-map-pings';

export type { ConnectedPlayer } from '@/logic/player-host-logic';

const HOSTING_CODE_KEY = 'forgesteel-hosting-code';
// The campaign being hosted, if any
const HOSTING_CAMPAIGN_KEY = 'forgesteel-hosting-campaign';
// The chat while hosting, kept so it survives the director's tab reloading
const HOSTING_CHAT_KEY = 'forgesteel-hosting-chat';
// Which player has claimed which hero, kept so it survives the director's tab reloading
const HOSTING_CLAIMS_KEY = 'forgesteel-hosting-claims';

const loadClaims = (): HeroClaims => {
	try {
		return JSON.parse(localStorage.getItem(HOSTING_CLAIMS_KEY) ?? '{}') as HeroClaims;
	} catch {
		return {};
	}
};

const loadChat = (): ChatEntry[] => {
	try {
		// Anything an older version kept in the chat that's now on the table is dropped
		return (JSON.parse(localStorage.getItem(HOSTING_CHAT_KEY) ?? '[]') as ChatEntry[]).filter(e => !PlayerChatLogic.isFromBeforeTable(e));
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
	/** The campaign's heroes that players have claimed (none when not hosting a campaign) */
	claimedHeroes: Hero[];
	/** The party players see while nothing else is shared (the claimed heroes, while hosting a campaign) */
	party: SharedParty;
	startHosting: (campaignID: string) => void;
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
	// The director uses an ability as one of the session's heroes or monsters (by ID), on these minis
	// (Works without hosting too, when the result goes nowhere but the director's own screen: returns the chat entry it made, if it made one)
	sendAbility: (actorID: string, abilityID: string, rollState: RollState, mapID: string, targetIDs: string[], spend?: AbilitySpend) => ChatEntry | null;
	/** What's on the table */
	table: TableItem[];
	/** Ask some heroes (by ID) for a roll, which has these edges or banes */
	requestRoll: (spec: RollSpec, rollState: RollState, heroIDs: string[]) => void;
	/** Ask some heroes (by ID) a question, with options to choose from; anonymous hides who chose what */
	requestPoll: (question: string, options: string[], anonymous: boolean, heroIDs: string[]) => void;
	/** Offer some items to some heroes (by ID), with a note: each can take them one at a time, into their inventory */
	offerItems: (note: string, lots: { item: Item, count: number }[], heroIDs: string[]) => void;
	/** Take something off the table (by ID) as it is, such as ending a poll or an offer; its record goes in the log */
	removeTableItem: (itemID: string) => void;
	/** Deal with what an ability did (by table item): one part of one target's (by its mini), all of one target's, or all of them; accepting, or skipping */
	resolveOutcome: (itemID: string, miniID: string | null, part: number | null, accept: boolean) => void;
	/** Ask for initiative to be rolled for an encounter (by ID): anyone can roll it */
	requestInitiative: (encounterID: string) => void;
	/** Roll the initiative asked for (by its table item) yourself */
	rollInitiative: (itemID: string) => void;
	/** The party's hero tokens */
	heroTokens: number;
	/** Spend some of the party's hero tokens for a hero (by ID); the hero gains what they bought */
	spendHeroTokens: (heroID: string, spend: HeroTokenSpend) => void;
	/** Set how many hero tokens the party has; refreshing them (to one per hero) says so in the log */
	setHeroTokens: (count: number, refreshed?: boolean) => void;
	/** Tell the host which session element the director has selected; a claimed hero in that encounter is played from it */
	setSelectedElementID: (id: string | null) => void;
	/** Pings showing on the shared map right now */
	pings: MapPing[];
	/** Ping a square on the shared map, for players and the second screen */
	sendPing: (mapID: string, x: number, y: number, z?: number) => void;
	/** What players are measuring on the shared map right now */
	measures: SharedMapMeasure[];
	/** Share what the director is measuring on the shared map (null when they stop), with players and the second screen */
	sendMeasure: (measure: MapMeasure | null) => void;
	/** How many X-cards players have sent while hosting (anonymously); goes up by one with each */
	xCards: number;
}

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
 *
 * @param files the files the director has loaded (which aren't saved with the session), in case one of them is being shown
 * @param onPing called with each ping, to pass on to the second screen
 * @param onMeasure called with what each person is measuring (null when they stop), to pass on to the second screen
 */
export const usePlayerHost = (active: boolean, files: SharedFile[], onPing?: (ping: MapPing) => void, onMeasure?: (senderID: string, measure: SharedMapMeasure | null) => void): PlayerHost => {
	const { pings, addPing } = useMapPings();
	const onPingRef = useRef(onPing);
	onPingRef.current = onPing;
	const { measures, setMeasure } = useMapMeasures();
	const [ xCards, setXCards ] = useState(0);
	const onMeasureRef = useRef(onMeasure);
	onMeasureRef.current = onMeasure;
	const session = useSession();
	const heroes = useHeroes();
	// What messages are handled against: the saved session and heroes, along with any changes hosting has saved that haven't come back yet
	// (so two messages close together, such as a player taking two items, don't both start from the same hero);
	// they're replaced by what's saved whenever it changes
	const sessionRef = useRef(session);
	const savedSessionRef = useRef(session);
	if (savedSessionRef.current !== session) {
		savedSessionRef.current = session;
		sessionRef.current = session;
	}
	const heroesRef = useRef(heroes);
	const savedHeroesRef = useRef(heroes);
	if (savedHeroesRef.current !== heroes) {
		savedHeroesRef.current = heroes;
		heroesRef.current = heroes;
	}
	const sourcebooks = useSourcebooks();
	const sourcebooksRef = useRef(sourcebooks);
	sourcebooksRef.current = sourcebooks;
	const dataManager = useDataManager();
	const dataManagerRef = useRef(dataManager);
	dataManagerRef.current = dataManager;
	const available = FeatureFlags.hasFlag(FeatureFlags.connectedPlayers.code);

	const [ code, setCode ] = useState<string | null>(() => available ? localStorage.getItem(HOSTING_CODE_KEY) : null);
	const [ campaignID, setCampaignID ] = useState<string | null>(() => available ? localStorage.getItem(HOSTING_CAMPAIGN_KEY) : null);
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

	// Everything about hosting is worked out by PlayerHostLogic; this is its state, and copies of the parts the page shows
	const resuming = available && !!localStorage.getItem(HOSTING_CODE_KEY);
	const stateRef = useRef<HostState | null>(null);
	if (!stateRef.current) {
		// To begin with, what's shared without the party (which needs the claims); it's added as soon as they're known
		const initial = PlayerSyncLogic.extractAssets(PlayerViewLogic.getSharedSession(session, files, heroes));
		stateRef.current = PlayerHostLogic.createState({ revision: 1, value: initial.value, assets: initial.assets }, resuming ? loadClaims() : {}, resuming ? loadChat() : []);
	}
	const [ players, setPlayers ] = useState<Record<string, ConnectedPlayer>>(stateRef.current.players);
	const [ claims, setClaims ] = useState<HeroClaims>(stateRef.current.claims);
	const [ chatLog, setChatLog ] = useState<ChatEntry[]>(stateRef.current.chatLog);

	// Changing this starts a fresh connection
	const [ attempt, setAttempt ] = useState(0);
	// How many fresh connections in a row have heard from no player;
	// while this is above zero, players are expected back, even though none are connected
	const failedAttemptsRef = useRef(0);
	const transportRef = useRef<PlayerTransport | null>(null);

	const getState = () => stateRef.current!;

	// What hosting is worked out against: the director's data as it is now
	const getWorld = (): HostWorld => ({
		session: sessionRef.current,
		heroes: heroesRef.current,
		sourcebooks: sourcebooksRef.current,
		campaign: campaignRef.current,
		campaignHeroes: campaignHeroesRef.current,
		selectedElementID: selectedElementIDRef.current,
		now: Date.now()
	});

	// Take on what PlayerHostLogic worked out: keep the new state (and anything that must survive a reload), send its messages, and save its changes
	const setState = (next: HostState) => {
		const previous = getState();
		stateRef.current = next;
		if (next.players !== previous.players) {
			setPlayers(next.players);
		}
		if (next.claims !== previous.claims) {
			setClaims(next.claims);
			localStorage.setItem(HOSTING_CLAIMS_KEY, JSON.stringify(next.claims));
		}
		if (next.chatLog !== previous.chatLog) {
			setChatLog(next.chatLog);
			localStorage.setItem(HOSTING_CHAT_KEY, JSON.stringify(next.chatLog));
		}
	};
	const apply = (result: HostResult) => {
		setState(result.state);
		const transport = transportRef.current;
		if (transport) {
			result.outbox.forEach(o => transport.send(o.message, o.to));
		}
		result.saves.forEach(save => {
			if (save.kind === 'hero') {
				heroesRef.current = heroesRef.current.map(h => h.id === save.hero.id ? save.hero : h);
			} else {
				sessionRef.current = save.session;
			}
			const saved = save.kind === 'hero' ? dataManagerRef.current.saveHero(save.hero) : dataManagerRef.current.saveSession(save.session);
			saved.catch(err => console.error(err));
		});
		result.pings.forEach(ping => {
			addPing(ping);
			onPingRef.current?.(ping);
		});
		if (result.xCard) {
			setXCards(n => n + 1);
		}
		result.measures.forEach(m => {
			// The director's own measure is already showing on their map
			if (m.senderID !== DIRECTOR_CHAT_ID) {
				setMeasure(m.senderID, m.measure);
			}
			onMeasureRef.current?.(m.senderID, m.measure);
		});
	};
	// The connection's message handler is set up once, so it reaches these through a ref
	const hostRef = useRef({ apply, getState, getWorld });
	hostRef.current = { apply, getState, getWorld };

	useEffect(() => {
		if (!code || !active) {
			return;
		}

		const transport = new TrysteroTransport(code);
		transportRef.current = transport;
		const host = () => hostRef.current;

		// Back off: the longer it's been since any player was heard from, the longer to wait between tries
		const restartAfter = ReconnectLogic.getDelay(failedAttemptsRef.current, RESTART_MS, RESTART_MAX_MS);
		let lastHeardAt = Date.now();

		const unsubscribe = transport.subscribe((message, from) => {
			if ((message.kind === 'hello') || host().getState().players[from]) {
				lastHeardAt = Date.now();
				if (failedAttemptsRef.current > 0) {
					failedAttemptsRef.current = 0;
					setError(null);
				}
			}
			const before = host().getWorld().session;
			const result = PlayerHostLogic.receive(host().getState(), host().getWorld(), message, from);
			// Whoever this changed in an encounter is marked as changed by this player, for the director to notice
			result.saves.forEach(save => {
				// (Not for moving a mini: that's seen on the map, and a turn's worth of steps would be a turn's worth of marks)
				if ((save.kind === 'session') && (message.kind !== 'mini-move')) {
					const player = result.state.players[from];
					RemoteChanges.mark(ChangeLogic.getSessionChanges(before, save.session), 'player', player ? PlayerHostLogic.getSenderColor(result.state, player.clientID) : null);
				}
			});
			host().apply(result);
		});

		const unsubscribeEvents = transport.subscribeEvents({
			onPeerLeave: peerID => host().apply(PlayerHostLogic.leave(host().getState(), peerID)),
			onError: (_code, message) => setError(message)
		});

		// As the page closes (or reloads), tell the players the director is away, rather than leaving them to find out the connection has gone;
		// hosting carries on when the director opens the app again, and players reconnect by themselves
		const onPageHide = () => {
			const players = Object.keys(host().getState().players);
			if (players.length > 0) {
				transport.send({ kind: 'director-away' }, players);
			}
		};
		window.addEventListener('pagehide', onPageHide);

		// Players ping every few seconds, so if every one of them has gone quiet, it's probably this end that has lost its connection
		const timer = setInterval(() => {
			const expectingPlayers = (Object.keys(host().getState().players).length > 0) || (failedAttemptsRef.current > 0);
			if (expectingPlayers && (Date.now() - lastHeardAt > restartAfter)) {
				failedAttemptsRef.current += 1;
				setError('Lost touch with every player; reconnecting...');
				setAttempt(current => current + 1);
			}
		}, CHECK_MS);

		return () => {
			window.removeEventListener('pagehide', onPageHide);
			clearInterval(timer);
			unsubscribe();
			unsubscribeEvents();
			transport.close();
			transportRef.current = null;
			// Whatever the players were measuring goes with them
			const measures = Object.values(host().getState().players).map(p => ({ senderID: p.clientID, measure: null }));
			host().apply({ state: { ...host().getState(), players: {}, peerAssets: {} }, outbox: [], saves: [], pings: [], measures: measures, xCard: false });
		};
	}, [ code, active, attempt ]);

	// If a claimed hero leaves the campaign (moved to another folder, deleted, or the campaign changed), drop the claim
	useEffect(() => {
		hostRef.current.apply({ state: PlayerHostLogic.tidyClaims(hostRef.current.getState(), campaignHeroes), outbox: [], saves: [], pings: [], measures: [], xCard: false });
	}, [ campaignHeroes ]);

	// While hosting a campaign, the encounters that haven't begun follow who is playing: a hero a player claims joins them,
	// and one given up leaves them (so a player who joins late, or swaps heroes, is in the next fight without the director doing anything)
	const claimedHeroes = useMemo(() => (code && campaign) ? HeroClaimLogic.getClaimedHeroes(campaignHeroes, claims) : [], [ code, campaign, campaignHeroes, claims ]);
	const claimedIDsKey = claimedHeroes.map(h => h.id).sort().join(',');

	// The party players see while nothing else is shared: while hosting a campaign, the heroes players have claimed
	const partyName = useOptions().party;
	const party = useMemo(() => {
		return (code && campaign) ? PlayerViewLogic.getParty(heroes, campaign.party, claimedHeroes) : PlayerViewLogic.getParty(heroes, partyName);
	}, [ code, campaign, claimedHeroes, heroes, partyName ]);

	// What's shared, with large files (such as map images) taken out, to be sent separately
	const prepared = useMemo(() => PlayerSyncLogic.extractAssets(PlayerViewLogic.getSharedSession(session, files, heroes, party)), [ session, files, heroes, party ]);
	const previousClaimedIDsRef = useRef<string[] | null>(null);
	useEffect(() => {
		const previous = previousClaimedIDsRef.current;
		const current = claimedHeroes.map(h => h.id);
		previousClaimedIDsRef.current = current;
		// Not when hosting starts or resumes: only when a claim changes while hosting
		if (!code || !campaign || (previous === null)) {
			if (!code || !campaign) {
				previousClaimedIDsRef.current = null;
			}
			return;
		}

		const next = SessionLogic.applyClaimChanges(sessionRef.current, previous, claimedHeroes);
		if (next) {
			dataManagerRef.current.saveSession(next).catch(err => console.error(err));
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ claimedIDsKey ]);

	// Whenever the claims, the campaign (its heroes or rules) or the players change, tell each player what they can claim
	const heroesKey = PlayerHostLogic.getHeroesKey(claims, players, campaignHeroes, campaign);
	useEffect(() => {
		hostRef.current.apply(PlayerHostLogic.sendHeroesToAll(hostRef.current.getState(), hostRef.current.getWorld()));
	}, [ heroesKey ]);

	// While hosting a campaign, its heroes are marked active as they're claimed, and their encounter and hero-list copies
	// are kept in step (see CampaignHeroSync); once its saves have all come back, it runs again, in case they changed nothing
	const campaignHeroSyncRef = useRef(new CampaignHeroSync());
	const [ campaignHeroSyncRun, setCampaignHeroSyncRun ] = useState(0);
	useEffect(() => {
		const sync = campaignHeroSyncRef.current;
		if (!code || !campaign) {
			sync.reset();
			return;
		}
		const saves = sync.run({ campaignHeroes: campaignHeroes, claims: claims, session: session, selectedElementID: selectedElementID });
		if (!saves) {
			return;
		}
		const done = (saving: Promise<void>) => {
			saving
				.catch(err => console.error(err))
				.finally(() => {
					if (sync.saved()) {
						setCampaignHeroSyncRun(n => n + 1);
					}
				});
		};
		saves.heroes.forEach(hero => done(dataManagerRef.current.saveHero(hero)));
		if (saves.session) {
			done(dataManagerRef.current.saveSession(saves.session));
		}
	}, [ code, campaign, campaignHeroes, claims, session, selectedElementID, campaignHeroSyncRun ]);

	// Whenever a claim changes, or a claimed hero changes (in the hero list or in an encounter), send it to its player
	useEffect(() => {
		hostRef.current.apply(PlayerHostLogic.sendHeroToAll(hostRef.current.getState(), hostRef.current.getWorld()));
	}, [ claims, heroes, session, players, selectedElementID ]);

	// Whenever the table changes, or who's playing which hero, send each player what they can see of it
	useEffect(() => {
		hostRef.current.apply(PlayerHostLogic.sendTableToAll(hostRef.current.getState(), hostRef.current.getWorld()));
	}, [ session.table, session.heroTokens, claims, players ]);

	// Whenever someone joins or leaves, tell everyone who they can send chat to
	const participantsKey = JSON.stringify(PlayerHostLogic.getParticipants(players, claims, campaignHeroes));
	useEffect(() => {
		const transport = transportRef.current;
		const peerIDs = Object.keys(hostRef.current.getState().players);
		if (transport && (peerIDs.length > 0)) {
			transport.send({ kind: 'participants', participants: JSON.parse(participantsKey) as ChatParticipant[] }, peerIDs);
		}
	}, [ participantsKey ]);

	// Whenever what's shared changes, send players the changes
	useEffect(() => {
		hostRef.current.apply(PlayerHostLogic.updateShared(hostRef.current.getState(), prepared));
	}, [ prepared ]);

	// Start again with nothing but what players were last sent of the session
	const reset = () => {
		failedAttemptsRef.current = 0;
		setState(PlayerHostLogic.createState(getState().sync));
		localStorage.removeItem(HOSTING_CHAT_KEY);
		localStorage.removeItem(HOSTING_CLAIMS_KEY);
		setError(null);
	};

	const startHosting = (newCampaignID: string) => {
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
		reset();
		setCode(newCode);
	};

	const stopHosting = () => {
		localStorage.removeItem(HOSTING_CODE_KEY);
		localStorage.removeItem(HOSTING_CAMPAIGN_KEY);
		const transport = transportRef.current;
		const stop = () => {
			reset();
			setCode(null);
			setCampaignID(null);
		};
		if (transport) {
			transport.send({ kind: 'hosting-stopped' }, Object.keys(getState().players)).finally(stop);
		} else {
			stop();
		}
	};

	const removePlayer = (peerID: string) => apply(PlayerHostLogic.removePlayer(getState(), peerID));

	// Chat and rolls only while hosting
	const sendChat = (to: string | null, text: string) => {
		if (transportRef.current) {
			apply(PlayerHostLogic.sendChat(getState(), getWorld(), to, text));
		}
	};

	const sendRoll = (spec: RollSpec, rollState: RollState, modifier: number) => {
		if (transportRef.current) {
			apply(PlayerHostLogic.sendRoll(getState(), getWorld(), spec, rollState, modifier));
		}
	};

	// The director can use abilities without hosting: it's rolled and paid for all the same, and its card shown to them alone
	const sendAbility = (actorID: string, abilityID: string, rollState: RollState, mapID: string, targetIDs: string[], spend?: AbilitySpend) => {
		const before = getState().chatLog;
		const result = PlayerHostLogic.directorUseAbility(getState(), getWorld(), actorID, abilityID, rollState, mapID, targetIDs, spend);
		apply(result);
		return result.state.chatLog.find(e => !before.includes(e)) ?? null;
	};

	// Pings work without hosting too, for the second screen
	const sendPing = (mapID: string, x: number, y: number, z?: number) => apply(PlayerHostLogic.sendPing(getState(), getWorld(), mapID, x, y, z));

	// So do measures
	const sendMeasure = (measure: MapMeasure | null) => apply(PlayerHostLogic.sendMeasure(getState(), getWorld(), measure));

	const requestRoll = (spec: RollSpec, rollState: RollState, heroIDs: string[]) => {
		if (transportRef.current) {
			apply(PlayerHostLogic.requestRoll(getState(), getWorld(), spec, rollState, heroIDs));
		}
	};

	const requestPoll = (question: string, options: string[], anonymous: boolean, heroIDs: string[]) => {
		if (transportRef.current) {
			apply(PlayerHostLogic.requestPoll(getState(), getWorld(), question, options, anonymous, heroIDs));
		}
	};

	const offerItems = (note: string, lots: { item: Item, count: number }[], heroIDs: string[]) => {
		if (transportRef.current) {
			apply(PlayerHostLogic.offerItems(getState(), getWorld(), note, lots, heroIDs));
		}
	};

	// The table is the session's, so the director can deal with what's on it without hosting
	const removeTableItem = (itemID: string) => {
		apply(PlayerHostLogic.removeTableItem(getState(), getWorld(), itemID));
	};

	// The director applies (or dismisses) what an ability did to one of its targets (an ability they used themselves can be dealt with without hosting)
	const resolveOutcome = (itemID: string, miniID: string | null, part: number | null, accept: boolean) => {
		apply(PlayerHostLogic.resolveOutcome(getState(), getWorld(), itemID, miniID, part, accept));
	};

	const requestInitiative = (encounterID: string) => {
		if (transportRef.current) {
			apply(PlayerHostLogic.requestInitiative(getState(), getWorld(), encounterID));
		}
	};

	const rollInitiative = (itemID: string) => {
		apply(PlayerHostLogic.rollInitiative(getState(), getWorld(), itemID));
	};

	const spendHeroTokens = (heroID: string, spend: HeroTokenSpend) => {
		apply(PlayerHostLogic.spendHeroTokens(getState(), getWorld(), heroID, spend));
	};

	const setHeroTokens = (count: number, refreshed = false) => {
		apply(PlayerHostLogic.setHeroTokens(getState(), getWorld(), count, refreshed));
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
		claimedHeroes: claimedHeroes,
		party: party,
		startHosting: startHosting,
		stopHosting: stopHosting,
		removePlayer: removePlayer,
		chat: chatLog.filter(e => PlayerChatLogic.isVisibleTo(e, DIRECTOR_CHAT_ID)),
		chatRecipients: PlayerChatLogic.getRecipients(PlayerHostLogic.getParticipants(players, claims, campaignHeroes), DIRECTOR_CHAT_ID),
		sendChat: sendChat,
		sendRoll: sendRoll,
		sendAbility: sendAbility,
		table: session.table,
		requestRoll: requestRoll,
		requestPoll: requestPoll,
		offerItems: offerItems,
		removeTableItem: removeTableItem,
		resolveOutcome: resolveOutcome,
		requestInitiative: requestInitiative,
		rollInitiative: rollInitiative,
		heroTokens: session.heroTokens,
		spendHeroTokens: spendHeroTokens,
		setHeroTokens: setHeroTokens,
		setSelectedElementID: setSelectedElementID,
		pings: pings,
		sendPing: sendPing,
		measures: measures,
		sendMeasure: sendMeasure,
		xCards: xCards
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
