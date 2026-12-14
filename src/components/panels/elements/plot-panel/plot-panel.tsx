import { Alert, Button, Drawer, Flex, Space } from 'antd';
import { EditOutlined, InfoCircleOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { Plot, PlotContent, PlotContentReference } from '@/models/plot';
import { Sourcebook, SourcebookElementKind } from '@/models/sourcebook';
import { Adventure } from '@/models/adventure';
import { AdventureLogic } from '@/logic/adventure-logic';
import { Element } from '@/models/element';
import { ElementModal } from '@/components/modals/element/element-modal';
import { Empty } from '@/components/controls/empty/empty';
import { EncounterPanel } from '@/components/panels/elements/encounter-panel/encounter-panel';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { FormatLogic } from '@/logic/format-logic';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Markdown } from '@/components/controls/markdown/markdown';
import { MontagePanel } from '@/components/panels/elements/montage-panel/montage-panel';
import { NegotiationPanel } from '@/components/panels/elements/negotiation-panel/negotiation-panel';
import { PanelMode } from '@/enums/panel-mode';
import { PowerRollPanel } from '@/components/panels/power-roll/power-roll-panel';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { TacticalMapPanel } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';
import { useNavigation } from '@/hooks/use-navigation';
import { useState } from 'react';

import './plot-panel.scss';

interface PlotPanelProps {
	plot: Plot;
	adventure: Adventure;
	sourcebooks: Sourcebook[];
	mode?: PanelMode;
	// A preview shows the plot point as it will read, inside the page that's editing it. Nothing in a preview
	// leads away from that page, as leaving would lose whatever hasn't been saved
	preview?: boolean;
	onSelect: (plot: Plot) => void;
	onStart?: (kind: SourcebookElementKind, element: Element, party: string) => void;
}

