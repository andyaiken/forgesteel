import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { MapItemStyle } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';
import { MapWall } from '@/models/tactical-map';
import { Markdown } from '@/components/controls/markdown/markdown';
import { Popover } from 'antd';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';

import './map-wall.scss';

interface Props {
	wall: MapWall;
	display: TacticalMapDisplayType;
	selectable: boolean;
	selected: boolean;
	style: MapItemStyle;
	selectWall: (wall: MapWall) => void;
	updateWall: (wall: MapWall) => void;
}

export const MapWallPanel = (props: Props) => {
	let className = 'map-wall-panel ' + props.display;
	if (props.selectable) {
		className += ' selectable';
	}
	if (props.selected) {
		className += ' selected';
	}

	return (
		<ErrorBoundary>
			<Popover content={props.wall.notes ? <Markdown text={props.wall.notes} /> : null}>
				<div
					className={className}
					style={props.style}
					onClick={e => {
						if (props.selectable) {
							e.stopPropagation();
							props.selectWall(props.wall);
						}
					}}
				/>
			</Popover>
		</ErrorBoundary>
	);
};
