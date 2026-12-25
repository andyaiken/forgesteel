import { AppFooter, FooterParams } from '@/components/panels/app-footer/app-footer';
import { CloseOutlined, SaveOutlined } from '@ant-design/icons';
import { EditorReturn, LibraryEditState, useNavigation } from '@/hooks/use-navigation';
import { Sourcebook, SourcebookElementKind } from '@/models/sourcebook';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { Adventure } from '@/models/adventure';
import { AdventureEditPanel } from '@/components/panels/edit/adventure-edit/adventure-edit-panel';
import { Alert } from 'antd';
import { Ancestry } from '@/models/ancestry';
import { AncestryEditPanel } from '@/components/panels/edit/ancestry-edit/ancestry-edit-panel';
import { AppHeader } from '@/components/panels/app-header/app-header';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { Career } from '@/models/career';
import { CareerEditPanel } from '@/components/panels/edit/career-edit/career-edit-panel';
import { ClassEditPanel } from '@/components/panels/edit/class-edit/class-edit-panel';
import { Complication } from '@/models/complication';
import { ComplicationEditPanel } from '@/components/panels/edit/complication-edit/complication-edit-panel';
import { Culture } from '@/models/culture';
import { CultureEditPanel } from '@/components/panels/edit/culture-edit/culture-edit-panel';
import { Domain } from '@/models/domain';
import { DomainEditPanel } from '@/components/panels/edit/domain-edit/domain-edit-panel';
import { Element } from '@/models/element';
import { Encounter } from '@/models/encounter';
import { EncounterEditPanel } from '@/components/panels/edit/encounter-edit/encounter-edit-panel';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { Extension } from '@/models/extension';
import { ExtensionEditPanel } from '@/components/panels/edit/extension-edit/extension-edit-panel';
import { FeatureEditPanel } from '@/components/panels/edit/feature-edit/feature-edit-panel';
import { Format } from '@/utils/format';
import { HeroClass } from '@/models/class';
import { Imbuement } from '@/models/imbuement';
import { ImbuementEditPanel } from '@/components/panels/edit/imbuement-edit/imbuement-edit-panel';
import { Item } from '@/models/item';
import { ItemEditPanel } from '@/components/panels/edit/item-edit/item-edit-panel';
import { Kit } from '@/models/kit';
import { KitEditPanel } from '@/components/panels/edit/kit-edit/kit-edit-panel';
import { Monster } from '@/models/monster';
import { MonsterGroup } from '@/models/monster-group';
import { MonsterGroupEditPanel } from '@/components/panels/edit/monster-group-edit/monster-group-edit-panel';
import { Montage } from '@/models/montage';
import { MontageEditPanel } from '@/components/panels/edit/montage-edit/montage-edit-panel';
import { Negotiation } from '@/models/negotiation';
import { NegotiationEditPanel } from '@/components/panels/edit/negotiation-edit/negotiation-edit-panel';
import { PanelMode } from '@/enums/panel-mode';
import { Perk } from '@/models/perk';
import { Project } from '@/models/project';
import { ProjectEditPanel } from '@/components/panels/edit/project-edit/project-edit';
import { RegionMap } from '@/models/region-map';
import { RegionMapPanel } from '@/components/panels/elements/region-map-panel/region-map-panel';
import { SubClass } from '@/models/subclass';
import { SubClassEditPanel } from '@/components/panels/edit/subclass-edit/subclass-edit-panel';
import { TacticalMap } from '@/models/tactical-map';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { TacticalMapPanel } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';
import { Terrain } from '@/models/terrain';
import { TerrainEditPanel } from '@/components/panels/edit/terrain-edit/terrain-edit-panel';
import { Title } from '@/models/title';
import { TitleEditPanel } from '@/components/panels/edit/title-edit/title-edit-panel';
import { Utils } from '@/utils/utils';
import { useDirectorSourcebooks } from '@/contexts/data-context';
import { useIsSmall } from '@/hooks/use-is-small';
import { useTitle } from '@/hooks/use-title';

import './library-edit-page.scss';

interface Props {
	sourcebooks: Sourcebook[];
	params: FooterParams;
	showMonster: (monster: Monster, monsterGroup: MonsterGroup) => void;
	showTerrain: (terrain: Terrain, upgradeIDs: string[]) => void;
	saveChanges: (kind: SourcebookElementKind, sourcebookID: string, element: Element, returnTo?: EditorReturn) => void;
	createInAdventure: (sourcebookID: string, adventure: Adventure, plotPointID: string, kind: 'encounter' | 'montage' | 'negotiation' | 'tactical-map', element: Element) => void;
	editFromAdventure: (adventureSourcebookID: string, adventure: Adventure, plotPointID: string, kind: SourcebookElementKind, sourcebookID: string, elementID: string) => void;
}

