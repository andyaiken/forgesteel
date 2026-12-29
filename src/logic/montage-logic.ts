import { Montage, MontageSection } from '@/models/montage';
import { Characteristic } from '@/enums/characteristic';
import { Collections } from '@/utils/collections';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { Hero } from '@/models/hero';
import { Options } from '@/models/options';
import { OptionsLogic } from './options-logic';

export class MontageLogic {
	static getSuccessLimit = (montage: Montage, heroes: Hero[], options: Options) => {
		if (montage.successLimitOverride !== undefined) {
			return montage.successLimitOverride;
		}

		let value = 6;

		switch (montage.difficulty) {
			case EncounterDifficulty.Easy:
				value = 5;
				break;
			case EncounterDifficulty.Standard:
				value = 6;
				break;
			case EncounterDifficulty.Hard:
				value = 7;
				break;
		}

		const heroCount = OptionsLogic.getHeroCount(options, heroes);
		if (heroCount < 5) {
			value -= (5 - heroCount);
		}
		if (heroCount > 5) {
			value += (heroCount - 5);
		}

		return Math.max(value, 2);
	};

	static getFailureLimit = (montage: Montage, heroes: Hero[], options: Options) => {
		if (montage.failureLimitOverride !== undefined) {
			return montage.failureLimitOverride;
		}

		let value = 6;

		switch (montage.difficulty) {
			case EncounterDifficulty.Easy:
				value = 5;
				break;
			case EncounterDifficulty.Standard:
				value = 4;
				break;
			case EncounterDifficulty.Hard:
				value = 3;
				break;
		}

		const heroCount = OptionsLogic.getHeroCount(options, heroes);
		if (heroCount < 5) {
			value -= (5 - heroCount);
		}
		if (heroCount > 5) {
			value += (heroCount - 5);
		}

		return Math.max(value, 2);
	};

	static getRoundLimit = (montage: Montage) => {
		return montage.roundLimit ?? 2;
	};

	// How many of a section's challenges, and of its twists, call on each characteristic
	static getCharacteristicCounts = (section: MontageSection) => {
		return [ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ].map(ch => ({
			characteristic: ch,
			challenges: section.challenges.filter(c => c.characteristics.includes(ch)).length,
			twists: section.twists.filter(t => t.characteristics.includes(ch)).length
		}));
	};

	static getSuccesses = (montage: Montage) => {
		return Collections.sum(montage.sections, s => Collections.sum(s.challenges, c => c.successes)) + (montage.bonusSuccesses ?? 0);
	};

	static getFailures = (montage: Montage) => {
		return Collections.sum(montage.sections, s => Collections.sum(s.challenges, c => c.failures)) + (montage.bonusFailures ?? 0);
	};

	static getOutcome = (montage: Montage, heroes: Hero[], options: Options) => {
		const successes = MontageLogic.getSuccesses(montage);
		const failures = MontageLogic.getFailures(montage);
		const successLimit = MontageLogic.getSuccessLimit(montage, heroes, options);
		const failureLimit = MontageLogic.getFailureLimit(montage, heroes, options);

		// Time runs out when the last round has been completed
		const timeRanOut = (montage.roundsCompleted ?? 0) >= MontageLogic.getRoundLimit(montage);
		const unsuccessful = timeRanOut || (failures >= failureLimit);

		if (successes >= successLimit) {
			return 'Total Success';
		} else if (unsuccessful && (successes - failures >= 2)) { // at least two more successes than failures
			return 'Partial Success';
		} else if (unsuccessful) {
			return 'Total Failure';
		}

		return 'In Progress';
	};

	static getVictories = (montage: Montage, outcome: string) => {
		switch (outcome) {
			case 'Total Success':
				return montage.difficulty === EncounterDifficulty.Hard ? 2 : 1;
			case 'Partial Success':
				return montage.difficulty === EncounterDifficulty.Easy ? 0 : 1;
		}

		return 0;
	};
};
