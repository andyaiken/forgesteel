export interface MapLightPreset {
	id: string;
	label: string;
	radius: number;
	color: string;
	flicker: number;
}

export const mapLightPresets: MapLightPreset[] = [
	{ id: 'brazier', label: 'Brazier', radius: 8, color: 'FF7A30', flicker: 0.5 },
	{ id: 'candle', label: 'Candle', radius: 2, color: 'FFD070', flicker: 0.6 },
	{ id: 'magical', label: 'Magical', radius: 6, color: '5AA0FF', flicker: 0 },
	{ id: 'sickly', label: 'Sickly', radius: 5, color: '8CD040', flicker: 0 },
	{ id: 'torch', label: 'Torch', radius: 6, color: 'FFA040', flicker: 0.5 }
];
