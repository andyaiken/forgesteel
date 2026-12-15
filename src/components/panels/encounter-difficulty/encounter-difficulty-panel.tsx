import { useHeroes, useOptions } from '@/contexts/data-context';
import { Alert } from 'antd';
import { Encounter } from '@/models/encounter';
import { EncounterDifficultyBar } from '@/components/panels/encounter-difficulty-bar/encounter-difficulty-bar';
import { EncounterObjectiveLogic } from '@/logic/encounter-objective-logic';
import { Field } from '@/components/controls/field/field';
import { Markdown } from '@/components/controls/markdown/markdown';
import { OptionsLogic } from '@/logic/options-logic';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';

import './encounter-difficulty-panel.scss';

interface Props {
	encounter: Encounter;
	sourcebooks: Sourcebook[];
}

export const EncounterDifficultyPanel = (props: Props) => {
	const options = OptionsLogic.forEncounter(useOptions(), props.encounter);
	const heroes = useHeroes();

	const heroLevel = OptionsLogic.getHeroLevel(options, heroes);

	const objective = props.encounter.objective ? EncounterObjectiveLogic.getObjective(props.encounter.objective.objectiveID) : null;

	const warnings = [];
	const levels = props.encounter.groups
		.flatMap(g => g.slots)
		.map(s => SourcebookLogic.getMonster(props.sourcebooks, s.monsterID))
		.filter(m => !!m)
		.map(m => m.level);
	if (Math.max(...levels) > heroLevel + 2) {
		warnings.push(
			<Alert
				key='too-high-level'
				type='warning'
				showIcon={true}
				title={`This encounter contains a monster of level ${Math.max(...levels)}; for this party, anything above level ${heroLevel + 2} may cause problems.`}
			/>
		);
	}

	return (
		<div className='encounter-difficulty-panel'>
			<EncounterDifficultyBar encounter={props.encounter} sourcebooks={props.sourcebooks} />
			{warnings}
			{
				objective ?
					<Field label={EncounterObjectiveLogic.getSummary(props.encounter)} value={<Markdown text={objective.description} useSpan={true} />} />
					: null
			}
		</div>
	);
};
