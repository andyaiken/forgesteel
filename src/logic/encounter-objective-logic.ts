import { Encounter, EncounterGroup, EncounterObjective, EncounterObjectiveProgress, EncounterObjectiveSetup, EncounterSlot } from '@/models/encounter';
import { Collections } from '@/utils/collections';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { EncounterDifficultyLogic } from '@/logic/encounter-difficulty-logic';
import { EncounterLogic } from '@/logic/encounter-logic';
import { EncounterObjectiveData } from '@/data/encounter-objective-data';
import { FactionType } from '@/enums/faction-type';
import { FactoryLogic } from '@/logic/factory-logic';
import { Monster } from '@/models/monster';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { SessionLogic } from '@/logic/session-logic';
import { Sourcebook } from '@/models/sourcebook';
import { Utils } from '@/utils/utils';

export interface EncounterObjectiveFlag {
	id: string;
	label: string;
	description: string;
}

/** What the builder should ask for when this objective is chosen */
export interface EncounterObjectiveDetails {
	targets: {
		label: string;
		description: string;
		/** Whether terrain (traps and the like) can be chosen as well as monsters */
		includeTerrain: boolean;
	} | null;
	duration: {
		label: string;
	} | null;
	/** Flags that can be turned on and off independently */
	flags: EncounterObjectiveFlag[];
	/** Sets of flags of which at most one can be chosen; the chosen one is stored in the setup's flags */
	choices: EncounterObjectiveChoice[];
}

/** A set of flags of which at most one can be chosen, shown as a dropdown */
export interface EncounterObjectiveChoice {
	label: string;
	/** The option for choosing none of them */
	none: { label: string; description: string };
	options: EncounterObjectiveFlag[];
}

/** One reason the objective moves the encounter's difficulty */
export interface EncounterObjectiveStep {
	/** -1 is one step easier, +1 is one step harder */
	steps: number;
	reason: string;
}

export interface EncounterObjectiveAdjustment {
	steps: EncounterObjectiveStep[];
	/** Heroes to add to the party when working out difficulty (Save Another) */
	extraHeroes: number;
	/** Notes about how difficulty was worked out, which don't change it */
	notes: string[];
}

/** How the objective stands while the encounter is being run */
export interface EncounterObjectiveStatus {
	/** The success condition, in a few words */
	goal: string;
	/** Lines such as "Designated foes: 1 of 2 standing" */
	progress: string[];
	/** Who has won, by the objective's rules; null while it's undecided */
	outcome: 'heroes' | 'monsters' | null;
	/** Why the outcome is what it is; null when the Director marked it themselves */
	reason: string | null;
	/** Whether the Director has to say when the heroes succeed */
	manualSuccess: boolean;
	/** A number the Director keeps track of: creatures let through, or failures */
	tally: { label: string, failAt: number } | null;
}

/** A condition which raises the victories an objective is worth */
export interface EncounterObjectiveBonus {
	id: string;
	label: string;
	/** Whether the app thinks it was met */
	met: boolean;
}

const LADDER = [
	EncounterDifficulty.Trivial,
	EncounterDifficulty.Easy,
	EncounterDifficulty.Standard,
	EncounterDifficulty.Hard,
	EncounterDifficulty.Extreme
];

export class EncounterObjectiveLogic {
	/** The objectives from the rules, in alphabetical order */
	static getObjectives = (): EncounterObjective[] => {
		const objectives = [
			EncounterObjectiveData.diminishNumbers,
			EncounterObjectiveData.defeatFoe,
			EncounterObjectiveData.getThing,
			EncounterObjectiveData.destroyThing,
			EncounterObjectiveData.saveAnother,
			EncounterObjectiveData.escort,
			EncounterObjectiveData.holdThemOff,
			EncounterObjectiveData.assaultDefenses,
			EncounterObjectiveData.stopAction,
			EncounterObjectiveData.completeAction
		];
		return Collections.sort(objectives, o => o.name);
	};

	static getObjective = (objectiveID: string) => {
		return EncounterObjectiveLogic.getObjectives().find(o => o.id === objectiveID) || null;
	};

	/** The objective's rules, as the text of an encounter note */
	static getNoteText = (objective: EncounterObjective) => {
		return `
${objective.description}

### Difficulty Modifier

${objective.difficultyModifier}

### Success Condition

${objective.successCondition}

### Failure Condition

${objective.failureCondition}

### Victories

${objective.victories}`;
	};

	static createSetup = (objectiveID: string): EncounterObjectiveSetup => {
		return {
			objectiveID: objectiveID,
			targetSlotIDs: [],
			duration: 3,
			flags: []
		};
	};

