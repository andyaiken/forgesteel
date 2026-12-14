import { AdventureLogic, PlotElementKind, PlotPosition } from '@/logic/adventure-logic';
import { Alert, Button, Space, Tabs } from 'antd';
import { CaretDownOutlined, CaretUpOutlined, PlusOutlined } from '@ant-design/icons';
import { Sourcebook, SourcebookElementKind } from '@/models/sourcebook';
import { Adventure } from '@/models/adventure';
import { Collections } from '@/utils/collections';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { Element } from '@/models/element';
import { Empty } from '@/components/controls/empty/empty';
import { Expander } from '@/components/controls/expander/expander';
import { FactoryLogic } from '@/logic/factory-logic';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { MarkdownEditor } from '@/components/controls/markdown/markdown';
import { NameDescEditPanel } from '@/components/panels/edit/name-desc-edit/name-desc-edit-panel';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { Plot } from '@/models/plot';
import { PlotEditPanel } from '@/components/panels/edit/plot-edit/plot-edit-panel';
import { PlotGraphPanel } from '@/components/panels/plot-graph/plot-graph-panel';
import { TextInput } from '@/components/controls/text-input/text-input';
import { Utils } from '@/utils/utils';
import { useState } from 'react';

import './adventure-edit-panel.scss';

// A move that cut some links: the adventure before and after it, and the plot that was on show
interface PlotMove {
	before: Adventure;
	after: Adventure;
	plotID: string;
	removed: number;
}

interface Props {
	adventure: Adventure;
	sourcebooks: Sourcebook[];
	// The plot point to start on, when coming back from an editor that was opened from one of them
	plotPointID?: string;
	// The element that was being edited from that plot point, to be shown in its content
	returnedElementID?: string;
	onChange: (adventure: Adventure) => void;
	// Given when a new element can be made for a plot point: it's handed the adventure with the element attached
	onCreateElement?: (adventure: Adventure, plotPointID: string, kind: PlotElementKind, element: Element) => void;
	// Given when something attached to a plot point can be opened in its own editor: it's handed the adventure as it stands
	onEditElement?: (adventure: Adventure, plotPointID: string, kind: SourcebookElementKind, sourcebookID: string, elementID: string) => void;
}

