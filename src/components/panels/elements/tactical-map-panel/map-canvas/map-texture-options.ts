import { MapTexture, MapWallTexture } from '@/models/tactical-map';

// The floor and wall textures a director can pick from, in the order they are listed

export const floorTextures: { value: MapTexture, label: string }[] = [
	{ value: 'acid', label: 'Acid' },
	{ value: 'brick', label: 'Brickwork' },
	{ value: 'cave', label: 'Cave floor' },
	{ value: 'chasm', label: 'Chasm' },
	{ value: 'cobblestone', label: 'Cobblestones' },
	{ value: 'crops', label: 'Crops' },
	{ value: 'dirt', label: 'Dirt' },
	{ value: 'flagstone', label: 'Flagstones' },
	{ value: 'wood', label: 'Floorboards' },
	{ value: 'grass', label: 'Grass' },
	{ value: 'grating', label: 'Grating' },
	{ value: 'gravel', label: 'Gravel' },
	{ value: 'ice', label: 'Ice' },
	{ value: 'lava', label: 'Lava' },
	{ value: 'marble', label: 'Marble' },
	{ value: 'metal', label: 'Metal deck' },
	{ value: 'mud', label: 'Mud' },
	{ value: 'sand', label: 'Sand' },
	{ value: 'snow', label: 'Snow' },
	{ value: 'straw', label: 'Straw' },
	{ value: 'undergrowth', label: 'Undergrowth' },
	{ value: 'water', label: 'Water' }
];

export const wallTextures: { value: MapWallTexture, label: string }[] = [
	{ value: 'bars', label: 'Bars' },
	{ value: 'battlement', label: 'Battlement' },
	{ value: 'brick', label: 'Brickwork' },
	{ value: 'curtain', label: 'Curtain' },
	{ value: 'metal-door', label: 'Door (metal)' },
	{ value: 'door', label: 'Door (wood)' },
	{ value: 'earth', label: 'Earth bank' },
	{ value: 'fence', label: 'Fence' },
	{ value: 'force-field', label: 'Force field' },
	{ value: 'hedge', label: 'Hedge' },
	{ value: 'ice', label: 'Ice' },
	{ value: 'iron-fence', label: 'Iron fence' },
	{ value: 'masonry', label: 'Masonry' },
	{ value: 'metal', label: 'Metal bulkhead' },
	{ value: 'palisade', label: 'Palisade' },
	{ value: 'portcullis', label: 'Portcullis' },
	{ value: 'railing', label: 'Railing' },
	{ value: 'rock', label: 'Rock' },
	{ value: 'stained-glass', label: 'Stained glass' },
	{ value: 'wood', label: 'Timber' },
	{ value: 'window', label: 'Window' }
];
