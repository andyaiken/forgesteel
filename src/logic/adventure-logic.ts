import { Plot, PlotContent, PlotContentReference } from '@/models/plot';
import { Adventure } from '@/models/adventure';
import { Element } from '@/models/element';
import { EncounterDifficultyLogic } from '@/logic/encounter-difficulty-logic';
import { PlotGraphLogic } from '@/logic/plot-graph-logic';
import { Session } from '@/models/session';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { Utils } from '@/utils/utils';

// What a piece of a plot point's content is, for showing at a glance what the point holds
export type PlotContentKind = 'text' | 'read-aloud' | 'director' | 'image' | 'roll' | 'adventure' | 'encounter' | 'montage' | 'negotiation' | 'tactical-map' | 'element';

export interface PlotSummary {
	// The kinds of content the plot point holds, each listed once, in the order they first appear (read-aloud text counts as text)
	kinds: PlotContentKind[];
	// The names of the library elements attached to it
	elements: string[];
	// How many library elements are attached to it that can no longer be found
	missing: number;
	// The victories to be won in it, counting the plot points inside it
	victories: number;
	// How many plot points are inside it
	inside: number;
	// Whether there's nothing to it but a name: no description, no content, and no plot points inside
	empty: boolean;
}

export interface PlotFlow {
	// Whether any of the plot's points are linked at all
	linked: boolean;
	// The points that are linked onwards but have nothing leading to them, and those with nothing leading on from them
	startIDs: string[];
	endIDs: string[];
	// The points with no links to or from them
	looseIDs: string[];
}

export interface PlotSearchResult {
	plot: Plot;
	// The text it was found in, when the plot point's name alone doesn't account for it
	context: string;
}

// Where a plot point sits: the plot point (or the adventure's plot) that holds it, and its place among that one's points
export interface PlotPosition {
	parentID: string;
	index: number;
}

// The kinds of element that can be made from inside a plot point, and attached to it as they're made
export type PlotElementKind = 'encounter' | 'montage' | 'negotiation' | 'tactical-map';

// A plot point's place in the adventure read through from start to finish
export interface PlotReadingEntry {
	plot: Plot;
	// Its section number: '2' for the second at the top level, '2.1' for the first inside that one
	number: string;
	// How many plot points it's inside
	depth: number;
}

// Something about a plot point that likely wants seeing to before the adventure is run
export interface PlotIssue {
	plot: Plot;
	text: string;
}

// The plot points that lead to a plot point, and those it leads on to, which together make up every route through it
export interface PlotRoute {
	upstreamIDs: string[];
	downstreamIDs: string[];
}

// The fewest and most victories to be won on a route through a plot, from a start to an end
export interface PlotVictoryRange {
	min: number;
	max: number;
}

export class AdventureLogic {
	// An adventure can include other adventures, and two can include each other. The chain is the IDs of the adventures
	// that led to this one; an adventure already in it is being counted further up, so it counts for nothing here.
	// Without that, a loop of adventures would be followed round forever
	static getVictories = (adventure: Adventure, sourcebooks: Sourcebook[], chain: string[] = []) => {
		if (chain.includes(adventure.id)) {
			return 0;
		}

		return AdventureLogic.getVictoriesForPlot(adventure.plot, adventure.party.count, adventure.party.level, sourcebooks, [ ...chain, adventure.id ]);
	};

	static getVictoriesForPlot = (plot: Plot, heroCount: number, heroLevel: number, sourcebooks: Sourcebook[], chain: string[] = []) => {
		let victories = 0;

		plot.content
			.filter(pc => pc.contentType === 'reference')
			.forEach(pc => {
				switch (pc.type) {
					case 'adventure': {
						const adventure = SourcebookLogic.getAdventures(sourcebooks).find(a => a.id === pc.contentID);
						if (adventure) {
							victories += AdventureLogic.getVictories(adventure, sourcebooks, chain);
						}
						break;
					}
					case 'encounter': {
						const encounter = SourcebookLogic.getEncounters(sourcebooks).find(e => e.id === pc.contentID);
						if (encounter) {
							victories += EncounterDifficultyLogic.assess(encounter, sourcebooks, { count: heroCount, level: heroLevel, victories: 0 }).victories;
						}
						break;
					}
					case 'montage': {
						const montage = SourcebookLogic.getMontages(sourcebooks).find(m => m.id === pc.contentID);
						if (montage) {
							victories += EncounterDifficultyLogic.getVictories(montage.difficulty);
						}
						break;
					}
					case 'negotiation': {
						const negotiation = SourcebookLogic.getNegotiations(sourcebooks).find(n => n.id === pc.contentID);
						if (negotiation) {
							victories += 1;
						}
						break;
					}
				}
			});

		plot.plots.forEach(subplot => {
			victories += AdventureLogic.getVictoriesForPlot(subplot, heroCount, heroLevel, sourcebooks, chain);
		});

		return victories;
	};