	static getDetails = (objectiveID: string): EncounterObjectiveDetails => {
		const thing: EncounterObjectiveChoice = {
			label: 'The thing is',
			none: { label: 'In plain sight', description: 'The heroes can see the thing and get to it.' },
			options: [
				{ id: 'hidden', label: 'Hidden', description: 'The heroes must find the thing, or open what it is behind.' },
				{ id: 'held', label: 'Held by an enemy', description: 'An enemy has the thing.' }
			]
		};

		switch (objectiveID) {
			case EncounterObjectiveData.diminishNumbers.id:
				return {
					targets: null,
					duration: null,
					flags: [],
					choices: [
						{
							label: 'The encounter ends when',
							none: { label: 'All the enemies are defeated', description: 'The heroes must defeat every enemy.' },
							options: [
								{ id: 'half', label: 'Half the enemies are defeated', description: 'The encounter ends when the heroes\' remaining foes are half or fewer of what they were.' },
								{ id: 'no-nonminions', label: 'Only minions are left', description: 'For an encounter with at least two groups of minions.' },
								{ id: 'outnumber', label: 'The heroes outnumber their foes', description: 'For an encounter of mostly band creatures.' },
								{ id: 'outnumber-2', label: 'The heroes outnumber their foes two to one', description: 'For an encounter of mostly platoon creatures.' }
							]
						}
					]
				};
			case EncounterObjectiveData.defeatFoe.id:
				return {
					targets: { label: 'Designated foes', description: 'The creatures the heroes must defeat.', includeTerrain: false },
					duration: null,
					flags: [],
					choices: []
				};
			case EncounterObjectiveData.getThing.id:
				return {
					targets: { label: 'Guarding the thing', description: 'A powerful monster or a trap guarding the thing, if there is one.', includeTerrain: true },
					duration: null,
					flags: [],
					choices: [ thing ]
				};
			case EncounterObjectiveData.destroyThing.id:
				return {
					targets: null,
					duration: null,
					flags: [
						{ id: 'sturdy', label: 'Sturdy', description: 'The thing has twice the usual Stamina.' },
						{ id: 'multiple', label: 'Multiple', description: 'There are several things, sharing the Stamina between them.' }
					],
					choices: [ thing ]
				};
			case EncounterObjectiveData.saveAnother.id:
				return {
					targets: { label: 'Allies to save', description: 'The creatures the heroes must save. They don\'t count toward the encounter\'s EV.', includeTerrain: false },
					duration: null,
					flags: [
						{ id: 'willing', label: 'Willing allies', description: 'The allies will fight alongside the heroes; each one of the heroes\' level or higher counts as an extra hero.' }
					],
					choices: []
				};
			case EncounterObjectiveData.escort.id:
				return {
					targets: { label: 'Ward', description: 'The creature the heroes must escort, if it has a stat block here. It doesn\'t count toward the encounter\'s EV.', includeTerrain: false },
					duration: null,
					flags: [
						{ id: 'delicate', label: 'Delicate ward', description: 'The ward has Stamina equal to 5 times the heroes\' level.' }
					],
					choices: []
				};
			case EncounterObjectiveData.holdThemOff.id:
				return {
					targets: null,
					duration: { label: 'Rounds to hold' },
					flags: [],
					choices: []
				};
			case EncounterObjectiveData.assaultDefenses.id:
				return {
					targets: null,
					duration: null,
					flags: [
						{ id: 'fortified', label: 'Fortified', description: 'The defensive position grants two or more bonuses to its defenders.' }
					],
					choices: []
				};
			case EncounterObjectiveData.stopAction.id:
				return {
					targets: { label: 'Key creatures', description: 'Creatures any one of whom can be killed or removed to stop the action.', includeTerrain: false },
					duration: { label: 'Rounds until it happens' },
					flags: [],
					choices: []
				};
			case EncounterObjectiveData.completeAction.id:
				return {
					targets: null,
					duration: { label: 'Rounds to complete' },
					flags: [
						{ id: 'tests', label: 'Tasks need tests', description: 'Performing a task requires a successful test.' }
					],
					choices: []
				};
		}

		return {
			targets: null,
			duration: null,
			flags: [],
			choices: []
		};
	};

	static hasFlag = (setup: EncounterObjectiveSetup, flag: string) => {
		return setup.flags.includes(flag);
	};

