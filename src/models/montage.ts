import { Characteristic } from '@/enums/characteristic';
import { Element } from '@/models/element';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';

export interface MontageChallenge extends Element {
	characteristics: Characteristic[];
	skills: string;
	abilities: string;
	uses: number;
	successes: number;
	failures: number;
};

export interface MontageSection extends Element {
	challenges: MontageChallenge[];
	twistInfo: string;
	twists: MontageChallenge[];
};

export interface Montage extends Element {
	difficulty: EncounterDifficulty
	successLimitOverride?: number;
	failureLimitOverride?: number;
	scene: string;
	// Run state; all optional so existing montages keep working
	roundLimit?: number;
	roundsCompleted?: number;
	bonusSuccesses?: number;
	bonusFailures?: number;
	skillsUsed?: string[];
	sections: MontageSection[];
	outcomes: {
		totalSuccess: string;
		partialSuccess: string;
		totalFailure: string;
	}
};