	static getContentIDs = (plot: Plot) => {
		return AdventureLogic
			.getAllPlotPoints(plot)
			.flatMap(p => p.content)
			.filter(c => c.contentType === 'reference')
			.map(c => c.contentID)
			.filter(id => id !== null);
	};

	static getAllPlotPoints = (plot: Plot | undefined) => {
		const list: Plot[] = [];

		const addPoints = (plot: Plot | undefined) => {
			if (plot) {
				list.push(plot);
				plot.plots.forEach(addPoints);
			}
		};

		addPoints(plot);
		return list;
	};

	static getPlotPoint = (plot: Plot, plotPointID: string) => {
		return AdventureLogic.getAllPlotPoints(plot).find(p => p.id === plotPointID);
	};

	static getPlotPointParent = (plot: Plot, plotPointID: string) => {
		return AdventureLogic.getAllPlotPoints(plot).find(p => p.plots.map(pp => pp.id).includes(plotPointID));
	};

	// The way down to a plot point: the adventure's plot first, then each plot point that holds the next, ending with the point itself
	static getPath = (plot: Plot, plotPointID: string) => {
		const path: Plot[] = [];

		let current = AdventureLogic.getPlotPoint(plot, plotPointID);
		while (current) {
			path.unshift(current);
			current = AdventureLogic.getPlotPointParent(plot, current.id);
		}

		return path;
	};

	static getDownstreamPlotPoints = (plot: Plot, plotPointID: string) => {
		const downstream: Plot[] = [];

		const traverse = (id: string) => {
			const p = plot.plots.find(p => p.id === id);
			if (p) {
				if (!downstream.some(x => x.id === p.id)) {
					downstream.push(p);
				}
				p.links.forEach(l => traverse(l.plotID));
			}
		};

		traverse(plotPointID);

		return downstream;
	};

	static getUpstreamPlotPoints = (plot: Plot, plotPointID: string) => {
		return plot.plots.filter(p => {
			const down = AdventureLogic.getDownstreamPlotPoints(plot, p.id).map(dsp => dsp.id);
			return down.includes(plotPointID);
		});
	};

	///////////////////////////////////////////////////////////////////////////
	// What a plot point holds

	static getContentKind = (content: PlotContent): PlotContentKind => {
		switch (content.contentType) {
			case 'text':
				switch (content.format) {
					case 'read-aloud':
						return 'read-aloud';
					case 'director':
						return 'director';
				}
				return 'text';
			case 'image':
				return 'image';
			case 'roll':
				return 'roll';
			case 'reference':
				switch (content.type) {
					case 'adventure':
					case 'encounter':
					case 'montage':
					case 'negotiation':
					case 'tactical-map':
						return content.type;
				}
				return 'element';
		}
	};

	static getContentKindName = (kind: PlotContentKind) => {
		switch (kind) {
			case 'text':
				return 'Text';
			case 'read-aloud':
				return 'Read-aloud Text';
			case 'director':
				return 'Director Note';
			case 'image':
				return 'Picture';
			case 'roll':
				return 'Power Roll';
			case 'adventure':
				return 'Adventure';
			case 'encounter':
				return 'Encounter';
			case 'montage':
				return 'Montage';
			case 'negotiation':
				return 'Negotiation';
			case 'tactical-map':
				return 'Tactical Map';
			case 'element':
				return 'Library Element';
		}
	};

