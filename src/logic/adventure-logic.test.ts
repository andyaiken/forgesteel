import { Plot, PlotContentReference } from '@/models/plot';
import { describe, expect, test } from 'vitest';
import { Adventure } from '@/models/adventure';
import { AdventureLogic } from '@/logic/adventure-logic';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { FactoryLogic } from '@/logic/factory-logic';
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

// A plot point with nothing in it but the points given
const createPoint = (id: string, ...plots: Plot[]): Plot => ({ id: id, name: id, description: '', content: [], plots: plots, links: [] });

const link = (from: Plot, to: Plot) => {
	from.links.push({ id: `${from.id}>${to.id}`, plotID: to.id, label: '' });
};

const addText = (plot: Plot, text: string, format: 'standard' | 'read-aloud' | 'director' = 'standard') => {
	plot.content.push({ id: `${plot.id} text ${plot.content.length}`, contentType: 'text', format: format, text: text });
};

const addReference = (plot: Plot, type: SourcebookElementKind, contentID: string) => {
	plot.content.push({ id: `${plot.id} reference ${plot.content.length}`, contentType: 'reference', type: type, contentID: contentID });
};

// The shape of a plot, written as its points in order with the points inside each in brackets: 'a b(c d) e'
const getShape = (plot: Plot): string => {
	return plot.plots.map(p => p.plots.length > 0 ? `${p.id}(${getShape(p)})` : p.id).join(' ');
};

const getLinks = (plot: Plot) => {
	return AdventureLogic.getAllPlotPoints(plot).flatMap(p => p.links.map(l => `${p.id}>${l.plotID}`));
};

describe('AdventureLogic.getContentKind', () => {
	test.each([
		[ 'standard', 'text' ],
		[ 'read-aloud', 'read-aloud' ],
		[ 'director', 'director' ]
	] as const)('tells %s text apart', (format, expected) => {
		expect(AdventureLogic.getContentKind({ id: 'c', contentType: 'text', format: format, text: '' })).toBe(expected);
	});

	test.each([
		[ 'encounter', 'encounter' ],
		[ 'montage', 'montage' ],
		[ 'negotiation', 'negotiation' ],
		[ 'tactical-map', 'tactical-map' ],
		[ 'adventure', 'adventure' ],
		[ 'item', 'element' ],
		[ 'monster-group', 'element' ]
	] as const)('gives an attached %s the kind %s', (type, expected) => {
		expect(AdventureLogic.getContentKind({ id: 'c', contentType: 'reference', type: type, contentID: 'x' })).toBe(expected);
	});
});

describe('AdventureLogic.getMissingText', () => {
	test('names the kind of element that has gone, in plain words', () => {
		const point = createPoint('p');
		addReference(point, 'tactical-map', 'gone');
		const reference = point.content[0] as PlotContentReference;

		expect(AdventureLogic.getMissingText(reference)).toBe('The tactical map attached here can\'t be found. It may have been deleted, or its sourcebook may have been removed.');
	});
});

