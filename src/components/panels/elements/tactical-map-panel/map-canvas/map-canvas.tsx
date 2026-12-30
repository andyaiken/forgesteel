import { MapBoundaries, TacticalMap } from '@/models/tactical-map';
import { useEffect, useRef, useState } from 'react';
import { LightFromLevel } from '@/logic/tactical-map-logic';
import { MapCanvasRenderer } from '@/components/panels/elements/tactical-map-panel/map-canvas/map-canvas-renderer';
import { Spin } from 'antd';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';

import './map-canvas.scss';

interface Props {
	map: TacticalMap;
	boundaries: MapBoundaries;
	size: number;
	display: TacticalMapDisplayType;
	// Lights on other levels that shine through gaps in the floor
	otherLights?: LightFromLevel[];
	// Whether to mark which squares curved and slanted floors and walls take in (off unless turned on)
	gridHints?: boolean;
}

// Only tiles, walls, stickers, furniture and lights are painted, so moving a mini or editing an overlay shouldn't
// trigger a full repaint: this changes only when the painting would. Image and video data is left out: it can be huge and isn't painted
export const getMapPaintKey = (map: TacticalMap, otherLights?: LightFromLevel[], gridHints?: boolean) => {
	return JSON.stringify(map.items.map(i => {
		switch (i.type) {
			case 'tile':
				return [ i.id, i.position, i.dimensions, i.corners, i.shape, i.content.type, i.content.type === 'texture' ? i.content.texture : i.content.type === 'color' ? i.content.color : '' ];
			case 'wall':
				return [ i.id, i.pointA, i.pointB, i.control, i.texture, i.isConcealed, i.drawOpen, i.drawBroken, i.blocksLineOfSight ];
			case 'light':
				return [ i.id, i.position, i.radius, i.color, i.flicker ];
			case 'furniture':
				return [ i.id, i.position, i.dimensions, i.rotation, i.kind, i.color, i.seed, i.blocksLineOfSight ];
			case 'sticker':
				return [ i.id, i.position, i.size, i.rotation, i.kind, i.color, i.seed ];
			default:
				return null;
		}
	}).filter(i => !!i)) + JSON.stringify(otherLights || []) + String(gridHints ?? false);
};

// Keep the backing store under ~16 megapixels, which every browser can allocate
const MAX_PIXELS = 16_000_000;

export const MapCanvas = (props: Props) => {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	// The first paint of a full-size map waits until the rest of the map is on screen, with a spinner meanwhile; later ones (after an edit) don't
	const paintedRef = useRef<boolean>(false);
	const [ painted, setPainted ] = useState<boolean>(false);

	const paintKey = getMapPaintKey(props.map, props.otherLights, props.gridHints);

	const width = (props.boundaries.maxX - props.boundaries.minX + 1) * props.size;
	const height = (props.boundaries.maxY - props.boundaries.minY + 1) * props.size;

	const paint = () => {
		const canvas = canvasRef.current;
		if (!canvas) {
			return;
		}

		let scale = Math.min(window.devicePixelRatio || 1, 2);
		scale = Math.min(scale, Math.sqrt(MAX_PIXELS / Math.max(1, width * height)));
		canvas.width = Math.max(1, Math.floor(width * scale));
		canvas.height = Math.max(1, Math.floor(height * scale));

		const ctx = canvas.getContext('2d');
		if (!ctx) {
			return;
		}
		ctx.setTransform(scale, 0, 0, scale, 0, 0);

		const renderer = new MapCanvasRenderer(ctx, props.map, props.boundaries, props.size, props.display, props.otherLights, props.gridHints ?? false);

		// Flicker only animates in the live map, never in thumbnails, and not if the user prefers reduced motion
		const animate = renderer.hasFlicker && (props.display !== TacticalMapDisplayType.Thumbnail) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (!animate) {
			renderer.render();
			return;
		}

		renderer.prepareFrames();
		renderer.frame(0.001);
		const FRAME_MS = 80;
		const started = performance.now();
		const timer = window.setInterval(() => {
			if (!document.hidden) {
				renderer.frame((performance.now() - started) / 1000);
			}
		}, FRAME_MS);
		return () => window.clearInterval(timer);
	};

	useEffect(() => {
		// Thumbnails are small enough to paint straight away
		if (props.display === TacticalMapDisplayType.Thumbnail) {
			return paint();
		}

		// A frame to put the rest of the map on screen, then paint once that frame is shown.
		// The first time, a spinner shows meanwhile; after that (zooming, or an edit), the last picture is shown, stretched to the new size, for that frame
		let stop: (() => void) | undefined = undefined;
		let timer = 0;
		const frame = window.requestAnimationFrame(() => {
			timer = window.setTimeout(() => {
				stop = paint();
				if (!paintedRef.current) {
					paintedRef.current = true;
					setPainted(true);
				}
			}, 0);
		});
		return () => {
			window.cancelAnimationFrame(frame);
			window.clearTimeout(timer);
			stop?.();
		};
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ paintKey, props.boundaries.minX, props.boundaries.minY, props.boundaries.maxX, props.boundaries.maxY, props.size, props.display ]);

	return (
		<>
			<canvas
				ref={canvasRef}
				className='map-canvas'
				style={{ width: width + 'px', height: height + 'px' }}
			/>
			{
				!painted && (props.display !== TacticalMapDisplayType.Thumbnail) ?
					<div className='map-canvas-loading' style={{ width: width + 'px', height: height + 'px' }}>
						<Spin size='large' />
					</div>
					: null
			}
		</>
	);
};