	// The library element attached to a plot point, or null if it's no longer in any of the sourcebooks
	static getReferencedElement = (reference: PlotContentReference, sourcebooks: Sourcebook[]): Element | null => {
		const find = (elements: Element[]) => elements.find(e => e.id === reference.contentID) || null;

		// The kinds attached most often are looked up directly, as going through every element of every kind is slow
		switch (reference.type) {
			case 'adventure':
				return find(sourcebooks.flatMap(sb => sb.adventures));
			case 'encounter':
				return find(sourcebooks.flatMap(sb => sb.encounters));
			case 'montage':
				return find(sourcebooks.flatMap(sb => sb.montages));
			case 'negotiation':
				return find(sourcebooks.flatMap(sb => sb.negotiations));
			case 'tactical-map':
				return find(sourcebooks.flatMap(sb => sb.tacticalMaps));
		}

		return SourcebookLogic.getElement(reference.contentID, sourcebooks);
	};

	// What to say in place of an attached library element that's no longer in any of the sourcebooks
	static getMissingText = (reference: PlotContentReference) => {
		const kind = reference.type.split('-').join(' ');
		return `The ${kind} attached here can't be found. It may have been deleted, or its sourcebook may have been removed.`;
	};

	static getSummary = (plot: Plot, adventure: Adventure, sourcebooks: Sourcebook[]): PlotSummary => {
		const kinds: PlotContentKind[] = [];
		const elements: string[] = [];
		let missing = 0;

		plot.content.forEach(content => {
			// At a glance, read-aloud text is just text
			let kind = AdventureLogic.getContentKind(content);
			if (kind === 'read-aloud') {
				kind = 'text';
			}
			if (kind === 'director') {
				kind = 'text';
			}
			if (!kinds.includes(kind)) {
				kinds.push(kind);
			}

			if (content.contentType === 'reference') {
				const element = AdventureLogic.getReferencedElement(content, sourcebooks);
				if (element) {
					elements.push(element.name || 'Unnamed');
				} else {
					missing += 1;
				}
			}
		});

		return {
			kinds: kinds,
			elements: elements,
			missing: missing,
			// The adventure is already being counted, so one that leads back to it through another adds nothing
			victories: AdventureLogic.getVictoriesForPlot(plot, adventure.party.count, adventure.party.level, sourcebooks, [ adventure.id ]),
			inside: plot.plots.length,
			empty: !plot.description && (plot.content.length === 0) && (plot.plots.length === 0)
		};
	};

	// The first line of a piece of text that has anything on it, without its markdown
	static getFirstLine = (text: string) => {
		const lines = text
			.split('\n')
			.map(AdventureLogic.getPlainText);

		return lines.find(line => !!line) || '';
	};

