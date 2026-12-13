import { Empty } from '@/components/controls/empty/empty';
import { MapPing } from '@/models/map-ping';
import { PanelMode } from '@/enums/panel-mode';
import { Session } from '@/models/session';
import { Sourcebook } from '@/models/sourcebook';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { TacticalMapLogic } from '@/logic/tactical-map-logic';
import { TacticalMapPanel } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';

interface Props {
	session: Session;
	sourcebooks: Sourcebook[];
	// For a connected player: the hero they're playing, whose minis they can move
	heroID?: string | null;
	onMoveMini?: (mapID: string, miniID: string, x: number, y: number, z?: number, path?: { x: number, y: number }[], free?: boolean) => void;
	// Pings showing on the map, and (for a connected player) how to send one
	pings?: MapPing[];
	onPing?: (mapID: string, x: number, y: number, z: number) => void;
	// For a connected player choosing an ability's targets: the minis chosen, and what to do when they click one
	targetIDs?: string[];
	onToggleTarget?: (miniID: string) => void;
	// For a connected player: they clicked a mini (given by the hero or monster it stands for)
	onSelectMini?: (contentID: string) => void;
	// For a connected player: they double-clicked a mini (given by the hero or monster it stands for)
	onOpenMini?: (contentID: string) => void;
}

/**
 * What players see: the tactical map the director is sharing (the only thing that can be shared), read-only.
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
				sourcebooks={props.sourcebooks}
				mode={PanelMode.Full}
				movableMiniIDs={TacticalMapLogic.getMovableMiniIDs(map, props.heroID, session.encounters)}
				onMoveMini={props.onMoveMini ? (miniID, x, y, z, path, free) => props.onMoveMini!(map.id, miniID, x, y, z, path, free) : undefined}
				pings={props.pings}
				onPing={props.onPing ? (x, y, z) => props.onPing!(map.id, x, y, z) : undefined}
				targetIDs={props.targetIDs}
				onToggleTarget={props.onToggleTarget}
				onSelectMini={props.onSelectMini ? mini => mini.content && props.onSelectMini!(mini.content.id) : undefined}
				onOpenMini={props.onOpenMini ? mini => mini.content && props.onOpenMini!(mini.content.id) : undefined}
			/>
		);
	}

	return <Empty text='Your director is not currently sharing a map with you.' />;
};
