/**
 * A "look here!" on a shared tactical map or regional map: shown for a few seconds on every screen, then gone. Never saved.
 */
export interface MapPing {
	id: string;
	mapID: string;
	/** On a tactical map, the square; on a regional map, where on the picture, as fractions (0 to 1) of its width and height */
	x: number;
	y: number;
	/** The level it's on (missing, from older apps, shows on every level) */
	z?: number;
	/** Who sent it: the hero's name if they're playing one, otherwise the player's name (or 'Director') */
	label: string;
	/** A colour for the sender, so pings from different people can be told apart */
	color: string;
}
