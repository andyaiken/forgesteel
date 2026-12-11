import { useEffect, useRef, useState } from 'react';
import { BroadcastChannelTransport } from '@/services/player-link/broadcast-channel-transport';
import { PlayerTransport } from '@/services/player-link/player-transport';
import { Session } from '@/models/session';
import { useSession } from '@/contexts/data-context';

const createTransport = (): PlayerTransport => new BroadcastChannelTransport();

/**
 * Director side: send the saved session to player views whenever it changes,
 * and to any player view that asks for it when it opens.
 *
 * Pass enabled = false in a window that is itself a player view, so it doesn't answer for the director.
 */
export const usePlayerLinkHost = (enabled: boolean) => {
	const session = useSession();

	const transportRef = useRef<PlayerTransport | null>(null);
	const sessionRef = useRef(session);
	sessionRef.current = session;

	useEffect(() => {
		if (!enabled) {
			return;
		}

		const transport = createTransport();
		transportRef.current = transport;

		const unsubscribe = transport.subscribe(message => {
			if (message.kind === 'snapshot-request') {
				transport.send({ kind: 'session-snapshot', session: sessionRef.current });
			}
		});

		return () => {
			unsubscribe();
			transport.close();
			transportRef.current = null;
		};
	}, [ enabled ]);

	useEffect(() => {
		transportRef.current?.send({ kind: 'session-snapshot', session: session });
	}, [ session ]);
};

/**
 * Player side: the session as the director's app last sent it,
 * or null until the first snapshot arrives.
 */
export const usePlayerLinkClient = () => {
	const [ session, setSession ] = useState<Session | null>(null);

	useEffect(() => {
		const transport = createTransport();

		const unsubscribe = transport.subscribe(message => {
			if (message.kind === 'session-snapshot') {
				setSession(message.session);
			}
		});

		const requestSnapshot = () => transport.send({ kind: 'snapshot-request' });
		requestSnapshot();

		// The browser may throttle or freeze this window while it is hidden or covered,
		// and it can miss updates meanwhile; ask again whenever it wakes up
		const onVisibilityChange = () => {
			if (document.visibilityState === 'visible') {
				requestSnapshot();
			}
		};
		const onPageShow = (event: PageTransitionEvent) => {
			if (event.persisted) {
				requestSnapshot();
			}
		};
		document.addEventListener('visibilitychange', onVisibilityChange);
		document.addEventListener('resume', requestSnapshot);
		window.addEventListener('pageshow', onPageShow);

		return () => {
			document.removeEventListener('visibilitychange', onVisibilityChange);
			document.removeEventListener('resume', requestSnapshot);
			window.removeEventListener('pageshow', onPageShow);
			unsubscribe();
			transport.close();
		};
	}, []);

	return session;
};
