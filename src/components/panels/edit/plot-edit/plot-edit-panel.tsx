import { AdventureLogic, PlotContentKind, PlotElementKind } from '@/logic/adventure-logic';
import { Alert, Button, Divider, Drawer, Flex, Segmented, Select, Space, Tabs, Upload } from 'antd';
import { CaretDownOutlined, CaretUpOutlined, CopyOutlined, DownloadOutlined, EditOutlined, EllipsisOutlined, PlusOutlined } from '@ant-design/icons';
import { Markdown, MarkdownEditor } from '@/components/controls/markdown/markdown';
import { Plot, PlotContent, PlotContentImage, PlotContentReference, PlotContentRoll, PlotContentText, PlotLink } from '@/models/plot';
import { SearchBox, TextInput } from '@/components/controls/text-input/text-input';
import { Sourcebook, SourcebookElementKind } from '@/models/sourcebook';
import { useEffect, useState } from 'react';
import { Adventure } from '@/models/adventure';
import { Characteristic } from '@/enums/characteristic';
import { Collections } from '@/utils/collections';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { Empty } from '@/components/controls/empty/empty';
import { EncounterPanel } from '@/components/panels/elements/encounter-panel/encounter-panel';
import { Expander } from '@/components/controls/expander/expander';
import { FactoryLogic } from '@/logic/factory-logic';
import { Format } from '@/utils/format';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Modal } from '@/components/modals/modal/modal';
import { MontagePanel } from '@/components/panels/elements/montage-panel/montage-panel';
import { NameDescEditPanel } from '@/components/panels/edit/name-desc-edit/name-desc-edit-panel';
import { NegotiationPanel } from '@/components/panels/elements/negotiation-panel/negotiation-panel';
import { PanelMode } from '@/enums/panel-mode';
import { PlotContentIcon } from '@/components/controls/plot-content-icon/plot-content-icon';
import { PlotPanel } from '@/components/panels/elements/plot-panel/plot-panel';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { SourcebookType } from '@/enums/sourcebook-type';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { TacticalMapPanel } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';
import { Utils } from '@/utils/utils';

import './plot-edit-panel.scss';

interface Props {
	plot: Plot;
	adventure: Adventure;
	sourcebooks: Sourcebook[];
	// The tab on show is held by whoever shows this panel, so that it's still the one on show when another plot point is picked
	tab: string;
	onChangeTab: (tab: string) => void;
	// Something attached here that's just been edited in its own editor: it's shown open, and scrolled to
	focusElementID?: string;
	onChange: (plot: Plot) => void;
	onSelect: (plot: Plot) => void;
	onAddAfter: (plotPointID: string) => void;
	onDuplicate: (plotPointID: string) => void;
	onDelete: (plotPointID: string) => void;
	onMoveContent: (contentID: string, plotPointID: string) => void;
	// Given when a new element can be made here; making one leaves this page to build it
	onCreateElement?: (kind: PlotElementKind) => void;
	// Given when something attached here can be opened in its own editor; doing so leaves this page
	onEditElement?: (kind: SourcebookElementKind, sourcebookID: string, elementID: string) => void;
}

