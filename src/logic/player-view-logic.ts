import { Session } from '@/models/session';

export class PlayerViewLogic {
	/**
	 * The parts of a session that the director is sharing with players: the shared tactical map (the only thing that can be shared),
	 * and the encounters its minis belong to.
	 * A session shared before only maps could be (an encounter, say) counts as sharing nothing.
	 *
	 * Send this to other devices rather than the whole session, so players don't receive anything the director hasn't shared.
	 */
	static getSharedSession = (session: Session): Session => {
		const maps = session.tacticalMaps.filter(tm => tm.id === session.playerViewID);
		const id = maps.length > 0 ? session.playerViewID : null;
		const miniEncounterIDs = new Set<string>();
		maps.forEach(map => {
			map.items.forEach(item => {
				if ((item.type === 'mini') && item.content) {
					miniEncounterIDs.add(item.content.encounterID);
				}
			});
		});

		return {
			counters: [],
			encounters: session.encounters.filter(e => miniEncounterIDs.has(e.id)),
			montages: [],
			negotiations: [],
			tacticalMaps: maps,
			playerViewID: id,
			// Campaigns are the director's own; players never get them
			campaigns: []
		};
	};
}
