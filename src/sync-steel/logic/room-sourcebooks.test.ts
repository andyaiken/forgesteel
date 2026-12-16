import { describe, expect, it } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { RoomSourcebooksLogic } from '@/sync-steel/logic/room-sourcebooks';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookType } from '@/enums/sourcebook-type';
import { fury } from '@/data/classes/fury/fury';

const book = (id: string, name: string, type: SourcebookType, withContent = true): Sourcebook => {
	const sourcebook = FactoryLogic.createSourcebook();
	sourcebook.id = id;
	sourcebook.name = name;
	sourcebook.type = type;
	sourcebook.classes = withContent ? [ fury ] : [];
	return sourcebook;
};

const core = book('core', 'Core', SourcebookType.Official);
const echoes = book('steel-echoes', 'Steel Echoes', SourcebookType.ThirdParty);
const scion = book('scion-full', 'The Scion Full', SourcebookType.Homebrew);
const empty = book('empty', 'Empty', SourcebookType.Homebrew, false);
const all = [ core, echoes, scion, empty ];
const ECHOES_OFF = { isGm: false, disabled: [ { id: 'steel-echoes', name: 'Steel Echoes' } ] };

describe('a hero\'s sourcebook choices', () => {
	it('leave out what the GM turned off, for a player', () => {
		expect(RoomSourcebooksLogic.choicesFor(all, [ 'core' ], ECHOES_OFF)).toEqual([ core, scion, empty ]);
		expect(RoomSourcebooksLogic.hiddenFrom(all, [ 'core' ], ECHOES_OFF)).toEqual([ echoes ]);
	});

	it('keep a turned-off sourcebook the hero already uses, so the player can turn it off', () => {
		expect(RoomSourcebooksLogic.choicesFor(all, [ 'core', 'steel-echoes' ], ECHOES_OFF)).toEqual(all);
		expect(RoomSourcebooksLogic.hiddenFrom(all, [ 'core', 'steel-echoes' ], ECHOES_OFF)).toEqual([]);
	});

	it('leave everything for the GM', () => {
		expect(RoomSourcebooksLogic.choicesFor(all, [], { ...ECHOES_OFF, isGm: true })).toEqual(all);
	});
});

describe('the GM\'s list', () => {
	it('offers everything but the official sourcebooks and empty ones, and keeps a turned-off one that\'s gone', () => {
		const choices = RoomSourcebooksLogic.gmChoices(all, [ { id: 'steel-echoes', name: 'Steel Echoes' }, { id: 'old-book', name: 'Old Book' } ]);

		expect(choices).toEqual([
			{ id: 'steel-echoes', name: 'Steel Echoes', type: SourcebookType.ThirdParty, playersCanUse: false, missing: false },
			{ id: 'scion-full', name: 'The Scion Full', type: SourcebookType.Homebrew, playersCanUse: true, missing: false },
			{ id: 'old-book', name: 'Old Book', type: null, playersCanUse: false, missing: true }
		]);
	});

	it('turns one sourcebook off or back on, leaving the rest', () => {
		const off = RoomSourcebooksLogic.setPlayersCanUse([ { id: 'old-book', name: 'Old Book' } ], { id: 'steel-echoes', name: 'Steel Echoes' }, false);

		expect(off).toEqual([ { id: 'old-book', name: 'Old Book' }, { id: 'steel-echoes', name: 'Steel Echoes' } ]);
		expect(RoomSourcebooksLogic.setPlayersCanUse(off, { id: 'old-book', name: 'Old Book' }, true)).toEqual([ { id: 'steel-echoes', name: 'Steel Echoes' } ]);
	});

	it('reads the hub\'s list, leaving out anything that isn\'t a sourcebook', () => {
		expect(RoomSourcebooksLogic.parse([ { id: 'a', name: 'A' }, { id: 'b' }, 'c', null ])).toEqual([ { id: 'a', name: 'A' }, { id: 'b', name: '' } ]);
		expect(RoomSourcebooksLogic.parse(undefined)).toEqual([]);
	});
});
