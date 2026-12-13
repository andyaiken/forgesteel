import { Condition } from '@/models/condition';

export interface MonsterState {
	staminaDamage: number;
	staminaTemp: number;
	recoveriesUsed: number;
	conditions: Condition[];
	reactionUsed: boolean;
	hidden: boolean;
	defeated: boolean;
	captainID: string | undefined;
	// Squares moved on the map since the start of the monster's last turn (missing, for older data, is none)
	squaresMoved?: number;
};
