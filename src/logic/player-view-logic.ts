import { Session, SharedFight, SharedFile, SharedParty } from '@/models/session';
import { FightLogic } from '@/logic/fight-logic';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { TacticalMapLogic } from '@/logic/tactical-map-logic';

export class PlayerViewLogic {
	/**
	 * The parts of a session that the director is sharing with players: the shared tactical map and the encounters its minis belong to,
	 * the shared regional map (without the places the director has hidden), or the shared file (an image or PDF). Only maps and files can be shared;
	 * a session shared before that (an encounter, say) counts as sharing nothing.
	 *
	 * Send this to other devices rather than the whole session, so players don't receive anything the director hasn't shared.
	 *
	 * @param files the files the director has loaded (which aren't part of the saved session)
	 * @param party the party, shown while nothing else is (see getParty)
	 */
	static getSharedSession = (session: Session, files: SharedFile[] = [], heroes: Hero[] = [], party: SharedParty | null = null): Session => {
		const maps = session.tacticalMaps.filter(tm => tm.id === session.playerViewID);
		const regionMaps = (session.regionMaps ?? [])
			.filter(rm => rm.id === session.playerViewID)
			// Players aren't sent the places they haven't found yet, or what the director has linked to places
			.map(rm => ({ ...rm, pins: rm.pins.filter(p => !p.hidden).map(p => ({ ...p, links: [] })) }));
		const file = PlayerViewLogic.getShownFile(session, files);
		const id = (maps.length > 0) || (regionMaps.length > 0) || file ? session.playerViewID : null;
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
			regionMaps: regionMaps,
			// Each player is sent the table on its own, with only what they can see
			table: [],
			heroTokens: 0,
			playerViewID: id,
			file: file,
			mapHeroes: PlayerViewLogic.getMapHeroes(session, heroes),
			party: id ? null : party,
			fights: PlayerViewLogic.getFights(session, id ? null : party),
			// Campaigns are the director's own; players never get them
			campaigns: []
		};
	};

	/**
	 * The session with the file being shown (if any) added, for a second screen in the director's own browser,
	 * which is sent the whole session.
	 *
	 * @param files the files the director has loaded (which aren't part of the saved session)
	 * @param party the party, shown while nothing else is (see getParty)
	 */
	static withShownFile = (session: Session, files: SharedFile[], heroes: Hero[] = [], party: SharedParty | null = null): Session => {
		const file = PlayerViewLogic.getShownFile(session, files);
		const showing = !!file
			|| session.tacticalMaps.some(tm => tm.id === session.playerViewID)
			|| (session.regionMaps ?? []).some(rm => rm.id === session.playerViewID);
		return {
			...session,
			file: file,
			mapHeroes: PlayerViewLogic.getMapHeroes(session, heroes),
			party: showing ? null : party,
			fights: PlayerViewLogic.getFights(session, showing ? null : party)
		};
	};

	/**
	 * The party, for players to see while nothing is being shared: while hosting a campaign, the heroes players have claimed;
	 * otherwise the active heroes in the party's folder, or every active hero if no party has been set.
	 *
	 * @param party the party's name (its hero folder): the campaign's party while hosting, otherwise the director's
	 * @param claimedHeroes while hosting a campaign, the heroes players have claimed (null when not hosting)
	 */
	static getParty = (heroes: Hero[], party: string, claimedHeroes: Hero[] | null = null): SharedParty => {
		if (claimedHeroes) {
			return { name: party, heroes: claimedHeroes };
		}

		return {
			name: party,
			heroes: party !== '' ? HeroLogic.getPartyHeroes(heroes, party) : heroes.filter(h => h.isActive)
		};
	};

	/**
	 * How the fights players can follow are going: those with minis on the map being shown, or while the party is shown, those the party is in.
	 */
	static getFights = (session: Session, party: SharedParty | null): SharedFight[] => {
		const map = session.tacticalMaps.find(tm => tm.id === session.playerViewID);
		const onMap = new Set((map?.items ?? []).map(item => (item.type === 'mini') && item.content ? item.content.encounterID : null));
		return session.encounters
			.filter(e => onMap.has(e.id) || (!!party && e.heroes.some(h => party.heroes.some(p => p.id === h.id))))
			.map(FightLogic.getFight);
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
