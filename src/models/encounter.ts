import { Condition } from '@/models/condition';
import { Element } from '@/models/element';
import { FactionType } from '@/enums/faction-type';
import { Hero } from '@/models/hero';
import { Monster } from '@/models/monster';
import { MonsterState } from '@/models/monster-state';
import { Terrain } from '@/models/terrain';

export interface EncounterSlotCustomization {
	addOnIDs: string[];
	itemIDs: string[];
	levelAdjustment: number;
	staminaAdjustment: number;
	minionCountAdjustment: number;
	convertToSolo: boolean;
	staminaDamage: number;
	staminaTemp: number;
	conditions: Condition[];
}

export interface EncounterSlot {
	id: string;
	monsterID: string;
	count: number;
	customization: EncounterSlotCustomization;
	monsters: Monster[];
	state: MonsterState;
}

export interface EncounterGroup {
	id: string;
	name: string;
	faction: FactionType;
	/** One of the keys in EncounterGroupColors; used to match a group to its minis or tokens */
	color?: string;
	slots: EncounterSlot[];
	minHeroCount: number | undefined;
	/** Reinforcements: the group stays out of the fight until this round starts */
	arrivesInRound?: number;
	encounterState: 'ready' | 'current' | 'finished';
}

export interface TerrainSlot {
	id: string;
	terrainID: string;
	upgradeIDs: string[];
	count: number;
	terrain: Terrain[];
}

export interface EncounterObjective extends Element {
	difficultyModifier: string;
	successCondition: string;
	failureCondition: string;
	victories: string;
};

/**
 * Which built-in objective an encounter uses, with the details its rules need.
 * The rules text lives in a note; this is what lets the objective affect difficulty and victories.
 */
export interface EncounterObjectiveSetup {
	/** The ID of one of the built-in objectives in EncounterObjectiveData */
	objectiveID: string;
	/** Encounter slots (or terrain slots) the objective points at: the designated foes, the guard, the ward, the allies to save */
	targetSlotIDs: string[];
	/** The encounter duration, in rounds, for objectives that have one */
	duration: number;
	/** Extra conditions the Director has chosen, such as 'hidden' or 'delicate' */
	flags: string[];
	/** How the objective is going, while the encounter is being run */
	progress?: EncounterObjectiveProgress;
}

export interface EncounterObjectiveProgress {
	/** The Director has said the heroes met the success condition (for objectives the app can't track) */
	achieved: boolean;
	/** The round in which it was achieved */
	achievedInRound?: number;
	/** The Director has said the heroes failed */
	failed: boolean;
	/** Creatures let through (Hold Them Off), or failures (Complete the Action) */
	tally: number;
	/** The EV of the reinforcements added so far (Hold Them Off) */
	reinforcementEV?: number;
}

export interface EncounterParty {
	/** When set, the party is the active heroes in this folder, and the numbers below are ignored */
	heroFolder?: string;
	count: number;
	level: number;
	victories: number;
}

export interface Encounter extends Element {
	/** When set, difficulty is calculated for this party instead of the one in Settings */
	party?: EncounterParty | null;
	groups: EncounterGroup[];
	terrain: TerrainSlot[];
	heroes: Hero[];
	/** The built-in objective this encounter uses; null for a custom objective (which is just a note) */
	objective?: EncounterObjectiveSetup | null;
	notes: Element[];
	initiative: 'heroes' | 'monsters' | undefined;
	round: number;
	malice: number;
	additionalTurnsTaken: string[];
	hiddenMaliceFeatures: string[];
}
