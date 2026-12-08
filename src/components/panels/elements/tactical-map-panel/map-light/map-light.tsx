import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { MapItemStyle } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';
import { MapLight } from '@/models/tactical-map';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';

import './map-light.scss';

interface Props {
	light: MapLight;
	display: TacticalMapDisplayType;
	selectable: boolean;
	selected: boolean;
	style: MapItemStyle;
	selectLight: (light: MapLight) => void;
}

export const MapLightPanel = (props: Props) => {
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
				style={props.style}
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