export const PlotPanel = (props: PlotPanelProps) => {
	const navigation = useNavigation();
	const [ selectedReference, setSelectedReference ] = useState<PlotContentReference | null>(null);

	// A plot point's links lead to the points alongside it, which are held by the plot above it - at any depth
	const parentPlot = AdventureLogic.getPlotPointParent(props.adventure.plot, props.plot.id);

	// What the Info drawer shows. It only opens for something that can still be found
	const selectedElement = selectedReference ? SourcebookLogic.getElement(selectedReference.contentID, props.sourcebooks) : null;

	const getRunButton = (kind: SourcebookElementKind, element: Element) => {
		const onStart = props.onStart;
		if (props.preview || !onStart) {
			return null;
		}

		return (
			<Button title='Run' icon={<PlayCircleOutlined />} onClick={() => onStart(kind, element, '')} />
		);
	};

	const getEditButton = (kind: SourcebookElementKind, element: Element, sourcebook: Sourcebook | undefined) => {
		if (props.preview || !sourcebook) {
			return null;
		}

		return (
			<Button title='Edit' icon={<EditOutlined />} onClick={() => navigation.goToLibraryEdit(kind, sourcebook.id, element.id)} />
		);
	};

	const getActions = (content: PlotContent) => {
		switch (content.contentType) {
			case 'text':
				return null;
			case 'image':
				return null;
			case 'roll':
				return null;
			case 'reference': {
				switch (content.type) {
					case 'encounter': {
						const encounter = SourcebookLogic.getEncounters(props.sourcebooks).find(e => e.id === content.contentID);
						if (encounter) {
							return (
								<Flex vertical={true} gap={5}>
									<Button title='Info' icon={<InfoCircleOutlined />} onClick={() => setSelectedReference(content)} />
									{getRunButton('encounter', encounter)}
									{getEditButton('encounter', encounter, SourcebookLogic.getEncounterSourcebook(props.sourcebooks, encounter))}
								</Flex>
							);
						}
						break;
					}
					case 'montage': {
						const montage = SourcebookLogic.getMontages(props.sourcebooks).find(m => m.id === content.contentID);
						if (montage) {
							return (
								<Flex vertical={true} gap={5}>
									<Button title='Info' icon={<InfoCircleOutlined />} onClick={() => setSelectedReference(content)} />
									{getRunButton('montage', montage)}
									{getEditButton('montage', montage, SourcebookLogic.getMontageSourcebook(props.sourcebooks, montage))}
								</Flex>
							);
						}
						break;
					}
					case 'negotiation': {
						const negotiation = SourcebookLogic.getNegotiations(props.sourcebooks).find(n => n.id === content.contentID);
						if (negotiation) {
							return (
								<Flex vertical={true} gap={5}>
									<Button title='Info' icon={<InfoCircleOutlined />} onClick={() => setSelectedReference(content)} />
									{getRunButton('negotiation', negotiation)}
									{getEditButton('negotiation', negotiation, SourcebookLogic.getNegotiationSourcebook(props.sourcebooks, negotiation))}
								</Flex>
							);
						}
						break;
					}
					case 'tactical-map': {
						const map = SourcebookLogic.getTacticalMaps(props.sourcebooks).find(tm => tm.id === content.contentID);
						// A map has no buttons of its own in a preview, where it can't be run or edited
						if (map && !props.preview) {
							return (
								<Flex vertical={true} gap={5}>
									{getRunButton('tactical-map', map)}
									{getEditButton('tactical-map', map, SourcebookLogic.getTacticalMapSourcebook(props.sourcebooks, map))}
								</Flex>
							);
						}
						break;
					}
					default: {
						// Info is only offered for something that's still there to be shown
						const element = SourcebookLogic.getElement(content.contentID, props.sourcebooks);
						if (element) {
							return (
								<Flex vertical={true} gap={5}>
									<Button title='Info' icon={<InfoCircleOutlined />} onClick={() => setSelectedReference(content)} />
								</Flex>
							);
						}
						break;
					}
				}
				break;
			}
		}

		return null;
	};

	if (props.mode !== PanelMode.Full) {
		return (
			<ErrorBoundary>
				<div className='plot-panel compact'>
					<HeaderText level={1}>{props.plot.name || 'Unnamed Plot Point'}</HeaderText>
					<Markdown text={props.plot.description} />
				</div>
			</ErrorBoundary>
		);
	}

	return (
		<ErrorBoundary>
			<div className='plot-panel'>
				<HeaderText level={1}>{props.plot.name || 'Unnamed Plot Point'}</HeaderText>
				<Markdown text={props.plot.description} />
				{
					props.plot.content.map(c => (
						<div key={c.id} className='plot-content-row'>
							<PlotContentPanel content={c} sourcebooks={props.sourcebooks} preview={props.preview} />
							{getActions(c)}
						</div>
					))
				}
				{!props.plot.description && (props.plot.content.length === 0) ? <Empty text='No details' /> : null}
				{props.plot.links.length > 0 ? <HeaderText>Links</HeaderText> : null}
				<Space orientation='vertical' style={{ width: '100%' }}>
					{
						props.plot.links.map(l => {
							const target = parentPlot ? parentPlot.plots.find(p => p.id === l.plotID) : undefined;
							return (
								<Button key={l.id} block={true} disabled={!target} onClick={() => target && props.onSelect(target)}>
									{FormatLogic.getPlotLinkTitle(l, parentPlot)}
								</Button>
							);
						})
					}
				</Space>
			</div>
			<Drawer open={!!selectedElement} onClose={() => setSelectedReference(null)} closeIcon={null} size={500}>
				{
					selectedReference && selectedElement ?
						<ElementModal
							category={selectedReference.type}
							element={selectedElement}
							sourcebooks={props.sourcebooks}
							preview={props.preview}
							onClose={() => setSelectedReference(null)}
						/>
						: null
				}
			</Drawer>
		</ErrorBoundary>
	);
};

///////////////////////////////////////////////////////////////////////////////

interface PlotContentPanelProps {
	content: PlotContent;
	sourcebooks: Sourcebook[];
	// See PlotPanel: in a preview, nothing leads away from the page
	preview?: boolean;
}

