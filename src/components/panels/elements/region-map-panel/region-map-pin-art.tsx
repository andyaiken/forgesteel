import { RegionMapPin, RegionMapPinKind } from '@/models/region-map';

// A simple line drawing for each kind of place, drawn in a 24 x 24 box
const glyphs: Record<RegionMapPinKind, string> = {
	settlement: 'M4 11 L12 4 L20 11 M6 9.5 V20 H18 V9.5 M10 20 V14 H14 V20',
	city: 'M2 20 H22 M3 20 V11 H8 V20 M8 20 V5 H14 V20 M14 20 V12 H21 V20 M10.5 8 V9 M10.5 12 V13',
	castle: 'M5 20 V9 M19 20 V9 M5 9 H7 V11 H9 V9 H11 V11 H13 V9 H15 V11 H17 V9 H19 M4 20 H20 M10 20 V16 A2 2 0 0 1 14 16 V20',
	dungeon: 'M5 20 V11 A7 7 0 0 1 19 11 V20 Z M9.5 20 V7.5 M14.5 20 V7.5 M5 14 H19',
	cave: 'M2 19 L7 10 L12 6 L17 10 L22 19 Z M8.5 19 Q12 10 15.5 19',
	ruin: 'M3 20 H21 M5 20 V9 M9 20 V13 M15 20 V7 M19 20 V15 M4 8 H11 L9 10 M14 6 H17',
	temple: 'M3 9 L12 4 L21 9 Z M5.5 9 V18 M10 9 V18 M14 9 V18 M18.5 9 V18 M3 20 H21',
	landmark: 'M10 20 L10.5 7 L12 3.5 L13.5 7 L14 20 Z M6 20 H18',
	camp: 'M2.5 20 L12 4.5 L21.5 20 Z M12 20 L9.5 14 H14.5 Z',
	danger: 'M12 3.5 L21.5 20 H2.5 Z M12 9.5 V14.5 M12 17 V17.5',
	treasure: 'M4 10 H20 V19 H4 Z M4 10 Q4 5.5 12 5.5 Q20 5.5 20 10 M4 13 H20 M11 12 H13 V15.5 H11 Z',
	other: 'M12 7 A5 5 0 1 1 11.99 7 Z'
};

export const regionMapPinKinds: { value: RegionMapPinKind, label: string, color: string }[] = [
	{ value: 'settlement', label: 'Village', color: '#b07a35' },
	{ value: 'city', label: 'City', color: '#9c4f1c' },
	{ value: 'castle', label: 'Castle', color: '#6e4f91' },
	{ value: 'dungeon', label: 'Dungeon', color: '#4f4f58' },
	{ value: 'cave', label: 'Cave', color: '#6b5640' },
	{ value: 'ruin', label: 'Ruin', color: '#7d7462' },
	{ value: 'temple', label: 'Temple', color: '#b8932a' },
	{ value: 'landmark', label: 'Landmark', color: '#2b7484' },
	{ value: 'camp', label: 'Camp', color: '#3f7a38' },
	{ value: 'danger', label: 'Danger', color: '#b02e2e' },
	{ value: 'treasure', label: 'Treasure', color: '#c49a1c' },
	{ value: 'other', label: 'Other', color: '#4a6fa5' }
];

export const getRegionMapPinColor = (pin: RegionMapPin) => {
	return pin.color || regionMapPinKinds.find(k => k.value === pin.kind)?.color || '#4a6fa5';
};

export const RegionMapPinGlyph = (props: { kind: RegionMapPinKind, size?: number }) => {
	const size = props.size ?? 16;
	return (
		<svg className='region-map-pin-glyph' width={size} height={size} viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth={2} strokeLinecap='round' strokeLinejoin='round'>
			<path d={glyphs[props.kind] ?? glyphs.other} />
		</svg>
	);
};
