import { DIRECTOR_VIEWER, TableLogic, TableViewer } from '@/logic/table-logic';
import { TableActor, TableHero, TableItem } from '@/models/table';
import { describe, expect, test } from 'vitest';
import { DIRECTOR_CHAT_ID } from '@/models/player-chat';
import { PlayerPollLogic } from '@/logic/player-poll-logic';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { RollState } from '@/enums/roll-state';

const keth: TableHero = { id: 'keth', name: 'Keth' };
const vex: TableHero = { id: 'vex', name: 'Vex' };
const ann: TableActor = { heroID: 'keth', heroName: 'Keth', playerName: 'Ann' };
const director = TableLogic.DIRECTOR_ACTOR;
const asKeth: TableViewer = { director: false, heroID: 'keth' };
const asVex: TableViewer = { director: false, heroID: 'vex' };
const save = { kind: 'save' as const, characteristics: [], count: 1, sides: 10 };

const outcomes = (createdAt: number): TableItem => ({
	id: `o${createdAt}`,
	createdAt: createdAt,
	from: ann,
	heroes: [],
	directorOnly: true,
	outcomes: { entryID: 'e', abilityName: 'Grab', actorName: 'Keth', outcomes: [ { miniID: 'm', name: 'Goblin', parts: [ { kind: 'auto', text: '5 damage', status: 'pending' } ] } ] } as TableItem['outcomes']
});

describe('TableLogic', () => {
	test('people are named to whoever is looking', () => {
		expect(TableLogic.getActorName(ann, asKeth)).toBe('You');
		expect(TableLogic.getActorName(ann, asVex)).toBe('Keth (Ann)');
		expect(TableLogic.getActorName(director, DIRECTOR_VIEWER)).toBe('You');
		expect(TableLogic.getActorName(director, asKeth)).toBe('Director');
		expect(TableLogic.getHeroName(keth, asKeth)).toBe('You');
		expect(TableLogic.getHeroName(keth, DIRECTOR_VIEWER)).toBe('Keth');
	});

	test('players never see what\'s only for the director', () => {
		const request = PlayerRollLogic.createRequestItem(director, save, RollState.Standard, [ keth ], 1)!;
		const table = [ request, outcomes(2) ];
		expect(TableLogic.getVisible(table, DIRECTOR_VIEWER)).toHaveLength(2);
		expect(TableLogic.getForPlayer(table, 'keth')).toEqual([ request ]);
		expect(TableLogic.getForPlayer(table, null)).toEqual([ request ]);
	});

	test('a player\'s copy of an anonymous poll doesn\'t say who answered what', () => {
		const poll = PlayerPollLogic.addVote(PlayerPollLogic.createPollItem(director, 'Which?', [ 'A', 'B' ], true, [ keth, vex ])!, ann, 1)!;
		expect(TableLogic.getForPlayer([ poll ], 'vex')[0].poll!.votes).toEqual([ { actor: null, option: -1 } ]);
		expect(TableLogic.forReader(poll, DIRECTOR_VIEWER)).toBe(poll);
	});

	test('what\'s waiting on whoever is looking comes first, then the rest, each oldest first', () => {
		const forVex = PlayerRollLogic.createRequestItem(director, save, RollState.Standard, [ vex ], 1)!;
		const forKeth = PlayerRollLogic.createRequestItem(director, save, RollState.Standard, [ keth ], 3)!;
		const forBoth = PlayerRollLogic.createRequestItem(director, save, RollState.Standard, [ keth, vex ], 2)!;
		const items = [ forKeth, forVex, forBoth ];

		expect(TableLogic.sort(items, asKeth).map(i => i.createdAt)).toEqual([ 2, 3, 1 ]);
		expect(TableLogic.getWaitingCount(items, asKeth)).toBe(2);
		expect(TableLogic.getWaitingCount(items, { director: false, heroID: null })).toBe(0);

		// The director waits on what abilities did
		expect(TableLogic.sort([ ...items, outcomes(9) ], DIRECTOR_VIEWER).map(i => i.createdAt)).toEqual([ 9, 1, 2, 3 ]);
	});

	test('an item is finished once it\'s dealt with', () => {
		const request = PlayerRollLogic.createRequestItem(director, save, RollState.Standard, [ keth ])!;
		expect(TableLogic.isFinished(request)).toBe(false);
		expect(TableLogic.isFinished(PlayerRollLogic.addResult(request, ann, PlayerRollLogic.roll(save, null, RollState.Standard, 0, null)))).toBe(true);

		const item = outcomes(1);
		expect(TableLogic.isFinished(item)).toBe(false);
		expect(TableLogic.isFinished({ ...item, outcomes: { ...item.outcomes!, outcomes: [] } })).toBe(true);
	});

	test('a finished item leaves the table, ended, and its record goes in the log (only the director\'s, if only they could see it)', () => {
		const poll = PlayerPollLogic.createPollItem(director, 'Which?', [ 'A', 'B' ], false, [ keth ], 1)!;
		const secret = outcomes(2);

		const finished = TableLogic.finish([ poll, secret ], poll, 50);
		expect(finished.table).toEqual([ secret ]);
		expect(finished.record.sentAt).toBe(50);
		expect(finished.record.to).toBeNull();
		expect(finished.record.record?.poll?.closed).toBe(true);

		expect(TableLogic.finish([ secret ], secret).record.to?.id).toBe(DIRECTOR_CHAT_ID);
	});

	test('putting something on the table is described for the log', () => {
		expect(TableLogic.describe(PlayerRollLogic.createRequestItem(director, save, RollState.Standard, [ keth, vex ])!)).toBe('The director asked Keth, Vex for a roll: Saving throw');
		expect(TableLogic.describe(PlayerPollLogic.createPollItem(director, 'Which?', [ 'A', 'B' ], false, [ keth ])!)).toBe('The director asked Keth: Which?');
		expect(TableLogic.describe(outcomes(1))).toBeNull();
	});
});
