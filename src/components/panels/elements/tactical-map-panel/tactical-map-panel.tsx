import { AppstoreOutlined, BlockOutlined, BorderOuterOutlined, BulbOutlined, CloseOutlined, CloudOutlined, CompassOutlined, DownloadOutlined, ExpandOutlined, FileTextOutlined, GlobalOutlined, HighlightOutlined, InboxOutlined, InfoCircleOutlined, RotateLeftOutlined, RotateRightOutlined, StarOutlined, SwapOutlined, TeamOutlined, ZoomInOutlined } from '@ant-design/icons';
import { Button, ColorPicker, Divider, Drawer, Flex, Popover, Segmented, Select, Slider, Space, Upload } from 'antd';
import { CSSProperties, MouseEvent, PointerEvent, ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { HeroToken, MonsterToken } from '@/components/panels/token/token';
import { MapArtCategory, MapArtPreview } from '@/components/panels/elements/tactical-map-panel/map-art-preview/map-art-preview';
import { MapBoundaries, MapFurniture, MapFurnitureKind, MapItem, MapLight, MapMini, MapPosition, MapSticker, MapStickerKind, MapTexture, MapTile, MapWall, MapWallTexture, MapZone, TacticalMap } from '@/models/tactical-map';
import { MapMeasure, SharedMapMeasure } from '@/models/map-measure';
import { MapMiniPanel, getMiniConditionLetters, getMiniInfo, getMiniMovement, getMiniSpeed, getMiniStamina } from '@/components/panels/elements/tactical-map-panel/map-mini/map-mini';
import { MapView, MapViewLogic } from '@/logic/map-view-logic';
import { ScatterToken, TacticalMapLogic } from '@/logic/tactical-map-logic';
import { SceneCover, SceneLink, SceneMeasure, SceneMini, ScenePickable, ScenePing, SceneZone } from '@/components/panels/elements/tactical-map-panel/map-scene/map-scene';
import { floorTextures, wallTextures } from '@/components/panels/elements/tactical-map-panel/map-canvas/map-texture-options';
import { furnitureKinds, getFurnitureDefaultColor } from '@/components/panels/elements/tactical-map-panel/map-canvas/map-furniture-art';
import { getStickerDefaultColor, stickerKinds } from '@/components/panels/elements/tactical-map-panel/map-canvas/map-sticker-art';
import { Ability } from '@/models/ability';
import { Collections } from '@/utils/collections';
import { ConditionExtractionLogic } from '@/logic/condition-extraction-logic';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { Empty } from '@/components/controls/empty/empty';
import { Encounter } from '@/models/encounter';
import { EncounterLogic } from '@/logic/encounter-logic';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { FactoryLogic } from '@/logic/factory-logic';
import { Field } from '@/components/controls/field/field';
import { GridSquarePanel } from '@/components/panels/elements/tactical-map-panel/grid-square/grid-square';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroVitalsModal } from '@/components/modals/hero-vitals/hero-vitals-modal';
import { LabelControl } from '@/components/controls/label-control/label-control';
import { MapArtSelectModal } from '@/components/modals/select/map-art-select/map-art-select-modal';
import { MapCanvas } from '@/components/panels/elements/tactical-map-panel/map-canvas/map-canvas';
import { MapFurniturePanel } from '@/components/panels/elements/tactical-map-panel/map-furniture/map-furniture';
import { MapLevelsModal } from '@/components/modals/map-levels/map-levels-modal';
import { MapLightPanel } from '@/components/panels/elements/tactical-map-panel/map-light/map-light';
import { MapPing } from '@/models/map-ping';
import { MapScenePanel } from '@/components/panels/elements/tactical-map-panel/map-scene/map-scene-panel';
import { MapStickerPanel } from '@/components/panels/elements/tactical-map-panel/map-sticker/map-sticker';
import { MapTilePanel } from '@/components/panels/elements/tactical-map-panel/map-tile/map-tile';
import { MapWallPanel } from '@/components/panels/elements/tactical-map-panel/map-wall/map-wall';
import { MapWallVertexPanel } from '@/components/panels/elements/tactical-map-panel/map-wall-vertex/map-wall-vertex';
import { MapZonePanel } from '@/components/panels/elements/tactical-map-panel/map-zone/map-zone';
import { MarkdownEditor } from '@/components/controls/markdown/markdown';
import { Monster } from '@/models/monster';
import { MonsterGroup } from '@/models/monster-group';
import { MonsterModal } from '@/components/modals/monster/monster-modal';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { MusterLogic } from '@/logic/muster-logic';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { PanelMode } from '@/enums/panel-mode';
import { Radial } from '@/components/controls/radial/radial';
import { SheetFormatter } from '@/logic/classic-sheet/sheet-formatter';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { TacticalMapEditMode } from '@/enums/tactical-map-edit-mode';
import { TextInput } from '@/components/controls/text-input/text-input';
import { Toggle } from '@/components/controls/toggle/toggle';
import { UndoButtons } from '@/components/controls/undo-buttons/undo-buttons';
import { Utils } from '@/utils/utils';
import { WALL_HEIGHT } from '@/components/panels/elements/tactical-map-panel/map-scene/scene-walls';
import { getEncounterGroupColor } from '@/data/encounter-group-colors';
import { mapLightPresets } from '@/data/map-light-presets';
import { useOptions } from '@/contexts/data-context';
import { useUndoHistory } from '@/hooks/use-undo-history';

import './tactical-map-panel.scss';

export interface MapItemStyle {
	left: string;
	top: string;
	width: string;
	height: string;
	borderRadius: string;
	backgroundSize: string;
}

const defaultSquareSize = 50;
const minSquareSize = 5;
const maxSquareSize = 150;

interface SelectedMonsterInfo {
	monster: Monster;
	monsterGroup?: MonsterGroup;
	encounter?: Encounter;
}

interface Props {
	map: TacticalMap;
	display: TacticalMapDisplayType;
	heroes?: Hero[];
	encounters?: Encounter[];
	sourcebooks: Sourcebook[];
	mode?: PanelMode;
	// When a mini's move changes its encounter (the squares its hero or monster has moved), that comes too, to be saved with the map
	updateMap?: (map: TacticalMap, encounter?: Encounter) => void;
	updateHero?: (hero: Hero) => void;
	updateEncounter?: (encounter: Encounter) => void;
	// For a connected player: the minis they may drag, and what to do when they drop one on a square
	movableMiniIDs?: string[];
	// z is only given when taking stairs or a ladder to another level; path only when the mini was dragged (every square it went through, start and end included);
	// free when Shift was held, so the move doesn't count towards the hero's movement
	onMoveMini?: (miniID: string, x: number, y: number, z?: number, path?: { x: number, y: number }[], free?: boolean) => void;
	// For a connected player choosing an ability's targets: the minis chosen, and what to do when they click one (while this is set, no minis can be dragged)
	targetIDs?: string[];
	onToggleTarget?: (miniID: string) => void;
	// Clicking a mini (where that shows what it can see): for a connected player, clicking their own makes it the one they act as
	onSelectMini?: (mini: MapMini) => void;
	// Double-clicking a mini, where that doesn't open its details here: for a connected player, double-clicking their own opens its vitals and abilities
	onOpenMini?: (mini: MapMini) => void;
	// For the director: use one of a hero's or monster's abilities, picked from their details (a hero's Abilities tab, or a monster's stat block)
	onUseAbility?: (creature: Hero | Monster, ability: Ability) => void;
	// Shown in place of the bottom toolbar (such as the bar for an ability being used, while its targets are chosen)
	footer?: ReactNode;
	// Pings showing on this map, and what to do when someone long-presses a square to ping it
	pings?: MapPing[];
	onPing?: (x: number, y: number, z: number) => void;
	// What other people are measuring on this map, and (if this map is being shared) how to share what this person is measuring
	measures?: SharedMapMeasure[];
	onMeasure?: (measure: MapMeasure | null) => void;
}

// What someone is measuring is shared at most this often (in milliseconds), however fast the pointer moves
const MEASURE_INTERVAL = 100;

// How long a player's moved mini waits at its new square for the director's app to confirm the move, before going back
const PENDING_MOVE_MS = 5000;

// How long to hold a square to ping it, and how far the pointer can wander meanwhile
const LONG_PRESS_MS = 500;
const LONG_PRESS_SLOP = 8;
// Where this device remembers whether maps are looked at in 3D
const MAP_3D_KEY = 'forgesteel-map-3d';

