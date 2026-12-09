import { Sourcebook, SourcebookElementKind } from '@/models/sourcebook';
import { Element } from '@/models/element';
import { Hero } from '@/models/hero';
import { LibraryLogic } from '@/logic/library-logic';
import { SourcebookLogic } from '@/logic/sourcebook-logic';

export type RecentEntry =
	{ type: 'hero', id: string }
	| { type: 'element', kind: SourcebookElementKind, id: string };

export type RecentItem =
	{ type: 'hero', hero: Hero }
	| { type: 'element', kind: SourcebookElementKind, element: Element };

/**
 * The heroes and Library elements most recently opened, newest first.
 *
 * Kept in localStorage rather than in Options: it changes on every page view, and Options are
 * saved through the data manager (and, for patrons, to the warehouse) - and what you looked at
 * last is a fact about this device, not something to carry between them.
 *
 * Only IDs are stored. Names are looked up when the list is shown, so renames show through, and
 * anything deleted, or in a sourcebook that's since been hidden, simply drops out.
 */
export class RecentLogic {
	static readonly KEY = 'forgesteel-recent';
	static readonly MAX = 10;

	static getEntries = (): RecentEntry[] => {
		try {
			const parsed: unknown = JSON.parse(localStorage.getItem(RecentLogic.KEY) || '[]');
			return Array.isArray(parsed) ? parsed.filter(RecentLogic.isEntry) : [];
		} catch {
			return [];
		}
	};

	static add = (entry: RecentEntry) => {
		const entries = [
			entry,
			...RecentLogic.getEntries().filter(e => !RecentLogic.isSame(e, entry))
		];

		// More than are shown are kept, so that when one drops out (deleted, or its sourcebook
		// hidden) the list doesn't come up short
		localStorage.setItem(RecentLogic.KEY, JSON.stringify(entries.slice(0, RecentLogic.MAX * 2)));
	};

	static clear = () => {
		localStorage.removeItem(RecentLogic.KEY);
	};

	/** The entries that still exist, newest first, at most MAX of them. */
	static getItems = (heroes: Hero[], sourcebooks: Sourcebook[]): RecentItem[] => {
		const items: RecentItem[] = [];

		RecentLogic.getEntries().forEach(entry => {
			if (entry.type === 'hero') {
				const hero = heroes.find(h => h.id === entry.id);
				if (hero) {
					items.push({ type: 'hero', hero: hero });
				}
			} else {
				const element = RecentLogic.findElement(entry.kind, entry.id, sourcebooks);
				if (element) {
					items.push({ type: 'element', kind: entry.kind, element: element });
				}
			}
		});

		return items.slice(0, RecentLogic.MAX);
	};

	private static findElement = (kind: SourcebookElementKind, id: string, sourcebooks: Sourcebook[]) => {
		const found = SourcebookLogic.getElement(id, sourcebooks);
		if (found) {
			return found;
		}

		// Some elements live inside others rather than directly in a sourcebook, and the Library
		// lists them from there too
		switch (kind) {
			case 'culture':
				return LibraryLogic.getCultures(sourcebooks, '', true).find(e => e.id === id) ?? null;
			case 'project':
				return LibraryLogic.getProjects(sourcebooks, '', true, true).find(e => e.id === id) ?? null;
			case 'subclass':
				return LibraryLogic.getSubclasses(sourcebooks, '', true).find(e => e.id === id) ?? null;
		}

		return null;
	};

	private static isSame = (a: RecentEntry, b: RecentEntry) => {
		if ((a.type === 'element') && (b.type === 'element')) {
			return (a.kind === b.kind) && (a.id === b.id);
		}
		return (a.type === b.type) && (a.id === b.id);
	};

	private static isEntry = (value: unknown): value is RecentEntry => {
		if (!value || (typeof value !== 'object')) {
			return false;
		}

		const entry = value as Record<string, unknown>;
		if (typeof entry.id !== 'string') {
			return false;
		}

		return (entry.type === 'hero') || ((entry.type === 'element') && (typeof entry.kind === 'string'));
	};
}
