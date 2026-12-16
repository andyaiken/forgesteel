import { MapTile, MapTileShape } from '@/models/tactical-map';
import { MouseEvent, PointerEvent, useRef, useState } from 'react';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { MapItemStyle } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';
import { NotesPopover } from '@/components/panels/elements/tactical-map-panel/notes-popover/notes-popover';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { TacticalMapLogic } from '@/logic/tactical-map-logic';
import { Utils } from '@/utils/utils';
import { useGridDrag } from '@/hooks/use-grid-drag';

import './map-tile.scss';

interface Props {
	tile: MapTile;
	display: TacticalMapDisplayType;
	selectable: boolean;
	selected: boolean;
	style: MapItemStyle;
	squareSize: number;
	moveTile: (dx: number, dy: number) => void;
	selectTile: (tile: MapTile) => void;
	updateTile: (tile: MapTile) => void;
}

export const MapTilePanel = (props: Props) => {
	const drag = useGridDrag(props.selected && props.selectable, props.squareSize, props.moveTile);

	const getContent = () => {
		switch (props.tile.content.type) {
			case 'texture':
				return (
					// Textured and colour floors are painted by the map canvas
					<div
						className='tile-content painted'
						style={{
							borderRadius: props.style.borderRadius
						}}
					/>
				);
			case 'color':
				return (
					<div
						className='tile-content painted'
						style={{
							borderRadius: props.style.borderRadius
						}}
					/>
				);
			case 'image':
				return (
					<img
						className='tile-content'
						style={{
							borderRadius: props.style.borderRadius
						}}
						src={props.tile.content.imageData || undefined}
					/>
				);
			case 'video':
				return (
					<video
						className='tile-content'
						style={{
							borderRadius: props.style.borderRadius
						}}
						src={props.tile.content.videoData || undefined}
						autoPlay={true}
						controls={false}
						loop={true}
						muted={true}
					/>
				);
			case 'link':
				return (
					props.tile.content.isVideo ?
						<video
							className='tile-content'
							style={{
								borderRadius: props.style.borderRadius
							}}
							src={props.tile.content.url || undefined}
							autoPlay={true}
							controls={false}
							loop={true}
							muted={true}
						/>
						:
						<img
							className='tile-content'
							style={{
								borderRadius: props.style.borderRadius
							}}
							src={props.tile.content.url || undefined}
						/>
				);
		}
	};

	let className = 'map-tile-panel ' + props.display;
	if (props.selectable) {
		className += ' selectable';
	}
	if (props.selected) {
		className += ' selected';
	}

	return (
		<ErrorBoundary>
			<NotesPopover notes={props.tile.notes}>
				<div
					className={className}
					style={{ ...props.style, ...drag.style }}
					{...drag.handlers}
					onClick={e => {
						if (props.selectable) {
							e.stopPropagation();
							props.selectTile(props.tile);
						}
					}}
				>
					{getContent()}
					{
						props.selected && props.selectable && ((props.tile.content.type === 'texture') || (props.tile.content.type === 'color')) && (props.tile.shape || (props.tile.corners === 'square')) ?
							<TileShapeHandles tile={props.tile} squareSize={props.squareSize} updateTile={props.updateTile} />
							: null
					}
				</div>
			</NotesPopover>
		</ErrorBoundary>
	);
};

interface HandlesProps {
	tile: MapTile;
	squareSize: number;
	updateTile: (tile: MapTile) => void;
}

type Point = { x: number, y: number };

// The shape of a tile (in squares from its top left corner), or its rectangle's corners for a plain tile
const getShape = (tile: MapTile): MapTileShape => {
	return tile.shape ?? {
		points: [
			{ x: 0, y: 0 },
			{ x: tile.dimensions.width, y: 0 },
			{ x: tile.dimensions.width, y: tile.dimensions.height },
			{ x: 0, y: tile.dimensions.height }
		]
	};
};

const snap = (v: number) => Math.round(v * 2) / 2;

// The point halfway along the side that ends at point n: on the curve, for a curved side
const getSideMiddle = (shape: MapTileShape, n: number): Point => {
	const a = shape.points[(n + shape.points.length - 1) % shape.points.length];
	const b = shape.points[n];
	const c = b.control ?? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
	return { x: (a.x + (2 * c.x) + b.x) / 4, y: (a.y + (2 * c.y) + b.y) / 4 };
};

/**
 * A shape with one of its corners moved to a point, or one of its sides bent so its middle passes through the point.
 * Corners and bends snap to half squares; a side bent back into line is straight again.
 */
const reshape = (original: MapTileShape, kind: 'corner' | 'side', index: number, to: Point): MapTileShape => {
	const points = original.points.map(p => ({ ...p }));
	if (kind === 'corner') {
		points[index] = { ...points[index], x: snap(to.x), y: snap(to.y) };
	} else {
		const a = points[(index + points.length - 1) % points.length];
		const b = points[index];
		const control = { x: snap((2 * to.x) - ((a.x + b.x) / 2)), y: snap((2 * to.y) - ((a.y + b.y) / 2)) };
		const straight = Math.abs(((b.x - a.x) * (control.y - a.y)) - ((b.y - a.y) * (control.x - a.x))) < 0.0001;
		points[index] = straight ? { x: b.x, y: b.y } : { ...b, control: control };
	}
	return { points: points };
};

