import { Session } from '@/models/session';

export class PlayerViewLogic {
	/**
	 * The parts of a session that the director is sharing with players: the shared encounter, montage, negotiation, map or counter,
	 * and, for a map, the encounters its minis belong to.
	 *
	 * Send this to other devices rather than the whole session, so players don't receive anything the director hasn't shared.
	 */
	static getSharedSession = (session: Session): Session => {
		const id = session.playerViewID;

		const maps = session.tacticalMaps.filter(tm => tm.id === id);
		const miniEncounterIDs = new Set<string>();
		maps.forEach(map => {
			map.items.forEach(item => {
				if ((item.type === 'mini') && item.content) {
					miniEncounterIDs.add(item.content.encounterID);
				}
			});
		});

		return {
			counters: session.counters.filter(c => c.id === id),
			encounters: session.encounters.filter(e => (e.id === id) || miniEncounterIDs.has(e.id)),
			montages: session.montages.filter(m => m.id === id),
			negotiations: session.negotiations.filter(n => n.id === id),
			tacticalMaps: maps,
			playerViewID: id,
			// Campaigns are the director's own; players never get them
			campaigns: []
		};
	};
}
