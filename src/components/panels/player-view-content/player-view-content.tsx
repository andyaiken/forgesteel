import { MapMeasure, SharedMapMeasure } from '@/models/map-measure';
import { Session, SharedFile } from '@/models/session';
import { useEffect, useState } from 'react';
import { Empty } from '@/components/controls/empty/empty';
import { MapPing } from '@/models/map-ping';
import { PanelMode } from '@/enums/panel-mode';
import { PlayerParty } from '@/components/panels/player-party/player-party';
import { RegionMapPanel } from '@/components/panels/elements/region-map-panel/region-map-panel';
import { Sourcebook } from '@/models/sourcebook';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { TacticalMapLogic } from '@/logic/tactical-map-logic';
import { TacticalMapPanel } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';
import { Utils } from '@/utils/utils';

import './player-view-content.scss';

interface Props {
	session: Session;
	sourcebooks: Sourcebook[];
	// For a connected player: the hero they're playing, whose minis they can move
	heroID?: string | null;
	onMoveMini?: (mapID: string, miniID: string, x: number, y: number, z?: number, path?: { x: number, y: number }[], free?: boolean) => void;
	// Pings showing on the map, and (for a connected player) how to send one
	pings?: MapPing[];
	// (z is the level on a tactical map; a regional map has no levels)
	onPing?: (mapID: string, x: number, y: number, z?: number) => void;
	// What other people are measuring on the map, and (for a connected player) how to share what they're measuring
	measures?: SharedMapMeasure[];
	onMeasure?: (measure: MapMeasure | null) => void;
	// For a connected player choosing an ability's targets: the minis chosen, and what to do when they click one
	targetIDs?: string[];
	onToggleTarget?: (miniID: string) => void;
	// For a connected player: they clicked a mini (given by the hero or monster it stands for)
	onSelectMini?: (contentID: string) => void;
	// For a connected player: they double-clicked a mini (given by the hero or monster it stands for)
	onOpenMini?: (contentID: string) => void;
}

/**
 * What players see: the tactical map, regional map or file (an image or PDF) the director is sharing, read-only;
 * or, while they're not sharing anything, the party.
 */
export const PlayerViewContent = (props: Props) => {
	const session = props.session;

	const map = session.tacticalMaps.find(tm => tm.id === session.playerViewID);
	if (map) {
		// The map panel takes in each new version of the map itself, keeping its zoom; it only starts again for a different map
		return (
			<TacticalMapPanel
				key={map.id}
				map={map}
				display={TacticalMapDisplayType.Player}
				encounters={session.encounters}
				heroes={session.mapHeroes}
				sourcebooks={props.sourcebooks}
				mode={PanelMode.Full}
				movableMiniIDs={TacticalMapLogic.getMovableMiniIDs(map, props.heroID, session.encounters)}
				onMoveMini={props.onMoveMini ? (miniID, x, y, z, path, free) => props.onMoveMini!(map.id, miniID, x, y, z, path, free) : undefined}
				pings={props.pings}
				onPing={props.onPing ? (x, y, z) => props.onPing!(map.id, x, y, z) : undefined}
				measures={props.measures}
				onMeasure={props.onMeasure}
				targetIDs={props.targetIDs}
				onToggleTarget={props.onToggleTarget}
				onSelectMini={props.onSelectMini ? mini => mini.content && props.onSelectMini!(mini.content.id) : undefined}
				onOpenMini={props.onOpenMini ? mini => mini.content && props.onOpenMini!(mini.content.id) : undefined}
			/>
		);
	}

	const regionMap = (session.regionMaps ?? []).find(rm => rm.id === session.playerViewID);
	if (regionMap) {
		return (
			<div className='player-view-region-map'>
				<RegionMapPanel
					key={regionMap.id}
					map={regionMap}
					display='player'
					pings={props.pings}
					onPing={props.onPing ? (x, y) => props.onPing!(regionMap.id, x, y) : undefined}
				/>
			</div>
		);
	}

	const file = session.file;
	if (file && (file.id === session.playerViewID)) {
		return <SharedFileView key={file.id} file={file} />;
	}

	// The party, or just its name if it has no heroes yet (while hosting, before anyone has claimed one)
	if (session.party && ((session.party.heroes.length > 0) || (session.party.name !== ''))) {
		return <PlayerParty party={session.party} />;
	}

	return <Empty text='Your director is not currently sharing anything with you.' />;
};

/**
 * A shared image, fitted to the space; or a shared PDF, in the browser's own PDF viewer.
 */
const SharedFileView = (props: { file: SharedFile }) => {
	const [ url, setUrl ] = useState<string | null>(null);

	// Browsers won't show a PDF from a data URL in a frame, so show it from a blob URL instead
	useEffect(() => {
		if (props.file.type !== 'pdf') {
			return;
		}
		const objectUrl = URL.createObjectURL(Utils.dataUrlToBlob(props.file.data));
		setUrl(objectUrl);
		return () => URL.revokeObjectURL(objectUrl);
	}, [ props.file ]);

	if (props.file.type === 'pdf') {
		return (
			<div className='player-view-file pdf'>
				{url ? <iframe src={url} title={props.file.name} /> : null}
			</div>
		);
	}

	return (
		<div className='player-view-file image'>
			<img src={props.file.data} alt={props.file.name} />
		</div>
	);
};