export const LibraryEditPage = (props: Props) => {
	const isSmall = useIsSmall();
	// Encounters, maps and adventures are edited with their monster groups as the director's tools will see them
	const directorSourcebooks = useDirectorSourcebooks();
	const navigation = useNavigation();
	const { kind, sourcebookID, elementID } = useParams<{ kind: SourcebookElementKind, sourcebookID: string, elementID: string }>();
	// Set when this editor was opened from another one (an adventure's, say), and goes back there when it's done with
	const location = useLocation();
	const routerNavigate = useNavigate();
	const locationState = location.state as LibraryEditState | null;
	const returnTo = locationState?.returnTo;

	const findOriginal = (): Element | undefined => {
		const sourcebook = props.sourcebooks.find(s => s.id === sourcebookID);
		if (!sourcebook) {
			return undefined;
		}

		switch (kind) {
			case 'adventure':
				return sourcebook.adventures.find(e => e.id === elementID);
			case 'ancestry':
				return sourcebook.ancestries.find(e => e.id === elementID);
			case 'career':
				return sourcebook.careers.find(e => e.id === elementID);
			case 'class':
				return sourcebook.classes.find(e => e.id === elementID);
			case 'complication':
				return sourcebook.complications.find(e => e.id === elementID);
			case 'culture':
				return sourcebook.cultures.find(e => e.id === elementID);
			case 'domain':
				return sourcebook.domains.find(e => e.id === elementID);
			case 'encounter':
				return sourcebook.encounters.find(e => e.id === elementID);
			case 'extension':
				return sourcebook.extensions.find(e => e.id === elementID);
			case 'item':
				return sourcebook.items.find(e => e.id === elementID);
			case 'imbuement':
				return sourcebook.imbuements.find(e => e.id === elementID);
			case 'kit':
				return sourcebook.kits.find(e => e.id === elementID);
			case 'monster-group':
				return sourcebook.monsterGroups.find(e => e.id === elementID);
			case 'montage':
				return sourcebook.montages.find(e => e.id === elementID);
			case 'negotiation':
				return sourcebook.negotiations.find(e => e.id === elementID);
			case 'perk':
				return sourcebook.perks.find(e => e.id === elementID);
			case 'project':
				return sourcebook.projects.find(e => e.id === elementID);
			case 'region-map':
				return sourcebook.regionMaps.find(e => e.id === elementID);
			case 'subclass':
				return sourcebook.subclasses.find(e => e.id === elementID);
			case 'tactical-map':
				return sourcebook.tacticalMaps.find(e => e.id === elementID);
			case 'terrain':
				return sourcebook.terrain.find(e => e.id === elementID);
			case 'title':
				return sourcebook.titles.find(e => e.id === elementID);
		}

		return undefined;
	};

	const startEditing = () => {
		const original = findOriginal();
		return {
			route: `${kind}/${sourcebookID}/${elementID}`,
			element: original ? Utils.copy(original) : undefined,
			// The element as it was saved, to tell whether there's anything to save
			saved: JSON.stringify(original),
			dirty: false,
			// Where to pick up when coming back from another editor. It's kept here, because it's taken out of the history (see below)
			arrival: {
				plotPointID: locationState?.plotPointID,
				elementID: locationState?.elementID
			}
		};
	};

	// The working copy is tagged with the route it came from. Router reuses this component
	// across edit routes, so without the tag a second editor would keep showing - and saving -
	// the element the first one was working on.
	const [ state, setState ] = useState(startEditing);
	if (state.route !== `${kind}/${sourcebookID}/${elementID}`) {
		setState(startEditing());
	}

	const { element, dirty, arrival } = state;

	// What to pick up on coming back is used once: it's taken out of the history, so reloading the page doesn't do it again
	useEffect(() => {
		if (locationState?.plotPointID || locationState?.elementID) {
			const remaining: LibraryEditState = { returnTo: locationState.returnTo };
			routerNavigate(location.pathname, { replace: true, state: remaining });
		}
	}, [ location.pathname, locationState, routerNavigate ]);

	const getSubheader = () => {
		return `${Format.elementKind(kind!)} Builder`;
	};

	useTitle(getSubheader());

	const applyChanges = (changed: Element) => {
		// (Changes that have been undone again leave nothing to save)
		setState(current => ({ ...current, element: Utils.copy(changed), dirty: JSON.stringify(changed) !== current.saved }));
	};

	const getEditSection = (element: Element) => {
		switch (kind) {
			case 'adventure':
				return (
					<div className='adventure-container'>
						<AdventureEditPanel
							key={element.id}
							adventure={element as Adventure}
							sourcebooks={directorSourcebooks}
							plotPointID={arrival.plotPointID}
							returnedElementID={arrival.elementID}
							onChange={applyChanges}
							onCreateElement={(adventure, plotPointID, newKind, newElement) => props.createInAdventure(sourcebookID!, adventure, plotPointID, newKind, newElement)}
							onEditElement={(adventure, plotPointID, elementKind, elementSourcebookID, id) => props.editFromAdventure(sourcebookID!, adventure, plotPointID, elementKind, elementSourcebookID, id)}
						/>
					</div>
				);
			case 'ancestry':
				return (
					<AncestryEditPanel
						key={element.id}
						ancestry={element as Ancestry}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'career':
				return (
					<CareerEditPanel
						key={element.id}
						career={element as Career}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'class':
				return (
					<ClassEditPanel
						key={element.id}
						heroClass={element as HeroClass}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'complication':
				return (
					<ComplicationEditPanel
						key={element.id}
						complication={element as Complication}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'culture':
				return (
					<CultureEditPanel
						key={element.id}
						culture={element as Culture}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'domain':
				return (
					<DomainEditPanel
						key={element.id}
						domain={element as Domain}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'encounter':
				return (
					<EncounterEditPanel
						key={element.id}
						encounter={element as Encounter}
						sourcebooks={directorSourcebooks}
						onChange={applyChanges}
						showMonster={props.showMonster}
						showTerrain={props.showTerrain}
					/>
				);
			case 'extension':
				return (
					<ExtensionEditPanel
						key={element.id}
						extension={element as Extension}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'imbuement':
				return (
					<ImbuementEditPanel
						key={element.id}
						imbuement={element as Imbuement}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'item':
				return (
					<ItemEditPanel
						key={element.id}
						item={element as Item}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'kit':
				return (
					<KitEditPanel
						key={element.id}
						kit={element as Kit}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'monster-group':
				return (
					<MonsterGroupEditPanel
						key={element.id}
						monsterGroup={element as MonsterGroup}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
						onSelectMonster={props.showMonster}
					/>
				);
			case 'montage':
				return (
					<MontageEditPanel
						key={element.id}
						montage={element as Montage}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'negotiation':
				return (
					<NegotiationEditPanel
						key={element.id}
						negotiation={element as Negotiation}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'perk':
				return (
					<FeatureEditPanel
						key={element.id}
						feature={element as Perk}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'project':
				return (
					<ProjectEditPanel
						key={element.id}
						project={element as Project}
						includeNameAndDescription={true}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'region-map':
				return (
					<div className='region-map-container'>
						<RegionMapPanel
							key={element.id}
							map={element as RegionMap}
							display='edit'
							sourcebooks={directorSourcebooks}
							preview={true}
							onChange={applyChanges}
						/>
					</div>
				);
			case 'subclass':
				return (
					<SubClassEditPanel
						key={element.id}
						subClass={element as SubClass}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'tactical-map':
				return (
					<div className='tactical-map-container'>
						<TacticalMapPanel
							key={element.id}
							map={element as TacticalMap}
							display={TacticalMapDisplayType.DirectorEdit}
							sourcebooks={directorSourcebooks}
							mode={PanelMode.Full}
							updateMap={applyChanges}
						/>
					</div>
				);
			case 'terrain':
				return (
					<TerrainEditPanel
						key={element.id}
						terrain={element as Terrain}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
			case 'title':
				return (
					<TitleEditPanel
						key={element.id}
						title={element as Title}
						sourcebooks={props.sourcebooks}
						mode={PanelMode.Full}
						onChange={applyChanges}
					/>
				);
		}

		return null;
	};

	return (
		<ErrorBoundary>
			<div className='library-edit-page'>
				<AppHeader subheader={getSubheader()}>
					<ButtonGroup
						buttons={[
							{ type: 'button', label: isSmall ? undefined : 'Save Changes', tooltip: 'Save Changes', icon: <SaveOutlined />, primary: true, disabled: !dirty || !element, onClick: () => props.saveChanges(kind!, sourcebookID!, element!, returnTo) },
							{ type: 'button', label: isSmall ? undefined : 'Cancel', tooltip: 'Cancel', icon: <CloseOutlined />, onClick: () => returnTo ? navigation.goToEditorReturn(returnTo) : navigation.goToLibrary(kind!, elementID!, true) }
						]}
					/>
				</AppHeader>
				<div className='library-edit-page-content'>
					{
						element ?
							getEditSection(element)
							:
							<Alert
								type='warning'
								showIcon={true}
								title='This element could not be found. It may have been deleted, or the link points to homebrew that only exists on another device.'
							/>
					}
				</div>
				<AppFooter
					page='library'
					hero={null}
					params={props.params}
				/>
			</div>
		</ErrorBoundary>
	);
};
