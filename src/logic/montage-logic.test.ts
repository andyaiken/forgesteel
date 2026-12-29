import { Montage, MontageChallenge, MontageSection } from '@/models/montage';
import { describe, expect, test } from 'vitest';
import { Characteristic } from '@/enums/characteristic';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { FactoryLogic } from '@/logic/factory-logic';
import { Hero } from '@/models/hero';
import { MontageLogic } from '@/logic/montage-logic';
import { Options } from '@/models/options';

describe('getSuccessLimit', () => {
	test.each([
		[ EncounterDifficulty.Easy, 5, 5 ],
		[ EncounterDifficulty.Standard, 5, 6 ],
		[ EncounterDifficulty.Hard, 5, 7 ],
		[ EncounterDifficulty.Easy, 3, 3 ],
		[ EncounterDifficulty.Standard, 3, 4 ],
		[ EncounterDifficulty.Hard, 3, 5 ],
		[ EncounterDifficulty.Easy, 1, 2 ], // Minimum of 2!
		[ EncounterDifficulty.Easy, 7, 7 ],
		[ EncounterDifficulty.Standard, 7, 8 ],
		[ EncounterDifficulty.Hard, 7, 9 ]
	])('returns the proper success limit for various party sizes and difficulties', (difficulty: EncounterDifficulty, numHeroes: number, expectedSuccesses: number) => {
		const montage = {
			difficulty: difficulty
		} as Montage;
		const partyHero = FactoryLogic.createHero();
		partyHero.folder = 'test';
		const heroes: Hero[] = new Array(numHeroes).fill(partyHero);
		const options = {
			heroParty: 'test'
		} as Options;

		const result = MontageLogic.getSuccessLimit(montage, heroes, options);
		expect(result).toBe(expectedSuccesses);
	});
});

describe('getFailureLimit', () => {
	test.each([
		[ EncounterDifficulty.Easy, 5, 5 ],
		[ EncounterDifficulty.Standard, 5, 4 ],
		[ EncounterDifficulty.Hard, 5, 3 ],
		[ EncounterDifficulty.Easy, 3, 3 ],
		[ EncounterDifficulty.Standard, 3, 2 ],
		[ EncounterDifficulty.Hard, 3, 2 ], // Minimum of 2!
		[ EncounterDifficulty.Easy, 7, 7 ],
		[ EncounterDifficulty.Standard, 7, 6 ],
		[ EncounterDifficulty.Hard, 7, 5 ]
	])('returns the proper success limit for various party sizes and difficulties', (difficulty: EncounterDifficulty, numHeroes: number, expectedSuccesses: number) => {
		const montage = {
			difficulty: difficulty
		} as Montage;
		const options = {
			heroCount: numHeroes
		} as Options;

		const result = MontageLogic.getFailureLimit(montage, [], options);
		expect(result).toBe(expectedSuccesses);
	});
});

describe('getOutcome', () => {
	test.each([
		[ EncounterDifficulty.Easy, 5, 5 ],
		[ EncounterDifficulty.Easy, 5, 6 ],
		[ EncounterDifficulty.Standard, 5, 6 ],
		[ EncounterDifficulty.Hard, 5, 7 ]
	])('correctly identifies total successes', (difficulty: EncounterDifficulty, numHeroes: number, numSuccesses: number) => {
		const challenge: MontageChallenge = {
			successes: numSuccesses
		} as MontageChallenge;
		const montage = {
			difficulty: difficulty,
			sections: [ {
				challenges: [ challenge ]
			} as MontageSection ]
		} as Montage;
		const options = {
			heroCount: numHeroes
		} as Options;

		const result = MontageLogic.getOutcome(montage, [], options);
		expect(result).toBe('Total Success');
	});

	test.each([
		[ EncounterDifficulty.Hard, 5, 6, 4 ],
		[ EncounterDifficulty.Hard, 4, 5, 3 ]
	])('correctly identifies partial successes', (difficulty: EncounterDifficulty, numHeroes: number, numSuccesses: number, numFailures: number) => {
		const challenge: MontageChallenge = {
			successes: numSuccesses,
			failures: numFailures
		} as MontageChallenge;
		const montage = {
			difficulty: difficulty,
			sections: [ {
				challenges: [ challenge ]
			} as MontageSection ]
		} as Montage;
		const options = {
			heroCount: numHeroes
		} as Options;

		const result = MontageLogic.getOutcome(montage, [], options);
		expect(result).toBe('Partial Success');
	});

	test.each([
		[ EncounterDifficulty.Easy, 5, 4, 5 ],
		[ EncounterDifficulty.Standard, 5, 5, 4 ],
		[ EncounterDifficulty.Hard, 5, 4, 3 ]
	])('correctly identifies total failures', (difficulty: EncounterDifficulty, numHeroes: number, numSuccesses: number, numFailures: number) => {
		const challenge: MontageChallenge = {
			successes: numSuccesses,
			failures: numFailures
		} as MontageChallenge;
		const montage = {
			difficulty: difficulty,
			sections: [ {
				challenges: [ challenge ]
			} as MontageSection ]
		} as Montage;
		const options = {
			heroCount: numHeroes
		} as Options;

		const result = MontageLogic.getOutcome(montage, [], options);
		expect(result).toBe('Total Failure');
	});

	test.each([
		[ EncounterDifficulty.Easy, 5, 4, 4 ]
	])('correctly identifies in progress montage tests', (difficulty: EncounterDifficulty, numHeroes: number, numSuccesses: number, numFailures: number) => {
		const challenge: MontageChallenge = {
			successes: numSuccesses,
			failures: numFailures
		} as MontageChallenge;
		const montage = {
			difficulty: difficulty,
			sections: [ {
				challenges: [ challenge ]
			} as MontageSection ]
		} as Montage;
		const options = {
			heroCount: numHeroes
		} as Options;

		const result = MontageLogic.getOutcome(montage, [], options);
		expect(result).toBe('In Progress');
	});
});

