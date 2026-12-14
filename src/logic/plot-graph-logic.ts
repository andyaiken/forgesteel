import { Plot, PlotLink } from '@/models/plot';

// Across the graph, positions are percentages of its width, so it fits whatever space it's given;
// down the graph, they're pixels
export interface PlotGraphBox {
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface PlotGraphPoint {
	x: number;
	y: number;
}

export interface PlotGraphLink {
	fromID: string;
	toID: string;
	label: string;
	// The line to draw, which leaves the bottom of one box and arrives at the top of another
	points: PlotGraphPoint[];
}

export interface PlotGraphLayout {
	height: number;
	boxes: { [plotID: string]: PlotGraphBox };
	links: PlotGraphLink[];
	// The plot points with no links to or from them. They have no place in the graph, so they have no box
	looseIDs: string[];
}

interface Route {
	fromID: string;
	link: PlotLink;
	from: PlotGraphPoint;
	to: PlotGraphPoint;
	// The gap this link goes through in each row it has to get past
	passes: { rowIndex: number, gapIndex: number }[];
}

export class PlotGraphLogic {
	// The height of a row of boxes, and of the space between two rows
	static rowHeight = 80;

	// A row is its boxes with a gap before, between and after them; a gap is this fraction of a box's width
	static gapRatio = 0.2;

	// Every box in a graph is the same width: as wide as the fullest row allows, but no wider than this
	static maxBoxWidth = 46;

	// A link runs straight down for this far as it leaves a box and again as it arrives at one,
	// so that its arrowhead always points straight down at the box
	static stubHeight = 12;

	static getLooseIDs = (plot: Plot) => {
		const ids = plot.plots.map(p => p.id);

		const linkedIDs: string[] = [];
		plot.plots.forEach(p => {
			p.links
				.filter(l => ids.includes(l.plotID))
				.forEach(l => linkedIDs.push(p.id, l.plotID));
		});

		return ids.filter(id => !linkedIDs.includes(id));
	};

	static getRows = (plot: Plot) => {
		const rows: Plot[][] = [];

		const looseIDs = PlotGraphLogic.getLooseIDs(plot);
		let unplaced = plot.plots.filter(p => !looseIDs.includes(p.id));
		const placed: Plot[] = [];

		while (unplaced.length > 0) {
			// Find any plot points that only have placed points in their immediate upstream
			let plots = unplaced.filter(p => {
				// Return true only if each upstream plot point is placed
				return plot.plots
					.filter(upstream => upstream.links.map(l => l.plotID).includes(p.id))
					.every(upstream => placed.includes(upstream));
			});

			if (plots.length === 0) {
				// The links that are left go round in a circle, so none of these points comes first.
				// They share a row, as waiting for one to be placed would go on forever
				plots = unplaced;
			}

			// Add a row of placed plots
			rows.push(plots);

			// Update our working lists
			plots.forEach(p => placed.push(p));
			unplaced = unplaced.filter(p => !placed.includes(p));
		}

		return rows;
	};

