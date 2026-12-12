import { MessageAction, Room, joinRoom } from 'trystero';
import { PlayerTransport, PlayerTransportEvents } from '@/services/player-link/player-transport';
import { Config } from '@/utils/config';
import { PlayerMessage } from '@/models/player-message';

const APP_ID = 'forgesteel';
// In development only: if this is 'true' in local storage, devices connect only through the relay server
const RELAY_ONLY_KEY = 'forgesteel-relay-only';

/**
 * A PlayerTransport between devices, using peer-to-peer WebRTC connections (Trystero).
 *
 * Devices find each other through public Nostr relays, using the room code;
 * after that, messages go directly between devices. Where a network blocks direct connections (such as most mobile data),
 * they go through the relay (TURN) server, if one is set up (see Config.getRelayServer); without one, those devices can't connect.
 */
export class TrysteroTransport implements PlayerTransport {
	private readonly room: Room;
	private readonly action: MessageAction<string>;
	private readonly errorHandlers = new Set<(code: string, message: string) => void>();

	constructor(code: string) {
		// The code doubles as the password, so the relays can't read the connection details that devices exchange
		const relay = Config.getRelayServer();
		// For testing the relay (see `npm run live -- --relay-only`): connect only through it, never directly
		const relayOnly = import.meta.env.DEV && (localStorage.getItem(RELAY_ONLY_KEY) === 'true');
		this.room = joinRoom({
			appId: APP_ID,
			password: code,
			turnConfig: relay ? [ relay ] : undefined,
			rtcConfig: relayOnly ? { iceTransportPolicy: 'relay' } : undefined
		}, code);
		this.action = this.room.makeAction<string>('message');
		this.room.onError(error => this.reportError(error.code, error.message));
	}

	private reportError(code: string, message: string) {
		console.error(`Player link: ${code}: ${message}`);
		this.errorHandlers.forEach(handler => handler(code, message));
	}

	send(message: PlayerMessage, to?: string | string[]) {
		if (Array.isArray(to) && (to.length === 0)) {
			return Promise.resolve();
		}

		return this.action
			.send(JSON.stringify(message), { target: to ?? null })
			.catch(err => this.reportError('send-failed', `Couldn't send ${message.kind}: ${err}`));
	}

	subscribe(handler: (message: PlayerMessage, from: string) => void) {
		return this.action.onMessage((data, context) => {
			let message: PlayerMessage;
			try {
				message = JSON.parse(data) as PlayerMessage;
			} catch (err) {
				this.reportError('bad-message', `Couldn't read a message from ${context.peerId}: ${err}`);
				return;
			}
			handler(message, context.peerId);
		});
	}

	subscribeEvents(events: PlayerTransportEvents) {
		const unsubscribers: (() => void)[] = [];
		if (events.onPeerJoin) {
			const onPeerJoin = events.onPeerJoin;
			unsubscribers.push(this.room.onPeerJoin(context => onPeerJoin(context.peerId)));
		}
		if (events.onPeerLeave) {
			const onPeerLeave = events.onPeerLeave;
			unsubscribers.push(this.room.onPeerLeave(context => onPeerLeave(context.peerId)));
		}
		if (events.onError) {
			const onError = events.onError;
			this.errorHandlers.add(onError);
			unsubscribers.push(() => this.errorHandlers.delete(onError));
		}
		return () => unsubscribers.forEach(unsubscribe => unsubscribe());
	}

	close() {
		this.room.leave().catch(err => console.error(err));
	}
}