describe('AdventureLogic.getSummary', () => {
	test('lists each kind of content once, in the order it first appears, counting read-aloud text as text', () => {
		const adventure = createAdventure('a');
		const point = createPoint('p');
		addText(point, 'One', 'read-aloud');
		addReference(point, 'negotiation', 'negotiation');
		addText(point, 'Two', 'read-aloud');
		addText(point, 'Three');
		adventure.plot.plots.push(point);

		const summary = AdventureLogic.getSummary(point, adventure, [ createSourcebook([ adventure ]) ]);
		expect(summary.kinds).toEqual([ 'text', 'negotiation' ]);
	});

	test('names the elements attached, leaving out any that are no longer there', () => {
		const adventure = createAdventure('a');
		const point = createPoint('p');
		addReference(point, 'negotiation', 'negotiation');
		addReference(point, 'montage', 'gone');
		adventure.plot.plots.push(point);

		const sourcebook = createSourcebook([ adventure ]);
		sourcebook.negotiations[0].name = 'Old Marrow';

		const summary = AdventureLogic.getSummary(point, adventure, [ sourcebook ]);
		expect(summary.elements).toEqual([ 'Old Marrow' ]);
		expect(summary.missing).toBe(1);
	});

	test('counts the victories in the point and in the points inside it', () => {
		const adventure = createAdventure('a');
		const inner = createPoint('inner');
		addReference(inner, 'montage', 'montage');
		const point = createPoint('p', inner);
		addReference(point, 'negotiation', 'negotiation');
		adventure.plot.plots.push(point);

		const summary = AdventureLogic.getSummary(point, adventure, [ createSourcebook([ adventure ]) ]);
		expect(summary.victories).toBe(3);
		expect(summary.inside).toBe(1);
	});

	test('does not count the adventure itself when another adventure leads back to it', () => {
		const a = createAdventure('a');
		const b = createAdventure('b');
		const point = attach(a.plot, 'adventure', 'b');
		attach(a.plot, 'negotiation', 'negotiation');
		attach(b.plot, 'montage', 'montage');
		attach(b.plot, 'adventure', 'a');

		expect(AdventureLogic.getSummary(point, a, [ createSourcebook([ a, b ]) ]).victories).toBe(2);
	});

	test('calls a point empty only when it has nothing but a name', () => {
		const adventure = createAdventure('a');
		const sourcebooks = [ createSourcebook([ adventure ]) ];

		const bare = createPoint('bare');
		expect(AdventureLogic.getSummary(bare, adventure, sourcebooks).empty).toBe(true);

		const described = createPoint('described');
		described.description = 'Something happens';
		expect(AdventureLogic.getSummary(described, adventure, sourcebooks).empty).toBe(false);

		const holder = createPoint('holder', createPoint('inner'));
		expect(AdventureLogic.getSummary(holder, adventure, sourcebooks).empty).toBe(false);

		const written = createPoint('written');
		addText(written, '');
		expect(AdventureLogic.getSummary(written, adventure, sourcebooks).empty).toBe(false);
	});
});

describe('AdventureLogic.getFirstLine', () => {
	test.each([
		[ 'The rain comes down.\nIt does not stop.', 'The rain comes down.' ],
		[ '\n\n  \n**Bold** and _plain_\nMore', 'Bold and plain' ],
		[ '## A heading', 'A heading' ],
		[ '> A quote', 'A quote' ],
		[ 'Under<u>lined</u> text&#x20;', 'Under lined text' ],
		[ '', '' ],
		[ '\n\n', '' ]
	])('reads %j as %j', (text: string, expected: string) => {
		expect(AdventureLogic.getFirstLine(text)).toBe(expected);
	});
});

describe('AdventureLogic.getFlow', () => {
	test('finds where a plot starts and ends, and the points left out of it', () => {
		const [ a, b, c, d, e ] = [ 'a', 'b', 'c', 'd', 'e' ].map(id => createPoint(id));
		link(a, b);
		link(a, c);
		link(b, d);
		const plot = createPoint('plot', a, b, c, d, e);

		expect(AdventureLogic.getFlow(plot)).toEqual({
			linked: true,
			startIDs: [ 'a' ],
			endIDs: [ 'c', 'd' ],
			looseIDs: [ 'e' ]
		});
	});

	test('has no start or end when nothing is linked', () => {
		const plot = createPoint('plot', createPoint('a'), createPoint('b'));

		expect(AdventureLogic.getFlow(plot)).toEqual({
			linked: false,
			startIDs: [],
			endIDs: [],
			looseIDs: [ 'a', 'b' ]
		});
	});

	test('takes no account of a link to a point that is not there', () => {
		const a = createPoint('a');
		a.links.push({ id: 'broken', plotID: 'missing', label: '' });
		const plot = createPoint('plot', a, createPoint('b'));

		expect(AdventureLogic.getFlow(plot).linked).toBe(false);
	});
});

describe('AdventureLogic.canLink', () => {
	const [ a, b, c, d ] = [ 'a', 'b', 'c', 'd' ].map(id => createPoint(id));
	link(a, b);
	link(b, c);
	const plot = createPoint('plot', a, b, c, d);

	test.each([
		[ 'a', 'c', true, 'on past the next point' ],
		[ 'c', 'd', true, 'to a point with no links' ],
		[ 'd', 'a', true, 'from a point with no links' ],
		[ 'a', 'b', false, 'where there is a link already' ],
		[ 'c', 'a', false, 'back to a point that leads here' ],
		[ 'b', 'a', false, 'back to the point before' ],
		[ 'a', 'a', false, 'to itself' ],
		[ 'a', 'missing', false, 'to a point that is not there' ]
	])('from %s to %s is %s: %s', (fromID: string, toID: string, expected: boolean) => {
		expect(AdventureLogic.canLink(plot, fromID, toID)).toBe(expected);
	});
});