export const AdventureEditPanel = (props: Props) => {
	const [ adventure, setAdventure ] = useState<Adventure>(Utils.copy(props.adventure));
	// The plot on show and the point selected in it are held as IDs and looked up in the adventure on every render,
	// so neither can fall out of step with the adventure when it's edited
	// Coming back from an editor opened from a plot point, it's that plot point's content that's on show
	const startPoint = props.plotPointID ? AdventureLogic.getPlotPoint(adventure.plot, props.plotPointID) : undefined;
	const startParent = startPoint ? AdventureLogic.getPlotPointParent(adventure.plot, startPoint.id) : undefined;
	const [ currentPlotID, setCurrentPlotID ] = useState<string>(startParent ? startParent.id : adventure.plot.id);
	const [ selectedPlotID, setSelectedPlotID ] = useState<string | null>(startParent && startPoint ? startPoint.id : null);
	// The tabs on show are held here, so that picking another plot point (or none) doesn't send them back to the first
	const [ adventureTab, setAdventureTab ] = useState<string>('1');
	const [ plotTab, setPlotTab ] = useState<string>(startParent ? '2' : '1');
	const [ lastMove, setLastMove ] = useState<PlotMove | null>(null);

	// A move can be undone for as long as nothing else has been changed since
	const undoableMove = (lastMove && (lastMove.after === adventure)) ? lastMove : null;

	const currentPlot = AdventureLogic.getPlotPoint(adventure.plot, currentPlotID) || adventure.plot;
	const selectedPlot = currentPlot.plots.find(p => p.id === selectedPlotID) || null;

	// Selecting a plot point shows the plot that holds it, which may not be the one on show: the outline lists every level
	const selectPlotPoint = (plot: Plot | null) => {
		if (plot) {
			const parent = AdventureLogic.getPlotPointParent(adventure.plot, plot.id);
			if (parent) {
				setCurrentPlotID(parent.id);
			}
		}
		setSelectedPlotID(plot ? plot.id : null);
	};

	// Adds a plot point for each name, in a line. They follow on from the previous point, alongside it,
	// if there is one; otherwise they go into the plot on show, linked to nothing
	const addPlotPoints = (names: string[], previousID?: string) => {
		const copy = Utils.copy(adventure);
		const parentCopy = (previousID ? AdventureLogic.getPlotPointParent(copy.plot, previousID) : undefined) || AdventureLogic.getPlotPoint(copy.plot, currentPlot.id);

		if (parentCopy) {
			const added = AdventureLogic.addPlotPoints(copy.plot, parentCopy.id, names, previousID);
			if (added.length > 0) {
				setAdventure(copy);
				// The last one added is selected, so that the next one added follows it
				setCurrentPlotID(parentCopy.id);
				setSelectedPlotID(added[added.length - 1].id);
				if (names.every(name => !name)) {
					// It has no name yet, so show the tab where it's given one
					setPlotTab('1');
				}
				props.onChange(copy);
			}
		}
	};

	const addPlotPoint = (previousID?: string) => addPlotPoints([ '' ], previousID);

	const addLink = (fromID: string, toID: string) => {
		const copy = Utils.copy(adventure);
		const parentCopy = AdventureLogic.getPlotPointParent(copy.plot, fromID);

		if (parentCopy && AdventureLogic.canLink(parentCopy, fromID, toID)) {
			const from = parentCopy.plots.find(p => p.id === fromID) as Plot;
			from.links.push({
				id: Utils.guid(),
				plotID: toID,
				label: ''
			});

			setAdventure(copy);
			props.onChange(copy);
		}
	};

	const movePlotPointTo = (id: string, position: PlotPosition) => {
		const getLinkCount = (a: Adventure) => AdventureLogic.getAllPlotPoints(a.plot).reduce((sum, p) => sum + p.links.length, 0);

		const copy = Utils.copy(adventure);

		if (AdventureLogic.movePlotPoint(copy.plot, id, position)) {
			setAdventure(copy);
			if (selectedPlotID === id) {
				// Keep it selected wherever it has gone
				setCurrentPlotID(position.parentID);
			}
			props.onChange(copy);

			// Links only run between plot points that sit alongside each other, so moving one into or out of another
			// cuts its links. That's easily done by accident with a drag, so it's said, and can be taken back
			const removed = getLinkCount(adventure) - getLinkCount(copy);
			setLastMove(removed > 0 ? { before: adventure, after: copy, plotID: currentPlotID, removed: removed } : null);
		}
	};

	const undoMove = (move: PlotMove) => {
		setAdventure(move.before);
		setCurrentPlotID(move.plotID);
		setLastMove(null);
		props.onChange(move.before);
	};

	const getMoveNotice = () => {
		if (!undoableMove) {
			return undefined;
		}

		return (
			<Alert
				type='info'
				showIcon={true}
				title={`That move removed ${undoableMove.removed === 1 ? 'a link' : `${undoableMove.removed} links`}. Links only run between plot points that sit alongside each other.`}
				action={<Button size='small' onClick={() => undoMove(undoableMove)}>Undo</Button>}
				closable={{ onClose: () => setLastMove(null) }}
			/>
		);
	};

	const duplicatePlotPoint = (id: string) => {
		const copy = Utils.copy(adventure);
		const parentCopy = AdventureLogic.getPlotPointParent(copy.plot, id);
		const duplicate = AdventureLogic.duplicatePlotPoint(copy.plot, id);

		if (parentCopy && duplicate) {
			setAdventure(copy);
			setCurrentPlotID(parentCopy.id);
			setSelectedPlotID(duplicate.id);
			props.onChange(copy);
		}
	};

	const moveContent = (contentID: string, plotPointID: string) => {
		const copy = Utils.copy(adventure);

		if (AdventureLogic.moveContent(copy.plot, contentID, plotPointID)) {
			setAdventure(copy);
			props.onChange(copy);
		}
	};

	// Makes a new element, named after the plot point it's for, and attaches it there
	const createElement = (plotPointID: string, kind: PlotElementKind) => {
		const onCreateElement = props.onCreateElement;
		const copy = Utils.copy(adventure);
		const point = AdventureLogic.getPlotPoint(copy.plot, plotPointID);
		if (!onCreateElement || !point) {
			return;
		}

		let element: Element;
		switch (kind) {
			case 'encounter':
				element = FactoryLogic.createEncounter();
				break;
			case 'montage':
				element = FactoryLogic.createMontage();
				break;
			case 'negotiation':
				element = FactoryLogic.createNegotiation();
				break;
			case 'tactical-map':
				element = FactoryLogic.createTacticalMap();
				break;
		}
		element.name = point.name;

		point.content.push({
			id: Utils.guid(),
			contentType: 'reference',
			type: kind,
			contentID: element.id
		});

		onCreateElement(copy, plotPointID, kind, element);
	};

	const deletePlotPoint = (id: string) => {
		const copy = Utils.copy(adventure);
		// The point is either one of those on show or, when deleted from inside, the plot on show itself
		const parentCopy = AdventureLogic.getPlotPointParent(copy.plot, id);

		if (parentCopy) {
			parentCopy.plots = parentCopy.plots.filter(p => p.id !== id);
			parentCopy.plots.forEach(p => {
				p.links = p.links.filter(l => l.plotID !== id);
			});

			setAdventure(copy);
			if (currentPlot.id === id) {
				// The plot on show is gone, so step out to the one that held it
				setCurrentPlotID(parentCopy.id);
			}
			if (selectedPlotID === id) {
				setSelectedPlotID(null);
			}
			if (props.onChange) {
				props.onChange(copy);
			}
		}
	};

	const getAdventureEditor = () => {
		const setNameDesc = (name: string, desc: string) => {
			const copy = Utils.copy(adventure);
			copy.name = name;
			copy.plot.name = name;
			copy.description = desc;
			setAdventure(copy);
			if (props.onChange) {
				props.onChange(copy);
			}
		};

		const setCount = (value: number) => {
			const copy = Utils.copy(adventure);
			copy.party.count = value;
			setAdventure(copy);
			if (props.onChange) {
				props.onChange(copy);
			}
		};

		const setLevel = (value: number) => {
			const copy = Utils.copy(adventure);
			copy.party.level = value;
			setAdventure(copy);
			if (props.onChange) {
				props.onChange(copy);
			}
		};

		const addSection = () => {
			const copy = Utils.copy(adventure);
			copy.introduction.push(FactoryLogic.createElement());
			setAdventure(copy);
			if (props.onChange) {
				props.onChange(copy);
			}
		};

		const setSectionName = (index: number, value: string) => {
			const copy = Utils.copy(adventure);
			const m = copy.introduction[index];
			m.name = value;
			setAdventure(copy);
			if (props.onChange) {
				props.onChange(copy);
			}
		};

		const setSectionDescription = (index: number, value: string) => {
			const copy = Utils.copy(adventure);
			const m = copy.introduction[index];
			m.description = value;
			setAdventure(copy);
			if (props.onChange) {
				props.onChange(copy);
			}
		};

		const moveSection = (index: number, direction: 'up' | 'down') => {
			const copy = Utils.copy(adventure);
			copy.introduction = Collections.move(copy.introduction, index, direction);
			setAdventure(copy);
			if (props.onChange) {
				props.onChange(copy);
			}
		};

		const deleteSection = (id: string) => {
			const copy = Utils.copy(adventure);
			copy.introduction = copy.introduction.filter(section => section.id !== id);
			setAdventure(copy);
			if (props.onChange) {
				props.onChange(copy);
			}
		};

		return (
			<Tabs
				activeKey={adventureTab}
				onChange={setAdventureTab}
				items={[
					{
						key: '1',
						label: 'Adventure',
						children: (
							<NameDescEditPanel
								element={adventure}
								onChange={setNameDesc}
							/>
						)
					},
					{
						key: '2',
						label: 'Party',
						children: (
							<Space orientation='vertical' style={{ width: '100%' }}>
								<HeaderText>Party</HeaderText>
								<NumberSpin label='Number of Heroes' min={1} value={adventure.party.count} onChange={setCount} />
								<NumberSpin label='Hero Level' min={1} max={10} value={adventure.party.level} onChange={setLevel} />
							</Space>
						)
					},
					{
						key: '3',
						label: 'Sections',
						children: (
							<Space orientation='vertical' style={{ width: '100%' }}>
								<HeaderText
									extra={
										<Button type='text' icon={<PlusOutlined />} onClick={addSection} />
									}
								>
									Sections
								</HeaderText>
								{
									adventure.introduction.map((section, n) => (
										<Expander
											key={section.id}
											title={section.name || 'Unnamed Section'}
											extra={[
												<Button key='up' type='text' title='Move Up' icon={<CaretUpOutlined />} onClick={e => { e.stopPropagation(); moveSection(n, 'up'); }} />,
												<Button key='down' type='text' title='Move Down' icon={<CaretDownOutlined />} onClick={e => { e.stopPropagation(); moveSection(n, 'down'); }} />,
												<DangerButton key='delete' mode='clear' onConfirm={e => { e.stopPropagation(); deleteSection(section.id); }} />
											]}
										>
											<HeaderText>Section</HeaderText>
											<Space orientation='vertical' style={{ width: '100%' }}>
												<TextInput
													status={section.name === '' ? 'warning' : ''}
													placeholder='Name'
													allowClear={true}
													value={section.name}
													onChange={value => setSectionName(n, value)}
												/>
												<MarkdownEditor placeholder='Description' value={section.description} onChange={value => setSectionDescription(n, value)} />
											</Space>
										</Expander>
									))
								}
								{
									adventure.introduction.length === 0 ?
										<Empty />
										: null
								}
							</Space>
						)
					}
				]}
			/>
		);
	};

	const getPlotEditor = (plot: Plot) => {
		const onEditElement = props.onEditElement;

		const changePlotPoint = (plot: Plot) => {
			const copy = Utils.copy(adventure);
			// The point is either one of those on show or, when edited from inside, the plot on show itself
			const parentCopy = AdventureLogic.getPlotPointParent(copy.plot, plot.id);

			if (parentCopy) {
				const index = parentCopy.plots.findIndex(p => p.id === plot.id);
				// The editor changes the point itself; the points inside it are added and removed here, so keep ours
				parentCopy.plots[index] = { ...plot, plots: parentCopy.plots[index].plots };

				setAdventure(copy);
				if (props.onChange) {
					props.onChange(copy);
				}
			}
		};

		return (
			<PlotEditPanel
				key={plot.id}
				plot={plot}
				adventure={adventure}
				sourcebooks={props.sourcebooks}
				tab={plotTab}
				onChangeTab={setPlotTab}
				focusElementID={plot.id === props.plotPointID ? props.returnedElementID : undefined}
				onChange={changePlotPoint}
				onSelect={selectPlotPoint}
				onAddAfter={addPlotPoint}
				onDuplicate={duplicatePlotPoint}
				onDelete={deletePlotPoint}
				onMoveContent={moveContent}
				onCreateElement={props.onCreateElement ? kind => createElement(plot.id, kind) : undefined}
				onEditElement={onEditElement ? (kind, sourcebookID, elementID) => onEditElement(adventure, plot.id, kind, sourcebookID, elementID) : undefined}
			/>
		);
	};

	const getEditor = () => {
		if (selectedPlot) {
			return getPlotEditor(selectedPlot);
		}

		if (currentPlot.id !== adventure.plot.id) {
			return getPlotEditor(currentPlot);
		}

		return getAdventureEditor();
	};

	return (
		<div className='adventure-edit-panel'>
			<div className='plot-editor'>
				{getEditor()}
			</div>
			<div className='plot-workspace'>
				<PlotGraphPanel
					adventure={adventure}
					sourcebooks={props.sourcebooks}
					tags={[]}
					plot={currentPlot}
					selectedPlot={selectedPlot || undefined}
					onSelect={selectPlotPoint}
					onOpen={plot => {
						setSelectedPlotID(null);
						setCurrentPlotID(plot.id);
					}}
					editor={{
						onAdd: addPlotPoints,
						onLink: addLink,
						onMove: movePlotPointTo,
						notice: getMoveNotice()
					}}
				/>
			</div>
		</div>
	);
};
