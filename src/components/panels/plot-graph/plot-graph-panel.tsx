import { AdventureLogic, PlotContentKind, PlotFlow, PlotPosition, PlotRoute, PlotSearchResult, PlotSummary } from '@/logic/adventure-logic';
import { BarsOutlined, CaretDownOutlined, CaretUpOutlined, CompressOutlined, HolderOutlined, MenuFoldOutlined, MenuUnfoldOutlined, MinusOutlined, PartitionOutlined, PlusOutlined, RightOutlined, SearchOutlined, TrophyOutlined, WarningOutlined } from '@ant-design/icons';
import { Button, Input, Popover, Segmented } from 'antd';
import { CSSProperties, ClipboardEvent, PointerEvent, ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { HeaderTag, HeaderText } from '@/components/controls/header-text/header-text';
import { Adventure } from '@/models/adventure';
import { Empty } from '@/components/controls/empty/empty';
import { Format } from '@/utils/format';
import { Plot } from '@/models/plot';
import { PlotContentIcon } from '@/components/controls/plot-content-icon/plot-content-icon';
import { PlotGraphLogic } from '@/logic/plot-graph-logic';
import { Sourcebook } from '@/models/sourcebook';

import './plot-graph-panel.scss';

// What the panel needs in order to change the plot as well as show it
export interface PlotEditor {
	// Adds a plot point for each name, in a line, following on from the previous point if there is one;
	// with no previous point they go into the plot on show, linked to nothing
	onAdd: (names: string[], previousID?: string) => void;
	onLink: (fromID: string, toID: string) => void;
	onMove: (plotPointID: string, position: PlotPosition) => void;
	// Something to say about the last change, shown by the add field (where it doesn't move what's being worked on)
	notice?: ReactNode;
}

interface Props {
	adventure: Adventure;
	sourcebooks: Sourcebook[];
	tags: HeaderTag[];
	// The plot on show in the map, and the point selected in it
	plot: Plot;
	selectedPlot?: Plot;
	// Any plot point in the adventure can be selected; whoever holds the selection shows the plot it's in
	onSelect?: (plot: Plot | null) => void;
	onOpen?: (plot: Plot) => void;
	editor?: PlotEditor;
}

type Summaries = { [plotID: string]: PlotSummary };

const getName = (plot: Plot) => plot.name || 'Unnamed Plot Point';

const getCount = (n: number, noun: string) => `${n} ${n === 1 ? noun : Format.pluralize(noun)}`;

// The sizes the map can be shown at, smallest first
const zoomSteps = [ 0.25, 0.33, 0.5, 0.67, 0.8, 1, 1.25, 1.5, 2 ];
const minZoom = zoomSteps[0];
const maxZoom = zoomSteps[zoomSteps.length - 1];
const clampZoom = (zoom: number) => Math.min(maxZoom, Math.max(minZoom, zoom));

export const PlotGraphPanel = (props: Props) => {
	const body = useRef<HTMLDivElement>(null);
	const [ view, setView ] = useState<'map' | 'outline'>('map');
	const [ searchTerm, setSearchTerm ] = useState<string>('');
	const [ newName, setNewName ] = useState<string>('');
	const [ showIssues, setShowIssues ] = useState<boolean>(false);

	// The map can be zoomed. It's laid out at the panel's width and then scaled, so it looks the same at every size;
	// the sizer around it takes up the scaled size, so the panel scrolls as far as it needs to
	const zoomContent = useRef<HTMLDivElement>(null);
	const [ zoom, setZoom ] = useState<number>(1);
	const [ bodyWidth, setBodyWidth ] = useState<number>(0);
	const [ contentHeight, setContentHeight ] = useState<number>(0);
	// Where the middle of the view was in the map, as a fraction of its size, so zooming keeps it in the middle
	const zoomAnchor = useRef<{ x: number, y: number } | null>(null);
	// A drag across the map's background, to move it around
	const panning = useRef<{ x: number, y: number, left: number, top: number, moved: boolean } | null>(null);
	const panned = useRef<boolean>(false);
	const [ isPanning, setIsPanning ] = useState<boolean>(false);

	const root = props.adventure.plot;

	// Looking for something shows every plot point that has it, wherever it is, so it takes over from the map
	const searching = searchTerm.trim() !== '';
	const showMap = !searching && (view === 'map');

	// The plot point being worked on: the selected one or, with none selected, the plot on show (unless that's the
	// whole adventure). The map shows that plot's points, but the outline only has rows, so there it's the row picked out
	const editedPlot = props.selectedPlot || (props.plot.id !== root.id ? props.plot : undefined);
	const markedPlot = showMap ? props.selectedPlot : editedPlot;

	// The marked plot point is kept on show: one that's just been added may be further down than the panel reaches,
	// and so may one picked from somewhere else
	const markedPlotID = markedPlot ? markedPlot.id : null;
	useEffect(
		() => {
			const scroller = body.current;
			const selected = scroller ? scroller.querySelector('.plot-box.selected, .outline-row.selected') : null;
			if (!scroller || !selected) {
				return;
			}

			const top = scroller.getBoundingClientRect().top;
			const bottom = scroller.getBoundingClientRect().bottom;

			const rect = selected.getBoundingClientRect();
			if (rect.top < top) {
				scroller.scrollTop -= top - rect.top + 10;
			} else if (rect.bottom > bottom) {
				scroller.scrollTop += rect.bottom - bottom + 20;
			}
		},
		[ markedPlotID, view ]
	);

	const summaries = useMemo(
		() => {
			const map: Summaries = {};
			AdventureLogic.getAllPlotPoints(props.adventure.plot).forEach(p => {
				map[p.id] = AdventureLogic.getSummary(p, props.adventure, props.sourcebooks);
			});
			return map;
		},
		[ props.adventure, props.sourcebooks ]
	);

	const results = useMemo(
		() => AdventureLogic.find(props.adventure, props.sourcebooks, searchTerm),
		[ props.adventure, props.sourcebooks, searchTerm ]
	);

	const issues = useMemo(
		() => AdventureLogic.getIssues(props.adventure, props.sourcebooks),
		[ props.adventure, props.sourcebooks ]
	);

	const adventureName = props.adventure.name || 'Unnamed Adventure';
	const pointCount = AdventureLogic.getAllPlotPoints(root).length - 1;

	// The map shows one plot at a time; the outline shows the whole adventure
	const shown = showMap ? props.plot : root;
	const path = AdventureLogic.getPath(root, shown.id);

	const select = (plot: Plot | null) => {
		if (props.onSelect) {
			props.onSelect(plot);
		}
	};

	const open = (plot: Plot) => {
		if (props.onOpen) {
			props.onOpen(plot);
		}
	};

	// New plot points follow the marked one; with none marked, they go into the plot on show
	const add = (names: string[]) => {
		if (props.editor && (names.length > 0)) {
			props.editor.onAdd(names, markedPlot ? markedPlot.id : undefined);
			setNewName('');
		}
	};

	const getAddPlaceholder = () => {
		if (markedPlot) {
			return `Add a plot point after ${getName(markedPlot)}`;
		}

		return props.plot.id !== root.id ? `Add a plot point in ${getName(props.plot)}` : 'Add a plot point';
	};

	// A list of names pasted in becomes a plot point for each line, without whatever marked it as a list
	const pasteNames = (e: ClipboardEvent<HTMLInputElement>) => {
		const names = e.clipboardData.getData('text')
			.split('\n')
			.map(line => line.replace(/^\s*([-*•]|\d+[.)])\s+/, '').trim())
			.filter(line => !!line);

		if (names.length > 1) {
			e.preventDefault();
			add(names);
		}
	};

	const getTotals = () => {
		if (searching) {
			return results.length === 0 ? 'Nothing found' : `Found in ${getCount(results.length, 'plot point')}`;
		}

		const points = showMap ? shown.plots.length : pointCount;
		const total = summaries[shown.id].victories;
		let text = `${getCount(points, 'plot point')} · ${getCount(total, 'victory')}`;

		// What the heroes can win depends on the way they go. When that's not simply all of it, it's worth saying
		const range = AdventureLogic.getVictoryRange(shown, p => summaries[p.id].victories);
		if (range && ((range.min !== range.max) || (range.max !== total))) {
			text += range.min === range.max ? ` · ${range.max} on any route` : ` · ${range.min}–${range.max} on a route`;
		}

		return text;
	};

	const getIssues = () => {
		if (searching || (issues.length === 0)) {
			return null;
		}

		return (
			<Popover
				open={showIssues}
				onOpenChange={setShowIssues}
				trigger='click'
				placement='bottomLeft'
				content={
					<div className='plot-issue-list'>
						{
							issues.map((issue, n) => (
								<div
									key={n}
									className='plot-issue'
									onClick={() => {
										setShowIssues(false);
										select(issue.plot);
									}}
								>
									<div className='plot-issue-name'>{getName(issue.plot)}</div>
									<div className='plot-issue-text'>{issue.text}</div>
								</div>
							))
						}
					</div>
				}
			>
				<Button className='plot-issues' type='link' size='small' icon={<WarningOutlined />}>
					{getCount(issues.length, 'thing')} to check
				</Button>
			</Popover>
		);
	};

	///////////////////////////////////////////////////////////////////////////
	// Zooming and moving the map

	const changeZoom = (value: number) => {
		const scroller = body.current;
		const next = clampZoom(value);
		if (scroller && (next !== zoom)) {
			zoomAnchor.current = {
				x: (scroller.scrollLeft + (scroller.clientWidth / 2)) / scroller.scrollWidth,
				y: (scroller.scrollTop + (scroller.clientHeight / 2)) / scroller.scrollHeight
			};
		}
		setZoom(next);
	};

	const stepZoom = (direction: 'in' | 'out') => {
		const next = direction === 'in' ? zoomSteps.find(z => z > zoom + 0.001) : [ ...zoomSteps ].reverse().find(z => z < zoom - 0.001);
		changeZoom(next || zoom);
	};

	// Small enough for the whole map to be seen at once, but never bigger than it really is
	const fitZoom = () => {
		const scroller = body.current;
		if (!scroller || (contentHeight === 0)) {
			return;
		}

		zoomAnchor.current = null;
		setZoom(clampZoom(Math.min(1, scroller.clientHeight / contentHeight)));
		scroller.scrollTop = 0;
		scroller.scrollLeft = 0;
	};

	// The map is laid out at the panel's width, and its height is whatever that comes to
	useEffect(
		() => {
			const scroller = body.current;
			const content = zoomContent.current;
			if (!scroller || !content || !showMap) {
				return;
			}

			const observer = new ResizeObserver(() => {
				setBodyWidth(scroller.clientWidth);
				setContentHeight(content.offsetHeight);
			});
			observer.observe(scroller);
			observer.observe(content);
			return () => observer.disconnect();
		},
		[ showMap, pointCount ]
	);

	// Once the map has been redrawn at its new size, what was in the middle is put back in the middle
	useLayoutEffect(
		() => {
			const scroller = body.current;
			const anchor = zoomAnchor.current;
			zoomAnchor.current = null;
			if (scroller && anchor) {
				scroller.scrollLeft = (anchor.x * scroller.scrollWidth) - (scroller.clientWidth / 2);
				scroller.scrollTop = (anchor.y * scroller.scrollHeight) - (scroller.clientHeight / 2);
			}
		},
		[ zoom ]
	);

	// Pinching a trackpad, or using the mouse wheel with Ctrl or Cmd held down, zooms the map. The listener
	// has to be added by hand, because one React adds can't stop the page itself from being zoomed
	const zoomRef = useRef(zoom);
	zoomRef.current = zoom;
	useEffect(
		() => {
			const scroller = body.current;
			if (!scroller || !showMap) {
				return;
			}

			const onWheel = (e: WheelEvent) => {
				if (e.ctrlKey || e.metaKey) {
					e.preventDefault();
					const next = clampZoom(zoomRef.current * Math.exp(-e.deltaY / 200));
					zoomAnchor.current = {
						x: (scroller.scrollLeft + (scroller.clientWidth / 2)) / scroller.scrollWidth,
						y: (scroller.scrollTop + (scroller.clientHeight / 2)) / scroller.scrollHeight
					};
					setZoom(next);
				}
			};

			scroller.addEventListener('wheel', onWheel, { passive: false });
			return () => scroller.removeEventListener('wheel', onWheel);
		},
		[ showMap ]
	);

	const startPan = (e: PointerEvent<HTMLDivElement>) => {
		const scroller = body.current;
		// Only the background can be dragged: everything on it does something of its own when pressed
		const target = e.target as HTMLElement;
		if (!scroller || !showMap || (e.button !== 0) || target.closest('.plot-box, .plot-handle, .link-label span, button, input, .plot-zoom-controls')) {
			return;
		}

		panning.current = { x: e.clientX, y: e.clientY, left: scroller.scrollLeft, top: scroller.scrollTop, moved: false };
	};

	const movePan = (e: PointerEvent<HTMLDivElement>) => {
		const scroller = body.current;
		const current = panning.current;
		if (!scroller || !current) {
			return;
		}

		if (!current.moved) {
			// A press that barely moves is a click, which picks nothing
			if (Math.hypot(e.clientX - current.x, e.clientY - current.y) < 5) {
				return;
			}
			current.moved = true;
			scroller.setPointerCapture(e.pointerId);
			setIsPanning(true);
		}

		scroller.scrollLeft = current.left - (e.clientX - current.x);
		scroller.scrollTop = current.top - (e.clientY - current.y);
	};

	const endPan = () => {
		const current = panning.current;
		panning.current = null;
		if (current && current.moved) {
			// The click that ends a drag isn't a click on the background, so it doesn't drop the selection
			panned.current = true;
			setIsPanning(false);
		}
	};

	const getContent = () => {
		if (pointCount === 0) {
			return (
				<Empty text={props.editor ? 'No plot points yet. Type a name below and press Enter to add the first.' : 'No plot points'} />
			);
		}

		if (showMap) {
			// Until the panel has been measured, the map is shown as it is
			const measured = bodyWidth > 0;
			return (
				<div
					className='plot-zoom-sizer'
					style={measured ? { width: bodyWidth * zoom, height: contentHeight * zoom } : undefined}
				>
					<div
						ref={zoomContent}
						className='plot-zoom-content'
						style={measured ? { width: bodyWidth, transform: `scale(${zoom})` } : undefined}
					>
						<PlotMap
							plot={props.plot}
							selectedPlot={props.selectedPlot}
							summaries={summaries}
							scale={zoom}
							editor={props.editor}
							onSelect={props.onSelect ? select : undefined}
							onOpen={props.onOpen ? open : undefined}
						/>
					</div>
				</div>
			);
		}

		return (
			<PlotOutline
				adventure={props.adventure}
				selectedPlot={editedPlot}
				summaries={summaries}
				results={searching ? results : null}
				editor={props.editor}
				onSelect={props.onSelect ? select : undefined}
			/>
		);
	};

	return (
		<div
			className='plot-graph-panel'
			onClick={() => {
				if (showMap) {
					select(null);
				} else {
					// The outline has no plot on show to fall back to, so picking nothing there means the adventure itself
					open(root);
				}
			}}
			onDoubleClick={() => {
				if (props.editor && showMap) {
					props.editor.onAdd([ '' ]);
				}
			}}
		>
			<div className='header-row' onClick={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()}>
				{
					path.length > 1 ?
						<div className='plot-path'>
							{
								path.slice(0, -1).map(p => (
									<span key={p.id} className='plot-path-step'>
										<Button type='link' size='small' onClick={() => open(p)}>{p.id === root.id ? adventureName : getName(p)}</Button>
										<RightOutlined />
									</span>
								))
							}
						</div>
						: null
				}
				<HeaderText level={1} style={{ margin: '0' }} tags={props.tags}>
					{shown.id === root.id ? adventureName : getName(shown)}
				</HeaderText>
				{
					pointCount > 0 ?
						<div className='plot-toolbar'>
							<Segmented
								options={[
									{ value: 'map', label: 'Map', icon: <PartitionOutlined rotate={90} /> },
									{ value: 'outline', label: 'Outline', icon: <BarsOutlined /> }
								]}
								// What's found is always listed, so there's no choice to make until the search is over
								disabled={searching}
								value={showMap ? 'map' : 'outline'}
								onChange={value => setView(value as 'map' | 'outline')}
							/>
							<Input
								className='plot-find'
								placeholder='Find in adventure'
								allowClear={true}
								suffix={<SearchOutlined />}
								value={searchTerm}
								onChange={e => setSearchTerm(e.target.value)}
							/>
						</div>
						: null
				}
				{
					pointCount > 0 ?
						<div className='plot-totals'>
							<span>{getTotals()}</span>
							{getIssues()}
						</div>
						: null
				}
			</div>
			<div className='plot-body-frame'>
				<div
					ref={body}
					className={isPanning ? 'plot-body panning' : 'plot-body'}
					onPointerDown={startPan}
					onPointerMove={movePan}
					onPointerUp={endPan}
					onPointerCancel={endPan}
					onClickCapture={e => {
						if (panned.current) {
							panned.current = false;
							e.stopPropagation();
						}
					}}
				>
					{getContent()}
				</div>
				{
					showMap && (pointCount > 0) ?
						<div className='plot-zoom-controls' onClick={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()}>
							<Button size='small' type='text' title='Zoom Out' icon={<MinusOutlined />} disabled={zoom <= minZoom} onClick={() => stepZoom('out')} />
							<Button size='small' type='text' className='plot-zoom-level' title='Show at Full Size' onClick={() => changeZoom(1)}>{Math.round(zoom * 100)}%</Button>
							<Button size='small' type='text' title='Zoom In' icon={<PlusOutlined />} disabled={zoom >= maxZoom} onClick={() => stepZoom('in')} />
							<Button size='small' type='text' title='Fit the Whole Map' icon={<CompressOutlined />} onClick={fitZoom} />
						</div>
						: null
				}
			</div>
			{
				props.editor && !searching ?
					<div className='plot-add-row' onClick={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()}>
						{props.editor.notice ? <div className='plot-notice'>{props.editor.notice}</div> : null}
						<Input
							prefix={<PlusOutlined />}
							placeholder={getAddPlaceholder()}
							value={newName}
							onChange={e => setNewName(e.target.value)}
							onPressEnter={() => add(newName.trim() ? [ newName.trim() ] : [])}
							onPaste={pasteNames}
						/>
						<div className='plot-add-hint'>
							Press Enter to add it. Paste a list of names to add them all.
						</div>
					</div>
					: null
			}
		</div>
	);
};

