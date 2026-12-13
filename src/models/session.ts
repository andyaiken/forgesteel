import { Campaign } from '@/models/campaign';
import { Counter } from '@/models/counter';
import { Encounter } from '@/models/encounter';
import { Montage } from '@/models/montage';
import { Negotiation } from '@/models/negotiation';
import { TacticalMap } from '@/models/tactical-map';

export interface Session {
	counters: Counter[];
	encounters: Encounter[];
	montages: Montage[];
	negotiations: Negotiation[];
	tacticalMaps: TacticalMap[];
	/** The tactical map being shown to players (on the second screen, and to connected players), if any */
	playerViewID: string | null;
	campaigns: Campaign[];
}
