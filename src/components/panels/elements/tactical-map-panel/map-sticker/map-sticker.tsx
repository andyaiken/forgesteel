import { MapBoundaries, MapSticker } from '@/models/tactical-map';
import { PointerEvent, useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { Markdown } from '@/components/controls/markdown/markdown';
import { Popover } from 'antd';
import { Utils } from '@/utils/utils';
import { drawStickerArt } from '@/components/panels/elements/tactical-map-panel/map-canvas/map-sticker-art';

import './map-sticker.scss';

interface Props {
	sticker: MapSticker;
	boundaries: MapBoundaries;
	squareSize: number;
	selectable: boolean;
	selected: boolean;
	selectSticker: (sticker: MapSticker) => void;
	updateSticker: (sticker: MapSticker) => void;
}

type Drag =
	{ type: 'move', startX: number, startY: number } |
	{ type: 'rotate' } |
	{ type: 'scale' };

const MIN_SIZE = 0.1;

export const MapStickerPanel = (props: Props) => {
	const ref = useRef<HTMLDivElement>(null);
	const drag = useRef<Drag | null>(null);
	const moved = useRef(false);
	const [ preview, setPreview ] = useState<MapSticker | null>(null);

	const sticker = preview || props.sticker;
	const px = props.squareSize;

	const getCentre = () => {
		const rect = ref.current!.getBoundingClientRect();
		return { x: rect.left + (rect.width / 2), y: rect.top + (rect.height / 2) };
	};

	const start = (e: PointerEvent, type: Drag['type']) => {
		if (!props.selectable) {
			return;
		}
		e.stopPropagation();
		e.currentTarget.setPointerCapture(e.pointerId);
		moved.current = false;
		drag.current = type === 'move' ? { type: 'move', startX: e.clientX, startY: e.clientY } : { type: type };
		setPreview(Utils.copy(props.sticker));
	};

	const move = (e: PointerEvent) => {
		const current = drag.current;
		if (!current) {
			return;
		}
		e.stopPropagation();
		const copy = Utils.copy(props.sticker);
		switch (current.type) {
			case 'move':
				if (!moved.current && (Math.abs(e.clientX - current.startX) + Math.abs(e.clientY - current.startY) < 3)) {
					return;
				}
				moved.current = true;
				copy.position.x += (e.clientX - current.startX) / px;
				copy.position.y += (e.clientY - current.startY) / px;
				break;
			case 'rotate': {
				const centre = getCentre();
				const angle = (Math.atan2(e.clientY - centre.y, e.clientX - centre.x) * 180) / Math.PI;
				copy.rotation = Math.round((((angle + 90) % 360) + 360) % 360);
				moved.current = true;
				break;
			}
			case 'scale': {
				const centre = getCentre();
				const dist = Math.hypot(e.clientX - centre.x, e.clientY - centre.y);
				copy.size = Math.max(MIN_SIZE, Math.round((dist * Math.SQRT2 * 100) / px) / 100);
				moved.current = true;
				break;
			}
		}
		setPreview(copy);
	};

	const end = (e: PointerEvent) => {
		if (!drag.current) {
			return;
		}
		e.stopPropagation();
		drag.current = null;
		const result = preview;
		setPreview(null);
		if (moved.current && result) {
			props.updateSticker(result);
		} else {
			props.selectSticker(props.sticker);
		}
	};

	const side = sticker.size * px;

	// While dragging, show a live copy of the art (the map canvas only repaints on release)
	const canvasRef = useRef<HTMLCanvasElement>(null);
	useEffect(() => {
		const canvas = canvasRef.current;
		const ctx = canvas?.getContext('2d');
		if (!canvas || !ctx || !preview) {
			return;
		}
		canvas.width = Math.max(1, Math.ceil(side));
		canvas.height = canvas.width;
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		ctx.translate(canvas.width / 2, canvas.height / 2);
		ctx.scale(canvas.width, canvas.height);
		drawStickerArt(ctx, preview.kind, preview.seed, preview.color);
	}, [ preview, side ]);
	let className = 'map-sticker-panel';
	if (props.selectable) {
		className += ' selectable';
	}
	if (props.selected) {
		className += ' selected';
	}

	return (
		<ErrorBoundary>
			<Popover content={sticker.notes ? <Markdown text={sticker.notes} /> : null}>
				<div
					ref={ref}
					className={className}
					style={{
						left: ((sticker.position.x - props.boundaries.minX) * px) - (side / 2),
						top: ((sticker.position.y - props.boundaries.minY) * px) - (side / 2),
						width: side,
						height: side,
						transform: `rotate(${sticker.rotation}deg)`,
						pointerEvents: props.selectable ? 'auto' : 'none'
					}}
					onClick={e => e.stopPropagation()}
					onPointerDown={e => start(e, 'move')}
					onPointerMove={move}
					onPointerUp={end}
					onPointerCancel={end}
				>
					{
						preview ?
							<canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />
							: null
					}
					{
						props.selected ?
							<>
								<div className='rotate-stem' />
								<div
									className='sticker-handle rotate-handle'
									onPointerDown={e => start(e, 'rotate')}
									onPointerMove={move}
									onPointerUp={end}
									onPointerCancel={end}
								/>
								<div
									className='sticker-handle scale-handle'
									onPointerDown={e => start(e, 'scale')}
									onPointerMove={move}
									onPointerUp={end}
									onPointerCancel={end}
								/>
							</>
							: null
					}
				</div>
			</Popover>
		</ErrorBoundary>
	);
};