// One piece of what a plot point holds, as it reads: shown in a plot point, and in the read-through of a whole adventure
export const PlotContentPanel = (props: PlotContentPanelProps) => {
	const navigation = useNavigation();

	// Opens an element's own page when its card is clicked
	const getOpen = (kind: SourcebookElementKind, element: Element) => {
		return props.preview ? undefined : () => navigation.goToLibrary(kind, element.id);
	};

	// Something from the Library, as a card glowing in the colour of its kind; clicking it goes to it in the Library
	const getCardClass = (onOpen: (() => void) | undefined, kind?: string) => {
		let className = 'plot-content-card';
		if (kind) {
			className += ` kind-${kind}`;
		}
		if (onOpen) {
			className += ' selectable';
		}
		return className;
	};

	const getContent = (content: PlotContent) => {
		switch (content.contentType) {
			case 'text':
				if (content.format === 'director') {
					return (
						<Alert
							type='info'
							showIcon={true}
							title={content.text}
							style={{ width: '100%' }}
						/>
					);
				}
				return (
					<div className={`content-text ${content.format}`}>
						<Markdown text={content.text} />
					</div>
				);
			case 'image':
				return (
					<div className='content-image'>
						<img className='picture' src={content.data} title={content.title} />
					</div>
				);
			case 'roll':
				return (
					<div className='content-roll'>
						<PowerRollPanel powerRoll={content.roll} />
					</div>
				);
			case 'reference': {
				switch (content.type) {
					case 'encounter': {
						const encounter = SourcebookLogic.getEncounters(props.sourcebooks).find(e => e.id === content.contentID);
						if (encounter) {
							return (
								<div className={getCardClass(getOpen('encounter', encounter), 'encounter')} onClick={getOpen('encounter', encounter)}>
									<EncounterPanel
										encounter={encounter}
										sourcebooks={props.sourcebooks}
									/>
								</div>
							);
						}
						break;
					}
					case 'montage': {
						const montage = SourcebookLogic.getMontages(props.sourcebooks).find(m => m.id === content.contentID);
						if (montage) {
							return (
								<div className={getCardClass(getOpen('montage', montage), 'montage')} onClick={getOpen('montage', montage)}>
									<MontagePanel
										montage={montage}
										sourcebooks={props.sourcebooks}
									/>
								</div>
							);
						}
						break;
					}
					case 'negotiation': {
						const negotiation = SourcebookLogic.getNegotiations(props.sourcebooks).find(n => n.id === content.contentID);
						if (negotiation) {
							return (
								<div className={getCardClass(getOpen('negotiation', negotiation), 'negotiation')} onClick={getOpen('negotiation', negotiation)}>
									<NegotiationPanel
										negotiation={negotiation}
										sourcebooks={props.sourcebooks}
									/>
								</div>
							);
						}
						break;
					}
					case 'tactical-map': {
						const map = SourcebookLogic.getTacticalMaps(props.sourcebooks).find(tm => tm.id === content.contentID);
						if (map) {
							return (
								<div className={getCardClass(getOpen('tactical-map', map), 'tactical-map')} onClick={getOpen('tactical-map', map)}>
									<HeaderText level={1}>{map.name || 'Unnamed Map'}</HeaderText>
									<div className='tactical-map-container'>
										<TacticalMapPanel
											map={map}
											display={TacticalMapDisplayType.Thumbnail}
											sourcebooks={props.sourcebooks}
										/>
									</div>
								</div>
							);
						}
						break;
					}
					default: {
						const element = SourcebookLogic.getElement(content.contentID, props.sourcebooks);
						if (element) {
							return (
								<div className={getCardClass(getOpen(content.type, element))} onClick={getOpen(content.type, element)}>
									<HeaderText level={1}>{element.name || 'Unnamed Element'}</HeaderText>
									<div className='ds-text'>{element.description}</div>
								</div>
							);
						}
						break;
					}
				}

				// What it was attached to is no longer there. Saying so is better than leaving a gap nobody can account for
				return (
					<Alert type='warning' showIcon={true} title={AdventureLogic.getMissingText(content)} style={{ width: '100%' }} />
				);
			}
		}

		return null;
	};

	return getContent(props.content);
};
