import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { MapFurniture } from '@/models/tactical-map';
import { MapItemStyle } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';
import { Markdown } from '@/components/controls/markdown/markdown';
import { Popover } from 'antd';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { useGridDrag } from '@/hooks/use-grid-drag';

import './map-furniture.scss';

interface Props {
	furniture: MapFurniture;
	display: TacticalMapDisplayType;
	selectable: boolean;
	selected: boolean;
	style: MapItemStyle;
	squareSize: number;
	moveFurniture: (dx: number, dy: number) => void;
	selectFurniture: (furniture: MapFurniture) => void;
}

// The furniture itself is painted on the map canvas; this is just the clickable overlay
export const MapFurniturePanel = (props: Props) => {
	const drag = useGridDrag(props.selected && props.selectable, props.squareSize, props.moveFurniture);

	let className = 'map-furniture-panel ' + props.display;
	if (props.selectable) {
		className += ' selectable';
	}
	if (props.selected) {
		className += ' selected';
	}

	return (
		<ErrorBoundary>
			<Popover content={props.furniture.notes ? <Markdown text={props.furniture.notes} /> : null}>
				<div
					className={className}
					style={{ ...props.style, ...drag.style }}
					{...drag.handlers}
					onClick={e => {
						if (props.selectable) {
							e.stopPropagation();
							props.selectFurniture(props.furniture);
						}
					}}
				/>
			</Popover>
		</ErrorBoundary>
	);
};