	/** Turns a flag on or off, turning off any flag it can't be chosen with */
	static setFlag = (setup: EncounterObjectiveSetup, flag: string, value: boolean) => {
		const details = EncounterObjectiveLogic.getDetails(setup.objectiveID);
		let flags = setup.flags.filter(f => f !== flag);
		if (value) {
			const exclusive = details.choices.filter(c => c.options.some(o => o.id === flag)).flatMap(c => c.options.map(o => o.id));
			flags = flags.filter(f => !exclusive.includes(f));
			flags.push(flag);
		}
		setup.flags = flags;
	};

	/** The option chosen from a set of flags, or null if none of them is */
	static getChoice = (setup: EncounterObjectiveSetup, choice: EncounterObjectiveChoice) => {
		return choice.options.find(o => setup.flags.includes(o.id)) || null;
	};

	/** Chooses one option from a set of flags (or none of them, if null) */
	static setChoice = (setup: EncounterObjectiveSetup, choice: EncounterObjectiveChoice, flag: string | null) => {
		setup.flags = setup.flags.filter(f => !choice.options.some(o => o.id === f));
		if (flag) {
			setup.flags.push(flag);
		}
	};

	/** Slots the objective takes out of the encounter's EV: wards and allies to save */
	static isSlotExcluded = (encounter: Encounter, slotID: string) => {
		const setup = encounter.objective;
		if (!setup) {
			return false;
		}

		switch (setup.objectiveID) {
			case EncounterObjectiveData.saveAnother.id:
			case EncounterObjectiveData.escort.id:
				return setup.targetSlotIDs.includes(slotID);
		}

		return false;
	};

	/** Groups the objective takes out of the encounter's EV: reinforcements, in Hold Them Off */
	static isGroupExcluded = (encounter: Encounter, group: EncounterGroup) => {
		const setup = encounter.objective;
		if (!setup) {
			return false;
		}

		if (setup.objectiveID === EncounterObjectiveData.holdThemOff.id) {
			return !!group.arrivesInRound && (group.arrivesInRound > 1);
		}

		return false;
	};

	/** The EV of the enemy side, and of the targeted slots on it */
	static getEnemyShare = (encounter: Encounter, sourcebooks: Sourcebook[], heroCount: number) => {
		const setup = encounter.objective;
		const targets = setup ? setup.targetSlotIDs : [];

		const groups = encounter.groups
			.filter(g => g.faction === FactionType.Enemy)
			.filter(g => heroCount >= (g.minHeroCount || heroCount))
			.filter(g => !EncounterObjectiveLogic.isGroupExcluded(encounter, g));

		const total = Collections.sum(groups, g => EncounterDifficultyLogic.getGroupStrength(g, sourcebooks));
		const targeted = Collections.sum(groups, g => EncounterDifficultyLogic.getGroupStrength({ ...g, slots: g.slots.filter(s => targets.includes(s.id)) }, sourcebooks));

		return { total: total, targeted: targeted };
	};

	/** The creatures in the targeted slots, with their levels */
	static getTargetMonsters = (encounter: Encounter, sourcebooks: Sourcebook[]) => {
		const targets = encounter.objective ? encounter.objective.targetSlotIDs : [];
		return encounter.groups
			.flatMap(g => g.slots)
			.filter(s => targets.includes(s.id))
			.map(s => ({ slot: s, monster: EncounterLogic.getCustomizedMonster(s.monsterID, s.customization, sourcebooks) }))
			.filter(x => !!x.monster)
			.map(x => ({ slot: x.slot, monster: x.monster! }));
	};