///////////////////////////////////////////////////////////////////////////////

interface PlotPointMetaProps {
	plot: Plot;
	summary: PlotSummary;
	flow: PlotFlow;
	// Given when the plot points inside this one can be shown
	onOpen?: (plot: Plot) => void;
	// On a card, being empty and where it comes in the flow are shown as chips
	inCard?: boolean;
}

// The kinds of content that are only words on the page
const proseKinds: PlotContentKind[] = [ 'text', 'read-aloud', 'director' ];

// What a plot point holds, at a glance
const PlotPointMeta = (props: PlotPointMetaProps) => {
	const getInside = () => {
		const onOpen = props.onOpen;
		const inside = props.summary.inside;
		if (!onOpen || (inside === 0)) {
			return null;
		}

		return (
			<button
				className='plot-inside'
				title='Show the plot points inside this one'
				onClick={e => {
					e.stopPropagation();
					onOpen(props.plot);
				}}
				onDoubleClick={e => e.stopPropagation()}
			>
				<PartitionOutlined rotate={90} />
				{inside} inside
			</button>
		);
	};

	return (
		<div className='plot-meta'>
			{props.flow.startIDs.includes(props.plot.id) ? <span className={props.inCard ? 'plot-tag start chip' : 'plot-tag'}>Start</span> : null}
			{props.flow.endIDs.includes(props.plot.id) ? <span className={props.inCard ? 'plot-tag end chip' : 'plot-tag'}>End</span> : null}
			{
				props.summary.kinds
					// In the outline, prose says nothing a row's own line of text doesn't
					.filter(kind => props.inCard || !proseKinds.includes(kind))
					.map(kind => <PlotContentIcon key={kind} kind={kind} />)
			}
			{
				props.summary.missing > 0 ?
					<WarningOutlined
						className='plot-missing'
						title={props.summary.missing === 1 ? 'Something attached to this can\'t be found' : `${props.summary.missing} things attached to this can't be found`}
					/>
					: null
			}
			{props.summary.empty ? <span className={props.inCard ? 'plot-empty-label chip' : 'plot-empty-label'}>Empty</span> : null}
			{getInside()}
			{
				props.summary.victories > 0 ?
					<span className='plot-victories' title={getCount(props.summary.victories, 'victory')}>
						<TrophyOutlined />
						{props.summary.victories}
					</span>
					: null
			}
		</div>
	);
};

