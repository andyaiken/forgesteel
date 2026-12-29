import { CSSProperties, DragEvent, PointerEvent, useEffect, useRef, useState } from 'react';

// A square the dragged element has passed over, relative to where it started
export interface GridOffset {
	x: number;
	y: number;
}

/**
 * Adds a square to a dragged path. Squares skipped over (by a quick drag) are filled in, going diagonally where it can;
 * coming back to a square already on the path cuts the path back to it, so retracing your steps undoes them.
 * The path always starts with the square the drag started on, { x: 0, y: 0 }.
 */
export const extendGridPath = (path: GridOffset[], to: GridOffset): GridOffset[] => {
	let result = path;
	let last = result[result.length - 1];
	while ((last.x !== to.x) || (last.y !== to.y)) {
		const next = { x: last.x + Math.sign(to.x - last.x), y: last.y + Math.sign(to.y - last.y) };
		const index = result.findIndex(p => (p.x === next.x) && (p.y === next.y));
		result = (index === -1) ? [ ...result, next ] : result.slice(0, index + 1);
		last = next;
	}
	return result;
};

// Drag an element around, snapping the movement to whole grid squares, and keeping track of the squares it passes over
// Holding Shift when it's let go makes the move free: it doesn't count as movement (for a mini being pushed, or teleporting)
// If the grid isn't drawn square to the screen (a map that's been turned for whoever's looking at it), toGrid gives how far the pointer has moved across the grid
export const useGridDrag = (enabled: boolean, squareSize: number, onMove: ((dx: number, dy: number, path: GridOffset[], free: boolean) => void) | undefined, toGrid?: (moved: GridOffset) => GridOffset) => {
	const start = useRef<{ x: number, y: number } | null>(null);
	const [ path, setPath ] = useState<GridOffset[]>([ { x: 0, y: 0 } ]);
	// Whether Shift is held, so far as the drag knows
	const [ free, setFree ] = useState<boolean>(false);
	const pathRef = useRef<GridOffset[]>(path);

	const getOffset = (e: PointerEvent) => {
		const onScreen = { x: e.clientX - start.current!.x, y: e.clientY - start.current!.y };
		const moved = toGrid ? toGrid(onScreen) : onScreen;
		return {
			x: Math.round(moved.x / squareSize),
			y: Math.round(moved.y / squareSize)
		};
	};

	const updatePath = (value: GridOffset[]) => {
		pathRef.current = value;
		setPath(value);
	};

	const offset = path[path.length - 1];

	// Escape puts it back where it started
	const dragging = path.length > 1;
	useEffect(() => {
		if (!dragging) {
			return;
		}
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				start.current = null;
				updatePath([ { x: 0, y: 0 } ]);
			}
			if (e.key === 'Shift') {
				setFree(true);
			}
		};
		const onKeyUp = (e: KeyboardEvent) => {
			if (e.key === 'Shift') {
				setFree(false);
			}
		};
		window.addEventListener('keydown', onKeyDown);
		window.addEventListener('keyup', onKeyUp);
		return () => {
			window.removeEventListener('keydown', onKeyDown);
			window.removeEventListener('keyup', onKeyUp);
		};
	}, [ dragging ]);

	const style: CSSProperties = {};
	if (enabled && onMove) {
		style.cursor = 'move';
		style.touchAction = 'none';
		if (offset.x !== 0 || offset.y !== 0) {
			style.transform = `translate(${offset.x * squareSize}px, ${offset.y * squareSize}px)`;
			style.zIndex = 100;
		}
	}

	const handlers = (enabled && onMove) ?
		{
			onPointerDown: (e: PointerEvent) => {
				if (e.button !== 0) {
					return;
				}
				e.currentTarget.setPointerCapture(e.pointerId);
				start.current = { x: e.clientX, y: e.clientY };
				updatePath([ { x: 0, y: 0 } ]);
				setFree(e.shiftKey);
			},
			onPointerMove: (e: PointerEvent) => {
				if (start.current) {
					setFree(e.shiftKey);
					const next = extendGridPath(pathRef.current, getOffset(e));
					if (next !== pathRef.current) {
						updatePath(next);
					}
				}
			},
			onPointerUp: (e: PointerEvent) => {
				if (!start.current) {
					return;
				}
				const result = extendGridPath(pathRef.current, getOffset(e));
				start.current = null;
				updatePath([ { x: 0, y: 0 } ]);
				const end = result[result.length - 1];
				if (end.x !== 0 || end.y !== 0) {
					onMove(end.x, end.y, result, e.shiftKey);
				}
			},
			onPointerCancel: () => {
				start.current = null;
				updatePath([ { x: 0, y: 0 } ]);
			},
			// An image inside the element (a portrait, a tile's art) is something the browser would drag off on its own, which cancels this drag
			onDragStart: (e: DragEvent) => e.preventDefault()
		}
		: {};

	return {
		handlers: handlers,
		style: style,
		// The squares passed over so far, while dragging (just the start square otherwise)
		path: path,
		// Whether the move being dragged is free (Shift is held)
		free: free
	};
};