	/** How the objective changes the encounter's difficulty, for a given party */
	static getAdjustment = (encounter: Encounter, sourcebooks: Sourcebook[], heroCount: number, heroLevel: number): EncounterObjectiveAdjustment => {
		const adjustment: EncounterObjectiveAdjustment = { steps: [], extraHeroes: 0, notes: [] };

		const setup = encounter.objective;
		if (!setup) {
			return adjustment;
		}

		const has = (flag: string) => EncounterObjectiveLogic.hasFlag(setup, flag);
		const easier = (reason: string) => adjustment.steps.push({ steps: -1, reason: reason });
		const harder = (reason: string) => adjustment.steps.push({ steps: 1, reason: reason });

		switch (setup.objectiveID) {
			case EncounterObjectiveData.defeatFoe.id: {
				if (setup.targetSlotIDs.length > 0) {
					const share = EncounterObjectiveLogic.getEnemyShare(encounter, sourcebooks, heroCount);
					if ((share.total > 0) && (share.targeted * 3 <= share.total)) {
						easier(`Designated foes are ${Math.floor(share.targeted)} of ${Math.floor(share.total)} EV (a third or less)`);
					} else {
						adjustment.notes.push(`Designated foes are ${Math.floor(share.targeted)} of ${Math.floor(share.total)} EV (more than a third)`);
					}
				} else {
					adjustment.notes.push('Choose the designated foes to see if this makes the encounter easier');
				}
				break;
			}
			case EncounterObjectiveData.getThing.id: {
				const guardedByTrap = encounter.terrain.some(t => setup.targetSlotIDs.includes(t.id));
				const share = EncounterObjectiveLogic.getEnemyShare(encounter, sourcebooks, heroCount);
				const guardedByMonster = (share.targeted > 0) && (share.targeted * 3 >= share.total);
				if (guardedByTrap) {
					adjustment.notes.push('A trap guards the thing');
				} else if (guardedByMonster) {
					adjustment.notes.push(`The guard is ${Math.floor(share.targeted)} of ${Math.floor(share.total)} EV (a third or more)`);
				} else {
					easier(share.targeted > 0 ? 'The guard is less than a third of the EV' : 'No powerful monster or trap guards the thing');
				}
				if (has('hidden')) {
					harder('The thing is hidden');
				} else if (has('held')) {
					harder('The thing is held');
				}
				break;
			}
			case EncounterObjectiveData.destroyThing.id: {
				const defenses = [ 'hidden', 'held', 'sturdy', 'multiple' ].filter(has);
				if (defenses.length === 0) {
					easier('The thing has no extra defenses');
				} else if (defenses.length >= 2) {
					harder(`The thing has ${defenses.length} extra defenses`);
				}
				break;
			}
			case EncounterObjectiveData.saveAnother.id: {
				if (has('willing')) {
					const allies = EncounterObjectiveLogic.getTargetMonsters(encounter, sourcebooks)
						.filter(x => (x.monster.level + x.slot.customization.levelAdjustment) >= heroLevel);
					adjustment.extraHeroes = Collections.sum(allies, x => x.slot.count);
					if (adjustment.extraHeroes > 0) {
						adjustment.notes.push(`${adjustment.extraHeroes} willing ${adjustment.extraHeroes === 1 ? 'ally' : 'allies'} of the heroes' level or higher, counted as extra ${adjustment.extraHeroes === 1 ? 'hero' : 'heroes'}`);
					}
				}
				break;
			}
			case EncounterObjectiveData.escort.id: {
				if (has('delicate')) {
					harder('The ward is delicate');
				}
				break;
			}
			case EncounterObjectiveData.holdThemOff.id: {
				if (setup.duration >= 5) {
					harder(`Hold for ${setup.duration} rounds (5 or more)`);
				}
				if (encounter.groups.some(g => EncounterObjectiveLogic.isGroupExcluded(encounter, g))) {
					adjustment.notes.push('Reinforcements don\'t count toward the difficulty');
				}
				break;
			}
			case EncounterObjectiveData.assaultDefenses.id: {
				if (has('fortified')) {
					harder('The position grants two or more bonuses');
				}
				break;
			}
			case EncounterObjectiveData.stopAction.id: {
				if (setup.duration <= 2) {
					harder(`Only ${setup.duration} ${setup.duration === 1 ? 'round' : 'rounds'} to stop it`);
				}
				if (setup.targetSlotIDs.length > 0) {
					easier('Removing a single creature stops the action');
				}
				break;
			}
			case EncounterObjectiveData.completeAction.id: {
				if (setup.duration >= 5) {
					harder(`${setup.duration} rounds to complete (5 or more)`);
				} else if (setup.duration <= 2) {
					easier(`Only ${setup.duration} ${setup.duration === 1 ? 'round' : 'rounds'} to complete`);
				}
				if (has('tests')) {
					harder('Tasks need successful tests');
				}
				break;
			}
		}

		return adjustment;
	};

	static getTotalSteps = (adjustment: EncounterObjectiveAdjustment) => {
		return Collections.sum(adjustment.steps, s => s.steps);
	};

	/** Moves a difficulty up or down the ladder from trivial to extreme; anything off the ladder is unchanged */
	static shiftDifficulty = (difficulty: EncounterDifficulty, steps: number) => {
		const index = LADDER.indexOf(difficulty);
		if ((index === -1) || (steps === 0)) {
			return difficulty;
		}

		return LADDER[Math.min(LADDER.length - 1, Math.max(0, index + steps))];
	};

