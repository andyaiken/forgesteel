import { DICE_EXITS, DiceExit } from '@/components/panels/dice-stage/dice-exits';
import type { DiceFlourish, DiceLook } from '@/components/panels/dice-stage/dice-look';
import type { DiceScene } from '@/components/panels/dice-stage/dice-scene';
import { DieResult } from '@/models/die-result';
import { getMotion } from '@/utils/motion';
import { rippleCard } from '@/utils/ripple-card';

import './dice-stage.scss';

// Where on the screen the dice come to rest, in client coordinates. The stage itself is the whole window, so dice can cross the rest of it on their way there
export interface StageArea {
	left: number;
	top: number;
	width: number;
	height: number;
	// Whether the dice will come to rest over what the user is working in.
	// If so they're taken away at the next press anywhere but on a die, so that they aren't in the way
	covering: boolean;
}

export interface ThrowCallbacks {
	// Called with the values the dice show once they have come to rest (or straight away, if they can't be shown); and again after each reroll
	onSettled: (values: number[]) => void;
	// If given, the user can click a die to reroll it; called when they do, just before the die is thrown
	onReroll?: () => void;
	// Whether what the dice came to is worth marking: they flare for a top result ('high') or a critical hit ('crit')
	getFlourish?: (values: number[]) => DiceFlourish | null;
}

export interface Throw extends ThrowCallbacks {
	dice: DieResult[];
	area: StageArea;
	// Where on the screen the dice are thrown from, in client coordinates: what was pressed to throw them, say. It can be outside the area
	from?: { x: number, y: number };
	animate: boolean;
	// What the dice look like they're made of
	look?: DiceLook;
	// The colour of the dice, as hex
	color: string;
	// The colour of their markings, as hex; shades of their own colour if not given
	markings?: string | null;
	// Whether they can be heard
	sound?: boolean;
}

/**
 * The one place 3D dice are drawn: a canvas over the whole window that the pointer passes through, so dice are thrown across whatever is on the page.
 * There is one of these for the app, made the first time dice are thrown and kept from then on: a browser only allows a page a few WebGL canvases.
 * three.js is loaded with it, so it stays out of the main bundle.
 */
class DiceStageSingleton {
	private loading: Promise<DiceScene> | null = null;
	private scene: DiceScene | null = null;
	// Whoever's dice are on the stage: a throw by someone else replaces them
	private owner: object | null = null;
	private callbacks: ThrowCallbacks | null = null;
	private area: StageArea | null = null;
	// The latest throw each owner has asked for and not yet had made. The scene can take a moment to load,
	// and by then the owner may have gone or thrown again: only the throw that's still wanted is made
	private wanted = new Map<object, Throw>();
	// How the dice last went when they were taken away: they go a different way each time
	private lastExit: DiceExit | null = null;

	// Throws the dice. If they can't be shown, the promise is rejected (and nothing has been called)
	throw = async (owner: object, t: Throw) => {
		this.wanted.set(owner, t);
		let scene: DiceScene;
		try {
			scene = await this.getScene();
		} catch (err) {
			if (this.wanted.get(owner) === t) {
				this.wanted.delete(owner);
			}
			throw err;
		}

		if (this.wanted.get(owner) !== t) {
			// The owner has gone, or has thrown again since
			return;
		}
		this.wanted.delete(owner);

		// Someone else's dice may still be in the air, and they're still waiting for them: they get their result now, as their dice are about to go
		if (this.owner && (this.owner !== owner) && this.callbacks) {
			const values = scene.getValuesInTheAir();
			if (values) {
				const callbacks = this.callbacks;
				this.callbacks = null;
				callbacks.onSettled(values);
			}
		}

		this.owner = owner;
		this.area = t.area;
		this.callbacks = { onSettled: t.onSettled, onReroll: t.onReroll, getFlourish: t.getFlourish };

		scene.onSettled = this.onSettled;
		scene.onReroll = t.onReroll ? this.onReroll : null;
		scene.roll(t.dice, t.animate, { area: t.area, from: t.from, look: t.look, color: t.color, markings: t.markings, effects: getMotion() === 'full', sound: t.sound, ready: t.getFlourish ? [ 'high', 'crit' ] : undefined });
	};

