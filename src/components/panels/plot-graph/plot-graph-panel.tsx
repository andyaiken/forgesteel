import { Button, Flex } from 'antd';
import { HeaderTag, HeaderText } from '@/components/controls/header-text/header-text';
import { LoginOutlined, LogoutOutlined, PartitionOutlined } from '@ant-design/icons';
import { Adventure } from '@/models/adventure';
import { AdventureLogic } from '@/logic/adventure-logic';
import { Empty } from '@/components/controls/empty/empty';
import { Plot } from '@/models/plot';
import { PlotGraphLogic } from '@/logic/plot-graph-logic';
import { ReactNode } from 'react';

import './plot-graph-panel.scss';

interface Props {
	label: string;
	tags: HeaderTag[];
	plot: Plot;
	adventure: Adventure;
	selectedPlot?: Plot;
	onSelect?: (plot: Plot | null) => void;
	onOpen?: (plot: Plot) => void;
	onCreate?: () => void;
}

export const PlotGraphPanel = (props: Props) => {
	const openPlotPoint = (plot: Plot) => {
		if (props.onOpen) {
			props.onOpen(plot);
		}
	};

	const selectPlotPoint = (plot: Plot | null) => {
		if (props.onSelect) {
			props.onSelect(plot);
		}
	};

	const parentPlot = AdventureLogic.getPlotPointParent(props.adventure.plot, props.plot.id);

	const layout = PlotGraphLogic.getLayout(props.plot);
	const totalHeight = layout.height + 'px';

	const plots: ReactNode[] = [];
	const links: ReactNode[] = [];
	const linkLabels: ReactNode[] = [];
	props.plot.plots.forEach(plot => {
		const position = layout.boxes[plot.id];
		let className = 'plot-box';
		if (plot === props.selectedPlot) {
			className += ' selected';
		} else if (props.onSelect) {
			className += ' selectable';
		}

		plots.push(
			<foreignObject
				key={plot.id}
				className='plot-box-container'
				x={position.x + '%'}
				y={position.y}
				width={position.width + '%'}
				height={position.height}
			>
				<div
					className={className}
					onClick={e => { e.stopPropagation(); selectPlotPoint(plot); }}
					onDoubleClick={e => e.stopPropagation()}
				>
					{plot.plots.length > 0 ? <PartitionOutlined className='subplot-indicator' rotate={90} style={{ fontSize: position.height / 2 }} /> : null}
					<div className='plot-name'>{plot.name || 'Unnamed Plot Point'}</div>
				</div>
			</foreignObject>
		);
	});

	layout.links.forEach(link => {
		// The line is drawn a piece at a time, as a <line> is the only shape that can be placed by percentage
		link.points.slice(1).forEach((point, n) => {
			const previous = link.points[n];
			links.push(
				<line
					key={`from ${link.fromID} to ${link.toID} link ${n}`}
					className='plot-link'
					x1={previous.x + '%'}
					y1={previous.y}
					x2={point.x + '%'}
					y2={point.y}
				/>
			);
		});

		if (link.label) {
			// The label sits halfway along the first piece of the line, in the space below the box the link leaves,
			// and gets as much width as there is on the narrower side of it
			const [ start, end ] = link.points;
			const x = (start.x + end.x) / 2;
			const halfWidth = Math.min(x, 100 - x);

			linkLabels.push(
				<foreignObject
					key={`from ${link.fromID} to ${link.toID} label`}
					className='link-label-container'
					x={(x - halfWidth) + '%'}
					y={start.y}
					width={(halfWidth * 2) + '%'}
					height={end.y - start.y}
				>
					<div className='link-label'>
						{link.label}
					</div>
				</foreignObject>
			);
		}
	});

	const canGoOut = props.onOpen && parentPlot;
	const canGoIn = props.onOpen && props.selectedPlot && ((props.selectedPlot.plots.length > 0) || props.onCreate);

	return (
		<div className='plot-graph-panel' onClick={() => selectPlotPoint(null)} onDoubleClick={props.onCreate}>
			<div className='header-row' onClick={e => e.stopPropagation()}>
				<HeaderText
					level={1}
					style={{ margin: '0' }}
					tags={props.tags}
					extra={
						<Flex gap={5}>
							{canGoOut ? <Button type='text' icon={<LogoutOutlined rotate={210} />} onClick={() => openPlotPoint(parentPlot)} /> : null}
							{canGoIn ? <Button type='text' icon={<LoginOutlined rotate={30} />} onClick={() => openPlotPoint(props.selectedPlot!)} /> : null}
						</Flex>
					}
				>
					{props.label}
				</HeaderText>
			</div>
			{
				props.plot.plots.length > 0 ?
					<svg className='plot-container' style={{ height: totalHeight }}>
						{links}
						{linkLabels}
						{plots}
					</svg>
					:
					<Empty text={props.onCreate ? 'Double-click to add a plot point.' : 'No plot points'} />
			}
		</div>
	);
};
