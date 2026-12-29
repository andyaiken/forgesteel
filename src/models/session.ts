import { Campaign } from '@/models/campaign';
import { Counter } from '@/models/counter';
import { Encounter } from '@/models/encounter';
import { Hero } from '@/models/hero';
import { Montage } from '@/models/montage';
import { Negotiation } from '@/models/negotiation';
import { RegionMap } from '@/models/region-map';
import { TableItem } from '@/models/table';
import { TacticalMap } from '@/models/tactical-map';

/**
 * A file the director has loaded to show players: an image (a handout, or a picture of a scene) or a small PDF.
 * Files are loaded in as they're needed and kept only while the director's app is open; they are never saved.
 */
export interface SharedFile {
	id: string;
	name: string;
	/** How to show it */
	type: 'image' | 'pdf';
	/** The file itself, as a data URL */
	data: string;
}

export interface Session {
	counters: Counter[];
	encounters: Encounter[];
	montages: Montage[];
	negotiations: Negotiation[];
	tacticalMaps: TacticalMap[];
	regionMaps: RegionMap[];
	/** What's in play: things on the table until they're dealt with (requests, polls, offers and the like) */
	table: TableItem[];
	/** The party's hero tokens, which any hero can spend */
	heroTokens: number;
	/** The tactical map, regional map or file being shown to players (on the second screen, and to connected players), if any */
	playerViewID: string | null;
	/**
	 * Only in what players are sent, never in a saved session: the file being shown, if that's what playerViewID is.
	 * (Files aren't saved, so after the director's app reloads, playerViewID matches no file, and nothing is shown.)
	 */
	file?: SharedFile | null;
	/**
	 * Only in what players are sent, never in a saved session: the heroes from the director's hero list that minis on the
	 * map being shown stand for (those put on it outside any encounter), since players aren't sent the hero list.
	 */
	mapHeroes?: Hero[];
	/**
	 * Only in what players are sent, never in a saved session: the party, shown while the director isn't sharing anything,
	 * since players aren't sent the hero list.
	 */
	party?: SharedParty | null;
	/**
	 * Only in what players are sent, never in a saved session: how the fights they can see, or that the party is in, are going,
	 * for announcing the big moments.
	 */
	fights?: SharedFight[];
	campaigns: Campaign[];
}

/**
 * How a fight is going, in as much as players are told (see FightLogic).
 */
export interface SharedFight {
	/** The encounter's ID */
	id: string;
	/** Which side acts first, once that's been decided */
	initiative: 'heroes' | 'monsters' | null;
	winner: 'heroes' | 'monsters' | null;
	/** Whose turn it is: a hero, or a group on one side or the other, and whether they've already had one this round */
	acting: { id: string, side: 'hero' | 'monsters' | 'allies', name: string, again: boolean } | null;
	/** Whether an undo or a redo made it like this, so that none of it is announced */
	stepped: boolean;
}

/**
 * The party, as players see it while nothing is being shared.
 */
export interface SharedParty {
	/** The party's name (the hero folder), if the director has set one */
	name: string;
	heroes: Hero[];
}
