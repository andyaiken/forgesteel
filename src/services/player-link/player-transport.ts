import { PlayerMessage } from '@/models/player-message';

export interface PlayerTransportEvents {
	/**
	 * Another device has connected.
	 */
	onPeerJoin?: (peerID: string) => void;

	/**
	 * Another device has disconnected.
	 */
	onPeerLeave?: (peerID: string) => void;

	/**
	 * Something went wrong; code is a short identifier, such as 'peer-connect-failed'.
	 */
	onError?: (code: string, message: string) => void;
}

/**
 * Carries PlayerMessages between the director's app and player views.
 *
 * Swap the implementation to change how messages travel (a local BroadcastChannel, WebRTC, a hosted relay)
 * without touching the code that sends and handles them.
 */
export interface PlayerTransport {
	/**
	 * Send a message to one device, or to everyone else on this transport.
	 *
	 * @param to the ID of the device to send to, or a list of them; everyone if omitted
	 * @returns a promise that settles once the message has been sent (or failed to send; failures are reported through onError)
	 */
	send(message: PlayerMessage, to?: string | string[]): Promise<void>;

	/**
	 * Listen for messages from everyone else on this transport.
	 *
	 * @returns a function that stops listening
	 */
	subscribe(handler: (message: PlayerMessage, from: string) => void): () => void;

	/**
	 * Listen for devices connecting and disconnecting, and for errors.
	 * Transports that don't know about individual devices never call these.
	 *
	 * @returns a function that stops listening
	 */
	subscribeEvents(events: PlayerTransportEvents): () => void;

	/**
	 * Stop sending and receiving.
	 */
	close(): void;
}
