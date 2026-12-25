import { useEffect, useRef, useState } from 'react';

interface History<T> {
	past: T[];
	present: T;
	future: T[];
}

const isEditingText = (target: EventTarget | null) => {
	const el = target as HTMLElement | null;
	if (!el) {
		return false;
	}
	return (el.tagName === 'INPUT') || (el.tagName === 'TEXTAREA') || (el.tagName === 'SELECT') || el.isContentEditable;
};

/**
 * Keeps a value with an undo / redo history.
 * set() records the previous value; undo() and redo() step through the history and report the new value through onChange
 * (and, for anything that wants to show what the step changed, both values through onStep).
 * Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (or Ctrl+Y) work too, except while typing in a text field (which has its own undo) or with a drawer open.
 */
export const useUndoHistory = <T>(initial: T, onChange: (value: T) => void, options?: { limit?: number, keyboard?: boolean, onStep?: (from: T, to: T) => void }) => {
	const limit = options?.limit ?? 50;
	const keyboard = options?.keyboard ?? true;
	const [ history, setHistory ] = useState<History<T>>({ past: [], present: initial, future: [] });

	const set = (value: T) => {
		setHistory(h => {
			// Nothing actually changed, so there's nothing worth undoing
			if (JSON.stringify(h.present) === JSON.stringify(value)) {
				return { ...h, present: value };
			}
			return { past: [ ...h.past, h.present ].slice(-limit), present: value, future: [] };
		});
	};

	const undo = () => {
		if (history.past.length === 0) {
			return;
		}
		const previous = history.past[history.past.length - 1];
		setHistory({ past: history.past.slice(0, -1), present: previous, future: [ history.present, ...history.future ] });
		options?.onStep?.(history.present, previous);
		onChange(previous);
	};

	const redo = () => {
		if (history.future.length === 0) {
			return;
		}
		const next = history.future[0];
		setHistory({ past: [ ...history.past, history.present ], present: next, future: history.future.slice(1) });
		options?.onStep?.(history.present, next);
		onChange(next);
	};

	// The keyboard listener is attached once, so it reads the latest undo / redo through a ref
	const actions = useRef({ undo, redo });
	useEffect(() => {
		actions.current = { undo, redo };
	});

	useEffect(() => {
		if (!keyboard) {
			return;
		}

		const onKeyDown = (e: KeyboardEvent) => {
			// Leave the shortcut alone while typing, or while a drawer or dialog is showing its own copy of the data
			if (!(e.ctrlKey || e.metaKey) || e.altKey || isEditingText(e.target) || document.querySelector('.ant-drawer-open, .ant-modal-wrap:not([style*="display: none"])')) {
				return;
			}
			const key = e.key.toLowerCase();
			if ((key === 'z') && !e.shiftKey) {
				e.preventDefault();
				actions.current.undo();
			} else if (((key === 'z') && e.shiftKey) || (key === 'y')) {
				e.preventDefault();
				actions.current.redo();
			}
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [ keyboard ]);

	return {
		value: history.present,
		set: set,
		undo: undo,
		redo: redo,
		canUndo: history.past.length > 0,
		canRedo: history.future.length > 0
	};
};
