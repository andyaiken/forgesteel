import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { RecentLogic } from '@/logic/recent-logic';

// Tests run in vitest's node environment, so localStorage is stubbed by hand
let store: Record<string, string>;

beforeEach(() => {
	store = {};
	vi.stubGlobal('localStorage', {
		getItem: (key: string) => store[key] ?? null,
		setItem: (key: string, value: string) => { store[key] = value; },
		removeItem: (key: string) => { delete store[key]; }
	});
});

afterEach(() => {
	vi.unstubAllGlobals();
});

const createHero = (id: string, name: string) => {
	const hero = FactoryLogic.createHero();
	hero.id = id;
	hero.name = name;
	return hero;
};

describe('RecentLogic.add', () => {
	test('puts the newest entry first', () => {
		RecentLogic.add({ type: 'hero', id: 'a' });
		RecentLogic.add({ type: 'hero', id: 'b' });
		expect(RecentLogic.getEntries().map(e => e.id)).toEqual([ 'b', 'a' ]);
	});

	test('moves an entry that is viewed again to the front, rather than repeating it', () => {
		RecentLogic.add({ type: 'hero', id: 'a' });
		RecentLogic.add({ type: 'element', kind: 'kit', id: 'k' });
		RecentLogic.add({ type: 'hero', id: 'a' });
		expect(RecentLogic.getEntries()).toEqual([
			{ type: 'hero', id: 'a' },
			{ type: 'element', kind: 'kit', id: 'k' }
		]);
	});

	test('keeps a few spares beyond the number shown', () => {
		for (let n = 0; n < 20; n++) {
			RecentLogic.add({ type: 'hero', id: `h${n}` });
		}
		expect(RecentLogic.getEntries()).toHaveLength(RecentLogic.MAX * 2);
	});
});

describe('RecentLogic.getEntries', () => {
	test('is empty when nothing has been stored', () => {
		expect(RecentLogic.getEntries()).toEqual([]);
	});

	test('ignores storage that is not valid', () => {
		store[RecentLogic.KEY] = 'not json';
		expect(RecentLogic.getEntries()).toEqual([]);

		store[RecentLogic.KEY] = JSON.stringify([ { type: 'hero', id: 'a' }, { type: 'element', id: 'no-kind' }, 7, null ]);
		expect(RecentLogic.getEntries()).toEqual([ { type: 'hero', id: 'a' } ]);
	});
});

describe('RecentLogic.getItems', () => {
	test('resolves heroes and elements, and drops anything that no longer exists', () => {
		const kit = { ...FactoryLogic.createKit(), id: 'kit-1', name: 'My Kit' };
		const sourcebook = { ...FactoryLogic.createSourcebook(), kits: [ kit ] };
		const hero = createHero('hero-1', 'Lliarion');

		RecentLogic.add({ type: 'hero', id: 'deleted-hero' });
		RecentLogic.add({ type: 'element', kind: 'kit', id: 'kit-1' });
		RecentLogic.add({ type: 'element', kind: 'kit', id: 'deleted-kit' });
		RecentLogic.add({ type: 'hero', id: 'hero-1' });

		const items = RecentLogic.getItems([ hero ], [ sourcebook ]);
		expect(items.map(i => i.type === 'hero' ? i.hero.name : i.element.name)).toEqual([ 'Lliarion', 'My Kit' ]);
	});

	test('shows at most MAX items, filling in from the spares when some have gone', () => {
		const heroes = Array.from({ length: 12 }, (_, n) => createHero(`h${n}`, `Hero ${n}`));
		heroes.forEach(h => RecentLogic.add({ type: 'hero', id: h.id }));

		// The two most recent are deleted
		const items = RecentLogic.getItems(heroes.slice(0, 10), []);
		expect(items.map(i => i.type === 'hero' ? i.hero.id : '')).toEqual([ 'h9', 'h8', 'h7', 'h6', 'h5', 'h4', 'h3', 'h2', 'h1', 'h0' ]);
	});
});