	/** The victories for meeting the objective's success condition, before any bonus condition */
	static getVictories = (encounter: Encounter, difficulty: EncounterDifficulty) => {
		const setup = encounter.objective;
		const base = EncounterDifficultyLogic.getVictories(difficulty);
		if (!setup || (difficulty === EncounterDifficulty.Empty)) {
			return base;
		}

		const extreme = !LADDER.includes(difficulty) || (difficulty === EncounterDifficulty.Extreme);
		const hardOrWorse = extreme || (difficulty === EncounterDifficulty.Hard);

		switch (setup.objectiveID) {
			case EncounterObjectiveData.getThing.id:
			case EncounterObjectiveData.escort.id:
			case EncounterObjectiveData.stopAction.id:
			case EncounterObjectiveData.completeAction.id:
				return extreme ? 2 : 1;
			case EncounterObjectiveData.holdThemOff.id:
				return (extreme || (setup.duration >= 5)) ? 2 : 1;
			case EncounterObjectiveData.assaultDefenses.id:
				return hardOrWorse ? 2 : 1;
		}

		return base;
	};

	/** A short description of what the objective is set up as, such as "Hold Them Off (4 rounds)" */
	static getSummary = (encounter: Encounter) => {
		const setup = encounter.objective;
		if (!setup) {
			return null;
		}

		const objective = EncounterObjectiveLogic.getObjective(setup.objectiveID);
		if (!objective) {
			return null;
		}

		const details = EncounterObjectiveLogic.getDetails(setup.objectiveID);
		const parts: string[] = [];
		if (details.duration) {
			parts.push(`${setup.duration} ${setup.duration === 1 ? 'round' : 'rounds'}`);
		}
		details.choices.map(c => EncounterObjectiveLogic.getChoice(setup, c)).forEach(o => {
			if (o) {
				parts.push(o.label.toLowerCase());
			}
		});
		details.flags.filter(f => setup.flags.includes(f.id)).forEach(f => parts.push(f.label.toLowerCase()));

		return parts.length > 0 ? `${objective.name} (${parts.join(', ')})` : objective.name;
	};

	static createProgress = (): EncounterObjectiveProgress => {
		return {
			achieved: false,
			failed: false,
			tally: 0
		};
	};

	static getProgress = (encounter: Encounter) => {
		return encounter.objective?.progress || EncounterObjectiveLogic.createProgress();
	};

	static isCreatureDefeated = (slot: EncounterSlot, monster: Monster) => {
		return slot.state.defeated || monster.state.defeated;
	};

	/** The enemy creatures in the fight now (not reinforcements still to come) */
	static getEnemyCreatures = (encounter: Encounter) => {
		return encounter.groups
			.filter(g => g.faction === FactionType.Enemy)
			.filter(g => !EncounterLogic.isGroupPending(g, encounter))
			.flatMap(g => g.slots)
			.flatMap(slot => slot.monsters.map(m => ({ slot: slot, monster: m, defeated: EncounterObjectiveLogic.isCreatureDefeated(slot, m) })));
	};

	/** The creatures in the objective's targeted slots, in the running encounter */
	static getTargetCreatures = (encounter: Encounter) => {
		const targets = encounter.objective ? encounter.objective.targetSlotIDs : [];
		return encounter.groups
			.flatMap(g => g.slots)
			.filter(slot => targets.includes(slot.id))
			.flatMap(slot => slot.monsters.map(m => ({ slot: slot, monster: m, defeated: EncounterObjectiveLogic.isCreatureDefeated(slot, m) })));
	};

	static hasPendingEnemies = (encounter: Encounter) => {
		return encounter.groups.some(g => (g.faction === FactionType.Enemy) && (g.slots.length > 0) && EncounterLogic.isGroupPending(g, encounter));
	};