describe('AdventureLogic.find', () => {
	const createSearchAdventure = () => {
		const adventure = createAdventure('a');
		adventure.plot.name = 'A Knife in the Dark';

		const cellar = createPoint('The Cellar');
		cellar.description = 'Cold, wet and full of contraband';

		const warehouse = createPoint('The Warehouse', cellar);
		warehouse.description = 'Where the seal was pressed';
		addText(warehouse, 'The doors hang open.\n\nAn **ambush** waits inside, and the dock workers who set it have been told to leave nobody able to talk about what they find here tonight.');
		addReference(warehouse, 'negotiation', 'negotiation');

		const chase = createPoint('The Chase');
		adventure.plot.plots.push(warehouse, chase);

		const sourcebook = createSourcebook([ adventure ]);
		sourcebook.negotiations[0].name = 'Old Marrow';
		return { adventure: adventure, sourcebooks: [ sourcebook ] };
	};

	const find = (searchTerm: string) => {
		const { adventure, sourcebooks } = createSearchAdventure();
		return AdventureLogic.find(adventure, sourcebooks, searchTerm).map(r => `${r.plot.name}: ${r.context}`);
	};

	test('finds a plot point by its name, whatever the case', () => {
		expect(find('warehouse')).toEqual([ 'The Warehouse: ' ]);
	});

	test('finds a plot point inside another', () => {
		expect(find('cellar')).toEqual([ 'The Cellar: ' ]);
	});

	test('finds text in a description, and shows it', () => {
		expect(find('contraband')).toEqual([ 'The Cellar: Cold, wet and full of contraband' ]);
	});

	test('finds text in the content, and shows the stretch around it without its markdown', () => {
		expect(find('ambush')).toEqual([ 'The Warehouse: The doors hang open. An ambush waits inside, and the dock workers who set it have…' ]);
	});

	test('finds the name of an attached element', () => {
		expect(find('marrow')).toEqual([ 'The Warehouse: Old Marrow' ]);
	});

	test('finds words that are in different parts of the same plot point', () => {
		expect(find('warehouse marrow')).toEqual([ 'The Warehouse: Old Marrow' ]);
	});

	test('finds nothing when a word is missing', () => {
		expect(find('warehouse dragon')).toEqual([]);
	});

	test('does not look at the adventure itself, only its plot points', () => {
		expect(find('knife')).toEqual([]);
	});

	test('finds nothing when there is nothing to look for', () => {
		expect(find('')).toEqual([]);
		expect(find('   ')).toEqual([]);
	});
});

describe('AdventureLogic.matches', () => {
	const createLibraryAdventure = () => {
		const adventure = createAdventure('a');
		adventure.name = 'A Knife in the Dark';
		adventure.description = 'A short mystery';
		adventure.introduction = [ { id: 'hooks', name: 'Hooks', description: 'A contact asks the heroes to look into it' } ];

		const cellar = createPoint('The Cellar');
		addReference(cellar, 'negotiation', 'negotiation');
		adventure.plot.plots.push(createPoint('The Warehouse', cellar));

		const sourcebook = createSourcebook([ adventure ]);
		sourcebook.negotiations[0].name = 'Old Marrow';
		return { adventure: adventure, sourcebooks: [ sourcebook ] };
	};

	const matches = (searchTerm: string) => {
		const { adventure, sourcebooks } = createLibraryAdventure();
		return AdventureLogic.matches(adventure, sourcebooks, searchTerm);
	};

	test('matches anything when nothing is being looked for', () => {
		expect(matches('')).toBe(true);
	});

	test('matches the name, the description and the introduction', () => {
		expect(matches('knife')).toBe(true);
		expect(matches('mystery')).toBe(true);
		expect(matches('hooks')).toBe(true);
		expect(matches('contact')).toBe(true);
	});

	test('matches a plot point at any depth, and what is attached to it', () => {
		expect(matches('warehouse')).toBe(true);
		expect(matches('cellar')).toBe(true);
		expect(matches('marrow')).toBe(true);
	});

	test('does not match what is not there', () => {
		expect(matches('dragon')).toBe(false);
	});
});

