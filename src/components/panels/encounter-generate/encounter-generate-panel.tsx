import { Alert, Button, Segmented, Select } from 'antd';
import { useHeroes, useOptions } from '@/contexts/data-context';
import { Collections } from '@/utils/collections';
import { Encounter } from '@/models/encounter';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { EncounterDifficultyLogic } from '@/logic/encounter-difficulty-logic';
import { EncounterLogic } from '@/logic/encounter-logic';
import { OptionsLogic } from '@/logic/options-logic';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { ThunderboltOutlined } from '@ant-design/icons';
import { Toggle } from '@/components/controls/toggle/toggle';
import { Utils } from '@/utils/utils';
import { useState } from 'react';

import './encounter-generate-panel.scss';

interface Props {
	encounter: Encounter;
	sourcebooks: Sourcebook[];
	onGenerate: (encounter: Encounter) => void;
}

export const EncounterGeneratePanel = (props: Props) => {
	const settings = useOptions();
	const heroes = useHeroes();
	const [ difficulty, setDifficulty ] = useState<EncounterDifficulty>(EncounterDifficulty.Standard);
	const [ keywords, setKeywords ] = useState<string[]>([]);
	const [ replace, setReplace ] = useState<boolean>(false);
	const [ failed, setFailed ] = useState<boolean>(false);

	const options = OptionsLogic.forEncounter(settings, props.encounter);
	const heroCount = OptionsLogic.getHeroCount(options, heroes);
	const heroLevel = OptionsLogic.getHeroLevel(options, heroes);
	const budgets = EncounterDifficultyLogic.getBudgets(options, heroes);
	const range = EncounterDifficultyLogic.getStrengthRange(budgets, difficulty);
	const hasMonsters = props.encounter.groups.some(g => g.slots.length > 0);
	const current = (replace || !hasMonsters) ? 0 : EncounterDifficultyLogic.getStrength(props.encounter, props.sourcebooks, heroCount);

	const generate = () => {
		const copy = Utils.copy(props.encounter);
		if (replace) {
			copy.groups = [];
		}
		const before = copy.groups.length;

		EncounterLogic.generateEncounter(copy, props.sourcebooks, {
			heroCount: heroCount,
			heroLevel: heroLevel,
			keywords: keywords,
			minStrength: range.min,
			maxStrength: range.max,
			maxLevel: heroLevel + (difficulty === EncounterDifficulty.Hard ? 2 : 1)
		});

		// If nothing fitted, leave the encounter as it was (rather than clearing it when replacing)
		const succeeded = copy.groups.length > before;
		setFailed(!succeeded);
		if (succeeded) {
			props.onGenerate(copy);
		}
	};

	const getStatus = () => {
		if (current > range.max) {
			return `This encounter is already above ${difficulty} (${current} EV).`;
		}
		if (current >= range.min) {
			return `This encounter is already ${difficulty} (${current} EV); generating will add monsters up to ${range.max} EV.`;
		}
		return hasMonsters && !replace ?
			`Adds about ${range.min - current}–${range.max - current} EV of monsters to what's already here, in groups of ${EncounterDifficultyLogic.getHeroValue(heroLevel)}–${EncounterDifficultyLogic.getHeroValue(heroLevel) * 2} EV.`
			: `Builds a ${difficulty.toLowerCase()} encounter worth ${range.min}–${range.max} EV, in groups of ${EncounterDifficultyLogic.getHeroValue(heroLevel)}–${EncounterDifficultyLogic.getHeroValue(heroLevel) * 2} EV.`;
	};

	return (
		<div className='encounter-generate-panel'>
			<Segmented
				block={true}
				options={[ EncounterDifficulty.Easy, EncounterDifficulty.Standard, EncounterDifficulty.Hard ]}
				value={difficulty}
				onChange={value => { setDifficulty(value); setFailed(false); }}
			/>
			<Select
				style={{ width: '100%' }}
				mode='tags'
				allowClear={true}
				placeholder='Any monsters (one monster group, picked at random)'
				options={Collections.sort(Collections.distinct(SourcebookLogic.getMonsters(props.sourcebooks).flatMap(m => m.keywords), kw => kw), kw => kw).map(kw => ({ value: kw, label: kw }))}
				optionRender={opt => <div className='ds-text'>{opt.data.value}</div>}
				value={keywords}
				onChange={value => { setKeywords(value); setFailed(false); }}
			/>
			{hasMonsters ? <Toggle label='Replace the monsters already in this encounter' value={replace} onChange={setReplace} /> : null}
			<div className='ds-text dimmed-text small-text'>{getStatus()}</div>
			{
				failed ?
					<Alert type='warning' showIcon={true} title='No monsters fit; try other keywords or a different difficulty.' />
					: null
			}
			<Button block={true} type='primary' icon={<ThunderboltOutlined />} disabled={current > range.max} onClick={generate}>
				{hasMonsters && !replace ? 'Add Monsters' : 'Generate'}
			</Button>
		</div>
	);
};
