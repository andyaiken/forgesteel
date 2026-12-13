import { MapFurnitureKind, MapItem, MapStickerKind, MapTexture, MapWallTexture } from '@/models/tactical-map';
import { useEffect, useRef } from 'react';
import { FactoryLogic } from '@/logic/factory-logic';
import { MapCanvasRenderer } from '@/components/panels/elements/tactical-map-panel/map-canvas/map-canvas-renderer';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';

export type MapArtCategory = 'floor' | 'wall' | 'furniture' | 'sticker';

interface Props {
	category: MapArtCategory;
	value: string;
	width?: number;
}

// Draws one floor, wall, furniture piece or sticker with the map renderer itself, so the preview always matches the map;
// walls, furniture and stickers are drawn on their own, with nothing beneath them
export const MapArtPreview = (props: Props) => {
	const ref = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const canvas = ref.current;
		const ctx = canvas?.getContext('2d');
		if (!canvas || !ctx) {
			return;
		}

		const floor = (texture: MapTexture, width: number, height: number) => {
			const tile = FactoryLogic.createMapTile();
			tile.position = { x: 0, y: 0, z: 0 };
			tile.dimensions = { width: width, height: height, depth: 1 };
			tile.content = { type: 'texture', texture: texture };
			return tile;
		};

		const items: MapItem[] = [];
		// A piece with an odd number of squares to spare is nudged half a square, so it sits in the middle
		const nudge = { x: 0, y: 0 };
		let cols = 3;
		let rows = 2;
		switch (props.category) {
			case 'floor':
				items.push(floor(props.value as MapTexture, cols, rows));
				break;
			case 'wall': {
				const wall = FactoryLogic.createMapWall();
				wall.pointA = { x: 0, y: 1, z: 0 };
				wall.pointB = { x: cols, y: 1, z: 0 };
				wall.texture = props.value as MapWallTexture;
				items.push(wall);
				break;
			}
			case 'furniture': {
				const piece = FactoryLogic.createMapFurniture(props.value as MapFurnitureKind);
				const w = piece.dimensions.width;
				const h = piece.dimensions.height;
				// Every preview has the same 3:2 shape; it is scaled up in steps until the piece fits
				const k = Math.max(1, Math.ceil(w / 3), Math.ceil(h / 2));
				cols = 3 * k;
				rows = 2 * k;
				piece.position = { x: Math.floor((cols - w) / 2), y: Math.floor((rows - h) / 2), z: 0 };
				nudge.x = ((cols - w) % 2) / 2;
				nudge.y = ((rows - h) % 2) / 2;
				piece.seed = 7;
				items.push(piece);
				break;
			}
			case 'sticker': {
				const sticker = FactoryLogic.createMapSticker(props.value as MapStickerKind);
				sticker.position = { x: cols / 2, y: rows / 2, z: 0 };
				sticker.size = 1.8;
				sticker.rotation = 0;
				sticker.seed = 7;
				items.push(sticker);
				break;
			}
		}

		const pixelWidth = props.width ?? 150;
		const size = pixelWidth / cols;
		const ratio = window.devicePixelRatio || 1;
		canvas.width = Math.round(pixelWidth * ratio);
		canvas.height = Math.round(size * rows * ratio);
		canvas.style.width = `${pixelWidth}px`;
		canvas.style.height = `${size * rows}px`;

		const bounds = { minX: 0, maxX: cols - 1, minY: 0, maxY: rows - 1, minZ: 0, maxZ: 0 };
		const draw = (target: CanvasRenderingContext2D, layer: MapItem[]) => {
			target.setTransform(ratio, 0, 0, ratio, 0, 0);
			const map = FactoryLogic.createTacticalMap();
			map.items = layer;
			new MapCanvasRenderer(target, map, bounds, size, TacticalMapDisplayType.DirectorView).render();
		};

		if (nudge.x || nudge.y) {
			// The renderer works in whole squares, so the piece is drawn elsewhere and copied in half a square across
			ctx.clearRect(0, 0, canvas.width, canvas.height);
			const layer = document.createElement('canvas');
			layer.width = canvas.width;
			layer.height = canvas.height;
			const layerCtx = layer.getContext('2d');
			if (layerCtx) {
				draw(layerCtx, items);
				ctx.setTransform(1, 0, 0, 1, 0, 0);
				ctx.drawImage(layer, nudge.x * size * ratio, nudge.y * size * ratio);
			}
		} else {
			draw(ctx, items);
		}
	}, [ props.category, props.value, props.width ]);

	return <canvas ref={ref} className='map-art-preview' />;
};
