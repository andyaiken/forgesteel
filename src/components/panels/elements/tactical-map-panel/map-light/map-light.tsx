import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { MapItemStyle } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';
import { MapLight } from '@/models/tactical-map';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { useGridDrag } from '@/hooks/use-grid-drag';

import './map-light.scss';

interface Props {
	light: MapLight;
	display: TacticalMapDisplayType;
	selectable: boolean;
	selected: boolean;
	style: MapItemStyle;
	squareSize: number;
	moveLight: (dx: number, dy: number) => void;
	selectLight: (light: MapLight) => void;
}

export const MapLightPanel = (props: Props) => {
	const drag = useGridDrag(props.selected && props.selectable, props.squareSize, props.moveLight);

	let className = 'map-light-panel ' + props.display;
	if (props.selectable) {
		className += ' selectable';
	}
	if (props.selected) {
		className += ' selected';
	}

	return (
		<ErrorBoundary>
			<div
				className={className}
				style={{ ...props.style, ...drag.style }}
				{...drag.handlers}
				onClick={e => {
					if (props.selectable) {
						e.stopPropagation();
						props.selectLight(props.light);
					}
				}}
			>
				<div className='light-content' style={{ backgroundColor: `#${props.light.color.substring(0, 6)}` }} />
			</div>
		</ErrorBoundary>
	);
};
