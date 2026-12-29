export interface StandeeOutline {
	// The cut line, as [ x, y ] in cells from the top left, going round clockwise. It isn't closed: the last point joins the first.
	points: [ number, number ][];
	// The middle of the foot, which stands in the middle of the base
	footX: number;
	// Where the card stops and the tab that goes into the base begins
	footY: number;
}

interface Settings {
	// How wide the white border is
	border: number;
	// The widest the tab can be, and how far it goes down into the base
	tabWidth: number;
	tabDepth: number;
}

// How opaque a cell has to be (of 255) to count as part of the picture: soft shadows and glows are cut off
const SOLID = 100;
// Loose specks smaller than this share of the picture are left out
const SPECK = 0.005;

/**
 * Works out where to cut round a picture to make a paper standee of it, from how opaque each cell of it is.
 * There's a border all the way round; gaps inside are left as card, pieces that don't touch are joined by a strip,
 * and there's a tab at the foot to go into a base.
 */
export class StandeeLogic {
	/**
	 * The picture needs clear space round it: at least the border, or below it the tab, with a few cells to spare.
	 * Returns null if there's nothing in the picture.
	 */
	static getOutline = (alpha: ArrayLike<number>, width: number, height: number, settings: Settings): StandeeOutline | null => {
		let picture = new Uint8Array(width * height);
		for (let n = 0; n < picture.length; ++n) {
			picture[n] = alpha[n] >= SOLID ? 1 : 0;
		}

		const pieces = StandeeLogic.getPieces(picture, width, height);
		const total = pieces.reduce((sum, p) => sum + p.length, 0);
		if (total === 0) {
			return null;
		}
		picture = new Uint8Array(width * height);
		pieces.filter(p => p.length >= total * SPECK).forEach(p => p.forEach(n => picture[n] = 1));

		const card = new Uint8Array(width * height);
		StandeeLogic.getEdge(picture, width, height).forEach(n => StandeeLogic.stamp(card, width, height, n % width, Math.floor(n / width), settings.border));
		picture.forEach((solid, n) => {
			if (solid) {
				card[n] = 1;
			}
		});

		StandeeLogic.join(card, width, height, Math.max(settings.border * 0.6, 2));
		const foot = StandeeLogic.addTab(card, width, height, settings);
		StandeeLogic.fillHoles(card, width, height);

		return {
			points: StandeeLogic.smooth(StandeeLogic.trace(card, width, height)),
			footX: foot.x,
			footY: foot.y
		};
	};

	// The separate pieces of a picture, biggest first
	private static getPieces = (cells: Uint8Array, width: number, height: number) => {
		const seen = new Uint8Array(cells.length);
		const pieces: number[][] = [];
		for (let start = 0; start < cells.length; ++start) {
			if (!cells[start] || seen[start]) {
				continue;
			}
			const piece = [ start ];
			seen[start] = 1;
			for (let n = 0; n < piece.length; ++n) {
				StandeeLogic.getNeighbours(piece[n], width, height).forEach(next => {
					if (cells[next] && !seen[next]) {
						seen[next] = 1;
						piece.push(next);
					}
				});
			}
			pieces.push(piece);
		}
		return pieces.sort((a, b) => b.length - a.length);
	};

	private static getNeighbours = (n: number, width: number, height: number) => {
		const x = n % width;
		const neighbours: number[] = [];
		if (x > 0) {
			neighbours.push(n - 1);
		}
		if (x < width - 1) {
			neighbours.push(n + 1);
		}
		if (n >= width) {
			neighbours.push(n - width);
		}
		if (n < width * (height - 1)) {
			neighbours.push(n + width);
		}
		return neighbours;
	};

	// The filled cells with an empty one beside them
	private static getEdge = (cells: Uint8Array, width: number, height: number) => {
		const edge: number[] = [];
		cells.forEach((solid, n) => {
			if (solid && StandeeLogic.getNeighbours(n, width, height).some(next => !cells[next])) {
				edge.push(n);
			}
		});
		return edge;
	};

	private static stamp = (cells: Uint8Array, width: number, height: number, cx: number, cy: number, radius: number) => {
		for (let y = Math.max(Math.ceil(cy - radius), 0); y <= Math.min(cy + radius, height - 1); ++y) {
			for (let x = Math.max(Math.ceil(cx - radius), 0); x <= Math.min(cx + radius, width - 1); ++x) {
				if (((x - cx) ** 2) + ((y - cy) ** 2) <= radius ** 2) {
					cells[(y * width) + x] = 1;
				}
			}
		}
	};

