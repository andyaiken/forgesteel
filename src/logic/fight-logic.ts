import { Encounter } from '@/models/encounter';
import { EncounterLogic } from '@/logic/encounter-logic';
import { FactionType } from '@/enums/faction-type';
import { SharedFight } from '@/models/session';

/** A big moment in a fight, to be announced to the players */
export interface FightMoment {
	type: 'initiative' | 'victory' | 'defeat';
	text: string;
}

// The state each encounter was last put in by an undo or a redo, until it's next changed by hand.
// It isn't part of the encounter: it only says that how things are now isn't news
const stepped: Record<string, string> = {};

const getKey = (encounter: Encounter) => JSON.stringify([ encounter.initiative ?? null, EncounterLogic.getEncounterVictory(encounter), encounter.groups.filter(g => g.encounterState === 'current').map(g => g.id) ]);

/**
 * How a fight is going, in as much as players are told: who acts first, whose turn it is, and who has won.
 */
export class FightLogic {
	/** What players are told of an encounter: nothing about who the heroes are fighting */
	static getFight = (encounter: Encounter): SharedFight => {
		const hero = encounter.heroes.find(h => h.state.encounterState === 'current');
		const group = encounter.groups.find(g => g.encounterState === 'current');
		return {
			id: encounter.id,
			initiative: encounter.initiative ?? null,
			winner: EncounterLogic.getEncounterVictory(encounter),
			acting: hero ?
				{ id: hero.id, side: 'hero', name: hero.name, again: false }
				: group ?
					{
						id: group.id,
						side: group.faction === FactionType.Ally ? 'allies' : 'monsters',
						// (Players aren't told what the director calls it)
						name: '',
						// A solo monster takes two turns a round
						again: encounter.additionalTurnsTaken.includes(group.id)
					}
					: null,
			stepped: FightLogic.isStepped(encounter)
		};
	};

	/**
	 * What has just happened that's worth announcing, if anything.
	 * A fight that wasn't there before is one that's just come into view, and an undo or a redo isn't news.
	 */
	static getMoment = (before: SharedFight[], after: SharedFight[]): FightMoment | null => {
		const changed = after
			.filter(fight => !fight.stepped)
			.flatMap(fight => {
				const was = before.find(f => f.id === fight.id);
				return was ? [ { was: was, is: fight } ] : [];
			});

		const won = changed.find(c => c.is.winner && (c.is.winner !== c.was.winner));
		if (won) {
			return won.is.winner === 'heroes' ? { type: 'victory', text: 'Victory' } : { type: 'defeat', text: 'Defeat' };
		}

		const started = changed.find(c => c.is.initiative && !c.was.initiative);
		return started ? { type: 'initiative', text: `The ${started.is.initiative} act first` } : null;
	};

	/** Says that an undo or a redo put the encounter in this state */
	static markStepped = (encounter: Encounter) => {
		stepped[encounter.id] = getKey(encounter);
	};

	/** Says that the encounter has been changed by hand since */
	static clearStepped = (encounter: Encounter) => {
		delete stepped[encounter.id];
	};

	static isStepped = (encounter: Encounter) => stepped[encounter.id] === getKey(encounter);
}
