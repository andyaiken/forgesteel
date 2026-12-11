import { PlayerMessage } from '@/models/player-message';
import { PlayerTransport } from '@/services/player-link/player-transport';

const CHANNEL_NAME = 'forgesteel-player-view';

/**
 * A PlayerTransport between windows and tabs of this app in the same browser.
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
	}

	subscribe(handler: (message: PlayerMessage) => void) {
		const channel = this.channel;
		if (!channel) {
			return () => null;
		}

		const listener = (event: MessageEvent<PlayerMessage>) => handler(event.data);
		channel.addEventListener('message', listener);
		return () => channel.removeEventListener('message', listener);
	}

	close() {
		this.channel?.close();
	}
}