describe('AdventureLogic.getSnippet', () => {
	test('cuts a long text down to the stretch around the word', () => {
		const text = 'One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty';

		const snippet = AdventureLogic.getSnippet(text, [ 'twelve' ]);
		expect(snippet.startsWith('…')).toBe(true);
		expect(snippet.endsWith('…')).toBe(true);
		expect(snippet).toBe('…seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen…');
	});

	test('leaves a short text as it is', () => {
		expect(AdventureLogic.getSnippet('Old Marrow', [ 'marrow' ])).toBe('Old Marrow');
	});
});

describe('AdventureLogic.addPlotPoints', () => {
	test('adds a point after another, linked from it', () => {
		const plot = createPoint('plot', createPoint('a'));

		const [ added ] = AdventureLogic.addPlotPoints(plot, 'plot', [ 'New' ], 'a');
		expect(plot.plots.map(p => p.name)).toEqual([ 'a', 'New' ]);
		expect(plot.plots[0].links.map(l => l.plotID)).toEqual([ added.id ]);
	});

	test('adds several points in a line, each following the one before', () => {
		const plot = createPoint('plot', createPoint('a'));

		const added = AdventureLogic.addPlotPoints(plot, 'plot', [ 'One', 'Two', 'Three' ], 'a');
		expect(plot.plots.map(p => p.name)).toEqual([ 'a', 'One', 'Two', 'Three' ]);
		expect(plot.plots[0].links.map(l => l.plotID)).toEqual([ added[0].id ]);
		expect(added[0].links.map(l => l.plotID)).toEqual([ added[1].id ]);
		expect(added[1].links.map(l => l.plotID)).toEqual([ added[2].id ]);
		expect(added[2].links).toEqual([]);
	});

	test('lists the new points straight after the one they follow', () => {
		const plot = createPoint('plot', createPoint('a'), createPoint('b'));

		AdventureLogic.addPlotPoints(plot, 'plot', [ 'One', 'Two' ], 'a');
		expect(plot.plots.map(p => p.name)).toEqual([ 'a', 'One', 'Two', 'b' ]);
	});

	test('adds a point on its own when there is no point for it to follow', () => {
		const plot = createPoint('plot', createPoint('a'));

		AdventureLogic.addPlotPoints(plot, 'plot', [ 'New' ]);
		expect(plot.plots.map(p => p.name)).toEqual([ 'a', 'New' ]);
		expect(getLinks(plot)).toEqual([]);
	});

	test('adds a point inside a plot point', () => {
		const plot = createPoint('plot', createPoint('a', createPoint('b')));

		AdventureLogic.addPlotPoints(plot, 'a', [ 'New' ], 'b');
		expect(plot.plots[0].plots.map(p => p.name)).toEqual([ 'b', 'New' ]);
	});

	test('adds nothing to a plot point that is not there', () => {
		const plot = createPoint('plot', createPoint('a'));

		expect(AdventureLogic.addPlotPoints(plot, 'missing', [ 'New' ])).toEqual([]);
		expect(getShape(plot)).toBe('a');
	});
});

describe('AdventureLogic.getPath', () => {
	const plot = createPoint('plot', createPoint('a', createPoint('b', createPoint('c'))), createPoint('d'));

	test.each([
		[ 'c', [ 'plot', 'a', 'b', 'c' ] ],
		[ 'd', [ 'plot', 'd' ] ],
		[ 'plot', [ 'plot' ] ],
		[ 'missing', [] ]
	])('gives the way down to %s', (plotPointID: string, expected: string[]) => {
		expect(AdventureLogic.getPath(plot, plotPointID).map(p => p.id)).toEqual(expected);
	});
});