describe('rounds and bonus results', () => {
	const options = { heroCount: 5 } as Options;
	const make = (roundsCompleted: number, successes: number, failures: number, extra: Partial<Montage> = {}) => ({
		difficulty: EncounterDifficulty.Standard,
		roundsCompleted,
		sections: [ { challenges: [ { successes, failures } as MontageChallenge ] } as MontageSection ],
		...extra
	}) as Montage;

	test('time runs out only when the round limit is completed', () => {
		expect(MontageLogic.getOutcome(make(1, 3, 0), [], options)).toBe('In Progress');
		expect(MontageLogic.getOutcome(make(2, 3, 0), [], options)).toBe('Partial Success');
		expect(MontageLogic.getOutcome(make(2, 1, 0), [], options)).toBe('Total Failure');
		expect(MontageLogic.getOutcome(make(2, 3, 0, { roundLimit: 3 }), [], options)).toBe('In Progress');
	});

	test('bonus results count towards the totals', () => {
		expect(MontageLogic.getOutcome(make(0, 4, 0, { bonusSuccesses: 2 }), [], options)).toBe('Total Success');
		expect(MontageLogic.getOutcome(make(0, 0, 3, { bonusFailures: 1 }), [], options)).toBe('Total Failure');
	});

	test.each([
		[ EncounterDifficulty.Easy, 'Total Success', 1 ],
		[ EncounterDifficulty.Hard, 'Total Success', 2 ],
		[ EncounterDifficulty.Easy, 'Partial Success', 0 ],
		[ EncounterDifficulty.Standard, 'Partial Success', 1 ],
		[ EncounterDifficulty.Hard, 'Total Failure', 0 ]
	])('victories for %s %s', (difficulty, outcome, expected) => {
		expect(MontageLogic.getVictories({ difficulty } as Montage, outcome)).toBe(expected);
	});
});

describe('getCharacteristicCounts', () => {
	const create = (characteristics: Characteristic[]) => FactoryLogic.createMontageChallenge({ id: '', name: '', description: '', characteristics: characteristics });

	test('counts the challenges and twists in a section separately', () => {
		const section = FactoryLogic.createMontageSection();
		section.challenges = [ create([ Characteristic.Might, Characteristic.Presence ]), create([ Characteristic.Might ]), create([]) ];
		section.twists = [ create([ Characteristic.Presence, Characteristic.Reason ]) ];

		expect(MontageLogic.getCharacteristicCounts(section)).toEqual([
			{ characteristic: Characteristic.Might, challenges: 2, twists: 0 },
			{ characteristic: Characteristic.Agility, challenges: 0, twists: 0 },
			{ characteristic: Characteristic.Reason, challenges: 0, twists: 1 },
			{ characteristic: Characteristic.Intuition, challenges: 0, twists: 0 },
			{ characteristic: Characteristic.Presence, challenges: 1, twists: 1 }
		]);
	});
});
