import { Element } from '@/models/element';

export interface TacticalMap extends Element {
	items: MapItem[];
	// Levels the director has added or named; a level also exists wherever there's something other than a mini (missing, for older maps, is none)
	levels?: MapLevel[];
}

export interface MapLevel {
	// Height, in squares
	z: number;
	// Empty to use the default ("Level 3")
	name: string;
	// Players can't look at it, unless one of their minis is on it (missing, for older maps, is not hidden)
	hidden?: boolean;
}

export interface MapBoundaries {
	minX: number;
	maxX: number;
	minY: number;
	maxY: number;
	minZ: number;
	maxZ: number;
}

export interface MapPosition {
	x: number;
	y: number;
	z: number;
}

export interface MapDimensions {
	width: number;
	height: number;
	depth: number;
}

export type MapItem = MapTile | MapWall | MapZone | MapMini | MapFog | MapLight | MapSticker | MapFurniture;

export type MapTexture = 'flagstone' | 'brick' | 'wood' | 'cave' | 'dirt' | 'mud' | 'sand' | 'grass' | 'undergrowth' | 'snow' | 'water' | 'lava' | 'metal'
	| 'cobblestone' | 'marble' | 'ice' | 'grating' | 'gravel' | 'acid' | 'straw' | 'chasm' | 'crops';

export interface MapTile {
	id: string;
	type: 'tile';
	notes: string;
	position: MapPosition;
	dimensions: MapDimensions;
	corners: 'square' | 'rounded' | 'circle';
	// An outline in place of the corners (missing, for most tiles, is the whole rectangle)
	shape?: MapTileShape;
	content:
		{ type: 'texture', texture: MapTexture } |
		{ type: 'color', color: string } |
		{ type: 'image', imageData: string } |
		{ type: 'video', videoData: string } |
		{ type: 'link', url: string, isVideo: boolean };
}

/**
 * The outline of a tile that isn't a plain rectangle, such as a ship's hull.
 * The outline is only how the tile is drawn: the grid still decides everything else. A square is part of the tile
 * (for movement, placing minis and so on) if more than half of it is inside the outline.
 */
export interface MapTileShape {
	// The outline's corners, in order, in (fractional) squares from the tile's top left corner; it closes back to the first point.
	// Each runs to the next in a straight line, unless the next has a control point: then it curves towards that on the way
	// (a quadratic curve, so it never strays outside the triangle the three points make)
	points: { x: number, y: number, control?: { x: number, y: number } }[];
}

export type MapWallTexture = 'masonry' | 'brick' | 'rock' | 'wood' | 'earth' | 'hedge' | 'ice' | 'metal' | 'door' | 'metal-door' | 'window' | 'bars'
	| 'railing' | 'iron-fence' | 'palisade' | 'portcullis' | 'stained-glass' | 'curtain' | 'force-field' | 'fence' | 'battlement';

export interface MapWall {
	id: string;
	type: 'wall';
	notes: string;
	pointA: MapPosition;
	pointB: MapPosition;
	// A curve: the wall bends towards this point on its way from one end to the other (missing, for most walls, is straight).
	// It's only how the wall is drawn: the wall stops movement and sight along the grid edges that step along beside the curve.
	// Only for walls whose ends aren't in line; it's kept within the rectangle the two ends make
	control?: { x: number, y: number };
	texture: MapWallTexture;
	blocksLineOfSight: boolean;
	blocksMovement: boolean;
	isConcealed: boolean;
	// Only how a door or portcullis is drawn: whether it blocks movement or line of sight is set separately
	// (missing, for older maps, is closed)
	drawOpen?: boolean;
	// Only how a window or stained glass is drawn (missing, for older maps, is whole)
	drawBroken?: boolean;
}

export interface MapZone {
	id: string;
	type: 'zone';
	notes: string;
	position: MapPosition;
	dimensions: MapDimensions;
	corners: 'square' | 'rounded' | 'circle';
	color: string;
}

export interface MapMini {
	id: string;
	type: 'mini';
	notes: string;
	position: MapPosition;
	dimensions: MapDimensions;
	content: {
		type: 'hero' | 'monster';
		encounterID: string;
		id: string;
	} | null;
}

export interface MapFog {
	id: string;
	type: 'fog';
	position: MapPosition;
}

export interface MapLight {
	id: string;
	type: 'light';
	notes: string;
	position: MapPosition;
	radius: number;
	color: string;
	// 0 (or missing, for older maps) is steady; 1 is as flickery as it gets
	flicker?: number;
}

export type MapStickerKind = 'blood-splatter' | 'blood-smear' | 'footprints' | 'claw-marks' | 'scorch' | 'cracks' | 'rubble' | 'bones' | 'webbing' | 'roots' | 'mushrooms' | 'sigil' | 'summoning-circle' | 'portal'
	| 'pressure-plate' | 'trapdoor' | 'spikes' | 'oil-slick' | 'puddle' | 'frost' | 'broken-glass' | 'fog' | 'coins' | 'papers' | 'wheel-ruts'
	| 'leaves' | 'flowers' | 'grass-tufts' | 'moss' | 'vines';

export interface MapSticker {
	id: string;
	type: 'sticker';
	notes: string;
	kind: MapStickerKind;
	// Centre of the sticker, in (fractional) grid squares
	position: MapPosition;
	// Width and height in (fractional) grid squares
	size: number;
	// Clockwise, in degrees
	rotation: number;
	// Hex colour, or empty to use the default for the kind
	color: string;
	seed: number;
}

export type MapFurnitureKind = 'altar' | 'barrel' | 'bed' | 'bookshelf' | 'brazier' | 'chair' | 'chest' | 'crate' | 'pillar' | 'pool' | 'rug' | 'statue' | 'table'
	| 'cargo-container' | 'console' | 'cryo-pod' | 'holo-table' | 'machinery' | 'reactor' | 'teleport-pad' | 'turret'
	| 'alchemy-table' | 'boiler' | 'clockwork' | 'crystal' | 'orrery' | 'pipe' | 'tesla-coil' | 'workbench'
	| 'fireplace' | 'grandfather-clock' | 'piano' | 'sofa'
	| 'stairs' | 'ladder' | 'tent' | 'campfire' | 'cart' | 'market-stall' | 'gravestone' | 'coffin' | 'sarcophagus' | 'cage' | 'gallows' | 'throne' | 'banner'
	| 'weapon-rack' | 'bar-counter' | 'well' | 'anvil' | 'cauldron' | 'haystack' | 'mine-cart' | 'tree-stump' | 'mast' | 'cannon' | 'rails' | 'support-beam' | 'ships-wheel' | 'rubble-pile' | 'wreckage' | 'trough' | 'scarecrow' | 'woodpile' | 'fallen-column';

export interface MapFurniture {
	id: string;
	type: 'furniture';
	notes: string;
	kind: MapFurnitureKind;
	position: MapPosition;
	// The footprint on the map, in squares (already accounts for rotation)
	dimensions: MapDimensions;
	// Quarter turns only: 0, 90, 180 or 270
	rotation: number;
	// Hex colour, or empty to use the default for the kind
	color: string;
	seed: number;
	blocksMovement: boolean;
	blocksLineOfSight: boolean;
	// Only for stairs and ladders: the level they lead to (missing, or the furniture's own level, if they lead nowhere)
	toLevel?: number;
}