describe('AdventureLogic.movePlotPoint', () => {
	const createTree = () => {
		const [ a, b, c, d, e ] = [ 'a', 'b', 'c', 'd', 'e' ].map(id => createPoint(id));
		link(a, b);
		link(b, c);
		link(d, e);
		c.plots.push(d, e);
		return createPoint('plot', a, b, c);
	};

	test('moves a point down the list, keeping its links', () => {
		const plot = createTree();

		expect(AdventureLogic.movePlotPoint(plot, 'a', { parentID: 'plot', index: 3 })).toBe(true);
		expect(getShape(plot)).toBe('b c(d e) a');
		expect(getLinks(plot)).toEqual([ 'b>c', 'd>e', 'a>b' ]);
	});

	test('moves a point up the list', () => {
		const plot = createTree();

		AdventureLogic.movePlotPoint(plot, 'c', { parentID: 'plot', index: 0 });
		expect(getShape(plot)).toBe('c(d e) a b');
	});

	test('leaves a point where it is when it is moved to its own place', () => {
		const plot = createTree();

		AdventureLogic.movePlotPoint(plot, 'b', { parentID: 'plot', index: 1 });
		expect(getShape(plot)).toBe('a b c(d e)');

		AdventureLogic.movePlotPoint(plot, 'b', { parentID: 'plot', index: 2 });
		expect(getShape(plot)).toBe('a b c(d e)');
	});

	test('moves a point inside another, where it loses its links', () => {
		const plot = createTree();

		expect(AdventureLogic.movePlotPoint(plot, 'b', { parentID: 'c', index: 1 })).toBe(true);
		expect(getShape(plot)).toBe('a c(d b e)');
		expect(getLinks(plot)).toEqual([ 'd>e' ]);
	});

	test('moves a point out of the one that holds it', () => {
		const plot = createTree();

		AdventureLogic.movePlotPoint(plot, 'e', { parentID: 'plot', index: 0 });
		expect(getShape(plot)).toBe('e a b c(d)');
		expect(getLinks(plot)).toEqual([ 'a>b', 'b>c' ]);
	});

	test('puts a point at the end when the place is past the end', () => {
		const plot = createTree();

		AdventureLogic.movePlotPoint(plot, 'a', { parentID: 'c', index: 99 });
		expect(getShape(plot)).toBe('b c(d e a)');
	});

	test('will not move a point inside itself or anything it holds', () => {
		const plot = createTree();

		expect(AdventureLogic.movePlotPoint(plot, 'c', { parentID: 'c', index: 0 })).toBe(false);
		expect(AdventureLogic.movePlotPoint(plot, 'c', { parentID: 'd', index: 0 })).toBe(false);
		expect(AdventureLogic.movePlotPoint(plot, 'plot', { parentID: 'a', index: 0 })).toBe(false);
		expect(AdventureLogic.movePlotPoint(plot, 'a', { parentID: 'missing', index: 0 })).toBe(false);
		expect(getShape(plot)).toBe('a b c(d e)');
		expect(getLinks(plot)).toEqual([ 'a>b', 'b>c', 'd>e' ]);
	});
});

describe('AdventureLogic.getDropPosition', () => {
	const createTree = () => createPoint('plot', createPoint('a'), createPoint('b', createPoint('c'), createPoint('d')), createPoint('e'));

	const drop = (plotPointID: string, targetID: string, where: 'before' | 'after' | 'inside') => {
		const plot = createTree();
		const position = AdventureLogic.getDropPosition(plot, plotPointID, targetID, where);
		if (!position) {
			return null;
		}

		AdventureLogic.movePlotPoint(plot, plotPointID, position);
		return getShape(plot);
	};

	test.each([
		[ 'e', 'before', 'a', 'e a b(c d)' ],
		[ 'a', 'after', 'e', 'b(c d) e a' ],
		[ 'a', 'inside', 'e', 'b(c d) e(a)' ],
		[ 'a', 'inside', 'b', 'b(c d a) e' ],
		// Dropped after a point that holds others, it becomes the first of those
		[ 'a', 'after', 'b', 'b(a c d) e' ],
		[ 'e', 'before', 'd', 'a b(c e d)' ],
		[ 'c', 'after', 'd', 'a b(d c) e' ],
		[ 'c', 'before', 'a', 'c a b(d) e' ],
		// A point can't be dropped on itself, or inside itself
		[ 'a', 'before', 'a', null ],
		[ 'b', 'before', 'c', null ],
		[ 'b', 'inside', 'd', null ],
		[ 'a', 'before', 'missing', null ],
		[ 'a', 'before', 'plot', null ]
	] as const)('dropping %s %s %s gives %s', (plotPointID, where, targetID, expected) => {
		expect(drop(plotPointID, targetID, where)).toBe(expected);
	});
});

