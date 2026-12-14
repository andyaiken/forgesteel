import { Session, SharedFile } from '@/models/session';
import { Hero } from '@/models/hero';
import { TacticalMapLogic } from '@/logic/tactical-map-logic';

export class PlayerViewLogic {
	/**
	 * The parts of a session that the director is sharing with players: the shared tactical map and the encounters its minis belong to,
	 * or the shared file (an image or PDF). Only maps and files can be shared;
	 * a session shared before that (an encounter, say) counts as sharing nothing.
	 *
	 * Send this to other devices rather than the whole session, so players don't receive anything the director hasn't shared.
	 *
	 * @param files the files the director has loaded (which aren't part of the saved session)
	 */
	static getSharedSession = (session: Session, files: SharedFile[] = [], heroes: Hero[] = []): Session => {
		const maps = session.tacticalMaps.filter(tm => tm.id === session.playerViewID);
		const file = PlayerViewLogic.getShownFile(session, files);
		const id = (maps.length > 0) || file ? session.playerViewID : null;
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
			file: file,
			mapHeroes: PlayerViewLogic.getMapHeroes(session, heroes),
			// Campaigns are the director's own; players never get them
			campaigns: []
		};
	};

	/**
	 * The session with the file being shown (if any) added, for a second screen in the director's own browser,
	 * which is sent the whole session.
	 *
	 * @param files the files the director has loaded (which aren't part of the saved session)
	 */
	static withShownFile = (session: Session, files: SharedFile[], heroes: Hero[] = []): Session => {
		return {
			...session,
			file: PlayerViewLogic.getShownFile(session, files),
			mapHeroes: PlayerViewLogic.getMapHeroes(session, heroes)
		};
	};

	/**
	 * The heroes from the hero list that minis on the map being shown stand for, if a map is being shown.
	 */
	static getMapHeroes = (session: Session, heroes: Hero[]): Hero[] => {
		const map = session.tacticalMaps.find(tm => tm.id === session.playerViewID);
		return map ? TacticalMapLogic.getListHeroes(map, session.encounters, heroes) : [];
	};

	/**
	 * The file the director is showing players, if they're showing one of the files they've loaded.
	 */
	static getShownFile = (session: Session, files: SharedFile[]): SharedFile | null => {
		return files.find(f => f.id === session.playerViewID) ?? null;
	};
}
