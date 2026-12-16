import { useRef, useState } from 'react';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { MapItemStyle } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';
import { MapWall } from '@/models/tactical-map';
import { NotesPopover } from '@/components/panels/elements/tactical-map-panel/notes-popover/notes-popover';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { TacticalMapLogic } from '@/logic/tactical-map-logic';
import { useGridDrag } from '@/hooks/use-grid-drag';

import './map-wall.scss';

interface Props {
	wall: MapWall;
	display: TacticalMapDisplayType;
	selectable: boolean;
	selected: boolean;
	style: MapItemStyle;
	squareSize: number;
	moveWall: (dx: number, dy: number) => void;
	selectWall: (wall: MapWall) => void;
	// While destroying walls: clicking one knocks out the square's length of it that was clicked (counted from its top or left end)
	onDestroy?: (index: number) => void;
	updateWall: (wall: MapWall) => void;
}

export const MapWallPanel = (props: Props) => {
	const drag = useGridDrag(props.selected && props.selectable, props.squareSize, props.moveWall);

	if (TacticalMapLogic.isSteppedWall(props.wall)) {
		return <CurvedWall {...props} drag={drag} />;
	}

	let className = 'map-wall-panel ' + props.display;
	if (props.selectable) {
		className += ' selectable';
	}
	if (props.selected) {
		className += ' selected';
	}
	if (props.onDestroy) {
		className += ' destroyable';
	}

	return (
		<ErrorBoundary>
			<NotesPopover notes={props.wall.notes}>
				<div
					className={className}
					style={{ ...props.style, ...drag.style }}
					{...drag.handlers}
					onClick={e => {
						if (props.onDestroy) {
							e.stopPropagation();
							const length = TacticalMapLogic.getWallLength(props.wall);
							const rect = e.currentTarget.getBoundingClientRect();
							const fraction = TacticalMapLogic.getWallOrientation(props.wall) === 'vertical' ? (e.clientY - rect.top) / rect.height : (e.clientX - rect.left) / rect.width;
							props.onDestroy(Math.max(0, Math.min(length - 1, Math.floor(fraction * length))));
							return;
						}
						if (props.selectable) {
							e.stopPropagation();
							props.selectWall(props.wall);
						}
					}}
				/>
			</NotesPopover>
		</ErrorBoundary>
	);
};

/**
 * A wall at an angle or curved: its box covers the whole rectangle its ends make, so only the line itself takes clicks.
 * It can't have pieces knocked out of it.
 */
const CurvedWall = (props: Props & { drag: ReturnType<typeof useGridDrag> }) => {
	let className = 'map-wall-panel curved ' + props.display;
	if (props.selectable) {
		className += ' selectable';
	}
	if (props.selected) {
		className += ' selected';
	}

	// While the curve's handle is being dragged, where its control point has got to
	// Kept in a ref as well as state, so a quick drag's first move doesn't miss it
	type Bend = { startX: number, startY: number, from: { x: number, y: number }, to: { x: number, y: number } };
	const [ bending, setBendingState ] = useState<Bend | null>(null);
	const bendRef = useRef<Bend | null>(null);
	const setBending = (value: Bend | null) => {
		bendRef.current = value;
		setBendingState(value);
	};
	const wall = bending ? { ...props.wall, control: bending.to } : props.wall;

	// The box starts a little above and to the left of the wall's top left corner (see getMapItemStyle)
	const margin = props.squareSize / 12;
	const left = Math.min(wall.pointA.x, wall.pointB.x);
	const top = Math.min(wall.pointA.y, wall.pointB.y);
	const toBox = (p: { x: number, y: number }) => ({ x: ((p.x - left) * props.squareSize) + margin, y: ((p.y - top) * props.squareSize) + margin });
	const d = TacticalMapLogic.getWallPath(wall)
		.map((p, n) => `${n === 0 ? 'M' : 'L'} ${toBox(p).x} ${toBox(p).y}`)
		.join(' ');

	// A selected curve has a handle at its control point, which can be dragged to change how it bends
	const getHandle = () => {
		if (!props.selected || !props.selectable || !wall.control) {
			return null;
		}
		const a = toBox(wall.pointA);
		const b = toBox(wall.pointB);
		const c = toBox(wall.control);
		return (
			<>
				<polyline className='curve-guide' points={`${a.x},${a.y} ${c.x},${c.y} ${b.x},${b.y}`} />
				<circle
					className='curve-handle'
					cx={c.x}
					cy={c.y}
					r={Math.max(6, props.squareSize / 6)}
					onClick={e => e.stopPropagation()}
					onPointerDown={e => {
						e.stopPropagation();
						e.currentTarget.setPointerCapture(e.pointerId);
						setBending({ startX: e.clientX, startY: e.clientY, from: wall.control!, to: wall.control! });
					}}
					onPointerMove={e => {
						const bending = bendRef.current;
						if (bending) {
							const x = bending.from.x + ((e.clientX - bending.startX) / props.squareSize);
							const y = bending.from.y + ((e.clientY - bending.startY) / props.squareSize);
							setBending({ ...bending, to: TacticalMapLogic.snapWallControl(props.wall, x, y) });
						}
					}}
					onPointerUp={e => {
						e.stopPropagation();
						const bending = bendRef.current;
						if (bending && ((bending.to.x !== bending.from.x) || (bending.to.y !== bending.from.y))) {
							props.updateWall({ ...props.wall, control: bending.to });
						}
						setBending(null);
					}}
					onPointerCancel={() => setBending(null)}
				/>
			</>
		);
	};

	return (
		<ErrorBoundary>
			<div className={className} style={{ ...props.style, ...props.drag.style }}>
				<NotesPopover notes={props.wall.notes}>
					<svg className='curved-wall-line'>
						<path
							d={d}
							strokeWidth={Math.max(8, props.squareSize * 0.3)}
							{...props.drag.handlers}
							onClick={e => {
								if (props.selectable) {
									e.stopPropagation();
									props.selectWall(props.wall);
								}
							}}
						/>
						{getHandle()}
					</svg>
				</NotesPopover>
			</div>
		</ErrorBoundary>
	);
};
