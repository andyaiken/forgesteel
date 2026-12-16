import { Button, ColorPicker, Divider, Segmented, Select, Space, Upload } from 'antd';
import { CSSProperties, PointerEvent, useEffect, useRef, useState } from 'react';
import { CloseOutlined, EyeInvisibleOutlined, EyeOutlined, PictureOutlined, ZoomInOutlined, ZoomOutOutlined } from '@ant-design/icons';
import { Markdown, MarkdownEditor } from '@/components/controls/markdown/markdown';
import { RegionMap, RegionMapPin, RegionMapPinKind } from '@/models/region-map';
import { RegionMapPinGlyph, getRegionMapPinColor, regionMapPinKinds } from '@/components/panels/elements/region-map-panel/region-map-pin-art';
import { Sourcebook, SourcebookElementKind } from '@/models/sourcebook';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { Element } from '@/models/element';
import { Empty } from '@/components/controls/empty/empty';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { FactoryLogic } from '@/logic/factory-logic';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { MapPing } from '@/models/map-ping';
import { RegionMapPinLinks } from '@/components/panels/elements/region-map-panel/region-map-pin-links';
import { TextInput } from '@/components/controls/text-input/text-input';
import { Toggle } from '@/components/controls/toggle/toggle';
import { UndoButtons } from '@/components/controls/undo-buttons/undo-buttons';
import { Utils } from '@/utils/utils';
import { useUndoHistory } from '@/hooks/use-undo-history';

import './region-map-panel.scss';

// Imported pictures are shrunk to this (on their longest side), to keep what's saved, and sent to players, a sensible size
export const REGION_MAP_MAX_IMAGE_SIZE = 4096;

// How far (in pixels) the pointer can move before a press counts as a drag rather than a click
const DRAG_SLOP = 4;
// How long to hold the map to ping a spot on it
const LONG_PRESS_MS = 500;
const MIN_SCALE = 0.05;
const MAX_SCALE = 8;

/**
 * edit: the director, changing the map (in the library's editor, or in the session, to reveal places as they're found)
 * view: the director, looking at it (in the library)
 * player: what players see: places the director has hidden aren't shown
 */
export type RegionMapDisplay = 'edit' | 'view' | 'player';

interface Props {
	map: RegionMap;
	display: RegionMapDisplay;
	// Where the plot points, encounters and so on that places link to are found (not needed for players, who never see links)
	sourcebooks?: Sourcebook[];
	// Set in the library's editor, where nothing may lead away from the page (as that would lose unsaved changes)
	preview?: boolean;
	onChange?: (map: RegionMap) => void;
	// Starts an encounter, montage, negotiation or tactical map a place links to
	onStart?: (kind: SourcebookElementKind, element: Element) => void;
	// Pings showing on this map, and what to do when someone long-presses a spot to ping it (as fractions of the picture)
	pings?: MapPing[];
	onPing?: (x: number, y: number) => void;
}

interface View {
	x: number;
	y: number;
	scale: number;
}

/**
 * Reads a picture the director has chosen, shrunk to a sensible size, as a data URL.
 */
export const readRegionMapImage = (file: File): Promise<string> => {
	return new Promise(resolve => {
		const reader = new FileReader();
		reader.onload = progress => {
			const content = (progress.target?.result as string) || '';
			Utils.getShrunkImage(content, REGION_MAP_MAX_IMAGE_SIZE).then(resolve);
		};
		reader.readAsDataURL(file);
	});
};