export const PlotEditPanel = (props: Props) => {
	// The plot point is changed from outside this panel as well as in it (a link drawn on the map, say),
	// so it's always taken as given and never kept here
	const plot = props.plot;
	const [ addedContentID, setAddedContentID ] = useState<string | null>(null);
	const [ addingReference, setAddingReference ] = useState<boolean>(false);
	const [ referenceType, setReferenceType ] = useState<SourcebookElementKind>('encounter');
	const [ searchTerm, setSearchTerm ] = useState<string>('');

	const focusContent = props.focusElementID ? plot.content.find(c => (c.contentType === 'reference') && (c.contentID === props.focusElementID)) : undefined;
	const focusContentID = focusContent?.id;

	useEffect(() => {
		if (focusContentID) {
			// Once the Content tab has been drawn
			const frame = requestAnimationFrame(() => {
				document.getElementById(`plot-content-${focusContentID}`)?.scrollIntoView({ block: 'center' });
			});
			return () => cancelAnimationFrame(frame);
		}
	}, [ focusContentID ]);

	const parentPlot = AdventureLogic.getPlotPointParent(props.adventure.plot, plot.id) as Plot;
	const upstreamIDs = AdventureLogic.getUpstreamPlotPoints(parentPlot, plot.id).map(p => p.id);
	const linkTargets = parentPlot.plots.filter(p => !plot.links.map(x => x.plotID).includes(p.id) && !upstreamIDs.includes(p.id));

	// What's just been added starts opened up, ready to be filled in
	const addContent = (content: PlotContent) => {
		const copy = Utils.copy(plot);
		copy.content.push(content);
		setAddedContentID(content.id);
		props.onChange(copy);
	};

	const addContentText = (format: 'standard' | 'read-aloud' | 'director') => {
		const content: PlotContentText = {
			id: Utils.guid(),
			contentType: 'text',
			format: format,
			text: ''
		};

		addContent(content);
	};

	const addContentImage = () => {
		const content: PlotContentImage = {
			id: Utils.guid(),
			contentType: 'image',
			data: '',
			title: ''
		};

		addContent(content);
	};

	const addContentRoll = () => {
		const content: PlotContentRoll = {
			id: Utils.guid(),
			contentType: 'roll',
			roll: FactoryLogic.createPowerRoll({
				characteristic: Characteristic.Might,
				tier1: '',
				tier2: '',
				tier3: ''
			})
		};

		addContent(content);
	};

	const addContentReference = (type: SourcebookElementKind, id: string) => {
		const content: PlotContentReference = {
			id: Utils.guid(),
			contentType: 'reference',
			type: type,
			contentID: id
		};

		addContent(content);
		setAddingReference(false);
	};

	const chooseReference = (type?: SourcebookElementKind) => {
		if (type) {
			setReferenceType(type);
		}
		setSearchTerm('');
		setAddingReference(true);
	};

	const addLink = (targetID: string) => {
		const copy = Utils.copy(plot);
		copy.links.push({
			id: Utils.guid(),
			plotID: targetID,
			label: ''
		});
		props.onChange(copy);
	};

	const getNameAndDescriptionSection = () => {
		const onChange = (name: string, desc: string) => {
			const copy = Utils.copy(plot);
			copy.name = name;
			copy.description = desc;
			props.onChange(copy);
		};

		return (
			<NameDescEditPanel
				element={plot}
				// A plot point that has no name yet is waiting for one, so it's ready to be typed straight in
				autoFocusName={plot.name === ''}
				onChange={onChange}
			/>
		);
	};

	const getContentSection = () => {
		const moveContent = (content: PlotContent, direction: 'up' | 'down') => {
			const copy = Utils.copy(plot);
			const index = copy.content.findIndex(c => c.id === content.id);
			copy.content = Collections.move(copy.content, index, direction);
			props.onChange(copy);
		};

		const deleteContent = (content: PlotContent) => {
			const copy = Utils.copy(plot);
			copy.content = copy.content.filter(c => c.id !== content.id);
			props.onChange(copy);
		};

		const setTextFormat = (contentID: string, value: 'standard' | 'read-aloud' | 'director') => {
			const copy = Utils.copy(plot);
			copy.content
				.filter(c => c.contentType === 'text')
				.filter(c => c.id === contentID)
				.forEach(c => c.format = value);
			props.onChange(copy);
		};

		const setText = (contentID: string, value: string) => {
			const copy = Utils.copy(plot);
			copy.content
				.filter(c => c.contentType === 'text')
				.filter(c => c.id === contentID)
				.forEach(c => c.text = value);
			props.onChange(copy);
		};

		const setImageData = (contentID: string, value: string) => {
			const copy = Utils.copy(plot);
			copy.content
				.filter(c => c.contentType === 'image')
				.filter(c => c.id === contentID)
				.forEach(c => c.data = value);
			props.onChange(copy);
		};

		const setImageTitle = (contentID: string, value: string) => {
			const copy = Utils.copy(plot);
			copy.content
				.filter(c => c.contentType === 'image')
				.filter(c => c.id === contentID)
				.forEach(c => c.title = value);
			props.onChange(copy);
		};

		const setRollCharacteristics = (contentID: string, value: Characteristic[]) => {
			const copy = Utils.copy(plot);
			copy.content
				.filter(c => c.contentType === 'roll')
				.filter(c => c.id === contentID)
				.forEach(c => c.roll.characteristic = value);
			props.onChange(copy);
		};

		const setRollTier1 = (contentID: string, value: string) => {
			const copy = Utils.copy(plot);
			copy.content
				.filter(c => c.contentType === 'roll')
				.filter(c => c.id === contentID)
				.forEach(c => c.roll.tier1 = value);
			props.onChange(copy);
		};

		const setRollTier2 = (contentID: string, value: string) => {
			const copy = Utils.copy(plot);
			copy.content
				.filter(c => c.contentType === 'roll')
				.filter(c => c.id === contentID)
				.forEach(c => c.roll.tier2 = value);
			props.onChange(copy);
		};

		const setRollTier3 = (contentID: string, value: string) => {
			const copy = Utils.copy(plot);
			copy.content
				.filter(c => c.contentType === 'roll')
				.filter(c => c.id === contentID)
				.forEach(c => c.roll.tier3 = value);
			props.onChange(copy);
		};

		// A piece of content can be moved to any other plot point; they're listed as the outline lists them
		const moveTargets = AdventureLogic.getAllPlotPoints(props.adventure.plot)
			.filter(p => (p.id !== props.adventure.plot.id) && (p.id !== plot.id))
			.map(p => {
				const depth = AdventureLogic.getPath(props.adventure.plot, p.id).length - 2;
				return {
					value: p.id,
					label: `${'– '.repeat(depth)}${p.name || 'Unnamed Plot Point'}`
				};
			});

		const getAddButton = (kind: PlotContentKind, label: string, onClick: () => void) => {
			return (
				<Button size='small' icon={<PlotContentIcon kind={kind} />} onClick={onClick}>{label}</Button>
			);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<HeaderText>Content</HeaderText>
				{
					plot.content.map(c => {
						let name = 'Content';
						let tag = AdventureLogic.getContentKindName(AdventureLogic.getContentKind(c));
						let content = null;

						switch (c.contentType) {
							case 'text': {
								name = AdventureLogic.getFirstLine(c.text) || 'Nothing written yet';
								content = (
									<Space orientation='vertical' style={{ width: '100%' }}>
										<HeaderText>Text</HeaderText>
										<Segmented<'standard' | 'read-aloud' | 'director'>
											block={true}
											options={[
												{
													value: 'standard',
													label: 'Text'
												},
												{
													value: 'read-aloud',
													label: 'Read-aloud Text'
												},
												{
													value: 'director',
													label: 'Director Note'
												}
											]}
											value={c.format}
											onChange={value => setTextFormat(c.id, value)}
										/>
										<MarkdownEditor value={c.text} onChange={value => setText(c.id, value)} />
									</Space>
								);
								break;
							}
							case 'image': {
								name = c.title || 'Untitled picture';
								content = (
									<Space orientation='vertical' style={{ width: '100%' }}>
										<HeaderText>Picture</HeaderText>
										{
											c.data ?
												<Flex align='center' justify='center' gap={10}>
													<img src={c.data} title={c.title} />
													<DangerButton mode='clear' onConfirm={() => setImageData(c.id, '')} />
												</Flex>
												:
												<Upload
													style={{ width: '100%' }}
													accept='.png,.webp,.gif,.jpg,.jpeg,.svg'
													showUploadList={false}
													beforeUpload={file => {
														const reader = new FileReader();
														reader.onload = async progress => {
															if (progress.target) {
																const content = progress.target.result as string;
																const resized = await Utils.getResizedImage(content);
																setImageData(c.id, resized);
															}
														};
														reader.readAsDataURL(file);
														return false;
													}}
												>
													<Button>
														<DownloadOutlined />
														Choose a picture
													</Button>
												</Upload>
										}
										<HeaderText>Title</HeaderText>
										<TextInput
											status={c.title === '' ? 'warning' : ''}
											placeholder='Title'
											allowClear={true}
											value={c.title}
											onChange={value => setImageTitle(c.id, value)}
										/>
									</Space>
								);
								break;
							}
							case 'roll': {
								name = c.roll.characteristic.length > 0 ? c.roll.characteristic.join(' or ') : 'No characteristic chosen';
								content = (
									<Space orientation='vertical' style={{ width: '100%' }}>
										<HeaderText>Roll</HeaderText>
										<Select
											style={{ width: '100%' }}
											status={c.roll.characteristic.length === 0 ? 'warning' : ''}
											placeholder='Characteristics'
											mode='multiple'
											options={[ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ].map(option => ({ value: option }))}
											optionRender={option => <div className='ds-text'>{option.data.value}</div>}
											value={c.roll.characteristic}
											onChange={value => setRollCharacteristics(c.id, value)}
										/>
										<TextInput
											status={c.roll.tier1 === '' ? 'warning' : ''}
											placeholder='Tier 1'
											allowClear={true}
											value={c.roll.tier1}
											onChange={value => setRollTier1(c.id, value)}
										/>
										<TextInput
											status={c.roll.tier2 === '' ? 'warning' : ''}
											placeholder='Tier 2'
											allowClear={true}
											value={c.roll.tier2}
											onChange={value => setRollTier2(c.id, value)}
										/>
										<TextInput
											status={c.roll.tier3 === '' ? 'warning' : ''}
											placeholder='Tier 3'
											allowClear={true}
											value={c.roll.tier3}
											onChange={value => setRollTier3(c.id, value)}
										/>
									</Space>
								);
								break;
							}
							case 'reference': {
								switch (c.type) {
									case 'encounter': {
										const element = SourcebookLogic.getEncounters(props.sourcebooks).find(e => e.id === c.contentID);
										if (element) {
											name = element.name;
											content = (
												<EncounterPanel encounter={element} sourcebooks={props.sourcebooks} />
											);
										}
										break;
									}
									case 'montage': {
										const element = SourcebookLogic.getMontages(props.sourcebooks).find(m => m.id === c.contentID);
										if (element) {
											name = element.name;
											content = (
												<MontagePanel montage={element} sourcebooks={props.sourcebooks} />
											);
										}
										break;
									}
									case 'negotiation': {
										const element = SourcebookLogic.getNegotiations(props.sourcebooks).find(n => n.id === c.contentID);
										if (element) {
											name = element.name;
											content = (
												<NegotiationPanel negotiation={element} sourcebooks={props.sourcebooks} />
											);
										}
										break;
									}
									case 'tactical-map': {
										const element = SourcebookLogic.getTacticalMaps(props.sourcebooks).find(tm => tm.id === c.contentID);
										if (element) {
											name = element.name;
											content = (
												<TacticalMapPanel map={element} display={TacticalMapDisplayType.Thumbnail} sourcebooks={props.sourcebooks} />
											);
										}
										break;
									}
									default: {
										tag = Format.capitalize(c.type.split('-').join(' '));
										const element = SourcebookLogic.getElement(c.contentID, props.sourcebooks);
										if (element) {
											name = element.name;
											content = (
												<>
													<HeaderText>{element.name}</HeaderText>
													<div className='ds-text'>{element.description}</div>
												</>
											);
										}
										break;
									}
								}
								break;
							}
						}

						if (!content && (c.contentType === 'reference')) {
							// It's attached to something that's no longer there. It still has to be listed, or it could never be taken off
							name = 'Not found';
							content = (
								<Alert type='warning' showIcon={true} title={AdventureLogic.getMissingText(c)} />
							);
						}

						// Something attached from homebrew can be edited, by going to its own editor and coming back
						const onEditElement = props.onEditElement;
						const editSourcebook = (c.contentType === 'reference') && content && onEditElement ?
							props.sourcebooks
								.filter(sb => sb.type === SourcebookType.Homebrew)
								.find(sb => SourcebookLogic.getElements(sb).some(e => e.element.id === c.contentID))
							: undefined;

						return (
							<Expander
								key={c.id}
								id={`plot-content-${c.id}`}
								// It flashes, so the eye finds what's just been edited
								className={c.id === focusContentID ? 'content-returned' : undefined}
								title={<span className='content-name'>{name}</span>}
								tags={[ tag ]}
								expandedByDefault={(c.id === addedContentID) || (c.id === focusContentID)}
								extra={[
									(editSourcebook && onEditElement && (c.contentType === 'reference')) ?
										<Button
											key='edit'
											type='text'
											title='Edit (saves the adventure, and comes back here afterwards)'
											icon={<EditOutlined />}
											onClick={e => {
												e.stopPropagation();
												onEditElement(c.type, editSourcebook.id, c.contentID);
											}}
										/>
										: null,
									<Button key='up' type='text' title='Move Up' icon={<CaretUpOutlined />} onClick={e => { e.stopPropagation(); moveContent(c, 'up'); }} />,
									<Button key='down' type='text' title='Move Down' icon={<CaretDownOutlined />} onClick={e => { e.stopPropagation(); moveContent(c, 'down'); }} />,
									<DangerButton key='delete' mode='clear' onConfirm={e => { e.stopPropagation(); deleteContent(c); }} />
								]}
							>
								{content}
								{
									moveTargets.length > 0 ?
										<Select
											className='content-move'
											style={{ width: '100%' }}
											placeholder='Move to another plot point'
											options={moveTargets}
											optionRender={option => <div className='ds-text'>{option.data.label}</div>}
											value={null}
											onChange={(value: string | null) => {
												if (value) {
													props.onMoveContent(c.id, value);
												}
											}}
										/>
										: null
								}
							</Expander>
						);
					})
				}
				{
					plot.content.length === 0 ?
						<Empty text='Nothing here yet. Add the first piece below.' />
						: null
				}
				<div className='content-add'>
					<div className='content-add-label'>Add</div>
					<Flex wrap={true} gap={5}>
						{getAddButton('text', 'Text / Note', () => addContentText('standard'))}
						{getAddButton('roll', 'Roll', addContentRoll)}
						{getAddButton('image', 'Picture', addContentImage)}
						{getAddButton('encounter', 'Encounter', () => chooseReference('encounter'))}
						{getAddButton('montage', 'Montage', () => chooseReference('montage'))}
						{getAddButton('negotiation', 'Negotiation', () => chooseReference('negotiation'))}
						{getAddButton('tactical-map', 'Map', () => chooseReference('tactical-map'))}
						<Button size='small' icon={<EllipsisOutlined />} onClick={() => chooseReference()}>Other</Button>
					</Flex>
				</div>
			</Space>
		);
	};

	const getLinksSection = () => {
		const setLinkLabel = (link: PlotLink, value: string) => {
			const copy = Utils.copy(plot);
			const index = copy.links.findIndex(l => l.id === link.id);
			if (index !== -1) {
				copy.links[index].label = value;
			}
			props.onChange(copy);
		};

		const moveLink = (link: PlotLink, direction: 'up' | 'down') => {
			const copy = Utils.copy(plot);
			const index = copy.links.findIndex(l => l.id === link.id);
			copy.links = Collections.move(copy.links, index, direction);
			props.onChange(copy);
		};

		const deleteLink = (link: PlotLink) => {
			const copy = Utils.copy(plot);
			copy.links = copy.links.filter(l => l.id !== link.id);
			props.onChange(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<HeaderText>Links</HeaderText>
				{
					plot.links.map(l => (
						<Expander
							key={l.id}
							title={<span className='content-name'>{parentPlot.plots.find(p => p.id === l.plotID)?.name || 'Unknown Plot Point'}</span>}
							expandedByDefault={true}
							extra={[
								<Button key='up' type='text' title='Move Up' icon={<CaretUpOutlined />} onClick={e => { e.stopPropagation(); moveLink(l, 'up'); }} />,
								<Button key='down' type='text' title='Move Down' icon={<CaretDownOutlined />} onClick={e => { e.stopPropagation(); moveLink(l, 'down'); }} />,
								<DangerButton key='delete' mode='clear' onConfirm={e => { e.stopPropagation(); deleteLink(l); }} />
							]}
						>
							<HeaderText>Label</HeaderText>
							<TextInput
								placeholder='When the heroes go this way (optional)'
								allowClear={true}
								value={l.label}
								onChange={value => setLinkLabel(l, value)}
							/>
						</Expander>
					))
				}
				{
					plot.links.length === 0 ?
						<Empty text='This plot point leads nowhere yet.' />
						: null
				}
				{
					linkTargets.length > 0 ?
						<Select
							style={{ width: '100%' }}
							placeholder='Link to another plot point'
							options={linkTargets.map(p => ({ value: p.id, label: p.name || 'Unnamed Plot Point' }))}
							optionRender={option => <div className='ds-text'>{option.data.label}</div>}
							value={null}
							onChange={(value: string | null) => {
								if (value) {
									addLink(value);
								}
							}}
						/>
						: null
				}
				{
					linkTargets.length > 0 ?
						<div className='ds-text dimmed-text'>
							On the map, you can also drag the + on this plot point onto another one to link them.
						</div>
						: null
				}
			</Space>
		);
	};

	const getPreviewSection = () => {
		return (
			<PlotPanel
				plot={plot}
				adventure={props.adventure}
				sourcebooks={props.sourcebooks}
				mode={PanelMode.Full}
				preview={true}
				onSelect={props.onSelect}
			/>
		);
	};

	const getCreateSection = () => {
		const onCreateElement = props.onCreateElement;
		if (!onCreateElement) {
			return null;
		}

		switch (referenceType) {
			case 'encounter':
			case 'montage':
			case 'negotiation':
			case 'tactical-map': {
				const kind: PlotElementKind = referenceType;
				const name = kind === 'tactical-map' ? 'Map' : Format.capitalize(kind);
				return (
					<div className='plot-create'>
						<Button
							block={true}
							type='primary'
							icon={<PlusOutlined />}
							onClick={() => {
								setAddingReference(false);
								onCreateElement(kind);
							}}
						>
							New {name}
						</Button>
						<div className='plot-create-hint'>
							Saves the adventure with a new {name.toLowerCase()} in this plot point, and opens it to be built. When you've finished with it, you come back here.
						</div>
						<Divider>or pick one from the Library</Divider>
					</div>
				);
			}
		}

		return null;
	};

	const elements = props.sourcebooks
		.flatMap(sb => SourcebookLogic.getElements(sb))
		.filter(e => e.element.id !== props.adventure.id)
		.filter(e => e.type === referenceType)
		.filter(e => Utils.textMatches([ e.element.name, e.element.description ], searchTerm));

	return (
		<>
			<div className='plot-edit-panel'>
				<Tabs
					activeKey={props.tab}
					onChange={props.onChangeTab}
					items={[
						{
							key: '1',
							label: 'Plot Point',
							children: getNameAndDescriptionSection()
						},
						{
							key: '2',
							label: 'Content',
							children: getContentSection()
						},
						{
							key: '3',
							label: 'Links',
							children: getLinksSection()
						},
						{
							key: '4',
							label: 'Preview',
							children: getPreviewSection()
						}
					]}
					tabBarExtraContent={
						<Flex gap={5}>
							<Button icon={<PlusOutlined />} onClick={() => props.onAddAfter(plot.id)}>Add Point After</Button>
							<Button title='Duplicate' icon={<CopyOutlined />} onClick={() => props.onDuplicate(plot.id)} />
							<DangerButton mode='icon' onConfirm={() => props.onDelete(plot.id)} />
						</Flex>
					}
				/>
			</div>
			<Drawer open={addingReference} onClose={() => setAddingReference(false)} closeIcon={null} size={500}>
				<Modal
					content={
						<div style={{ padding: '20px' }}>
							<Space orientation='vertical' style={{ width: '100%' }}>
								<Select
									style={{ width: '100%' }}
									options={
										[
											'adventure',
											'ancestry',
											'career',
											'class',
											'complication',
											'culture',
											'domain',
											'encounter',
											'imbuement',
											'item',
											'kit',
											'monster-group',
											'montage',
											'negotiation',
											'perk',
											'project',
											'subclass',
											'tactical-map',
											'terrain',
											'title'
										].map(opt => ({ value: opt, label: <div className='ds-text'>{Format.capitalize(opt.split('-').join(' '))}</div> }))
									}
									value={referenceType}
									onChange={setReferenceType}
								/>
								{getCreateSection()}
								<SearchBox searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
								<Divider />
								{
									Collections.sort(elements, e => e.element.name)
										.map(e => (
											<SelectablePanel key={e.element.id} onSelect={() => addContentReference(e.type, e.element.id)}>
												<HeaderText tags={[ Format.capitalize(e.type.split('-').join(' ')) ]}>{e.element.name}</HeaderText>
												<Markdown text={e.element.description} />
											</SelectablePanel>
										))
								}
								{elements.length === 0 ? <Empty /> : null}
							</Space>
						</div>
					}
					onClose={() => setAddingReference(false)}
				/>
			</Drawer>
		</>
	);
};
