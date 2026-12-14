import { HeaderTag, HeaderText } from '@/components/controls/header-text/header-text';
import { Sourcebook, SourcebookElementKind } from '@/models/sourcebook';
import { Adventure } from '@/models/adventure';
import { AdventureLogic } from '@/logic/adventure-logic';
import { Divider } from 'antd';
import { Element } from '@/models/element';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { Markdown } from '@/components/controls/markdown/markdown';
import { PanelMode } from '@/enums/panel-mode';
import { Plot } from '@/models/plot';
import { PlotGraphPanel } from '@/components/panels/plot-graph/plot-graph-panel';
import { PlotPanel } from '@/components/panels/elements/plot-panel/plot-panel';
import { SheetFormatter } from '@/logic/classic-sheet/sheet-formatter';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { SourcebookType } from '@/enums/sourcebook-type';
import { useState } from 'react';

import './adventure-panel.scss';

interface Props {
	adventure: Adventure;
	sourcebooks: Sourcebook[];
	mode?: PanelMode;
	// Set when this is shown inside a preview, where nothing may lead away from the page (see PlotPanel)
	preview?: boolean;
	onStart?: (kind: SourcebookElementKind, element: Element, party: string) => void;
}

export const AdventurePanel = (props: Props) => {
	const [ currentPlot, setCurrentPlot ] = useState<Plot>(props.adventure.plot);
	const [ selectedPlot, setSelectedPlot ] = useState<Plot | null>(null);

	// Following a link can lead out of the plot on show: the links of the plot itself go to the points alongside it,
	// one level up. So show whichever plot holds the point that was picked
	const followLink = (plot: Plot) => {
		const parentPlot = AdventureLogic.getPlotPointParent(props.adventure.plot, plot.id);
		if (parentPlot) {
			setCurrentPlot(parentPlot);
		}
		setSelectedPlot(plot);
	};

	const getPreview = () => {
		if (selectedPlot) {
			return (
				<PlotPanel
					plot={selectedPlot}
					adventure={props.adventure}
					sourcebooks={props.sourcebooks}
					mode={PanelMode.Full}
					preview={props.preview}
					onSelect={followLink}
					onStart={props.onStart}
				/>
			);
		}

		if (currentPlot !== props.adventure.plot) {
			return (
				<PlotPanel
					plot={currentPlot}
					adventure={props.adventure}
					sourcebooks={props.sourcebooks}
					mode={PanelMode.Full}
					preview={props.preview}
					onSelect={followLink}
					onStart={props.onStart}
				/>
			);
		}

		return (
			<div className='adventure-preview'>
				<Markdown text={props.adventure.description} />
				{props.adventure.description ? <Divider /> : null}
				<div className='ds-text'>
					A <b>DRAW STEEL</b> adventure for <b>{props.adventure.party.count} heroes of level {props.adventure.party.level}</b>, containing <b>{AdventureLogic.getVictories(props.adventure, props.sourcebooks)} victories</b>.
				</div>
				{props.adventure.introduction.length > 0 ? <Divider /> : null}
				{
					props.adventure.introduction.map(section => (
						<div key={section.id}>
							<HeaderText>{section.name}</HeaderText>
							{
								section.description ?
									<Markdown text={section.description} />
									:
									<div className='ds-text dimmed-text'>No details</div>
							}
						</div>
					))
				}
			</div>
		);
	};

	const tags: HeaderTag[] = [];
	if (props.sourcebooks.length > 0) {
		const sourcebook = SourcebookLogic.getAdventureSourcebook(props.sourcebooks, props.adventure);
		if (sourcebook && (sourcebook.type !== SourcebookType.Official)) {
			tags.push({ label: sourcebook.type, title: sourcebook.name });
		}
	}

	if (props.mode !== PanelMode.Full) {
		return (
			<div className='adventure-panel compact'>
				<HeaderText level={1} tags={tags}>
					{props.adventure.name || 'Unnamed Adventure'}
				</HeaderText>
				<Markdown text={props.adventure.description} />
			</div>
		);
	}

	return (
		<ErrorBoundary>
			<div className='adventure-panel' id={SheetFormatter.getPageId('adventure', props.adventure.id)}>
				<div className='plot-workspace'>
					<PlotGraphPanel
						label={currentPlot === props.adventure.plot ? props.adventure.name || 'Unnamed Adventure' : currentPlot.name || 'Unnamed Plot Point'}
						tags={tags}
						plot={currentPlot}
						adventure={props.adventure}
						selectedPlot={selectedPlot || undefined}
						onSelect={setSelectedPlot}
						onOpen={plot => {
							setSelectedPlot(null);
							setCurrentPlot(plot);
						}}
					/>
				</div>
				{getPreview()}
			</div>
		</ErrorBoundary>
	);
};
