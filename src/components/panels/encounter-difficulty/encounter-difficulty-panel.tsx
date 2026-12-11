import { Alert, Slider } from 'antd';
import { useHeroes, useOptions } from '@/contexts/data-context';
import { Encounter } from '@/models/encounter';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { EncounterDifficultyLogic } from '@/logic/encounter-difficulty-logic';
import { EncounterLogic } from '@/logic/encounter-logic';
import { EncounterObjectiveLogic } from '@/logic/encounter-objective-logic';
import { Field } from '@/components/controls/field/field';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Info } from '@/components/controls/info/info';
import { OptionsLogic } from '@/logic/options-logic';
import { ReactNode } from 'react';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { StatsRow } from '@/components/panels/stats-row/stats-row';

import './encounter-difficulty-panel.scss';

interface Props {
	encounter: Encounter;
	sourcebooks: Sourcebook[];
	showHeader?: boolean;
}

export const EncounterDifficultyPanel = (props: Props) => {
	const options = OptionsLogic.forEncounter(useOptions(), props.encounter);
	const heroes = useHeroes();

	const monsterCount = EncounterLogic.getMonsterCount(props.encounter, props.sourcebooks);
	const assessment = EncounterDifficultyLogic.assessForOptions(props.encounter, props.sourcebooks, options, heroes);
	const budgets = assessment.budgets;
	const strength = assessment.strength;
	const difficulty = assessment.difficulty;
	const victories = assessment.victories;
	const label = (value: EncounterDifficulty) => EncounterObjectiveLogic.shiftDifficulty(value, assessment.steps);

	const marks: Record<string | number, ReactNode> = {};
	marks[0] = <div className='ds-text dimmed-text small-text'>{label(EncounterDifficulty.Trivial)}</div>;
	marks[budgets.maxTrivial + 1] = <div className='ds-text dimmed-text small-text'>{label(EncounterDifficulty.Easy)}</div>;
	marks[budgets.maxEasy + 1] = <div className='ds-text dimmed-text small-text'>{label(EncounterDifficulty.Standard)}</div>;
	marks[budgets.maxStandard + 1] = <div className='ds-text dimmed-text small-text'>{label(EncounterDifficulty.Hard)}</div>;
	marks[budgets.maxHard + 1] = <div className='ds-text dimmed-text small-text'>{label(EncounterDifficulty.Extreme)}</div>;

	const heroLevel = OptionsLogic.getHeroLevel(options, heroes);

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
			{props.showHeader !== false ? <HeaderText level={1}>Encounter Difficulty</HeaderText> : null}
			<div className='ds-text'>
				Difficulty for {OptionsLogic.getPartyDescription(options)}{props.encounter.party ? ' (set for this encounter)' : ''}.
				<Info>
					<p>
						{
							props.encounter.party ?
								'This encounter has its own party size and level, which you can change in the encounter builder.'
								: 'You can change the party size and level in Settings, or set them for this encounter in the encounter builder.'
						}
					</p>
				</Info>
			</div>
			<div className='encounter-slider'>
				<Slider
					range={true}
					marks={marks}
					min={0}
					max={Math.max(budgets.maxHard * 1.1, strength)}
					value={[ strength ]}
					styles={{
						track: {
							background: 'transparent'
						}
					}}
					tooltip={{ open: false }}
				/>
			</div>
			<StatsRow>
				<Field orientation='vertical' label='Monsters' value={monsterCount} />
				<Field orientation='vertical' label='Strength' value={strength} />
				<Field orientation='vertical' label='Difficulty' value={difficulty} />
				{props.encounter.objective ? <Field orientation='vertical' label='Objective' value={EncounterObjectiveLogic.getSummary(props.encounter)} /> : null}
				<Field orientation='vertical' label='Victories' value={victories} />
			</StatsRow>
			{warnings}
		</div>
	);
};
