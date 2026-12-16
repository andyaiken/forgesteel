import { Element } from '@/models/element';

/**
 * A map of a wider area (a region, a city, a continent) the director has as an image, with places of interest pinned on it.
 * Unlike a tactical map there's no grid: it's for finding your way, not for fights.
 */
export interface RegionMap extends Element {
	// The picture, as a data URL (empty until one is chosen)
	imageData: string;
	pins: RegionMapPin[];
}

export type RegionMapPinKind = 'settlement' | 'city' | 'castle' | 'dungeon' | 'cave' | 'ruin' | 'temple' | 'landmark' | 'camp' | 'danger' | 'treasure' | 'other';

export interface RegionMapPin {
	id: string;
	name: string;
	notes: string;
	kind: RegionMapPinKind;
	// Hex colour, or empty to use the default for the kind
	color: string;
	// Where it is, as a fraction (0 to 1) of the picture's width and height from its top left corner, so it stays put however big the picture is shown
	x: number;
	y: number;
	// Players aren't shown it (until the director reveals it)
	hidden: boolean;
	// What happens there: the plot points, encounters and so on the director can open (or start) from it. Players never see these
	links: RegionMapPinLink[];
}

export type RegionMapPinLinkKind = 'plot-point' | 'encounter' | 'montage' | 'negotiation' | 'tactical-map';

export interface RegionMapPinLink {
	id: string;
	kind: RegionMapPinLinkKind;
	// The ID of the element; for a plot point, the plot point's ID
	contentID: string;
	// Only for a plot point: the adventure it's in
	adventureID?: string;
}
