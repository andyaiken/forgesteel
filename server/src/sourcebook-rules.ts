import { type JsonObject, isObject } from './json.ts';

// Sourcebooks the GM has turned off for players (migration 008, decisions.md "Sourcebooks the GM turns off").
// They apply to players only: the GM's devices see and use every sourcebook.
// - A turned-off homebrew sourcebook isn't sent to players.
// - A turned-off built-in sourcebook (the app has its own copy) is added to each player's hidden sourcebooks,
//   so Forge Steel's Library hides it; the branded build also leaves it out of a hero's sourcebook choices.
// - A player's hero save is refused if it adds a turned-off sourcebook to the hero's sourcebookIDs. A hero that
//   already had it keeps saving: only the GM sees it, in the GM panel.

export interface DisabledSourcebook {
	id: string;
	// What the GM's app called it when it was turned off, for messages
	name: string;
}

export const MAX_DISABLED_SOURCEBOOKS = 100;
const MAX_TEXT = 200;

// The GM's list, as sent: null if it isn't one
export const parseDisabledSourcebooks = (value: unknown): DisabledSourcebook[] | null => {
	if (!Array.isArray(value) || (value.length > MAX_DISABLED_SOURCEBOOKS)) {
		return null;
	}
	const list: DisabledSourcebook[] = [];
	for (const item of value) {
		if (!isObject(item) || (typeof item.id !== 'string') || (typeof item.name !== 'string')) {
			return null;
		}
		const id = item.id.trim();
		if (!id || (id.length > MAX_TEXT) || (item.name.length > MAX_TEXT)) {
			return null;
		}
		if (!list.some(book => book.id === id)) {
			list.push({ id: id, name: item.name.trim() });
		}
	}
	return list;
};

// The stored list. Written only by parseDisabledSourcebooks, so a bad value is ignored rather than fatal.
export const readDisabledSourcebooks = (text: string): DisabledSourcebook[] => {
	try {
		return parseDisabledSourcebooks(JSON.parse(text)) ?? [];
	} catch {
		return [];
	}
};

// The sourcebooks a hero may use content from: Forge Steel's hero.sourcebookIDs
export const heroSourcebookIds = (hero: JsonObject | undefined): string[] => {
	const ids = hero?.sourcebookIDs;
	return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
};

// The turned-off sourcebooks a hero uses
export const disabledInUse = (disabled: DisabledSourcebook[], hero: JsonObject | undefined) => {
	const ids = heroSourcebookIds(hero);
	return disabled.filter(book => ids.includes(book.id));
};

// The turned-off sourcebooks this version of the hero uses and the one before it didn't (none before a new hero)
export const newlyAdded = (disabled: DisabledSourcebook[], hero: JsonObject, previous: JsonObject | undefined) => {
	const before = heroSourcebookIds(previous);
	return disabledInUse(disabled, hero).filter(book => !before.includes(book.id));
};

export class SourcebookRuleError extends Error {
	readonly books: DisabledSourcebook[];

	constructor(books: DisabledSourcebook[]) {
		super(`uses turned-off sourcebooks: ${books.map(book => book.id).join(', ')}`);
		this.name = 'SourcebookRuleError';
		this.books = books;
	}
}

const listNames = (names: string[]) => {
	if (names.length <= 1) {
		return names.join('');
	}
	return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
};

// Forge Steel shows this to the player
export const describeRefusal = (books: DisabledSourcebook[]) => {
	const names = listNames(books.map(book => book.name || 'a sourcebook'));
	const them = books.length === 1 ? 'it' : 'them';
	return `This hero wasn't saved to the room, because it uses ${names}, which your GM has turned off. Turn ${them} off in the hero's Sourcebooks settings, or ask your GM.`;
};

const asIdList = (value: unknown) => Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : null;

// What a player's app reads as its hidden sourcebooks: its own, plus every turned-off one
export const hiddenIdsForPlayer = (stored: unknown, disabled: DisabledSourcebook[]) => {
	const own = asIdList(stored) ?? [];
	return [ ...own, ...disabled.map(book => book.id).filter(id => !own.includes(id)) ];
};

// What to keep when a player's app saves its hidden sourcebooks. It sends back the list it read, so the
// turned-off ones are dropped, unless the player had hidden one themselves: then it stays hidden for them after
// the GM turns it back on.
export const hiddenIdsToStore = (sent: unknown, stored: unknown, disabled: DisabledSourcebook[]) => {
	const list = asIdList(sent);
	if (!list) {
		return sent;
	}
	const own = asIdList(stored) ?? [];
	return list.filter(id => own.includes(id) || !disabled.some(book => book.id === id));
};
