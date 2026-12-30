import { Button, Spin } from 'antd';
import { MapBoundaries, TacticalMap } from '@/models/tactical-map';
import { MapScene, MapSceneEvents, SceneCover, SceneLevelBelow, SceneLink, SceneMeasure, SceneMini, ScenePickable, ScenePing, SceneZone } from '@/components/panels/elements/tactical-map-panel/map-scene/map-scene';
import { useEffect, useRef, useState } from 'react';
import { AimOutlined } from '@ant-design/icons';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { LightFromLevel } from '@/logic/tactical-map-logic';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { getMapPaintKey } from '@/components/panels/elements/tactical-map-panel/map-canvas/map-canvas';

import './map-scene-panel.scss';

interface Props extends MapSceneEvents {
	// The level of the map that's being looked at
	map: TacticalMap;
	boundaries: MapBoundaries;
	display: TacticalMapDisplayType;
	otherLights?: LightFromLevel[];
	// The level under it, if there is one to be seen
	below: SceneLevelBelow | null;
	minis: SceneMini[];
	cover: SceneCover;
	pings: ScenePing[];
	zones: SceneZone[];
	links: SceneLink[];
	// The 3D view can't be drawn here, and whoever's looking has asked to go back to the flat map
	onUnavailable: () => void;
	measures: SceneMeasure[];
	// What can be clicked on to select it, in place of the minis (while the map is being edited)
	pickables?: ScenePickable[] | null;
}

// A tactical map as a 3D scene, filling the space it's given
export const MapScenePanel = (props: Props) => {
	const hostRef = useRef<HTMLDivElement>(null);
	const sceneRef = useRef<MapScene | null>(null);
	const [ painted, setPainted ] = useState<boolean>(false);
	const [ failed, setFailed ] = useState<boolean>(false);

	// The scene is made once, so what it calls is whatever was given last
	const eventsRef = useRef<MapSceneEvents>(props);
	eventsRef.current = props;

	useEffect(() => {
		const host = hostRef.current;
		if (!host) {
			return;
		}
		const events: MapSceneEvents = {
			onClickMini: id => eventsRef.current.onClickMini(id),
			onClickItem: id => eventsRef.current.onClickItem(id),
			onDoubleClickMini: id => eventsRef.current.onDoubleClickMini(id),
			onMoveMini: (id, dx, dy, path, free) => eventsRef.current.onMoveMini(id, dx, dy, path, free),
			onClickGround: () => eventsRef.current.onClickGround(),
			onHoverMini: (id, x, y) => eventsRef.current.onHoverMini(id, x, y),
			onHoverSquare: square => eventsRef.current.onHoverSquare(square),
			onPressSquare: (x, y) => eventsRef.current.onPressSquare(x, y),
			onClickLink: level => eventsRef.current.onClickLink(level),
			onTurn: degrees => eventsRef.current.onTurn(degrees)
		};
		// (A device that can't draw 3D says so here)
		let scene: MapScene;
		try {
			scene = new MapScene(host, events);
		} catch (ex) {
			console.error(ex);
			host.replaceChildren();
			setFailed(true);
			return;
		}
		sceneRef.current = scene;
		return () => {
			sceneRef.current = null;
			scene.dispose();
		};
	}, []);

	// The map is only drawn again when what's painted of it has changed (not when a mini moves, say).
	// Painting a big map takes a moment, so it waits a frame for the spinner to show first
	const belowKey = props.below ? getMapPaintKey(props.below.map, props.below.otherLights) + props.below.depth : '';
	const paintKey = getMapPaintKey(props.map, props.otherLights) + JSON.stringify(props.boundaries) + props.display + belowKey;
	const latest = useRef(props);
	latest.current = props;
	useEffect(() => {
		let timer = 0;
		const frame = window.requestAnimationFrame(() => {
			timer = window.setTimeout(() => {
				const p = latest.current;
				sceneRef.current?.setMap(p.map, p.boundaries, p.display, p.otherLights ?? [], p.below);
				setPainted(true);
			}, 0);
		});
		return () => {
			window.cancelAnimationFrame(frame);
			window.clearTimeout(timer);
		};
	}, [ paintKey ]);

	const coverKey = JSON.stringify(props.cover);
	useEffect(() => {
		sceneRef.current?.setCover(latest.current.cover);
	}, [ coverKey ]);

	// (These are placed by the map's corner, so they're set again when the map is)
	const pingsKey = JSON.stringify(props.pings);
	useEffect(() => {
		sceneRef.current?.setPings(latest.current.pings);
	}, [ pingsKey, paintKey ]);

	const zonesKey = JSON.stringify(props.zones);
	useEffect(() => {
		sceneRef.current?.setZones(latest.current.zones);
	}, [ zonesKey, paintKey ]);

	const linksKey = JSON.stringify(props.links);
	useEffect(() => {
		sceneRef.current?.setLinks(latest.current.links);
	}, [ linksKey, paintKey ]);

	const measuresKey = JSON.stringify(props.measures);
	useEffect(() => {
		sceneRef.current?.setMeasures(latest.current.measures);
	}, [ measuresKey, paintKey ]);

	const pickablesKey = JSON.stringify(props.pickables ?? null);
	useEffect(() => {
		sceneRef.current?.setPickables(latest.current.pickables ?? null);
	}, [ pickablesKey, paintKey ]);

	const minisKey = JSON.stringify(props.minis);
	useEffect(() => {
		sceneRef.current?.setMinis(latest.current.minis);
	}, [ minisKey, paintKey ]);

	return (
		<ErrorBoundary>
			<div className='map-scene-panel'>
				<div ref={hostRef} className='map-scene-host' />
				{
					failed ?
						<div className='map-scene-loading map-scene-failed'>
							<div>The 3D view isn't available on this device.</div>
							<Button type='primary' onClick={props.onUnavailable}>Back to top-down</Button>
						</div>
						: null
				}
				{!painted && !failed ? <div className='map-scene-loading'><Spin size='large' /></div> : null}
				{!failed ? <div className='map-scene-hint'>Drag to move around · right-drag to turn · scroll to zoom</div> : null}
				{!failed ? <Button className='map-scene-reset' icon={<AimOutlined />} title='Show the whole map' onClick={() => sceneRef.current?.resetCamera()} /> : null}
			</div>
		</ErrorBoundary>
	);
};
