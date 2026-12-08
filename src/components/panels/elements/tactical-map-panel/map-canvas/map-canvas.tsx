import { MapBoundaries, TacticalMap } from '@/models/tactical-map';
import { useEffect, useRef } from 'react';
import { MapCanvasRenderer } from '@/components/panels/elements/tactical-map-panel/map-canvas/map-canvas-renderer';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';

import './map-canvas.scss';

interface Props {
	map: TacticalMap;
	boundaries: MapBoundaries;
	size: number;
	display: TacticalMapDisplayType;
}

// Keep the backing store under ~16 megapixels, which every browser can allocate
const MAX_PIXELS = 16_000_000;

export const MapCanvas = (props: Props) => {
	const canvasRef = useRef<HTMLCanvasElement>(null);

	// Only tiles, walls and lights are painted here, so moving a mini or editing an overlay shouldn't
	// trigger a full repaint. Image and video data is left out of the key: it can be huge and isn't painted
	const paintKey = JSON.stringify(props.map.items.map(i => {
		switch (i.type) {
			case 'tile':
				return [ i.id, i.position, i.dimensions, i.corners, i.content.type, i.content.type === 'texture' ? i.content.texture : i.content.type === 'color' ? i.content.color : '' ];
			case 'wall':
				return [ i.id, i.pointA, i.pointB, i.texture, i.isOpenable, i.isConcealed, i.blocksLineOfSight ];
			case 'light':
				return [ i.id, i.position, i.radius, i.color ];
			default:
				return null;
		}
	}).filter(i => !!i));

	const width = (props.boundaries.maxX - props.boundaries.minX + 1) * props.size;
	const height = (props.boundaries.maxY - props.boundaries.minY + 1) * props.size;

	useEffect(() => {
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

		new MapCanvasRenderer(ctx, props.map, props.boundaries, props.size, props.display).render();
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ paintKey, props.boundaries.minX, props.boundaries.minY, props.boundaries.maxX, props.boundaries.maxY, props.size, props.display ]);

	return (
		<canvas
			ref={canvasRef}
			className='map-canvas'
			style={{ width: width + 'px', height: height + 'px' }}
		/>
	);
};