	// Joins each loose piece to the biggest one, with a strip across the narrowest gap
	private static join = (cells: Uint8Array, width: number, height: number, radius: number) => {
		let pieces = StandeeLogic.getPieces(cells, width, height);
		while (pieces.length > 1) {
			const main = new Uint8Array(cells.length);
			pieces[0].forEach(n => main[n] = 1);
			const loose = new Uint8Array(cells.length);
			pieces[1].forEach(n => loose[n] = 1);

			const mainEdge = StandeeLogic.getEdge(main, width, height).map(n => [ n % width, Math.floor(n / width) ]);
			// (Where the gap is as narrow all along, the strip goes in the middle of the piece)
			const middle = [ 0, 0 ];
			pieces[1].forEach(n => {
				middle[0] += (n % width) / pieces[1].length;
				middle[1] += Math.floor(n / width) / pieces[1].length;
			});
			let gap = { distance: Infinity, from: [ 0, 0 ], to: [ 0, 0 ] };
			StandeeLogic.getEdge(loose, width, height).map(n => [ n % width, Math.floor(n / width) ]).forEach(from => {
				const offset = 0.1 * (((from[0] - middle[0]) ** 2) + ((from[1] - middle[1]) ** 2));
				mainEdge.forEach(to => {
					const distance = ((from[0] - to[0]) ** 2) + ((from[1] - to[1]) ** 2) + offset;
					if (distance < gap.distance) {
						gap = { distance: distance, from: from, to: to };
					}
				});
			});

			const steps = Math.max(Math.ceil(Math.hypot(gap.from[0] - gap.to[0], gap.from[1] - gap.to[1])), 1);
			for (let step = 0; step <= steps; ++step) {
				const t = step / steps;
				StandeeLogic.stamp(cells, width, height, Math.round(gap.from[0] + ((gap.to[0] - gap.from[0]) * t)), Math.round(gap.from[1] + ((gap.to[1] - gap.from[1]) * t)), radius);
			}
			pieces = StandeeLogic.getPieces(cells, width, height);
		}
	};

	// Adds the tab under whatever reaches the ground, joining up feet that are apart
	private static addTab = (cells: Uint8Array, width: number, height: number, settings: Settings) => {
		const rows: number[] = [];
		cells.forEach((solid, n) => {
			if (solid) {
				rows.push(Math.floor(n / width));
			}
		});
		const top = rows[0];
		const bottom = rows[rows.length - 1];

		let left = width;
		let right = 0;
		for (let y = Math.round(bottom - ((bottom - top) * 0.08)); y <= bottom; ++y) {
			for (let x = 0; x < width; ++x) {
				if (cells[(y * width) + x]) {
					left = Math.min(left, x);
					right = Math.max(right, x);
				}
			}
		}

		const middle = (left + right) / 2;
		// (However dainty the foot, the tab is wide enough to hold the card up)
		const half = Math.max(Math.min((right - left) / 2, settings.tabWidth / 2), settings.tabWidth / 4);
		for (let y = Math.max(bottom - Math.round(settings.border), 0); y <= Math.min(bottom + settings.tabDepth, height - 1); ++y) {
			for (let x = Math.max(Math.round(middle - half), 0); x <= Math.min(middle + half, width - 1); ++x) {
				cells[(y * width) + x] = 1;
			}
		}

		return { x: middle + 0.5, y: bottom + 1 };
	};

	// Whatever can't be reached from outside is filled in
	private static fillHoles = (cells: Uint8Array, width: number, height: number) => {
		const outside = new Uint8Array(cells.length);
		const queue: number[] = [];
		const reach = (n: number) => {
			if (!cells[n] && !outside[n]) {
				outside[n] = 1;
				queue.push(n);
			}
		};
		for (let x = 0; x < width; ++x) {
			reach(x);
			reach((width * (height - 1)) + x);
		}
		for (let y = 0; y < height; ++y) {
			reach(y * width);
			reach((y * width) + width - 1);
		}
		for (let n = 0; n < queue.length; ++n) {
			StandeeLogic.getNeighbours(queue[n], width, height).forEach(reach);
		}
		outside.forEach((out, n) => cells[n] = out ? 0 : 1);
	};

	// Walks round the outside, corner to corner, with the card on the right
	private static trace = (cells: Uint8Array, width: number, height: number) => {
		const isSolid = (x: number, y: number) => (x >= 0) && (y >= 0) && (x < width) && (y < height) && (cells[(y * width) + x] === 1);
		const directions = [ [ 1, 0 ], [ 0, 1 ], [ -1, 0 ], [ 0, -1 ] ];
		// Whether there's card to the right of a step from a corner, and none to its left
		const canStep = (x: number, y: number, d: number) => {
			switch (d) {
				case 0:
					return isSolid(x, y) && !isSolid(x, y - 1);
				case 1:
					return isSolid(x - 1, y) && !isSolid(x, y);
				case 2:
					return isSolid(x - 1, y - 1) && !isSolid(x - 1, y);
				default:
					return isSolid(x, y - 1) && !isSolid(x - 1, y - 1);
			}
		};

		// The first filled cell has nothing above it, so its top edge is on the outside
		const first = cells.indexOf(1);
		const start = [ first % width, Math.floor(first / width) ];
		const points: [ number, number ][] = [];
		let [ x, y ] = start;
		let direction = 0;
		do {
			points.push([ x, y ]);
			x += directions[direction][0];
			y += directions[direction][1];
			// Right if it can, then straight on, then left
			const from = direction;
			direction = [ 1, 0, 3 ].map(turn => (from + turn) % 4).find(d => canStep(x, y, d))!;
		} while ((x !== start[0]) || (y !== start[1]) || (direction !== 0));
		return points;
	};

	// Takes the steps out of the line, as scissors would, and thins it out
	private static smooth = (points: [ number, number ][]) => {
		const count = points.length;
		let line = points;
		for (let pass = 0; pass < 2; ++pass) {
			const from = line;
			line = from.map((_, n) => {
				let x = 0;
				let y = 0;
				for (let offset = -3; offset <= 3; ++offset) {
					const p = from[(n + offset + count) % count];
					x += p[0] / 7;
					y += p[1] / 7;
				}
				return [ x, y ];
			});
		}
		return line.filter((_, n) => n % 2 === 0);
	};
};
