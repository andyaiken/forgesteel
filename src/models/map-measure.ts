/**
 * What someone is measuring on a shared tactical map: the distance, or the route, from a mini to the square under their pointer.
 * Sent to every screen whenever it changes, exactly as the sender sees it; never saved.
 */
export interface MapMeasure {
	mapID: string;
	miniID: string;
	mode: 'distance' | 'route';
	/** Where the mini is measured from (its top-left square) */
	from: { x: number, y: number };
	/** The square under the pointer, and its level */
	square: { x: number, y: number, z: number };
	/** For a route: the squares the mini's top-left square moves through, starting where it is; null for a distance, or if there's no route */
	path: { x: number, y: number }[] | null;
	/** In squares; null if there's no route */
	distance: number | null;
}

/**
 * A measure as everyone else is shown it: who it's from, and in their colour.
 */
export interface SharedMapMeasure extends MapMeasure {
	/** A player's client ID, or the director's */
	senderID: string;
	/** Who it's from: the hero's name if they're playing one, otherwise the player's name (or 'Director') */
	label: string;
	color: string;
}
