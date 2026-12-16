import { Alert, Button, Drawer, Flex, Popover, Segmented, Select, Space, Upload } from 'antd';
import { DownOutlined, DownloadOutlined, PlusOutlined, SnippetsOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { MapGeneratorLogic, MapGeneratorType } from '@/logic/map-generator-logic';
import { Sourcebook, SourcebookElementKind } from '@/models/sourcebook';
import { Collections } from '@/utils/collections';
import { DestinationSelector } from '@/components/pages/library/library-list/controls/destination-selector';
import { Element } from '@/models/element';
import { Encounter } from '@/models/encounter';
import { EncounterData } from '@/data/encounter-data';
import { EncounterGeneratePanel } from '@/components/panels/encounter-generate/encounter-generate-panel';
import { Expander } from '@/components/controls/expander/expander';
import { FactoryLogic } from '@/logic/factory-logic';
import { Field } from '@/components/controls/field/field';
import { ImportCodeModal } from '@/components/modals/import-code/import-code-modal';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { useHiddenSourcebookIDs } from '@/contexts/data-context';
import { useState } from 'react';

interface Props {
	category: SourcebookElementKind;
	sourcebooks: Sourcebook[];
	showMonsters: boolean;
	sourcebookID: string;
	setShowMonsters: (value: boolean) => void;
	setSourcebookID: (value: string) => void;
	createElement: (kind: SourcebookElementKind, sourcebookID: string, element: Element | null, then?: 'edit' | 'show') => void;
	importElement: (kind: SourcebookElementKind, sourcebookID: string, element: Element) => void;
}

export const AddBtn = (props: Props) => {
	const [ mapImportType, setMapImportType ] = useState<'image' | 'video'>('image');
	const [ mapImportData, setMapImportData ] = useState<string>('');
	const [ mapImportName, setMapImportName ] = useState<string>('');
	const [ mapImportWidth, setMapImportWidth ] = useState<number>(10);
	const [ mapImportHeight, setMapImportHeight ] = useState<number>(5);
	const [ mapGenerateType, setMapGenerateType ] = useState<MapGeneratorType>('dungeon');
	const [ mapGenerateSize, setMapGenerateSize ] = useState<number>(5);
	const [ mapGenerateVariant, setMapGenerateVariant ] = useState<string | undefined>(undefined);
	const [ codeVisible, setCodeVisible ] = useState<boolean>(false);
	const [ open, setOpen ] = useState<boolean>(false);
	const hiddenSourcebookIDs = useHiddenSourcebookIDs();
	const visibleSourcebooks = props.sourcebooks.filter(sb => !hiddenSourcebookIDs.includes(sb.id));

	if ((props.category === 'monster-group') && props.showMonsters) {
		return (
			<Popover
				trigger='click'
				content={(
					<Alert
						type='info'
						showIcon={true}
						title='To create a new monster, switch to Group view.'
						action={<Button style={{ marginLeft: '5px' }} onClick={() => props.setShowMonsters(false)}>Switch</Button>}
					/>
				)}
			>
				<Button type='primary'>
					Add
					<DownOutlined />
				</Button>
			</Popover>
		);
	}

	const exampleEncounters = [
		EncounterData.goblinAmbush,
		EncounterData.dragonAttack
	];

	// Something that's ready to use (premade or generated) is just shown once it's added; anything else opens in the editor
	const create = (element: Element | null, then: 'edit' | 'show' = 'edit') => {
		setOpen(false);
		props.createElement(props.category, props.sourcebookID, element, then);
	};

	const generateEncounter = (enc: Encounter) => {
		create(enc, 'show');
	};

	const createImageMap = () => {
		const map = FactoryLogic.createTacticalMap();
		const tile = FactoryLogic.createMapTile();
		tile.dimensions.width = mapImportWidth;
		tile.dimensions.height = mapImportHeight;
		switch (mapImportType) {
			case 'image':
				tile.content = { type: 'image', imageData: mapImportData };
				break;
			case 'video':
				tile.content = { type: 'video', videoData: mapImportData };
		}
		map.items.push(tile);
		map.name = mapImportName;
		create(map);
	};

	const mapGenerator = MapGeneratorLogic.generators.find(g => g.type === mapGenerateType);

	const setMapGenerator = (type: MapGeneratorType) => {
		setMapGenerateType(type);
		setMapGenerateVariant(MapGeneratorLogic.generators.find(g => g.type === type)?.variants?.[0].value);
	};

	const generateMap = () => {
		const map = FactoryLogic.createTacticalMap();
		MapGeneratorLogic.generate(mapGenerateType, mapGenerateSize, map, mapGenerateVariant);
		// Named for the kind of map it is, such as "Dungeon Map" or "Snow Wilderness Map"
		const variant = mapGenerator?.variants?.find(v => v.value === mapGenerateVariant);
		const variantName = variant ? (variant.name ?? variant.label) : '';
		map.name = [ variantName, mapGenerator?.label ?? 'Random', 'Map' ].filter(w => !!w).join(' ');
		create(map, 'show');
	};

	const getOptions = () => {
		switch (props.category) {
			case 'encounter':
				return [
					<Expander key='premade' title='Use a premade example'>
						<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: '10px' }}>
							{
								exampleEncounters.map(e => (
									<Button key={e.id} block={true} onClick={() => create(e, 'show')}>{e.name}</Button>
								))
							}
						</div>
					</Expander>,
					<Expander key='random' title='Generate a random encounter'>
						<EncounterGeneratePanel encounter={FactoryLogic.createEncounter()} sourcebooks={visibleSourcebooks} onGenerate={generateEncounter} />
					</Expander>

				];
			case 'tactical-map':
				return [
					<Expander key='image' title='Use a battlemap'>
						<Space orientation='vertical' style={{ width: '100%' }}>
							<Segmented
								block={true}
								options={[
									{ value: 'image', label: 'Image' },
									{ value: 'video', label: 'Animated' }
								]}
								value={mapImportType}
								onChange={setMapImportType}
							/>
							<Upload
								style={{ width: '100%' }}
								accept={mapImportType === 'image' ? '.png,.webp,.gif,.jpg,.jpeg,.svg' : '.mp4,.webm'}
								showUploadList={false}
								beforeUpload={file => {
									// The map is named after the file: "goblin_cave-2.png" becomes "goblin cave 2"
									setMapImportName(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim());
									const reader = new FileReader();
									reader.onload = progress => {
										if (progress.target) {
											const content = progress.target.result as string;
											setMapImportData(content);
										}
									};
									reader.readAsDataURL(file);
									return false;
								}}
							>
								<Button block={true}>
									<DownloadOutlined />
									Choose file
								</Button>
							</Upload>
							{
								mapImportData ?
									<>
										{
											mapImportType === 'image' ?
												<img
													style={{ width: '100%' }}
													src={mapImportData}
												/>
												:
												<video
													style={{ width: '100%' }}
													src={mapImportData}
													autoPlay={true}
													controls={false}
													loop={true}
													muted={true}
												/>
										}
										<Flex align='center' justify='space-between' gap={10}>
											<NumberSpin min={1} value={mapImportWidth} onChange={setMapImportWidth}>
												<Field orientation='vertical' label='Width' value={mapImportWidth} />
											</NumberSpin>
											<NumberSpin min={1} value={mapImportHeight} onChange={setMapImportHeight}>
												<Field orientation='vertical' label='Height' value={mapImportHeight} />
											</NumberSpin>
										</Flex>
										<Button block={true} type='primary' onClick={createImageMap}>Create</Button>
									</>
									: null
							}
						</Space>
					</Expander>,
					<Expander key='random' title='Generate a random map'>
						<Select
							style={{ width: '100%', marginTop: '15px' }}
							options={Collections.sort(MapGeneratorLogic.generators, g => g.label).map(g => ({ value: g.type, label: g.label, description: g.description }))}
							optionRender={option => <Field label={option.data.label} value={option.data.description} />}
							value={mapGenerateType}
							onChange={setMapGenerator}
						/>
						{
							mapGenerator?.variants ?
								<Segmented
									style={{ marginTop: '10px' }}
									block={true}
									options={mapGenerator.variants}
									value={mapGenerateVariant}
									onChange={setMapGenerateVariant}
								/>
								: null
						}
						<NumberSpin min={1} value={mapGenerateSize} onChange={setMapGenerateSize}>
							<Field orientation='vertical' label={mapGenerator?.sizeLabel ?? 'Size'} value={mapGenerateSize} />
						</NumberSpin>
						<Button block={true} type='primary' icon={<ThunderboltOutlined />} onClick={generateMap}>Generate</Button>
					</Expander>
				];
			default:
				return [];
		}
	};

	return (
		<>
			<Popover
				trigger='click'
				open={open}
				onOpenChange={setOpen}
				content={(
					<div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '400px' }}>
						<DestinationSelector sourcebooks={props.sourcebooks} sourcebookID={props.sourcebookID} setSourcebookID={props.setSourcebookID} />
						<Space orientation='vertical' style={{ width: '100%' }}>
							<Button type='primary' block={true} icon={<PlusOutlined />} onClick={() => create(null)}>Create</Button>
							<Upload
								style={{ width: '100%' }}
								accept={`.drawsteel-${props.category.toLowerCase()},.ds-${props.category.toLowerCase()}`}
								showUploadList={false}
								beforeUpload={file => {
									file
										.text()
										.then(json => {
											const e = JSON.parse(json) as Element;
											props.importElement(props.category, props.sourcebookID, e);
										});
									return false;
								}}
							>
								<Button block={true} icon={<DownloadOutlined />}>Import</Button>
							</Upload>
							{
								props.category === 'encounter' ?
									<Button block={true} icon={<SnippetsOutlined />} onClick={() => setCodeVisible(true)}>Paste a Share Code</Button>
									: null
							}
							{getOptions()}
						</Space>
					</div>
				)}
			>
				<Button type='primary'>
					Add
					<DownOutlined />
				</Button>
			</Popover>
			<Drawer open={codeVisible} onClose={() => setCodeVisible(false)} closeIcon={null} size={500}>
				<ImportCodeModal
					kind='encounter'
					sourcebooks={props.sourcebooks}
					onImport={element => {
						setCodeVisible(false);
						props.importElement(props.category, props.sourcebookID, element);
					}}
					onClose={() => setCodeVisible(false)}
				/>
			</Drawer>
		</>
	);
};
