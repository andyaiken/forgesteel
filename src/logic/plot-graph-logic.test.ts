import { PlotGraphBox, PlotGraphLayout, PlotGraphLogic, PlotGraphPoint } from '@/logic/plot-graph-logic';
import { describe, expect, test } from 'vitest';
import { Plot } from '@/models/plot';

// Builds a plot from the IDs of its points and the links between them, written as 'a b c' and 'a>b b>c'
const createPlot = (points: string, links: string): Plot => {
	const createPoint = (id: string): Plot => ({ id: id, name: id, description: '', content: [], plots: [], links: [] });

	const plot = createPoint('plot');
	plot.plots = points.split(' ').filter(id => !!id).map(createPoint);
	links.split(' ').filter(link => !!link).forEach(link => {
		const [ from, to ] = link.split('>');
		plot.plots.find(p => p.id === from)!.links.push({ id: link, plotID: to, label: '' });
	});

	return plot;
};

const getLink = (layout: PlotGraphLayout, from: string, to: string) => {
	return layout.links.find(l => (l.fromID === from) && (l.toID === to))!;
};

// Whether the line from a to b goes through the inside of the box; running along its edge or ending on it doesn't count.
// The line is a + t(b - a) for t from 0 to 1, and each side of the box narrows the range of t that's inside
const goesThrough = (a: PlotGraphPoint, b: PlotGraphPoint, box: PlotGraphBox) => {
	let start = 0;
	let end = 1;

	// Keeps the range of t for which (delta * t) is less than limit
	const narrow = (delta: number, limit: number) => {
		if (delta === 0) {
			return limit > 0;
		}

		if (delta < 0) {
			start = Math.max(start, limit / delta);
		} else {
			end = Math.min(end, limit / delta);
		}
		return true;
	};

	const inside = narrow(a.x - b.x, a.x - box.x)
		&& narrow(b.x - a.x, box.x + box.width - a.x)
		&& narrow(a.y - b.y, a.y - box.y)
		&& narrow(b.y - a.y, box.y + box.height - a.y);

	return inside && (end - start > 0.000001);
};

const getLinksThroughBoxes = (layout: PlotGraphLayout) => {
	return layout.links.filter(link => {
		return link.points.slice(1).some((point, n) => {
			return Object.values(layout.boxes).some(box => goesThrough(link.points[n], point, box));
		});
	});
};

describe('goesThrough', () => {
	const box = { x: 40, y: 160, width: 20, height: 80 };

	test.each([
		[ 'straight down through it', { x: 50, y: 80 }, { x: 50, y: 320 }, true ],
		[ 'diagonally through a corner of it', { x: 30, y: 150 }, { x: 50, y: 180 }, true ],
		[ 'down the gap beside it', { x: 30, y: 80 }, { x: 30, y: 320 }, false ],
		[ 'down its edge', { x: 40, y: 80 }, { x: 40, y: 320 }, false ],
		[ 'away from its bottom edge', { x: 50, y: 240 }, { x: 10, y: 320 }, false ],
		[ 'up to its top edge', { x: 90, y: 80 }, { x: 50, y: 160 }, false ]
	])('knows a line going %s', (_name: string, a: PlotGraphPoint, b: PlotGraphPoint, expected: boolean) => {
		expect(goesThrough(a, b, box)).toBe(expected);
	});
});

describe('getLooseIDs', () => {
	test('lists the points with no links to or from them', () => {
		const plot = createPlot('a b c d', 'a>c');

		expect(PlotGraphLogic.getLooseIDs(plot)).toEqual([ 'b', 'd' ]);
	});

	test('counts a link to a point that is not there as no link at all', () => {
		const plot = createPlot('a b', '');
		plot.plots[0].links.push({ id: 'broken', plotID: 'missing', label: '' });

		expect(PlotGraphLogic.getLooseIDs(plot)).toEqual([ 'a', 'b' ]);
	});
});

