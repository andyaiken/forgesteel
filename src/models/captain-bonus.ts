import { CaptainBonusType } from '@/enums/captain-bonus-type';

// What a minion gains while its squad has a captain
export interface CaptainBonus {
	type: CaptainBonusType;
	// The size of the bonus, for the types that have one
	value: number;
	// The effect in words, for a Text bonus
	text: string;
}
