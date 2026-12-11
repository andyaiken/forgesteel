import { useHeroes, useOptions } from '@/contexts/data-context';
import { Encounter } from '@/models/encounter';
import { EncounterDifficultyLogic } from '@/logic/encounter-difficulty-logic';
import { OptionsLogic } from '@/logic/options-logic';
import { Sourcebook } from '@/models/sourcebook';

import './encounter-summary.scss';

interface Props {
	encounter: Encounter;
	sourcebooks: Sourcebook[];
}

/**
 * The line under an encounter's name in the library list, so a director can pick a fight
 * without opening each one: its difficulty, its EV, and the party that difficulty is for.
 */
export const EncounterSummary = (props: Props) => {
	const options = OptionsLogic.forEncounter(useOptions(), props.encounter);
	const heroes = useHeroes();

	const heroCount = OptionsLogic.getHeroCount(options, heroes);
	const heroLevel = OptionsLogic.getHeroLevel(options, heroes);
	const assessment = EncounterDifficultyLogic.assessForOptions(props.encounter, props.sourcebooks, options, heroes);
	const strength = assessment.strength;

	if (strength <= 0) {
		return (
			<div className='encounter-summary'>No monsters yet</div>
		);
	}

	const difficulty = assessment.difficulty;
	const party = options.heroParty || `${heroCount} ${heroCount === 1 ? 'hero' : 'heroes'}, level ${heroLevel}`;

	return (
		<div className='encounter-summary'>
			{difficulty} · {strength} EV · {party}
		</div>
	);
};