	static getLayout = (plot: Plot): PlotGraphLayout => {
		const rowHeight = PlotGraphLogic.rowHeight;
		const stubHeight = PlotGraphLogic.stubHeight;

		const rows = PlotGraphLogic.getRows(plot);

		// The boxes are all one size, and each row is centred
		const maxCount = Math.max(1, ...rows.map(row => row.length));
		const boxWidth = Math.min(100 / (maxCount + ((maxCount + 1) * PlotGraphLogic.gapRatio)), PlotGraphLogic.maxBoxWidth);
		const gapWidth = boxWidth * PlotGraphLogic.gapRatio;

		const getRowTop = (rowIndex: number) => rowHeight * rowIndex * 2;
		const getRowWidth = (rowIndex: number) => (rows[rowIndex].length * boxWidth) + ((rows[rowIndex].length - 1) * gapWidth);
		// A row has a gap before each of its boxes and one after the last
		const getGapLeft = (rowIndex: number, gapIndex: number) => ((100 - getRowWidth(rowIndex)) / 2) - gapWidth + (gapIndex * (boxWidth + gapWidth));

		const boxes: { [plotID: string]: PlotGraphBox } = {};
		const rowIndexes: { [plotID: string]: number } = {};
		rows.forEach((row, rowIndex) => {
			row.forEach((p, n) => {
				rowIndexes[p.id] = rowIndex;
				boxes[p.id] = {
					x: getGapLeft(rowIndex, n) + gapWidth,
					y: getRowTop(rowIndex),
					width: boxWidth,
					height: rowHeight
				};
			});
		});

		// A link runs from the bottom of one box to the top of another, so it's only ever in the space between rows.
		// One that skips a row can't run straight, though: it would pass behind that row's boxes and look as if it joined
		// them. It goes down one of the row's gaps instead, and links that share a gap each get a lane of their own in it
		const routes: Route[] = [];
		const gapRoutes: { [gap: string]: Route[] } = {};
		plot.plots.forEach(p => {
			p.links.forEach(link => {
				const fromBox = boxes[p.id];
				const toBox = boxes[link.plotID];
				if (!fromBox || !toBox || (rowIndexes[link.plotID] <= rowIndexes[p.id])) {
					// The link leads to a plot point that isn't here, or it's part of a circle and has nowhere to go but up
					return;
				}

				const route: Route = {
					fromID: p.id,
					link: link,
					from: { x: fromBox.x + (fromBox.width / 2), y: fromBox.y + fromBox.height },
					to: { x: toBox.x + (toBox.width / 2), y: toBox.y },
					passes: []
				};

				for (let rowIndex = rowIndexes[p.id] + 1; rowIndex < rowIndexes[link.plotID]; ++rowIndex) {
					// Take the gap nearest to where a straight line would have crossed this row
					const rowMiddle = getRowTop(rowIndex) + (rowHeight / 2);
					const straightX = route.from.x + ((route.to.x - route.from.x) * (rowMiddle - route.from.y) / (route.to.y - route.from.y));

					let gapIndex = 0;
					let distance = Number.MAX_VALUE;
					for (let n = 0; n <= rows[rowIndex].length; ++n) {
						const gapMiddle = getGapLeft(rowIndex, n) + (gapWidth / 2);
						// Only a clearly nearer gap wins, so that a tie always goes the same way
						if (Math.abs(gapMiddle - straightX) < distance - 0.001) {
							gapIndex = n;
							distance = Math.abs(gapMiddle - straightX);
						}
					}

					route.passes.push({ rowIndex: rowIndex, gapIndex: gapIndex });

					const gap = `${rowIndex} ${gapIndex}`;
					gapRoutes[gap] = [ ...(gapRoutes[gap] || []), route ];
				}

				routes.push(route);
			});
		});

		// Lanes run left to right in the order of the links' ends, so that links sharing a gap cross as little as possible
		Object.values(gapRoutes).forEach(list => list.sort((a, b) => (a.from.x + a.to.x) - (b.from.x + b.to.x)));

		const links = routes.map(route => {
			const points = [ route.from, { x: route.from.x, y: route.from.y + stubHeight } ];
			route.passes.forEach(pass => {
				const lanes = gapRoutes[`${pass.rowIndex} ${pass.gapIndex}`];
				const x = getGapLeft(pass.rowIndex, pass.gapIndex) + (gapWidth * (lanes.indexOf(route) + 1) / (lanes.length + 1));
				points.push({ x: x, y: getRowTop(pass.rowIndex) });
				points.push({ x: x, y: getRowTop(pass.rowIndex) + rowHeight });
			});
			points.push({ x: route.to.x, y: route.to.y - stubHeight });
			points.push(route.to);

			return {
				fromID: route.fromID,
				toID: route.link.plotID,
				label: route.link.label,
				points: points
			};
		});

		return {
			height: rows.length === 0 ? 0 : rowHeight * ((rows.length * 2) - 1),
			boxes: boxes,
			links: links,
			looseIDs: PlotGraphLogic.getLooseIDs(plot)
		};
	};
}
