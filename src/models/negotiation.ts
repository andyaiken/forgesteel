import { AttitudeType } from '@/enums/attitude-type';
import { Element } from '@/models/element';
import { NegotiationTrait } from '@/enums/negotiation-trait';

export interface Negotiation extends Element {
	attitude: AttitudeType;
	impression: number;
	interest: number;
	patience: number;
	motivations: { trait: NegotiationTrait, description: string, revealed?: boolean, used?: boolean }[];
	pitfalls: { trait: NegotiationTrait, description: string, revealed?: boolean }[];
	languages: string[];
	outcomes: string[];
	// Run state; all optional so existing negotiations keep working
	initialInterest?: number;
	initialPatience?: number;
	ended?: boolean;
	argumentLog?: NegotiationLogEntry[];
}

export interface NegotiationLogEntry {
	id: string;
	text: string;
	interest: number;
	patience: number;
}
