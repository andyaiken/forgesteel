import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { SourcebookType } from '@/enums/sourcebook-type';

// Sourcebooks the GM turns off for players (server/src/sourcebook-rules.ts). The server stops sending turned-off
// homebrew to players, hides the built-in ones in their Library, and refuses a player's save that adds one to a
// hero. Here: what a hero's sourcebook choices show, and the GM panel's list.

export interface DisabledSourcebook {
	id: string;
	name: string;
}

export interface RoomSourcebooks {
	// The rules don't apply to the GM's devices
	isGm: boolean;
	disabled: DisabledSourcebook[];
}

// Until the hub says otherwise (or when this browser isn't in a room), nothing is turned off
export const NO_ROOM_SOURCEBOOKS: RoomSourcebooks = { isGm: false, disabled: [] };

export interface GmSourcebookChoice {
	id: string;
	name: string;
	type: SourcebookType | null;
	playersCanUse: boolean;
	// Turned off, but no longer on this device, such as homebrew deleted since
	missing: boolean;
}

export class RoomSourcebooksLogic {
	// The hub's list, as sent: anything that isn't a sourcebook is left out
	static parse = (value: unknown): DisabledSourcebook[] => {
		if (!Array.isArray(value)) {
			return [];
		}
		return value
			.filter((item): item is { id: string, name: unknown } => !!item && (typeof item === 'object') && (typeof (item as { id: unknown }).id === 'string'))
			.map(item => ({ id: item.id, name: typeof item.name === 'string' ? item.name : '' }));
	};

	// The sourcebooks a hero's choices show. A player doesn't see a turned-off one, unless the hero already uses
	// it: then it stays, so the player can see it and turn it off.
	static choicesFor = (sourcebooks: Sourcebook[], heroSourcebookIDs: string[], rules: RoomSourcebooks) => {
		if (rules.isGm || (rules.disabled.length === 0)) {
			return sourcebooks;
		}
		return sourcebooks.filter(sb => heroSourcebookIDs.includes(sb.id) || !rules.disabled.some(book => book.id === sb.id));
	};

	// The turned-off sourcebooks a player would otherwise have seen among a hero's choices
	static hiddenFrom = (sourcebooks: Sourcebook[], heroSourcebookIDs: string[], rules: RoomSourcebooks) => {
		const shown = RoomSourcebooksLogic.choicesFor(sourcebooks, heroSourcebookIDs, rules);
		return sourcebooks.filter(sb => !shown.includes(sb));
	};

	// What the GM can turn off: everything but the official sourcebooks, which every new hero starts with, so
	// turning one off would refuse every new hero. Only sourcebooks with content, as a hero's choices show.
	static gmChoices = (sourcebooks: Sourcebook[], disabled: DisabledSourcebook[]): GmSourcebookChoice[] => {
		const isOff = (id: string) => disabled.some(book => book.id === id);
		const present = sourcebooks
			.filter(sb => sb.type !== SourcebookType.Official)
			.filter(sb => isOff(sb.id) || (SourcebookLogic.getElements(sb).length > 0))
			.map(sb => ({ id: sb.id, name: sb.name || 'Unnamed Sourcebook', type: sb.type, playersCanUse: !isOff(sb.id), missing: false }));
		const missing = disabled
			.filter(book => !sourcebooks.some(sb => sb.id === book.id))
			.map(book => ({ id: book.id, name: book.name || book.id, type: null, playersCanUse: false, missing: true }));
		return [ ...present, ...missing ];
	};

	// The list to send after the GM flips one switch
	static setPlayersCanUse = (disabled: DisabledSourcebook[], choice: { id: string, name: string }, playersCanUse: boolean): DisabledSourcebook[] => {
		const others = disabled.filter(book => book.id !== choice.id);
		return playersCanUse ? others : [ ...others, { id: choice.id, name: choice.name } ];
	};
}
