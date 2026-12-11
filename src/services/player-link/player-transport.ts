import { PlayerMessage } from '@/models/player-message';

/**
 * Carries PlayerMessages between the director's app and player views.
 *
 * Swap the implementation to change how messages travel (a local BroadcastChannel, WebRTC, a hosted relay)
 * without touching the code that sends and handles them.
 */
export interface PlayerTransport {
	/**
	 * Send a message to everyone else on this transport.
	 */
	send(message: PlayerMessage): void;

	/**
	 * Listen for messages from everyone else on this transport.
	 *
	 * @returns a function that stops listening
	 */
	subscribe(handler: (message: PlayerMessage) => void): () => void;

	/**
	 * Stop sending and receiving.
	 */
	close(): void;
}