export const TacticalMapPanel = (props: Props) => {
	const options = useOptions();
	const history = useUndoHistory<TacticalMap>(Utils.copy(props.map), value => props.updateMap?.(value), { keyboard: !!props.updateMap });
	const map = history.value;
	const updateMap = (value: TacticalMap, encounter?: Encounter) => {
		history.set(value);
		if (props.updateMap) {
			props.updateMap(value, encounter);
		}
	};
	// Moving a mini during an encounter counts towards the squares its hero or monster has moved this turn.
	// Saving is asynchronous, so moves made in quick succession would each start from an encounter that doesn't have the last one yet;
	// the encounters sent with a move are kept until the saved ones catch up (or for a couple of seconds, in case something else changed them meanwhile)
	const sentEncounters = useRef<Record<string, { encounter: Encounter, sentAt: number }>>({});
	useEffect(() => {
		(props.encounters || []).forEach(e => {
			const sent = sentEncounters.current[e.id];
			if (sent && (JSON.stringify(sent.encounter) === JSON.stringify(e))) {
				delete sentEncounters.current[e.id];
			}
		});
	}, [ props.encounters ]);
	const countMiniMove = (mini: MapMini, to: MapPosition, squares?: number) => {
		if (!props.encounters) {
			return undefined;
		}
		const now = Date.now();
		const encounters = props.encounters.map(e => {
			const sent = sentEncounters.current[e.id];
			return sent && (now - sent.sentAt < 2000) ? sent.encounter : e;
		});
		const encounter = TacticalMapLogic.countMiniMove(encounters, mini, mini.position, to, squares);
		if (encounter) {
			sentEncounters.current[encounter.id] = { encounter: encounter, sentAt: now };
		}
		return encounter ?? undefined;
	};
	// The map can also change from outside this panel (a connected player moving their mini, or a new version reaching a player); take those changes in
	const historyRef = useRef(history);
	historyRef.current = history;
	useEffect(() => {
		if (JSON.stringify(props.map) !== JSON.stringify(historyRef.current.value)) {
			historyRef.current.set(Utils.copy(props.map));
		}
	}, [ props.map ]);
	const [ editMode, setEditMode ] = useState<TacticalMapEditMode>(TacticalMapEditMode.Map);
	const [ lightPreset, setLightPreset ] = useState<string>('torch');
	const [ furnitureKind, setFurnitureKind ] = useState<MapFurnitureKind>('table');
	const [ stickerKind, setStickerKind ] = useState<MapStickerKind>('blood-splatter');
	const [ editAdding, setEditAdding ] = useState<boolean>(false);
	// Knocking squares out of floors, or lengths out of walls (only those two have it)
	const [ editDestroying, setEditDestroying ] = useState<boolean>(false);
	const destroying = editDestroying && ((editMode === TacticalMapEditMode.Tiles) || (editMode === TacticalMapEditMode.Walls));
	const [ selectionStartSquare, setSelectionStartSquare ] = useState<MapPosition | null>(null);
	const [ selectionEndSquare, setSelectionEndSquare ] = useState<MapPosition | null>(null);
	const [ wallStartVertex, setWallStartVertex ] = useState<MapPosition | null>(null);
	const [ wallEndVertex, setWallEndVertex ] = useState<MapPosition | null>(null);
	// Whether a wall drawn between corners that aren't in line curves, or runs straight at an angle
	const [ wallCurved, setWallCurved ] = useState<boolean>(false);
	// New tiles are dragged out as rectangles, or drawn as outlines by clicking their corners one at a time
	const [ tileDrawMode, setTileDrawMode ] = useState<'rectangle' | 'outline'>('rectangle');
	const [ tileOutline, setTileOutline ] = useState<MapPosition[]>([]);
	const [ tileOutlineHover, setTileOutlineHover ] = useState<MapPosition | null>(null);
	const drawingOutline = (editMode === TacticalMapEditMode.Tiles) && editAdding && !destroying && (tileDrawMode === 'outline');
	const [ selectedMapItemID, setSelectedMapItemID ] = useState<string | null>(null);
	const [ miniSource, setMiniSource ] = useState<string | null>(() => {
		// The newest encounter: the one most likely to be about to be fought here
		if (props.encounters && props.encounters.length > 0) {
			return props.encounters[props.encounters.length - 1].id;
		}

		if (props.heroes && props.heroes.length > 0) {
			return props.heroes[0].folder;
		}

		return null;
	});
	const [ selectedMini, setSelectedMini ] = useState<{ type: 'hero' | 'monster', encounterID: string, id: string } | null>(null);
	const [ selectedHero, setSelectedHero ] = useState<Hero | null>(null);
	const [ selectedMonster, setSelectedMonster ] = useState<SelectedMonsterInfo | null>(null);
	const [ showLevels, setShowLevels ] = useState<boolean>(false);
	const [ artPicker, setArtPicker ] = useState<{ category: MapArtCategory, options: { value: string, label: string }[], selected: string, onSelect: (value: string) => void } | null>(null);

	// A button showing the current floor, wall, furniture piece or sticker, which opens a picker with a preview of each option
	// (with no width given, it's as wide as it's allowed to be)
	const getArtButton = (category: MapArtCategory, options: { value: string, label: string }[], selected: string, onSelect: (value: string) => void, width?: number) => {
		const label = options.find(o => o.value === selected)?.label ?? selected;
		return (
			<Button
				style={{ width: width ? `${width}px` : undefined, flexShrink: 0, justifyContent: 'flex-start', paddingLeft: '4px' }}
				onClick={() => setArtPicker({ category: category, options: options, selected: selected, onSelect: onSelect })}
			>
				<MapArtPreview category={category} value={selected} width={36} />
				<span className='ds-text'>{label}</span>
			</Button>
		);
	};

	const panelRef = useRef<HTMLDivElement>(null);
	const longPressRef = useRef<{ timer: number, x: number, y: number } | null>(null);
	// The square under the pointer, for showing how far it is from the selected mini
	const [ hoverSquare, setHoverSquare ] = useState<{ x: number, y: number } | null>(null);
	// In the 3D view: the mini under the pointer, and where the pointer is, for showing what's known about it
	const [ sceneHover, setSceneHover ] = useState<{ id: string, x: number, y: number } | null>(null);
	// Esc hides the distance (or route) from the selected mini, until a mini is selected again
	const [ measureHidden, setMeasureHidden ] = useState(false);
	useEffect(() => setMeasureHidden(false), [ selectedMapItemID ]);
	useEffect(() => {
		if ((options.mapDistance === 'none') || !selectedMapItemID || measureHidden) {
			return;
		}
		const onKeyDown = (e: KeyboardEvent) => {
			if ((e.key === 'Escape') && !e.defaultPrevented) {
				setMeasureHidden(true);
				setHoverSquare(null);
			}
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [ options.mapDistance, selectedMapItemID, measureHidden ]);
	// The routes from the selected mini, worked out once for where it is on this map, not each time the pointer moves
	const routesRef = useRef<{ map: TacticalMap, miniID: string, x: number, y: number, z: number, routes: ReturnType<typeof TacticalMapLogic.getRoutes> } | null>(null);
	// What this person is measuring, as the map was last drawn; shared whenever it changes, but not more often than MEASURE_INTERVAL
	const measureRef = useRef<MapMeasure | null>(null);
	const onMeasureRef = useRef(props.onMeasure);
	onMeasureRef.current = props.onMeasure;
	const measureSendRef = useRef({ sent: 'null', at: 0, timer: 0 });
	useEffect(() => {
		const send = measureSendRef.current;
		const key = JSON.stringify(measureRef.current);
		window.clearTimeout(send.timer);
		if (!props.onMeasure || (key === send.sent)) {
			return;
		}
		const go = () => {
			send.sent = JSON.stringify(measureRef.current);
			send.at = Date.now();
			onMeasureRef.current?.(measureRef.current);
		};
		const wait = MEASURE_INTERVAL - (Date.now() - send.at);
		if (wait <= 0) {
			go();
		} else {
			send.timer = window.setTimeout(go, wait);
		}
	});
	// Stop sharing when the map goes away
	useEffect(() => {
		const send = measureSendRef.current;
		return () => {
			window.clearTimeout(send.timer);
			if (send.sent !== 'null') {
				onMeasureRef.current?.(null);
			}
		};
	}, []);
	// Working out what a mini can see takes a while on a big map, so it's only done again when something has changed
	const sightCacheRef = useRef<{ map: TacticalMap, key: string, squares: Set<string> } | null>(null);
	// A player's moves that the director's app hasn't confirmed yet: each mini is shown at its new square meanwhile
	const [ pendingMoves, setPendingMoves ] = useState<Record<string, { x: number, y: number }>>({});
	const requestMove = (miniID: string, x: number, y: number, path?: { x: number, y: number }[], free?: boolean) => {
		setPendingMoves(moves => ({ ...moves, [miniID]: { x: x, y: y } }));
		props.onMoveMini!(miniID, x, y, undefined, path, free);
		// If it's refused (or lost), the mini goes back to where the director's map has it
		window.setTimeout(() => setPendingMoves(moves => {
			if ((moves[miniID]?.x !== x) || (moves[miniID]?.y !== y)) {
				return moves;
			}
			const next = { ...moves };
			delete next[miniID];
			return next;
		}), PENDING_MOVE_MS);
	};
	// Once the director's map has a mini where it was moved to, the move is done
	useEffect(() => {
		setPendingMoves(moves => {
			const done = Object.keys(moves).filter(id => {
				const item = props.map.items.find(i => i.id === id);
				return !item || ((item.type === 'mini') && (item.position.x === moves[id].x) && (item.position.y === moves[id].y));
			});
			if (done.length === 0) {
				return moves;
			}
			const next = { ...moves };
			done.forEach(id => delete next[id]);
			return next;
		});
	}, [ props.map ]);
	const [ squareSize, setSquareSize ] = useState<number>(defaultSquareSize);
	// The map's art isn't painted until the map has been zoomed to fit: painting it at the default size first,
	// only to throw it away straight after, can take seconds on a big map
	const [ fitted, setFitted ] = useState<boolean>(props.display === TacticalMapDisplayType.Thumbnail);
	// How this person has turned the map to look at it: it's only how it's drawn for them, and the map itself isn't changed.
	// In the editor (which is also how the director sees the map during a session) the map can be turned while looking at it, moving minis or
	// setting fog; while anything else is being edited it's shown as it is, so that it can all be drawn and dragged square to the screen
	const [ rotation, setRotation ] = useState<number>(0);
	const canTurnView = (props.display === TacticalMapDisplayType.DirectorView)
		|| (props.display === TacticalMapDisplayType.Player)
		|| ((props.display === TacticalMapDisplayType.DirectorEdit) && [ TacticalMapEditMode.Map, TacticalMapEditMode.Minis, TacticalMapEditMode.Fog ].includes(editMode));
	// The 3D view: the map as a scene, with its walls and its minis standing up. It's for looking at the map and moving minis on it;
	// adding to the map or editing it is done on the flat map
	// (The choice is kept on this device, so the next map opens the same way)
	const [ threeD, setThreeDState ] = useState<boolean>(() => {
		try {
			return window.localStorage.getItem(MAP_3D_KEY) === 'true';
		} catch {
			return false;
		}
	});
	const setThreeD = (value: boolean) => {
		setThreeDState(value);
		try {
			window.localStorage.setItem(MAP_3D_KEY, value ? 'true' : 'false');
		} catch {
			// (It just isn't remembered)
		}
	};
	// How far round the map the 3D view's camera is looking from
	const sceneTurn = useRef<number>(0);
	const canShow3D = (props.display === TacticalMapDisplayType.DirectorView)
		|| (props.display === TacticalMapDisplayType.Player)
		|| ((props.display === TacticalMapDisplayType.DirectorEdit) && ((editMode === TacticalMapEditMode.Map) || ((editMode !== TacticalMapEditMode.Fog) && !editAdding && !destroying)));
	const show3D = threeD && canShow3D;
	const viewRotation = canTurnView && !show3D ? MapViewLogic.normalizeRotation(rotation) : 0;
	const view = useMemo<MapView>(() => ({ rotation: viewRotation }), [ viewRotation ]);

	// The level being looked at; new items go on it. A player looks at the level their mini is on
	const getOwnMiniLevel = (value: TacticalMap) => {
		const own = value.items.filter(i => i.type === 'mini').find(i => props.movableMiniIDs?.includes(i.id));
		return own ? TacticalMapLogic.getFloorLevel(value, own.position.z) : null;
	};
	// The levels someone can look at: a player can't see levels the director has hidden, unless one of their minis is on it
	const isPlayer = props.display === TacticalMapDisplayType.Player;
	const getViewableLevels = (value: TacticalMap) => isPlayer ? TacticalMapLogic.getPlayerLevels(value, props.movableMiniIDs || []) : TacticalMapLogic.getLevels(value);
	// The pad's level adjuster: left where it's set, so an item can be moved up or down several times in a row
	const [ moveDZ, setMoveDZ ] = useState<number>(0);
	const [ zLevel, setZLevel ] = useState<number>(() => getOwnMiniLevel(props.map) ?? getViewableLevels(props.map)[0] ?? TacticalMapLogic.getLevels(props.map)[0]);
	const ownMiniLevel = getOwnMiniLevel(map);
	useEffect(() => {
		if (ownMiniLevel !== null) {
			setZLevel(ownMiniLevel);
		}
	}, [ ownMiniLevel ]);
	const levels = TacticalMapLogic.getLevels(map);
	const viewableLevels = getViewableLevels(map);
	// If the level being looked at is hidden from a player, they're moved to one they can see
	const canViewLevel = viewableLevels.includes(zLevel);
	useEffect(() => {
		if (!canViewLevel && (viewableLevels.length > 0)) {
			setZLevel(ownMiniLevel ?? viewableLevels[0]);
		}
	}, [ canViewLevel, viewableLevels, ownMiniLevel ]);
	const levelMap = canViewLevel ? TacticalMapLogic.getLevelMap(map, zLevel) : { ...map, items: [] };
	// The nearest level below this one, seen faintly through any gaps in this one's floor (but only if it can be looked at itself)
	const nearestBelow = levels.filter(l => l < zLevel).pop();
	const levelBelow = canViewLevel && (nearestBelow !== undefined) && viewableLevels.includes(nearestBelow) ? nearestBelow : undefined;
	const levelBelowMap = levelBelow === undefined ? null : TacticalMapLogic.getLevelMap(map, levelBelow);
	const size = props.display === TacticalMapDisplayType.Thumbnail ? 5 : squareSize;

	// Parallax: the level below is drawn in perspective, as seen from above the middle of the part of the map that's on screen,
	// so it shifts against this level as the map scrolls
	const levelBelowRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const layer = levelBelowRef.current;
		if (!layer || (levelBelow === undefined) || (props.display === TacticalMapDisplayType.Thumbnail) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return;
		}

		// How far above this level the viewer is, in squares
		const VIEWER_HEIGHT = 20;
		const scale = VIEWER_HEIGHT / (VIEWER_HEIGHT + (zLevel - levelBelow));
		let frame = 0;
		const update = () => {
			frame = 0;
			const grid = layer.parentElement;
			if (!grid) {
				return;
			}
			// What's on screen: the grid, cut down by the window and anything it scrolls inside
			const rect = grid.getBoundingClientRect();
			let visible = { left: Math.max(rect.left, 0), top: Math.max(rect.top, 0), right: Math.min(rect.right, window.innerWidth), bottom: Math.min(rect.bottom, window.innerHeight) };
			for (let el = grid.parentElement; el; el = el.parentElement) {
				const style = getComputedStyle(el);
				if ((style.overflowX !== 'visible') || (style.overflowY !== 'visible')) {
					const r = el.getBoundingClientRect();
					visible = { left: Math.max(visible.left, r.left), top: Math.max(visible.top, r.top), right: Math.min(visible.right, r.right), bottom: Math.min(visible.bottom, r.bottom) };
				}
			}
			const middle = MapViewLogic.getMapPoint(view, rect, grid.offsetWidth, grid.offsetHeight, (visible.left + visible.right) / 2, (visible.top + visible.bottom) / 2);
			layer.style.transformOrigin = `${middle.x}px ${middle.y}px`;
			layer.style.transform = `scale(${scale})`;
		};
		const schedule = () => {
			if (!frame) {
				frame = window.requestAnimationFrame(update);
			}
		};

		update();
		document.addEventListener('scroll', schedule, true);
		window.addEventListener('resize', schedule);
		return () => {
			document.removeEventListener('scroll', schedule, true);
			window.removeEventListener('resize', schedule);
			if (frame) {
				window.cancelAnimationFrame(frame);
			}
		};
	}, [ levelBelow, zLevel, size, props.display, view ]);

	// In the editor (whatever's being edited, so the map doesn't move when switching between them) the map has a border of empty
	// squares round it, with room to add things round the edge; elsewhere it doesn't, so it doesn't change size as it's edited
	const paddingSquares = props.display === TacticalMapDisplayType.DirectorEdit ? 5 : 0;

	// Picks the largest square size at which the whole map (and its border, in the editor) fits in the space around the panel
	const zoomToFit = () => {
		// The panel sits in the viewport it scrolls in, which is padded to keep the map clear of the controls over it
		const panel = panelRef.current;
		const viewport = panel?.parentElement;
		if (!panel || !viewport) {
			return;
		}

		const bounds = TacticalMapLogic.getMapBoundaries(map) || { minX: 0, minY: 0, maxX: 15, maxY: 15 };
		const widthInSquares = 1 + bounds.maxX - bounds.minX + (paddingSquares * 2);
		const heightInSquares = 1 + bounds.maxY - bounds.minY + (paddingSquares * 2);

		const viewportStyle = getComputedStyle(viewport);
		let availableWidth = viewport.clientWidth - parseFloat(viewportStyle.paddingLeft) - parseFloat(viewportStyle.paddingRight);
		let availableHeight = viewport.clientHeight - parseFloat(viewportStyle.paddingTop) - parseFloat(viewportStyle.paddingBottom);
		// Leave room for scrollbars
		availableWidth -= 2;
		availableHeight -= 2;

		// A map that's been turned takes up more room
		const onScreen = MapViewLogic.getScreenSize(view, widthInSquares, heightInSquares);
		const fitWidth = availableWidth / onScreen.width;
		const fitHeight = availableHeight / onScreen.height;
		const fit = fitHeight > 0 ? Math.min(fitWidth, fitHeight) : fitWidth;
		setSquareSize(Math.max(minSquareSize, Math.min(maxSquareSize, Math.floor(fit / 5) * 5)));
	};

	const hasFitted = useRef<boolean>(false);
	useLayoutEffect(() => {
		// Fitted to begin with, and again whenever the map is turned where there's no zoom (outside the editor), since it would otherwise outgrow its space
		if ((props.display !== TacticalMapDisplayType.Thumbnail) && (!hasFitted.current || (props.display !== TacticalMapDisplayType.DirectorEdit))) {
			zoomToFit();
			setFitted(true);
			hasFitted.current = true;
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ viewRotation ]);

	const updateMapItem = (item: MapItem, encounter?: Encounter) => {
		const copy = Utils.copy(map);
		const index = copy.items.findIndex(i => i.id === item.id);
		if (index !== -1) {
			copy.items[index] = item;
		}
		updateMap(copy, encounter);
	};

	// For a mini that's been dragged, squares is how many it went through on the way (none, for a free move)
	const moveMapItemBy = (id: string, dx: number, dy: number, squares?: number) => {
		const copy = Utils.copy(map);
		const item = copy.items.find(i => i.id === id);
		if (!item) {
			return;
		}
		if (item.type === 'wall') {
			item.pointA.x += dx;
			item.pointA.y += dy;
			item.pointB.x += dx;
			item.pointB.y += dy;
			if (item.control) {
				item.control = { x: item.control.x + dx, y: item.control.y + dy };
			}
		} else if (item.type === 'mini') {
			const to = { ...item.position, x: item.position.x + dx, y: item.position.y + dy };
			const encounter = countMiniMove(item, to, squares);
			item.position = to;
			updateMap(copy, encounter);
			return;
		} else if ((item.type === 'tile') || (item.type === 'zone') || (item.type === 'light') || (item.type === 'furniture')) {
			item.position.x += dx;
			item.position.y += dy;
		}
		updateMap(copy);
	};

	const deleteMapItem = (item: MapItem) => {
		const copy = Utils.copy(map);
		copy.items = copy.items.filter(i => i.id !== item.id);
		updateMap(copy);
	};

	// #region Grid squares

	const gridSquareMouseDown = (pos: MapPosition) => {
		setSelectionStartSquare(pos);
		setSelectionEndSquare(null);
	};

	const gridSquareEntered = (pos: MapPosition) => {
		if (selectionStartSquare) {
			setSelectionEndSquare(pos);
		}
	};

	const gridSquareMouseUp = (pos: MapPosition) => {
		const addTile = (points: MapPosition[]) => {
			const minX = Math.min(...points.map(pt => pt.x));
			const minY = Math.min(...points.map(pt => pt.y));
			const maxX = Math.max(...points.map(pt => pt.x));
			const maxY = Math.max(...points.map(pt => pt.y));

			const tile = FactoryLogic.createMapTile();
			tile.position = { x: minX, y: minY, z: zLevel };
			tile.dimensions = { width: maxX - minX + 1, height: maxY - minY + 1, depth: 1 };

			const copy = Utils.copy(map) as TacticalMap;
			copy.items.push(tile);
			updateMap(copy);
		};

		const addZone = (points: MapPosition[]) => {
			const minX = Math.min(...points.map(pt => pt.x));
			const minY = Math.min(...points.map(pt => pt.y));
			const maxX = Math.max(...points.map(pt => pt.x));
			const maxY = Math.max(...points.map(pt => pt.y));

			const zone = FactoryLogic.createMapZone();
			zone.position = { x: minX, y: minY, z: zLevel };
			zone.dimensions = { width: maxX - minX + 1, height: maxY - minY + 1, depth: 1 };

			const copy = Utils.copy(map) as TacticalMap;
			copy.items.push(zone);
			updateMap(copy);
		};

		const addMini = (points: MapPosition[]) => {
			const minX = Math.min(...points.map(pt => pt.x));
			const minY = Math.min(...points.map(pt => pt.y));
			const maxX = Math.max(...points.map(pt => pt.x));
			const maxY = Math.max(...points.map(pt => pt.y));

			const mini = FactoryLogic.createMapMini();
			mini.position = { x: minX, y: minY, z: zLevel };

			if (selectedMini) {
				mini.content = selectedMini;
				setSelectedMini(null);

				let size = FactoryLogic.createSize(1, 'M');
				const content = getMiniContent(mini);
				if (content) {
					if (mini.content!.type === 'hero') {
						size = HeroLogic.getSize(content as Hero);
					} else {
						size = (content as Monster).size;
					}
				}
				mini.dimensions = { width: size.value, height: size.value, depth: 1 };
			} else {
				const width = maxX - minX + 1;
				const height = maxY - minY + 1;
				const size = Math.min(width, height);
				mini.dimensions = { width: size, height: size, depth: 1 };
			}

			const copy = Utils.copy(map) as TacticalMap;
			copy.items.push(mini);
			updateMap(copy);
		};

		const addFurniture = (points: MapPosition[]) => {
			const minX = Math.min(...points.map(pt => pt.x));
			const minY = Math.min(...points.map(pt => pt.y));
			const maxX = Math.max(...points.map(pt => pt.x));
			const maxY = Math.max(...points.map(pt => pt.y));

			const furniture = FactoryLogic.createMapFurniture(furnitureKind);
			furniture.position = { x: minX, y: minY, z: zLevel };
			// A single click gives the kind's usual size; dragging sets it explicitly
			if ((maxX > minX) || (maxY > minY)) {
				furniture.dimensions = { width: maxX - minX + 1, height: maxY - minY + 1, depth: 1 };
			}

			const copy = Utils.copy(map) as TacticalMap;
			copy.items.push(furniture);
			updateMap(copy);
			setSelectedMapItemID(furniture.id);
			setEditAdding(false);
		};

		const addLight = (pos: MapPosition) => {
			const light = FactoryLogic.createMapLight();
			light.position = { x: pos.x, y: pos.y, z: zLevel };
			const preset = mapLightPresets.find(p => p.id === lightPreset);
			if (preset) {
				light.radius = preset.radius;
				light.color = preset.color;
				light.flicker = preset.flicker;
			}

			const copy = Utils.copy(map) as TacticalMap;
			copy.items.push(light);
			updateMap(copy);
			setSelectedMapItemID(light.id);
			setEditAdding(false);
		};

		const toggleFog = (points: MapPosition[]) => {
			const copy = Utils.copy(map) as TacticalMap;

			const minX = Math.min(...points.map(pt => pt.x));
			const minY = Math.min(...points.map(pt => pt.y));
			const maxX = Math.max(...points.map(pt => pt.x));
			const maxY = Math.max(...points.map(pt => pt.y));

			for (let x = minX; x <= maxX; ++x) {
				for (let y = minY; y <= maxY; ++y) {
					const current = copy.items
						.filter(i => i.type === 'fog')
						.find(i => (i.position.x === x) && (i.position.y === y) && (i.position.z === zLevel));
					if (current) {
						// Remove this fog
						copy.items = copy.items.filter(i => i.id !== current.id);
					} else {
						// Add fog here
						const fog = FactoryLogic.createMapFog();
						fog.position.x = x;
						fog.position.y = y;
						fog.position.z = zLevel;
						copy.items.push(fog);
					}
				}
			}

			updateMap(copy);
		};

		if (selectionStartSquare) {
			if ((editMode === TacticalMapEditMode.Tiles) && editAdding) {
				addTile([ selectionStartSquare, pos ]);
			}
			if ((editMode === TacticalMapEditMode.Tiles) && destroying) {
				const copy = Utils.copy(map) as TacticalMap;
				const minX = Math.min(selectionStartSquare.x, pos.x);
				const minY = Math.min(selectionStartSquare.y, pos.y);
				const maxX = Math.max(selectionStartSquare.x, pos.x);
				const maxY = Math.max(selectionStartSquare.y, pos.y);
				if (TacticalMapLogic.destroyTileSquares(copy, zLevel, minX, minY, maxX, maxY)) {
					updateMap(copy);
				}
			}
			if ((editMode === TacticalMapEditMode.Zones) && editAdding) {
				addZone([ selectionStartSquare, pos ]);
			}
			if ((editMode === TacticalMapEditMode.Minis) && editAdding) {
				addMini([ selectionStartSquare, pos ]);
			}
			if ((editMode === TacticalMapEditMode.Furniture) && editAdding) {
				addFurniture([ selectionStartSquare, pos ]);
			}
			if ((editMode === TacticalMapEditMode.Lights) && editAdding) {
				addLight(pos);
			}
			if (editMode === TacticalMapEditMode.Fog) {
				toggleFog([ selectionStartSquare, pos ]);
			}

			setSelectionStartSquare(null);
			setSelectionEndSquare(null);
		}
	};

	const isGridSquareSelected = (pos: MapPosition) => {
		if (selectionStartSquare && selectionEndSquare) {
			const minX = Math.min(selectionStartSquare.x, selectionEndSquare.x);
			const minY = Math.min(selectionStartSquare.y, selectionEndSquare.y);
			const maxX = Math.max(selectionStartSquare.x, selectionEndSquare.x);
			const maxY = Math.max(selectionStartSquare.y, selectionEndSquare.y);
			return ((pos.x >= minX) && (pos.x <= maxX) && (pos.y >= minY) && (pos.y <= maxY));
		}

		return false;
	};

	// #endregion

	// An outline being drawn is dropped when the tool changes; while drawing, Enter finishes it, Backspace takes back its last corner and Escape drops it
	useEffect(() => {
		if (!drawingOutline) {
			setTileOutline([]);
			setTileOutlineHover(null);
		}
	}, [ drawingOutline, zLevel ]);

	useEffect(() => {
		if (!drawingOutline || (tileOutline.length === 0)) {
			return;
		}
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) {
				return;
			}
			switch (e.key) {
				case 'Enter':
					finishTileOutline(tileOutline);
					break;
				case 'Backspace':
					setTileOutline(tileOutline.slice(0, -1));
					break;
				case 'Escape':
					setTileOutline([]);
					break;
				default:
					return;
			}
			e.preventDefault();
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	});

	// #region Vertices

	// Finishes the outline being drawn, making it into a tile (if it has an inside)
	const finishTileOutline = (points: MapPosition[]) => {
		const outline = { points: points.map(p => ({ x: p.x, y: p.y })) };
		if (TacticalMapLogic.isValidOutline(outline)) {
			const tile = FactoryLogic.createMapTile();
			tile.position = { x: 0, y: 0, z: zLevel };
			TacticalMapLogic.setTileOutline(tile, outline);
			const copy = Utils.copy(map) as TacticalMap;
			copy.items.push(tile);
			updateMap(copy);
		}
		setTileOutline([]);
	};

	const vertexMouseDown = (pos: MapPosition) => {
		if (drawingOutline) {
			// Clicking the first corner again closes the outline; clicking the last one again takes it back off
			const first = tileOutline[0];
			const last = tileOutline[tileOutline.length - 1];
			if (first && (tileOutline.length >= 3) && (first.x === pos.x) && (first.y === pos.y)) {
				finishTileOutline(tileOutline);
			} else if (last && (last.x === pos.x) && (last.y === pos.y)) {
				setTileOutline(tileOutline.slice(0, -1));
			} else {
				setTileOutline([ ...tileOutline, pos ]);
			}
			return;
		}
		setWallStartVertex(pos);
		setWallEndVertex(null);
	};

	const vertexEntered = (pos: MapPosition) => {
		if (drawingOutline) {
			setTileOutlineHover(pos);
		}
		if (wallStartVertex) {
			setWallEndVertex(pos);
		}
	};

	// The wall that dragging from one corner to another makes: along a grid line, it runs from its top or left end;
	// otherwise it runs at an angle (or curves) from the corner the drag started at to the one it ended at
	const getDrawnWall = (from: MapPosition, to: MapPosition) => {
		const wall = FactoryLogic.createMapWall();
		if ((from.x === to.x) || (from.y === to.y)) {
			wall.pointA = { x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), z: zLevel };
			wall.pointB = { x: Math.max(from.x, to.x), y: Math.max(from.y, to.y), z: zLevel };
		} else {
			wall.pointA = { x: from.x, y: from.y, z: zLevel };
			wall.pointB = { x: to.x, y: to.y, z: zLevel };
		}
		TacticalMapLogic.setWallCurved(wall, wallCurved);
		return wall;
	};

	const vertexMouseUp = (pos: MapPosition) => {
		if (wallStartVertex) {
			if ((editMode === TacticalMapEditMode.Walls) && editAdding) {
				if ((wallStartVertex.x === pos.x) && (wallStartVertex.y === pos.y)) {
					// Can't have a wall that's 0 long
				} else {
					const copy = Utils.copy(map) as TacticalMap;
					copy.items.push(getDrawnWall(wallStartVertex, pos));
					updateMap(copy);
				}
			}

			setWallStartVertex(null);
			setWallEndVertex(null);
		}
	};

	const isVertexSelected = (pos: MapPosition) => {
		if (drawingOutline) {
			return tileOutline.some(p => (p.x === pos.x) && (p.y === pos.y));
		}
		if (wallStartVertex) {
			if ((pos.x === wallStartVertex.x) && (pos.y === wallStartVertex.y)) {
				return true;
			}
		}
		if (wallEndVertex) {
			if ((pos.x === wallEndVertex.x) && (pos.y === wallEndVertex.y)) {
				return true;
			}
		}

		if (wallStartVertex && wallEndVertex) {
			if (wallStartVertex.x === wallEndVertex.x) {
				if (pos.x === wallStartVertex.x) {
					const min = Math.min(wallStartVertex.y, wallEndVertex.y);
					const max = Math.max(wallStartVertex.y, wallEndVertex.y);
					return ((pos.y >= min) && (pos.y <= max));
				}
			}
			if (wallStartVertex.y === wallEndVertex.y) {
				if (pos.y === wallStartVertex.y) {
					const min = Math.min(wallStartVertex.x, wallEndVertex.x);
					const max = Math.max(wallStartVertex.x, wallEndVertex.x);
					return ((pos.x >= min) && (pos.x <= max));
				}
			}
		}

		return false;
	};

	// #endregion

	const getMiniContent = (mini: MapMini): Hero | Monster | null => {
		if (mini.content) {
			if (props.encounters) {
				const enc = props.encounters.find(e => e.id === mini.content!.encounterID);
				if (enc) {
					const hero = enc.heroes.find(h => h.id === mini.content!.id);
					if (hero) {
						return hero;
					}
					// A monster in the encounter, or one a hero controls (their companion, retainer or summon)
					const monster = [ ...enc.groups.flatMap(g => g.slots), ...enc.heroes.flatMap(h => h.state.controlledSlots) ]
						.flatMap(s => s.monsters)
						.find(m => m.id === mini.content!.id);
					if (monster) {
						return monster;
					}
				}
			}

			if (props.heroes) {
				const hero = props.heroes.find(h => h.id === mini.content!.id);
				if (hero) {
					return hero;
				}
			}
		}

		return null;
	};

	const getMiniGroupInfo = (mini: MapMini) => {
		if (mini.content && (mini.content.type === 'monster') && props.encounters) {
			const enc = props.encounters.find(e => e.id === mini.content!.encounterID);
			if (enc) {
				const group = enc.groups.find(g => g.slots.some(s => s.monsters.some(m => m.id === mini.content!.id)));
				if (group) {
					return {
						pending: EncounterLogic.isGroupPending(group, enc),
						acting: group.encounterState === 'current',
						arrivesInRound: group.arrivesInRound,
						color: getEncounterGroupColor(group.color)?.value
					};
				}
			}
		}

		return null;
	};

	// Whether it's the turn of the hero a mini stands for: only in a fight they're in (a hero outside one may still say so, from their last)
	const isHeroActing = (mini: MapMini) => {
		if (!mini.content || (mini.content.type !== 'hero') || !props.encounters) {
			return false;
		}
		const enc = props.encounters.find(e => e.id === mini.content!.encounterID);
		return !!enc && enc.heroes.some(h => (h.id === mini.content!.id) && (h.state.encounterState === 'current'));
	};

	const getSelectedHeroEncounterConditions = () => {
		const mini = map.items.filter(item => item.type === 'mini').find(mini => mini.id === selectedMapItemID);
		const encounter = (mini && mini.content && props.encounters) ? props.encounters.find(e => e.id === mini.content!.encounterID) : undefined;
		return encounter ? ConditionExtractionLogic.getConditionsForEncounter(encounter, props.sourcebooks) : [];
	};

	const getMapItemStyle = (x: number, y: number, width: number, height: number, style: 'square' | 'rounded' | 'circle' | 'vertex' | 'wall' | null, dim: MapBoundaries): MapItemStyle => {
		let offsetX = 0;
		let offsetY = 0;
		if ((width < 1) && (style !== 'wall')) {
			offsetX = (1 - width) / 2;
		}
		if ((height < 1) && (style !== 'wall')) {
			offsetY = (1 - height) / 2;
		}

		let radius = '0';
		switch (style) {
			case 'rounded':
				radius = size + 'px';
				break;
			case 'circle':
			case 'vertex':
				radius = '50%';
				break;
		}

		const wallSize = size / 12;

		const dx = x + offsetX - dim.minX;
		const dy = y + offsetY - dim.minY;
		let left = size * dx;
		let top = size * dy;
		if (style === 'vertex') {
			left -= Math.max(5, wallSize);
			top -= Math.max(5, wallSize);
		}
		if (style === 'wall') {
			left -= wallSize;
			top -= wallSize;
		}

		let pixelWidth = size * width;
		let pixelHeight = size * height;
		if (style === 'vertex') {
			pixelWidth = Math.max(10, wallSize * 2);
			pixelHeight = Math.max(10, wallSize * 2);
		}
		if (style === 'wall') {
			pixelWidth += (wallSize * 2);
			pixelHeight += (wallSize * 2);
		}

		return {
			left: left + 'px',
			top: top + 'px',
			width: pixelWidth + 'px',
			height: pixelHeight + 'px',
			borderRadius: radius,
			backgroundSize: size + 'px'
		};
	};

	// The selected mini, if it's on the level being shown, and the squares it can see (set once the map's boundaries are known)
	const sightMini = props.display === TacticalMapDisplayType.Thumbnail ? undefined : levelMap.items.filter(i => i.type === 'mini').find(i => i.id === selectedMapItemID);
	let visibleSquares: Set<string> | null = null;

	// A player doesn't see the minis that the selected mini can't see
	const isMiniInSight = (mini: MapMini) => {
		if (!visibleSquares || (props.display !== TacticalMapDisplayType.Player) || (mini.id === sightMini?.id)) {
			return true;
		}

		const position = pendingMoves[mini.id] ?? mini.position;
		for (let dx = 0; dx < Math.max(1, mini.dimensions.width); ++dx) {
			for (let dy = 0; dy < Math.max(1, mini.dimensions.height); ++dy) {
				if (visibleSquares.has(TacticalMapLogic.getSquareKey(position.x + dx, position.y + dy))) {
					return true;
				}
			}
		}
		return false;
	};

	// #region Rendering

	const changeLevel = (value: number) => {
		setZLevel(value);
		setSelectedMapItemID(null);
		setSelectionStartSquare(null);
		setSelectionEndSquare(null);
		setWallStartVertex(null);
		setWallEndVertex(null);
	};

	// Shows the map from above or in 3D (where it can be: things are added to the map, and taken off it, from above)
	const getViewSwitch = () => {
		return (
			<Segmented
				name='view'
				disabled={!canShow3D}
				title={canShow3D ? undefined : 'The 3D view is for looking at the map and selecting what\'s on it'}
				options={[ { value: 'plan', label: 'Plan' }, { value: '3d', label: '3D' } ]}
				value={show3D ? '3d' : 'plan'}
				onChange={value => setThreeD(value === '3d')}
			/>
		);
	};

	// Turns the map for whoever's looking at it from above (the 3D view is turned by dragging it)
	const getTurnControl = () => {
		if (!canTurnView || show3D) {
			return null;
		}

		const flat = MapViewLogic.isFlat(view);
		return (
			<Popover
				trigger='click'
				placement='bottom'
				content={
					<Space orientation='vertical' style={{ width: '240px' }}>
						<div className='ds-text'>Changes how you see the map, not the map itself.</div>
						<Slider
							min={0}
							max={360}
							marks={{ 0: '0°', 90: '90°', 180: '180°', 270: '270°', 360: '360°' }}
							tooltip={{ formatter: value => `${value}°` }}
							value={rotation}
							onChange={setRotation}
						/>
						<Flex gap={5}>
							<Button block={true} icon={<RotateLeftOutlined />} onClick={() => setRotation(MapViewLogic.normalizeRotation(rotation - 90))}>90°</Button>
							<Button block={true} icon={<RotateRightOutlined />} onClick={() => setRotation(MapViewLogic.normalizeRotation(rotation + 90))}>90°</Button>
							<Button block={true} disabled={flat} onClick={() => setRotation(0)}>Reset</Button>
						</Flex>
					</Space>
				}
			>
				<Button icon={<CompassOutlined style={{ rotate: `${viewRotation}deg` }} />}>
					{flat ? 'Turn' : `${viewRotation}°`}
				</Button>
			</Popover>
		);
	};

	// The controls that sit over the map: they stay where they are while the map scrolls underneath
	const getControls = () => {
		if (props.display === TacticalMapDisplayType.Thumbnail) {
			return null;
		}

		if (props.display !== TacticalMapDisplayType.DirectorEdit) {
			// A player whose mini is on stairs or a ladder can take it
			const stairs = (props.display === TacticalMapDisplayType.Player) && props.onMoveMini && !props.onToggleTarget ?
				TacticalMapLogic.getPlayerStairs(map, props.movableMiniIDs || [])
				: [];

			// Anyone looking at the map can turn it to face them, and look at its other levels (if they're allowed to); stairs can lead to one they can't look at yet
			return (
				<div className='tactical-map-bars'>
					<div className='tactical-map-toolbar view-bar'>
						{getViewSwitch()}
						{getTurnControl()}
						{
							viewableLevels.length > 1 ?
								<Segmented
									name='level'
									options={[ ...viewableLevels ].reverse().map(l => ({ value: l, label: TacticalMapLogic.getLevelName(map, l) }))}
									value={zLevel}
									onChange={changeLevel}
								/>
								: null
						}
						{
							stairs.map(s => {
								const name = getMiniContent(s.mini)?.name;
								return (
									<Button key={s.mini.id} onClick={() => props.onMoveMini!(s.mini.id, s.mini.position.x, s.mini.position.y, s.to)}>
										{s.to > (TacticalMapLogic.getFloorLevel(map, s.mini.position.z) ?? zLevel) ? '↑' : '↓'} {stairs.length > 1 && name ? name + ': ' : ''}Take stairs to {TacticalMapLogic.getLevelName(map, s.to)}
									</Button>
								);
							})
						}
					</div>
				</div>
			);
		}

		const changeEditMode = (mode: TacticalMapEditMode) => {
			setEditMode(mode);
			setSelectedMapItemID(null);
		};

		const clearMap = () => {
			const copy = Utils.copy(map) as TacticalMap;
			copy.items = [];
			updateMap(copy);
		};

		const clearTiles = () => {
			const copy = Utils.copy(map) as TacticalMap;
			copy.items = copy.items.filter(i => i.type !== 'tile');
			updateMap(copy);
		};

		const clearWalls = () => {
			const copy = Utils.copy(map) as TacticalMap;
			copy.items = copy.items.filter(i => i.type !== 'wall');
			updateMap(copy);
		};

		const clearZones = () => {
			const copy = Utils.copy(map) as TacticalMap;
			copy.items = copy.items.filter(i => i.type !== 'zone');
			updateMap(copy);
		};

		const clearMinis = () => {
			const copy = Utils.copy(map) as TacticalMap;
			copy.items = copy.items.filter(i => i.type !== 'mini');
			updateMap(copy);
		};

		const clearLights = () => {
			const copy = Utils.copy(map) as TacticalMap;
			copy.items = copy.items.filter(i => i.type !== 'light');
			updateMap(copy);
		};

		const clearFurniture = () => {
			const copy = Utils.copy(map) as TacticalMap;
			copy.items = copy.items.filter(i => i.type !== 'furniture');
			updateMap(copy);
		};

		const clearStickers = () => {
			const copy = Utils.copy(map) as TacticalMap;
			copy.items = copy.items.filter(i => i.type !== 'sticker');
			updateMap(copy);
		};

		const clearFog = () => {
			const copy = Utils.copy(map) as TacticalMap;
			copy.items = copy.items.filter(i => i.type !== 'fog');
			updateMap(copy);
		};

		const addSurroundingWalls = () => {
			const copy = Utils.copy(map) as TacticalMap;
			TacticalMapLogic.addWalls(copy, true, false);
			updateMap(copy);
		};

		const fillFog = () => {
			const copy = Utils.copy(map) as TacticalMap;

			const boundaries = TacticalMapLogic.getMapBoundaries(copy);
			if (boundaries) {
				for (let x = boundaries.minX; x <= boundaries.maxX; ++x) {
					for (let y = boundaries.minY; y <= boundaries.maxY; ++y) {
						const fog = FactoryLogic.createMapFog();
						fog.position.x = x;
						fog.position.y = y;
						fog.position.z = zLevel;
						copy.items.push(fog);
					}
				}
			}

			updateMap(copy);
		};

		const editModes = [
			{ value: TacticalMapEditMode.Map, label: 'Map', icon: <GlobalOutlined /> },
			{ value: TacticalMapEditMode.Tiles, label: 'Tiles', icon: <AppstoreOutlined /> },
			{ value: TacticalMapEditMode.Walls, label: 'Walls', icon: <BorderOuterOutlined /> },
			{ value: TacticalMapEditMode.Zones, label: 'Overlays', icon: <HighlightOutlined /> },
			{ value: TacticalMapEditMode.Lights, label: 'Lights', icon: <BulbOutlined /> },
			{ value: TacticalMapEditMode.Furniture, label: 'Furniture', icon: <InboxOutlined /> },
			{ value: TacticalMapEditMode.Stickers, label: 'Stickers', icon: <StarOutlined /> }
		];
		if (props.heroes || props.encounters) {
			editModes.push({ value: TacticalMapEditMode.Minis, label: 'Minis', icon: <TeamOutlined /> });
			editModes.push({ value: TacticalMapEditMode.Fog, label: 'Fog', icon: <CloudOutlined /> });
		}

		// Everything of the kind being worked on can be cleared at once
		const clearActions: Record<TacticalMapEditMode, { label: string, type: MapItem['type'] | null, clear: () => void }> = {
			[TacticalMapEditMode.Map]: { label: 'Clear Map', type: null, clear: clearMap },
			[TacticalMapEditMode.Tiles]: { label: 'Clear Tiles', type: 'tile', clear: clearTiles },
			[TacticalMapEditMode.Walls]: { label: 'Clear Walls', type: 'wall', clear: clearWalls },
			[TacticalMapEditMode.Zones]: { label: 'Clear Overlays', type: 'zone', clear: clearZones },
			[TacticalMapEditMode.Minis]: { label: 'Clear Minis', type: 'mini', clear: clearMinis },
			[TacticalMapEditMode.Lights]: { label: 'Clear Lights', type: 'light', clear: clearLights },
			[TacticalMapEditMode.Furniture]: { label: 'Clear Furniture', type: 'furniture', clear: clearFurniture },
			[TacticalMapEditMode.Stickers]: { label: 'Clear Stickers', type: 'sticker', clear: clearStickers },
			[TacticalMapEditMode.Fog]: { label: 'Clear Fog', type: 'fog', clear: clearFog }
		};
		const clearAction = clearActions[editMode];

		// Things are selected, added or (some of them) destroyed; the map itself and fog have no such choice
		const hasActions = (editMode !== TacticalMapEditMode.Map) && (editMode !== TacticalMapEditMode.Fog);
		const canDestroy = (editMode === TacticalMapEditMode.Tiles) || (editMode === TacticalMapEditMode.Walls);

		const parts = getToolParts();

		return (
			<>
				<div className='tactical-map-rail'>
					{
						editModes.map(m => (
							<button
								key={m.value}
								type='button'
								className={m.value === editMode ? 'tactical-map-rail-button selected' : 'tactical-map-rail-button'}
								aria-pressed={m.value === editMode}
								onClick={() => changeEditMode(m.value)}
							>
								{m.icon}
								<span>{m.label}</span>
							</button>
						))
					}
				</div>
				<div className='tactical-map-bars'>
					<div className='tactical-map-toolbar options-bar'>
						{
							hasActions ?
								<Segmented
									options={[
										{ value: 'select', label: 'Select' },
										{ value: 'add', label: 'Add' },
										...(canDestroy ? [ { value: 'destroy', label: 'Destroy' } ] : [])
									]}
									value={destroying ? 'destroy' : (editAdding ? 'add' : 'select')}
									onChange={value => {
										setEditAdding(value === 'add');
										setEditDestroying(value === 'destroy');
										// Adding or destroying leaves nothing selected, so the tool's options aren't hidden behind what was
										if (value !== 'select') {
											setSelectedMapItemID(null);
										}
									}}
								/>
								: null
						}
						{parts.options}
						{
							editMode === TacticalMapEditMode.Walls ?
								<Button onClick={addSurroundingWalls}>Add Surrounding Walls</Button>
								: null
						}
						{
							editMode === TacticalMapEditMode.Fog ?
								<Button onClick={fillFog}>Fill Fog</Button>
								: null
						}
						<DangerButton
							disabled={(clearAction.type !== null) && !map.items.some(i => i.type === clearAction.type)}
							label={clearAction.label}
							onConfirm={clearAction.clear}
						/>
					</div>
					<div className='tactical-map-toolbar view-bar'>
						<UndoButtons history={history} />
						{
							levels.length > 1 ?
								<Select
									style={{ width: '140px', flexShrink: 0 }}
									options={[ ...levels ].reverse().map(l => ({ value: l, label: TacticalMapLogic.getLevelName(map, l) + (TacticalMapLogic.isLevelHidden(map, l) ? ' (hidden)' : '') }))}
									optionRender={option => <div className='ds-text'>{option.data.label}</div>}
									value={zLevel}
									onChange={changeLevel}
								/>
								: null
						}
						<Button title='Levels' aria-label='Levels' icon={<BlockOutlined />} onClick={() => setShowLevels(true)} />
						{
							show3D ?
								null
								:
								<Popover
									trigger='click'
									placement='bottom'
									content={
										<Space orientation='vertical' style={{ width: '200px' }}>
											<NumberSpin
												min={minSquareSize}
												max={maxSquareSize}
												steps={[ 5 ]}
												value={squareSize}
												onChange={setSquareSize}
											>
												<span>Square size</span>
											</NumberSpin>
											<Button block={true} icon={<ExpandOutlined />} onClick={zoomToFit}>Fit</Button>
										</Space>
									}
								>
									<Button icon={<ZoomInOutlined />}>Zoom</Button>
								</Popover>
						}
						{getTurnControl()}
						{getViewSwitch()}
					</div>
				</div>
				{props.footer ? null : parts.properties}
				{!props.footer && parts.hint ? <div className='tactical-map-hint'>{parts.hint}</div> : null}
			</>
		);
	};

	// What the tool being used shows: its options (in the strip along the top), a hint about what to do (at the bottom),
	// and the properties of whatever's selected (in a card at the side)
	interface ToolParts {
		options: ReactNode;
		hint: ReactNode;
		properties: ReactNode;
	}

	const getToolParts = (): ToolParts => {
		const asOptions = (options: ReactNode, hint: ReactNode = null): ToolParts => ({ options: options, hint: hint, properties: null });
		const asProperties = (properties: ReactNode): ToolParts => ({ options: null, hint: null, properties: properties });

		if (props.display !== TacticalMapDisplayType.DirectorEdit) {
			return asOptions(null);
		}

		if (editMode === TacticalMapEditMode.Map) {
			const setName = (value: string) => {
				const copy = Utils.copy(map) as TacticalMap;
				copy.name = value;
				updateMap(copy);
			};

			const rotateMap = () => {
				const copy = Utils.copy(map) as TacticalMap;
				TacticalMapLogic.rotateMap(copy);
				updateMap(copy);
			};

			return asOptions(
				<>
					<TextInput
						style={{ width: '200px' }}
						placeholder='Name'
						allowClear={true}
						value={map.name}
						onChange={setName}
					/>
					<Button disabled={map.items.length === 0} icon={<RotateRightOutlined />} onClick={rotateMap}>Rotate</Button>
				</>
			);
		}

		if ((editMode === TacticalMapEditMode.Tiles) && editAdding && !destroying) {
			return asOptions(
				<>
					<Segmented
						options={[
							{ value: 'rectangle', label: 'Rectangle' },
							{ value: 'outline', label: 'Outline' }
						]}
						value={tileDrawMode}
						onChange={value => setTileDrawMode(value as 'rectangle' | 'outline')}
					/>
				</>,
				tileDrawMode === 'rectangle' ?
					'Click on a square and drag to create a tile.'
					: (
						tileOutline.length === 0 ?
							'Click on corners, one after another, to draw the outline of a tile.'
							: 'Click on the first corner again (or press Enter) to finish the tile. Backspace takes back the last corner; Escape starts again.'
					)
			);
		}

		if ((editMode === TacticalMapEditMode.Walls) && editAdding) {
			return asOptions(
				<>
					<Segmented
						options={[
							{ value: 'straight', label: 'Straight' },
							{ value: 'curved', label: 'Curved' }
						]}
						value={wallCurved ? 'curved' : 'straight'}
						onChange={value => setWallCurved(value === 'curved')}
					/>
				</>,
				'Click on a corner and drag to create a wall. Between corners that aren\'t in line, it runs at an angle, or curves.'
			);
		}

		if ((editMode === TacticalMapEditMode.Lights) && editAdding) {
			return asOptions(
				<>
					<Select
						style={{ width: '120px', flexShrink: 0 }}
						options={mapLightPresets.map(p => ({ value: p.id, label: p.label }))}
						optionRender={option => <div className='ds-text'>{option.data.label}</div>}
						value={lightPreset}
						onChange={setLightPreset}
					/>
				</>,
				'Select a square to place this light.'
			);
		}

		if ((editMode === TacticalMapEditMode.Furniture) && editAdding) {
			return asOptions(
				<>
					{getArtButton('furniture', furnitureKinds.map(k => ({ value: k.kind, label: k.label })), furnitureKind, value => setFurnitureKind(value as MapFurnitureKind), 190)}
				</>,
				'Click a square to place this item, or drag to set its size.'
			);
		}

		if ((editMode === TacticalMapEditMode.Stickers) && editAdding) {
			return asOptions(
				<>
					{getArtButton('sticker', stickerKinds.map(k => ({ value: k.kind, label: k.label })), stickerKind, value => setStickerKind(value as MapStickerKind), 190)}
				</>,
				'Click anywhere on the map to place this sticker.'
			);
		}

		const item = map.items.find(i => i.id === selectedMapItemID);
		if (item) {
			// Moving an item up or down a level takes the view with it, so it stays selected
			// Holding Shift makes a mini's move free, so it doesn't count towards its movement
			const moveItem = (padX: number, padY: number, dz: number, free: boolean) => {
				// The pad's arrows point across the screen, so on a map that's been turned they go the nearest way across the map
				// (in the 3D view that's however the camera has been turned)
				const { x: dx, y: dy } = MapViewLogic.toMapStep(show3D ? { rotation: sceneTurn.current } : view, { x: padX, y: padY });
				const copy = Utils.copy(item);
				if (copy.type === 'wall') {
					copy.pointA.x += dx;
					copy.pointB.x += dx;
					copy.pointA.y += dy;
					copy.pointB.y += dy;
					copy.pointA.z += dz;
					copy.pointB.z += dz;
					if (copy.control) {
						copy.control = { x: copy.control.x + dx, y: copy.control.y + dy };
					}
				} else if (copy.type === 'sticker') {
					// Stickers nudge by a quarter of a square, but still go up and down by whole levels
					copy.position.x += dx * 0.25;
					copy.position.y += dy * 0.25;
					copy.position.z += dz;
				} else {
					copy.position.x += dx;
					copy.position.y += dy;
					// A mini can't go below the lowest level, or there'd be nothing to show it on
					copy.position.z = (copy.type === 'mini') ? Math.max(levels[0], copy.position.z + dz) : copy.position.z + dz;
				}
				updateMapItem(copy, (item.type === 'mini') && (copy.type === 'mini') && !free ? countMiniMove(item, copy.position) : undefined);

				const after = { ...map, items: map.items.map(i => i.id === copy.id ? copy : i) };
				if (!TacticalMapLogic.isOnLevel(after, copy, zLevel)) {
					const z = TacticalMapLogic.getItemZ(copy);
					const level = copy.type === 'mini' ? TacticalMapLogic.getFloorLevel(after, z) : z;
					if (level !== null) {
						setZLevel(level);
					}
				}
			};

			const rotateFurniture = () => {
				const copy = Utils.copy(item) as MapFurniture;
				copy.rotation = (copy.rotation + 90) % 360;
				const width = copy.dimensions.width;
				copy.dimensions.width = copy.dimensions.height;
				copy.dimensions.height = width;
				updateMapItem(copy);
			};

			const setFurnitureWidth = (value: number) => {
				const copy = Utils.copy(item) as MapFurniture;
				copy.dimensions.width = value;
				updateMapItem(copy);
			};

			const setFurnitureHeight = (value: number) => {
				const copy = Utils.copy(item) as MapFurniture;
				copy.dimensions.height = value;
				updateMapItem(copy);
			};

			const setFurnitureItemKind = (value: MapFurnitureKind) => {
				const copy = Utils.copy(item) as MapFurniture;
				copy.kind = value;
				copy.color = '';
				updateMapItem(copy);
			};

			const setFurnitureColor = (value: string) => {
				const copy = Utils.copy(item) as MapFurniture;
				copy.color = value;
				updateMapItem(copy);
			};

			const setFurnitureBlocksMovement = (value: boolean) => {
				const copy = Utils.copy(item) as MapFurniture;
				copy.blocksMovement = value;
				updateMapItem(copy);
			};

			const setFurnitureToLevel = (value: number | 'none') => {
				const copy = Utils.copy(item) as MapFurniture;
				if (value === 'none') {
					delete copy.toLevel;
				} else {
					copy.toLevel = value;
				}
				updateMapItem(copy);
			};

			const setFurnitureBlocksLOS = (value: boolean) => {
				const copy = Utils.copy(item) as MapFurniture;
				copy.blocksLineOfSight = value;
				updateMapItem(copy);
			};

			const setStickerRotation = (value: number) => {
				const copy = Utils.copy(item) as MapSticker;
				copy.rotation = ((Math.round(value) % 360) + 360) % 360;
				updateMapItem(copy);
			};

			const setStickerSize = (value: number) => {
				const copy = Utils.copy(item) as MapSticker;
				copy.size = Math.max(0.1, Math.round(value * 100) / 100);
				updateMapItem(copy);
			};

			const setStickerItemKind = (value: MapStickerKind) => {
				const copy = Utils.copy(item) as MapSticker;
				copy.kind = value;
				copy.color = '';
				updateMapItem(copy);
			};

			const setStickerColor = (value: string) => {
				const copy = Utils.copy(item) as MapSticker;
				copy.color = value;
				updateMapItem(copy);
			};

			const setWidth = (value: number) => {
				const copy = Utils.copy(item) as MapTile | MapZone | MapMini;
				// A shaped tile's outline stretches with it
				if ((copy.type === 'tile') && copy.shape) {
					copy.shape = TacticalMapLogic.resizeShape(copy.shape, copy.dimensions.width, copy.dimensions.height, value, copy.dimensions.height);
				}
				copy.dimensions.width = value;
				updateMapItem(copy);
			};

			const setHeight = (value: number) => {
				const copy = Utils.copy(item) as MapTile | MapZone | MapMini;
				if ((copy.type === 'tile') && copy.shape) {
					copy.shape = TacticalMapLogic.resizeShape(copy.shape, copy.dimensions.width, copy.dimensions.height, copy.dimensions.width, value);
				}
				copy.dimensions.height = value;
				updateMapItem(copy);
			};

			const setCorners = (value: 'square' | 'rounded' | 'circle' | 'shaped') => {
				if (value === 'shaped') {
					return;
				}
				const copy = Utils.copy(item) as MapTile | MapZone;
				copy.corners = value;
				// Picking corners replaces a tile's outline
				if (copy.type === 'tile') {
					delete copy.shape;
				}
				updateMapItem(copy);
			};

			const setContentType = (value: 'texture' | 'color' | 'image' | 'video' | 'link') => {
				const copy = Utils.copy(item) as MapTile;
				switch (value) {
					case 'texture':
						copy.content = { type: 'texture', texture: 'flagstone' };
						break;
					case 'color':
						copy.content = { type: 'color', color: 'C8C8C8FF' };
						break;
					case 'image':
						copy.content = { type: 'image', imageData: '' };
						break;
					case 'video':
						copy.content = { type: 'video', videoData: '' };
						break;
					case 'link':
						copy.content = { type: 'link', url: '', isVideo: false };
						break;
				}
				updateMapItem(copy);
			};

			const setContentTexture = (value: MapTexture) => {
				const copy = Utils.copy(item) as MapTile;
				if (copy.content.type === 'texture') {
					copy.content.texture = value;
				}
				updateMapItem(copy);
			};

			const setContentColor = (value: string) => {
				const copy = Utils.copy(item) as MapTile;
				if (copy.content.type === 'color') {
					copy.content.color = value;
				}
				updateMapItem(copy);
			};

			const setContentImageData = (value: string) => {
				const copy = Utils.copy(item) as MapTile;
				if (copy.content.type === 'image') {
					copy.content.imageData = value;
				}
				updateMapItem(copy);
			};

			const setContentVideoData = (value: string) => {
				const copy = Utils.copy(item) as MapTile;
				if (copy.content.type === 'video') {
					copy.content.videoData = value;
				}
				updateMapItem(copy);
			};

			const setContentUrl = (value: string) => {
				const copy = Utils.copy(item) as MapTile;
				if (copy.content.type === 'link') {
					copy.content.url = value;
				}
				updateMapItem(copy);
			};

			const setContentIsVideo = (value: boolean) => {
				const copy = Utils.copy(item) as MapTile;
				if (copy.content.type === 'link') {
					copy.content.isVideo = value;
				}
				updateMapItem(copy);
			};

			const setEndX = (value: number) => {
				const copy = Utils.copy(item) as MapWall;
				copy.pointB.x = value;
				updateMapItem(copy);
			};

			const setEndY = (value: number) => {
				const copy = Utils.copy(item) as MapWall;
				copy.pointB.y = value;
				updateMapItem(copy);
			};

			const setWallShape = (value: 'straight' | 'curved') => {
				const copy = Utils.copy(item) as MapWall;
				TacticalMapLogic.setWallCurved(copy, value === 'curved');
				updateMapItem(copy);
			};

			const flipWallCurve = () => {
				const copy = Utils.copy(item) as MapWall;
				TacticalMapLogic.flipWallCurve(copy);
				updateMapItem(copy);
			};

			const setBlocksMovement = (value: boolean) => {
				const copy = Utils.copy(item) as MapWall;
				copy.blocksMovement = value;
				updateMapItem(copy);
			};

			const setBlocksLOS = (value: boolean) => {
				const copy = Utils.copy(item) as MapWall;
				copy.blocksLineOfSight = value;
				updateMapItem(copy);
			};

			// The texture also sets what the wall does: doors open, and you can see (and light passes) through windows and bars
			const setWallTexture = (value: MapWallTexture) => {
				const copy = Utils.copy(item) as MapWall;
				copy.texture = value;
				if (!TacticalMapLogic.isDoor(value)) {
					copy.isConcealed = false;
					copy.drawOpen = false;
				}
				if (!TacticalMapLogic.isBreakable(value)) {
					copy.drawBroken = false;
				}
				copy.blocksLineOfSight = TacticalMapLogic.wallBlocksLineOfSight(value);
				copy.blocksMovement = TacticalMapLogic.wallBlocksMovement(value);
				updateMapItem(copy);
			};

			const setIsConcealed = (value: boolean) => {
				const copy = Utils.copy(item) as MapWall;
				copy.isConcealed = value;
				updateMapItem(copy);
			};

			const setDrawOpen = (value: boolean) => {
				const copy = Utils.copy(item) as MapWall;
				copy.drawOpen = value;
				updateMapItem(copy);
			};

			const setDrawBroken = (value: boolean) => {
				const copy = Utils.copy(item) as MapWall;
				copy.drawBroken = value;
				updateMapItem(copy);
			};

			const setColor = (value: string) => {
				const copy = Utils.copy(item) as MapZone;
				copy.color = value;
				updateMapItem(copy);
			};

			const setSize = (value: number) => {
				const copy = Utils.copy(item) as MapMini;
				copy.dimensions.width = value;
				copy.dimensions.height = value;
				updateMapItem(copy);
			};

			const stairsDestination = item.type === 'mini' ? TacticalMapLogic.getStairsDestination(map, item) : null;

			// Raising a mini onto the next level (or lowering it onto the one below) takes the view with it, so it stays selected
			const setMiniZ = (value: number) => {
				const copy = Utils.copy(item) as MapMini;
				copy.position.z = value;
				updateMapItem(copy, countMiniMove(item as MapMini, copy.position));
				const level = TacticalMapLogic.getFloorLevel(map, value);
				if ((level !== null) && (level !== zLevel) && !TacticalMapLogic.isOnLevel(map, copy, zLevel)) {
					setZLevel(level);
				}
			};

			// The squares the mini's hero or monster has moved this turn; the director can put them right, since moving a mini by hand counts too
			const miniEncounter = (item.type === 'mini') && item.content ? props.encounters?.find(e => e.id === item.content!.encounterID) : undefined;
			const miniCombatant = (item.type === 'mini') && item.content && miniEncounter && EncounterLogic.isUnderway(miniEncounter) ? EncounterLogic.getCombatant(miniEncounter, item.content.id) : null;
			const setSquaresMoved = (value: number) => {
				if (!miniEncounter || !props.updateEncounter || (item.type !== 'mini') || !item.content) {
					return;
				}
				const copy = Utils.copy(miniEncounter);
				const combatant = EncounterLogic.getCombatant(copy, item.content.id);
				if (combatant) {
					if (value > 0) {
						combatant.state.squaresMoved = value;
					} else {
						delete combatant.state.squaresMoved;
					}
					sentEncounters.current[copy.id] = { encounter: copy, sentAt: Date.now() };
					props.updateEncounter(copy);
				}
			};

			const showMiniInfo = () => {
				const mini = item as MapMini;
				const content = getMiniContent(mini);
				if (mini.content && mini.content.type === 'hero') {
					setSelectedHero(content as Hero);
				}
				if (mini.content && mini.content.type === 'monster') {
					const monster = content as Monster;
					let encounter: Encounter | undefined = undefined;
					let monsterGroup: MonsterGroup | undefined = undefined;

					if (props.encounters) {
						encounter = props.encounters.find(e => e.id === mini.content!.encounterID);
						if (encounter) {
							const slot = encounter.groups
								.flatMap(g => g.slots)
								.find(s => s.monsters.map(m => m.id).includes(monster.id));
							if (slot) {
								monsterGroup = SourcebookLogic.getMonsterGroup(props.sourcebooks || [], slot.monsterID) || undefined;
							}
						}
					}

					setSelectedMonster({
						monster: monster,
						monsterGroup: monsterGroup,
						encounter: encounter
					});
				}
			};

			const applyLightPreset = (id: string) => {
				const preset = mapLightPresets.find(p => p.id === id);
				if (preset) {
					const copy = Utils.copy(item) as MapLight;
					copy.radius = preset.radius;
					copy.color = preset.color;
					copy.flicker = preset.flicker;
					updateMapItem(copy);
				}
			};

			// A light doesn't remember a preset: it's like one if it has that preset's radius and colour
			const lightPresetID = item.type === 'light' ? mapLightPresets.find(p => (p.radius === item.radius) && (p.color === item.color.substring(0, 6).toUpperCase()))?.id : undefined;

			const setLightRadius = (value: number) => {
				const copy = Utils.copy(item) as MapLight;
				copy.radius = value;
				updateMapItem(copy);
			};

			const setLightFlicker = (value: number) => {
				const copy = Utils.copy(item) as MapLight;
				copy.flicker = value;
				updateMapItem(copy);
			};

			const setLightColor = (value: string) => {
				const copy = Utils.copy(item) as MapLight;
				copy.color = value;
				updateMapItem(copy);
			};

			const setNotes = (value: string) => {
				const copy = Utils.copy(item) as MapTile | MapWall | MapZone | MapMini | MapLight;
				copy.notes = value;
				updateMapItem(copy);
			};

			let itemLabel = 'Item';
			switch (item.type) {
				case 'tile':
					itemLabel = 'Tile';
					break;
				case 'wall':
					itemLabel = 'Wall';
					break;
				case 'zone':
					itemLabel = 'Overlay';
					break;
				case 'mini':
					itemLabel = getMiniContent(item)?.name || 'Mini';
					break;
				case 'light':
					itemLabel = 'Light';
					break;
				case 'furniture':
					itemLabel = furnitureKinds.find(k => k.kind === item.kind)?.label || 'Furniture';
					break;
				case 'sticker':
					itemLabel = stickerKinds.find(k => k.kind === item.kind)?.label || 'Sticker';
					break;
			}

			const itemNotes = (item as MapTile | MapWall | MapZone | MapMini | MapLight | MapSticker | MapFurniture).notes;

			return asProperties(
				<div className='tactical-map-properties'>
					<HeaderText
						level={3}
						extra={
							<Flex gap={5}>
								<Popover
									trigger='click'
									placement='bottomRight'
									content={
										<MarkdownEditor
											placeholder='Notes'
											value={itemNotes}
											onChange={setNotes}
										/>
									}
								>
									<Button type={itemNotes ? 'primary' : 'default'} title='Notes' aria-label='Notes' icon={<FileTextOutlined />} />
								</Popover>
								<DangerButton mode='icon' onConfirm={() => deleteMapItem(item)} />
							</Flex>
						}
					>
						{itemLabel}
					</HeaderText>
					{
						item.type === 'tile' ?
							<>
								<Radial onChange={moveItem} dz={moveDZ} onChangeDZ={setMoveDZ} />
								<NumberSpin min={1} value={item.dimensions.width} onChange={setWidth}>
									<Field label='Width' value={item.dimensions.width} />
								</NumberSpin>
								<NumberSpin min={1} value={item.dimensions.height} onChange={setHeight}>
									<Field label='Height' value={item.dimensions.height} />
								</NumberSpin>
								<Select
									options={[
										{ value: 'square', label: 'Square' },
										{ value: 'rounded', label: 'Rounded' },
										{ value: 'circle', label: 'Circle' },
										// Only generated maps make shaped tiles, so this is only here to show what a tile is
										...(item.shape ? [ { value: 'shaped', label: 'Shaped' } ] : [])
									]}
									optionRender={option => <div className='ds-text'>{option.data.label}</div>}
									value={item.shape ? 'shaped' : item.corners}
									onChange={setCorners}
								/>
								<Select
									options={[
										{ value: 'texture', label: 'Textured' },
										{ value: 'color', label: 'Color' },
										{ value: 'image', label: 'Image' },
										{ value: 'video', label: 'Animated' },
										{ value: 'link', label: 'Link' }
									]}
									optionRender={option => <div className='ds-text'>{option.data.label}</div>}
									value={item.content.type}
									onChange={setContentType}
								/>
								{
									item.content.type === 'texture' ?
										getArtButton('floor', floorTextures, item.content.texture, value => setContentTexture(value as MapTexture))
										: null
								}
								{
									item.content.type === 'color' ?
										<LabelControl
											label='Color'
											control={
												<ColorPicker
													format='hex'
													value={item.content.color}
													onChange={c => setContentColor(c.toHex())}
												/>
											}
										/>
										: null
								}
								{
									item.content.type === 'image' ?
										<Upload
											style={{ width: '100%' }}
											accept='.png,.webp,.gif,.jpg,.jpeg,.svg'
											showUploadList={false}
											beforeUpload={file => {
												const reader = new FileReader();
												reader.onload = progress => {
													if (progress.target) {
														const content = progress.target.result as string;
														setContentImageData(content);
													}
												};
												reader.readAsDataURL(file);
												return false;
											}}
										>
											<Button icon={<DownloadOutlined />}>Choose file</Button>
										</Upload>
										: null
								}
								{
									item.content.type === 'video' ?
										<Upload
											style={{ width: '100%' }}
											accept='.mp4,webm'
											showUploadList={false}
											beforeUpload={file => {
												const reader = new FileReader();
												reader.onload = progress => {
													if (progress.target) {
														const content = progress.target.result as string;
														setContentVideoData(content);
													}
												};
												reader.readAsDataURL(file);
												return false;
											}}
										>
											<Button icon={<DownloadOutlined />}>Choose file</Button>
										</Upload>
										: null
								}
								{
									item.content.type === 'link' ?
										<Space orientation='vertical' style={{ width: '100%' }}>
											<TextInput
												placeholder={item.content.isVideo ? 'URL of video' : 'URL of image'}
												allowClear={true}
												value={item.content.url}
												onChange={setContentUrl}
											/>
											<Segmented
												block={true}
												options={[
													{ value: false, label: 'Image' },
													{ value: true, label: 'Video' }
												]}
												value={item.content.isVideo}
												onChange={setContentIsVideo}
											/>
										</Space>
										: null
								}
							</>
							: null
					}
					{
						item.type === 'wall' ?
							<>
								<Radial onChange={moveItem} dz={moveDZ} onChangeDZ={setMoveDZ} />
								<Segmented
									block={true}
									options={[
										{ value: 'straight', label: 'Straight' },
										{ value: 'curved', label: 'Curved' }
									]}
									value={item.control ? 'curved' : 'straight'}
									onChange={value => setWallShape(value as 'straight' | 'curved')}
								/>
								{
									// A wall at an angle or curved has no length to change, but a curve can bend the other way
									TacticalMapLogic.isSteppedWall(item) ?
										<Button disabled={!item.control} icon={<SwapOutlined />} onClick={flipWallCurve}>Bend the other way</Button>
										: TacticalMapLogic.getWallOrientation(item) === 'vertical' ?
											<NumberSpin min={item.pointA.y + 1} value={item.pointB.y} onChange={setEndY}>
												<Field label='Length' value={item.pointB.y - item.pointA.y} />
											</NumberSpin>
											:
											<NumberSpin min={item.pointA.x + 1} value={item.pointB.x} onChange={setEndX}>
												<Field label='Length' value={item.pointB.x - item.pointA.x} />
											</NumberSpin>
								}
								{getArtButton('wall', wallTextures, item.texture, value => setWallTexture(value as MapWallTexture))}
								<Toggle
									label='Blocks movement'
									value={item.blocksMovement}
									onChange={setBlocksMovement}
								/>
								<Toggle
									label='Blocks line-of-sight'
									value={item.blocksLineOfSight}
									onChange={setBlocksLOS}
								/>
								<Toggle
									disabled={!TacticalMapLogic.isDoor(item.texture)}
									label='Concealed door'
									value={item.isConcealed}
									onChange={setIsConcealed}
								/>
								<Toggle
									disabled={!TacticalMapLogic.isDoor(item.texture)}
									label='Draw as open'
									value={!!item.drawOpen}
									onChange={setDrawOpen}
								/>
								<Toggle
									disabled={!TacticalMapLogic.isBreakable(item.texture)}
									label='Draw as broken'
									value={!!item.drawBroken}
									onChange={setDrawBroken}
								/>
							</>
							: null
					}
					{
						item.type === 'zone' ?
							<>
								<Radial onChange={moveItem} dz={moveDZ} onChangeDZ={setMoveDZ} />
								<NumberSpin min={1} value={item.dimensions.width} onChange={setWidth}>
									<Field label='Width' value={item.dimensions.width} />
								</NumberSpin>
								<NumberSpin min={1} value={item.dimensions.height} onChange={setHeight}>
									<Field label='Height' value={item.dimensions.height} />
								</NumberSpin>
								<Select
									options={[
										{ id: 'square', label: 'Square' },
										{ id: 'rounded', label: 'Rounded' },
										{ id: 'circle', label: 'Circle' }
									]}
									optionRender={option => <div className='ds-text'>{option.data.label}</div>}
									value={item.corners}
									onChange={setCorners}
								/>
								<LabelControl
									label='Color'
									control={
										<ColorPicker
											format='hex'
											value={item.color}
											onChange={c => setColor(c.toHex())}
										/>
									}
								/>
							</>
							: null
					}
					{
						item.type === 'mini' ?
							<>
								<Radial onChange={moveItem} dz={moveDZ} onChangeDZ={setMoveDZ} />
								<NumberSpin min={1} value={item.dimensions.width} onChange={setSize}>
									<Field label='Size' value={item.dimensions.width} />
								</NumberSpin>
								<NumberSpin min={levels[0]} value={item.position.z} onChange={setMiniZ}>
									<Field label='Height' value={item.position.z} />
								</NumberSpin>
								{
									miniCombatant && props.updateEncounter ?
										<NumberSpin min={0} value={miniCombatant.state.squaresMoved ?? 0} onChange={setSquaresMoved}>
											<Field label='Moved' value={miniCombatant.state.squaresMoved ?? 0} />
										</NumberSpin>
										: null
								}
								{
									stairsDestination !== null ?
										<Button onClick={() => setMiniZ(stairsDestination)}>
											{stairsDestination > zLevel ? '↑' : '↓'} Take stairs to {TacticalMapLogic.getLevelName(map, stairsDestination)}
										</Button>
										: null
								}
								<Button icon={<InfoCircleOutlined />} onClick={showMiniInfo}>Details</Button>
							</>
							: null
					}
					{
						item.type === 'light' ?
							<>
								<Radial onChange={moveItem} dz={moveDZ} onChangeDZ={setMoveDZ} />
								<Select
									style={{ width: '120px', flexShrink: 0 }}
									options={[
										...mapLightPresets.map(p => ({ value: p.id, label: p.label })),
										// A light that's been changed so it isn't like any of the presets
										...(lightPresetID ? [] : [ { value: 'custom', label: 'Custom' } ])
									]}
									optionRender={option => <div className='ds-text'>{option.data.label}</div>}
									value={lightPresetID ?? 'custom'}
									onChange={applyLightPreset}
								/>
								<NumberSpin min={1} max={20} value={item.radius} onChange={setLightRadius}>
									<Field label='Radius' value={item.radius} />
								</NumberSpin>
								<LabelControl
									label='Color'
									control={
										<ColorPicker
											format='hex'
											disabledAlpha={true}
											value={item.color}
											onChange={c => setLightColor(c.toHex())}
										/>
									}
								/>
								<div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
									<Slider
										style={{ margin: '0 6px' }}
										min={0}
										max={1}
										step={0.05}
										tooltip={{ open: false }}
										value={item.flicker || 0}
										onChange={setLightFlicker}
									/>
									<div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
										<span>Steady</span>
										<span>Flickery</span>
									</div>
								</div>
							</>
							: null
					}
					{
						item.type === 'furniture' ?
							<>
								<Radial onChange={moveItem} dz={moveDZ} onChangeDZ={setMoveDZ} />
								<NumberSpin min={1} value={item.dimensions.width} onChange={setFurnitureWidth}>
									<Field label='Width' value={item.dimensions.width} />
								</NumberSpin>
								<NumberSpin min={1} value={item.dimensions.height} onChange={setFurnitureHeight}>
									<Field label='Height' value={item.dimensions.height} />
								</NumberSpin>
								<Button icon={<RotateRightOutlined />} onClick={rotateFurniture}>Rotate</Button>
								<Select
									style={{ width: '150px', flexShrink: 0 }}
									options={furnitureKinds.map(k => ({ value: k.kind, label: k.label }))}
									optionRender={option => <div className='ds-text'>{option.data.label}</div>}
									value={item.kind}
									onChange={setFurnitureItemKind}
								/>
								<LabelControl
									label='Color'
									control={
										<ColorPicker
											format='hex'
											disabledAlpha={true}
											value={item.color || getFurnitureDefaultColor(item.kind)}
											onChange={c => setFurnitureColor(c.toHex())}
										/>
									}
								/>
								{
									TacticalMapLogic.canLinkLevels(item.kind) ?
										<Select
											style={{ width: '150px', flexShrink: 0 }}
											placeholder='Leads to'
											options={[
												{ value: 'none' as number | 'none', label: 'Leads nowhere' },
												// Any other level, or the one just above if there's nothing else yet
												...Collections.distinct([ ...levels, item.position.z + 1 ], l => l)
													.filter(l => l !== item.position.z)
													.sort((a, b) => b - a)
													.map(l => ({ value: l, label: 'Leads to ' + TacticalMapLogic.getLevelName(map, l) }))
											]}
											optionRender={option => <div className='ds-text'>{option.data.label}</div>}
											value={(item.toLevel !== undefined) && (item.toLevel !== item.position.z) ? item.toLevel : 'none'}
											onChange={setFurnitureToLevel}
										/>
										: null
								}
								<Toggle
									label='Blocks movement'
									value={item.blocksMovement}
									onChange={setFurnitureBlocksMovement}
								/>
								<Toggle
									label='Blocks line-of-sight'
									value={item.blocksLineOfSight}
									onChange={setFurnitureBlocksLOS}
								/>
							</>
							: null
					}
					{
						item.type === 'sticker' ?
							<>
								<Radial onChange={moveItem} dz={moveDZ} onChangeDZ={setMoveDZ} />
								<NumberSpin steps={[ 1, 15 ]} value={item.rotation} onChange={setStickerRotation}>
									<Field label='Rotation' value={item.rotation + '°'} />
								</NumberSpin>
								<NumberSpin steps={[ 0.1, 0.5 ]} min={0.1} value={item.size} onChange={setStickerSize}>
									<Field label='Size' value={item.size} />
								</NumberSpin>
								<Select
									style={{ width: '180px', flexShrink: 0 }}
									options={stickerKinds.map(k => ({ value: k.kind, label: k.label }))}
									optionRender={option => <div className='ds-text'>{option.data.label}</div>}
									value={item.kind}
									onChange={setStickerItemKind}
								/>
								<LabelControl
									label='Color'
									control={
										<ColorPicker
											format='hex'
											disabledAlpha={true}
											value={item.color || getStickerDefaultColor(item.kind)}
											onChange={c => setStickerColor(c.toHex())}
										/>
									}
								/>
							</>
							: null
					}
				</div>
			);
		}

		if ((editMode === TacticalMapEditMode.Minis) && editAdding) {
			if (selectedMini) {
				return asOptions(
					<>
						<Button icon={<CloseOutlined />} onClick={() => setSelectedMini(null)}>
							Cancel
						</Button>
					</>,
					'Select a square to place this mini.'
				);
			}

			const sources: { value: string, label: string }[] = [];
			if (props.heroes) {
				props.heroes.forEach(h => sources.push({ value: h.folder, label: h.folder || 'Heroes' }));
			}
			if (props.encounters) {
				props.encounters.forEach(enc => sources.push({ value: enc.id, label: enc.name || 'Unnamed Encounter' }));
			}
			const distinctSources = Collections.distinct(sources, s => s.value);
			// If the source picked has gone (its encounter has finished, say), the newest one is used instead
			const source = distinctSources.some(s => s.value === miniSource) ? miniSource : (distinctSources.length > 0 ? distinctSources[distinctSources.length - 1].value : null);

			const onMap = map.items
				.filter(i => i.type === 'mini')
				.map(mini => mini.content)
				.filter(c => !!c)
				.map(c => c.id);

			const heroes: Hero[] = [];
			const monsters: Monster[] = [];
			const encounterHeroes: { hero: Hero, encounter: Encounter }[] = [];
			const encounterMonsters: { monster: Monster, encounter: Encounter }[] = [];
			// Scatter keeps groups together: the heroes and the monsters they control, and the minions in a squad
			// (this includes minis already on the map, so the rest of a group can be put near them)
			const groups: Record<string, string> = {};

			if (props.heroes) {
				// A hero who is in an encounter is put on the map from it, so their mini is that encounter's
				const inEncounter = (props.encounters || []).flatMap(e => e.heroes).map(h => h.id);
				props.heroes
					.filter(h => h.folder === source)
					.filter(h => !inEncounter.includes(h.id))
					.forEach(h => {
						groups[h.id] = TacticalMapLogic.PARTY_GROUP;
						if (!onMap.includes(h.id)) {
							heroes.push(h);
						}
						HeroLogic.getCompanions(h).forEach(m => {
							groups[m.id] = TacticalMapLogic.PARTY_GROUP;
							if (!onMap.includes(m.id)) {
								monsters.push(m);
							}
						});
					});
			}
			if (props.encounters) {
				props.encounters
					.filter(enc => enc.id === source)
					.forEach(enc => {
						enc.heroes
							.filter(h => !onMap.includes(h.id))
							.forEach(h => {
								if (!onMap.includes(h.id)) {
									encounterHeroes.push({ hero: h, encounter: enc });
								}
							});
						// The companions, retainers and summons the heroes control
						enc.heroes.forEach(h => {
							groups[h.id] = TacticalMapLogic.PARTY_GROUP;
							h.state.controlledSlots
								.flatMap(s => s.monsters)
								.forEach(m => {
									groups[m.id] = TacticalMapLogic.PARTY_GROUP;
									if (!onMap.includes(m.id)) {
										encounterMonsters.push({ monster: m, encounter: enc });
									}
								});
						});
						enc.groups.forEach(g => {
							g.slots.forEach(s => {
								s.monsters
									.filter(m => m.role.organization === MonsterOrganizationType.Minion)
									.forEach(m => groups[m.id] = 'squad ' + s.id);
								// The squad's captain goes with it
								if (s.state.captainID && s.monsters.some(m => m.role.organization === MonsterOrganizationType.Minion)) {
									groups[s.state.captainID] = 'squad ' + s.id;
								}
								s.monsters
									.filter(m => !onMap.includes(m.id))
									.forEach(m => encounterMonsters.push({ monster: m, encounter: enc }));
							});
						});
					});
			}

			const scatterMinis = () => {
				const copy = Utils.copy(map);

				const tokens: ScatterToken[] = [];
				heroes.forEach(h => tokens.push({ type: 'hero', encounterID: '', id: h.id, size: HeroLogic.getSize(h).value, group: groups[h.id] }));
				monsters.forEach(m => tokens.push({ type: 'monster', encounterID: '', id: m.id, size: m.size.value, group: groups[m.id] }));
				encounterHeroes.forEach(h => tokens.push({ type: 'hero', encounterID: h.encounter.id, id: h.hero.id, size: HeroLogic.getSize(h.hero).value, group: groups[h.hero.id] }));
				encounterMonsters.forEach(m => tokens.push({ type: 'monster', encounterID: m.encounter.id, id: m.monster.id, size: m.monster.size.value, group: groups[m.monster.id] }));
				TacticalMapLogic.scatterCombatants(copy, tokens, groups);

				updateMap(copy);
			};

			const tokens = [
				...heroes.map(h => (
					<HeroToken
						key={h.id}
						hero={h}
						size={30}
						onClick={() => setSelectedMini({ type: 'hero', encounterID: '', id: h.id })}
					/>
				)),
				...monsters.map(m => (
					<MonsterToken
						key={m.id}
						monster={m}
						size={30}
						onClick={() => setSelectedMini({ type: 'monster', encounterID: '', id: m.id })}
					/>
				)),
				...encounterHeroes.map(h => (
					<HeroToken
						key={h.hero.id}
						hero={h.hero}
						size={30}
						onClick={() => setSelectedMini({ type: 'hero', encounterID: h.encounter.id, id: h.hero.id })}
					/>
				)),
				...encounterMonsters.map(m => {
					// Ring the token in its group's colour, to match the minis already on the map
					const group = m.encounter.groups.find(g => g.slots.some(sl => sl.monsters.some(mon => mon.id === m.monster.id)));
					const color = getEncounterGroupColor(group?.color)?.value;
					return (
						<span
							key={m.monster.id}
							className={color ? 'picker-token colored' : 'picker-token'}
							style={color ? { '--group-color': color } as CSSProperties : undefined}
						>
							<MonsterToken
								monster={m.monster}
								size={30}
								onClick={() => setSelectedMini({ type: 'monster', encounterID: m.encounter.id, id: m.monster.id })}
							/>
						</span>
					);
				})
			];

			return asOptions(
				<>
					<Select
						style={{ width: '200px' }}
						options={distinctSources}
						optionRender={option => <div className='ds-text'>{option.data.label}</div>}
						popupRender={menu => (
							<>
								<HeaderText>Pick minis from:</HeaderText>
								{menu}
							</>
						)}
						value={source}
						onChange={setMiniSource}
					/>
					<Divider orientation='vertical' />
					{
						tokens.length > 0 ?
							<>
								{tokens}
								<Divider orientation='vertical' />
								<Button onClick={scatterMinis}>Scatter</Button>
							</>
							:
							<div className='ds-text'>No minis to add</div>
					}
				</>
			);
		}

		let message: string | null = null;
		switch (editMode) {
			case TacticalMapEditMode.Tiles:
				message = editAdding ? 'Click on a square and drag to create a tile.' : (destroying ? 'Click on a square of floor (or drag across several) to destroy it. Pictures, round floors and shaped floors can\'t be broken up.' : 'Click on a tile to select it. Drag a selected floor\'s handles to reshape it.');
				break;
			case TacticalMapEditMode.Walls:
				message = destroying ? 'Click on a wall to destroy that square\'s length of it.' : 'Click on a wall to select it. Drag a selected curve\'s handle to bend it.';
				break;
			case TacticalMapEditMode.Zones:
				message = editAdding ? 'Click on a square and drag to create an overlay.' : 'Click on an overlay to select it.';
				break;
			case TacticalMapEditMode.Minis:
				message = editAdding ? 'Click on a square to create a mini token.' : 'Double-click on a hero or monster mini to edit it. Hold Shift while moving a mini if the move shouldn\'t count towards its movement.';
				break;
			case TacticalMapEditMode.Lights:
				message = editAdding ? 'Click on a square to place a light.' : 'Click on a light to select it.';
				break;
			case TacticalMapEditMode.Fog:
				message = 'Click on a square and drag to create a zone of fog.';
				break;
		}

		return asOptions(null, message);
	};

	const getTiles = (boundaries: MapBoundaries) => {
		return levelMap.items
			.filter(i => i.type === 'tile')
			.map(tile => (
				<MapTilePanel
					key={tile.id}
					tile={tile}
					display={props.display}
					selectable={(editMode === TacticalMapEditMode.Tiles) && !editAdding && !destroying}
					selected={selectedMapItemID === tile.id}
					style={getMapItemStyle(tile.position.x, tile.position.y, tile.dimensions.width, tile.dimensions.height, tile.corners, boundaries)}
					selectTile={tile => setSelectedMapItemID(tile.id)}
					squareSize={size}
					moveTile={(dx, dy) => moveMapItemBy(tile.id, dx, dy)}
					updateTile={updateMapItem}
				/>
			));
	};

	const destroyWall = (wall: MapWall, index: number) => {
		const copy = Utils.copy(map) as TacticalMap;
		if (TacticalMapLogic.destroyWallSegment(copy, wall.id, index)) {
			updateMap(copy);
		}
	};

	// While a wall is being drawn between corners that aren't in line, where it'll go (one along a grid line shows by its corners lighting up)
	const getWallPreview = (boundaries: MapBoundaries) => {
		if ((editMode !== TacticalMapEditMode.Walls) || !editAdding || !wallStartVertex || !wallEndVertex) {
			return null;
		}
		const wall = getDrawnWall(wallStartVertex, wallEndVertex);
		if (!TacticalMapLogic.isSteppedWall(wall)) {
			return null;
		}
		const x = Math.min(wall.pointA.x, wall.pointB.x);
		const y = Math.min(wall.pointA.y, wall.pointB.y);
		return (
			<MapWallPanel
				key='wall-preview'
				wall={wall}
				display={props.display}
				selectable={false}
				selected={true}
				style={getMapItemStyle(x, y, Math.abs(wall.pointA.x - wall.pointB.x), Math.abs(wall.pointA.y - wall.pointB.y), 'wall', boundaries)}
				selectWall={() => null}
				squareSize={size}
				moveWall={() => null}
				updateWall={() => null}
			/>
		);
	};

	// The outline of a tile being drawn, so far: its corners joined up, and a line on to the corner under the mouse
	const getTileOutlinePreview = (boundaries: MapBoundaries) => {
		if (!drawingOutline || (tileOutline.length === 0)) {
			return null;
		}
		const toPx = (p: MapPosition) => `${(p.x - boundaries.minX) * size},${(p.y - boundaries.minY) * size}`;
		const points = [ ...tileOutline, ...(tileOutlineHover ? [ tileOutlineHover ] : []) ];
		const closes = (tileOutline.length >= 3) && !!tileOutlineHover && (tileOutlineHover.x === tileOutline[0].x) && (tileOutlineHover.y === tileOutline[0].y);
		return (
			<svg
				key='tile-outline-preview'
				className='tile-outline-preview'
				style={getMapItemStyle(boundaries.minX, boundaries.minY, boundaries.maxX - boundaries.minX + 2, boundaries.maxY - boundaries.minY + 2, 'square', boundaries)}
			>
				{
					tileOutline.length >= 3 ?
						<polygon className={closes ? 'closing' : ''} points={tileOutline.map(toPx).join(' ')} />
						: null
				}
				<polyline points={points.map(toPx).join(' ')} />
			</svg>
		);
	};

	const getWalls = (boundaries: MapBoundaries) => {
		return levelMap.items
			.filter(i => i.type === 'wall')
			.map(wall => {
				const x = Math.min(wall.pointA.x, wall.pointB.x);
				const y = Math.min(wall.pointA.y, wall.pointB.y);
				const width = Math.abs(wall.pointA.x - wall.pointB.x);
				const height = Math.abs(wall.pointA.y - wall.pointB.y);

				return (
					<MapWallPanel
						key={wall.id}
						wall={wall}
						display={props.display}
						selectable={(editMode === TacticalMapEditMode.Walls) && !editAdding && !destroying}
						onDestroy={(editMode === TacticalMapEditMode.Walls) && destroying ? index => destroyWall(wall, index) : undefined}
						selected={selectedMapItemID === wall.id}
						style={getMapItemStyle(x, y, width, height, 'wall', boundaries)}
						selectWall={wall => setSelectedMapItemID(wall.id)}
						squareSize={size}
						moveWall={(dx, dy) => moveMapItemBy(wall.id, dx, dy)}
						updateWall={updateMapItem}
					/>
				);
			});
	};

	const getZones = (boundaries: MapBoundaries) => {
		return levelMap.items
			.filter(i => i.type === 'zone')
			.map(zone => (
				<MapZonePanel
					key={zone.id}
					zone={zone}
					display={props.display}
					selectable={(editMode === TacticalMapEditMode.Zones) && !editAdding}
					selected={selectedMapItemID === zone.id}
					style={getMapItemStyle(zone.position.x, zone.position.y, zone.dimensions.width, zone.dimensions.height, zone.corners, boundaries)}
					selectZone={zone => setSelectedMapItemID(zone.id)}
					squareSize={size}
					moveZone={(dx, dy) => moveMapItemBy(zone.id, dx, dy)}
					updateZone={updateMapItem}
				/>
			));
	};

	const isMiniShown = (mini: MapMini) => {
		if (props.display === TacticalMapDisplayType.Player) {
			// Don't show hidden minis
			const content = getMiniContent(mini);
			if (content && content.state.hidden) {
				return false;
			}
		}

		if ((props.display === TacticalMapDisplayType.Player) || (props.display === TacticalMapDisplayType.Thumbnail)) {
			// Don't show reinforcements that haven't arrived yet
			if (getMiniGroupInfo(mini)?.pending) {
				return false;
			}
		}

		return true;
	};

	// The minis there were to see last time, on any level: one that's new since then has just arrived (a reinforcement, say)
	const knownMiniIDs = useRef<Set<string> | null>(null);
	useEffect(() => {
		knownMiniIDs.current = new Set(map.items.filter(i => i.type === 'mini').filter(isMiniShown).map(m => m.id));
	});

	// The minis on the level below, seen (faintly, along with the rest of that level) through gaps in this one's floor; they can't be picked up from here
	const getMinisBelow = (boundaries: MapBoundaries) => {
		if (!levelBelowMap) {
			return null;
		}

		return levelBelowMap.items
			.filter(i => i.type === 'mini')
			.filter(isMiniShown)
			.filter(isMiniInSight)
			.map(mini => {
				const content = getMiniContent(mini);
				const groupInfo = getMiniGroupInfo(mini);
				return (
					<MapMiniPanel
						key={'below ' + mini.id}
						mini={mini}
						content={content}
						groupColor={groupInfo?.color}
						arrivesInRound={groupInfo?.pending ? groupInfo.arrivesInRound : undefined}
						elevation={mini.position.z - levelBelow!}
						display={props.display}
						selectable={false}
						selected={false}
						style={getMapItemStyle(mini.position.x, mini.position.y, mini.dimensions.width, mini.dimensions.height, 'circle', boundaries)}
						selectMini={() => null}
						squareSize={size}
						moveMini={() => null}
						selectHero={() => null}
						selectMonster={() => null}
						updateMini={() => null}
					/>
				);
			});
	};

	// Shows a monster's details, with what's known of it from its encounter
	const openMonster = (mini: MapMini, monster: Monster) => {
		let encounter: Encounter | undefined = undefined;
		let monsterGroup: MonsterGroup | undefined = undefined;

		if (props.encounters) {
			encounter = props.encounters.find(e => e.id === mini.content!.encounterID);
			if (encounter) {
				const slot = encounter.groups
					.flatMap(g => g.slots)
					.find(s => s.monsters.map(m => m.id).includes(monster.id));
				if (slot) {
					monsterGroup = SourcebookLogic.getMonsterGroup(props.sourcebooks || [], slot.monsterID) || undefined;
				}
			}
		}

		setSelectedMonster({
			monster: monster,
			monsterGroup: monsterGroup,
			encounter: encounter
		});
	};

	// The minis as the 3D view shows them: standees, which can be picked up and moved where minis can be selected on the flat map
	const minisSelectable = (props.display === TacticalMapDisplayType.DirectorEdit) && (editMode === TacticalMapEditMode.Minis) && !editAdding && !props.onToggleTarget;
	const targeting = !!props.onToggleTarget;
	const isPlayerMini = (mini: MapMini) => (props.display === TacticalMapDisplayType.Player) && !targeting && !!props.onMoveMini && !!props.movableMiniIDs?.includes(mini.id);
	// The squares that are covered over in the 3D view: fog, and what the selected mini can't see
	const getSceneCover = (boundaries: MapBoundaries): SceneCover => {
		const unseen: { x: number, y: number }[] = [];
		if (visibleSquares) {
			for (let y = boundaries.minY; y <= boundaries.maxY; ++y) {
				for (let x = boundaries.minX; x <= boundaries.maxX; ++x) {
					if (!visibleSquares.has(TacticalMapLogic.getSquareKey(x, y))) {
						unseen.push({ x: x, y: y });
					}
				}
			}
		}
		return {
			fog: levelMap.items.filter(i => i.type === 'fog').map(fog => ({ x: fog.position.x, y: fog.position.y })),
			unseen: unseen,
			hidden: props.display === TacticalMapDisplayType.Player
		};
	};
	// A player doesn't see a mini that's wholly in fog (on the flat map the fog is drawn over it)
	const isMiniOutOfFog = (mini: MapMini) => {
		if (props.display !== TacticalMapDisplayType.Player) {
			return true;
		}
		const fog = new Set(levelMap.items.filter(i => i.type === 'fog').map(f => TacticalMapLogic.getSquareKey(f.position.x, f.position.y)));
		const position = pendingMoves[mini.id] ?? mini.position;
		for (let dx = 0; dx < Math.max(1, mini.dimensions.width); ++dx) {
			for (let dy = 0; dy < Math.max(1, mini.dimensions.height); ++dy) {
				if (!fog.has(TacticalMapLogic.getSquareKey(position.x + dx, position.y + dy))) {
					return true;
				}
			}
		}
		return false;
	};
	const getSceneMinis = (): SceneMini[] => {
		// With them, the minis on the level below, which are only there to be seen
		const below = new Set((levelBelowMap ? levelBelowMap.items.filter(i => i.type === 'mini').filter(isMiniShown).filter(isMiniInSight) : []).map(m => m.id));
		return [ ...levelMap.items, ...(levelBelowMap ? levelBelowMap.items.filter(i => below.has(i.id)) : []) ]
			.filter(i => i.type === 'mini')
			.filter(isMiniShown)
			.filter(isMiniInSight)
			.filter(mini => below.has(mini.id) || isMiniOutOfFog(mini))
			.map(mini => {
				const content = getMiniContent(mini);
				const groupInfo = getMiniGroupInfo(mini);
				const isHero = !!content && (mini.content?.type === 'hero');
				const isMonster = !!content && (mini.content?.type === 'monster');
				const creatureSize = isHero ? HeroLogic.getSize(content as Hero) : (isMonster ? (content as Monster).size : null);
				const at = pendingMoves[mini.id] ?? mini.position;
				const name = content ? content.name || (isHero ? 'Hero' : 'Monster') : '';
				// The same badges as on the flat map: how far it's moved, its conditions, how high it is
				const badges: { text: string, kind: string }[] = [];
				const stamina = getMiniStamina(mini, content);
				const movement = getMiniMovement(content, getMiniSpeed(mini, content));
				if (movement) {
					badges.push({ text: `${movement.moved}/${movement.speed}`, kind: movement.moved > movement.speed ? 'moved over' : (movement.moved === movement.speed ? 'moved full' : 'moved') });
				}
				if (content && (content.state.conditions.length > 0)) {
					badges.push({ text: getMiniConditionLetters(content.state.conditions), kind: 'conditions' });
				}
				if (mini.position.z !== zLevel) {
					badges.push({ text: `${mini.position.z > zLevel ? '↑' : '↓'}${Math.abs(mini.position.z - zLevel)}`, kind: 'elevation' });
				}
				return {
					id: mini.id,
					x: at.x,
					y: at.y,
					footprint: Math.max(1, mini.dimensions.width),
					elevation: mini.position.z - zLevel,
					scale: creatureSize ? MusterLogic.getScale(creatureSize) : 1,
					name: name,
					picture: content?.picture || undefined,
					role: isMonster ? (content as Monster).role.type : MonsterRoleType.NoRole,
					groupColor: groupInfo?.color,
					selected: (selectedMapItemID === mini.id) && !below.has(mini.id),
					below: below.has(mini.id),
					targeted: targeting && !!props.targetIDs?.includes(mini.id),
					acting: (groupInfo ? groupInfo.acting : isHeroActing(mini)) && !content?.state.defeated,
					defeated: !!content?.state.defeated,
					faint: !!content?.state.hidden || !!groupInfo?.pending,
					draggable: !below.has(mini.id) && (minisSelectable || isPlayerMini(mini)),
					badges: below.has(mini.id) ? [] : badges,
					stamina: stamina ? { current: stamina.current, max: stamina.max } : null
				};
			});
	};

	// What's known about the mini under the pointer in the 3D view, beside the pointer
	const getSceneInfo = () => {
		const mini = sceneHover ? levelMap.items.filter(i => i.type === 'mini').find(m => m.id === sceneHover.id) : undefined;
		if (!sceneHover || !mini) {
			return null;
		}
		const content = getMiniContent(mini);
		const groupInfo = getMiniGroupInfo(mini);
		const info = getMiniInfo({
			mini: mini,
			content: content,
			elevation: mini.position.z - zLevel,
			arrivesInRound: groupInfo?.pending ? groupInfo.arrivesInRound : undefined,
			movable: isPlayerMini(mini),
			movement: getMiniMovement(content, getMiniSpeed(mini, content))
		});
		if (!info) {
			return null;
		}
		// To the right of the pointer, or to the left of it near the right-hand edge of the window; and not off the bottom
		const left = sceneHover.x > window.innerWidth - 320;
		const style: CSSProperties = { top: `${Math.max(8, Math.min(sceneHover.y + 16, window.innerHeight - 320))}px` };
		if (left) {
			style.right = `${window.innerWidth - sceneHover.x + 16}px`;
		} else {
			style.left = `${sceneHover.x + 16}px`;
		}
		return <div className='map-scene-info' style={style}>{info}</div>;
	};

	const clickSceneMini = (id: string) => {
		const mini = map.items.filter(i => i.type === 'mini').find(m => m.id === id);
		if (!mini) {
			return;
		}
		// Choosing an ability's targets: clicking a mini marks or unmarks it, rather than selecting it
		if (targeting) {
			props.onToggleTarget!(mini.id);
			return;
		}
		const looking = (props.display === TacticalMapDisplayType.DirectorView) || (props.display === TacticalMapDisplayType.Player);
		if (minisSelectable || looking) {
			setSelectedMapItemID(mini.id);
			setMeasureHidden(false);
		}
		if (looking) {
			props.onSelectMini?.(mini);
		}
	};

	// Double-clicking a mini in the editor opens its hero or monster, as on the flat map
	const openSceneMini = (id: string) => {
		const mini = map.items.filter(i => i.type === 'mini').find(m => m.id === id);
		const content = mini ? getMiniContent(mini) : null;
		if (mini && (props.display === TacticalMapDisplayType.Player) && !targeting) {
			props.onOpenMini?.(mini);
			return;
		}
		if (!mini || !content || !mini.content || !minisSelectable) {
			return;
		}
		if (mini.content.type === 'hero') {
			setSelectedHero(content as Hero);
		}
		if (mini.content.type === 'monster') {
			openMonster(mini, content as Monster);
		}
	};

	const getMinis = (boundaries: MapBoundaries) => {
		const minis = levelMap.items
			.filter(i => i.type === 'mini')
			.filter(isMiniShown)
			.filter(isMiniInSight);

		return minis
			.map(mini => {
				const content = getMiniContent(mini);
				const groupInfo = getMiniGroupInfo(mini);
				// Choosing an ability's targets (a connected player, or the director): clicking a mini marks or unmarks it, rather than selecting it
				const targeting = !!props.onToggleTarget;
				const movable = (props.display === TacticalMapDisplayType.Player) && !targeting && !!props.onMoveMini && !!props.movableMiniIDs?.includes(mini.id);
				return (
					<MapMiniPanel
						key={mini.id}
						mini={mini}
						content={content}
						acting={groupInfo ? groupInfo.acting : isHeroActing(mini)}
						arrived={(knownMiniIDs.current !== null) && !knownMiniIDs.current.has(mini.id)}
						groupColor={groupInfo?.color}
						arrivesInRound={groupInfo?.pending ? groupInfo.arrivesInRound : undefined}
						elevation={mini.position.z - zLevel}
						display={props.display}
						selectable={(props.display === TacticalMapDisplayType.DirectorEdit) && (editMode === TacticalMapEditMode.Minis) && !editAdding && !targeting}
						selected={selectedMapItemID === mini.id}
						movable={movable}
						view={view}
						targeted={targeting && !!props.targetIDs?.includes(mini.id)}
						onTarget={targeting ? m => props.onToggleTarget!(m.id) : undefined}
						style={getMapItemStyle(pendingMoves[mini.id]?.x ?? mini.position.x, pendingMoves[mini.id]?.y ?? mini.position.y, mini.dimensions.width, mini.dimensions.height, 'circle', boundaries)}
						selectMini={mini => {
							setSelectedMapItemID(mini.id);
							setMeasureHidden(false);
						}}
						onShowSight={
							(props.display === TacticalMapDisplayType.DirectorView) || (props.display === TacticalMapDisplayType.Player) ?
								mini => {
									setSelectedMapItemID(mini.id);
									setMeasureHidden(false);
									props.onSelectMini?.(mini);
								}
								: undefined
						}
						onOpen={(props.display === TacticalMapDisplayType.Player) ? props.onOpenMini : undefined}
						squareSize={size}
						moveMini={(dx, dy, path, free) => {
							if (movable) {
								const from = pendingMoves[mini.id] ?? mini.position;
								const squares = path.map(p => ({ x: from.x + p.x, y: from.y + p.y }));
								const to = squares[squares.length - 1];
								// The director's app would refuse it anyway; this way the mini goes straight back
								if (TacticalMapLogic.canPlayerMoveMiniAlong(map, mini, squares)) {
									requestMove(mini.id, to.x, to.y, squares, free);
								}
							} else {
								moveMapItemBy(mini.id, dx, dy, free ? 0 : path.length - 1);
							}
						}}
						selectHero={setSelectedHero}
						selectMonster={monster => openMonster(mini, monster)}
						updateMini={updateMapItem}
					/>
				);
			});
	};

	const getLights = (boundaries: MapBoundaries) => {
		if ((props.display !== TacticalMapDisplayType.DirectorEdit) || (editMode !== TacticalMapEditMode.Lights)) {
			return null;
		}

		return levelMap.items
			.filter(i => i.type === 'light')
			.map(light => (
				<MapLightPanel
					key={light.id}
					light={light}
					display={props.display}
					selectable={!editAdding}
					selected={selectedMapItemID === light.id}
					style={getMapItemStyle(light.position.x, light.position.y, 1, 1, 'square', boundaries)}
					selectLight={light => setSelectedMapItemID(light.id)}
					squareSize={size}
					moveLight={(dx, dy) => moveMapItemBy(light.id, dx, dy)}
				/>
			));
	};

	const getFurniture = (boundaries: MapBoundaries) => {
		if ((props.display !== TacticalMapDisplayType.DirectorEdit) || (editMode !== TacticalMapEditMode.Furniture)) {
			return null;
		}

		return levelMap.items
			.filter(i => i.type === 'furniture')
			.map(furniture => (
				<MapFurniturePanel
					key={furniture.id}
					furniture={furniture}
					display={props.display}
					selectable={!editAdding}
					selected={selectedMapItemID === furniture.id}
					style={getMapItemStyle(furniture.position.x, furniture.position.y, furniture.dimensions.width, furniture.dimensions.height, 'square', boundaries)}
					selectFurniture={furniture => setSelectedMapItemID(furniture.id)}
					squareSize={size}
					moveFurniture={(dx, dy) => moveMapItemBy(furniture.id, dx, dy)}
				/>
			));
	};

	const getStickers = (boundaries: MapBoundaries) => {
		if ((props.display !== TacticalMapDisplayType.DirectorEdit) || (editMode !== TacticalMapEditMode.Stickers)) {
			return null;
		}

		const placeSticker = (clientX: number, clientY: number, target: HTMLElement) => {
			const rect = target.getBoundingClientRect();
			const sticker = FactoryLogic.createMapSticker(stickerKind);
			sticker.position = {
				x: Math.round((boundaries.minX + ((clientX - rect.left) / size)) * 100) / 100,
				y: Math.round((boundaries.minY + ((clientY - rect.top) / size)) * 100) / 100,
				z: zLevel
			};

			const copy = Utils.copy(map) as TacticalMap;
			copy.items.push(sticker);
			updateMap(copy);
			setEditAdding(false);
			setSelectedMapItemID(sticker.id);
		};

		return (
			<>
				{
					levelMap.items
						.filter(i => i.type === 'sticker')
						.map(sticker => (
							<MapStickerPanel
								key={sticker.id}
								sticker={sticker}
								boundaries={boundaries}
								squareSize={size}
								selectable={!editAdding}
								selected={selectedMapItemID === sticker.id}
								selectSticker={sticker => setSelectedMapItemID(sticker.id)}
								updateSticker={updateMapItem}
							/>
						))
				}
				{
					editAdding ?
						<div
							style={{ position: 'absolute', inset: 0, cursor: 'crosshair' }}
							onClick={e => {
								e.stopPropagation();
								placeSticker(e.clientX, e.clientY, e.currentTarget);
							}}
						/>
						: null
				}
			</>
		);
	};

	const getSceneZones = (): SceneZone[] => {
		return levelMap.items
			.filter(i => i.type === 'zone')
			.map(zone => ({ id: zone.id, x: zone.position.x, y: zone.position.y, width: zone.dimensions.width, height: zone.dimensions.height, corners: zone.corners, color: zone.color }));
	};

	// As for the flat map (see getLevelLinks)
	const getSceneLinks = (): SceneLink[] => {
		return TacticalMapLogic.getLevelLinks(map)
			.filter(l => (l.from === zLevel) || (l.to === zLevel))
			.filter(l => viewableLevels.includes(l.to === zLevel ? l.from : l.to))
			.map(l => {
				const landing = l.to === zLevel;
				const other = landing ? l.from : l.to;
				const f = l.furniture;
				return {
					id: f.id,
					x: f.position.x,
					y: f.position.y,
					width: f.dimensions.width,
					height: f.dimensions.height,
					landing: landing,
					level: other,
					label: `${other > zLevel ? '↑' : '↓'}${other}`,
					title: 'Show ' + TacticalMapLogic.getLevelName(map, other)
				};
			});
	};

	// Both ends of stairs and ladders that lead to another level, each with a badge that shows that level
	const getLevelLinks = (boundaries: MapBoundaries) => {
		if (props.display === TacticalMapDisplayType.Thumbnail) {
			return null;
		}

		return TacticalMapLogic.getLevelLinks(map)
			.filter(l => (l.from === zLevel) || (l.to === zLevel))
			// No way for a player to look at a level that's hidden from them
			.filter(l => viewableLevels.includes(l.to === zLevel ? l.from : l.to))
			.map(l => {
				const landing = l.to === zLevel;
				const other = landing ? l.from : l.to;
				const f = l.furniture;
				return (
					<div
						key={'level-link ' + f.id}
						className={landing ? 'map-level-link landing' : 'map-level-link'}
						style={getMapItemStyle(f.position.x, f.position.y, f.dimensions.width, f.dimensions.height, 'square', boundaries) as CSSProperties}
					>
						<div
							className='map-level-link-badge map-upright-text'
							title={'Show ' + TacticalMapLogic.getLevelName(map, other)}
							onClick={e => {
								e.stopPropagation();
								changeLevel(other);
							}}
						>
							{other > zLevel ? '↑' : '↓'}{other}
						</div>
					</div>
				);
			});
	};

	const getFog = (boundaries: MapBoundaries) => {
		return levelMap.items
			.filter(i => i.type === 'fog')
			.map(fog => (
				<GridSquarePanel
					key={fog.id}
					position={fog.position}
					display={props.display}
					style={getMapItemStyle(fog.position.x, fog.position.y, 1, 1, 'square', boundaries)}
					render='fog'
					selected={isGridSquareSelected(fog.position)}
					onMouseDown={gridSquareMouseDown}
					onMouseUp={gridSquareMouseUp}
					onMouseEnter={gridSquareEntered}
				/>
			));
	};

	// The squares the selected mini can't see: dimmed for the director, hidden from a player
	const getSight = (boundaries: MapBoundaries) => {
		if (!visibleSquares) {
			return null;
		}

		// One rectangle for each run of unseen squares in a row
		let path = '';
		for (let y = boundaries.minY; y <= boundaries.maxY; ++y) {
			let runStart: number | null = null;
			for (let x = boundaries.minX; x <= boundaries.maxX + 1; ++x) {
				const unseen = (x <= boundaries.maxX) && !visibleSquares.has(TacticalMapLogic.getSquareKey(x, y));
				if (unseen && (runStart === null)) {
					runStart = x;
				}
				if (!unseen && (runStart !== null)) {
					path += `M${(runStart - boundaries.minX) * size} ${(y - boundaries.minY) * size}h${(x - runStart) * size}v${size}h${-(x - runStart) * size}z`;
					runStart = null;
				}
			}
		}

		if (!path) {
			return null;
		}

		return (
			<svg
				className={props.display === TacticalMapDisplayType.Player ? 'map-sight hide' : 'map-sight dim'}
				width={(boundaries.maxX - boundaries.minX + 1) * size}
				height={(boundaries.maxY - boundaries.minY + 1) * size}
			>
				<path d={path} shapeRendering='crispEdges' />
			</svg>
		);
	};

	const getGrid = (boundaries: MapBoundaries) => {
		const grid: ReactNode[] = [];

		let showGrid = false;
		switch (editMode) {
			case TacticalMapEditMode.Tiles:
				showGrid = (editAdding && !drawingOutline) || destroying;
				break;
			case TacticalMapEditMode.Zones:
				showGrid = editAdding;
				break;
			case TacticalMapEditMode.Minis:
				showGrid = editAdding && !!selectedMini;
				break;
			case TacticalMapEditMode.Lights:
			case TacticalMapEditMode.Furniture:
				showGrid = editAdding;
				break;
			case TacticalMapEditMode.Fog:
				showGrid = true;
				break;
		}

		if (showGrid) {
			for (let x = boundaries.minX; x <= boundaries.maxX; ++x) {
				for (let y = boundaries.minY; y <= boundaries.maxY; ++y) {
					grid.push(
						<GridSquarePanel
							key={'grid ' + x + ',' + y + ',' + zLevel}
							position={{ x: x, y: y, z: zLevel }}
							display={props.display}
							style={getMapItemStyle(x, y, 1, 1, 'square', boundaries)}
							render='cell'
							selected={isGridSquareSelected({ x: x, y: y, z: zLevel })}
							onMouseDown={gridSquareMouseDown}
							onMouseUp={gridSquareMouseUp}
							onMouseEnter={gridSquareEntered}
						/>
					);
				}
			}
		}

		return grid;
	};

	const getWallVertices = (boundaries: MapBoundaries) => {
		const grid: ReactNode[] = [];

		if (((editMode === TacticalMapEditMode.Walls) && editAdding) || drawingOutline) {
			// An outline can go round the edge of the map, to make it bigger; a wall only goes between squares already on it
			const first = drawingOutline ? 0 : 1;
			const last = drawingOutline ? 1 : 0;
			for (let x = boundaries.minX + first; x <= boundaries.maxX + last; ++x) {
				for (let y = boundaries.minY + first; y <= boundaries.maxY + last; ++y) {
					grid.push(
						<MapWallVertexPanel
							key={'vertex ' + x + ',' + y + ',' + zLevel}
							position={{ x: x, y: y, z: zLevel }}
							display={props.display}
							style={getMapItemStyle(x, y, 1, 1, 'vertex', boundaries)}
							selected={isVertexSelected({ x: x, y: y, z: zLevel })}
							onMouseDown={vertexMouseDown}
							onMouseUp={vertexMouseUp}
							onMouseEnter={vertexEntered}
						/>
					);
				}
			}
		}

		return grid;
	};

	// #endregion

	let boundaries = TacticalMapLogic.getMapBoundaries(map);
	if (!boundaries) {
		if (props.display === TacticalMapDisplayType.DirectorEdit) {
			boundaries = {
				minX: 0,
				minY: 0,
				minZ: 0,
				maxX: 15,
				maxY: 15,
				maxZ: 0
			};
		} else {
			return (
				<Empty text='Empty map' />
			);
		}
	}

	if (boundaries && (paddingSquares > 0)) {
		// Apply a border: room to add things round the edge, or to drag a selected floor's corners outwards
		boundaries.minX -= paddingSquares;
		boundaries.minY -= paddingSquares;
		boundaries.maxX += paddingSquares;
		boundaries.maxY += paddingSquares;
	}

	if (sightMini) {
		const from = pendingMoves[sightMini.id] ?? sightMini.position;
		const key = JSON.stringify([ sightMini.id, from.x, from.y, sightMini.position.z, sightMini.dimensions, boundaries ]);
		const cached = sightCacheRef.current;
		if (cached && (cached.map === map) && (cached.key === key)) {
			visibleSquares = cached.squares;
		} else {
			visibleSquares = TacticalMapLogic.getVisibleSquares(map, sightMini, boundaries, from);
			sightCacheRef.current = { map: map, key: key, squares: visibleSquares };
		}
	}

	// Long-press a square to ping it (not while the director is drawing on the map)
	const cancelLongPress = () => {
		if (longPressRef.current) {
			window.clearTimeout(longPressRef.current.timer);
			longPressRef.current = null;
		}
	};
	const canPing = !!props.onPing && !((props.display === TacticalMapDisplayType.DirectorEdit) && (editAdding || (editMode === TacticalMapEditMode.Fog)));
	const pingHandlers = canPing ?
		{
			onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
				if (e.button !== 0) {
					return;
				}
				cancelLongPress();
				const grid = e.currentTarget;
				const x = e.clientX;
				const y = e.clientY;
				longPressRef.current = {
					x: x,
					y: y,
					timer: window.setTimeout(() => {
						longPressRef.current = null;
						const point = MapViewLogic.getMapPoint(view, grid.getBoundingClientRect(), grid.offsetWidth, grid.offsetHeight, x, y);
						props.onPing!(Math.floor(boundaries.minX + (point.x / size)), Math.floor(boundaries.minY + (point.y / size)), zLevel);
					}, LONG_PRESS_MS)
				};
			},
			onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
				const start = longPressRef.current;
				if (start && (Math.hypot(e.clientX - start.x, e.clientY - start.y) > LONG_PRESS_SLOP)) {
					cancelLongPress();
				}
			},
			onPointerUp: cancelLongPress,
			onPointerCancel: cancelLongPress,
			onPointerLeave: cancelLongPress,
			// A long press would otherwise open the browser's menu on a phone
			onContextMenu: (e: MouseEvent<HTMLDivElement>) => e.preventDefault()
		}
		: {};

	// How far the square under the pointer is from the selected mini, if that's switched on in the settings
	// (not while the director is adding things to the map)
	const showDistance = (options.mapDistance !== 'none') && !!sightMini && !measureHidden && !((props.display === TacticalMapDisplayType.DirectorEdit) && editAdding);
	const distanceHandlers = showDistance ?
		{
			onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
				const grid = e.currentTarget;
				const point = MapViewLogic.getMapPoint(view, grid.getBoundingClientRect(), grid.offsetWidth, grid.offsetHeight, e.clientX, e.clientY);
				const x = Math.floor(boundaries.minX + (point.x / size));
				const y = Math.floor(boundaries.minY + (point.y / size));
				if (!hoverSquare || (hoverSquare.x !== x) || (hoverSquare.y !== y)) {
					setHoverSquare({ x: x, y: y });
				}
			},
			onPointerLeave: () => setHoverSquare(null)
		}
		: {};
	const gridHandlers = {
		...pingHandlers,
		...distanceHandlers,
		onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
			pingHandlers.onPointerMove?.(e);
			distanceHandlers.onPointerMove?.(e);
		},
		onPointerLeave: () => {
			pingHandlers.onPointerLeave?.();
			distanceHandlers.onPointerLeave?.();
		}
	};

	// What this person is measuring from the selected mini to the square under the pointer, if anything
	const getMeasure = (boundaries: MapBoundaries): MapMeasure | null => {
		if (!showDistance || !hoverSquare) {
			return null;
		}
		const mini = sightMini as MapMini;
		const from = pendingMoves[mini.id] ?? mini.position;
		const square = { x: hoverSquare.x, y: hoverSquare.y, z: zLevel };
		const base = { mapID: map.id, miniID: mini.id, from: { x: from.x, y: from.y }, square: square };

		if (options.mapDistance === 'distance') {
			const distance = TacticalMapLogic.getDistanceToSquare(mini, from, square);
			return distance === 0 ? null : { ...base, mode: 'distance', path: null, distance: distance };
		}

		// The shortest route the mini could take, going round walls and staying on the floor
		const cached = routesRef.current;
		let routes = cached?.routes;
		if (!cached || (cached.map !== map) || (cached.miniID !== mini.id) || (cached.x !== from.x) || (cached.y !== from.y) || (cached.z !== mini.position.z)) {
			routes = TacticalMapLogic.getRoutes(map, mini, from, boundaries);
			routesRef.current = { map: map, miniID: mini.id, x: from.x, y: from.y, z: mini.position.z, routes: routes };
		}
		const route = TacticalMapLogic.getRoute(routes!, mini, square);
		if (route && (route.distance === 0)) {
			return null;
		}
		return { ...base, mode: 'route', path: route ? route.path : null, distance: route ? route.distance : null };
	};

	// A measure from a mini: this person's own (in the accent colour), or someone else's (in theirs, with their name)
	const drawMeasure = (measure: MapMeasure, mini: MapMini, boundaries: MapBoundaries, shared?: SharedMapMeasure) => {
		const key = shared ? shared.senderID : 'own';
		const style = shared ? { '--measure-color': shared.color } as CSSProperties : undefined;
		const className = shared ? 'map-measure shared' : 'map-measure';
		const plural = (n: number) => `${n} ${n === 1 ? 'square' : 'squares'}`;
		const label = (text: string) => <div className='map-upright'><div className='map-distance-label'>{shared ? `${shared.label}: ${text}` : text}</div></div>;
		const at = (x: number, y: number, w: number, h: number) => getMapItemStyle(x, y, w, h, 'square', boundaries);

		if ((measure.mode === 'distance') || !measure.path) {
			const text = measure.distance === null ? 'No route' : plural(measure.distance);
			const unreachable = (measure.mode === 'route') ? ' unreachable' : '';
			return (
				<div key={key} className={className} style={style}>
					<div className={`map-distance${unreachable}`} style={at(measure.square.x, measure.square.y, 1, 1)}>{label(text)}</div>
				</div>
			);
		}

		// The line runs through the middle of the mini, from where it is to where it would end up
		const width = Math.max(1, mini.dimensions.width);
		const height = Math.max(1, mini.dimensions.height);
		const points = measure.path
			.map(p => `${(p.x - boundaries.minX + (width / 2)) * size},${(p.y - boundaries.minY + (height / 2)) * size}`)
			.join(' ');
		const end = measure.path[measure.path.length - 1];
		return (
			<div key={key} className={className} style={style}>
				{measure.path.slice(1).map(p => <div key={`${p.x},${p.y}`} className='map-route-square' style={at(p.x, p.y, width, height)} />)}
				<svg className='map-route-line' width={(1 + boundaries.maxX - boundaries.minX) * size} height={(1 + boundaries.maxY - boundaries.minY) * size}>
					<polyline className='map-route-line-casing' points={points} strokeWidth={Math.max(6, size / 4)} />
					<polyline className='map-route-line-stroke' points={points} strokeWidth={Math.max(3, size / 8)} />
				</svg>
				<div className='map-distance route' style={at(end.x, end.y, width, height)}>{label(plural(measure.distance ?? 0))}</div>
			</div>
		);
	};

	// The same, for the 3D view: this person's own measure and other people's
	const getSceneMeasures = (boundaries: MapBoundaries): SceneMeasure[] => {
		const own = getMeasure(boundaries);
		measureRef.current = own;
		const minis = levelMap.items.filter(i => i.type === 'mini');
		const plural = (n: number) => `${n} ${n === 1 ? 'square' : 'squares'}`;
		const convert = (measure: MapMeasure, mini: MapMini, shared?: SharedMapMeasure): SceneMeasure => {
			const text = measure.distance === null ? 'No route' : plural(measure.distance);
			const path = (measure.mode === 'route') && measure.path ? measure.path : [];
			return {
				id: shared ? shared.senderID : 'own',
				color: shared ? shared.color : undefined,
				// (A distance is to a square; a route is to where the whole mini would end up)
				size: path.length > 0 ? Math.max(1, mini.dimensions.width) : 1,
				path: path,
				end: path.length > 0 ? path[path.length - 1] : { x: measure.square.x, y: measure.square.y },
				label: shared ? `${shared.label}: ${text}` : text,
				unreachable: (measure.mode === 'route') && !measure.path
			};
		};
		const others = (props.measures ?? [])
			.filter(m => (m.mapID === map.id) && (m.square.z === zLevel))
			.map(m => ({ measure: m, mini: minis.find(i => i.id === m.miniID) }))
			.filter(x => !!x.mini && isMiniShown(x.mini) && isMiniInSight(x.mini))
			.map(x => convert(x.measure, x.mini!, x.measure));
		return own && sightMini ? [ ...others, convert(own, sightMini) ] : others;
	};

	// What can be clicked on in the 3D view to select it, for the tool that's in use (the minis are picked up as they stand, so they aren't here)
	const getScenePickables = (): ScenePickable[] | null => {
		if ((props.display !== TacticalMapDisplayType.DirectorEdit) || editAdding || destroying) {
			return null;
		}
		type PickBox = ScenePickable['boxes'][number];
		const box = (x: number, y: number, width: number, height: number, top: number): PickBox => ({ x1: x, y1: y, x2: x + width, y2: y + height, bottom: 0, top: top });
		const pickable = (id: string, boxes: PickBox[], marked = false): ScenePickable => ({ id: id, boxes: boxes, selected: id === selectedMapItemID, marked: marked });
		// Something painted on the floor is picked as a thin slab of it
		const flat = 0.04;
		switch (editMode) {
			case TacticalMapEditMode.Tiles:
				return levelMap.items.filter(i => i.type === 'tile').map(i => pickable(i.id, [ box(i.position.x, i.position.y, i.dimensions.width, i.dimensions.height, flat) ]));
			case TacticalMapEditMode.Walls:
				return levelMap.items.filter(i => i.type === 'wall').map(wall => {
					// A wall is a box round each stretch of it (cut short, where it runs at an angle, so the boxes stay close to it)
					const path = TacticalMapLogic.getWallPath(wall);
					const boxes: PickBox[] = [];
					for (let n = 1; n < path.length; ++n) {
						const a = path[n - 1];
						const b = path[n];
						const aligned = (a.x === b.x) || (a.y === b.y);
						const pieces = aligned ? 1 : Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.4));
						for (let p = 0; p < pieces; ++p) {
							const from = { x: a.x + (((b.x - a.x) * p) / pieces), y: a.y + (((b.y - a.y) * p) / pieces) };
							const to = { x: a.x + (((b.x - a.x) * (p + 1)) / pieces), y: a.y + (((b.y - a.y) * (p + 1)) / pieces) };
							boxes.push({
								x1: Math.min(from.x, to.x) - 0.15,
								y1: Math.min(from.y, to.y) - 0.15,
								x2: Math.max(from.x, to.x) + 0.15,
								y2: Math.max(from.y, to.y) + 0.15,
								bottom: 0,
								top: WALL_HEIGHT
							});
						}
					}
					return pickable(wall.id, boxes);
				});
			case TacticalMapEditMode.Zones:
				return levelMap.items.filter(i => i.type === 'zone').map(i => pickable(i.id, [ box(i.position.x, i.position.y, i.dimensions.width, i.dimensions.height, flat) ]));
			case TacticalMapEditMode.Lights:
				// (There's nothing of a light to see but what it lights, so its square is marked)
				return levelMap.items.filter(i => i.type === 'light').map(i => pickable(i.id, [ box(i.position.x, i.position.y, 1, 1, 0.5) ], true));
			case TacticalMapEditMode.Furniture:
				return levelMap.items.filter(i => i.type === 'furniture').map(i => pickable(i.id, [ box(i.position.x, i.position.y, i.dimensions.width, i.dimensions.height, 1) ]));
			case TacticalMapEditMode.Stickers:
				return levelMap.items.filter(i => i.type === 'sticker').map(i => pickable(i.id, [ box(i.position.x - (i.size / 2), i.position.y - (i.size / 2), i.size, i.size, flat) ]));
		}
		return null;
	};

	const getScenePings = (): ScenePing[] => {
		return (props.pings || [])
			.filter(ping => ping.mapID === map.id)
			.filter(ping => (ping.z === undefined) || (ping.z === zLevel) || viewableLevels.includes(ping.z))
			.map(ping => {
				const elsewhere = (ping.z !== undefined) && (ping.z !== zLevel);
				return {
					id: ping.id,
					x: ping.x,
					y: ping.y,
					color: ping.color,
					label: elsewhere ? `${ping.label} · ${ping.z! > zLevel ? '↑' : '↓'} ${TacticalMapLogic.getLevelName(map, ping.z!)}` : ping.label,
					faint: elsewhere
				};
			});
	};

	const getDistance = (boundaries: MapBoundaries) => {
		const own = getMeasure(boundaries);
		measureRef.current = own;

		// Other people's, on this map and level, from minis this person can see
		const others = (props.measures ?? [])
			.filter(m => (m.mapID === map.id) && (m.square.z === zLevel))
			.map(m => ({ measure: m, mini: levelMap.items.filter(i => i.type === 'mini').find(i => i.id === m.miniID) }))
			.filter(x => !!x.mini && isMiniShown(x.mini) && isMiniInSight(x.mini));

		return (
			<>
				{others.map(x => drawMeasure(x.measure, x.mini!, boundaries, x.measure))}
				{own ? drawMeasure(own, sightMini as MapMini, boundaries) : null}
			</>
		);
	};

	const getPings = (boundaries: MapBoundaries) => {
		return (props.pings || [])
			.filter(ping => ping.mapID === map.id)
			// A ping on another level shows faintly, saying which level, unless it's on one this viewer isn't allowed to look at
			.filter(ping => (ping.z === undefined) || (ping.z === zLevel) || viewableLevels.includes(ping.z))
			.map(ping => {
				const elsewhere = (ping.z !== undefined) && (ping.z !== zLevel);
				return (
					<div
						key={ping.id}
						className={elsewhere ? 'map-ping other-level' : 'map-ping'}
						style={{ ...getMapItemStyle(ping.x, ping.y, 1, 1, 'square', boundaries), '--ping-color': ping.color } as CSSProperties}
					>
						<div className='map-ping-ring' />
						<div className='map-ping-ring later' />
						<div className='map-upright'>
							<div className='map-ping-label'>
								{ping.label}
								{elsewhere ? ` · ${ping.z! > zLevel ? '↑' : '↓'} ${TacticalMapLogic.getLevelName(map, ping.z!)}` : ''}
							</div>
						</div>
					</div>
				);
			});
	};

	const widthInSquares = 1 + boundaries.maxX - boundaries.minX;
	const heightInSquares = 1 + boundaries.maxY - boundaries.minY;
	const widthInPixels = (size * widthInSquares);
	const heightInPixels = (size * heightInSquares);
	// A map that's been turned is drawn as it is, then turned about its middle, in a space big enough for it however it's turned
	const turned = !MapViewLogic.isFlat(view);
	const onScreen = MapViewLogic.getScreenSize(view, widthInPixels, heightInPixels);
	const panelWidth = turned ? Math.ceil(onScreen.width) : widthInPixels;
	const panelHeight = turned ? Math.ceil(onScreen.height) : heightInPixels;
	const gridStyle = turned ?
		{
			'left': `${(panelWidth - widthInPixels) / 2}px`,
			'top': `${(panelHeight - heightInPixels) / 2}px`,
			'width': `${widthInPixels}px`,
			'height': `${heightInPixels}px`,
			'margin': 0,
			'transform': MapViewLogic.getTransform(view),
			'--map-view-upright': MapViewLogic.getUprightTransform(view)
		} as CSSProperties
		: undefined;

	// The panels that open over the map: its levels, the art picker, and a monster's or hero's details
	const getDrawers = () => {
		return (
			<>
				<Drawer open={showLevels} onClose={() => setShowLevels(false)} closeIcon={null} size={500}>
					{
						showLevels ?
							<MapLevelsModal
								map={map}
								level={zLevel}
								onChange={(value, level) => {
									updateMap(value);
									changeLevel(level);
								}}
								onSelectLevel={level => {
									changeLevel(level);
									setShowLevels(false);
								}}
								onClose={() => setShowLevels(false)}
							/>
							: null
					}
				</Drawer>
				<Drawer open={!!artPicker} onClose={() => setArtPicker(null)} closeIcon={null} size={500}>
					{
						artPicker ?
							<MapArtSelectModal
								category={artPicker.category}
								options={artPicker.options}
								selected={artPicker.selected}
								onSelect={value => {
									artPicker.onSelect(value);
									setArtPicker(null);
								}}
								onClose={() => setArtPicker(null)}
							/>
							: null
					}
				</Drawer>
				<Drawer open={!!selectedMonster} onClose={() => setSelectedMonster(null)} closeIcon={null} size={500}>
					{
						selectedMonster ?
							<MonsterModal
								monster={selectedMonster.monster}
								monsterGroup={selectedMonster.monsterGroup}
								encounter={selectedMonster.encounter}
								encounterConditions={selectedMonster.encounter ? ConditionExtractionLogic.getConditionsForEncounter(selectedMonster.encounter, props.sourcebooks) : []}
								sourcebooks={props.sourcebooks}
								onClose={() => setSelectedMonster(null)}
								onUseAbility={
									props.onUseAbility ?
										ability => {
											props.onUseAbility!(selectedMonster.monster, ability);
											setSelectedMonster(null);
										}
										: undefined
								}
								updateMonster={monster => {
									const mini = map.items.filter(item => item.type === 'mini').find(mini => mini.id === selectedMapItemID);
									if (mini && mini.content) {
										const encounter = props.encounters ? props.encounters.find(e => e.id === mini.content!.encounterID) : undefined;
										if (encounter) {
											const copy = Utils.copy(encounter as Encounter);
											// The monster is in one of the encounter's groups, or is one a hero controls
											[ ...copy.groups.flatMap(g => g.slots), ...copy.heroes.flatMap(h => h.state.controlledSlots) ].forEach(s => {
												const index = s.monsters.findIndex(m => m.id === monster.id);
												if (index !== -1) {
													s.monsters[index] = monster;
												}
											});

											// Make sure no minion groups have a dead captain
											const captainIDs = copy.groups
												.flatMap(g => g.slots)
												.flatMap(s => s.monsters)
												.filter(m => m.role.organization !== MonsterOrganizationType.Minion)
												.filter(m => !m.state.defeated)
												.map(m => m.id);
											copy.groups.forEach(g => {
												g.slots.forEach(s => {
													if (s.state.captainID && !captainIDs.includes(s.state.captainID)) {
														s.state.captainID = undefined;
													}
												});
											});

											if (props.updateEncounter) {
												props.updateEncounter(copy);
											}
										}
									}
								}}
								updateEncounter={props.updateEncounter}
							/>
							: null
					}
				</Drawer>
				<Drawer open={!!selectedHero} onClose={() => setSelectedHero(null)} closeIcon={null} size={500}>
					{
						selectedHero ?
							<HeroVitalsModal
								hero={selectedHero}
								showEncounterControls={true}
								encounterConditions={getSelectedHeroEncounterConditions()}
								sourcebooks={props.sourcebooks}
								onUseAbility={
									props.onUseAbility ?
										ability => {
											props.onUseAbility!(selectedHero, ability);
											setSelectedHero(null);
										}
										: undefined
								}
								onClose={() => setSelectedHero(null)}
								onChange={hero => {
									const mini = map.items.filter(item => item.type === 'mini').find(mini => mini.id === selectedMapItemID);
									if (mini && mini.content) {
										const encounter = props.encounters ? props.encounters.find(e => e.id === mini.content!.encounterID) : undefined;
										if (encounter) {
											const copy = Utils.copy(encounter);
											const index = copy.heroes.findIndex(h => h.id === hero.id);
											if (index !== -1) {
												copy.heroes[index] = hero;
											}

											if (props.updateEncounter) {
												props.updateEncounter(copy);
											}
										} else {
											if (props.updateHero) {
												props.updateHero(hero);
											}
										}
									}
								}}
							/>
							: null
					}
				</Drawer>
			</>
		);
	};

	if (show3D) {
		// The scene fills the space there is, rather than being the size of the map
		return (
			<ErrorBoundary>
				<div className={'tactical-map-layout three-d ' + props.display}>
					<div className='tactical-map-stage'>
						<div className='tactical-map-viewport'>
							<div ref={panelRef} className={'tactical-map-panel three-d ' + props.display}>
								<MapScenePanel
									map={levelMap}
									boundaries={boundaries}
									display={props.display}
									otherLights={TacticalMapLogic.getLightFromOtherLevels(map, zLevel)}
									below={levelBelowMap && (levelBelow !== undefined) ? { map: levelBelowMap, depth: zLevel - levelBelow, otherLights: TacticalMapLogic.getLightFromOtherLevels(map, levelBelow) } : null}
									minis={getSceneMinis()}
									pickables={getScenePickables()}
									onClickItem={setSelectedMapItemID}
									onClickMini={clickSceneMini}
									onDoubleClickMini={openSceneMini}
									cover={getSceneCover(boundaries)}
									pings={getScenePings()}
									zones={getSceneZones()}
									links={getSceneLinks()}
									onClickLink={changeLevel}
									onTurn={degrees => {
										sceneTurn.current = degrees;
									}}
									onUnavailable={() => setThreeD(false)}
									measures={getSceneMeasures(boundaries)}
									onHoverMini={(id, x, y) => setSceneHover(id ? { id: id, x: x, y: y } : null)}
									onHoverSquare={square => {
										// (Only followed while there's something to measure from)
										if ((showDistance || hoverSquare) && ((square?.x !== hoverSquare?.x) || (square?.y !== hoverSquare?.y))) {
											setHoverSquare(showDistance ? square : null);
										}
									}}
									onPressSquare={(x, y) => {
										if (canPing) {
											props.onPing!(x, y, zLevel);
										}
									}}
									onMoveMini={(id, dx, dy, path, free) => {
										const mini = levelMap.items.filter(i => i.type === 'mini').find(m => m.id === id);
										if (mini && isPlayerMini(mini)) {
											// A player's own mini: the director's app would refuse a move it can't make anyway; this way it goes straight back
											const from = pendingMoves[mini.id] ?? mini.position;
											const squares = path.map(p => ({ x: from.x + p.x, y: from.y + p.y }));
											if ((squares.length > 0) && TacticalMapLogic.canPlayerMoveMiniAlong(map, mini, squares)) {
												const to = squares[squares.length - 1];
												requestMove(mini.id, to.x, to.y, squares, free);
											}
										} else {
											moveMapItemBy(id, dx, dy, free ? 0 : path.length - 1);
										}
									}}
									onClickGround={() => setSelectedMapItemID(null)}
								/>
							</div>
						</div>
						{getControls()}
					</div>
					{props.footer ? <div className='tactical-map-toolbar footer'>{props.footer}</div> : null}
				</div>
				{getSceneInfo()}
				{getDrawers()}
			</ErrorBoundary>
		);
	}

	return (
		<ErrorBoundary>
			<div className={'tactical-map-layout ' + props.display}>
				<div className='tactical-map-stage'>
					<div className='tactical-map-viewport'>
						<div
							ref={panelRef}
							id={SheetFormatter.getPageId('tactical-map', map.id)}
							className={'tactical-map-panel ' + props.display}
							style={{ width: panelWidth + 'px', height: panelHeight + 'px' }}
						>
							<div className={canPing ? 'grid pingable' : 'grid'} style={gridStyle} onClick={() => setSelectedMapItemID(null)} {...gridHandlers}>
								{
									levelBelowMap ?
										<div ref={levelBelowRef} className='level-below'>
											{fitted ? <MapCanvas map={levelBelowMap} boundaries={boundaries} size={size} display={TacticalMapDisplayType.Thumbnail} otherLights={TacticalMapLogic.getLightFromOtherLevels(map, levelBelow!)} /> : null}
											{getMinisBelow(boundaries)}
										</div>
										: null
								}
								{fitted ? <MapCanvas map={levelMap} boundaries={boundaries} size={size} display={props.display} otherLights={TacticalMapLogic.getLightFromOtherLevels(map, zLevel)} gridHints={options.mapGridHints} /> : null}
								{getTiles(boundaries)}
								{getWalls(boundaries)}
								{getWallPreview(boundaries)}
								{getTileOutlinePreview(boundaries)}
								{getZones(boundaries)}
								{getMinis(boundaries)}
								{getLights(boundaries)}
								{getFurniture(boundaries)}
								{getStickers(boundaries)}
								{getLevelLinks(boundaries)}
								{getFog(boundaries)}
								{getSight(boundaries)}
								{getPings(boundaries)}
								{getDistance(boundaries)}
								{getGrid(boundaries)}
								{getWallVertices(boundaries)}
							</div>
						</div>
					</div>
					{getControls()}
				</div>
				{props.footer ? <div className='tactical-map-toolbar footer'>{props.footer}</div> : null}
			</div>
			{getDrawers()}
		</ErrorBoundary>
	);
};