describe('AdventureLogic.getStep', () => {
	const createTree = () => createPoint('plot', createPoint('a'), createPoint('b', createPoint('c'), createPoint('d')), createPoint('e'));

	const step = (plotPointID: string, direction: 'up' | 'down' | 'in' | 'out') => {
		const plot = createTree();
		const position = AdventureLogic.getStep(plot, plotPointID, direction);
		if (!position) {
			return null;
		}

		AdventureLogic.movePlotPoint(plot, plotPointID, position);
		return getShape(plot);
	};

	test.each([
		[ 'b', 'up', 'b(c d) a e' ],
		[ 'a', 'up', null ],
		[ 'a', 'down', 'b(c d) a e' ],
		[ 'e', 'down', null ],
		[ 'd', 'up', 'a b(d c) e' ],
		[ 'e', 'in', 'a b(c d e)' ],
		[ 'b', 'in', 'a(b(c d)) e' ],
		[ 'a', 'in', null ],
		[ 'c', 'in', null ],
		[ 'c', 'out', 'a b(d) c e' ],
		[ 'd', 'out', 'a b(c) d e' ],
		[ 'a', 'out', null ],
		[ 'plot', 'up', null ]
	] as const)('moving %s %s gives %s', (plotPointID, direction, expected) => {
		expect(step(plotPointID, direction)).toBe(expected);
	});
});

describe('AdventureLogic.duplicatePlotPoint', () => {
	test('adds a copy after the original, with IDs of its own all the way down', () => {
		const [ a, b, c, d ] = [ 'a', 'b', 'c', 'd' ].map(id => createPoint(id));
		a.plots.push(b, c);
		link(b, c);
		link(a, d);
		addText(a, 'Some text');
		addText(b, 'More text');
		const plot = createPoint('plot', a, d);

		const copy = AdventureLogic.duplicatePlotPoint(plot, 'a') as Plot;
		expect(plot.plots.map(p => p.name)).toEqual([ 'a', 'Copy of a', 'd' ]);
		expect(plot.plots[1]).toBe(copy);

		// Nothing in the copy shares an ID with the original
		const originalIDs = [ a, b, c ].flatMap(p => [ p.id, ...p.content.map(x => x.id), ...p.links.map(l => l.id) ]);
		const copyIDs = AdventureLogic.getAllPlotPoints(copy).flatMap(p => [ p.id, ...p.content.map(x => x.id), ...p.links.map(l => l.id) ]);
		expect(copyIDs.length).toBe(originalIDs.length);
		expect(copyIDs.filter(id => originalIDs.includes(id))).toEqual([]);

		// The copy holds the same things as the original
		expect(copy.plots.map(p => p.name)).toEqual([ 'b', 'c' ]);
		expect(copy.content.map(x => x.contentType === 'text' ? x.text : '')).toEqual([ 'Some text' ]);
		expect(copy.plots[0].content.map(x => x.contentType === 'text' ? x.text : '')).toEqual([ 'More text' ]);

		// Inside the copy, the link leads to the copy's own point; the copy itself leads on to the same point as the original
		expect(copy.plots[0].links.map(l => l.plotID)).toEqual([ copy.plots[1].id ]);
		expect(copy.links.map(l => l.plotID)).toEqual([ 'd' ]);

		// The original is as it was
		expect(getShape(a)).toBe('b c');
		expect(getLinks(a)).toEqual([ 'a>d', 'b>c' ]);
	});

	test('leaves a copy of an unnamed point unnamed', () => {
		const a = createPoint('a');
		a.name = '';
		const plot = createPoint('plot', a);

		const copy = AdventureLogic.duplicatePlotPoint(plot, 'a') as Plot;
		expect(copy.name).toBe('');
	});

	test('copies nothing when the point is not there', () => {
		const plot = createPoint('plot', createPoint('a'));

		expect(AdventureLogic.duplicatePlotPoint(plot, 'missing')).toBeNull();
		expect(AdventureLogic.duplicatePlotPoint(plot, 'plot')).toBeNull();
		expect(getShape(plot)).toBe('a');
	});
});

