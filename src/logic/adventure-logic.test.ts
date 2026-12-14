import { describe, expect, test } from 'vitest';
import { Adventure } from '@/models/adventure';
import { AdventureLogic } from '@/logic/adventure-logic';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { FactoryLogic } from '@/logic/factory-logic';
import { Plot } from '@/models/plot';
import { SourcebookElementKind } from '@/models/sourcebook';

const createAdventure = (id: string) => {
	const adventure = FactoryLogic.createAdventure();
	adventure.id = id;
	return adventure;
};

// Attaches something to a plot, in a new plot point of its own
const attach = (plot: Plot, type: SourcebookElementKind, contentID: string) => {
	const point = FactoryLogic.createAdventurePlot();
	point.content.push({ id: point.id, contentType: 'reference', type: type, contentID: contentID });
	plot.plots.push(point);
	return point;
};

// A sourcebook with the adventures given, a negotiation (worth 1 victory) and a hard montage (worth 2)
const createSourcebook = (adventures: Adventure[]) => {
	const negotiation = FactoryLogic.createNegotiation();
	negotiation.id = 'negotiation';

	const montage = FactoryLogic.createMontage();
	montage.id = 'montage';
	montage.difficulty = EncounterDifficulty.Hard;

	const sourcebook = FactoryLogic.createSourcebook();
	sourcebook.adventures = adventures;
	sourcebook.negotiations = [ negotiation ];
	sourcebook.montages = [ montage ];
	return sourcebook;
};

describe('AdventureLogic.getVictories', () => {
	test('counts a negotiation as one victory, and a montage by its difficulty', () => {
		const adventure = createAdventure('a');
		attach(adventure.plot, 'negotiation', 'negotiation');
		attach(adventure.plot, 'montage', 'montage');

		expect(AdventureLogic.getVictories(adventure, [ createSourcebook([ adventure ]) ])).toBe(3);
	});

	test('counts what is attached to the plot points inside a plot point', () => {
		const adventure = createAdventure('a');
		const point = attach(adventure.plot, 'negotiation', 'negotiation');
		attach(point, 'montage', 'montage');

		expect(AdventureLogic.getVictories(adventure, [ createSourcebook([ adventure ]) ])).toBe(3);
	});

	test('counts nothing for something attached that is no longer there', () => {
		const adventure = createAdventure('a');
		attach(adventure.plot, 'negotiation', 'gone');
		attach(adventure.plot, 'adventure', 'gone');

		expect(AdventureLogic.getVictories(adventure, [ createSourcebook([ adventure ]) ])).toBe(0);
	});

	test('adds the victories of an adventure it includes', () => {
		const a = createAdventure('a');
		const b = createAdventure('b');
		attach(a.plot, 'negotiation', 'negotiation');
		attach(a.plot, 'adventure', 'b');
		attach(b.plot, 'montage', 'montage');

		const sourcebooks = [ createSourcebook([ a, b ]) ];
		expect(AdventureLogic.getVictories(a, sourcebooks)).toBe(3);
		expect(AdventureLogic.getVictories(b, sourcebooks)).toBe(2);
	});

	test('counts an adventure each time it is included', () => {
		const a = createAdventure('a');
		const b = createAdventure('b');
		attach(a.plot, 'adventure', 'b');
		attach(a.plot, 'adventure', 'b');
		attach(b.plot, 'montage', 'montage');

		expect(AdventureLogic.getVictories(a, [ createSourcebook([ a, b ]) ])).toBe(4);
	});

	test('counts each of two adventures once when they include each other', () => {
		const a = createAdventure('a');
		const b = createAdventure('b');
		attach(a.plot, 'negotiation', 'negotiation');
		attach(a.plot, 'adventure', 'b');
		attach(b.plot, 'montage', 'montage');
		attach(b.plot, 'adventure', 'a');

		const sourcebooks = [ createSourcebook([ a, b ]) ];
		expect(AdventureLogic.getVictories(a, sourcebooks)).toBe(3);
		expect(AdventureLogic.getVictories(b, sourcebooks)).toBe(3);
	});

	test('counts an adventure once when it includes itself', () => {
		const adventure = createAdventure('a');
		attach(adventure.plot, 'negotiation', 'negotiation');
		attach(adventure.plot, 'adventure', 'a');

		expect(AdventureLogic.getVictories(adventure, [ createSourcebook([ adventure ]) ])).toBe(1);
	});

	test('counts each adventure once round a longer loop', () => {
		const a = createAdventure('a');
		const b = createAdventure('b');
		const c = createAdventure('c');
		attach(a.plot, 'negotiation', 'negotiation');
		attach(a.plot, 'adventure', 'b');
		attach(b.plot, 'negotiation', 'negotiation');
		attach(b.plot, 'adventure', 'c');
		attach(c.plot, 'montage', 'montage');
		attach(c.plot, 'adventure', 'a');

		const sourcebooks = [ createSourcebook([ a, b, c ]) ];
		expect(AdventureLogic.getVictories(a, sourcebooks)).toBe(4);
		expect(AdventureLogic.getVictories(b, sourcebooks)).toBe(4);
		expect(AdventureLogic.getVictories(c, sourcebooks)).toBe(4);
	});
});
