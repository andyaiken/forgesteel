import { Alert, Button, Divider, Drawer, Flex, Segmented, Upload, notification } from 'antd';
import { AppFooter, FooterParams } from '@/components/panels/app-footer/app-footer';
import { ArrowRightOutlined, CopyOutlined, DownloadOutlined, EditOutlined, EyeInvisibleOutlined, EyeOutlined, FilterFilled, FilterOutlined, PlayCircleOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { ButtonConfig, ButtonGroup, DangerConfig, DropdownConfig } from '@/components/controls/button-group/button-group';
import { LibraryListState, useNavigation } from '@/hooks/use-navigation';
import { ReactNode, useEffect, useState } from 'react';
import { Sourcebook, SourcebookElementKind } from '@/models/sourcebook';
import { getRememberedDestination, rememberDestination, resolveDestination } from '@/components/pages/library/library-list/controls/destination-sourcebook';
import { useDataManager, useDirectorSourcebooks, useHiddenSourcebookIDs, useHomebrewSourcebooks, useOptions } from '@/contexts/data-context';
import { useLocation, useNavigate, useParams } from 'react-router';
import { AddBtn } from '@/components/pages/library/library-list/controls/add-btn';
import { Adventure } from '@/models/adventure';
import { AdventurePanel } from '@/components/panels/elements/adventure-panel/adventure-panel';
import { Ancestry } from '@/models/ancestry';
import { AncestryPanel } from '@/components/panels/elements/ancestry-panel/ancestry-panel';
import { AppHeader } from '@/components/panels/app-header/app-header';
import { Career } from '@/models/career';
import { CareerPanel } from '@/components/panels/elements/career-panel/career-panel';
import { ClassPanel } from '@/components/panels/elements/class-panel/class-panel';
import { Collections } from '@/utils/collections';
import { Complication } from '@/models/complication';
import { ComplicationPanel } from '@/components/panels/elements/complication-panel/complication-panel';
import { Culture } from '@/models/culture';
import { CulturePanel } from '@/components/panels/elements/culture-panel/culture-panel';
import { DestinationSelector } from '@/components/pages/library/library-list/controls/destination-selector';
import { Domain } from '@/models/domain';
import { DomainPanel } from '@/components/panels/elements/domain-panel/domain-panel';
import { Element } from '@/models/element';
import { Empty } from '@/components/controls/empty/empty';
import { Encounter } from '@/models/encounter';
import { EncounterPanel } from '@/components/panels/elements/encounter-panel/encounter-panel';
import { EncounterSheetPage } from '@/components/panels/classic-sheet/encounter-sheet/encounter-sheet-page';
import { EncounterSummary } from '@/components/pages/library/library-list/controls/encounter-summary';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { Extension } from '@/models/extension';
import { ExtensionChangeType } from '@/enums/extension-change-type';
import { ExtensionLogic } from '@/logic/extension-logic';
import { ExtensionPanel } from '@/components/panels/elements/extension-panel/extension-panel';
import { FactoryLogic } from '@/logic/factory-logic';
import { Format } from '@/utils/format';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { HeroClass } from '@/models/class';
import { Imbuement } from '@/models/imbuement';
import { ImbuementPanel } from '@/components/panels/elements/imbuement-panel/imbuement-panel';
import { Item } from '@/models/item';
import { ItemPanel } from '@/components/panels/elements/item-panel/item-panel';
import { Kit } from '@/models/kit';
import { KitPanel } from '@/components/panels/elements/kit-panel/kit-panel';
import { LibraryItemSheetPage } from '@/components/panels/classic-sheet/library-item-sheet/library-item-sheet-page';
import { LibraryLogic } from '@/logic/library-logic';
import { Modal } from '@/components/modals/modal/modal';
import { Monster } from '@/models/monster';
import { MonsterFilter } from '@/models/filter';
import { MonsterFilterPanel } from '@/components/panels/monster-filter/monster-filter-panel';
import { MonsterGroup } from '@/models/monster-group';
import { MonsterGroupPanel } from '@/components/panels/elements/monster-group-panel/monster-group-panel';
import { MonsterInfo } from '@/components/panels/token/token';
import { MonsterPanel } from '@/components/panels/elements/monster-panel/monster-panel';
import { Montage } from '@/models/montage';
import { MontagePanel } from '@/components/panels/elements/montage-panel/montage-panel';
import { MontageSheetPage } from '@/components/panels/classic-sheet/montage-sheet/montage-sheet-page';
import { Negotiation } from '@/models/negotiation';
import { NegotiationPanel } from '@/components/panels/elements/negotiation-panel/negotiation-panel';
import { NegotiationSheetPage } from '@/components/panels/classic-sheet/negotiation-sheet/negotiation-sheet-page';
import { PanelMode } from '@/enums/panel-mode';
import { Perk } from '@/models/perk';
import { PerkPanel } from '@/components/panels/elements/perk-panel/perk-panel';
import { Project } from '@/models/project';
import { ProjectPanel } from '@/components/panels/elements/project-panel/project-panel';
import { RecentLogic } from '@/logic/recent-logic';
import { RegionMap } from '@/models/region-map';
import { RegionMapPanel } from '@/components/panels/elements/region-map-panel/region-map-panel';
import { SearchBox } from '@/components/controls/text-input/text-input';
import { SelectorRow } from '@/components/panels/selector-row/selector-row';
import { SharedElementKind } from '@/logic/sharing-logic';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { SourcebookPanel } from '@/components/panels/elements/sourcebook-panel/sourcebook-panel';
import { SourcebookType } from '@/enums/sourcebook-type';
import { SubClass } from '@/models/subclass';
import { SubclassPanel } from '@/components/panels/elements/subclass-panel/subclass-panel';
import { TacticalMap } from '@/models/tactical-map';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { TacticalMapPanel } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';
import { Terrain } from '@/models/terrain';
import { TerrainPanel } from '@/components/panels/elements/terrain-panel/terrain-panel';
import { Title } from '@/models/title';
import { TitlePanel } from '@/components/panels/elements/title-panel/title-panel';
import { Toggle } from '@/components/controls/toggle/toggle';
import { UpdateLogic } from '@/logic/update/update-logic';
import { Utils } from '@/utils/utils';
import { ViewSelector } from '@/components/panels/view-selector/view-selector';
import { useIsSmall } from '@/hooks/use-is-small';
import { useTitle } from '@/hooks/use-title';

import './library-list-page.scss';

interface Props {
	sourcebooks: Sourcebook[];
	params: FooterParams;
	persistHomebrewSourcebook: (sourcebook: Sourcebook) => Promise<void>;
	replaceHomebrewSourcebook: (sourcebook: Sourcebook, all: Sourcebook[]) => Promise<void>;
	deleteHomebrewSourcebook: (sourcebook: Sourcebook) => Promise<void>;
	showMonster: (monster: Monster) => void;
	showEncounterTools: (encounter: Encounter, tool: string) => void;
	createElement: (kind: SourcebookElementKind, sourcebookID: string, element: Element | null, then?: 'edit' | 'show') => void;
	importElement: (kind: SourcebookElementKind, sourcebookID: string, element: Element) => void;
	moveElement: (kind: SourcebookElementKind, sourcebookID: string, element: Element) => void;
	deleteElement: (kind: SourcebookElementKind, sourcebookID: string, element: Element) => void;
	exportElementData: (category: string, element: Element) => void;
	copyElementCode: (kind: SharedElementKind, element: Element) => void;
	exportElementImage: (category: string, element: Element) => void;
	exportElementPdf: (category: string, element: Element, resolution: 'standard' | 'high') => void;
	startEncounter: (encounter: Encounter) => void;
	startMontage: (montage: Montage) => void;
	startNegotiation: (negotiation: Negotiation) => void;
	startMap: (map: TacticalMap) => void;
	startRegionMap: (map: RegionMap) => void;
}

export const LibraryListPage = (props: Props) => {
	const [ notify, notifyContext ] = notification.useNotification();
	const isSmall = useIsSmall();
	const navigation = useNavigation();
	const { kind, elementID } = useParams<{ kind: SourcebookElementKind, elementID: string }>();
	// Set when coming back from an element's editor. It's used once: the row to flash is kept here,
	// and the flag is taken out of the history, so reloading the page doesn't flash it again
	const location = useLocation();
	const routerNavigate = useNavigate();
	const returned = (location.state as LibraryListState | null)?.returned;
	const [ flashID ] = useState<string | null>(returned && elementID ? elementID : null);
	useEffect(() => {
		if (returned) {
			routerNavigate(location.pathname, { replace: true });
		}
	}, [ returned, location.pathname, routerNavigate ]);
	const [ category, setCategory ] = useState<SourcebookElementKind>(kind || 'ancestry');
	const [ selectedID, setSelectedID ] = useState<string | null>(elementID || null);
	const [ previousCategory, setPreviousCategory ] = useState<SourcebookElementKind | undefined>(kind);
	const [ previousSelectedID, setPreviousSelectedID ] = useState<string | null | undefined>(elementID);
	const [ searchTerm, setSearchTerm ] = useState<string>('');
	const [ selectedSourcebook, setSelectedSourcebook ] = useState<Sourcebook | null>(null);
	const [ view, setView ] = useState<string>('modern');
	const [ showMonsters, setShowMonsters ] = useState<boolean>(false);
	const [ showCulturesFromAncestries, setShowCulturesFromAncestries ] = useState<boolean>(false);
	const [ showSubclassesFromClasses, setShowSubclassesFromClasses ] = useState<boolean>(false);
	const [ showProjectsFromImbuements, setShowProjectsFromImbuements ] = useState<boolean>(false);
	const [ showProjectsFromItems, setShowProjectsFromItems ] = useState<boolean>(false);
	const [ showMonsterFilter, setShowMonsterFilter ] = useState<boolean>(false);
	const [ monsterFilter, setMonsterFilter ] = useState<MonsterFilter>(FactoryLogic.createMonsterFilter());
	const [ selectedDestinationID, setSelectedDestinationID ] = useState<string | null>(getRememberedDestination);
	const sourcebookID = resolveDestination(props.sourcebooks, selectedDestinationID);
	const setSourcebookID = (id: string) => {
		setSelectedDestinationID(id);
		rememberDestination(id);
	};
	const hiddenSourcebookIDs = useHiddenSourcebookIDs();
	const homebrewSourcebooks = useHomebrewSourcebooks();
	const dataManager = useDataManager();
	const options = useOptions();

	const setOption = (key: 'showLibrarySidebar' | 'showOfficialSourcebooksToolbar' | 'showThirdPartySourcebooksToolbar' | 'showHomebrewSourcebooksToolbar', value: boolean) => {
		const copy = Utils.copy(options);
		copy[key] = value;
		dataManager.saveOptions(copy);
	};
	// Encounters, maps and adventures are shown with their monster groups as the director's tools will see them;
	// everything else (monster groups especially) is shown as published
	const directorSourcebooks = useDirectorSourcebooks();
	useTitle('Library');

	if (kind !== previousCategory) {
		setCategory(kind || 'ancestry');
		setPreviousCategory(kind);
		setView('modern');
	}

	if (elementID !== previousSelectedID) {
		setSelectedID(elementID || null);
		setPreviousSelectedID(elementID);
	}

	const getList = (type: string) => {
		let list: Element[] = [];

		const getSourcebooks = () => {
			return props.sourcebooks.filter(sb => !hiddenSourcebookIDs.includes(sb.id));
		};

		switch (type) {
			case 'adventure':
				list = LibraryLogic.getAdventures(getSourcebooks(), searchTerm);
				break;
			case 'ancestry':
				list = LibraryLogic.getAncestries(getSourcebooks(), searchTerm);
				break;
			case 'career':
				list = LibraryLogic.getCareers(getSourcebooks(), searchTerm);
				break;
			case 'class':
				list = LibraryLogic.getClasses(getSourcebooks(), searchTerm);
				break;
			case 'complication':
				list = LibraryLogic.getComplications(getSourcebooks(), searchTerm);
				break;
			case 'culture':
				list = LibraryLogic.getCultures(getSourcebooks(), searchTerm, showCulturesFromAncestries);
				break;
			case 'domain':
				list = LibraryLogic.getDomains(getSourcebooks(), searchTerm);
				break;
			case 'encounter':
				list = LibraryLogic.getEncounters(getSourcebooks(), searchTerm);
				break;
			case 'extension':
				list = LibraryLogic.getExtensions(getSourcebooks(), searchTerm);
				break;
			case 'imbuement':
				list = LibraryLogic.getImbuements(getSourcebooks(), searchTerm);
				break;
			case 'item':
				list = LibraryLogic.getItems(getSourcebooks(), searchTerm);
				break;
			case 'kit':
				list = LibraryLogic.getKits(getSourcebooks(), searchTerm);
				break;
			case 'monster-group':
				list = showMonsters ?
					LibraryLogic.getMonsters(getSourcebooks(), searchTerm, monsterFilter)
					:
					LibraryLogic.getMonsterGroups(getSourcebooks(), searchTerm);
				break;
			case 'montage':
				list = LibraryLogic.getMontages(getSourcebooks(), searchTerm);
				break;
			case 'negotiation':
				list = LibraryLogic.getNegotiations(getSourcebooks(), searchTerm);
				break;
			case 'perk':
				list = LibraryLogic.getPerks(getSourcebooks(), searchTerm);
				break;
			case 'project':
				list = LibraryLogic.getProjects(getSourcebooks(), searchTerm, showProjectsFromImbuements, showProjectsFromItems);
				break;
			case 'region-map':
				list = LibraryLogic.getRegionMaps(getSourcebooks(), searchTerm);
				break;
			case 'subclass':
				list = LibraryLogic.getSubclasses(getSourcebooks(), searchTerm, showSubclassesFromClasses);
				break;
			case 'tactical-map':
				list = LibraryLogic.getTacticalMaps(getSourcebooks(), searchTerm);
				break;
			case 'terrain':
				list = LibraryLogic.getTerrainObjects(getSourcebooks(), searchTerm);
				break;
			case 'title':
				list = LibraryLogic.getTitles(getSourcebooks(), searchTerm);
				break;
		}

		return Collections.distinct(list, x => x.id);
	};

	// Runs one of the things an adventure's plot points hold, straight from the adventure
	const startAdventureElement = (kind: SourcebookElementKind, element: Element) => {
		switch (kind) {
			case 'encounter':
				props.startEncounter(element as Encounter);
				break;
			case 'montage':
				props.startMontage(element as Montage);
				break;
			case 'negotiation':
				props.startNegotiation(element as Negotiation);
				break;
			case 'tactical-map':
				props.startMap(element as TacticalMap);
				break;
			case 'region-map':
				props.startRegionMap(element as RegionMap);
				break;
		}
	};

	const getElementPanel = () => {
		let getPanel: (element: Element) => ReactNode = () => null;
		const cat = ((category === 'monster-group') && showMonsters) ? 'monster' : category;

		if (view === 'classic') {
			getPanel = (element: Element) => {
				switch (cat) {
					case 'encounter':
						return (
							<div style={{ padding: '20px', overflow: 'auto' }}>
								<EncounterSheetPage
									encounter={element as Encounter}
									sourcebooks={directorSourcebooks}
								/>
							</div>
						);
					case 'montage':
						return (
							<div style={{ padding: '20px', overflow: 'auto' }}>
								<MontageSheetPage
									montage={element as Montage}
								/>
							</div>
						);
					case 'negotiation':
						return (
							<div style={{ padding: '20px', overflow: 'auto' }}>
								<NegotiationSheetPage
									negotiation={element as Negotiation}
								/>
							</div>
						);
					case 'terrain':
					case 'monster':
					case 'monster-group':
						return (
							<div style={{ padding: '20px', overflow: 'auto' }}>
								<LibraryItemSheetPage
									category={cat}
									item={element}
								/>
							</div>
						);
				}

				return null;
			};
		} else {
			switch (category) {
				case 'adventure':
					getPanel = (element: Element) => <AdventurePanel key={element.id} adventure={element as Adventure} sourcebooks={directorSourcebooks} mode={PanelMode.Full} onStart={startAdventureElement} />;
					break;
				case 'ancestry':
					getPanel = (element: Element) => <AncestryPanel key={element.id} ancestry={element as Ancestry} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'career':
					getPanel = (element: Element) => <CareerPanel key={element.id} career={element as Career} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'class':
					getPanel = (element: Element) => <ClassPanel key={element.id} heroClass={element as HeroClass} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'complication':
					getPanel = (element: Element) => <ComplicationPanel key={element.id} complication={element as Complication} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'culture':
					getPanel = (element: Element) => <CulturePanel key={element.id} culture={element as Culture} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'domain':
					getPanel = (element: Element) => <DomainPanel key={element.id} domain={element as Domain} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'encounter':
					getPanel = (element: Element) => <EncounterPanel key={element.id} encounter={element as Encounter} sourcebooks={directorSourcebooks} mode={PanelMode.Full} showTools={tool => props.showEncounterTools(element as Encounter, tool)} />;
					break;
				case 'extension':
					getPanel = (element: Element) => <ExtensionPanel key={element.id} extension={element as Extension} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'imbuement':
					getPanel = (element: Element) => <ImbuementPanel key={element.id} imbuement={element as Imbuement} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'item':
					getPanel = (element: Element) => <ItemPanel key={element.id} item={element as Item} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'kit':
					getPanel = (element: Element) => <KitPanel key={element.id} kit={element as Kit} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'monster-group':
					getPanel = (element: Element) => {
						return showMonsters ?
							<MonsterPanel key={element.id} monster={element as Monster} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />
							:
							<MonsterGroupPanel key={element.id} monsterGroup={element as MonsterGroup} sourcebooks={props.sourcebooks} mode={PanelMode.Full} onSelectMonster={props.showMonster} />;
					};
					break;
				case 'montage':
					getPanel = (element: Element) => <MontagePanel key={element.id} montage={element as Montage} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'negotiation':
					getPanel = (element: Element) => <NegotiationPanel key={element.id} negotiation={element as Negotiation} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'perk':
					getPanel = (element: Element) => <PerkPanel key={element.id} perk={element as Perk} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'project':
					getPanel = (element: Element) => <ProjectPanel key={element.id} project={element as Project} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'region-map':
					getPanel = (element: Element) => <RegionMapPanel key={element.id} map={element as RegionMap} display='view' sourcebooks={directorSourcebooks} onStart={startAdventureElement} />;
					break;
				case 'subclass':
					getPanel = (element: Element) => <SubclassPanel key={element.id} subclass={element as SubClass} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'tactical-map':
					getPanel = (element: Element) => <TacticalMapPanel key={element.id} map={element as TacticalMap} sourcebooks={directorSourcebooks} display={TacticalMapDisplayType.DirectorView} mode={PanelMode.Full} />;
					break;
				case 'terrain':
					getPanel = (element: Element) => <TerrainPanel key={element.id} terrain={element as Terrain} showCustomizations={true} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
				case 'title':
					getPanel = (element: Element) => <TitlePanel key={element.id} title={element as Title} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />;
					break;
			}
		}

		return getPanel;
	};

	const getSidebar = () => {
		const getElementListHeader = () => {
			if (isSmall) {
				return null;
			}

			switch (category) {
				case 'monster-group':
					return (
						<div className='list-header'>
							<Flex align='center' justify='space-between' gap={5}>
								<Segmented
									style={{ flex: '1 1 0' }}
									block={true}
									options={[
										{ value: false, label: 'Groups' },
										{ value: true, label: 'Monsters' }
									]}
									value={showMonsters}
									onChange={setShowMonsters}
								/>
								<Button
									disabled={!showMonsters}
									icon={showMonsterFilter ? <FilterFilled style={{ color: 'var(--fs-accent)' }} /> : <FilterOutlined />}
									onClick={() => setShowMonsterFilter(!showMonsterFilter)}
								/>
							</Flex>
							{
								showMonsters && showMonsterFilter ?
									<div style={{ paddingTop: '5px' }}>
										<MonsterFilterPanel
											monsterFilter={monsterFilter}
											monsters={SourcebookLogic.getMonsters(props.sourcebooks)}
											includeNameFilter={false}
											includeOrgFilter={true}
											includeEVFilter={true}
											onChange={setMonsterFilter}
										/>
									</div>
									: null
							}
						</div>
					);
				case 'culture':
					return (
						<div className='list-header'>
							<Toggle style={{ margin: '0' }} label='Include cultures from ancestries' value={showCulturesFromAncestries} onChange={setShowCulturesFromAncestries} />
						</div>
					);
				case 'project':
					return (
						<div className='list-header'>
							<Toggle style={{ margin: '0' }} label='Include projects from imbuements' value={showProjectsFromImbuements} onChange={setShowProjectsFromImbuements} />
							<Toggle style={{ margin: '0' }} label='Include projects from items' value={showProjectsFromItems} onChange={setShowProjectsFromItems} />
						</div>
					);
				case 'subclass':
					return (
						<div className='list-header'>
							<Toggle style={{ margin: '0' }} label='Include subclasses from classes' value={showSubclassesFromClasses} onChange={setShowSubclassesFromClasses} />
						</div>
					);
			}

			return null;
		};

		const getListItemContent = (element: Element) => {
			if ((category === 'monster-group') && showMonsters) {
				return <MonsterInfo monster={element as Monster} />;
			}

			const name = element.name || `Unnamed ${Format.elementKind(category)}`;

			if (category === 'encounter') {
				return (
					<>
						<div>{name}</div>
						<EncounterSummary encounter={element as Encounter} sourcebooks={directorSourcebooks} />
					</>
				);
			}

			return name;
		};

		const getElementListItems = () => {
			const listItems: ReactNode[] = [];

			const headers = getList(category).map(item => LibraryLogic.getGroupHeader(item, category, props.sourcebooks));
			const distinctHeaders = Collections.distinct(headers, x => x);
			const sortedHeaders = Collections.sort(distinctHeaders, x => x || '');
			sortedHeaders.forEach(header => {
				if (header) {
					listItems.push(
						<HeaderText key={`${header}-header`} level={3}>{header || 'List'}</HeaderText>
					);
				}

				const items = getList(category).filter(item => LibraryLogic.getGroupHeader(item, category, props.sourcebooks) === header);

				items.forEach(a => {
					listItems.push(
						<SelectorRow
							key={a.id}
							selected={selectedID === a.id}
							flash={a.id === flashID}
							content={getListItemContent(a)}
							info={LibraryLogic.getInfo(a, category, showMonsters)}
							onSelect={() => {
								if (isSmall) {
									setOption('showLibrarySidebar', false);
								}
								navigation.goToLibrary(category, a.id);
							}}
						/>
					);
				});

				if (items.length === 0) {
					listItems.push(
						<Empty key={`${header}-empty`} />
					);
				}
			});

			if (listItems.length === 0) {
				listItems.push(
					<Empty key='empty' />
				);
			}

			return listItems;
		};

		const playerCategories: { kind: SourcebookElementKind, label: string }[] = [
			{
				kind: 'ancestry',
				label: 'Ancestries'
			},
			{
				kind: 'career',
				label: 'Careers'
			},
			{
				kind: 'class',
				label: 'Classes'
			},
			{
				kind: 'complication',
				label: 'Complications'
			},
			{
				kind: 'culture',
				label: 'Cultures'
			},
			{
				kind: 'domain',
				label: 'Domains'
			},
			{
				kind: 'imbuement',
				label: 'Imbuements'
			},
			{
				kind: 'item',
				label: 'Items'
			},
			{
				kind: 'kit',
				label: 'Kits'
			},
			{
				kind: 'perk',
				label: 'Perks'
			},
			{
				kind: 'project',
				label: 'Projects'
			},
			{
				kind: 'subclass',
				label: 'Subclasses'
			},
			{
				kind: 'title',
				label: 'Titles'
			}
		];

		const directorCategories: { kind: SourcebookElementKind, label: string }[] = [
			{
				kind: 'adventure',
				label: 'Adventures'
			},
			{
				kind: 'encounter',
				label: 'Encounters'
			},
			{
				kind: 'monster-group',
				label: showMonsters ? 'Monsters' : 'Monster Groups'
			},
			{
				kind: 'montage',
				label: 'Montages'
			},
			{
				kind: 'negotiation',
				label: 'Negotiations'
			},
			{
				kind: 'region-map',
				label: 'Regional Maps'
			},
			{
				kind: 'tactical-map',
				label: 'Tactical Maps'
			},
			{
				kind: 'terrain',
				label: 'Terrain'
			}
		];

		// Extensions change elements from both lists, so they get a section of their own
		const homebrewCategories: { kind: SourcebookElementKind, label: string }[] = [
			{
				kind: 'extension',
				label: 'Extensions'
			}
		];

		let className = 'selection-sidebar';
		if (isSmall) {
			className += ' full-width';
		}

		return (
			<div className={className}>
				{
					options.showLibrarySidebar ?
						<div className='selection-content'>
							<div className='selection-list'>
								<HeaderText level={3}>For Players</HeaderText>
								{playerCategories.map(c => <SelectorRow key={c.kind} selected={category === c.kind} content={c.label} info={getList(c.kind).length} onSelect={() => navigation.goToLibrary(c.kind)} />)}
								<HeaderText level={3}>For Directors</HeaderText>
								{directorCategories.map(c => <SelectorRow key={c.kind} selected={category === c.kind} content={c.label} info={getList(c.kind).length} onSelect={() => navigation.goToLibrary(c.kind)} />)}
								<HeaderText level={3}>For Homebrewers</HeaderText>
								{homebrewCategories.map(c => <SelectorRow key={c.kind} selected={category === c.kind} content={c.label} info={getList(c.kind).length} onSelect={() => navigation.goToLibrary(c.kind)} />)}
							</div>
							<div className='selection-list'>
								{getElementListHeader()}
								{getElementListItems()}
							</div>
						</div>
						: null
				}
			</div>
		);
	};

	const getElementToolbarItems = () => {
		const element = getList(category).find(item => item.id == selectedID);
		if (!element) {
			return [];
		}

		// Changes to this element can go in an extension, rather than a copy of the whole thing
		const getNewExtension = () => {
			const targetKind = ExtensionLogic.getTargetKind(category);
			if (!targetKind || ((category === 'monster-group') && showMonsters)) {
				// In the monster view, the element is a monster rather than its group
				return null;
			}

			const extension = FactoryLogic.createExtension();
			extension.name = `${element.name || 'Unnamed Element'} Extension`;
			extension.targetKind = targetKind;
			extension.targetID = element.id;

			return extension;
		};

		const getExtend = () => {
			const extension = getNewExtension();
			if (!extension) {
				return null;
			}

			return {
				type: 'dropdown',
				label: isSmall ? undefined : 'Extend',
				tooltip: 'Extend',
				icon: <PlusOutlined />,
				popover: (
					<div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '300px' }}>
						<div>Create an extension that {ExtensionLogic.getChangeSummary(extension.targetKind)}, without copying it.</div>
						<DestinationSelector sourcebooks={props.sourcebooks} sourcebookID={sourcebookID} setSourcebookID={setSourcebookID} />
						<Button type='primary' onClick={() => props.createElement('extension', sourcebookID, extension)}>Create Extension</Button>
					</div>
				)
			} as DropdownConfig;
		};

		const sourcebook = LibraryLogic.getSourcebook(element, category, props.sourcebooks, showMonsters);
		if (!sourcebook) {
			if (category === 'subclass') {
				const c = SourcebookLogic.getClasses(props.sourcebooks).find(c => c.subclasses.some(sc => sc.id === element.id));
				if (c) {
					return [
						{
							type: 'button',
							label: `Open ${c.name}`,
							onClick: () => navigation.goToLibrary('class', c.id)
						} as ButtonConfig,
						getExtend()
					].filter(item => !!item);
				}
			}

			return [];
		}

		const getStart = () => {
			switch (category) {
				case 'encounter':
					return {
						type: 'button',
						label: isSmall ? undefined : 'Start',
						tooltip: 'Start',
						icon: <PlayCircleOutlined />,
						onClick: () => props.startEncounter(element as Encounter)
					} as ButtonConfig;
				case 'montage':
					return {
						type: 'button',
						label: isSmall ? undefined : 'Start',
						tooltip: 'Start',
						icon: <PlayCircleOutlined />,
						onClick: () => props.startMontage(element as Montage)
					} as ButtonConfig;
				case 'negotiation':
					return {
						type: 'button',
						label: isSmall ? undefined : 'Start',
						tooltip: 'Start',
						icon: <PlayCircleOutlined />,
						onClick: () => props.startNegotiation(element as Negotiation)
					} as ButtonConfig;
				case 'tactical-map':
					return {
						type: 'button',
						label: isSmall ? undefined : 'Start',
						tooltip: 'Start',
						icon: <PlayCircleOutlined />,
						onClick: () => props.startMap(element as TacticalMap)
					} as ButtonConfig;
				case 'region-map':
					return {
						type: 'button',
						label: isSmall ? undefined : 'Start',
						tooltip: 'Start',
						icon: <PlayCircleOutlined />,
						onClick: () => props.startRegionMap(element as RegionMap)
					} as ButtonConfig;
			}

			return null;
		};

		const getCreateHomebrew = () => {
			if ((category === 'monster-group') && showMonsters) {
				return {
					type: 'dropdown',
					label: isSmall ? undefined : 'Homebrew',
					tooltip: 'Homebrew',
					icon: <CopyOutlined />,
					popover: (
						<Alert
							type='info'
							showIcon={true}
							title='To create a homebrew version of this monster, switch to Group view.'
							action={<Button style={{ marginLeft: '5px' }} onClick={() => setShowMonsters(false)}>Switch</Button>}
						/>
					)
				} as DropdownConfig;
			}

			if (sourcebook.type !== SourcebookType.Homebrew) {
				const extension = getNewExtension();

				return {
					type: 'dropdown',
					label: isSmall ? undefined : 'Homebrew',
					tooltip: 'Homebrew',
					icon: <CopyOutlined />,
					popover: (
						<div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '300px', maxWidth: '400px' }}>
							{
								extension ?
									<div>A homebrew version is a copy of this {ExtensionLogic.getTargetKindName(extension.targetKind).toLowerCase()} that you can change however you like. An extension {ExtensionLogic.getChangeSummary(extension.targetKind)}, without copying it.</div>
									: null
							}
							<DestinationSelector sourcebooks={props.sourcebooks} sourcebookID={sourcebookID} setSourcebookID={setSourcebookID} />
							<Button type='primary' block={true} icon={<CopyOutlined />} onClick={() => props.createElement(category, sourcebookID, element)}>Create Homebrew Version</Button>
							{
								extension ?
									<Button block={true} icon={<PlusOutlined />} onClick={() => props.createElement('extension', sourcebookID, extension)}>Create Extension</Button>
									: null
							}
						</div>
					)
				} as DropdownConfig;
			}

			return null;
		};

		const getEdit = () => {
			if (sourcebook.type !== SourcebookType.Homebrew) {
				return null;
			}

			return {
				type: 'button',
				label: isSmall ? undefined : 'Edit',
				tooltip: 'Edit',
				icon: <EditOutlined />,
				onClick: () => navigation.goToLibraryEdit(category, sourcebook.id, element.id)
			} as ButtonConfig;
		};

		const getCopy = () => {
			if (sourcebook.type !== SourcebookType.Homebrew) {
				return null;
			}

			return {
				type: 'dropdown',
				label: isSmall ? undefined : 'Copy',
				tooltip: 'Copy',
				icon: <CopyOutlined />,
				popover: (
					<div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '300px' }}>
						<DestinationSelector sourcebooks={props.sourcebooks} sourcebookID={sourcebookID} setSourcebookID={setSourcebookID} />
						<Button type='primary' onClick={() => props.createElement(category, sourcebookID, element)}>Create a Copy</Button>
					</div>
				)
			} as DropdownConfig;
		};

		const getMove = () => {
			if (sourcebook.type !== SourcebookType.Homebrew) {
				return null;
			}

			return {
				type: 'dropdown',
				label: isSmall ? undefined : 'Move',
				tooltip: 'Move',
				icon: <ArrowRightOutlined />,
				popover: (
					<div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '300px' }}>
						<div>This currently lives in <b>{sourcebook.name || 'Unnamed Sourcebook'}</b>.</div>
						<DestinationSelector sourcebooks={props.sourcebooks} sourcebookID={sourcebookID} setSourcebookID={setSourcebookID} />
						<Button type='primary' disabled={sourcebook.id === sourcebookID} onClick={() => props.moveElement(category, sourcebookID, element)}>Move</Button>
					</div>
				)
			} as DropdownConfig;
		};

		const getExport = () => {
			const cat = ((category === 'monster-group') && showMonsters) ? 'monster' : category;

			let canExportAsImage = false;
			let canExportAsPDF = false;
			switch (cat) {
				case 'encounter':
				case 'montage':
				case 'negotiation':
				case 'terrain':
				case 'monster':
				case 'monster-group':
					canExportAsImage = false;
					canExportAsPDF = true;
					break;
			}

			const imageOrPDF = canExportAsImage || canExportAsPDF ?
				view === 'classic' ?
					<>
						{
							canExportAsImage ?
								<>
									<Button onClick={() => props.exportElementImage(cat, element)}>
										Export As Image
									</Button>
								</>
								: null
						}
						{canExportAsImage && canExportAsPDF ? <Divider /> : null}
						{
							canExportAsPDF ?
								<>
									<Button onClick={() => props.exportElementPdf(cat, element, 'standard')}>
										Export As PDF
									</Button>
									<Button onClick={() => props.exportElementPdf(cat, element, 'high')}>
										Export As PDF (high res)
									</Button>
								</>
								: null
						}
					</>
					:
					<Alert
						type='info'
						showIcon={true}
						title='If you want to export as a PDF, switch to Classic view.'
						action={<Button onClick={() => setView('classic')}>Classic</Button>}
					/>
				: null;

			const externalContent = LibraryLogic.getExternalContent(element, category, props.sourcebooks);

			return {
				type: 'dropdown',
				label: isSmall ? undefined : 'Export',
				tooltip: 'Export',
				icon: <UploadOutlined />,
				popover: (
					<div style={{ width: '310px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
						{imageOrPDF}
						{imageOrPDF ? <Divider /> : null}
						{
							externalContent.length > 0 ?
								<Alert
									type='warning'
									title={
										<>
											<HeaderText level={3}>External Content</HeaderText>
											<div>Some homebrew content used in this {cat} is located in a different sourcebook.</div>
											<div>The exported file won't contain the following items:</div>
											<ul>
												{externalContent.map(ec => <li key={ec.element.id}><b>{ec.element.name}</b> in {ec.sourcebook.name}</li>)}
											</ul>
										</>
									}
								/>
								: null
						}
						<Button onClick={() => props.exportElementData(cat, element)}>
							Export as Data
						</Button>
						{
							[ 'item', 'monster', 'title', 'encounter' ].includes(cat) ?
								<Button onClick={() => props.copyElementCode(cat as SharedElementKind, element)}>
									Copy Share Code
								</Button>
								: null
						}
					</div>
				)
			} as DropdownConfig;
		};

		const getDelete = () => {
			if (sourcebook.type !== SourcebookType.Homebrew) {
				return null;
			}

			const elements = [ element ];
			if (category === 'class') {
				const c = element as HeroClass;
				if (c.subclasses) {
					elements.push(...c.subclasses);
				} else {
					// This is a subclass, not a class - can't be deleted here
					return null;
				}
			}
			if (category === 'monster-group') {
				const g = element as MonsterGroup;
				if (g.monsters) {
					elements.push(...g.monsters);
				} else {
					// This is a monster, not a group - can't be deleted here
					return null;
				}
			}
			if (category === 'extension') {
				// Encounters can use the monsters an extension adds, just as they can a group's own
				(element as Extension).changes.forEach(c => {
					if (c.type === ExtensionChangeType.AddMonster) {
						elements.push(c.data.monster);
					}
				});
			}

			const used: { element: Element, container: Element }[] = [];
			elements.forEach(e => {
				SourcebookLogic.getUsedIn(props.sourcebooks, e.id)
					.filter(x => !elements.map(e => e.id).includes(x.id))
					.forEach(x => {
						used.push({ element: e, container: x });
					});
			});

			let msg = undefined;
			if (used.length > 0) {
				msg = (
					<>
						<div>Cannot delete:</div>
						<ul>
							{
								used.map(x => (
									<li key={x.element.id}>
										<b>{x.element.name || 'Unnamed Element'}</b> is used in <b>{x.container.name || 'Unnamed Element'}</b>
									</li>
								))
							}
						</ul>
					</>
				);
			}

			return {
				type: 'danger',
				label: isSmall ? undefined : 'Delete',
				disabled: !!msg,
				disabledMessage: msg,
				onClick: () => props.deleteElement(category, sourcebook.id, element)
			} as DangerConfig;
		};

		return [
			getStart(),
			getCreateHomebrew() || getExtend(),
			getEdit(),
			getCopy(),
			getMove(),
			getExport(),
			getDelete()
		].filter(item => !!item);
	};

	const getViewSelector = () => {
		if (!selectedID) {
			return null;
		}

		switch (category) {
			case 'tactical-map':
			case 'region-map':
				return null;
			case 'encounter':
			case 'montage':
			case 'negotiation':
			case 'terrain':
			case 'monster-group':
				return (
					<ViewSelector
						mode='classic'
						value={view}
						onChange={setView}
					/>
				);
			default:
				return (
					<ViewSelector
						mode='printable'
						value={view}
						onChange={value => {
							if (value === 'print') {
								const sourcebook = props.sourcebooks.find(sb => SourcebookLogic.getElements(sb).map(e => e.element.id).includes(selectedID));
								if (sourcebook) {
									navigation.goToLibraryPrint(category, sourcebook.id, selectedID);
								}
							}
						}}
					/>
				);
		}
	};

	const getExtendedBy = (element: Element) => {
		const targetKind = ExtensionLogic.getTargetKind(category);
		if (!targetKind || (view !== 'modern')) {
			return null;
		}

		const extensions = ExtensionLogic.getExtensionsFor([ element.id ], props.sourcebooks.filter(sb => !hiddenSourcebookIDs.includes(sb.id)));
		if (extensions.length === 0) {
			return null;
		}

		return (
			<Alert
				style={{ margin: '0 20px 10px 20px' }}
				type='info'
				showIcon={true}
				title={
					<>
						<div>This {ExtensionLogic.getTargetKindName(targetKind).toLowerCase()} is extended by:</div>
						<ul style={{ margin: 0 }}>
							{
								extensions.map(e => (
									<li key={e.extension.id}>
										<Button type='link' size='small' style={{ padding: 0 }} onClick={() => navigation.goToLibrary('extension', e.extension.id)}>
											{e.extension.name || 'Unnamed Extension'}
										</Button>
										{' '}in {e.sourcebook.name || 'Unnamed Sourcebook'}
									</li>
								))
							}
						</ul>
					</>
				}
			/>
		);
	};

	const selected = getList(category).find(item => item.id == selectedID);
	const getPanel = getElementPanel();

	// Remembered for the welcome page's recently viewed list. In monster view the selection is a single monster, which the Library can't reopen from a link, so its group is remembered instead.
	const recentID = selected ? (((category === 'monster-group') && showMonsters) ? SourcebookLogic.getMonsterGroup(props.sourcebooks, selected.id)?.id : selected.id) : undefined;
	useEffect(() => {
		if (recentID) {
			RecentLogic.add({ type: 'element', kind: category, id: recentID });
		}
	}, [ category, recentID ]);

	const setSourcebookVisibility = (sourcebook: Sourcebook, visible: boolean) => {
		const hiddenIDs = visible ?
			hiddenSourcebookIDs.filter(id => id !== sourcebook.id)
			:
			[ ...hiddenSourcebookIDs, sourcebook.id ];

		dataManager.saveHiddenSourcebookIDs(hiddenIDs).catch(err => {
			console.error(err);
			notify.error({
				title: 'Error saving sourcebook visibility',
				description: Utils.getErrorMessage(err),
				placement: 'top'
			});
		});
	};

	const createSourcebook = () => {
		const sourcebook = FactoryLogic.createSourcebook();
		props.persistHomebrewSourcebook(sourcebook);
		setSelectedSourcebook(sourcebook);
	};

	const importSourcebook = (file: File) => {
		file.text()
			.then(json => {
				const sourcebook = JSON.parse(json.replace(/^\uFEFF/, '')) as Sourcebook;
				sourcebook.id = Utils.guid();
				UpdateLogic.updateSourcebook(sourcebook);
				props.persistHomebrewSourcebook(sourcebook);
			})
			.catch(err => {
				notify.error({
					title: 'Unable to import sourcebook',
					description: err instanceof Error ? err.message : String(err),
					placement: 'top'
				});
			});
	};

	const getSourcebookToolbar = (title: string, sourcebooks: Sourcebook[], showActions: boolean) => {
		return (
			<div className='sourcebook-toolbar'>
				<div className='sourcebook-toolbar-heading'>{title}</div>
				<div className='sourcebook-toolbar-list'>
					{
						Collections.sort(sourcebooks, sb => `${sb.type}-${sb.name}`).map(sourcebook => {
							const visible = !hiddenSourcebookIDs.includes(sourcebook.id);
							const isDestination = sourcebook.type === SourcebookType.Homebrew && sourcebook.id === sourcebookID;
							const name = sourcebook.name || 'Unnamed Sourcebook';

							return (
								<div key={sourcebook.id} className='sourcebook-toolbar-item' title={sourcebook.description}>
									<Button
										type='text'
										className={visible ? 'sourcebook-toolbar-sourcebook' : 'sourcebook-toolbar-sourcebook is-hidden'}
										title={isDestination ? 'Current homebrew destination' : undefined}
										aria-label={isDestination ? `${name}, current homebrew destination` : undefined}
										onClick={() => setSelectedSourcebook(sourcebook)}
									>
										<span style={{ fontWeight: isDestination ? 600 : undefined }}>{name}</span>
										<span className='sourcebook-toolbar-type'>{sourcebook.type}</span>
									</Button>
									<Button
										type='text'
										title={`${visible ? 'Hide' : 'Show'} ${sourcebook.name || 'Unnamed Sourcebook'}`}
										aria-label={`${visible ? 'Hide' : 'Show'} ${sourcebook.name || 'Unnamed Sourcebook'}`}
										icon={visible ? <EyeOutlined /> : <EyeInvisibleOutlined />}
										onClick={() => setSourcebookVisibility(sourcebook, !visible)}
									/>
								</div>
							);
						})
					}
					{
						sourcebooks.length === 0 ?
							<div className='ds-text dimmed-text'>No sourcebooks</div>
							: null
					}
				</div>
				{
					showActions ?
						<div className='sourcebook-toolbar-actions'>
							<ButtonGroup
								buttons={[
									{
										type: 'button',
										label: 'Add',
										icon: <PlusOutlined />,
										onClick: createSourcebook
									},
									{
										type: 'control',
										control: (
											<Upload
												accept='.drawsteel-sourcebook,.ds-sourcebook'
												showUploadList={false}
												beforeUpload={file => {
													importSourcebook(file);
													return false;
												}}
											>
												<Button type='text' title='Import a sourcebook' icon={<DownloadOutlined />}>Import</Button>
											</Upload>
										)
									}
								]}
							/>
						</div>
						: null
				}
			</div>
		);
	};

	return (
		<ErrorBoundary>
			<div className='library-list-page'>
				<AppHeader subheader='Library'>
					<ButtonGroup
						buttons={[
							{
								type: 'control',
								control: <SearchBox searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
							},
							{
								type: 'control',
								control: (
									<AddBtn
										category={category}
										sourcebooks={directorSourcebooks}
										showMonsters={showMonsters}
										sourcebookID={sourcebookID}
										setShowMonsters={setShowMonsters}
										setSourcebookID={setSourcebookID}
										createElement={props.createElement}
										importElement={props.importElement}
									/>
								)
							},
							...getElementToolbarItems(),
							{ type: 'control', control: getViewSelector() },
							{
								type: 'dropdown',
								label: 'View',
								popover: (
									<div className='sourcebook-toolbar-options'>
										<Toggle
											label='Sidebar'
											value={options.showLibrarySidebar}
											onChange={value => setOption('showLibrarySidebar', value)}
										/>
										<div className='ds-text bold-text'>Sourcebooks</div>
										<Toggle
											label='Official'
											value={options.showOfficialSourcebooksToolbar}
											onChange={value => setOption('showOfficialSourcebooksToolbar', value)}
										/>
										<Toggle
											label='Third Party and Community'
											value={options.showThirdPartySourcebooksToolbar}
											onChange={value => setOption('showThirdPartySourcebooksToolbar', value)}
										/>
										<Toggle
											label='Homebrew'
											value={options.showHomebrewSourcebooksToolbar}
											onChange={value => setOption('showHomebrewSourcebooksToolbar', value)}
										/>
									</div>
								)
							}
						]}
					/>
				</AppHeader>
				<ErrorBoundary>
					{
						options.showOfficialSourcebooksToolbar ?
							getSourcebookToolbar(
								'Official Sourcebooks',
								props.sourcebooks.filter(sourcebook => sourcebook.type === SourcebookType.Official),
								false
							)
							: null
					}
					{
						options.showThirdPartySourcebooksToolbar ?
							getSourcebookToolbar(
								'Third Party and Community',
								props.sourcebooks.filter(sourcebook => [ SourcebookType.ThirdParty, SourcebookType.Community ].includes(sourcebook.type)),
								false
							)
							: null
					}
					{
						options.showHomebrewSourcebooksToolbar ?
							getSourcebookToolbar(
								'Homebrew Sourcebooks',
								props.sourcebooks.filter(sourcebook => sourcebook.type === SourcebookType.Homebrew),
								true
							)
							: null
					}
					<div className='library-list-page-content'>
						{getSidebar()}
						{
							isSmall && options.showLibrarySidebar ?
								null
								:
								<div className='element-selected'>
									{
										selected ?
											<>
												{getExtendedBy(selected)}
												{getPanel(selected)}
											</>
											:
											<Empty text='Nothing selected' />
									}
								</div>
						}
					</div>
				</ErrorBoundary>
				<Drawer open={!!selectedSourcebook} onClose={() => setSelectedSourcebook(null)} closeIcon={null} size={500}>
					{
						selectedSourcebook ?
							<Modal
								content={
									<div style={{ padding: '0 20px 20px 20px' }}>
										<SourcebookPanel
											sourcebook={selectedSourcebook}
											sourcebooks={props.sourcebooks}
											mode={PanelMode.Full}
											showEditButtons={true}
											onChange={props.persistHomebrewSourcebook}
											onReplace={sourcebook => {
												const allHomebrew = [
													...homebrewSourcebooks.filter(item => item.id !== sourcebook.id),
													sourcebook
												];
												setSelectedSourcebook(sourcebook);
												props.replaceHomebrewSourcebook(sourcebook, allHomebrew);
											}}
											onDelete={sourcebook => {
												setSelectedSourcebook(null);
												props.deleteHomebrewSourcebook(sourcebook);
											}}
										/>
									</div>
								}
								onClose={() => setSelectedSourcebook(null)}
							/>
							: null
					}
				</Drawer>
				{notifyContext}
				<AppFooter
					page='library'
					hero={null}
					params={props.params}
				/>
			</div>
		</ErrorBoundary>
	);
};