	/** Works out how the objective stands in a running encounter */
	static getStatus = (encounter: Encounter): EncounterObjectiveStatus => {
		const setup = encounter.objective;
		const progress = EncounterObjectiveLogic.getProgress(encounter);
		const status: EncounterObjectiveStatus = { goal: 'Defeat all the enemies', progress: [], outcome: null, reason: null, manualSuccess: false, tally: null };

		const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
		const enemies = EncounterObjectiveLogic.getEnemyCreatures(encounter);
		const enemiesLeft = enemies.filter(e => !e.defeated);
		const pending = EncounterObjectiveLogic.hasPendingEnemies(encounter);
		const heroesStanding = encounter.heroes.filter(h => !h.state.defeated).length;
		const heroesLost = (encounter.heroes.length > 0) && (heroesStanding === 0);
		const targets = EncounterObjectiveLogic.getTargetCreatures(encounter);
		const targetsLeft = targets.filter(t => !t.defeated);
		const has = (flag: string) => !!setup && EncounterObjectiveLogic.hasFlag(setup, flag);

		const foesLeftLine = () => `Foes left: ${enemiesLeft.length} of ${enemies.length}${pending ? ' (more to come)' : ''}`;

		// Each objective says whether it has succeeded or failed by its own rules
		let success: string | null = null;
		let failure: string | null = null;

		switch (setup ? setup.objectiveID : '') {
			case EncounterObjectiveData.defeatFoe.id:
				if (targets.length > 0) {
					status.goal = 'Defeat the designated foes';
					status.progress.push(`Designated foes: ${targetsLeft.length} of ${targets.length} standing`);
					if (targetsLeft.length === 0) {
						success = 'The designated foes are defeated';
					}
				} else {
					status.progress.push(foesLeftLine());
					if ((enemies.length > 0) && (enemiesLeft.length === 0) && !pending) {
						success = 'All the enemies are defeated';
					}
				}
				break;
			case EncounterObjectiveData.getThing.id:
				status.goal = 'Leave the map with the thing';
				status.manualSuccess = true;
				break;
			case EncounterObjectiveData.destroyThing.id:
				status.goal = 'Destroy the thing';
				status.manualSuccess = true;
				break;
			case EncounterObjectiveData.saveAnother.id: {
				status.goal = 'Free the allies, and keep at least half of them alive';
				status.manualSuccess = true;
				if (targets.length > 0) {
					status.progress.push(`Allies: ${targetsLeft.length} of ${targets.length} standing`);
					if ((targets.length - targetsLeft.length) * 2 >= targets.length) {
						failure = 'Half or more of the allies are dead or captured';
					}
				}
				break;
			}
			case EncounterObjectiveData.escort.id:
				status.goal = 'Get the ward to the destination';
				status.manualSuccess = true;
				if (targets.length > 0) {
					status.progress.push(targetsLeft.length > 0 ? 'Ward: standing' : 'Ward: down');
					if (targetsLeft.length === 0) {
						failure = 'The ward has been reduced to 0 Stamina';
					}
				}
				break;
			case EncounterObjectiveData.holdThemOff.id: {
				const failAt = Math.max(encounter.heroes.length, 1);
				status.goal = `Hold for ${plural(setup!.duration, 'round', 'rounds')}, letting fewer than ${plural(failAt, 'creature', 'creatures')} through`;
				status.progress.push(`Round ${Math.max(encounter.round, 0)} of ${setup!.duration}`);
				status.tally = { label: 'Got through', failAt: failAt };
				if (progress.tally >= failAt) {
					failure = `${plural(progress.tally, 'creature has', 'creatures have')} got through`;
				} else if (encounter.round > setup!.duration) {
					success = `The heroes held for ${plural(setup!.duration, 'round', 'rounds')}`;
				}
				break;
			}
			case EncounterObjectiveData.assaultDefenses.id:
				status.goal = 'Hold the defensive position, with no enemies in it, for four consecutive turns';
				status.manualSuccess = true;
				break;
			case EncounterObjectiveData.stopAction.id:
				status.goal = `Stop the action by the end of round ${setup!.duration}`;
				status.manualSuccess = true;
				status.progress.push(`Round ${Math.max(encounter.round, 0)} of ${setup!.duration}`);
				if (targets.length > 0) {
					status.progress.push(`Key creatures: ${targetsLeft.length} of ${targets.length} standing`);
					if (targetsLeft.length < targets.length) {
						success = 'A key creature has been removed';
					}
				}
				if (!success && (encounter.round > setup!.duration)) {
					failure = 'The action was not stopped in time';
				}
				break;
			case EncounterObjectiveData.completeAction.id:
				status.goal = `Reach the end of round ${setup!.duration} with no more than 1 failure`;
				status.progress.push(`Round ${Math.max(encounter.round, 0)} of ${setup!.duration}`);
				status.tally = { label: 'Failures', failAt: 2 };
				if (progress.tally >= 2) {
					failure = 'The heroes have 2 or more failures';
				} else if (encounter.round > setup!.duration) {
					success = 'The heroes completed the action';
				}
				break;
			default: {
				// Diminish Numbers, or no objective at all
				status.progress.push(foesLeftLine());
				if ((enemies.length === 0) || pending) {
					break;
				}
				if (has('half')) {
					status.goal = 'Bring the enemies down to half their number';
					if (enemiesLeft.length * 2 <= enemies.length) {
						success = 'Half or fewer of the enemies are left';
					}
				} else if (has('no-nonminions')) {
					status.goal = 'Defeat every enemy who isn\'t a minion';
					if (enemiesLeft.every(e => e.monster.role.organization === MonsterOrganizationType.Minion)) {
						success = 'Only minions are left';
					}
				} else if (has('outnumber')) {
					status.goal = 'Outnumber the enemies';
					if (heroesStanding > enemiesLeft.length) {
						success = 'The heroes outnumber their foes';
					}
				} else if (has('outnumber-2')) {
					status.goal = 'Outnumber the enemies two to one';
					if (heroesStanding >= enemiesLeft.length * 2) {
						success = 'The heroes outnumber their foes two to one';
					}
				} else if (enemiesLeft.length === 0) {
					success = 'All the enemies are defeated';
				}
				break;
			}
		}

		// When the Director has marked the outcome there's no reason to give; they know why
		const markedAchieved = status.manualSuccess && progress.achieved;

		if (progress.failed) {
			status.outcome = 'monsters';
		} else if (heroesLost) {
			status.outcome = 'monsters';
			status.reason = 'All the heroes are down';
		} else if (failure) {
			status.outcome = 'monsters';
			status.reason = failure;
		} else if (success || markedAchieved) {
			status.outcome = 'heroes';
			status.reason = success;
		}

		return status;
	};

