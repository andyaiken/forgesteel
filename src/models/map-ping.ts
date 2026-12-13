/**
 * A "look here!" on a shared tactical map: shown for a few seconds on every screen, then gone. Never saved.
 */
export interface MapPing {
	id: string;
	mapID: string;
	x: number;
	y: number;
	/** Who sent it: the hero's name if they're playing one, otherwise the player's name (or 'Director') */
	label: string;
	/** A colour for the sender, so pings from different people can be told apart */
	color: string;
}
