import { ArrowUpOutlined, VerticalAlignBottomOutlined, VerticalAlignTopOutlined } from '@ant-design/icons';

import './radial.scss';

interface Props {
	// free is whether Shift was held: a free move doesn't count towards a mini's movement
	onChange: (dx: number, dy: number, dz: number, free: boolean) => void;
	// With these, a level adjuster sits beside the pad: each arrow also moves up (+1) or down (-1) a level, and the centre moves straight up or down
	// The adjuster is left where it's set, so a climb can go on for several squares
	dz?: number;
	onChangeDZ?: (value: number) => void;
}

export const Radial = (props: Props) => {
	const dz = props.onChangeDZ ? (props.dz ?? 0) : 0;

	const getCentre = () => {
		if (dz === 0) {
			return <div className='cell empty' />;
		}

		return (
			<div className='cell' title={dz > 0 ? 'Straight up' : 'Straight down'} onClick={e => props.onChange(0, 0, dz, e.shiftKey)}>
				{dz > 0 ? <VerticalAlignTopOutlined /> : <VerticalAlignBottomOutlined />}
			</div>
		);
	};

	return (
		<div className='radial'>
			<div className='pad'>
				<div className='row'>
					<div className='cell diagonal' onClick={e => props.onChange(-1, -1, dz, e.shiftKey)}><ArrowUpOutlined rotate={-45} /></div>
					<div className='cell' onClick={e => props.onChange(0, -1, dz, e.shiftKey)}><ArrowUpOutlined /></div>
					<div className='cell diagonal' onClick={e => props.onChange(1, -1, dz, e.shiftKey)}><ArrowUpOutlined rotate={45} /></div>
				</div>
				<div className='row'>
					<div className='cell' onClick={e => props.onChange(-1, 0, dz, e.shiftKey)}><ArrowUpOutlined rotate={-90} /></div>
					{getCentre()}
					<div className='cell' onClick={e => props.onChange(1, 0, dz, e.shiftKey)}><ArrowUpOutlined rotate={90} /></div>
				</div>
				<div className='row'>
					<div className='cell diagonal' onClick={e => props.onChange(-1, 1, dz, e.shiftKey)}><ArrowUpOutlined rotate={-135} /></div>
					<div className='cell' onClick={e => props.onChange(0, 1, dz, e.shiftKey)}><ArrowUpOutlined rotate={180} /></div>
					<div className='cell diagonal' onClick={e => props.onChange(1, 1, dz, e.shiftKey)}><ArrowUpOutlined rotate={135} /></div>
				</div>
			</div>
			{
				props.onChangeDZ ?
					<div className='levels'>
						{
							[ 1, 0, -1 ].map(value => (
								<div
									key={value}
									className={value === dz ? 'level selected' : 'level'}
									title={value > 0 ? 'Move up a level' : value < 0 ? 'Move down a level' : 'Stay on this level'}
									onClick={() => props.onChangeDZ!(value)}
								>
									{value > 0 ? '+1' : value < 0 ? '−1' : '0'}
								</div>
							))
						}
					</div>
					: null
			}
		</div>
	);
};
