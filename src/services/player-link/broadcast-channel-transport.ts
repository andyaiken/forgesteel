import { PlayerMessage } from '@/models/player-message';
import { PlayerTransport } from '@/services/player-link/player-transport';

const CHANNEL_NAME = 'forgesteel-second-screen';

/**
 * A PlayerTransport between windows and tabs of this app in the same browser.
 * It doesn't know about individual windows: every message goes to all of them, and comes from 'local'.
 */
export class BroadcastChannelTransport implements PlayerTransport {
	private readonly channel: BroadcastChannel | null;

	constructor(channelName: string = CHANNEL_NAME) {
		this.channel = (typeof BroadcastChannel === 'undefined') ? null : new BroadcastChannel(channelName);
	}

	send(message: PlayerMessage) {
		try {
			this.channel?.postMessage(message);
		} catch (err) {
			// The channel was closed, or the message could not be cloned
			console.error(err);
		}
		return Promise.resolve();
	}

	subscribe(handler: (message: PlayerMessage, from: string) => void) {
		const channel = this.channel;
		if (!channel) {
			return () => null;
		}

		const listener = (event: MessageEvent<PlayerMessage>) => handler(event.data, 'local');
		channel.addEventListener('message', listener);
		return () => channel.removeEventListener('message', listener);
	}

	subscribeEvents() {
		return () => null;
	}

	close() {
		this.channel?.close();
	}
}
