import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { RegionMapLogic } from '@/logic/region-map-logic';
import { RegionMapPinLink } from '@/models/region-map';

const createSourcebook = () => {
	const adventure = FactoryLogic.createAdventure();
	adventure.name = 'The Shattered Isles';
	const village = FactoryLogic.createAdventurePlot('Saltmarch');
	const harbour = FactoryLogic.createAdventurePlot('The Harbour');
	village.plots.push(harbour);
	adventure.plot.plots.push(village);

	const encounter = FactoryLogic.createEncounter();
	encounter.name = 'Goblin Ambush';

	const sourcebook = FactoryLogic.createSourcebook();
	sourcebook.adventures.push(adventure);
	sourcebook.encounters.push(encounter);

	return { sourcebook, adventure, village, harbour, encounter };
};

const link = (data: Omit<RegionMapPinLink, 'id'>): RegionMapPinLink => ({ id: 'link', ...data });

describe('RegionMapLogic.getLinkTarget', () => {
	test('finds a plot point at any depth, named with its adventure', () => {
		const { sourcebook, adventure, harbour } = createSourcebook();
		const target = RegionMapLogic.getLinkTarget(link({ kind: 'plot-point', contentID: harbour.id, adventureID: adventure.id }), [ sourcebook ]);
		expect(target?.kind).toBe('plot-point');
		expect(target?.name).toBe('The Shattered Isles › The Harbour');
	});

	test('names an adventure\'s whole plot after the adventure', () => {
		const { sourcebook, adventure } = createSourcebook();
		const target = RegionMapLogic.getLinkTarget(link({ kind: 'plot-point', contentID: adventure.plot.id, adventureID: adventure.id }), [ sourcebook ]);
		expect(target?.name).toBe('The Shattered Isles');
	});

	test('finds an element of the right kind only', () => {
		const { sourcebook, encounter } = createSourcebook();
		expect(RegionMapLogic.getLinkTarget(link({ kind: 'encounter', contentID: encounter.id }), [ sourcebook ])?.name).toBe('Goblin Ambush');
		expect(RegionMapLogic.getLinkTarget(link({ kind: 'montage', contentID: encounter.id }), [ sourcebook ])).toBeNull();
	});

	test('finds nothing for something that has gone', () => {
		const { sourcebook, adventure, harbour } = createSourcebook();
		expect(RegionMapLogic.getLinkTarget(link({ kind: 'encounter', contentID: 'gone' }), [ sourcebook ])).toBeNull();
		expect(RegionMapLogic.getLinkTarget(link({ kind: 'plot-point', contentID: harbour.id, adventureID: 'gone' }), [ sourcebook ])).toBeNull();
		expect(RegionMapLogic.getLinkTarget(link({ kind: 'plot-point', contentID: 'gone', adventureID: adventure.id }), [ sourcebook ])).toBeNull();
	});
});

describe('RegionMapLogic.getLinkOptions', () => {
	test('lists every plot point of every adventure, with its adventure', () => {
		const { sourcebook, adventure } = createSourcebook();
		const options = RegionMapLogic.getLinkOptions('plot-point', [ sourcebook ]);
		expect(options.map(o => o.label)).toEqual([ 'The Shattered Isles', 'The Shattered Isles › Saltmarch', 'The Shattered Isles › The Harbour' ]);
		expect(options.every(o => o.adventureID === adventure.id)).toBe(true);
	});

	test('lists the elements of a kind', () => {
		const { sourcebook, encounter } = createSourcebook();
		expect(RegionMapLogic.getLinkOptions('encounter', [ sourcebook ])).toEqual([ { contentID: encounter.id, label: 'Goblin Ambush' } ]);
		expect(RegionMapLogic.getLinkOptions('negotiation', [ sourcebook ])).toEqual([]);
	});
});