describe('AdventureLogic.moveContent', () => {
	const createTree = () => {
		const inner = createPoint('inner');
		const a = createPoint('a', inner);
		const b = createPoint('b');
		addText(a, 'First');
		addText(a, 'Second');
		addText(b, 'Third');
		return { plot: createPoint('plot', a, b), a: a, b: b, inner: inner };
	};

	const getTexts = (plot: Plot) => plot.content.map(c => c.contentType === 'text' ? c.text : '');

	test('moves a piece of content to the end of another plot point', () => {
		const { plot, a, b } = createTree();

		expect(AdventureLogic.moveContent(plot, a.content[0].id, 'b')).toBe(true);
		expect(getTexts(a)).toEqual([ 'Second' ]);
		expect(getTexts(b)).toEqual([ 'Third', 'First' ]);
	});

	test('moves it to a plot point at another level', () => {
		const { plot, b, inner } = createTree();

		expect(AdventureLogic.moveContent(plot, b.content[0].id, 'inner')).toBe(true);
		expect(getTexts(b)).toEqual([]);
		expect(getTexts(inner)).toEqual([ 'Third' ]);
	});

	test('changes nothing when it is already there, or there is nowhere to move it to', () => {
		const { plot, a } = createTree();

		expect(AdventureLogic.moveContent(plot, a.content[0].id, 'a')).toBe(false);
		expect(AdventureLogic.moveContent(plot, a.content[0].id, 'missing')).toBe(false);
		expect(AdventureLogic.moveContent(plot, 'missing', 'b')).toBe(false);
		expect(getTexts(a)).toEqual([ 'First', 'Second' ]);
	});
});

describe('AdventureLogic.getReadingOrder', () => {
	const createPoint = (id: string, ...links: string[]) => {
		const point = FactoryLogic.createAdventurePlot(id);
		point.id = id;
		point.links = links.map(l => ({ id: `${id}-${l}`, plotID: l, label: '' }));
		return point;
	};

	const read = (plot: Plot) => AdventureLogic.getReadingOrder(plot).map(e => `${e.number} ${e.plot.id} ${e.depth}`);

	test('follows the links from the start, then lists the points that are not linked', () => {
		const plot = createPoint('plot');
		// Listed out of order on purpose: the links decide the order, not the list
		plot.plots = [ createPoint('loose'), createPoint('end'), createPoint('middle', 'end'), createPoint('start', 'middle') ];

		expect(read(plot)).toEqual([ '1 start 0', '2 middle 0', '3 end 0', '4 loose 0' ]);
	});

	test('puts the points inside a point straight after it, numbered under it', () => {
		const plot = createPoint('plot');
		const a = createPoint('a', 'b');
		a.plots = [ createPoint('inner-2'), createPoint('inner-1', 'inner-2') ];
		plot.plots = [ a, createPoint('b') ];

		expect(read(plot)).toEqual([ '1 a 0', '1.1 inner-1 1', '1.2 inner-2 1', '2 b 0' ]);
	});

	test('lists every point once, even when the links go round in a circle', () => {
		const plot = createPoint('plot');
		plot.plots = [ createPoint('a', 'b'), createPoint('b', 'a') ];

		expect(read(plot)).toEqual([ '1 a 0', '2 b 0' ]);
	});

	test('has nothing to read in an empty plot', () => {
		expect(read(createPoint('plot'))).toEqual([]);
	});
});