describe('getRows', () => {
	test('puts points that nothing leads to in the first row', () => {
		const plot = createPlot('a b c', 'a>c b>c');

		const rows = PlotGraphLogic.getRows(plot);
		expect(rows.map(row => row.map(p => p.id))).toEqual([ [ 'a', 'b' ], [ 'c' ] ]);
	});

	test('puts a point below every point that leads to it', () => {
		const plot = createPlot('a b c', 'a>b b>c a>c');

		const rows = PlotGraphLogic.getRows(plot);
		expect(rows.map(row => row.map(p => p.id))).toEqual([ [ 'a' ], [ 'b' ], [ 'c' ] ]);
	});

	test('leaves out points with no links', () => {
		const plot = createPlot('a b c', 'a>c');

		const rows = PlotGraphLogic.getRows(plot);
		expect(rows.map(row => row.map(p => p.id))).toEqual([ [ 'a' ], [ 'c' ] ]);
	});

	test('has no rows when nothing is linked', () => {
		expect(PlotGraphLogic.getRows(createPlot('a b', ''))).toEqual([]);
	});

	test('still ends when the links go round in a circle', () => {
		const plot = createPlot('a b c d', 'a>b b>c c>b c>d');

		const rows = PlotGraphLogic.getRows(plot);
		expect(rows.map(row => row.map(p => p.id))).toEqual([ [ 'a' ], [ 'b', 'c', 'd' ] ]);
	});
});

