import { Session, SharedFile, SharedParty } from '@/models/session';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useHeroes, useSession } from '@/contexts/data-context';
import { BroadcastChannelTransport } from '@/services/player-link/broadcast-channel-transport';
import { MapPing } from '@/models/map-ping';
import { PlayerTransport } from '@/services/player-link/player-transport';
import { PlayerViewLogic } from '@/logic/player-view-logic';
import { SharedMapMeasure } from '@/models/map-measure';
import { Utils } from '@/utils/utils';
import { useMapMeasures } from '@/hooks/use-map-measures';
import { useMapPings } from '@/hooks/use-map-pings';

const createTransport = (): PlayerTransport => new BroadcastChannelTransport();

// A second screen says it's open this often
const ALIVE_INTERVAL = 5 * 1000;
// If the director's app hasn't heard from a second screen for this long, it counts as closed
// (a hidden window can be throttled, so this is generous)
const ALIVE_TIMEOUT = 15 * 1000;

export interface SecondScreenHost {
	// Whether any second screen window is open
	open: boolean;
	openSecondScreen: () => void;
	/** Show a ping on the second screen */
	sendPing: (ping: MapPing) => void;
	/** Show what someone is measuring on the second screen (null when they stop) */
	sendMeasure: (senderID: string, measure: SharedMapMeasure | null) => void;
}

/**
 * Director side: send the saved session to second screens (in other windows of this browser) whenever it changes,
 * and to any second screen that asks for it when it opens.
 * Also keeps track of whether any second screen is open.
 *
 * Pass enabled = false in a window that is itself a second screen or a joined player, so it doesn't answer for the director.
 *
 * @param files the files the director has loaded (which aren't saved with the session), in case one of them is being shown
 * @param party the party, shown while nothing else is
 */
export const useSecondScreenHost = (enabled: boolean, files: SharedFile[], party: SharedParty | null): SecondScreenHost => {
	const savedSession = useSession();
	const heroes = useHeroes();
	const session = useMemo(() => PlayerViewLogic.withShownFile(savedSession, files, heroes, party), [ savedSession, files, heroes, party ]);
	const [ open, setOpen ] = useState(false);

	const transportRef = useRef<PlayerTransport | null>(null);
	const sessionRef = useRef(session);
	sessionRef.current = session;

	useEffect(() => {
		if (!enabled) {
			return;
		}

		const transport = createTransport();
		transportRef.current = transport;

		// When each open window was last heard from
		const lastSeen = new Map<string, number>();
		const update = () => {
			const now = Date.now();
			lastSeen.forEach((time, id) => {
				if (now - time > ALIVE_TIMEOUT) {
					lastSeen.delete(id);
				}
			});
			setOpen(lastSeen.size > 0);
		};

		const unsubscribe = transport.subscribe(message => {
			switch (message.kind) {
				case 'snapshot-request':
					transport.send({ kind: 'session-snapshot', session: sessionRef.current });
					break;
				case 'second-screen-open':
					lastSeen.set(message.windowID, Date.now());
					update();
					break;
				case 'second-screen-closed':
					lastSeen.delete(message.windowID);
					update();
					break;
			}
		});

		const interval = window.setInterval(update, ALIVE_INTERVAL);

		return () => {
			window.clearInterval(interval);
			unsubscribe();
			transport.close();
			transportRef.current = null;
			setOpen(false);
		};
	}, [ enabled ]);

	useEffect(() => {
		transportRef.current?.send({ kind: 'session-snapshot', session: session });
	}, [ session ]);

	const openSecondScreen = () => {
		window.open(`${window.location.pathname}#/session/second-screen`, '_blank');
	};

	return {
		open: open,
		openSecondScreen: openSecondScreen,
		sendPing: (ping: MapPing) => transportRef.current?.send({ kind: 'map-ping', ping: ping }),
		sendMeasure: (senderID: string, measure: SharedMapMeasure | null) => transportRef.current?.send({ kind: 'map-measure', senderID: senderID, measure: measure })
	};
};

export const SecondScreenContext = createContext<SecondScreenHost | null>(null);

export const useSecondScreenContext = () => {
	const context = useContext(SecondScreenContext);
	if (!context) {
		throw new Error('useSecondScreenContext may only be used within <SecondScreenContext>');
	}
	return context;
};

/**
 * Player side: the session as the director's app last sent it (or null until the first snapshot arrives),
 * and the pings and measures showing on its map.
 */
export const useSecondScreenClient = () => {
	const [ session, setSession ] = useState<Session | null>(null);
	const { pings, addPing } = useMapPings();
	const addPingRef = useRef(addPing);
	addPingRef.current = addPing;
	const { measures, setMeasure } = useMapMeasures();
	const setMeasureRef = useRef(setMeasure);
	setMeasureRef.current = setMeasure;

	useEffect(() => {
		const transport = createTransport();
		const windowID = Utils.guid();

		const unsubscribe = transport.subscribe(message => {
			if (message.kind === 'session-snapshot') {
				setSession(message.session);
			}
			if (message.kind === 'map-ping') {
				addPingRef.current(message.ping);
			}
			if (message.kind === 'map-measure') {
				setMeasureRef.current(message.senderID, message.measure);
			}
		});

		const requestSnapshot = () => transport.send({ kind: 'snapshot-request' });
		requestSnapshot();

		// Let the director's app know this window is open
		const sayOpen = () => transport.send({ kind: 'second-screen-open', windowID: windowID });
		sayOpen();
		const interval = window.setInterval(sayOpen, ALIVE_INTERVAL);

		// The browser may throttle or freeze this window while it is hidden or covered,
		// and it can miss updates meanwhile; ask again whenever it wakes up
		const onWake = () => {
			requestSnapshot();
			sayOpen();
		};
		const onVisibilityChange = () => {
			if (document.visibilityState === 'visible') {
				onWake();
			}
		};
		const onPageShow = (event: PageTransitionEvent) => {
			if (event.persisted) {
				onWake();
			}
		};
		const onPageHide = () => transport.send({ kind: 'second-screen-closed', windowID: windowID });
		document.addEventListener('visibilitychange', onVisibilityChange);
		document.addEventListener('resume', onWake);
		window.addEventListener('pageshow', onPageShow);
		window.addEventListener('pagehide', onPageHide);

		return () => {
			window.clearInterval(interval);
			document.removeEventListener('visibilitychange', onVisibilityChange);
			document.removeEventListener('resume', onWake);
			window.removeEventListener('pageshow', onPageShow);
			window.removeEventListener('pagehide', onPageHide);
			onPageHide();
			unsubscribe();
			transport.close();
		};
	}, []);

	return { session, pings, measures };
};
