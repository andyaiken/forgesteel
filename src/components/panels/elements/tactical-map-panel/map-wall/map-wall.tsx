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