describe('getLayout', () => {
	test('has no graph for a plot with no points', () => {
		const layout = PlotGraphLogic.getLayout(createPlot('', ''));

		expect(layout.height).toBe(0);
		expect(layout.boxes).toEqual({});
		expect(layout.links).toEqual([]);
		expect(layout.looseIDs).toEqual([]);
	});

	test('keeps points with no links out of the graph', () => {
		const layout = PlotGraphLogic.getLayout(createPlot('a b c', 'a>c'));

		expect(Object.keys(layout.boxes)).toEqual([ 'a', 'c' ]);
		expect(layout.looseIDs).toEqual([ 'b' ]);
	});

	test('leaves a row-high space between rows', () => {
		const layout = PlotGraphLogic.getLayout(createPlot('a b c', 'a>b b>c'));

		expect(layout.height).toBe(400);
		expect(layout.boxes['a'].y).toBe(0);
		expect(layout.boxes['b'].y).toBe(160);
		expect(layout.boxes['c'].y).toBe(320);
	});

	test('makes every box the same size, as wide as the fullest row allows', () => {
		const layout = PlotGraphLogic.getLayout(createPlot('a b c d', 'a>b a>c a>d'));

		const { a, b, c, d } = layout.boxes;
		[ a, b, c, d ].forEach(box => {
			expect(box.width).toBeCloseTo(b.width);
			expect(box.height).toBe(80);
		});

		// The fullest row fills the graph, with the same gap before, between and after its boxes
		const gap = b.width * PlotGraphLogic.gapRatio;
		expect(b.x).toBeCloseTo(gap);
		expect(c.x - (b.x + b.width)).toBeCloseTo(gap);
		expect(d.x - (c.x + c.width)).toBeCloseTo(gap);
		expect(100 - (d.x + d.width)).toBeCloseTo(gap);
	});

	test('centres each row', () => {
		const layout = PlotGraphLogic.getLayout(createPlot('a b c d e f', 'a>b a>c a>d b>e c>f'));

		// One box, then three, then two
		const { a, b, d, e, f } = layout.boxes;
		expect(a.x + (a.width / 2)).toBeCloseTo(50);
		expect(b.x).toBeCloseTo(100 - (d.x + d.width));
		expect(e.x).toBeCloseTo(100 - (f.x + f.width));
		expect(f.x - (e.x + e.width)).toBeCloseTo(e.width * PlotGraphLogic.gapRatio);
	});

	test('stops a box getting too wide when no row has more than one', () => {
		const layout = PlotGraphLogic.getLayout(createPlot('a b', 'a>b'));

		expect(layout.boxes['a'].width).toBe(PlotGraphLogic.maxBoxWidth);
		expect(layout.boxes['a'].x + (layout.boxes['a'].width / 2)).toBeCloseTo(50);
	});

	test('draws a link to the next row from the bottom of one box to the top of the other, leaving and arriving straight down', () => {
		const layout = PlotGraphLogic.getLayout(createPlot('a b c', 'a>b a>c'));

		const link = getLink(layout, 'a', 'c');
		const { a, c } = layout.boxes;
		expect(link.points).toEqual([
			{ x: a.x + (a.width / 2), y: 80 },
			{ x: a.x + (a.width / 2), y: 80 + PlotGraphLogic.stubHeight },
			{ x: c.x + (c.width / 2), y: 160 - PlotGraphLogic.stubHeight },
			{ x: c.x + (c.width / 2), y: 160 }
		]);
	});

	test('takes a link that skips a row down a gap in that row', () => {
		const layout = PlotGraphLogic.getLayout(createPlot('a b c', 'a>b b>c a>c'));

		const link = getLink(layout, 'a', 'c');
		expect(link.points.length).toBe(6);

		// It goes straight down past the box in the row between, to one side of it
		const [ , , top, bottom ] = link.points;
		const { b } = layout.boxes;
		expect(top.y).toBe(b.y);
		expect(bottom.y).toBe(b.y + b.height);
		expect(top.x).toBe(bottom.x);
		expect((top.x < b.x) || (top.x > b.x + b.width)).toBe(true);

		expect(getLinksThroughBoxes(layout)).toEqual([]);
	});

	test('gives links that share a gap a lane each', () => {
		const layout = PlotGraphLogic.getLayout(createPlot('a b c d e', 'a>b b>c b>d b>e a>c a>d'));

		// Both links go down the gap to the left of b, the one that ends further left taking the lane further left
		const { b } = layout.boxes;
		const toC = getLink(layout, 'a', 'c').points[2].x;
		const toD = getLink(layout, 'a', 'd').points[2].x;
		expect(toC).toBeGreaterThan(0);
		expect(toC).toBeLessThan(toD);
		expect(toD).toBeLessThan(b.x);
	});

	test('never draws a link through a box', () => {
		// Four rows of four, three, four and one, with links to the next row and links that skip one or two rows
		const layout = PlotGraphLogic.getLayout(createPlot(
			'a1 a2 a3 a4 b1 b2 b3 c1 c2 c3 c4 d1',
			[
				'a1>b1 a2>b1 a3>b2 a4>b3 a1>b3 a4>b1',
				'b1>c1 b1>c2 b2>c3 b3>c4 b1>c4 b3>c1',
				'c1>d1 c2>d1 c3>d1 c4>d1',
				'a1>c4 a4>c1 a2>c3 a3>c2',
				'b1>d1 b2>d1 b3>d1',
				'a1>d1 a4>d1'
			].join(' ')
		));

		expect(layout.links.length).toBe(25);
		expect(getLinksThroughBoxes(layout)).toEqual([]);

		// Every link still leaves the bottom of its own box and arrives at the top of the one it leads to
		layout.links.forEach(link => {
			const from = layout.boxes[link.fromID];
			const to = layout.boxes[link.toID];
			expect(link.points[0]).toEqual({ x: from.x + (from.width / 2), y: from.y + from.height });
			expect(link.points[link.points.length - 1]).toEqual({ x: to.x + (to.width / 2), y: to.y });
		});
	});

	test('keeps every link inside the graph', () => {
		// The row in the middle is the fullest, so a link past it has only the gap at its edge to go down
		const layout = PlotGraphLogic.getLayout(createPlot('a b c d e', 'a>b a>c a>d b>e c>e d>e a>e'));

		layout.links.forEach(link => {
			link.points.forEach(point => {
				expect(point.x).toBeGreaterThan(0);
				expect(point.x).toBeLessThan(100);
			});
		});
	});

	test('leaves out a link to a point that is not there', () => {
		const plot = createPlot('a b', 'a>b');
		plot.plots[0].links.push({ id: 'broken', plotID: 'missing', label: '' });

		const layout = PlotGraphLogic.getLayout(plot);
		expect(layout.links.map(l => l.toID)).toEqual([ 'b' ]);
	});

	test('leaves out the links of a circle that would have to run back up the graph', () => {
		const layout = PlotGraphLogic.getLayout(createPlot('a b c', 'a>b b>c c>b'));

		expect(layout.links.map(l => `${l.fromID}>${l.toID}`)).toEqual([ 'a>b' ]);
	});
});
