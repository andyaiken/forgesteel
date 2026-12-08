import { describe, expect, test } from 'vitest';
import { EncounterData } from '@/data/encounter-data';
import { EncounterSheetBuilder } from '@/logic/playbook-sheets/encounter-sheet-builder';
import { FactoryLogic } from '@/logic/factory-logic';
import { Utils } from '@/utils/utils';
import { core } from '@/data/sourcebooks/official/core';

describe('buildEncounterGroupSheet', () => {
	test('carries the group colour and arrival round onto the sheet', () => {
		const group = Utils.copy(EncounterData.goblinAmbush.groups[0]);
		group.color = 'red';
		group.arrivesInRound = 3;

		const sheet = EncounterSheetBuilder.buildEncounterGroupSheet(group, [ core ]);

		expect(sheet.color).toEqual({ name: 'Red', value: '#d0453b' });
		expect(sheet.arrivesInRound).toBe(3);
	});

	test('leaves them out for an ordinary group', () => {
		const group = Utils.copy(EncounterData.goblinAmbush.groups[0]);
		delete group.color;
		delete group.arrivesInRound;

		const sheet = EncounterSheetBuilder.buildEncounterGroupSheet(group, [ core ]);

		expect(sheet.color).toBeUndefined();
		expect(sheet.arrivesInRound).toBeUndefined();
	});

	test('ignores a colour it does not know', () => {
		const group = FactoryLogic.createEncounterGroup();
		group.color = 'chartreuse';

		expect(EncounterSheetBuilder.buildEncounterGroupSheet(group, [ core ]).color).toBeUndefined();
	});
});
