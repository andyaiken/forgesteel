import { DownCircleFilled, UpCircleFilled } from '@ant-design/icons';
import { RollModifierType } from '@/enums/roll-modifier-type';

import './roll-modifier-marker.scss';

interface Props {
	modifier: RollModifierType;
}

// antd has no double chevron that points up or down, so this is drawn to match its UpCircleFilled: a disc with two chevrons cut out of it
const DoubleChevron = (props: { direction: 'up' | 'down' }) => (
	<svg viewBox='0 0 24 24' aria-hidden={true} focusable={false}>
		<path
			fillRule='evenodd'
			transform={props.direction === 'down' ? 'rotate(180 12 12)' : undefined}
			d='M12 1a11 11 0 1 0 0 22a11 11 0 1 0 0-22zM6.5 11.5L12 6l5.5 5.5L16 13l-4-4l-4 4zM6.5 17L12 11.5L17.5 17L16 18.5l-4-4l-4 4z'
		/>
	</svg>
);

export const RollModifierMarker = (props: Props) => {
	let className = '';
	let content = null;
	switch (props.modifier) {
		case RollModifierType.Edge:
			className = 'edge';
			content = (
				<UpCircleFilled />
			);
			break;
		case RollModifierType.DoubleEdge:
			className = 'edge';
			content = (
				<DoubleChevron direction='up' />
			);
			break;
		case RollModifierType.Bane:
			className = 'bane';
			content = (
				<DownCircleFilled />
			);
			break;
		case RollModifierType.DoubleBane:
			className = 'bane';
			content = (
				<DoubleChevron direction='down' />
			);
			break;
	}

	return (
		<span className='roll-modifier-marker'>
			<span className={className} title={props.modifier}>
				{content}
			</span>
		</span>
	);
};
