import { TableActor, TableHero } from '@/models/table';
import { describe, expect, test } from 'vitest';
import { PlayerPollLogic } from '@/logic/player-poll-logic';
import { TableLogic } from '@/logic/table-logic';

const keth: TableHero = { id: 'keth', name: 'Keth' };
const vex: TableHero = { id: 'vex', name: 'Vex' };
const cat: TableHero = { id: 'cat', name: 'Cat' };
const ann: TableActor = { heroID: 'keth', heroName: 'Keth', playerName: 'Ann' };
const bob: TableActor = { heroID: 'vex', heroName: 'Vex', playerName: 'Bob' };
const director = TableLogic.DIRECTOR_ACTOR;

describe('PlayerPollLogic', () => {
	test('a poll needs a question and at least two different answers', () => {
		expect(PlayerPollLogic.sanitize('  Left or right? ', [ ' Left ', '', 'right', 'Right', 7 ])).toEqual({ question: 'Left or right?', options: [ 'Left', 'right' ] });
		expect(PlayerPollLogic.sanitize('', [ 'Left', 'Right' ])).toBeNull();
		expect(PlayerPollLogic.sanitize('Which?', [ 'Left', 'left' ])).toBeNull();
		expect(PlayerPollLogic.sanitize('Which?', 'Left')).toBeNull();
	});

	test('a poll has to ask some heroes', () => {
		expect(PlayerPollLogic.createPollItem(director, 'Which?', [ 'A', 'B' ], false, [ keth ], 5)?.heroes).toEqual([ keth ]);
		expect(PlayerPollLogic.createPollItem(director, 'Which?', [ 'A', 'B' ], false, [])).toBeNull();
	});

	test('each hero asked answers once, and it\'s finished when every hero has', () => {
		const item = PlayerPollLogic.createPollItem(director, 'Which?', [ 'A', 'B' ], false, [ keth, vex ])!;
		expect(PlayerPollLogic.addVote(item, ann, 2)).toBeNull();
		expect(PlayerPollLogic.addVote(item, ann, 'A')).toBeNull();
		expect(PlayerPollLogic.addVote(item, director, 0)).toBeNull();
		expect(PlayerPollLogic.addVote(item, { heroID: 'cat', heroName: 'Cat', playerName: 'Cy' }, 0)).toBeNull();

		const one = PlayerPollLogic.addVote(item, ann, 1)!;
		expect(PlayerPollLogic.isFinished(one)).toBe(false);
		expect(PlayerPollLogic.addVote(one, ann, 0)).toBeNull();
		expect(PlayerPollLogic.canVote(one, 'keth')).toBe(false);
		expect(PlayerPollLogic.canVote(one, 'vex')).toBe(true);
		expect(PlayerPollLogic.canVote(one, null)).toBe(false);

		const both = PlayerPollLogic.addVote(one, bob, 1)!;
		expect(PlayerPollLogic.isFinished(both)).toBe(true);
		expect(PlayerPollLogic.getTally(both.poll!)).toEqual([ 0, 2 ]);
	});

	test('once ended, a poll takes no more answers', () => {
		const item = TableLogic.close(PlayerPollLogic.createPollItem(director, 'Which?', [ 'A', 'B' ], false, [ keth ])!);
		expect(PlayerPollLogic.addVote(item, ann, 0)).toBeNull();
	});

	test('in an anonymous poll, players see only their own answer until it ends, and never who gave the others', () => {
		const item = PlayerPollLogic.createPollItem(director, 'Which?', [ 'A', 'B' ], true, [ keth, vex, cat ])!;
		const open = PlayerPollLogic.addVote(item, bob, 1)!;
		const voted = PlayerPollLogic.addVote(open, ann, 0)!;
		expect(PlayerPollLogic.forReader(voted.poll!, 'keth').votes).toEqual([ { actor: null, option: -1 }, { actor: ann, option: 0 } ]);
		expect(PlayerPollLogic.getTally(PlayerPollLogic.forReader(voted.poll!, 'keth'))).toEqual([ 1, 0 ]);

		const ended = TableLogic.close(voted);
		const seen = PlayerPollLogic.forReader(ended.poll!, 'cat');
		expect(seen.votes.every(v => v.actor === null)).toBe(true);
		expect(PlayerPollLogic.getTally(seen)).toEqual([ 1, 1 ]);
	});
});
