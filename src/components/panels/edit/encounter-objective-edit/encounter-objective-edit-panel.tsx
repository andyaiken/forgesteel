import { Encounter, EncounterObjectiveSetup } from '@/models/encounter';
import { Select, Space } from 'antd';
import { EncounterLogic } from '@/logic/encounter-logic';
import { EncounterObjectiveLogic } from '@/logic/encounter-objective-logic';
import { Field } from '@/components/controls/field/field';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Markdown } from '@/components/controls/markdown/markdown';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { Toggle } from '@/components/controls/toggle/toggle';
import { Utils } from '@/utils/utils';

import './encounter-objective-edit-panel.scss';

interface Props {
	encounter: Encounter;
	sourcebooks: Sourcebook[];
	onChange: (encounter: Encounter) => void;
}

export const EncounterObjectiveEditPanel = (props: Props) => {
	const setup = props.encounter.objective || null;
	const objective = setup ? EncounterObjectiveLogic.getObjective(setup.objectiveID) : null;
	const details = setup ? EncounterObjectiveLogic.getDetails(setup.objectiveID) : null;

	const setObjective = (objectiveID: string) => {
		const copy = Utils.copy(props.encounter);
		const value = objectiveID ? EncounterObjectiveLogic.getObjective(objectiveID) : null;
		copy.objective = value ? EncounterObjectiveLogic.createSetup(value.id) : null;
		props.onChange(copy);
	};

	const updateSetup = (change: (setup: EncounterObjectiveSetup) => void) => {
		const copy = Utils.copy(props.encounter);
		if (copy.objective) {
			change(copy.objective);
		}
		props.onChange(copy);
	};

	const getTargetOptions = () => {
		const monsters = props.encounter.groups.flatMap((g, n) => g.slots.map(slot => {
			const monster = EncounterLogic.getCustomizedMonster(slot.monsterID, slot.customization, props.sourcebooks);
			const name = monster ? monster.name : 'Unknown monster';
			return {
				value: slot.id,
				label: `${slot.count > 1 ? `${slot.count} × ` : ''}${name} (${g.name || `Group ${n + 1}`})`
			};
		}));

		const terrain = details?.targets?.includeTerrain ?
			props.encounter.terrain.map(slot => {
				const t = SourcebookLogic.getTerrains(props.sourcebooks).find(x => x.id === slot.terrainID);
				return {
					value: slot.id,
					label: `${slot.count > 1 ? `${slot.count} × ` : ''}${t ? t.name : 'Unknown terrain'} (terrain)`
				};
			})
			: [];

		return [ ...monsters, ...terrain ];
	};

	const targetOptions = getTargetOptions();

	return (
		<div className='encounter-objective-edit-panel'>
			<HeaderText>Objective</HeaderText>
			<Select
				style={{ width: '100%' }}
				options={[
					{ value: '', label: 'Custom (describe it in a note)' },
					...EncounterObjectiveLogic.getObjectives().map(o => ({ value: o.id, label: o.name }))
				]}
				optionRender={option => <div className='ds-text'>{option.data.label}</div>}
				value={setup ? setup.objectiveID : ''}
				onChange={setObjective}
			/>
			{
				setup && objective && details ?
					<Space orientation='vertical' style={{ width: '100%', marginTop: '10px' }}>
						<HeaderText level={3}>Success</HeaderText>
						<Markdown text={objective.successCondition} />
						<HeaderText level={3}>Difficulty</HeaderText>
						<Markdown text={objective.difficultyModifier} />
						{
							details.targets ?
								<div>
									<div className='ds-text bold-text'>{details.targets.label}</div>
									<Select
										style={{ width: '100%' }}
										mode='multiple'
										allowClear={true}
										placeholder={targetOptions.length > 0 ? 'Choose from the encounter' : 'Add monsters to the encounter first'}
										options={targetOptions}
										optionRender={option => <div className='ds-text'>{option.data.label}</div>}
										value={setup.targetSlotIDs.filter(id => targetOptions.some(o => o.value === id))}
										onChange={value => updateSetup(s => s.targetSlotIDs = value)}
									/>
									<div className='ds-text dimmed-text'>{details.targets.description}</div>
								</div>
								: null
						}
						{
							details.duration ?
								<NumberSpin
									label={details.duration.label}
									value={setup.duration}
									min={1}
									max={10}
									onChange={value => updateSetup(s => s.duration = value)}
								/>
								: null
						}
						{
							details.choices.map((choice, n) => {
								const chosen = EncounterObjectiveLogic.getChoice(setup, choice);
								return (
									<div key={n}>
										<div className='ds-text bold-text'>{choice.label}</div>
										<Select
											style={{ width: '100%' }}
											options={[
												{ value: '', label: choice.none.label, desc: choice.none.description },
												...choice.options.map(o => ({ value: o.id, label: o.label, desc: o.description }))
											]}
											optionRender={option => <Field label={option.data.label} value={option.data.desc} />}
											value={chosen ? chosen.id : ''}
											onChange={value => updateSetup(s => EncounterObjectiveLogic.setChoice(s, choice, value || null))}
										/>
										<div className='ds-text dimmed-text'>{chosen ? chosen.description : choice.none.description}</div>
									</div>
								);
							})
						}
						{
							details.flags.map(flag => (
								<div key={flag.id}>
									<Toggle
										label={flag.label}
										value={EncounterObjectiveLogic.hasFlag(setup, flag.id)}
										onChange={value => updateSetup(s => EncounterObjectiveLogic.setFlag(s, flag.id, value))}
									/>
									<div className='ds-text dimmed-text'>{flag.description}</div>
								</div>
							))
						}
					</Space>
					:
					<div className='ds-text dimmed-text' style={{ marginTop: '5px' }}>
						Choose one of the objectives from the rules so it counts toward the encounter's difficulty and victories.
						A custom objective is just a note, with no effect on difficulty.
					</div>
			}
		</div>
	);
};
