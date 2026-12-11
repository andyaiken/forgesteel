import { MessageAction, Room, joinRoom } from 'trystero';
import { PlayerTransport, PlayerTransportEvents } from '@/services/player-link/player-transport';
import { PlayerMessage } from '@/models/player-message';

const APP_ID = 'forgesteel';

/**
 * A PlayerTransport between devices, using peer-to-peer WebRTC connections (Trystero).
 *
 * Devices find each other through public Nostr relays, using the room code;
 * after that, messages go directly between devices.
 * There's no relay (TURN) server, so devices on networks that block direct connections (such as most mobile data) can't connect.
 */
export class TrysteroTransport implements PlayerTransport {
	private readonly room: Room;
	private readonly action: MessageAction<string>;
	private readonly errorHandlers = new Set<(code: string, message: string) => void>();

	constructor(code: string) {
		// The code doubles as the password, so the relays can't read the connection details that devices exchange
		this.room = joinRoom({ appId: APP_ID, password: code }, code);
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
