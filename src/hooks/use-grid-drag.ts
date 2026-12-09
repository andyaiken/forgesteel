import { CSSProperties, PointerEvent, useRef, useState } from 'react';

// Drag an element around, snapping the movement to whole grid squares
export const useGridDrag = (enabled: boolean, squareSize: number, onMove: ((dx: number, dy: number) => void) | undefined) => {
	const start = useRef<{ x: number, y: number } | null>(null);
	const [ offset, setOffset ] = useState({ x: 0, y: 0 });

	const getOffset = (e: PointerEvent) => ({
		x: Math.round((e.clientX - start.current!.x) / squareSize),
		y: Math.round((e.clientY - start.current!.y) / squareSize)
	});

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
			},
			onPointerMove: (e: PointerEvent) => {
				if (start.current) {
					setOffset(getOffset(e));
				}
			},
			onPointerUp: (e: PointerEvent) => {
				if (!start.current) {
					return;
				}
				const result = getOffset(e);
				start.current = null;
				setOffset({ x: 0, y: 0 });
				if (result.x !== 0 || result.y !== 0) {
					onMove(result.x, result.y);
				}
			},
			onPointerCancel: () => {
				start.current = null;
				setOffset({ x: 0, y: 0 });
			}
		}
		: {};

	return { handlers, style };
};