///////////////////////////////////////////////////////////////////////////////

// The kinds of content that set the tone of a plot point, most telling first; a card takes its colour from the first it holds
const leadKinds: PlotContentKind[] = [ 'encounter', 'negotiation', 'montage', 'tactical-map', 'roll', 'adventure' ];

const getLeadKind = (summary: PlotSummary) => leadKinds.find(kind => summary.kinds.includes(kind)) || null;

///////////////////////////////////////////////////////////////////////////////

interface PlotMapProps {
	plot: Plot;
	selectedPlot?: Plot;
	summaries: Summaries;
	// How much the map is zoomed: what the pointer does is worked out on the map as it's laid out, before it's scaled
	scale: number;
	editor?: PlotEditor;
	onSelect?: (plot: Plot | null) => void;
	onOpen?: (plot: Plot) => void;
}

interface LinkLine {
	x1: number;
	y1: number;
	x2: number;
	y2: number;
	targetID: string | null;
}

// One plot, drawn as a flowchart of its points, with any that aren't linked to anything listed underneath
const PlotMap = (props: PlotMapProps) => {
	const container = useRef<HTMLDivElement>(null);
	// A link being drawn from a plot point's handle to another plot point
	const drawing = useRef<{ fromID: string, x: number, y: number, moved: boolean, targetID: string | null } | null>(null);
	const [ linkLine, setLinkLine ] = useState<LinkLine | null>(null);

	const layout = PlotGraphLogic.getLayout(props.plot);
	const flow = AdventureLogic.getFlow(props.plot);

	// With a linked plot point selected, every route through it is picked out and the rest of the map is dimmed
	const routePointID = props.selectedPlot && props.plot.plots.some(p => p.id === props.selectedPlot?.id) && flow.linked && !flow.looseIDs.includes(props.selectedPlot.id) ?
		props.selectedPlot.id
		: null;
	const route: PlotRoute | null = routePointID ? AdventureLogic.getRoute(props.plot, routePointID) : null;
	const isOffRoute = (id: string) => !!route && (id !== routePointID) && !route.upstreamIDs.includes(id) && !route.downstreamIDs.includes(id);
	const isLinkOffRoute = (fromID: string, toID: string) => !!route && !!routePointID && !AdventureLogic.isOnRoute(route, routePointID, fromID, toID);

	const startLink = (e: PointerEvent<HTMLButtonElement>, plot: Plot) => {
		e.stopPropagation();
		e.currentTarget.setPointerCapture(e.pointerId);
		drawing.current = { fromID: plot.id, x: e.clientX, y: e.clientY, moved: false, targetID: null };
	};

	const moveLink = (e: PointerEvent<HTMLButtonElement>) => {
		const current = drawing.current;
		if (!current || !container.current) {
			return;
		}

		// A press that barely moves is a click, not the start of a link
		if (!current.moved && (Math.hypot(e.clientX - current.x, e.clientY - current.y) < 6)) {
			return;
		}
		current.moved = true;

		const under = document.elementFromPoint(e.clientX, e.clientY);
		const box = under ? under.closest('[data-plot-id]') : null;
		const id = box ? box.getAttribute('data-plot-id') : null;
		current.targetID = id && AdventureLogic.canLink(props.plot, current.fromID, id) ? id : null;

		// The line is drawn on the map as it's laid out, so where the pointer is has to be scaled back to that
		const rect = container.current.getBoundingClientRect();
		setLinkLine({
			x1: (current.x - rect.left) / props.scale,
			y1: (current.y - rect.top) / props.scale,
			x2: (e.clientX - rect.left) / props.scale,
			y2: (e.clientY - rect.top) / props.scale,
			targetID: current.targetID
		});
	};

	const endLink = () => {
		const current = drawing.current;
		drawing.current = null;
		setLinkLine(null);

		if (current && props.editor) {
			if (!current.moved) {
				props.editor.onAdd([ '' ], current.fromID);
			} else if (current.targetID) {
				props.editor.onLink(current.fromID, current.targetID);
			}
		}
	};

	const cancelLink = () => {
		drawing.current = null;
		setLinkLine(null);
	};

	const getHandle = (plot: Plot) => {
		const editor = props.editor;
		if (!editor || (plot.id !== props.selectedPlot?.id)) {
			return null;
		}

		return (
			<button
				className='plot-handle'
				title='Click to add a plot point after this one, or drag to another plot point to link to it'
				onPointerDown={e => startLink(e, plot)}
				onPointerMove={moveLink}
				onPointerUp={endLink}
				onPointerCancel={cancelLink}
				onClick={e => {
					e.stopPropagation();
					// A click made with the mouse has been dealt with already, as a press that didn't move
					if (e.detail === 0) {
						editor.onAdd([ '' ], plot.id);
					}
				}}
				onDoubleClick={e => e.stopPropagation()}
			>
				<PlusOutlined />
			</button>
		);
	};

	const getBox = (plot: Plot) => {
		const summary = props.summaries[plot.id];
		const onSelect = props.onSelect;
		const onOpen = props.onOpen;
		const canOpen = onOpen && ((plot.plots.length > 0) || !!props.editor);

		let className = 'plot-box';
		if (plot.id === props.selectedPlot?.id) {
			className += ' selected';
		} else if (onSelect) {
			className += ' selectable';
		}
		if (summary.empty) {
			className += ' unfilled';
		}
		if (linkLine && (linkLine.targetID === plot.id)) {
			className += ' link-target';
		}
		if (isOffRoute(plot.id)) {
			className += ' off-route';
		}

		const lead = getLeadKind(summary);

		return (
			<div
				className={className}
				data-plot-id={plot.id}
				data-lead={lead || undefined}
				onClick={e => {
					e.stopPropagation();
					if (onSelect) {
						onSelect(plot);
					}
				}}
				onDoubleClick={e => {
					e.stopPropagation();
					if (canOpen) {
						onOpen(plot);
					}
				}}
			>
				{lead ? <div className='plot-watermark'><PlotContentIcon kind={lead} /></div> : null}
				<div className='plot-name' title={getName(plot)}>{getName(plot)}</div>
				<PlotPointMeta
					plot={plot}
					summary={summary}
					flow={flow}
					onOpen={onOpen}
					inCard={true}
				/>
			</div>
		);
	};

	const onSelect = props.onSelect;
	const boxes: ReactNode[] = [];
	const handles: ReactNode[] = [];
	const links: ReactNode[] = [];
	const linkLabels: ReactNode[] = [];

	props.plot.plots
		.filter(plot => !!layout.boxes[plot.id])
		.forEach(plot => {
			const position = layout.boxes[plot.id];

			boxes.push(
				<foreignObject
					key={plot.id}
					className='plot-box-container'
					x={position.x + '%'}
					y={position.y}
					width={position.width + '%'}
					height={position.height}
				>
					{getBox(plot)}
				</foreignObject>
			);

			const handle = getHandle(plot);
			if (handle) {
				// The handle sits on the middle of the box's bottom edge. Only an <svg> can be placed by percentage
				// and then have its contents placed by pixels, which is what centring it takes
				handles.push(
					<svg key={plot.id} x={(position.x + (position.width / 2)) + '%'} y={position.y + position.height} overflow='visible'>
						<foreignObject x={-13} y={-13} width={26} height={26}>
							{handle}
						</foreignObject>
					</svg>
				);
			}
		});

	layout.links.forEach(link => {
		const key = `from ${link.fromID} to ${link.toID}`;
		const offRoute = isLinkOffRoute(link.fromID, link.toID);

		// The line is drawn a piece at a time, as a <line> is the only shape that can be placed by percentage
		link.points.slice(1).forEach((point, n) => {
			const previous = link.points[n];
			links.push(
				<line
					key={`${key} line ${n}`}
					className={offRoute ? 'plot-link off-route' : 'plot-link'}
					x1={previous.x + '%'}
					y1={previous.y}
					x2={point.x + '%'}
					y2={point.y}
				/>
			);
		});

		// The link always arrives straight down, so its arrowhead always points straight down
		const end = link.points[link.points.length - 1];
		links.push(
			<svg key={`${key} arrow`} x={end.x + '%'} y={end.y} overflow='visible'>
				<path className={offRoute ? 'plot-arrow off-route' : 'plot-arrow'} d='M -6 -10 L 0 -2 L 6 -10' />
			</svg>
		);

		if (link.label) {
			// The label sits halfway along the first slanting piece of the line, in the space below the box the link
			// leaves, and gets as much width as there is on the narrower side of it
			const [ , start, next ] = link.points;
			const x = (start.x + next.x) / 2;
			const y = (start.y + next.y) / 2;
			const halfWidth = Math.min(x, 100 - x);

			linkLabels.push(
				<foreignObject
					key={`${key} label`}
					className='link-label-container'
					x={(x - halfWidth) + '%'}
					y={y - 12}
					width={(halfWidth * 2) + '%'}
					height={24}
				>
					<div className={offRoute ? 'link-label off-route' : 'link-label'}>
						<span
							className={onSelect ? 'selectable' : undefined}
							title={link.label}
							// The label belongs to the plot point the link leaves, which is where it's changed
							onClick={e => {
								e.stopPropagation();
								const from = props.plot.plots.find(p => p.id === link.fromID);
								if (onSelect && from) {
									onSelect(from);
								}
							}}
							onDoubleClick={e => e.stopPropagation()}
						>
							{link.label}
						</span>
					</div>
				</foreignObject>
			);
		}
	});

	const loose = props.plot.plots.filter(plot => layout.looseIDs.includes(plot.id));

	if (props.plot.plots.length === 0) {
		return (
			<Empty text={props.editor ? 'No plot points in here yet. Type a name below and press Enter to add the first.' : 'No plot points'} />
		);
	}

	return (
		<div ref={container} className='plot-map'>
			{
				boxes.length > 0 ?
					<svg className='plot-container' style={{ height: layout.height + 'px' }}>
						{links}
						{linkLabels}
						{boxes}
						{handles}
					</svg>
					: null
			}
			{
				loose.length > 0 ?
					<div className='plot-loose'>
						{flow.linked ? <div className='plot-loose-label'>Not connected</div> : null}
						<div className='plot-loose-grid'>
							{
								loose.map(plot => (
									<div key={plot.id} className='plot-loose-item'>
										{getBox(plot)}
										{getHandle(plot)}
									</div>
								))
							}
						</div>
					</div>
					: null
			}
			{
				linkLine ?
					<svg className='plot-link-drawing'>
						<line
							className={linkLine.targetID ? 'plot-link drawing valid' : 'plot-link drawing'}
							x1={linkLine.x1}
							y1={linkLine.y1}
							x2={linkLine.x2}
							y2={linkLine.y2}
						/>
					</svg>
					: null
			}
		</div>
	);
};

