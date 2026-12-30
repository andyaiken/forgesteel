import { Alert, Button, Divider, Drawer, Flex, Segmented, Select, Space, Tabs, Tooltip } from 'antd';
import { CSSProperties, ComponentProps, Fragment, ReactNode, ViewTransition, memo, startTransition, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { CaretDownOutlined, CaretUpOutlined, CheckCircleOutlined, CloseCircleOutlined, CopyOutlined, EditFilled, EditOutlined, EllipsisOutlined, FilterFilled, FilterOutlined, InfoCircleOutlined, PlusOutlined, ToolFilled, ToolOutlined } from '@ant-design/icons';
import { CollisionDetection, DndContext, DragEndEvent, DragOverlay, DragStartEvent, MeasuringStrategy, pointerWithin, rectIntersection, useDraggable, useDroppable } from '@dnd-kit/core';
import { Encounter, EncounterGroup, EncounterParty, EncounterSlot, EncounterSlotCustomization, TerrainSlot } from '@/models/encounter';
import { GroupColorDot, GroupColorPicker } from '@/components/controls/group-color/group-color';
import { MonsterFilter, TerrainFilter } from '@/models/filter';
import { MonsterInfo, MonsterToken, TerrainInfo } from '@/components/panels/token/token';
import { UndoStepContext, useUndoHistory } from '@/hooks/use-undo-history';
import { useHeroes, useHiddenSourcebookIDs, useOptions } from '@/contexts/data-context';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { Collections } from '@/utils/collections';
import { Condition } from '@/models/condition';
import { ConditionAddMenu } from '@/components/panels/condition-add-menu/condition-add-menu';
import { ConditionExtractionLogic } from '@/logic/condition-extraction-logic';
import { ConditionLogic } from '@/logic/condition-logic';
import { ConditionPanel } from '@/components/panels/condition/condition-panel';
import { CountingNumber } from '@/components/controls/counting-number/counting-number';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { DropdownButton } from '@/components/controls/dropdown-button/dropdown-button';
import { Element } from '@/models/element';
import { ElementEditPanel } from '@/components/panels/edit/element-edit/element-edit-panel';
import { Empty } from '@/components/controls/empty/empty';
import { EncounterDifficultyBar } from '@/components/panels/encounter-difficulty-bar/encounter-difficulty-bar';
import { EncounterDifficultyLogic } from '@/logic/encounter-difficulty-logic';
import { EncounterGeneratePanel } from '@/components/panels/encounter-generate/encounter-generate-panel';
import { EncounterLogic } from '@/logic/encounter-logic';
import { EncounterMuster } from '@/components/panels/encounter-muster/encounter-muster';
import { EncounterObjectiveEditPanel } from '@/components/panels/edit/encounter-objective-edit/encounter-objective-edit-panel';
import { EncounterPanel } from '@/components/panels/elements/encounter-panel/encounter-panel';
import { Expander } from '@/components/controls/expander/expander';
import { FactionType } from '@/enums/faction-type';
import { FactoryLogic } from '@/logic/factory-logic';
import { Field } from '@/components/controls/field/field';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Markdown } from '@/components/controls/markdown/markdown';
import { Modal } from '@/components/modals/modal/modal';
import { Monster } from '@/models/monster';
import { MonsterFilterPanel } from '@/components/panels/monster-filter/monster-filter-panel';
import { MonsterGroup } from '@/models/monster-group';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { NameDescEditPanel } from '@/components/panels/edit/name-desc-edit/name-desc-edit-panel';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { OptionsLogic } from '@/logic/options-logic';
import { PanelMode } from '@/enums/panel-mode';
import { Pill } from '@/components/controls/pill/pill';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { Terrain } from '@/models/terrain';
import { TerrainFilterPanel } from '@/components/panels/terrain-filter/terrain-filter-panel';
import { TerrainLogic } from '@/logic/terrain-logic';
import { TextInput } from '@/components/controls/text-input/text-input';
import { Toggle } from '@/components/controls/toggle/toggle';
import { UndoButtons } from '@/components/controls/undo-buttons/undo-buttons';
import { Utils } from '@/utils/utils';
import { getMotion } from '@/utils/motion';
import { throwToken } from '@/graphics/effects/throw-token';
import { useChangeCount } from '@/hooks/use-change-count';
import { useMotion } from '@/hooks/use-motion';

import './encounter-edit-panel.scss';

interface Props {
	encounter: Encounter;
	sourcebooks: Sourcebook[];
	onChange: (encounter: Encounter) => void;
	showMonster: (monster: Monster, monsterGroup: MonsterGroup) => void;
	showTerrain: (terrain: Terrain, upgradeIDs: string[]) => void;
}

// What's being dragged is over whatever the pointer is over. With the pointer over nothing it can go to (a group's heading, say),
// or with no pointer at all (a drag by keyboard), it's over whatever it overlaps most
const dropCollisions: CollisionDetection = args => {
	const under = pointerWithin(args);
	return under.length > 0 ? under : rectIntersection(args);
};

// Try before you add: the monster the pointer is over in the list.
// Kept outside the builder, which is slow to draw: only the difficulty bar listens, so running the pointer down the list draws nothing else again
let previewed: Monster | null = null;
const previewListeners = new Set<() => void>();
const MonsterPreview = {
	set: (monster: Monster | null) => {
		if (previewed !== monster) {
			previewed = monster;
			previewListeners.forEach(listener => listener());
		}
	},
	get: () => previewed,
	subscribe: (listener: () => void) => {
		previewListeners.add(listener);
		return () => {
			previewListeners.delete(listener);
		};
	}
};

// The encounter with a monster added to a group (or, with no group, in a new one of its own), and the group it went to
const withMonster = (encounter: Encounter, monster: Monster, encounterGroupID: string | null) => {
	const copy = Utils.copy(encounter);
	let groupID: string | null = null;
	let joined = false;

	const group = encounterGroupID ? copy.groups.find(g => g.id === encounterGroupID) : undefined;
	if (group) {
		const existing = group.slots.find(s => (s.monsterID === monster.id) && !s.customization.convertToSolo);
		if (existing) {
			existing.count += 1;
		} else {
			group.slots.push(FactoryLogic.createEncounterSlot(monster.id));
		}
		groupID = group.id;
		joined = true;
	} else if (!encounterGroupID) {
		const added = FactoryLogic.createEncounterGroup();
		added.slots.push(FactoryLogic.createEncounterSlot(monster.id));
		copy.groups.push(added);
		groupID = added.id;
	}

	return { encounter: copy, groupID: groupID, joined: joined };
};

// Which groups there are and which slots are in each: a change to this is a row arriving, leaving or moving, which is animated
const getStructure = (encounter: Encounter) => JSON.stringify(encounter.groups.map(g => [ g.id, g.slots.map(s => s.id) ]));