	static getPlainText = (text: string) => {
		return text
			.replace(/<[^>]+>/g, ' ')
			.replace(/&#x20;/g, ' ')
			.replace(/[*_#>`]/g, '')
			.replace(/\s+/g, ' ')
			.trim();
	};

	///////////////////////////////////////////////////////////////////////////
	// How a plot's points lead on from one another

	static getFlow = (plot: Plot): PlotFlow => {
		const ids = plot.plots.map(p => p.id);

		// Only links to the plot's own points count; a link to anything else leads nowhere
		const getLinks = (p: Plot) => p.links.filter(l => ids.includes(l.plotID));
		const targetIDs = plot.plots.flatMap(p => getLinks(p).map(l => l.plotID));

		const leadsOn = (p: Plot) => getLinks(p).length > 0;
		const isLedTo = (p: Plot) => targetIDs.includes(p.id);

		return {
			linked: targetIDs.length > 0,
			startIDs: plot.plots.filter(p => leadsOn(p) && !isLedTo(p)).map(p => p.id),
			endIDs: plot.plots.filter(p => !leadsOn(p) && isLedTo(p)).map(p => p.id),
			looseIDs: plot.plots.filter(p => !leadsOn(p) && !isLedTo(p)).map(p => p.id)
		};
	};

	// Whether one of a plot's points can be linked on to another. A link back to a point that leads here
	// would send the plot round in a circle, which has no first point to draw
	static canLink = (plot: Plot, fromID: string, toID: string) => {
		const from = plot.plots.find(p => p.id === fromID);
		const to = plot.plots.find(p => p.id === toID);
		if (!from || !to || (from === to)) {
			return false;
		}

		if (from.links.some(l => l.plotID === toID)) {
			return false;
		}

		return !AdventureLogic.getDownstreamPlotPoints(plot, toID).some(p => p.id === fromID);
	};

	// The links of a plot that lead to its own points (a link to anything else leads nowhere)
	static getLinkedIDs = (plot: Plot, point: Plot) => {
		const ids = plot.plots.map(p => p.id);
		return point.links.map(l => l.plotID).filter(id => ids.includes(id));
	};

	// Every route through one of a plot's points: the points that lead to it, and those it leads on to.
	// Neither includes the point itself
	static getRoute = (plot: Plot, plotPointID: string): PlotRoute => {
		const follow = (id: string, next: (id: string) => string[]) => {
			const found: string[] = [];
			const visit = (current: string) => {
				next(current).forEach(n => {
					// A plot that goes round in a circle mustn't be followed round it forever
					if ((n !== plotPointID) && !found.includes(n)) {
						found.push(n);
						visit(n);
					}
				});
			};
			visit(id);
			return found;
		};

		const onwards = (id: string) => {
			const point = plot.plots.find(p => p.id === id);
			return point ? AdventureLogic.getLinkedIDs(plot, point) : [];
		};
		const backwards = (id: string) => plot.plots.filter(p => AdventureLogic.getLinkedIDs(plot, p).includes(id)).map(p => p.id);

		return {
			upstreamIDs: follow(plotPointID, backwards),
			downstreamIDs: follow(plotPointID, onwards)
		};
	};

	// Whether a link between two of a plot's points is on a route through the given point
	static isOnRoute = (route: PlotRoute, plotPointID: string, fromID: string, toID: string) => {
		const before = [ ...route.upstreamIDs, plotPointID ];
		const after = [ plotPointID, ...route.downstreamIDs ];
		return (before.includes(fromID) && before.includes(toID)) || (after.includes(fromID) && after.includes(toID));
	};

	// The fewest and most victories on a route through a plot, from a start to an end, given what each point is worth.
	// A plot with no links has no routes, so it has no range
	static getVictoryRange = (plot: Plot, getVictories: (point: Plot) => number): PlotVictoryRange | null => {
		const flow = AdventureLogic.getFlow(plot);
		if (!flow.linked) {
			return null;
		}

		// The fewest and most to be won from each point to the end of its route, worked out once for each
		const found: { [id: string]: PlotVictoryRange } = {};
		const visiting: string[] = [];
		const getRange = (point: Plot): PlotVictoryRange => {
			if (found[point.id]) {
				return found[point.id];
			}

			visiting.push(point.id);
			const own = getVictories(point);
			const onward = AdventureLogic.getLinkedIDs(plot, point)
				// A link back round to a point already on this route would go on forever, so it's not taken
				.filter(id => !visiting.includes(id))
				.map(id => plot.plots.find(p => p.id === id))
				.filter(p => !!p)
				.map(getRange);
			visiting.pop();

			const range = onward.length > 0 ?
				{ min: own + Math.min(...onward.map(r => r.min)), max: own + Math.max(...onward.map(r => r.max)) }
				: { min: own, max: own };
			found[point.id] = range;
			return range;
		};

		const starts = plot.plots.filter(p => flow.startIDs.includes(p.id)).map(getRange);
		if (starts.length === 0) {
			return null;
		}

		return {
			min: Math.min(...starts.map(r => r.min)),
			max: Math.max(...starts.map(r => r.max))
		};
	};

	// What likely wants seeing to in an adventure, in the order it's read
	static getIssues = (adventure: Adventure, sourcebooks: Sourcebook[]): PlotIssue[] => {
		const issues: PlotIssue[] = [];

		AdventureLogic.getReadingOrder(adventure.plot).forEach(entry => {
			const point = entry.plot;

			if (!point.name.trim()) {
				issues.push({ plot: point, text: 'It has no name' });
			}

			const parent = AdventureLogic.getPlotPointParent(adventure.plot, point.id);
			if (parent) {
				const flow = AdventureLogic.getFlow(parent);
				if (flow.linked && flow.looseIDs.includes(point.id)) {
					issues.push({ plot: point, text: 'Nothing leads to it, and it leads nowhere' });
				}
			}

			const missing = point.content
				.filter(c => c.contentType === 'reference')
				.filter(c => !AdventureLogic.getReferencedElement(c, sourcebooks))
				.length;
			if (missing > 0) {
				issues.push({ plot: point, text: missing === 1 ? 'Something attached to it can\'t be found' : `${missing} things attached to it can't be found` });
			}
		});

		return issues;
	};

	///////////////////////////////////////////////////////////////////////////
	// Finding things in an adventure

	// Everything in a plot point that can be searched, apart from its name
	static getSearchSources = (plot: Plot, sourcebooks: Sourcebook[]) => {
		const sources = [ plot.description ];

		plot.content.forEach(content => {
			switch (content.contentType) {
				case 'text':
					sources.push(content.text);
					break;
				case 'image':
					sources.push(content.title);
					break;
				case 'roll':
					sources.push(content.roll.tier1, content.roll.tier2, content.roll.tier3);
					break;
				case 'reference': {
					const element = AdventureLogic.getReferencedElement(content, sourcebooks);
					if (element) {
						sources.push(element.name);
					}
					break;
				}
			}
		});

		return sources.map(AdventureLogic.getPlainText).filter(source => !!source);
	};

	// The plot points, at any depth, that have every word of the search term somewhere in them
	static find = (adventure: Adventure, sourcebooks: Sourcebook[], searchTerm: string): PlotSearchResult[] => {
		const words = searchTerm.toLowerCase().split(' ').filter(word => !!word);
		if (words.length === 0) {
			return [];
		}

		const results: PlotSearchResult[] = [];

		AdventureLogic.getAllPlotPoints(adventure.plot)
			.filter(p => p.id !== adventure.plot.id)
			.forEach(p => {
				const name = p.name.toLowerCase();
				const sources = AdventureLogic.getSearchSources(p, sourcebooks);
				const everything = [ name, ...sources ].join('\n').toLowerCase();
				if (words.every(word => everything.includes(word))) {
					// Show where it was found, unless the name says it all
					const inName = words.every(word => name.includes(word));
					const source = inName ? undefined : sources.find(s => words.some(word => !name.includes(word) && s.toLowerCase().includes(word)));
					results.push({
						plot: p,
						context: source ? AdventureLogic.getSnippet(source, words) : ''
					});
				}
			});

		return results;
	};

	// Whether an adventure has the search term anywhere in it: in what it says about itself, or in any of its plot points
	static matches = (adventure: Adventure, sourcebooks: Sourcebook[], searchTerm: string) => {
		const sources = [
			adventure.name,
			adventure.description,
			...adventure.introduction.flatMap(section => [ section.name, section.description ])
		];

		return Utils.textMatches(sources, searchTerm) || (AdventureLogic.find(adventure, sourcebooks, searchTerm).length > 0);
	};

	// A short stretch of a text, around the first of the words that are in it
	static getSnippet = (text: string, words: string[]) => {
		const lower = text.toLowerCase();
		const indexes = words.map(word => lower.indexOf(word)).filter(index => index !== -1);
		const index = indexes.length > 0 ? Math.min(...indexes) : 0;

		let start = Math.max(0, index - 30);
		let end = Math.min(text.length, index + 60);

		// Cut between words, not through them
		if (start > 0) {
			const space = text.indexOf(' ', start);
			if ((space !== -1) && (space < index)) {
				start = space + 1;
			}
		}
		if (end < text.length) {
			const space = text.lastIndexOf(' ', end);
			if (space > index) {
				end = space;
			}
		}

		return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`;
	};

	///////////////////////////////////////////////////////////////////////////
	// Changing a plot. These change the plot they're given, so give them a copy

	// Adds a plot point for each name, in a line: the first follows the previous point (if there is one),
	// and each of the others follows the one before it. They're listed straight after the point they follow,
	// or at the end if they follow nothing
	static addPlotPoints = (plot: Plot, parentID: string, names: string[], previousID?: string) => {
		const parent = AdventureLogic.getPlotPoint(plot, parentID);
		if (!parent) {
			return [];
		}

		let previous = parent.plots.find(p => p.id === previousID);
		let index = previous ? parent.plots.indexOf(previous) + 1 : parent.plots.length;

		return names.map(name => {
			const point: Plot = {
				id: Utils.guid(),
				name: name,
				description: '',
				content: [],
				plots: [],
				links: []
			};
			parent.plots.splice(index, 0, point);
			index += 1;

			if (previous) {
				previous.links.push({ id: Utils.guid(), plotID: point.id, label: '' });
			}
			previous = point;

			return point;
		});
	};

	// Whether a plot point can be put inside another. It can't go inside itself, or inside anything it holds
	static canMoveInto = (plot: Plot, plotPointID: string, parentID: string) => {
		const point = AdventureLogic.getPlotPoint(plot, plotPointID);
		const parent = AdventureLogic.getPlotPoint(plot, parentID);
		if (!point || !parent || (point.id === plot.id)) {
			return false;
		}

		return !AdventureLogic.getAllPlotPoints(point).some(p => p.id === parentID);
	};

	// Moves a plot point to a place among the points of a plot point (or of the adventure's plot).
	// The index is a place in that list as it stands before the move.
	// Links only run between the points of one plot, so a point that's moved to another loses its links
	static movePlotPoint = (plot: Plot, plotPointID: string, position: PlotPosition) => {
		const oldParent = AdventureLogic.getPlotPointParent(plot, plotPointID);
		const newParent = AdventureLogic.getPlotPoint(plot, position.parentID);
		if (!oldParent || !newParent || !AdventureLogic.canMoveInto(plot, plotPointID, position.parentID)) {
			return false;
		}

		const oldIndex = oldParent.plots.findIndex(p => p.id === plotPointID);
		const point = oldParent.plots[oldIndex];

		let newIndex = Math.max(0, Math.min(position.index, newParent.plots.length));
		if ((oldParent === newParent) && (oldIndex < newIndex)) {
			// Taking the point out moves everything after it up a place
			newIndex -= 1;
		}

		oldParent.plots.splice(oldIndex, 1);
		newParent.plots.splice(newIndex, 0, point);

		if (oldParent !== newParent) {
			point.links = [];
			oldParent.plots.forEach(p => {
				p.links = p.links.filter(l => l.plotID !== plotPointID);
			});
		}

		return true;
	};

	// Where a plot point would go if it were dropped on another: before it, after it, or inside it.
	// A point with others inside it has them listed straight after it, so 'after' puts the dropped point first among those
	static getDropPosition = (plot: Plot, plotPointID: string, targetID: string, where: 'before' | 'after' | 'inside'): PlotPosition | null => {
		const target = AdventureLogic.getPlotPoint(plot, targetID);
		const parent = AdventureLogic.getPlotPointParent(plot, targetID);
		if (!target || !parent || (plotPointID === targetID)) {
			return null;
		}

		const index = parent.plots.findIndex(p => p.id === targetID);

		let position: PlotPosition = { parentID: parent.id, index: index };
		switch (where) {
			case 'after':
				position = target.plots.length > 0 ? { parentID: target.id, index: 0 } : { parentID: parent.id, index: index + 1 };
				break;
			case 'inside':
				position = { parentID: target.id, index: target.plots.length };
				break;
		}

		return AdventureLogic.canMoveInto(plot, plotPointID, position.parentID) ? position : null;
	};

	// Where a plot point would go if it were moved one step: up or down among the points alongside it,
	// in to the point above it, or out to follow the point that holds it. Null if it can't go that way
	static getStep = (plot: Plot, plotPointID: string, direction: 'up' | 'down' | 'in' | 'out'): PlotPosition | null => {
		const parent = AdventureLogic.getPlotPointParent(plot, plotPointID);
		if (!parent) {
			return null;
		}

		const index = parent.plots.findIndex(p => p.id === plotPointID);

		switch (direction) {
			case 'up':
				return index > 0 ? { parentID: parent.id, index: index - 1 } : null;
			case 'down':
				return index < parent.plots.length - 1 ? { parentID: parent.id, index: index + 2 } : null;
			case 'in': {
				if (index === 0) {
					return null;
				}
				const above = parent.plots[index - 1];
				return { parentID: above.id, index: above.plots.length };
			}
			case 'out': {
				const grandparent = AdventureLogic.getPlotPointParent(plot, parent.id);
				if (!grandparent) {
					return null;
				}
				return { parentID: grandparent.id, index: grandparent.plots.findIndex(p => p.id === parent.id) + 1 };
			}
		}
	};

	// Adds a copy of a plot point straight after it, with everything it holds, and returns the copy.
	// The copy leads on to the same points as the original, but nothing leads to it. It's named as a copy,
	// so that the two can be told apart on the map
	static duplicatePlotPoint = (plot: Plot, plotPointID: string) => {
		const parent = AdventureLogic.getPlotPointParent(plot, plotPointID);
		if (!parent) {
			return null;
		}

		const index = parent.plots.findIndex(p => p.id === plotPointID);
		const copy = Utils.copy(parent.plots[index]);

		// Everything in the copy needs an ID of its own, and the links inside it have to lead to the copies
		const renumber = (p: Plot) => {
			const ids: { [oldID: string]: string } = {};
			p.plots.forEach(child => {
				ids[child.id] = Utils.guid();
				child.id = ids[child.id];
			});

			p.plots.forEach(child => {
				child.links.forEach(l => {
					l.id = Utils.guid();
					l.plotID = ids[l.plotID] || l.plotID;
				});
				child.content.forEach(c => c.id = Utils.guid());
				renumber(child);
			});
		};

		copy.id = Utils.guid();
		if (copy.name) {
			copy.name = `Copy of ${copy.name}`;
		}
		copy.links.forEach(l => l.id = Utils.guid());
		copy.content.forEach(c => c.id = Utils.guid());
		renumber(copy);

		parent.plots.splice(index + 1, 0, copy);
		return copy;
	};

	// Moves a piece of content from the plot point that holds it to the end of another
	static moveContent = (plot: Plot, contentID: string, plotPointID: string) => {
		const points = AdventureLogic.getAllPlotPoints(plot);
		const from = points.find(p => p.content.some(c => c.id === contentID));
		const to = points.find(p => p.id === plotPointID);
		if (!from || !to || (from === to)) {
			return false;
		}

		const content = from.content.find(c => c.id === contentID) as PlotContent;
		from.content = from.content.filter(c => c.id !== contentID);
		to.content.push(content);

		return true;
	};

	// The plot points in the order they're read in, from start to finish: those that are linked in the order the map
	// sets them out, from the top down, then those that aren't linked to anything. Each one is followed by the points
	// inside it, before going on to the next
	static getReadingOrder = (plot: Plot) => {
		const entries: PlotReadingEntry[] = [];

		const addPoints = (parent: Plot, prefix: string, depth: number) => {
			const ordered = PlotGraphLogic.getRows(parent).flat();
			const looseIDs = PlotGraphLogic.getLooseIDs(parent);
			parent.plots
				.filter(p => looseIDs.includes(p.id) || !ordered.includes(p))
				.forEach(p => ordered.push(p));

			ordered.forEach((p, n) => {
				const number = `${prefix}${n + 1}`;
				entries.push({ plot: p, number: number, depth: depth });
				addPoints(p, `${number}.`, depth + 1);
			});
		};

		addPoints(plot, '', 0);
		return entries;
	};

	///////////////////////////////////////////////////////////////////////////

	static getContentOptions = (session: Session) => {
		const options: { type: string, id: string, name: string }[] = [];

		session.encounters.forEach(e => options.push({ type: 'encounter', id: e.id, name: e.name || 'Unnamed Encounter' }));
		session.montages.forEach(m => options.push({ type: 'montage', id: m.id, name: m.name || 'Unnamed Montage' }));
		session.negotiations.forEach(n => options.push({ type: 'negotiation', id: n.id, name: n.name || 'Unnamed Negotiation' }));
		session.tacticalMaps.forEach(tm => options.push({ type: 'map', id: tm.id, name: tm.name || 'Unnamed Map' }));
		(session.regionMaps ?? []).forEach(rm => options.push({ type: 'region-map', id: rm.id, name: rm.name || 'Unnamed Regional Map' }));
		session.counters.forEach(c => options.push({ type: 'counter', id: c.id, name: c.name || 'Unnamed Counter' }));

		return options;
	};
}