///////////////////////////////////////////////////////////////////////////////

interface PlotOutlineProps {
	adventure: Adventure;
	selectedPlot?: Plot;
	summaries: Summaries;
	// When something is being looked for, the plot points it was found in; only those are listed, with what holds them
	results: PlotSearchResult[] | null;
	editor?: PlotEditor;
	onSelect?: (plot: Plot | null) => void;
}

interface OutlineRow {
	plot: Plot;
	parent: Plot;
	depth: number;
}

interface OutlineDrop {
	// The row the plot point is being dropped on, and where; with no row, it's going to the end of the adventure
	targetID: string | null;
	where: 'before' | 'after' | 'inside';
	position: PlotPosition;
}

// The whole adventure as a list: every plot point in order, with the points inside it indented beneath it
const PlotOutline = (props: PlotOutlineProps) => {
	// A plot point being dragged by its grip to another place in the list
	const dragging = useRef<{ id: string, x: number, y: number, moved: boolean, drop: OutlineDrop | null } | null>(null);
	const [ drag, setDrag ] = useState<{ id: string, drop: OutlineDrop | null } | null>(null);

	const root = props.adventure.plot;
	const editor = props.results ? undefined : props.editor;

	const rows: OutlineRow[] = [];
	const addRows = (parent: Plot, depth: number) => {
		parent.plots.forEach(plot => {
			rows.push({ plot: plot, parent: parent, depth: depth });
			addRows(plot, depth + 1);
		});
	};
	addRows(root, 0);

	// A plot point that something was found in is listed under the points that hold it, so it's clear where it is
	const foundIDs = (props.results || []).map(r => r.plot.id);
	const shownIDs = (props.results || []).flatMap(r => AdventureLogic.getPath(root, r.plot.id).map(p => p.id));
	const shownRows = props.results ? rows.filter(row => shownIDs.includes(row.plot.id)) : rows;

	const flows: { [plotID: string]: PlotFlow } = {};
	const getFlow = (plot: Plot) => {
		if (!flows[plot.id]) {
			flows[plot.id] = AdventureLogic.getFlow(plot);
		}
		return flows[plot.id];
	};

	const getDrop = (id: string, x: number, y: number): OutlineDrop | null => {
		const under = document.elementFromPoint(x, y);
		if (!under) {
			return null;
		}

		if (under.closest('.outline-end')) {
			const position = { parentID: root.id, index: root.plots.length };
			return AdventureLogic.canMoveInto(root, id, root.id) ? { targetID: null, where: 'after', position: position } : null;
		}

		const row = under.closest('[data-outline-id]');
		const targetID = row ? row.getAttribute('data-outline-id') : null;
		if (!row || !targetID) {
			return null;
		}

		// The top of a row is before it and the bottom is after it; anywhere between is inside it
		const rect = row.getBoundingClientRect();
		const fraction = (y - rect.top) / rect.height;
		const where = fraction < 0.3 ? 'before' : fraction > 0.7 ? 'after' : 'inside';

		const position = AdventureLogic.getDropPosition(root, id, targetID, where);
		return position ? { targetID: targetID, where: where, position: position } : null;
	};

	const startDrag = (e: PointerEvent<HTMLElement>, plot: Plot) => {
		e.stopPropagation();
		e.currentTarget.setPointerCapture(e.pointerId);
		dragging.current = { id: plot.id, x: e.clientX, y: e.clientY, moved: false, drop: null };
	};

	const moveDrag = (e: PointerEvent<HTMLElement>) => {
		const current = dragging.current;
		if (!current) {
			return;
		}

		if (!current.moved && (Math.hypot(e.clientX - current.x, e.clientY - current.y) < 6)) {
			return;
		}
		current.moved = true;

		// Dragging near the top or bottom of the list scrolls it, so a point can be taken further than what's on show
		const scroller = e.currentTarget.closest('.plot-body');
		if (scroller) {
			const rect = scroller.getBoundingClientRect();
			if (e.clientY < rect.top + 60) {
				scroller.scrollTop -= 12;
			} else if (e.clientY > rect.bottom - 60) {
				scroller.scrollTop += 12;
			}
		}

		current.drop = getDrop(current.id, e.clientX, e.clientY);
		setDrag({ id: current.id, drop: current.drop });
	};

	const endDrag = () => {
		const current = dragging.current;
		dragging.current = null;
		setDrag(null);

		if (current && current.drop && editor) {
			editor.onMove(current.id, current.drop.position);
		}
	};

	const cancelDrag = () => {
		dragging.current = null;
		setDrag(null);
	};

	const getDetail = (row: OutlineRow) => {
		const result = (props.results || []).find(r => r.plot.id === row.plot.id);
		if (result && result.context) {
			return result.context;
		}

		const summary = props.summaries[row.plot.id];
		const parts: string[] = [];

		// What happens there: what's attached to it or, failing that, the start of its description.
		// Its text content (plain, read-aloud or a note for the director) is left for when it's opened
		if (summary.elements.length > 0) {
			parts.push(summary.elements.join(', '));
		} else {
			const line = AdventureLogic.getFirstLine(row.plot.description);
			if (line) {
				parts.push(line);
			}
		}

		const targets = row.plot.links
			.map(l => row.parent.plots.find(p => p.id === l.plotID))
			.filter(p => !!p)
			.map(getName);
		if (targets.length > 0) {
			parts.push(`Leads to ${targets.join(', ')}`);
		} else if (getFlow(row.parent).linked && getFlow(row.parent).looseIDs.includes(row.plot.id)) {
			parts.push('Not connected');
		}

		return parts.join(' · ');
	};

	const getMoveButton = (plot: Plot, direction: 'up' | 'down' | 'in' | 'out', title: string, icon: ReactNode) => {
		const position = AdventureLogic.getStep(root, plot.id, direction);

		return (
			<Button
				type='text'
				size='small'
				title={title}
				icon={icon}
				disabled={!position}
				onClick={e => {
					e.stopPropagation();
					if (editor && position) {
						editor.onMove(plot.id, position);
					}
				}}
			/>
		);
	};

	const getRow = (row: OutlineRow) => {
		const onSelect = props.onSelect;
		const selected = row.plot.id === props.selectedPlot?.id;
		const summary = props.summaries[row.plot.id];
		const detail = getDetail(row);

		let className = 'outline-row';
		if (selected) {
			className += ' selected';
		} else if (onSelect) {
			className += ' selectable';
		}
		if (props.results && !foundIDs.includes(row.plot.id)) {
			// It's only listed to show where something else is
			className += ' passed-over';
		}
		if (drag) {
			if (drag.id === row.plot.id) {
				className += ' dragging';
			} else if (drag.drop && (drag.drop.targetID === row.plot.id)) {
				className += ` drop-${drag.drop.where}`;
				if (drag.drop.position.parentID === row.plot.id) {
					// It will go one level further in than the row it's dropped on
					className += ' drop-deeper';
				}
			}
		}

		return (
			<div
				key={row.plot.id}
				className={className}
				// How far in the row starts, which is also where a line showing a drop on it starts
				style={{ '--indent': `${10 + (row.depth * 24)}px` } as CSSProperties}
				data-outline-id={row.plot.id}
				onClick={e => {
					e.stopPropagation();
					if (onSelect) {
						onSelect(row.plot);
					}
				}}
				onDoubleClick={e => e.stopPropagation()}
			>
				{
					editor ?
						<span
							className='outline-grip'
							title='Drag to move this plot point'
							onPointerDown={e => startDrag(e, row.plot)}
							onPointerMove={moveDrag}
							onPointerUp={endDrag}
							onPointerCancel={cancelDrag}
							onClick={e => e.stopPropagation()}
						>
							<HolderOutlined />
						</span>
						: null
				}
				<div className='outline-text'>
					<div className='outline-name' title={getName(row.plot)}>{getName(row.plot)}</div>
					{detail ? <div className='outline-detail' title={detail}>{detail}</div> : null}
				</div>
				<PlotPointMeta plot={row.plot} summary={summary} flow={getFlow(row.parent)} />
				{
					editor && selected ?
						<div className='outline-buttons'>
							{getMoveButton(row.plot, 'up', 'Move Up', <CaretUpOutlined />)}
							{getMoveButton(row.plot, 'down', 'Move Down', <CaretDownOutlined />)}
							{getMoveButton(row.plot, 'out', 'Move Out of the Plot Point It\'s In', <MenuFoldOutlined />)}
							{getMoveButton(row.plot, 'in', 'Move Inside the Plot Point Above', <MenuUnfoldOutlined />)}
						</div>
						: null
				}
			</div>
		);
	};

	if (shownRows.length === 0) {
		return (
			<Empty text={props.results ? 'Nothing in this adventure matches.' : 'No plot points'} />
		);
	}

	return (
		<div className='plot-outline'>
			{shownRows.map(getRow)}
			{editor ? <div className={drag && drag.drop && !drag.drop.targetID ? 'outline-end drop-before' : 'outline-end'} /> : null}
		</div>
	);
};