export const EncounterEditPanel = (props: Props) => {
	const history = useUndoHistory<Encounter>(props.encounter, props.onChange);
	const encounter = history.value;
	const updateEncounter = (value: Encounter) => {
		history.set(value);
		props.onChange(value);
	};
	const [ activeLeftTabKey, setActiveLeftTabKey ] = useState<string>('monsters');
	const [ activeRightTabKey, setActiveRightTabKey ] = useState<string>('monsters');
	const [ filterVisible, setFilterVisible ] = useState<boolean>(false);
	const [ monsterFilter, setMonsterFilter ] = useState<MonsterFilter>(FactoryLogic.createMonsterFilter());
	const [ terrainFilter, setTerrainFilter ] = useState<TerrainFilter>(FactoryLogic.createTerrainFilter());
	const [ draggedMonster, setDraggedMonster ] = useState<Monster | null>(null);
	const [ draggedTerrain, setDraggedTerrain ] = useState<Terrain | null>(null);
	// Whether what's being dragged is over somewhere it can be dropped
	const [ overTarget, setOverTarget ] = useState(false);
	// The empty group shown for a dragged monster to start. It's only shown: it isn't in the encounter (or its undo history)
	// unless the monster is dropped on it
	const [ dragGroup, setDragGroup ] = useState<EncounterGroup | null>(null);
	const [ targetGroupID, setTargetGroupID ] = useState<string | null>(null);
	// The group a monster was last added to, and how many adds there have been, so that the group can show it caught one
	const [ caught, setCaught ] = useState<{ groupID: string, count: number }>({ groupID: '', count: 0 });
	// The slots the last rescale changed, so that they can show it
	const [ rescaled, setRescaled ] = useState<{ ids: string[], count: number }>({ ids: [], count: 0 });
	useEffect(() => {
		if (rescaled.ids.length === 0) {
			return;
		}
		const timer = setTimeout(() => setRescaled(r => ({ ids: [], count: r.count })), 1200);
		return () => clearTimeout(timer);
	}, [ rescaled ]);
	const [ monsterSort, setMonsterSort ] = useState<'name' | 'ev' | 'level'>('name');
	const [ terrainSort, setTerrainSort ] = useState<'name' | 'ev' | 'level'>('name');
	const options = useOptions();
	const heroes = useHeroes();
	const hiddenSourcebookIDs = useHiddenSourcebookIDs();
	const visibleSourcebooks = props.sourcebooks.filter(sb => !hiddenSourcebookIDs.includes(sb.id));
	const encounterOptions = OptionsLogic.forEncounter(options, encounter);
	const partyHeroLevel = OptionsLogic.getHeroLevel(encounterOptions, heroes);
	// One-click add goes to the group you last chose (or the last group), like Stawl's "active" group
	const targetGroup = encounter.groups.find(g => g.id === targetGroupID) || encounter.groups[encounter.groups.length - 1] || null;
	// The list of groups shows the encounter as it is, except when its structure has just changed: then it shows the encounter as it
	// last was for a moment, and catches up in a React transition, which is what makes rows arrive, leave and make room.
	// Anything else (typing a name, changing a count) isn't a change of structure, so it shows at once.
	// So does a change made while something is being dragged (picking up a monster adds an empty group to drop it on):
	// the page mustn't be held still for a transition in the middle of a drag.
	const dragging = !!draggedMonster || !!draggedTerrain;
	const motion = useMotion(options.motion);
	// A generated encounter is dealt out: its groups arrive one at a time (and the difficulty climbs as each lands).
	// The encounter itself is whole from the start; it's only what's shown that's held back, and any other change shows everything.
	const [ deal, setDeal ] = useState<{ encounter: Encounter, shown: number } | null>(null);
	const dealing = !!deal && (deal.encounter === encounter) && (deal.shown < encounter.groups.length) && (motion === 'full') && !dragging;
	if (deal && !dealing) {
		// Over, or interrupted: either way it's not picked up again (by an undo back to it, say)
		setDeal(null);
	}
	const dealt = dealing ? deal.shown : null;
	const shownEncounter = useMemo(() => {
		if (dragGroup) {
			return { ...encounter, groups: [ ...encounter.groups, dragGroup ] };
		}
		return dealt === null ? encounter : { ...encounter, groups: encounter.groups.slice(0, dealt) };
	}, [ encounter, dealt, dragGroup ]);
	useEffect(() => {
		if (!dealing) {
			return;
		}
		const timer = setTimeout(() => setDeal(d => (d ? { ...d, shown: d.shown + 1 } : d)), 280);
		return () => clearTimeout(timer);
	}, [ dealing, dealt ]);
	const structure = getStructure(shownEncounter);
	const [ shownStructure, setShownStructure ] = useState(structure);
	const animating = (motion !== 'off') && !dragging;
	const catchingUp = (shownStructure !== structure) && animating;
	const settled = useRef(encounter);
	if (!catchingUp) {
		settled.current = shownEncounter;
	}
	const listed = catchingUp ? settled.current : shownEncounter;
	useEffect(() => {
		if (shownStructure === structure) {
			return;
		}
		const timer = setTimeout(() => {
			if (!animating) {
				setShownStructure(structure);
			} else {
				startTransition(() => setShownStructure(structure));
			}
		}, 0);
		return () => clearTimeout(timer);
	}, [ structure, shownStructure, animating ]);

	const switchLeftTab = (key: string) => {
		setActiveLeftTabKey(key);
		switch (key) {
			case 'monsters':
				setActiveRightTabKey('monsters');
				break;
			case 'terrain':
				setActiveRightTabKey('terrain');
				break;
		}
	};

	const switchRightTab = (key: string) => {
		setActiveRightTabKey(key);
		switch (key) {
			case 'monsters':
				setActiveLeftTabKey('monsters');
				break;
			case 'terrain':
				setActiveLeftTabKey('terrain');
				break;
		}
	};

	const addMonster = (monster: Monster, encounterGroupID: string | null, from?: HTMLElement | null, base?: Encounter) => {
		const result = withMonster(base ?? encounter, monster, encounterGroupID);
		if (result.groupID) {
			setTargetGroupID(result.groupID);
		}
		if (result.joined && result.groupID) {
			setCaught({ groupID: result.groupID, count: caught.count + 1 });
		}

		// Picked from the list: its token is thrown to the group it joins (or, for a new group, to where that will appear)
		// (A group that was only just made may not be drawn yet: then it's thrown to where new groups appear)
		if (from && result.groupID) {
			const panel = from.closest('.encounter-edit-panel');
			const group = result.joined ? panel?.querySelector(`[data-group-id="${result.groupID}"]`) : null;
			throwToken(from, group ?? panel?.querySelector('.groups-end'), panel?.querySelector('.encounter-workspace-column'));
		}

		updateEncounter(result.encounter);
	};

	const addTerrain = (terrain: Terrain) => {
		const copy = Utils.copy(encounter);

		const data = copy.terrain.find(t => t.terrainID === terrain.id);
		if (data) {
			data.count += 1;
		} else {
			copy.terrain.push({
				id: Utils.guid(),
				terrainID: terrain.id,
				upgradeIDs: [],
				count: 1,
				terrain: []
			});
		}

		updateEncounter(copy);
	};

	const getNameAndDescriptionSection = () => {
		const onChange = (name: string, desc: string) => {
			const copy = Utils.copy(encounter);
			copy.name = name;
			copy.description = desc;
			updateEncounter(copy);
		};

		return (
			<NameDescEditPanel
				element={encounter}
				onChange={onChange}
			/>
		);
	};

	const getMonstersSection = () => {
		const setName = (group: EncounterGroup, value: string) => {
			const copy = Utils.copy(encounter);
			copy.groups.filter(g => g.id === group.id).forEach(g => g.name = value);
			updateEncounter(copy);
		};

		const setFaction = (group: EncounterGroup, value: FactionType) => {
			const copy = Utils.copy(encounter);
			copy.groups.filter(g => g.id === group.id).forEach(g => g.faction = value);
			updateEncounter(copy);
		};

		const setColor = (group: EncounterGroup, value: string | undefined) => {
			const copy = Utils.copy(encounter);
			copy.groups.filter(g => g.id === group.id).forEach(g => g.color = value);
			updateEncounter(copy);
		};

		const setArrivesInRound = (group: EncounterGroup, value: number | undefined) => {
			const copy = Utils.copy(encounter);
			copy.groups.filter(g => g.id === group.id).forEach(g => g.arrivesInRound = value);
			updateEncounter(copy);
		};

		const setMinHeroCount = (group: EncounterGroup, value: number | undefined) => {
			const copy = Utils.copy(encounter);
			copy.groups.filter(g => g.id === group.id).forEach(g => g.minHeroCount = value);
			updateEncounter(copy);
		};

		const generate = (generated: Encounter) => {
			setDeal({ encounter: generated, shown: 1 });
			updateEncounter(generated);
		};

		const addGroup = () => {
			const copy = Utils.copy(encounter);
			copy.groups.push(FactoryLogic.createEncounterGroup());
			updateEncounter(copy);
		};

		const copyGroup = (group: EncounterGroup) => {
			const groupCopy = Utils.copy(group);
			groupCopy.id = Utils.guid();
			groupCopy.slots.forEach(s => s.id = Utils.guid());

			const copy = Utils.copy(encounter);
			copy.groups.push(groupCopy);
			updateEncounter(copy);
		};

		const moveGroup = (index: number, direction: 'up' | 'down') => {
			const copy = Utils.copy(encounter);
			copy.groups = Collections.move(copy.groups, index, direction);
			updateEncounter(copy);
		};

		const deleteGroup = (group: EncounterGroup) => {
			const copy = Utils.copy(encounter);
			copy.groups = copy.groups.filter(g => g.id !== group.id);
			updateEncounter(copy);
		};

		const getSlot = (slot: EncounterSlot, group: EncounterGroup) => {
			const moveSlot = (slotID: string, fromGroupID: string, toGroupID: string, remove: boolean) => {
				const copy = Utils.copy(encounter);
				const fromGroup = copy.groups.find(g => g.id === fromGroupID);
				let toGroup = copy.groups.find(g => g.id === toGroupID);
				if (!toGroup) {
					toGroup = FactoryLogic.createEncounterGroup();
					copy.groups.push(toGroup);
				}
				if (fromGroup && toGroup) {
					const slot = fromGroup.slots.find(s => s.id === slotID);
					if (slot) {
						if (remove) {
							fromGroup.slots = fromGroup.slots.filter(s => s.id !== slotID);
						}
						const slotCopy = Utils.copy(slot);
						// A slot that's moved is still itself, so it can be seen to travel; a copy is a new one
						if (!remove) {
							slotCopy.id = Utils.guid();
						}
						toGroup.slots.push(slotCopy);
					}
				}
				updateEncounter(copy);
			};

			const setSlotCount = (groupID: string, slotID: string, value: number) => {
				const copy = Utils.copy(encounter);
				const group = copy.groups.find(g => g.id === groupID);
				if (group) {
					const slot = group.slots.find(s => s.id === slotID);
					if (slot) {
						slot.count = value;

						if (slot.count === 0) {
							group.slots = group.slots.filter(s => s.id !== slotID);
						}
					}

					if (group.slots.length === 0) {
						copy.groups = copy.groups.filter(g => g.id !== groupID);
					}
				}
				updateEncounter(copy);
			};

			const setCustomization = (groupID: string, slotID: string, value: EncounterSlotCustomization) => {
				const copy = Utils.copy(encounter);
				const group = copy.groups.find(g => g.id === groupID);
				if (group) {
					const slot = group.slots.find(s => s.id === slotID);
					if (slot) {
						slot.customization = value;
					}
				}
				updateEncounter(copy);
			};

			return (
				<ViewTransition key={slot.id} name={`slot-${slot.id}`} share='builder-row builder-travel' default='builder-row' enter='builder-row builder-enter' exit='builder-row builder-exit'>
					<MonsterSlotPanel
						slot={slot}
						groupID={group.id}
						encounter={encounter}
						sourcebooks={props.sourcebooks}
						showMonster={props.showMonster}
						moveSlot={moveSlot}
						flash={rescaled.ids.includes(slot.id) ? rescaled.count : 0}
						setSlotCount={setSlotCount}
						setCustomization={setCustomization}
					/>
				</ViewTransition>
			);
		};

		const warnings = [];
		const statblocks = Collections.distinct(encounter.groups.flatMap(g => g.slots).map(s => s.monsterID), s => s).length;
		if (statblocks > 6) {
			warnings.push(
				<Alert
					key='too-many-statblocks'
					type='warning'
					showIcon={true}
					title={`You shouldn't generally have more than 6 different types of monster in an encounter (this encounter has ${statblocks}).`}
				/>
			);
		}
		ConditionExtractionLogic.getStaleConditions(encounter, props.sourcebooks).forEach((stale, n) => {
			warnings.push(
				<Alert
					key={`stale-condition-${n}`}
					type='warning'
					showIcon={true}
					title={`${stale.condition} on ${stale.monster} comes from ${stale.owner}, which is no longer in this encounter.`}
				/>
			);
		});

		return (
			<div className='builder-stack' style={{ padding: '0 5px' }}>
				{warnings}
				<HeaderText
					extra={
						<Button type='text' icon={<PlusOutlined />} title='Add a group' onClick={addGroup} />
					}
				>
					Monsters
				</HeaderText>
				{
					listed.groups.length === 0 ?
						<SelectablePanel>
							<HeaderText level={3}>Start from a budget</HeaderText>
							<div className='ds-text dimmed-text' style={{ marginBottom: '10px' }}>
								Pick a difficulty and we'll put together groups of monsters that fit it, or add monsters yourself: press + on a monster in the list, or drag it here.
							</div>
							<EncounterGeneratePanel encounter={encounter} sourcebooks={visibleSourcebooks} onGenerate={generate} />
						</SelectablePanel>
						: null
				}
				{
					listed.groups.map((group, n) => (
						<ViewTransition key={group.id} default='builder-row' enter='builder-row builder-enter' exit='builder-row builder-exit'>
							<SelectablePanel className={[ group.arrivesInRound ? 'later-group' : '', dragGroup && (group.id === dragGroup.id) ? 'unfolding' : '' ].join(' ').trim() || undefined} selected={!!targetGroup && (targetGroup.id === group.id)}>
								{caught.groupID === group.id ? <div key={caught.count} className='group-caught' /> : null}
								<GroupPanel
									group={group}
									index={n}
									sourcebooks={props.sourcebooks}
									draggedMonster={draggedMonster}
									heroLevel={partyHeroLevel}
									isTarget={!!targetGroup && (targetGroup.id === group.id)}
									setTarget={() => setTargetGroupID(group.id)}
									setName={setName}
									setFaction={setFaction}
									setColor={setColor}
									setArrivesInRound={setArrivesInRound}
									setMinHeroCount={setMinHeroCount}
									copyGroup={copyGroup}
									moveGroup={moveGroup}
									deleteGroup={deleteGroup}
									getSlot={getSlot}
								/>
							</SelectablePanel>
						</ViewTransition>
					))
				}
				{/* Where the next new group will appear: a monster picked for a group of its own is thrown here */}
				<div className='groups-end' />
				{
					listed.groups.length === 0 ?
						<div className='ds-text dimmed-text centered-text'>Add a monster from the list with +, or drag one here.</div>
						: null
				}
			</div>
		);
	};

	const getTerrainSection = () => {
		const getTerrain = (slot: TerrainSlot) => {
			const setTerrainCount = (id: string, value: number) => {
				const copy = Utils.copy(encounter);
				const slot = copy.terrain.find(t => t.id === id);
				if (slot) {
					slot.count = value;

					if (slot.count === 0) {
						copy.terrain = copy.terrain.filter(t => t.id !== id);
					}
				}
				updateEncounter(copy);
			};

			const setTerrainUpgradeIDs = (id: string, value: string[]) => {
				const copy = Utils.copy(encounter);
				const slot = copy.terrain.find(t => t.id === id);
				if (slot) {
					slot.upgradeIDs = value;
				}
				updateEncounter(copy);
			};

			return (
				<TerrainSlotPanel
					key={slot.id}
					slot={slot}
					sourcebooks={props.sourcebooks}
					showTerrain={props.showTerrain}
					setTerrainCount={setTerrainCount}
					setTerrainUpgradeIDs={setTerrainUpgradeIDs}
				/>
			);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%', padding: '0 5px' }}>
				<HeaderText>Terrain</HeaderText>
				<SelectablePanel style={{ paddingTop: '20px' }}>
					<div className='encounter-terrain-panel'>
						<TerrainDropTarget
							encounter={encounter}
							draggedTerrain={draggedTerrain}
							getSlot={getTerrain}
						/>
					</div>
				</SelectablePanel>
			</Space>
		);
	};

	const getNotesSection = () => {
		const addNote = () => {
			const copy = Utils.copy(encounter);
			copy.notes.push({
				id: Utils.guid(),
				name: '',
				description: ''
			});
			updateEncounter(copy);
		};

		const changeNote = (notes: Element) => {
			const copy = Utils.copy(encounter);
			const index = copy.notes.findIndex(i => i.id === notes.id);
			if (index !== -1) {
				copy.notes[index] = notes;
			}
			updateEncounter(copy);
		};

		const moveNote = (notes: Element, direction: 'up' | 'down') => {
			const copy = Utils.copy(encounter);
			const index = copy.notes.findIndex(i => i.id === notes.id);
			copy.notes = Collections.move(copy.notes, index, direction);
			updateEncounter(copy);
		};

		const deleteNote = (notes: Element) => {
			const copy = Utils.copy(encounter);
			copy.notes = copy.notes.filter(i => i.id !== notes.id);
			updateEncounter(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<HeaderText
					extra={<Button type='text' title='Add a Note' icon={<PlusOutlined />} onClick={addNote} />}
				>
					Notes
				</HeaderText>
				{
					encounter.notes.map(i => (
						<Expander
							key={i.id}
							title={i.name || 'Unnamed Note'}
							extra={[
								<Button key='up' type='text' title='Move Up' icon={<CaretUpOutlined />} onClick={e => { e.stopPropagation(); moveNote(i, 'up'); }} />,
								<Button key='down' type='text' title='Move Down' icon={<CaretDownOutlined />} onClick={e => { e.stopPropagation(); moveNote(i, 'down'); }} />,
								<DangerButton key='delete' mode='clear' onConfirm={e => { e.stopPropagation(); deleteNote(i); }} />
							]}
						>
							<ElementEditPanel
								element={i}
								onChange={changeNote}
							/>
						</Expander>
					))
				}
				{
					encounter.notes.length === 0 ?
						<Empty />
						: null
				}
			</Space>
		);
	};

	const getMaliceSection = () => {
		const maliceFeatures = EncounterLogic.getAllMaliceFeatures(encounter, props.sourcebooks);

		const removeMaliceFeatureIds = (ids: string[]) => {
			const copy = Utils.copy(encounter);
			copy.hiddenMaliceFeatures = [ ...copy.hiddenMaliceFeatures, ...ids.filter(id => !copy.hiddenMaliceFeatures.includes(id)) ];

			updateEncounter(copy);
		};

		const addMaliceFeatureIds = (ids: string[]) => {
			const copy = Utils.copy(encounter);
			copy.hiddenMaliceFeatures = copy.hiddenMaliceFeatures.filter(f => !ids.includes(f));

			updateEncounter(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				{
					maliceFeatures.map((groupMalice, i) => {
						return (
							<Fragment key={`group-malice-${groupMalice.group}-${i}`}>
								<HeaderText
									extra={
										<Flex>
											<Button
												type='text'
												icon={<CloseCircleOutlined />}
												onClick={() => {
													const featureIds = groupMalice.features.map(f => f.id);
													removeMaliceFeatureIds(featureIds);
												}}
											/>
											<Button
												type='text'
												icon={<CheckCircleOutlined />}
												onClick={() => {
													const featureIds = groupMalice.features.map(f => f.id);
													addMaliceFeatureIds(featureIds);
												}}
											/>
										</Flex>
									}
								>
									{groupMalice.group}
								</HeaderText>
								{
									groupMalice.features.map(feature => (
										<Toggle
											key={`malice-feature-toggle-${i}-${feature.id}`}
											label={feature.name}
											value={!encounter.hiddenMaliceFeatures.includes(feature.id)}
											onChange={value => {
												if (value) {
													addMaliceFeatureIds([ feature.id ]);
												} else {
													removeMaliceFeatureIds([ feature.id ]);
												}
											}}
										/>
									))
								}
							</Fragment>
						);
					})
				}
			</Space>
		);
	};

	// The monster list has 200 rows, which are slow to draw again every time the encounter changes.
	// So a row is given only what it shows, in a form that stays the same from one render to the next unless it really changes,
	// and it skips drawing if none of it has (see MonsterListItem).
	const groupLabelsKey = JSON.stringify(encounter.groups.map((g, n) => ({ id: g.id, label: g.name || `Group ${n + 1}` })));
	const groupLabels = useMemo(() => JSON.parse(groupLabelsKey) as GroupLabel[], [ groupLabelsKey ]);
	const listActions = useRef({ addMonster: addMonster, showMonster: props.showMonster });
	listActions.current = { addMonster: addMonster, showMonster: props.showMonster };
	const addMonsterFromList = useCallback((monster: Monster, groupID: string | null, from?: HTMLElement | null) => listActions.current.addMonster(monster, groupID, from), []);
	const showMonsterFromList = useCallback((monster: Monster, monsterGroup: MonsterGroup) => listActions.current.showMonster(monster, monsterGroup), []);

	const getMonsterListSection = () => {
		const monsters = visibleSourcebooks
			.flatMap(sb => sb.monsterGroups)
			.flatMap(g => g.monsters.map(m => ({ monster: m, group: g })))
			.filter(x => x.monster.role.organization !== MonsterOrganizationType.Retainer)
			.filter(x => MonsterLogic.matches(x.monster, monsterFilter, x.group));
		const sorted = [ ...monsters ].sort((x, y) => {
			const a = x.monster;
			const b = y.monster;
			switch (monsterSort) {
				case 'ev':
					return (a.encounterValue - b.encounterValue) || a.name.localeCompare(b.name);
				case 'level':
					return (a.level - b.level) || a.name.localeCompare(b.name);
			}
			return a.name.localeCompare(b.name);
		});
		const shown = sorted.slice(0, 200);

		return (
			<Space orientation='vertical' style={{ width: '100%', padding: '5px' }}>
				<div className='monster-list-toolbar'>
					<TextInput
						placeholder='Search monsters'
						allowClear={true}
						value={monsterFilter.name}
						onChange={value => setMonsterFilter({ ...monsterFilter, name: value })}
					/>
					<Segmented
						options={[ { value: 'name', label: 'Name' }, { value: 'ev', label: 'EV' }, { value: 'level', label: 'Level' } ]}
						value={monsterSort}
						onChange={value => setMonsterSort(value as 'name' | 'ev' | 'level')}
					/>
				</div>
				{
					filterVisible ?
						<>
							<MonsterFilterPanel
								monsterFilter={monsterFilter}
								monsters={visibleSourcebooks.flatMap(sb => sb.monsterGroups).flatMap(g => g.monsters)}
								includeNameFilter={false}
								includeOrgFilter={true}
								includeEVFilter={true}
								onChange={setMonsterFilter}
							/>
							<Divider size='small' />
						</>
						: null
				}
				<div className='encounter-list-count'>
					{monsters.length} monsters{shown.length < monsters.length ? ` (showing first ${shown.length})` : ''} · <b>+</b> adds to {targetGroup ? (targetGroup.name || `Group ${encounter.groups.indexOf(targetGroup) + 1}`) : 'a new group'}, or drag onto any group
				</div>
				{
					shown.map(x => (
						<MonsterListItem
							key={`${x.group.id}-${x.monster.id}`}
							monster={x.monster}
							monsterGroup={x.group}
							groups={groupLabels}
							targetGroupID={targetGroup ? targetGroup.id : null}
							addMonster={addMonsterFromList}
							previewMonster={MonsterPreview.set}
							showMonster={showMonsterFromList}
						/>
					))
				}
				{
					monsters.length === 0 ?
						<Empty />
						: null
				}
			</Space>
		);
	};

	const getTerrainListSection = () => {
		const allTerrains = SourcebookLogic.getTerrains(visibleSourcebooks);
		const terrains = allTerrains.filter(t => TerrainLogic.matches(t, terrainFilter));
		const sorted = [ ...terrains ].sort((a, b) => {
			switch (terrainSort) {
				case 'ev':
					return (a.encounterValue - b.encounterValue) || a.name.localeCompare(b.name);
				case 'level':
					return (a.level - b.level) || a.name.localeCompare(b.name);
			}
			return a.name.localeCompare(b.name);
		});

		return (
			<Space orientation='vertical' style={{ width: '100%', padding: '5px' }}>
				<div className='monster-list-toolbar'>
					<TextInput
						placeholder='Search terrain'
						allowClear={true}
						value={terrainFilter.name}
						onChange={value => setTerrainFilter({ ...terrainFilter, name: value })}
					/>
					<Segmented
						options={[ { value: 'name', label: 'Name' }, { value: 'ev', label: 'EV' }, { value: 'level', label: 'Level' } ]}
						value={terrainSort}
						onChange={value => setTerrainSort(value as 'name' | 'ev' | 'level')}
					/>
				</div>
				{
					filterVisible ?
						<>
							<TerrainFilterPanel
								terrainFilter={terrainFilter}
								terrain={allTerrains}
								includeNameFilter={false}
								onChange={setTerrainFilter}
							/>
							<Divider size='small' />
						</>
						: null
				}
				<div className='encounter-list-count'>
					{terrains.length} terrain {terrains.length === 1 ? 'object' : 'objects'} · <b>+</b> adds to the encounter, or drag it in
				</div>
				{
					sorted.map(t => (
						<TerrainListItem
							key={t.id}
							terrain={t}
							showTerrain={props.showTerrain}
							addTerrain={addTerrain}
						/>
					))
				}
				{
					terrains.length === 0 ?
						<Empty />
						: null
				}
			</Space>
		);
	};

	const getDifficultySection = () => {
		const setParty = (party: EncounterParty | null) => {
			const copy = Utils.copy(encounter);
			copy.party = party;
			updateEncounter(copy);
		};

		return (
			<PreviewingDifficultyBar
				encounter={shownEncounter}
				targetGroupID={targetGroup ? targetGroup.id : null}
				previewing={!dragging && !dealing}
				busy={dealing}
				sourcebooks={props.sourcebooks}
				onPartyChange={setParty}
				onRescale={(from, to, difficulty) => {
					const copy = Utils.copy(encounter);
					EncounterLogic.rescaleEncounter(copy, props.sourcebooks, from, to, difficulty);
					const before = encounter.groups.flatMap(g => g.slots);
					const changed = copy.groups.flatMap(g => g.slots).filter(slot => {
						const old = before.find(x => x.id === slot.id);
						return !!old && ((old.count !== slot.count) || (old.customization.levelAdjustment !== slot.customization.levelAdjustment));
					});
					setRescaled({ ids: changed.map(slot => slot.id), count: rescaled.count + 1 });
					updateEncounter(copy);
				}}
			/>
		);
	};

	const onDragStart = (event: DragStartEvent) => {
		setOverTarget(false);
		const data = event.active.data.current as { type: string, element: Element };
		switch (data.type) {
			case 'monster': {
				setDraggedMonster(data.element as Monster);
				setDragGroup(FactoryLogic.createEncounterGroup());
				break;
			}
			case 'terrain':
				setDraggedTerrain(data.element as Terrain);
				break;
		}
	};

	const onDragCancel = () => {
		// (So that it goes back to the list, even from over somewhere it could have gone)
		setOverTarget(false);
		setDraggedMonster(null);
		setDraggedTerrain(null);
		setDragGroup(null);
	};

	const onDragEnd = (event: DragEndEvent) => {
		if (draggedMonster && event.over) {
			const groupID = event.over.id.toString();
			// (Its token goes from where it was let go to the group, as it does from the list)
			// (Dropped on the group shown for it to start, that group joins the encounter with it)
			const base = dragGroup && (groupID === dragGroup.id) ? { ...encounter, groups: [ ...encounter.groups, dragGroup ] } : undefined;
			addMonster(draggedMonster, groupID, document.querySelector<HTMLElement>('.encounter-edit-panel .drag-lifted'), base);
		}

		if (draggedTerrain && event.over) {
			addTerrain(draggedTerrain);
		}

		setDraggedMonster(null);
		setDraggedTerrain(null);
		setDragGroup(null);
	};

	return (
		<UndoStepContext value={history.steps}>
			<div className='encounter-edit-panel'>
				<DndContext
					// (Where something can be dropped opens up as it's dragged over, which moves the places below it: so they're measured again as it moves)
					measuring={{ droppable: { strategy: MeasuringStrategy.WhileDragging, frequency: 50 } }}
					collisionDetection={dropCollisions}
					onDragStart={onDragStart}
					onDragOver={event => setOverTarget(!!event.over)}
					onDragCancel={onDragCancel}
					onDragEnd={onDragEnd}
				>
					<div className='encounter-workspace-column'>
						<Tabs
							items={[
								{
									key: 'encounter',
									label: 'Encounter',
									children: getNameAndDescriptionSection()
								},
								{
									key: 'monsters',
									label: 'Monsters',
									children: getMonstersSection()
								},
								{
									key: 'terrain',
									label: 'Terrain',
									children: getTerrainSection()
								},
								{
									key: 'objective',
									label: 'Objective',
									children: (
										<EncounterObjectiveEditPanel
											encounter={encounter}
											sourcebooks={props.sourcebooks}
											onChange={updateEncounter}
										/>
									)
								},
								{
									key: 'notes',
									label: 'Notes',
									children: getNotesSection()
								},
								{
									key: 'malice',
									label: 'Malice',
									children: getMaliceSection()
								}
							]}
							activeKey={activeLeftTabKey}
							onChange={switchLeftTab}
							tabBarExtraContent={<UndoButtons history={history} />}
						/>
					</div>
					<div className='encounter-list-column'>
						{getDifficultySection()}
						<Tabs
							style={{ flex: '1 1 0', overflowY: 'auto' }}
							items={[
								{
									key: 'preview',
									label: 'Preview',
									children: (
										<SelectablePanel>
											<EncounterPanel encounter={encounter} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />
										</SelectablePanel>
									)
								},
								{
									key: 'muster',
									label: 'Muster',
									// (Only there while it's being looked at: drawing it takes a lot more than the other tabs do)
									children: activeRightTabKey === 'muster' ? <EncounterMuster encounter={shownEncounter} sourcebooks={props.sourcebooks} /> : null
								},
								{
									key: 'monsters',
									label: 'Monsters',
									children: getMonsterListSection()
								},
								{
									key: 'terrain',
									label: 'Terrain',
									children: getTerrainListSection()
								}
							]}
							activeKey={activeRightTabKey}
							onChange={switchRightTab}
							tabBarExtraContent={
								<Button
									className='filter-button'
									type='text'
									icon={filterVisible ? <FilterFilled style={{ color: 'var(--fs-accent)' }} /> : <FilterOutlined />}
									onClick={() => setFilterVisible(!filterVisible)}
								>
									Search
								</Button>
							}
						/>

					</div>
					{/* Let go over somewhere it can go, it's there at once; anywhere else, it goes back to the list */}
					<DragOverlay dropAnimation={overTarget ? null : undefined}>
						{draggedMonster ? <div className='drag-lifted'><div className='lifted'><MonsterListItem monster={draggedMonster} /></div></div> : null}
						{draggedTerrain ? <div className='drag-lifted'><div className='lifted'><TerrainListItem terrain={draggedTerrain} /></div></div> : null}
					</DragOverlay>
				</DndContext>
			</div>
		</UndoStepContext>
	);
};

interface GroupPanelProps {
	group: EncounterGroup;
	index: number;
	sourcebooks: Sourcebook[];
	draggedMonster: Monster | null;
	heroLevel: number;
	isTarget: boolean;
	setTarget: () => void;
	setName: (group: EncounterGroup, value: string) => void;
	setFaction: (group: EncounterGroup, value: FactionType) => void;
	setColor: (group: EncounterGroup, value: string | undefined) => void;
	setArrivesInRound: (group: EncounterGroup, value: number | undefined) => void;
	setMinHeroCount: (group: EncounterGroup, value: number | undefined) => void;
	copyGroup: (group: EncounterGroup) => void;
	moveGroup: (index: number, direction: 'up' | 'down') => void;
	deleteGroup: (group: EncounterGroup) => void;
	getSlot: (slot: EncounterSlot, group: EncounterGroup) => ReactNode;
}

const GroupPanel = (props: GroupPanelProps) => {
	const [ editing, setEditing ] = useState<boolean>(false);

	const groupEV = Math.floor(EncounterDifficultyLogic.getGroupStrength(props.group, props.sourcebooks));
	const minEV = EncounterDifficultyLogic.getHeroValue(props.heroLevel);
	const maxEV = minEV * 2;
	let evState = { className: 'ok', symbol: '✓', tip: `Within the recommended ${minEV}–${maxEV} EV per group` };
	if (groupEV < minEV) {
		evState = { className: 'low', symbol: '▼', tip: `Below the recommended ${minEV}–${maxEV} EV; add ${minEV - groupEV} EV or merge with another group` };
	} else if (groupEV > maxEV) {
		evState = { className: 'high', symbol: '▲', tip: `Above the recommended ${minEV}–${maxEV} EV; consider splitting this group` };
	}

	// The badge turns over when the group goes low, ok or high (the same turn under two names, taken in turn, so that it plays each time); the line under it shows where the group is against the recommended range
	const badgeTurns = useChangeCount(evState.className);
	const meterMax = maxEV * 1.5;
	const meterAt = (value: number) => `${Math.min(Math.max(value / meterMax, 0), 1) * 100}%`;

	return (
		<div className={`encounter-group-panel ${props.isTarget ? 'add-target' : ''}`} data-group-id={props.group.id} onClick={props.setTarget}>
			<HeaderText
				level={3}
				tags={[
					...(props.group.faction === FactionType.Ally ? [ 'Ally' ] : []),
					...(props.group.arrivesInRound ? [ `Arrives round ${props.group.arrivesInRound}` ] : [])
				]}
				extra={
					<Flex align='center' gap={8}>
						{
							props.group.slots.length > 0 ?
								<Tooltip title={evState.tip}>
									<div className='group-ev'>
										<div className={`group-ev-badge ${evState.className}${badgeTurns > 0 ? ` turned-${badgeTurns % 2}` : ''}`}>EV <CountingNumber value={groupEV} /> <span className='ev-symbol'>{evState.symbol}</span></div>
										<div className='group-ev-meter'>
											<div className='recommended' style={{ left: meterAt(minEV), right: `calc(100% - ${meterAt(maxEV)})` }} />
											<div className='at' style={{ left: meterAt(groupEV) }} />
										</div>
									</div>
								</Tooltip>
								: null
						}
						<ButtonGroup
							buttons={[
								{ type: 'button', icon: editing ? <EditFilled style={{ color: 'var(--fs-accent)' }} /> : <EditOutlined />, tooltip: 'Edit Group', onClick: () => setEditing(!editing) },
								{ type: 'button', icon: <CopyOutlined />, tooltip: 'Duplicate Group', onClick: () => props.copyGroup(props.group) },
								{ type: 'button', icon: <CaretUpOutlined />, tooltip: 'Move Up', disabled: props.index === 0, onClick: () => props.moveGroup(props.index, 'up') },
								{ type: 'button', icon: <CaretDownOutlined />, tooltip: 'Move Down', disabled: false, onClick: () => props.moveGroup(props.index, 'down') },
								{ type: 'control', control: <DangerButton key='delete' mode='clear' label='Delete Group' onConfirm={() => props.deleteGroup(props.group)} /> }
							]}
						/>
					</Flex>
				}
			>
				{
					editing ?
						<TextInput
							placeholder='Group name'
							value={props.group.name}
							allowClear={true}
							onChange={value => props.setName(props.group, value)}
						/>
						:
						<><GroupColorDot color={props.group.color} />{props.group.name || `Group ${props.index + 1}`}{props.isTarget ? <span className='add-target-tag'>adding here</span> : null}</>
				}
			</HeaderText>
			<MonsterDropTarget
				group={props.group}
				draggedMonster={props.draggedMonster}
				getSlot={props.getSlot}
			/>
			{
				editing ?
					<div className='group-edit-row'>
						<Segmented
							block={true}
							options={[ FactionType.Enemy, FactionType.Ally ].map(ft => ({ value: ft, label: ft }))}
							value={props.group.faction}
							onChange={value => props.setFaction(props.group, value)}
						/>
						<Flex align='center' gap={10}>
							<div className='ds-text small-text'>Colour</div>
							<GroupColorPicker value={props.group.color} onChange={value => props.setColor(props.group, value)} />
						</Flex>
						<Toggle
							label={props.group.arrivesInRound ? `Reinforcements: joins the fight at the start of round ${props.group.arrivesInRound}` : 'In the fight from the start'}
							value={!!props.group.arrivesInRound}
							onChange={checked => props.setArrivesInRound(props.group, checked ? 2 : undefined)}
						/>
						{
							props.group.arrivesInRound ?
								<NumberSpin
									label='Arrives in round'
									value={props.group.arrivesInRound}
									min={2}
									onChange={value => props.setArrivesInRound(props.group, value)}
								/>
								: null
						}
						<Toggle
							label={props.group.minHeroCount === undefined ? 'Depends on number of heroes' : `Only include this group when there are ${props.group.minHeroCount || 5} or more heroes`}
							value={props.group.minHeroCount !== undefined}
							onChange={checked => props.setMinHeroCount(props.group, checked ? 5 : undefined)}
						/>
						{
							props.group.minHeroCount ?
								<NumberSpin
									label='Heroes'
									value={props.group.minHeroCount}
									min={1}
									onChange={value => props.setMinHeroCount(props.group, value)}
								/>
								: null
						}
					</div>
					: null
			}
			{
				props.group.minHeroCount ?
					<Alert
						type='info'
						showIcon={true}
						title={`Only used with groups of at least ${props.group.minHeroCount} heroes`}
					/>
					: null
			}
		</div>
	);
};

// #region Drop targets

interface MonsterDropTargetProps {
	group: EncounterGroup;
	draggedMonster: Monster | null;
	getSlot: (slot: EncounterSlot, group: EncounterGroup) => ReactNode;
}

const MonsterDropTarget = (props: MonsterDropTargetProps) => {
	const { isOver, setNodeRef } = useDroppable({ id: props.group.id });

	const classNames = [ 'drag-target' ];
	if (props.draggedMonster) {
		classNames.push('drag-highlight');

		if (isOver) {
			classNames.push('drag-over');
		}
	}

	// A monster that's already in the group joins its row; any other gets a row of its own
	const dragged = props.draggedMonster;
	const joins = !!dragged && props.group.slots.some(slot => (slot.monsterID === dragged.id) && !slot.customization.convertToSolo);

	return (
		<div className={classNames.join(' ')} ref={setNodeRef}>
			<div className='builder-stack'>
				{props.group.slots.map(slot => props.getSlot(slot, props.group))}
				{
					props.group.slots.length === 0 ?
						<div className='ds-text dimmed-text centered-text'>{dragged ? 'Drop here to start a new group.' : 'No monsters yet: drag one here from the list.'}</div>
						: null
				}
			</div>
			{/* The room a dropped monster would take: it opens when the monster is over the group */}
			{
				dragged && (props.group.slots.length > 0) ?
					<div className='drop-gap'>
						<div className='drop-gap-row'>{joins ? `One more ${dragged.name}` : 'Drop here'}</div>
					</div>
					: null
			}
		</div>
	);
};

interface TerrainDropTargetProps {
	encounter: Encounter;
	draggedTerrain: Terrain | null;
	getSlot: (slot: TerrainSlot) => ReactNode;
}

const TerrainDropTarget = (props: TerrainDropTargetProps) => {
	const { isOver, setNodeRef } = useDroppable({ id: 'terrain' });

	const classNames = [ 'drag-target' ];
	if (props.draggedTerrain) {
		classNames.push('drag-highlight');

		if (isOver) {
			classNames.push('drag-over');
		}
	}

	return (
		<div className={classNames.join(' ')} ref={setNodeRef}>
			<Space orientation='vertical' style={{ width: '100%' }}>
				{props.encounter.terrain.map(slot => props.getSlot(slot))}
				{
					props.encounter.terrain.length === 0 ?
						<div className='ds-text dimmed-text centered-text'>{props.draggedTerrain ? 'Drop here.' : 'Add terrain from the list with +, or drag it here.'}</div>
						: null
				}
			</Space>
			{
				props.draggedTerrain && (props.encounter.terrain.length > 0) ?
					<div className='drop-gap'>
						<div className='drop-gap-row'>{props.encounter.terrain.some(slot => slot.terrainID === props.draggedTerrain!.id) ? `One more ${props.draggedTerrain.name}` : 'Drop here'}</div>
					</div>
					: null
			}
		</div>
	);
};

// #endregion

// #region Slots

interface MonsterSlotPanelProps {
	slot: EncounterSlot;
	groupID: string;
	encounter: Encounter;
	sourcebooks: Sourcebook[];
	showMonster: (monster: Monster, group: MonsterGroup) => void;
	// Above 0 (and different each time) to flash the row: something else just changed it
	flash: number;
	moveSlot: (slotID: string, fromGroupID: string, toGroupID: string, remove: boolean) => void;
	setSlotCount: (groupID: string, slotID: string, value: number) => void;
	setCustomization: (groupID: string, slotID: string, value: EncounterSlotCustomization) => void;
}

const MonsterSlotPanel = (props: MonsterSlotPanelProps) => {
	const [ showCustomize, setShowCustomize ] = useState<boolean>(false);
	const [ showAddOns, setShowAddOns ] = useState<boolean>(false);
	// When the count goes up, the row fans out that many tokens for a moment
	const [ seenCount, setSeenCount ] = useState(props.slot.count);
	const [ fan, setFan ] = useState<{ id: number, count: number } | null>(null);
	if (seenCount !== props.slot.count) {
		setSeenCount(props.slot.count);
		if ((props.slot.count > seenCount) && (getMotion() === 'full')) {
			setFan({ id: (fan ? fan.id : 0) + 1, count: props.slot.count });
		}
	}
	// (Cleared on a timer, not when its animation ends: a row that's out of sight has no animation to end)
	useEffect(() => {
		if (!fan) {
			return;
		}
		const timer = setTimeout(() => setFan(null), 800);
		return () => clearTimeout(timer);
	}, [ fan ]);

	const originalMonster = SourcebookLogic.getMonster(props.sourcebooks, props.slot.monsterID);
	const monster = EncounterLogic.getCustomizedMonster(props.slot.monsterID, props.slot.customization, props.sourcebooks);
	const monsterGroup = SourcebookLogic.getMonsterGroup(props.sourcebooks, props.slot.monsterID);

	if (!originalMonster || !monster || !monsterGroup) {
		return (
			<div className='slot-row'>
				Unknown monster
			</div>
		);
	}

	const canPromote = (originalMonster.role.organization === MonsterOrganizationType.Elite) || (originalMonster.role.organization === MonsterOrganizationType.Leader);

	const updateCustomization = (change: (copy: EncounterSlotCustomization) => void) => {
		const copy = Utils.copy(props.slot.customization);
		change(copy);
		props.setCustomization(props.groupID, props.slot.id, copy);
	};

	// What has been changed from the stat block, so customizations are visible without opening the panel
	const getChanges = () => {
		const c = props.slot.customization;
		const changes: string[] = [];
		if (c.levelAdjustment !== 0) {
			changes.push(`Level ${originalMonster.level + c.levelAdjustment}`);
		}
		if (c.staminaAdjustment !== 0) {
			changes.push(`${c.staminaAdjustment > 0 ? '+' : ''}${c.staminaAdjustment} stamina`);
		}
		if (c.minionCountAdjustment !== 0) {
			changes.push(`${c.minionCountAdjustment > 0 ? '+' : ''}${c.minionCountAdjustment} minions`);
		}
		if (c.convertToSolo) {
			changes.push('Solo');
		}
		if (c.addOnIDs.length > 0) {
			changes.push(`${c.addOnIDs.length} ${c.addOnIDs.length === 1 ? 'add-on' : 'add-ons'}`);
		}
		if (c.itemIDs.length > 0) {
			changes.push(`${c.itemIDs.length} ${c.itemIDs.length === 1 ? 'treasure' : 'treasures'}`);
		}
		c.conditions.forEach(condition => changes.push(`Starts ${ConditionLogic.getName(condition)}`));
		return changes;
	};

	const getCustomizePanel = () => {
		const getPresets = () => {
			return (
				<Flex wrap={true} gap={6}>
					<Button size='small' disabled={originalMonster.level + props.slot.customization.levelAdjustment <= 1} onClick={() => updateCustomization(c => c.levelAdjustment -= 1)}>One level weaker</Button>
					<Button size='small' onClick={() => updateCustomization(c => c.levelAdjustment += 1)}>One level stronger</Button>
					{
						canPromote ?
							<Button size='small' type={props.slot.customization.convertToSolo ? 'primary' : 'default'} onClick={() => updateCustomization(c => c.convertToSolo = !c.convertToSolo)}>
								{props.slot.customization.convertToSolo ? 'Solo (undo)' : 'Make it a solo boss'}
							</Button>
							: null
					}
					{
						getChanges().length > 0 ?
							<Button
								size='small'
								type='text'
								onClick={() => updateCustomization(c => {
									c.levelAdjustment = 0;
									c.staminaAdjustment = 0;
									c.minionCountAdjustment = 0;
									c.convertToSolo = false;
									c.addOnIDs = [];
									c.itemIDs = [];
									c.conditions = [];
								})}
							>
								Reset to stat block
							</Button>
							: null
					}
				</Flex>
			);
		};

		const getLevelAdjust = () => {
			const setAdjustment = (value: number) => {
				const copy = Utils.copy(props.slot.customization);
				copy.levelAdjustment = value;
				props.setCustomization(props.groupID, props.slot.id, copy);
			};

			return (
				<Expander title='Level'>
					<NumberSpin
						min={1 - originalMonster.level}
						value={props.slot.customization.levelAdjustment}
						format={value => `${value + originalMonster.level}`}
						onChange={setAdjustment}
					/>
				</Expander>
			);
		};

		const getStaminaAdjust = () => {
			const setAdjustment = (value: number) => {
				const copy = Utils.copy(props.slot.customization);
				copy.staminaAdjustment = value;
				props.setCustomization(props.groupID, props.slot.id, copy);
			};

			return (
				<Expander title='Stamina'>
					<NumberSpin
						min={1 - originalMonster.stamina}
						value={props.slot.customization.staminaAdjustment}
						format={value => `${value + originalMonster.stamina}`}
						onChange={setAdjustment}
					/>
				</Expander>
			);
		};

		const getMinionCountAdjust = () => {
			const setAdjustment = (value: number) => {
				const copy = Utils.copy(props.slot.customization);
				copy.minionCountAdjustment = value;
				props.setCustomization(props.groupID, props.slot.id, copy);
			};

			if (monster.role.organization !== MonsterOrganizationType.Minion) {
				return null;
			}

			const count = props.slot.count * MonsterLogic.getRoleMultiplier(MonsterOrganizationType.Minion);

			return (
				<Expander title='Minion Count'>
					<NumberSpin
						min={1 - count}
						value={props.slot.customization.minionCountAdjustment}
						format={value => `${value + count}`}
						onChange={setAdjustment}
					/>
				</Expander>
			);
		};

		const getInitialState = () => {
			const setStaminaDamage = (value: number) => {
				const copy = Utils.copy(props.slot.customization);
				copy.staminaDamage = value;
				props.setCustomization(props.groupID, props.slot.id, copy);
			};

			const setStaminaTemp = (value: number) => {
				const copy = Utils.copy(props.slot.customization);
				copy.staminaTemp = value;
				props.setCustomization(props.groupID, props.slot.id, copy);
			};

			const addCondition = (condition: Condition) => {
				const copy = Utils.copy(props.slot.customization);
				copy.conditions.push(condition);
				props.setCustomization(props.groupID, props.slot.id, copy);
			};

			const editCondition = (condition: Condition) => {
				const copy = Utils.copy(props.slot.customization);
				const index = copy.conditions.findIndex(c => c.id === condition.id);
				if (index !== -1) {
					copy.conditions[index] = condition;
					props.setCustomization(props.groupID, props.slot.id, copy);
				}
			};

			const deleteCondition = (condition: Condition) => {
				const copy = Utils.copy(props.slot.customization);
				copy.conditions = copy.conditions.filter(c => c.id !== condition.id);
				props.setCustomization(props.groupID, props.slot.id, copy);
			};

			return (
				<Expander title='Initial State'>
					<HeaderText>Stamina</HeaderText>
					<NumberSpin
						label='Damage'
						min={0}
						steps={[ 1, 5 ]}
						value={props.slot.customization.staminaDamage}
						onChange={setStaminaDamage}
					/>
					<NumberSpin
						label='Temp Stamina'
						min={0}
						steps={[ 1, 5 ]}
						value={props.slot.customization.staminaTemp}
						onChange={setStaminaTemp}
					/>
					<HeaderText
						extra={
							<ConditionAddMenu
								encounterConditions={ConditionExtractionLogic.getConditionsForEncounter(props.encounter, props.sourcebooks)}
								onAdd={addCondition}
							>
								<Button type='text' icon={<PlusOutlined />} />
							</ConditionAddMenu>
						}
					>
						Conditions
					</HeaderText>
					<Space orientation='vertical' style={{ width: '100%' }}>
						{
							props.slot.customization.conditions.map(c => (
								<ConditionPanel
									key={c.id}
									condition={c}
									onChange={editCondition}
									onDelete={deleteCondition}
								/>
							))
						}
						{props.slot.customization.conditions.length === 0 ? <Empty /> : null}
					</Space>
				</Expander>
			);
		};

		const getPromote = () => {
			const setSlotConvertToSolo = (value: boolean) => {
				const copy = Utils.copy(props.slot.customization);
				copy.convertToSolo = value;
				props.setCustomization(props.groupID, props.slot.id, copy);
			};

			if (!canPromote) {
				return null;
			}

			return (
				<Expander title='Promote to Solo'>
					<Toggle label='Turn this monster into a Solo' value={props.slot.customization.convertToSolo} onChange={setSlotConvertToSolo} />
				</Expander>
			);
		};

		const getAddOns = () => {
			if (monsterGroup.addOns.length === 0) {
				return null;
			}

			const addAddOn = (addOnID: string) => {
				const copy = Utils.copy(props.slot.customization);
				copy.addOnIDs.push(addOnID);
				setShowAddOns(false);
				props.setCustomization(props.groupID, props.slot.id, copy);
			};

			const removeAddOn = (index: number) => {
				const copy = Utils.copy(props.slot.customization);
				copy.addOnIDs = copy.addOnIDs.filter((_, n) => n !== index);
				setShowAddOns(false);
				props.setCustomization(props.groupID, props.slot.id, copy);
			};

			return (
				<Expander title='Customize'>
					<HeaderText
						extra={<Button type='text' icon={<PlusOutlined />} onClick={() => setShowAddOns(true)} />}
					>
						Customizations
					</HeaderText>
					<Space orientation='vertical' style={{ width: '100%' }}>
						{
							props.slot.customization.addOnIDs
								.map((id, index) => ({ addOn: monsterGroup.addOns.find(a => a.id === id), index }))
								.filter(entry => !!entry.addOn)
								.map(entry => (
									<Expander
										key={`${entry.addOn!.id}-${entry.index}`}
										title={entry.addOn!.name}
										extra={[
											<DangerButton key='delete' mode='clear' onConfirm={() => removeAddOn(entry.index)} />
										]}
									>
										<Markdown text={entry.addOn!.description} />
									</Expander>
								))
						}
						{props.slot.customization.addOnIDs.length === 0 ? <Empty /> : null}
					</Space>
					<Drawer open={showAddOns} onClose={() => setShowAddOns(false)} closeIcon={null} size={500}>
						<Modal
							content={
								showAddOns ?
									<Space orientation='vertical' style={{ width: '100%', padding: '20px' }}>
										{
											monsterGroup.addOns
												.filter(a => a.data.repeatable || !props.slot.customization.addOnIDs.includes(a.id))
												.map(a => (
													<SelectablePanel key={a.id} onSelect={() => addAddOn(a.id)}>
														<HeaderText>{a.name}</HeaderText>
														<Markdown text={a.description} />
													</SelectablePanel>
												))
										}
									</Space>
									: null
							}
							onClose={() => setShowAddOns(false)}
						/>
					</Drawer>
				</Expander>
			);
		};

		const getTreasures = () => {
			const addItem = (value: string) => {
				const copy = Utils.copy(props.slot.customization);
				copy.itemIDs.push(value);
				props.setCustomization(props.groupID, props.slot.id, copy);
			};

			const removeItem = (value: string) => {
				const copy = Utils.copy(props.slot.customization);
				copy.itemIDs = copy.itemIDs.filter(id => id !== value);
				props.setCustomization(props.groupID, props.slot.id, copy);
			};

			return (
				<Expander title='Treasures'>
					{
						props.slot.customization.itemIDs.map(itemID => {
							const item = SourcebookLogic.getItems(props.sourcebooks).find(i => i.id === itemID);
							if (item) {
								return (
									<Flex key={itemID} align='center'>
										<Field label={item.name} value={item.description} />
										<DangerButton mode='icon' onConfirm={() => removeItem(itemID)} />
									</Flex>
								);
							}

							return null;
						})
					}
					<Select
						style={{ width: '100%' }}
						placeholder='Add an item'
						options={SourcebookLogic.getItems(props.sourcebooks).map(i => ({ value: i.id, label: <Field label={i.name} value={i.description} />, data: i }))}
						onChange={addItem}
					/>
				</Expander>
			);
		};

		return (
			<div className='customize-panel'>
				{getPresets()}
				{getLevelAdjust()}
				{getStaminaAdjust()}
				{getMinionCountAdjust()}
				{getPromote()}
				{getAddOns()}
				{getTreasures()}
				{getInitialState()}
			</div>
		);
	};

	const getMenu = () => {
		return (
			<Space orientation='vertical'>
				<DropdownButton
					label='Move To'
					items={[
						...props.encounter.groups
							.map((g, n) => ({ id: g.id, name: `Group ${n + 1}` }))
							.filter(g => g.id !== props.groupID)
							.map(g => ({ key: g.id, label: <div className='ds-text centered-text'>{g.name}</div> })),
						{ key: '', label: <div className='ds-text centered-text'>New Group</div> }
					]}
					onClick={toGroupID => props.moveSlot(props.slot.id, props.groupID, toGroupID, true)}
				/>
				<DropdownButton
					label='Copy To'
					items={[
						...props.encounter.groups
							.map((g, n) => ({ id: g.id, name: `Group ${n + 1}` }))
							.filter(g => g.id !== props.groupID)
							.map(g => ({ key: g.id, label: <div className='ds-text centered-text'>{g.name}</div> })),
						{ key: '', label: <div className='ds-text centered-text'>New Group</div> }
					]}
					onClick={toGroupID => props.moveSlot(props.slot.id, props.groupID, toGroupID, false)}
				/>
			</Space>
		);
	};

	// The usual description, but with a level that counts to its new value when it changes
	const getDescription = () => {
		const description = MonsterLogic.getMonsterDescription(monster);
		const match = /^Level (\d+)(.*)$/.exec(description);
		return match ? <>Level <CountingNumber value={parseInt(match[1])} />{match[2]}</> : description;
	};

	// Tokens fanned out from the row's own, to show the count (a squad of minions is a cluster of four), up to as many as fit
	const getFan = (current: { id: number, count: number }) => {
		const isMinion = monster.role.organization === MonsterOrganizationType.Minion;
		// (The row's own token is the first of them; a squad's four are all fanned, since the row's token is only one)
		const shown = isMinion ? Math.min(current.count, 3) : Math.min(current.count - 1, 4);
		return (
			<div key={current.id} className={isMinion ? 'slot-fan squads' : 'slot-fan'} aria-hidden='true'>
				{
					Array.from({ length: shown }, (_, n) => (
						<div key={n} className='fanned' style={{ '--fan-index': n + 1 } as CSSProperties}>
							{
								isMinion ?
									Array.from({ length: 4 }, (_, m) => <MonsterToken key={m} monster={monster} size={14} />)
									: <MonsterToken monster={monster} size={30} />
							}
						</div>
					))
				}
			</div>
		);
	};

	return (
		<>
			<div className={showCustomize ? 'slot-row customizing' : 'slot-row'}>
				{props.flash ? <div key={props.flash} className='slot-flash' /> : null}
				<div className='content'>
					<Flex align='center' justify='space-between' gap={8} wrap={true}>
						<div className={fan ? 'slot-monster fanning' : 'slot-monster'}>
							<MonsterInfo monster={monster} description={getDescription()} />
							{fan ? getFan(fan) : null}
						</div>
						<Flex align='center' gap={8}>
							<Tooltip title={`${monster.encounterValue} EV each`}>
								<div className='ev-pill'>EV <CountingNumber value={Math.floor(EncounterDifficultyLogic.getGroupStrength({ ...FactoryLogic.createEncounterGroup(), slots: [ props.slot ] }, props.sourcebooks))} /></div>
							</Tooltip>
							<Button
								size='small'
								type={showCustomize ? 'primary' : 'default'}
								icon={showCustomize ? <ToolFilled /> : <ToolOutlined />}
								onClick={() => setShowCustomize(!showCustomize)}
							>
								Adjust
							</Button>
							<ButtonGroup
								buttons={[
									{ type: 'button', icon: <InfoCircleOutlined />, tooltip: 'Show stat block', onClick: () => props.showMonster(monster, monsterGroup) },
									{ type: 'dropdown', icon: <EllipsisOutlined />, popover: getMenu() }
								]}
							/>
						</Flex>
					</Flex>
					{
						getChanges().length > 0 ?
							<Flex wrap={true} gap={4} className='slot-changes'>
								{getChanges().map(change => <Pill key={change}>{change}</Pill>)}
							</Flex>
							: null
					}
				</div>
				<div className='actions'>
					{
						monster.role.organization === MonsterOrganizationType.Minion ?
							<NumberSpin
								value={props.slot.count}
								onChange={value => props.setSlotCount(props.groupID, props.slot.id, value)}
							>
								<div className='squad-count'>
									<div className='ds-text bold-text'><CountingNumber value={props.slot.count} format={value => `${value} ${value === 1 ? 'squad' : 'squads'}`} /></div>
									<div className='encounter-list-count'><CountingNumber value={(props.slot.count * MonsterLogic.getRoleMultiplier(monster.role.organization)) + props.slot.customization.minionCountAdjustment} /> minions</div>
								</div>
							</NumberSpin>
							:
							<NumberSpin
								value={props.slot.count}
								format={value => ((value * MonsterLogic.getRoleMultiplier(monster.role.organization)) + props.slot.customization.minionCountAdjustment).toString()}
								onChange={value => props.setSlotCount(props.groupID, props.slot.id, value)}
							/>
					}
				</div>
			</div>
			{showCustomize ? getCustomizePanel() : null}
		</>
	);
};

interface TerrainSlotPanelProps {
	slot: TerrainSlot;
	sourcebooks: Sourcebook[];
	showTerrain: (terrain: Terrain, upgradeIDs: string[]) => void;
	setTerrainCount: (id: string, value: number) => void;
	setTerrainUpgradeIDs: (id: string, value: string[]) => void;
}

const TerrainSlotPanel = (props: TerrainSlotPanelProps) => {
	const [ showCustomize, setShowCustomize ] = useState<boolean>(false);

	const terrain = SourcebookLogic.getTerrains(props.sourcebooks).find(t => t.id === props.slot.terrainID);

	if (!terrain) {
		return (
			<div className='terrain-row'>
				Unknown terrain
			</div>
		);
	}

	const getCustomizePanel = () => {
		return (
			<div className='customize-panel'>
				<Expander title='Customize'>
					<Select
						style={{ width: '100%' }}
						placeholder='Select'
						mode='multiple'
						options={Collections.sort(terrain.upgrades, a => a.label).map(a => ({ value: a.id, label: a.label, cost: a.cost }))}
						optionRender={option => <Flex align='center' gap={8}><div className='ds-text'>{option.data.label}</div><Pill>+{option.data.cost} EV</Pill></Flex>}
						value={props.slot.upgradeIDs}
						onChange={ids => props.setTerrainUpgradeIDs(props.slot.id, ids)}
					/>
				</Expander>
			</div>
		);
	};

	return (
		<>
			<div className={showCustomize ? 'terrain-row customizing' : 'terrain-row'}>
				<div className='content'>
					<Flex align='center' justify='space-between' gap={8} wrap={true}>
						<TerrainInfo terrain={terrain} />
						<ButtonGroup
							buttons={[
								{ type: 'button', icon: <InfoCircleOutlined />, tooltip: 'Show stat block', onClick: () => props.showTerrain(terrain, props.slot.upgradeIDs) },
								terrain.upgrades.length > 0 ? { type: 'button', icon: showCustomize ? <ToolFilled style={{ color: 'var(--fs-accent-light)' }} /> : <ToolOutlined />, tooltip: 'Customize', onClick: () => setShowCustomize(!showCustomize) } : null
							]}
						/>
					</Flex>
				</div>
				<div className='actions'>
					<NumberSpin
						value={props.slot.count}
						onChange={value => props.setTerrainCount(props.slot.id, value)}
					/>
				</div>
			</div>
			{showCustomize ? getCustomizePanel() : null}
		</>
	);
};

// #endregion

// #region List items

interface GroupLabel {
	id: string;
	label: string;
}

interface PreviewingDifficultyBarProps {
	encounter: Encounter;
	targetGroupID: string | null;
	previewing: boolean;
	busy: boolean;
	sourcebooks: Sourcebook[];
	onPartyChange: (party: EncounterParty | null) => void;
	onRescale: ComponentProps<typeof EncounterDifficultyBar>['onRescale'];
}

// The difficulty bar, with a ghost of what the monster under the pointer in the list would do to it
const PreviewingDifficultyBar = (props: PreviewingDifficultyBarProps) => {
	const monster = useSyncExternalStore(MonsterPreview.subscribe, MonsterPreview.get);
	useEffect(() => () => MonsterPreview.set(null), []);

	const { encounter, targetGroupID } = props;
	const preview = useMemo(
		() => (monster && props.previewing ? { encounter: withMonster(encounter, monster, targetGroupID).encounter, name: monster.name } : undefined),
		[ monster, props.previewing, encounter, targetGroupID ]
	);

	return (
		<EncounterDifficultyBar
			encounter={encounter}
			preview={preview}
			busy={props.busy}
			sourcebooks={props.sourcebooks}
			onPartyChange={props.onPartyChange}
			onRescale={props.onRescale}
		/>
	);
};

interface MonsterListItemProps {
	monster: Monster;
	monsterGroup?: MonsterGroup;
	// The encounter's groups, for the "Add to..." menu
	groups?: GroupLabel[];
	targetGroupID?: string | null;
	// (from is the list's row, whose token is thrown to the group)
	addMonster?: (monster: Monster, groupID: string | null, from?: HTMLElement | null) => void;
	// The pointer is over this monster (or, with null, has left it): shows what adding it would do
	previewMonster?: (monster: Monster | null) => void;
	showMonster?: (monster: Monster, monsterGroup: MonsterGroup) => void;
}

// Memoised: this only draws again when one of its props changes, so the props it's given need to be stable ones
const MonsterListItem = memo((props: MonsterListItemProps) => {
	const { attributes, listeners, setNodeRef } = useDraggable({ id: props.monster.id, data: { type: 'monster', element: props.monster } });

	const otherGroups = (props.groups || []).filter(g => g.id !== props.targetGroupID);
	const row = useRef<HTMLDivElement>(null);

	// A row that goes while the pointer is on it (the list is filtered, say) is never left: so it takes its preview with it
	const { monster, previewMonster } = props;
	useEffect(() => {
		return () => {
			if (previewMonster && (MonsterPreview.get() === monster)) {
				previewMonster(null);
			}
		};
	}, [ monster, previewMonster ]);

	return (
		<div
			ref={row}
			className='monster-list-item'
			// (Only for a mouse: a touch enters with a tap and never leaves, which would leave the preview stuck)
			onPointerEnter={props.previewMonster ? e => (e.pointerType === 'mouse') && props.previewMonster!(props.monster) : undefined}
			onPointerLeave={props.previewMonster ? e => (e.pointerType === 'mouse') && props.previewMonster!(null) : undefined}
		>
			<div className='info-container' ref={setNodeRef} {...listeners} {...attributes}>
				<MonsterInfo monster={props.monster} />
			</div>
			<div className='ev-pill'>EV {props.monster.encounterValue}</div>
			<ButtonGroup
				buttons={[
					props.monsterGroup && props.showMonster ?
						{ type: 'button', icon: <InfoCircleOutlined />, tooltip: 'Stat Block', onClick: () => props.showMonster!(props.monster, props.monsterGroup!) }
						: null,
					props.addMonster ?
						{ type: 'button', icon: <PlusOutlined />, tooltip: 'Add', onClick: () => props.addMonster!(props.monster, props.targetGroupID || null, row.current) }
						: null,
					props.addMonster ?
						{
							type: 'dropdown',
							icon: <EllipsisOutlined />,
							tooltip: 'Add to...',
							popover: (
								<Space orientation='vertical'>
									{
										otherGroups.map(group => (
											<Button key={group.id} type='text' block={true} onClick={() => props.addMonster!(props.monster, group.id, row.current)}>{group.label}</Button>
										))
									}
									<Button key='' type='text' block={true} onClick={() => props.addMonster!(props.monster, null, row.current)}>New Group</Button>
								</Space>
							)
						}
						: null
				]}
			/>
		</div>
	);
});

interface TerrainListItemProps {
	terrain: Terrain;
	addTerrain?: (terrain: Terrain) => void;
	showTerrain?: (terrain: Terrain, upgradeIDs: string[]) => void;
}

const TerrainListItem = (props: TerrainListItemProps) => {
	const { attributes, listeners, setNodeRef } = useDraggable({ id: props.terrain.id, data: { type: 'terrain', element: props.terrain } });

	return (
		<div className='terrain-list-item'>
			<div className='info-container' ref={setNodeRef} {...listeners} {...attributes}>
				<TerrainInfo terrain={props.terrain} />
			</div>
			<div className='ev-pill'>EV {props.terrain.encounterValue}</div>
			<ButtonGroup
				buttons={[
					props.showTerrain ?
						{ type: 'button', icon: <InfoCircleOutlined />, tooltip: 'Stat Block', onClick: () => props.showTerrain!(props.terrain, []) }
						: null,
					props.addTerrain ?
						{ type: 'button', icon: <PlusOutlined />, tooltip: 'Add', onClick: () => props.addTerrain!(props.terrain) }
						: null
				]}
			/>
		</div>
	);
};

// #endregion
