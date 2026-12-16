import { describe, expect, test } from 'vitest';
import { ChatParticipant } from '@/models/player-chat';
import { PlayerPollLogic } from '@/logic/player-poll-logic';

const director: ChatParticipant = { id: 'director', name: 'Director' };
const ann: ChatParticipant = { id: 'ann', name: 'Ann' };
const bob: ChatParticipant = { id: 'bob', name: 'Bob' };

describe('PlayerPollLogic', () => {
	test('a poll needs a question and at least two different answers', () => {
		expect(PlayerPollLogic.sanitize('  Left or right? ', [ ' Left ', '', 'right', 'Right', 7 ])).toEqual({ question: 'Left or right?', options: [ 'Left', 'right' ] });
		expect(PlayerPollLogic.sanitize('', [ 'Left', 'Right' ])).toBeNull();
		expect(PlayerPollLogic.sanitize('Which?', [ 'Left', 'left' ])).toBeNull();
		expect(PlayerPollLogic.sanitize('Which?', 'Left')).toBeNull();
	});

	test('only players asked are in the poll, and none are left if no one connected was asked', () => {
		const entry = PlayerPollLogic.createPollEntry(director, 'Which?', [ 'A', 'B' ], false, [ 'ann', 'director', 'carl' ], [ director, ann, bob ], 5);
		expect(entry?.poll?.players.map(p => p.id)).toEqual([ 'ann' ]);
		expect(PlayerPollLogic.createPollEntry(director, 'Which?', [ 'A', 'B' ], false, [ 'carl' ], [ director, ann, bob ])).toBeNull();
	});

	test('each player asked answers once, and the poll ends when everyone has', () => {
		const entry = PlayerPollLogic.createPollEntry(director, 'Which?', [ 'A', 'B' ], false, [ 'ann', 'bob' ], [ director, ann, bob ])!;
		expect(PlayerPollLogic.addVote(entry, ann, 2)).toBeNull();
		expect(PlayerPollLogic.addVote(entry, ann, 'A')).toBeNull();
		expect(PlayerPollLogic.addVote(entry, director, 0)).toBeNull();

		const one = PlayerPollLogic.addVote(entry, ann, 1)!;
		expect(one.poll!.closed).toBe(false);
		expect(PlayerPollLogic.addVote(one, ann, 0)).toBeNull();
		expect(PlayerPollLogic.getPending([ one ], 'ann')).toEqual([]);
		expect(PlayerPollLogic.getPending([ one ], 'bob')).toEqual([ one ]);

		const both = PlayerPollLogic.addVote(one, bob, 1)!;
		expect(both.poll!.closed).toBe(true);
		expect(PlayerPollLogic.getTally(both.poll!)).toEqual([ 0, 2 ]);
	});

	test('once ended, a poll takes no more answers', () => {
		const entry = PlayerPollLogic.close(PlayerPollLogic.createPollEntry(director, 'Which?', [ 'A', 'B' ], false, [ 'ann' ], [ director, ann ])!);
		expect(PlayerPollLogic.addVote(entry, ann, 0)).toBeNull();
	});

	test('in an anonymous poll, players see only their own answer until it ends, and never who gave the others', () => {
		const entry = PlayerPollLogic.createPollEntry(director, 'Which?', [ 'A', 'B' ], true, [ 'ann', 'bob', 'director' ], [ director, ann, bob, { id: 'cat', name: 'Cat' } ])!;
		const open = PlayerPollLogic.addVote({ ...entry, poll: { ...entry.poll!, players: [ ann, bob, { id: 'cat', name: 'Cat' } ] } }, bob, 1)!;
		const voted = PlayerPollLogic.addVote(open, ann, 0)!;
		expect(PlayerPollLogic.forReader(voted.poll!, 'ann').votes).toEqual([ { player: null, option: -1 }, { player: ann, option: 0 } ].sort((a, b) => a.option - b.option));
		expect(PlayerPollLogic.getTally(PlayerPollLogic.forReader(voted.poll!, 'ann'))).toEqual([ 1, 0 ]);

		const ended = PlayerPollLogic.close(voted);
		const seen = PlayerPollLogic.forReader(ended.poll!, 'cat');
		expect(seen.votes.every(v => v.player === null)).toBe(true);
		expect(PlayerPollLogic.getTally(seen)).toEqual([ 1, 1 ]);
	});
});