	/** Conditions which make a successful objective worth 2 victories instead of 1 */
	static getBonuses = (encounter: Encounter, difficulty: EncounterDifficulty): EncounterObjectiveBonus[] => {
		const setup = encounter.objective;
		if (!setup || (EncounterObjectiveLogic.getVictories(encounter, difficulty) >= 2)) {
			return [];
		}

		const progress = EncounterObjectiveLogic.getProgress(encounter);
		const round = progress.achievedInRound ?? encounter.round;
		const targets = EncounterObjectiveLogic.getTargetCreatures(encounter);

		switch (setup.objectiveID) {
			case EncounterObjectiveData.getThing.id:
				return [ { id: 'no-damage', label: 'None of the heroes took damage', met: false } ];
			case EncounterObjectiveData.saveAnother.id:
				return [ { id: 'all-saved', label: 'All of the allies were saved and survived', met: (targets.length > 0) && targets.every(t => !t.defeated) } ];
			case EncounterObjectiveData.escort.id:
				return [ { id: 'quick', label: 'The ward and all the heroes reached the destination in fewer than 3 rounds', met: round < 3 } ];
			case EncounterObjectiveData.stopAction.id:
				return [ { id: 'early', label: 'The heroes stopped the action before the last round', met: round < setup.duration } ];
			case EncounterObjectiveData.completeAction.id:
				return [ { id: 'no-failures', label: 'The heroes had no failures', met: progress.tally === 0 } ];
		}

		return [];
	};

	/** The victories for the encounter, given who won and which bonus conditions were met */
	static getAwardedVictories = (encounter: Encounter, difficulty: EncounterDifficulty, outcome: 'heroes' | 'monsters' | null, bonusIDs: string[]) => {
		if (outcome === 'monsters') {
			return 0;
		}

		const base = EncounterObjectiveLogic.getVictories(encounter, difficulty);
		const bonus = EncounterObjectiveLogic.getBonuses(encounter, difficulty).some(b => bonusIDs.includes(b.id));
		return ((base > 0) && bonus) ? 2 : base;
	};

	/**
	 * Hold Them Off: at the end of each round the Director adds enemies worth the EV of those killed
	 * that round plus one hero's worth; whatever isn't spent carries over. Returns null when no more
	 * reinforcements are due (another objective, before the first round, or in the last round).
	 */
	static getReinforcementBudget = (encounter: Encounter) => {
		const setup = encounter.objective;
		if (!setup || (setup.objectiveID !== EncounterObjectiveData.holdThemOff.id)) {
			return null;
		}

		if ((encounter.round < 1) || (encounter.round >= setup.duration) || (EncounterObjectiveLogic.getStatus(encounter).outcome !== null)) {
			return null;
		}

		const party = SessionLogic.getPlayingParty(encounter) || encounter.party || null;
		const heroValue = EncounterDifficultyLogic.getHeroValue(party ? party.level : 1);

		const killed = Collections.sum(
			encounter.groups
				.filter(g => g.faction === FactionType.Enemy)
				.flatMap(g => g.slots)
				.flatMap(slot => slot.monsters.filter(m => EncounterObjectiveLogic.isCreatureDefeated(slot, m))),
			m => m.encounterValue / MonsterLogic.getRoleMultiplier(m.role.organization)
		);
		const spent = EncounterObjectiveLogic.getProgress(encounter).reinforcementEV || 0;
		const budget = Math.floor(killed + (encounter.round * heroValue) - spent);

		return {
			heroValue: heroValue,
			killed: Math.floor(killed),
			spent: spent,
			budget: Math.max(budget, 0)
		};
	};