	// Changes what's called for the dice that are on the stage, if they're this owner's
	update = (owner: object, callbacks: ThrowCallbacks) => {
		if (this.scene && (this.owner === owner)) {
			this.callbacks = callbacks;
			this.scene.onReroll = callbacks.onReroll ? this.onReroll : null;
		}
	};

	// Rerolls one of this owner's dice, if they're on the stage, at rest, and can be rerolled: what a click on the die does, for someone not using a pointer
	reroll = (owner: object, index: number) => {
		return (this.owner === owner) && !!this.scene && this.scene.reroll(index);
	};

	// Takes this owner's dice away, if they're still the ones on the stage
	clear = (owner: object) => {
		this.wanted.delete(owner);
		if (this.owner === owner) {
			this.takeAway();
		}
	};

	// The dice are shown going, unless they're to go at once
	private takeAway = (atOnce = false) => {
		this.owner = null;
		this.callbacks = null;
		if (this.scene) {
			this.scene.onSettled = null;
			this.scene.onReroll = null;
			if (atOnce) {
				this.scene.clear();
			} else {
				const exits = DICE_EXITS.filter(exit => exit !== this.lastExit);
				this.lastExit = exits[Math.floor(Math.random() * exits.length)];
				this.scene.leave(this.lastExit, getMotion());
			}
		}
	};

	private onSettled = (values: number[]) => {
		const callbacks = this.callbacks;
		if (!callbacks) {
			return;
		}

		callbacks.onSettled(values);
		if (this.callbacks === callbacks) {
			this.scene?.flourish(callbacks.getFlourish ? callbacks.getFlourish(values) : null, getMotion());
		}
	};

	private onReroll = () => {
		this.callbacks?.onReroll?.();
	};

	private getScene = () => {
		if (!this.loading) {
			this.loading = import('@/components/panels/dice-stage/dice-scene')
				.then(module => {
					const container = document.createElement('div');
					container.className = 'dice-stage';
					container.setAttribute('aria-hidden', 'true');
					document.body.appendChild(container);

					try {
						this.scene = new module.DiceScene(container);
						this.scene.onLand = rippleCard;
					} catch (err) {
						container.remove();
						throw err;
					}

					// Dice lying over what the user is working in go at the next press that isn't on one of them; if they're still in the air, that press brings them to rest
					window.addEventListener('pointerdown', this.onPointerDown, true);
					// The same goes for the next key, for someone not using a pointer
					window.addEventListener('keydown', this.onKeyDown, true);
					// The dice are placed for the window as it was when they were thrown
					window.addEventListener('resize', this.onResize);

					return this.scene;
				})
				.catch((err: unknown) => {
					// Try again next time
					this.loading = null;
					throw err;
				});
		}

		return this.loading;
	};

	// A press on something that works the dice (a button that rerolls one, say) isn't a press to be rid of them
	private isForDice = (event: Event) => (event.target instanceof Element) && !!event.target.closest('[data-for-dice]');

	private onPointerDown = (event: PointerEvent) => {
		// A press on a die that can be rerolled is left for the reroll
		this.onPress(() => this.isForDice(event) || (!!this.scene && !!this.scene.onReroll && this.scene.hasDieAt(event.clientX, event.clientY)));
	};

	private onKeyDown = (event: KeyboardEvent) => {
		// Nor is moving the focus, which is how someone not using a pointer gets to such a button
		if (![ 'Shift', 'Control', 'Alt', 'Meta', 'Tab' ].includes(event.key)) {
			this.onPress(() => this.isForDice(event));
		}
	};

	private onPress = (isOnDie: () => boolean) => {
		if (!this.area || !this.area.covering || !this.owner || !this.scene) {
			return;
		}

		if (this.scene.isRolling()) {
			// Whoever threw them is still waiting for the result: the dice come to rest now, and go at the press after this
			this.scene.finish();
		} else if (!isOnDie()) {
			this.takeAway();
		}
	};

	private onResize = () => {
		if (!this.owner || !this.scene) {
			return;
		}

		if (this.scene.isRolling()) {
			this.scene.finish();
		} else {
			// They're where they were for the window as it was
			this.takeAway(true);
		}
	};
}

export const DiceStage = new DiceStageSingleton();
