import type { DiceLook } from '@/components/panels/dice-stage/dice-look';
import type { DiceScene } from '@/components/panels/dice-stage/dice-scene';
import { hasMarkings } from '@/components/panels/dice-stage/dice-markings';

// How many pictures are kept, once they've been drawn
const MOST_KEPT = 150;

/**
 * Draws pictures of the 3D dice at rest, for choosing what they're made of.
 * They're drawn by a scene of their own, so that dice on the stage aren't disturbed; it's only there while pictures are wanted.
 * three.js is loaded with it, so it stays out of the main bundle.
 */
class DicePicturesSingleton {
	private scene: DiceScene | null = null;
	private container: HTMLElement | null = null;
	private readonly pictures = new Map<string, string>();
	// Pictures are drawn one after another, with the page given a turn in between: each can take a moment
	private queue: Promise<unknown> = Promise.resolve();
	private users = 0;

	// Keeps the scene while pictures are wanted. What's returned says they no longer are
	hold = () => {
		this.users += 1;
		let held = true;
		return () => {
			if (held) {
				held = false;
				this.users -= 1;
				// Once whatever is still to be drawn has been
				this.queue = this.queue.then(() => {
					if (this.users === 0) {
						this.dispose();
					}
				});
			}
		};
	};

	// A picture of a die, as a data URL; null if it's no longer wanted by the time it would be drawn.
	// The promise is rejected if the dice can't be drawn
	get = (look: DiceLook, color: string, markings: string | null, onDark: boolean, size: number, isWanted: () => boolean): Promise<string | null> => {
		const key = [ look, color, hasMarkings(look) ? markings || '' : '', onDark ? 'dark' : 'light', size ].join(' ');
		const kept = this.pictures.get(key);
		if (kept) {
			return Promise.resolve(kept);
		}

		const drawn = this.queue.then(async () => {
			if (!isWanted()) {
				return null;
			}

			const again = this.pictures.get(key);
			if (again) {
				return again;
			}

			const scene = await this.getScene();
			await new Promise(resolve => setTimeout(resolve, 0));
			if (!isWanted()) {
				return null;
			}

			const picture = scene.picture(look, color, markings, onDark, size);
			if (this.pictures.size >= MOST_KEPT) {
				this.pictures.clear();
			}
			this.pictures.set(key, picture);
			return picture;
		});
		// One that can't be drawn doesn't hold up the rest
		this.queue = drawn.catch(() => null);
		return drawn;
	};

	private getScene = async () => {
		if (!this.scene) {
			const module = await import('@/components/panels/dice-stage/dice-scene');
			if (!this.scene) {
				// It's never seen: the pictures are read from it
				const container = document.createElement('div');
				container.style.display = 'none';
				container.setAttribute('aria-hidden', 'true');
				document.body.appendChild(container);
				try {
					this.scene = new module.DiceScene(container);
					this.container = container;
				} catch (err) {
					container.remove();
					throw err;
				}
			}
		}

		return this.scene;
	};

	private dispose = () => {
		this.scene?.dispose();
		this.scene = null;
		this.container?.remove();
		this.container = null;
	};
}

export const DicePictures = new DicePicturesSingleton();
