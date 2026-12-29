import { DiceStage, StageArea } from '@/components/panels/dice-stage/dice-stage';
import { RefObject, useEffect, useRef, useState } from 'react';
import { DieResult } from '@/models/die-result';
import { getMotion } from '@/utils/motion';
import { useDiceColor } from '@/hooks/use-dice-color';
import { useOptions } from '@/contexts/data-context';

interface Props {
	// Each new array is a new throw; the values have already been rolled
	dice: DieResult[];
	// Called with the values the dice show once they have come to rest (or straight away, if they can't be shown);
	// and again after each reroll
	onSettled: (values: number[]) => void;
	// If given, the user can click a die to reroll it; called when they do, just before the die is thrown
	onReroll?: () => void;
	// Whether what the dice came to is worth marking: they flare for a top result ('high') or a critical hit ('crit')
	getFlourish?: (values: number[]) => 'high' | 'crit' | null;
	// If given, it's set to a function that rerolls one of the dice (by its place in `dice`), as a click on the die does:
	// for a control that does the same for someone not using a pointer. Anything that calls it should carry `data-for-dice`, so that pressing it doesn't clear the dice away
	rerollRef?: RefObject<((index: number) => void) | null>;
}

// Where the pointer last pressed, and when: dice are thrown from there, as that's what was pressed to throw them
let lastPress: { x: number, y: number, time: number } | null = null;
window.addEventListener('pointerdown', e => {
	lastPress = { x: e.clientX, y: e.clientY, time: performance.now() };
}, true);

// Where to throw the dice from: what was just pressed; or, if nothing was (the keyboard was used, say), the button that has the focus
const getFrom = () => {
	if (lastPress && ((performance.now() - lastPress.time) < 1000)) {
		return { x: lastPress.x, y: lastPress.y };
	}

	const focused = document.activeElement;
	if (focused && (focused !== document.body)) {
		const rect = focused.getBoundingClientRect();
		if ((rect.width > 0) && (rect.height > 0)) {
			return { x: rect.left + (rect.width / 2), y: rect.top + (rect.height / 2) };
		}
	}

	return undefined;
};

// More dice than this aren't thrown: working out where they all come to rest takes too long, above all in a small window
export const MAX_DICE_THROWN = 5;

// The least room beside a drawer or modal for the dice to be thrown there, and not over it
const ROOM_BESIDE = 420;

// Where to throw the dice for something at this place in the page: beside the drawer it's in if there's room there,
// so that the dice don't lie over what's being read; otherwise across the whole window
const getArea = (anchor: HTMLElement | null): StageArea => {
	const whole = { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight, covering: true };

	const panel = anchor ? anchor.closest('.ant-drawer-content-wrapper, .ant-modal') : null;
	if (!panel) {
		return whole;
	}

	const rect = panel.getBoundingClientRect();
	if (rect.left >= ROOM_BESIDE) {
		return { left: 0, top: 0, width: rect.left, height: window.innerHeight, covering: false };
	}
	if ((window.innerWidth - rect.right) >= ROOM_BESIDE) {
		return { left: rect.right, top: 0, width: window.innerWidth - rect.right, height: window.innerHeight, covering: false };
	}

	return whole;
};

/**
 * Throws 3D dice across the page, on the app's one dice stage, from whatever was pressed to throw them.
 * It draws nothing where it's put: where it is only decides where the dice come to rest.
 * The dice stay until it's taken off the page or throws again; if they're lying over what the user is working in, until the next press.
 * With motion off, the dice are shown at rest straight away.
 */
export const DiceThrow = (props: Props) => {
	const options = useOptions();
	const { color } = useDiceColor();
	const anchorRef = useRef<HTMLSpanElement>(null);
	// The dice are thrown as the style and colour are when they're thrown: changing them doesn't throw them again
	const lookRef = useRef(options.diceStyle);
	const colorRef = useRef(color);
	const markingsRef = useRef(options.diceMarkingsColor);
	const soundRef = useRef(options.diceSound);
	const onSettledRef = useRef(props.onSettled);
	const onRerollRef = useRef(props.onReroll);
	const getFlourishRef = useRef(props.getFlourish);
	// What the stage knows these dice by
	const [ owner ] = useState(() => ({}));

	useEffect(() => {
		onSettledRef.current = props.onSettled;
		onRerollRef.current = props.onReroll;
		getFlourishRef.current = props.getFlourish;
		lookRef.current = options.diceStyle;
		colorRef.current = color;
		markingsRef.current = options.diceMarkingsColor;
		soundRef.current = options.diceSound;
	});

	const canReroll = props.onReroll !== undefined;
	const canFlourish = props.getFlourish !== undefined;
	useEffect(() => {
		DiceStage.update(owner, {
			onSettled: values => onSettledRef.current(values),
			onReroll: canReroll ? () => onRerollRef.current?.() : undefined,
			getFlourish: canFlourish ? values => getFlourishRef.current ? getFlourishRef.current(values) : null : undefined
		});
	}, [ owner, canReroll, canFlourish ]);

	const rerollRef = props.rerollRef;
	useEffect(() => {
		if (!rerollRef) {
			return;
		}
		rerollRef.current = index => DiceStage.reroll(owner, index);
		return () => {
			rerollRef.current = null;
		};
	}, [ owner, rerollRef ]);

	useEffect(() => {
		let cancelled = false;
		const dice = props.dice;

		if (dice.length > MAX_DICE_THROWN) {
			DiceStage.clear(owner);
			queueMicrotask(() => {
				if (!cancelled) {
					onSettledRef.current(dice.map(d => d.value));
				}
			});
			return () => {
				cancelled = true;
			};
		}

		DiceStage
			.throw(owner, {
				dice: dice,
				area: getArea(anchorRef.current),
				from: getFrom(),
				animate: getMotion() !== 'off',
				look: lookRef.current,
				color: colorRef.current,
				markings: markingsRef.current,
				sound: soundRef.current,
				onSettled: values => onSettledRef.current(values),
				onReroll: onRerollRef.current ? () => onRerollRef.current?.() : undefined,
				getFlourish: getFlourishRef.current ? values => getFlourishRef.current ? getFlourishRef.current(values) : null : undefined
			})
			.catch((err: unknown) => {
				console.error(err);
				if (!cancelled) {
					onSettledRef.current(dice.map(d => d.value));
				}
			});

		return () => {
			cancelled = true;
		};
	}, [ owner, props.dice ]);

	useEffect(() => {
		return () => DiceStage.clear(owner);
	}, [ owner ]);

	return <span ref={anchorRef} className='dice-throw' hidden={true} />;
};