export const RegionMapPanel = (props: Props) => {
	const editing = props.display === 'edit';
	// The map is copied shallowly as it changes, so its (large) picture is shared between versions rather than copied each time
	const history = useUndoHistory<RegionMap>({ ...props.map }, value => props.onChange?.(value), { keyboard: editing });
	// Only the editor changes the map itself; elsewhere, show each new version as it comes (as the director reveals places, say)
	const map = editing ? history.value : props.map;
	const updateMap = (value: RegionMap) => {
		history.set(value);
		props.onChange?.(value);
	};

	const [ adding, setAdding ] = useState<boolean>(false);
	const [ selectedPinID, setSelectedPinID ] = useState<string | null>(null);
	const [ imageSize, setImageSize ] = useState<{ width: number, height: number } | null>(null);
	const [ view, setView ] = useState<View>({ x: 0, y: 0, scale: 1 });
	// While a pin is being dragged: where it is now (as fractions of the picture)
	const [ dragPin, setDragPin ] = useState<{ id: string, x: number, y: number } | null>(null);

	const viewportRef = useRef<HTMLDivElement>(null);
	// The pointers pressed on the map (for panning, and for pinching to zoom on a touch screen)
	const pointersRef = useRef<Map<number, { x: number, y: number }>>(new Map());
	const gestureRef = useRef<{ startX: number, startY: number, moved: boolean, pinch: number | null } | null>(null);
	// Holding the map still pings the spot held (not while adding places, where a press adds one)
	const longPressRef = useRef<number | null>(null);
	const canPing = !!props.onPing && !(editing && adding);
	const cancelLongPress = () => {
		if (longPressRef.current !== null) {
			window.clearTimeout(longPressRef.current);
			longPressRef.current = null;
		}
	};
	useEffect(() => cancelLongPress, []);
	const pinGestureRef = useRef<{ id: string, startX: number, startY: number, moved: boolean } | null>(null);
	// The wheel listener is attached once, so it reads the latest view through a ref
	const viewRef = useRef(view);
	viewRef.current = view;

	const pins = map.pins.filter(p => (props.display !== 'player') || !p.hidden);
	const selectedPin = pins.find(p => p.id === selectedPinID) ?? null;

	const clampScale = (scale: number) => Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));

	const fit = (size = imageSize) => {
		const viewport = viewportRef.current;
		if (!viewport || !size) {
			return;
		}
		const scale = clampScale(Math.min(viewport.clientWidth / size.width, viewport.clientHeight / size.height) * 0.95);
		setView({
			x: (viewport.clientWidth - (size.width * scale)) / 2,
			y: (viewport.clientHeight - (size.height * scale)) / 2,
			scale: scale
		});
	};

	// Zooms by the given factor, keeping the point under (px, py) in the viewport where it is
	const zoomAt = (factor: number, px?: number, py?: number) => {
		const viewport = viewportRef.current;
		const current = viewRef.current;
		const x = px ?? (viewport ? viewport.clientWidth / 2 : 0);
		const y = py ?? (viewport ? viewport.clientHeight / 2 : 0);
		const scale = clampScale(current.scale * factor);
		const ratio = scale / current.scale;
		setView({
			x: x - ((x - current.x) * ratio),
			y: y - ((y - current.y) * ratio),
			scale: scale
		});
	};

	// Moves the view so a pin is in the middle
	const centreOn = (pin: RegionMapPin) => {
		const viewport = viewportRef.current;
		if (!viewport || !imageSize) {
			return;
		}
		const scale = Math.max(view.scale, Math.min(viewport.clientWidth / imageSize.width, viewport.clientHeight / imageSize.height) * 2);
		setView({
			x: (viewport.clientWidth / 2) - (pin.x * imageSize.width * scale),
			y: (viewport.clientHeight / 2) - (pin.y * imageSize.height * scale),
			scale: clampScale(scale)
		});
	};

	// A wheel listener has to be attached by hand, as React's can't stop the page scrolling
	useEffect(() => {
		const viewport = viewportRef.current;
		if (!viewport) {
			return;
		}
		const onWheel = (e: WheelEvent) => {
			// Scrolling a place's details scrolls them, rather than zooming the map
			if ((e.target as HTMLElement).closest('.region-map-pin-details')) {
				return;
			}
			e.preventDefault();
			const rect = viewport.getBoundingClientRect();
			zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
		};
		viewport.addEventListener('wheel', onWheel, { passive: false });
		return () => viewport.removeEventListener('wheel', onWheel);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ !!map.imageData ]);

	// Where a point in the viewport is, as fractions of the picture
	const toFraction = (clientX: number, clientY: number) => {
		const viewport = viewportRef.current;
		if (!viewport || !imageSize) {
			return null;
		}
		const rect = viewport.getBoundingClientRect();
		return {
			x: Math.max(0, Math.min(1, ((clientX - rect.left - view.x) / view.scale) / imageSize.width)),
			y: Math.max(0, Math.min(1, ((clientY - rect.top - view.y) / view.scale) / imageSize.height))
		};
	};

	const setPin = (pin: RegionMapPin) => {
		updateMap({ ...map, pins: map.pins.map(p => p.id === pin.id ? pin : p) });
	};

	const addPin = (x: number, y: number) => {
		const pin = FactoryLogic.createRegionMapPin(x, y);
		updateMap({ ...map, pins: [ ...map.pins, pin ] });
		setSelectedPinID(pin.id);
		setAdding(false);
	};

	const deletePin = (pin: RegionMapPin) => {
		updateMap({ ...map, pins: map.pins.filter(p => p.id !== pin.id) });
		setSelectedPinID(null);
	};

	const setImage = (file: File) => {
		readRegionMapImage(file).then(data => {
			const name = map.name || file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
			updateMap({ ...map, name: name, imageData: data });
		});
		// Don't upload it anywhere
		return false;
	};

	// Panning (and pinching) the map

	const viewportPointerDown = (e: PointerEvent<HTMLDivElement>) => {
		if (e.button !== 0) {
			return;
		}
		e.currentTarget.setPointerCapture(e.pointerId);
		pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (pointersRef.current.size === 1) {
			const gesture = { startX: e.clientX, startY: e.clientY, moved: false, pinch: null };
			gestureRef.current = gesture;
			cancelLongPress();
			const pos = canPing ? toFraction(e.clientX, e.clientY) : null;
			if (pos) {
				longPressRef.current = window.setTimeout(() => {
					longPressRef.current = null;
					// Letting go after a ping isn't a click
					gesture.moved = true;
					props.onPing!(pos.x, pos.y);
				}, LONG_PRESS_MS);
			}
		} else if (gestureRef.current) {
			cancelLongPress();
			const [ a, b ] = Array.from(pointersRef.current.values());
			gestureRef.current.pinch = Math.hypot(a.x - b.x, a.y - b.y);
			gestureRef.current.moved = true;
		}
	};

	const viewportPointerMove = (e: PointerEvent<HTMLDivElement>) => {
		const previous = pointersRef.current.get(e.pointerId);
		const gesture = gestureRef.current;
		if (!previous || !gesture) {
			return;
		}
		pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

		if ((pointersRef.current.size >= 2) && (gesture.pinch !== null)) {
			const [ a, b ] = Array.from(pointersRef.current.values());
			const distance = Math.hypot(a.x - b.x, a.y - b.y);
			const rect = e.currentTarget.getBoundingClientRect();
			zoomAt(distance / gesture.pinch, ((a.x + b.x) / 2) - rect.left, ((a.y + b.y) / 2) - rect.top);
			gesture.pinch = distance;
			return;
		}

		if (!gesture.moved && (Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY) > DRAG_SLOP)) {
			gesture.moved = true;
			cancelLongPress();
		}
		if (gesture.moved) {
			const dx = e.clientX - previous.x;
			const dy = e.clientY - previous.y;
			setView(v => ({ ...v, x: v.x + dx, y: v.y + dy }));
		}
	};

	const viewportPointerUp = (e: PointerEvent<HTMLDivElement>) => {
		cancelLongPress();
		pointersRef.current.delete(e.pointerId);
		const gesture = gestureRef.current;
		if (pointersRef.current.size > 0) {
			if (gesture) {
				gesture.pinch = null;
			}
			return;
		}
		gestureRef.current = null;

		// A click, rather than a drag: add a place there, or let go of the one selected
		if (gesture && !gesture.moved) {
			if (editing && adding) {
				const pos = toFraction(e.clientX, e.clientY);
				if (pos) {
					addPin(pos.x, pos.y);
				}
			} else {
				setSelectedPinID(null);
			}
		}
	};

	// Selecting (and, in the editor, dragging) pins

	const pinPointerDown = (e: PointerEvent<HTMLDivElement>, pin: RegionMapPin) => {
		if (e.button !== 0) {
			return;
		}
		e.stopPropagation();
		e.currentTarget.setPointerCapture(e.pointerId);
		pinGestureRef.current = { id: pin.id, startX: e.clientX, startY: e.clientY, moved: false };
	};

	const pinPointerMove = (e: PointerEvent<HTMLDivElement>) => {
		const gesture = pinGestureRef.current;
		if (!gesture || !editing) {
			return;
		}
		if (!gesture.moved && (Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY) > DRAG_SLOP)) {
			gesture.moved = true;
		}
		if (gesture.moved) {
			const pos = toFraction(e.clientX, e.clientY);
			if (pos) {
				setDragPin({ id: gesture.id, x: pos.x, y: pos.y });
			}
		}
	};

	const pinPointerUp = (e: PointerEvent<HTMLDivElement>) => {
		e.stopPropagation();
		const gesture = pinGestureRef.current;
		pinGestureRef.current = null;
		if (!gesture) {
			return;
		}
		const pin = map.pins.find(p => p.id === gesture.id);
		if (gesture.moved && dragPin && pin) {
			setPin({ ...pin, x: dragPin.x, y: dragPin.y });
			setSelectedPinID(pin.id);
		} else {
			setSelectedPinID(gesture.id === selectedPinID ? null : gesture.id);
		}
		setDragPin(null);
	};

	const getTopToolbar = () => {
		return (
			<div className='region-map-toolbar top-toolbar'>
				{
					editing ?
						<>
							<UndoButtons history={history} />
							<Divider orientation='vertical' />
							<TextInput
								style={{ width: '200px', flexShrink: 0 }}
								placeholder='Name'
								allowClear={true}
								value={map.name}
								onChange={value => updateMap({ ...map, name: value })}
							/>
							<Upload accept='.png,.webp,.jpg,.jpeg,.svg,.gif' showUploadList={false} beforeUpload={setImage}>
								<Button icon={<PictureOutlined />}>{map.imageData ? 'Change picture' : 'Choose picture'}</Button>
							</Upload>
							<Divider orientation='vertical' />
							<Segmented
								disabled={!map.imageData}
								options={[
									{ value: 'select', label: 'Select' },
									{ value: 'add', label: 'Add place' }
								]}
								value={adding ? 'add' : 'select'}
								onChange={value => setAdding(value === 'add')}
							/>
							<Divider orientation='vertical' />
						</>
						: null
				}
				<Select
					style={{ width: '200px', flexShrink: 0 }}
					placeholder='Find a place'
					disabled={pins.length === 0}
					showSearch={{ optionFilterProp: 'label' }}
					options={pins.map(p => ({ value: p.id, label: p.name || 'Unnamed place' })).sort((a, b) => a.label.localeCompare(b.label))}
					optionRender={option => <div className='ds-text'>{option.data.label}</div>}
					value={null}
					onChange={id => {
						const pin = pins.find(p => p.id === id);
						if (pin) {
							setSelectedPinID(pin.id);
							centreOn(pin);
						}
					}}
				/>
				<Space size={0} style={{ marginLeft: 'auto' }}>
					<Button type='text' icon={<ZoomOutOutlined />} title='Zoom out' disabled={!imageSize} onClick={() => zoomAt(1 / 1.4)} />
					<Button type='text' disabled={!imageSize} onClick={() => fit()}>Fit</Button>
					<Button type='text' icon={<ZoomInOutlined />} title='Zoom in' disabled={!imageSize} onClick={() => zoomAt(1.4)} />
				</Space>
			</div>
		);
	};

	const getPinDetails = () => {
		if (!selectedPin) {
			return null;
		}

		const kindLabel = regionMapPinKinds.find(k => k.value === selectedPin.kind)?.label ?? '';

		if (!editing) {
			return (
				<div className='region-map-pin-details' onPointerDown={e => e.stopPropagation()}>
					<div className='region-map-pin-details-header'>
						<HeaderText level={2}>{selectedPin.name || 'Unnamed place'}</HeaderText>
						<Button type='text' icon={<CloseOutlined />} onClick={() => setSelectedPinID(null)} />
					</div>
					<div className='ds-text dimmed-text'>
						{kindLabel}
						{selectedPin.hidden ? ' · hidden from players' : ''}
					</div>
					{selectedPin.notes ? <Markdown text={selectedPin.notes} /> : null}
					{
						props.display === 'view' ?
							<RegionMapPinLinks
								links={selectedPin.links}
								editing={false}
								sourcebooks={props.sourcebooks ?? []}
								onChange={() => null}
								preview={props.preview}
								onStart={props.onStart}
							/>
							: null
					}
				</div>
			);
		}

		return (
			<div className='region-map-pin-details' onPointerDown={e => e.stopPropagation()}>
				<div className='region-map-pin-details-header'>
					<TextInput
						key={selectedPin.id}
						autoFocus={!selectedPin.name}
						placeholder='Name'
						allowClear={true}
						value={selectedPin.name}
						onChange={value => setPin({ ...selectedPin, name: value })}
					/>
					<Button type='text' icon={<CloseOutlined />} onClick={() => setSelectedPinID(null)} />
				</div>
				<Space.Compact block={true}>
					<Select
						style={{ flex: '1 1 0' }}
						// Alphabetical, with Other last
						options={regionMapPinKinds.map(k => ({ value: k.value, label: k.label })).sort((a, b) => Number(a.value === 'other') - Number(b.value === 'other') || a.label.localeCompare(b.label))}
						optionRender={option => (
							<div className='ds-text region-map-kind-option'>
								<RegionMapPinGlyph kind={option.data.value as RegionMapPinKind} />
								{option.data.label}
							</div>
						)}
						value={selectedPin.kind}
						onChange={kind => setPin({ ...selectedPin, kind: kind })}
					/>
					<ColorPicker
						format='hex'
						value={getRegionMapPinColor(selectedPin)}
						onChange={c => setPin({ ...selectedPin, color: c.toHexString() })}
					/>
				</Space.Compact>
				<Toggle
					label={selectedPin.hidden ? <span><EyeInvisibleOutlined /> Hidden from players</span> : <span><EyeOutlined /> Shown to players</span>}
					value={!selectedPin.hidden}
					onChange={value => setPin({ ...selectedPin, hidden: !value })}
				/>
				<MarkdownEditor
					key={selectedPin.id}
					placeholder='Notes'
					value={selectedPin.notes}
					onChange={value => setPin({ ...selectedPin, notes: value })}
				/>
				<RegionMapPinLinks
					key={'links-' + selectedPin.id}
					links={selectedPin.links}
					editing={true}
					sourcebooks={props.sourcebooks ?? []}
					onChange={links => setPin({ ...selectedPin, links: links })}
					preview={props.preview}
					onStart={props.onStart}
				/>
				<DangerButton mode='block' label='Remove this place' onConfirm={() => deletePin(selectedPin)} />
			</div>
		);
	};

	const getPins = () => {
		if (!imageSize) {
			return null;
		}

		return pins.map(pin => {
			const pos = dragPin && (dragPin.id === pin.id) ? dragPin : pin;
			const className = [
				'region-map-pin',
				pin.hidden ? 'hidden' : '',
				pin.id === selectedPinID ? 'selected' : '',
				editing ? 'movable' : ''
			].filter(c => !!c).join(' ');

			return (
				<div
					key={pin.id}
					className={className}
					style={{
						'left': (pos.x * imageSize.width * view.scale) + view.x,
						'top': (pos.y * imageSize.height * view.scale) + view.y,
						'--pin-color': getRegionMapPinColor(pin)
					} as CSSProperties}
					title={pin.name || undefined}
					onPointerDown={e => pinPointerDown(e, pin)}
					onPointerMove={pinPointerMove}
					onPointerUp={pinPointerUp}
					onPointerCancel={() => {
						pinGestureRef.current = null;
						setDragPin(null);
					}}
				>
					<div className='region-map-pin-marker'>
						<RegionMapPinGlyph kind={pin.kind} />
					</div>
					{pin.name ? <div className='region-map-pin-label'>{pin.name}</div> : null}
				</div>
			);
		});
	};

	const getPings = () => {
		if (!imageSize) {
			return null;
		}

		return (props.pings ?? [])
			.filter(ping => ping.mapID === map.id)
			.map(ping => (
				<div
					key={ping.id}
					className='region-map-ping'
					style={{
						'left': (ping.x * imageSize.width * view.scale) + view.x,
						'top': (ping.y * imageSize.height * view.scale) + view.y,
						'--ping-color': ping.color
					} as CSSProperties}
				>
					<div className='region-map-ping-ring' />
					<div className='region-map-ping-ring later' />
					<div className='region-map-ping-label'>{ping.label}</div>
				</div>
			));
	};

	const getContent = () => {
		if (!map.imageData) {
			if (editing) {
				return (
					<div className='region-map-empty'>
						<div className='ds-text'>Choose a picture of the region: a map from a published setting, one you've drawn, or one from a map-making tool. You can then pin places of interest on it.</div>
						<Upload accept='.png,.webp,.jpg,.jpeg,.svg,.gif' showUploadList={false} beforeUpload={setImage}>
							<Button type='primary' icon={<PictureOutlined />}>Choose picture</Button>
						</Upload>
					</div>
				);
			}

			return <Empty text='This map has no picture yet.' />;
		}

		const className = [ 'region-map-viewport', editing && adding ? 'adding' : '' ].filter(c => !!c).join(' ');

		return (
			<div
				ref={viewportRef}
				className={className}
				onPointerDown={viewportPointerDown}
				onPointerMove={viewportPointerMove}
				onPointerUp={viewportPointerUp}
				// A long press would otherwise open the browser's menu on a phone
				onContextMenu={e => canPing && e.preventDefault()}
				onPointerCancel={e => {
					cancelLongPress();
					pointersRef.current.delete(e.pointerId);
					gestureRef.current = null;
				}}
			>
				<img
					className='region-map-image'
					src={map.imageData}
					alt={map.name}
					draggable={false}
					style={imageSize ? { transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`, visibility: 'visible' } : { visibility: 'hidden' }}
					onLoad={e => {
						const img = e.currentTarget;
						const size = { width: img.naturalWidth || 1000, height: img.naturalHeight || 1000 };
						setImageSize(size);
						fit(size);
					}}
				/>
				{getPins()}
				{getPings()}
				{getPinDetails()}
			</div>
		);
	};

	return (
		<ErrorBoundary>
			<div className={'region-map-panel ' + props.display}>
				{getTopToolbar()}
				{getContent()}
				{
					editing && adding ?
						<div className='region-map-toolbar bottom-toolbar'>
							<div className='ds-text'>Click on the map to add a place there.</div>
						</div>
						: null
				}
			</div>
		</ErrorBoundary>
	);
};