	/**
	 * A group of reinforcements worth no more than the budget, made of the kinds of enemy already in
	 * the fight (as they were customized for it), apart from leaders and solos. Its slots are not yet populated.
	 */
	static planReinforcements = (encounter: Encounter, sourcebooks: Sourcebook[], budget: number) => {
		const seen = new Set<string>();
		const kinds = encounter.groups
			.filter(g => g.faction === FactionType.Enemy)
			.flatMap(g => g.slots)
			.filter(slot => !slot.customization.convertToSolo)
			.map(slot => ({ slot: slot, monster: EncounterLogic.getCustomizedMonster(slot.monsterID, slot.customization, sourcebooks) }))
			.filter(x => !!x.monster && (x.monster.encounterValue > 0))
			.filter(x => (x.monster!.role.organization !== MonsterOrganizationType.Leader) && (x.monster!.role.organization !== MonsterOrganizationType.Solo))
			.filter(x => {
				const key = `${x.slot.monsterID}:${x.slot.customization.levelAdjustment}:${x.slot.customization.addOnIDs.join(',')}`;
				if (seen.has(key)) {
					return false;
				}
				seen.add(key);
				return true;
			})
			.map(x => ({ slot: x.slot, monster: x.monster! }))
			.sort((a, b) => b.monster.encounterValue - a.monster.encounterValue);

		const group = FactoryLogic.createEncounterGroup();
		let ev = 0;
		// Take the most valuable kind that still fits, then go round again, so the group is a mix
		for (let guard = 0; guard < 100; guard++) {
			const kind = kinds.find(k => ev + k.monster.encounterValue <= budget);
			if (!kind) {
				break;
			}

			const existing = group.slots.find(s => s.id === `plan-${kind.slot.id}`);
			if (existing) {
				existing.count += 1;
			} else {
				const slot = FactoryLogic.createEncounterSlot(kind.slot.monsterID);
				slot.id = `plan-${kind.slot.id}`;
				slot.customization = {
					...Utils.copy(kind.slot.customization),
					minionCountAdjustment: 0,
					staminaDamage: 0,
					staminaTemp: 0,
					conditions: []
				};
				group.slots.push(slot);
			}
			ev += kind.monster.encounterValue;

			// Prefer kinds not yet in the group, for variety, then the most valuable
			kinds.sort((a, b) => {
				const usedA = group.slots.some(s => s.id === `plan-${a.slot.id}`) ? 1 : 0;
				const usedB = group.slots.some(s => s.id === `plan-${b.slot.id}`) ? 1 : 0;
				return (usedA - usedB) || (b.monster.encounterValue - a.monster.encounterValue);
			});
		}

		if (group.slots.length === 0) {
			return null;
		}

		const names = group.slots.map(slot => {
			const kind = kinds.find(k => `plan-${k.slot.id}` === slot.id)!;
			const squad = kind.monster.role.organization === MonsterOrganizationType.Minion;
			return `${slot.count * (squad ? MonsterLogic.getRoleMultiplier(kind.monster.role.organization) : 1)} × ${kind.monster.name}`;
		});

		return { group: group, ev: ev, description: names.join(', ') };
	};

	/** Adds a planned group of reinforcements, joining at the start of next round; returns false if nothing fits */
	static addReinforcements = (encounter: Encounter, sourcebooks: Sourcebook[]) => {
		const budget = EncounterObjectiveLogic.getReinforcementBudget(encounter);
		if (!budget || !encounter.objective) {
			return false;
		}

		const plan = EncounterObjectiveLogic.planReinforcements(encounter, sourcebooks, budget.budget);
		if (!plan) {
			return false;
		}

		const group = plan.group;
		group.slots.forEach(s => s.id = Utils.guid());
		group.name = `Reinforcements (round ${encounter.round + 1})`;
		group.arrivesInRound = encounter.round + 1;

		const temp = { ...FactoryLogic.createEncounter(), groups: [ group ] };
		SessionLogic.populateMonsters(temp, sourcebooks, encounter.heroes.length);

		encounter.groups.push(group);
		const progress = EncounterObjectiveLogic.getProgress(encounter);
		progress.reinforcementEV = (progress.reinforcementEV || 0) + plan.ev;
		encounter.objective.progress = progress;
		return true;
	};
}
