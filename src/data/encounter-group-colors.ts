export interface EncounterGroupColor {
	key: string;
	name: string;
	value: string;
}

// Mid-tone colours that read on both the light and dark themes, and match common mini bases and token rings
export const EncounterGroupColors: EncounterGroupColor[] = [
	{ key: 'red', name: 'Red', value: '#d0453b' },
	{ key: 'orange', name: 'Orange', value: '#e07b2a' },
	{ key: 'yellow', name: 'Yellow', value: '#d4a017' },
	{ key: 'green', name: 'Green', value: '#3f9c5a' },
	{ key: 'teal', name: 'Teal', value: '#2a9d9a' },
	{ key: 'blue', name: 'Blue', value: '#3d7bd9' },
	{ key: 'purple', name: 'Purple', value: '#8e5bd6' },
	{ key: 'pink', name: 'Pink', value: '#d6589a' }
];

export const getEncounterGroupColor = (key: string | undefined) => {
	return EncounterGroupColors.find(c => c.key === key) || null;
};