describe('AdventureLogic.getRoute', () => {
	const createPoint = (id: string, ...links: string[]) => {
		const point = FactoryLogic.createAdventurePlot(id);
		point.id = id;
		point.links = links.map(l => ({ id: `${id}-${l}`, plotID: l, label: '' }));
		return point;
	};

	// start -> a -> end, start -> b -> end, and a loose point
	const createPlot = () => {
		const plot = createPoint('plot');
		plot.plots = [ createPoint('start', 'a', 'b'), createPoint('a', 'end'), createPoint('b', 'end'), createPoint('end'), createPoint('loose') ];
		return plot;
	};

	test('finds the points that lead to a point and those it leads on to', () => {
		const route = AdventureLogic.getRoute(createPlot(), 'a');
		expect(route.upstreamIDs).toEqual([ 'start' ]);
		expect(route.downstreamIDs).toEqual([ 'end' ]);
	});

	test('includes only the links on a route through the point', () => {
		const route = AdventureLogic.getRoute(createPlot(), 'a');
		expect(AdventureLogic.isOnRoute(route, 'a', 'start', 'a')).toBe(true);
		expect(AdventureLogic.isOnRoute(route, 'a', 'a', 'end')).toBe(true);
		expect(AdventureLogic.isOnRoute(route, 'a', 'start', 'b')).toBe(false);
		expect(AdventureLogic.isOnRoute(route, 'a', 'b', 'end')).toBe(false);
	});

	test('stops when the links go round in a circle', () => {
		const plot = createPoint('plot');
		plot.plots = [ createPoint('a', 'b'), createPoint('b', 'c'), createPoint('c', 'a') ];

		const route = AdventureLogic.getRoute(plot, 'a');
		expect(route.upstreamIDs.sort()).toEqual([ 'b', 'c' ]);
		expect(route.downstreamIDs.sort()).toEqual([ 'b', 'c' ]);
	});
});

describe('AdventureLogic.getVictoryRange', () => {
	const createPoint = (id: string, ...links: string[]) => {
		const point = FactoryLogic.createAdventurePlot(id);
		point.id = id;
		point.links = links.map(l => ({ id: `${id}-${l}`, plotID: l, label: '' }));
		return point;
	};

	const worth: { [id: string]: number } = { start: 1, a: 3, b: 0, end: 1, loose: 5 };
	const getVictories = (point: Plot) => worth[point.id] || 0;

	test('finds the fewest and most victories from a start to an end', () => {
		const plot = createPoint('plot');
		plot.plots = [ createPoint('start', 'a', 'b'), createPoint('a', 'end'), createPoint('b', 'end'), createPoint('end'), createPoint('loose') ];

		expect(AdventureLogic.getVictoryRange(plot, getVictories)).toEqual({ min: 2, max: 5 });
	});

	test('takes every start into account', () => {
		const plot = createPoint('plot');
		plot.plots = [ createPoint('start', 'end'), createPoint('b', 'end'), createPoint('end') ];

		expect(AdventureLogic.getVictoryRange(plot, getVictories)).toEqual({ min: 1, max: 2 });
	});

	test('has no range when nothing is linked', () => {
		const plot = createPoint('plot');
		plot.plots = [ createPoint('a'), createPoint('b') ];

		expect(AdventureLogic.getVictoryRange(plot, getVictories)).toBeNull();
	});

	test('does not go round a circle forever', () => {
		const plot = createPoint('plot');
		plot.plots = [ createPoint('start', 'a'), createPoint('a', 'b'), createPoint('b', 'a', 'end'), createPoint('end') ];

		expect(AdventureLogic.getVictoryRange(plot, getVictories)).toEqual({ min: 5, max: 5 });
	});
});

describe('AdventureLogic.getIssues', () => {
	test('finds points with no name, points not linked to the rest, and missing attachments', () => {
		const adventure = createAdventure('a');
		const start = FactoryLogic.createAdventurePlot('Start');
		const end = FactoryLogic.createAdventurePlot('');
		const loose = FactoryLogic.createAdventurePlot('Loose');
		start.links = [ { id: 'link', plotID: end.id, label: '' } ];
		loose.content = [ { id: 'missing', contentType: 'reference', type: 'encounter', contentID: 'gone' } ];
		adventure.plot.plots = [ start, end, loose ];

		const issues = AdventureLogic.getIssues(adventure, [ createSourcebook([ adventure ]) ]).map(i => `${i.plot.name}: ${i.text}`);
		expect(issues).toEqual([
			': It has no name',
			'Loose: Nothing leads to it, and it leads nowhere',
			'Loose: Something attached to it can\'t be found'
		]);
	});

	test('does not call points unlinked when nothing in their plot is linked', () => {
		const adventure = createAdventure('a');
		adventure.plot.plots = [ FactoryLogic.createAdventurePlot('One'), FactoryLogic.createAdventurePlot('Two') ];

		expect(AdventureLogic.getIssues(adventure, [ createSourcebook([ adventure ]) ])).toEqual([]);
	});
});