/**
 * Handles for reshaping a selected floor: a square one on each corner, to move it, and a round one halfway along each side,
 * to bend it. Double-clicking a corner takes it away; double-clicking the middle of a straight side adds a corner there,
 * and of a curved side straightens it. Corners and bends snap to half squares.
 */
const TileShapeHandles = (props: HandlesProps) => {
	// What's being dragged, kept in a ref as well as state so a quick drag's first move doesn't miss it
	type Drag = { kind: 'corner' | 'side', index: number, startX: number, startY: number, from: Point, shape: MapTileShape };
	const [ dragging, setDraggingState ] = useState<Drag | null>(null);
	const dragRef = useRef<Drag | null>(null);
	const setDragging = (value: Drag | null) => {
		dragRef.current = value;
		setDraggingState(value);
	};
	const shape = dragging?.shape ?? getShape(props.tile);
	const px = (p: Point) => ({ x: p.x * props.squareSize, y: p.y * props.squareSize });

	// Saves a new shape, refitting the tile's rectangle round it
	const save = (value: MapTileShape) => {
		const outline = {
			points: value.points.map(p => ({
				x: p.x + props.tile.position.x,
				y: p.y + props.tile.position.y,
				...(p.control ? { control: { x: p.control.x + props.tile.position.x, y: p.control.y + props.tile.position.y } } : {})
			}))
		};
		if (TacticalMapLogic.isValidOutline(outline)) {
			const copy = Utils.copy(props.tile);
			TacticalMapLogic.setTileOutline(copy, outline);
			props.updateTile(copy);
		}
	};

	const getHandlers = (kind: 'corner' | 'side', index: number, at: Point) => ({
		onClick: (e: MouseEvent) => e.stopPropagation(),
		onPointerDown: (e: PointerEvent) => {
			e.stopPropagation();
			e.currentTarget.setPointerCapture(e.pointerId);
			setDragging({ kind: kind, index: index, startX: e.clientX, startY: e.clientY, from: at, shape: getShape(props.tile) });
		},
		onPointerMove: (e: PointerEvent) => {
			const dragging = dragRef.current;
			if (dragging) {
				const to = { x: dragging.from.x + ((e.clientX - dragging.startX) / props.squareSize), y: dragging.from.y + ((e.clientY - dragging.startY) / props.squareSize) };
				const original = getShape(props.tile);
				setDragging({ ...dragging, shape: reshape(original, dragging.kind, dragging.index, to) });
			}
		},
		onPointerUp: (e: PointerEvent) => {
			e.stopPropagation();
			const dragging = dragRef.current;
			if (dragging && (JSON.stringify(dragging.shape) !== JSON.stringify(getShape(props.tile)))) {
				save(dragging.shape);
			}
			setDragging(null);
		},
		onPointerCancel: () => setDragging(null),
		onDoubleClick: (e: MouseEvent) => {
			e.stopPropagation();
			const current = getShape(props.tile);
			const points = current.points.map(p => ({ ...p }));
			if (kind === 'corner') {
				if (points.length > 3) {
					// The side after the corner taken away now starts from the corner before it; it keeps its bend
					points.splice(index, 1);
					save({ points: points });
				}
			} else if (points[index].control) {
				points[index] = { x: points[index].x, y: points[index].y };
				save({ points: points });
			} else {
				const middle = getSideMiddle(current, index);
				points.splice(index, 0, { x: snap(middle.x), y: snap(middle.y) });
				save({ points: points });
			}
		}
	});

	const d = shape.points
		.map((p, n) => {
			const at = px(p);
			if (n === 0) {
				return `M ${at.x} ${at.y}`;
			}
			if (p.control) {
				const c = px(p.control);
				return `Q ${c.x} ${c.y} ${at.x} ${at.y}`;
			}
			return `L ${at.x} ${at.y}`;
		})
		.join(' ')
		+ (shape.points[0].control ? ` Q ${px(shape.points[0].control).x} ${px(shape.points[0].control).y} ${px(shape.points[0]).x} ${px(shape.points[0]).y}` : '')
		+ ' Z';

	const size = Math.max(10, props.squareSize / 4);
	return (
		<svg className='tile-shape-handles'>
			<path className={dragging ? 'tile-shape-outline dragging' : 'tile-shape-outline'} d={d} />
			{
				shape.points.map((p, n) => {
					const middle = getSideMiddle(shape, n);
					const at = px(middle);
					return (
						<circle
							key={'side ' + n}
							className={p.control ? 'tile-shape-handle side curved' : 'tile-shape-handle side'}
							cx={at.x}
							cy={at.y}
							r={size / 2.5}
							{...getHandlers('side', n, middle)}
						/>
					);
				})
			}
			{
				shape.points.map((p, n) => {
					const at = px(p);
					return (
						<rect
							key={'corner ' + n}
							className='tile-shape-handle corner'
							x={at.x - (size / 2)}
							y={at.y - (size / 2)}
							width={size}
							height={size}
							{...getHandlers('corner', n, p)}
						/>
					);
				})
			}
		</svg>
	);
};
