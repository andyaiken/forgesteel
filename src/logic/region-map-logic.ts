import { RegionMapPinLink, RegionMapPinLinkKind } from '@/models/region-map';
import { Adventure } from '@/models/adventure';
import { AdventureLogic } from '@/logic/adventure-logic';
import { Element } from '@/models/element';
import { Plot } from '@/models/plot';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';

/**
 * What a place's link leads to, once it's been found in the sourcebooks.
 */
export type RegionMapLinkTarget =
	{ kind: 'plot-point', name: string, adventure: Adventure, plot: Plot } |
	{ kind: Exclude<RegionMapPinLinkKind, 'plot-point'>, name: string, element: Element };

export interface RegionMapLinkOption {
	// The element's ID; for a plot point, the plot point's ID
	contentID: string;
	adventureID?: string;
	label: string;
}

export class RegionMapLogic {
	static linkKinds: { value: RegionMapPinLinkKind, label: string }[] = [
		{ value: 'plot-point', label: 'Plot point' },
		{ value: 'encounter', label: 'Encounter' },
		{ value: 'montage', label: 'Montage' },
		{ value: 'negotiation', label: 'Negotiation' },
		{ value: 'tactical-map', label: 'Tactical map' }
	];

	static getLinkKindName = (kind: RegionMapPinLinkKind) => {
		return RegionMapLogic.linkKinds.find(k => k.value === kind)?.label ?? kind;
	};

	/**
	 * The plot point a name refers to, with the adventure it's in: "Adventure › Plot point" (or just the adventure, for its plot as a whole).
	 */
	static getPlotPointName = (adventure: Adventure, plot: Plot) => {
		const adventureName = adventure.name || 'Unnamed Adventure';
		if (plot.id === adventure.plot.id) {
			return adventureName;
		}

		return `${adventureName} › ${plot.name || 'Unnamed Plot Point'}`;
	};

	/**
	 * What a link leads to, or null if that's no longer there (deleted, or in a sourcebook that's been hidden or removed).
	 */
	static getLinkTarget = (link: RegionMapPinLink, sourcebooks: Sourcebook[]): RegionMapLinkTarget | null => {
		switch (link.kind) {
			case 'plot-point': {
				const adventure = SourcebookLogic.getAdventures(sourcebooks).find(a => a.id === link.adventureID);
				const plot = adventure ? AdventureLogic.getPlotPoint(adventure.plot, link.contentID) : undefined;
				return adventure && plot ? { kind: 'plot-point', name: RegionMapLogic.getPlotPointName(adventure, plot), adventure: adventure, plot: plot } : null;
			}
			case 'encounter':
			case 'montage':
			case 'negotiation':
			case 'tactical-map': {
				const element = RegionMapLogic.getElements(link.kind, sourcebooks).find(e => e.id === link.contentID);
				return element ? { kind: link.kind, name: element.name || `Unnamed ${RegionMapLogic.getLinkKindName(link.kind)}`, element: element } : null;
			}
		}

		return null;
	};

	/**
	 * What a place can be linked to, of the given kind.
	 */
	static getLinkOptions = (kind: RegionMapPinLinkKind, sourcebooks: Sourcebook[]): RegionMapLinkOption[] => {
		if (kind === 'plot-point') {
			return SourcebookLogic.getAdventures(sourcebooks).flatMap(adventure => {
				return AdventureLogic.getAllPlotPoints(adventure.plot).map(plot => ({
					contentID: plot.id,
					adventureID: adventure.id,
					label: RegionMapLogic.getPlotPointName(adventure, plot)
				}));
			});
		}

		return RegionMapLogic.getElements(kind, sourcebooks).map(e => ({
			contentID: e.id,
			label: e.name || `Unnamed ${RegionMapLogic.getLinkKindName(kind)}`
		}));
	};

	private static getElements = (kind: Exclude<RegionMapPinLinkKind, 'plot-point'>, sourcebooks: Sourcebook[]): Element[] => {
		switch (kind) {
			case 'encounter':
				return SourcebookLogic.getEncounters(sourcebooks);
			case 'montage':
				return SourcebookLogic.getMontages(sourcebooks);
			case 'negotiation':
				return SourcebookLogic.getNegotiations(sourcebooks);
			case 'tactical-map':
				return SourcebookLogic.getTacticalMaps(sourcebooks);
		}
	};
}
