import { Button, Select, Space, Tabs } from 'antd';
import { CaretDownOutlined, CaretUpOutlined, PlusOutlined } from '@ant-design/icons';
import { EndingCards, MontageEnding } from '@/components/panels/ending-cards/ending-cards';
import { TabLabel, useTabMarks } from '@/components/controls/tab-label/tab-label';
import { UndoStepContext, useUndoHistory } from '@/hooks/use-undo-history';
import { useHeroes, useOptions } from '@/contexts/data-context';
import { Characteristic } from '@/enums/characteristic';
import { Collections } from '@/utils/collections';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { Empty } from '@/components/controls/empty/empty';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { Expander } from '@/components/controls/expander/expander';
import { FactoryLogic } from '@/logic/factory-logic';
import { FoldingList } from '@/components/controls/folding-list/folding-list';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { MarkdownEditor } from '@/components/controls/markdown/markdown';
import { Montage } from '@/models/montage';
import { MontageCharacteristics } from '@/components/panels/montage-characteristics/montage-characteristics';
import { MontageLogic } from '@/logic/montage-logic';
import { MontagePanel } from '@/components/panels/elements/montage-panel/montage-panel';
import { NameDescEditPanel } from '@/components/panels/edit/name-desc-edit/name-desc-edit-panel';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { PanelMode } from '@/enums/panel-mode';
import { PipTracks } from '@/components/controls/pip-tracks/pip-tracks';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { Sourcebook } from '@/models/sourcebook';
import { TextInput } from '@/components/controls/text-input/text-input';
import { Toggle } from '@/components/controls/toggle/toggle';
import { UndoButtons } from '@/components/controls/undo-buttons/undo-buttons';
import { Utils } from '@/utils/utils';
import { useState } from 'react';

import './montage-edit-panel.scss';

interface Props {
	montage: Montage;
	sourcebooks: Sourcebook[];
	mode?: PanelMode;
	onChange: (montage: Montage) => void;
}

export const MontageEditPanel = (props: Props) => {
	// (Undo and redo tell whoever owns the montage, as an edit does)
	const history = useUndoHistory<Montage>(props.montage, props.onChange);
	const montage = history.value;
	const setMontage = history.set;
	// The ending being written, on the Outcomes tab
	const [ selectedEnding, setSelectedEnding ] = useState<MontageEnding>('Total Success');
	const heroes = useHeroes();
	const options = useOptions();
	// The tab that's showing, so that a tab whose contents change out of sight can say so
	// (What each ending is worth goes by the difficulty, which is set on the Scene tab)
	const [ activeTab, setActiveTab ] = useState('1');
	const marks = useTabMarks(activeTab, { 4: montage.difficulty });

	const getNameAndDescriptionSection = () => {
		const onChange = (name: string, desc: string) => {
			const copy = Utils.copy(montage);
			copy.name = name;
			copy.description = desc;
			setMontage(copy);
			props.onChange(copy);
		};

		return (
			<NameDescEditPanel
				element={montage}
				onChange={onChange}
			/>
		);
	};

	const getMontageSceneSection = () => {
		const setDifficulty = (value: EncounterDifficulty) => {
			const copy = Utils.copy(montage);
			copy.difficulty = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setScene = (value: string) => {
			const copy = Utils.copy(montage);
			copy.scene = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setSuccessLimitOverride = (value: number | undefined) => {
			const copy = Utils.copy(montage);
			copy.successLimitOverride = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setFailureLimitOverride = (value: number | undefined) => {
			const copy = Utils.copy(montage);
			copy.failureLimitOverride = value;
			setMontage(copy);
			props.onChange(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<HeaderText>Difficulty</HeaderText>
				<Select
					style={{ width: '100%' }}
					placeholder='Select difficulty'
					options={[ EncounterDifficulty.Easy, EncounterDifficulty.Standard, EncounterDifficulty.Hard ].map(diff => ({ value: diff, label: <div className='ds-text'>{diff}</div> }))}
					value={montage.difficulty}
					onChange={setDifficulty}
				/>
				<PipTracks
					successLimit={MontageLogic.getSuccessLimit(montage, heroes, options)}
					failureLimit={MontageLogic.getFailureLimit(montage, heroes, options)}
				/>
				<Toggle
					label='Override successes'
					value={montage.successLimitOverride !== undefined}
					onChange={value => setSuccessLimitOverride(value ? MontageLogic.getSuccessLimit(montage, heroes, options) : undefined)}
				/>
				{
					montage.successLimitOverride !== undefined ?
						<NumberSpin
							min={1}
							value={MontageLogic.getSuccessLimit(montage, heroes, options)}
							onChange={setSuccessLimitOverride}
						/>
						: null
				}
				<Toggle
					label='Override failures'
					value={montage.failureLimitOverride !== undefined}
					onChange={value => setFailureLimitOverride(value ? MontageLogic.getFailureLimit(montage, heroes, options) : undefined)}
				/>
				{
					montage.failureLimitOverride !== undefined ?
						<NumberSpin
							min={1}
							value={MontageLogic.getFailureLimit(montage, heroes, options)}
							onChange={setFailureLimitOverride}
						/>
						: null
				}
				<HeaderText>Setting the Scene</HeaderText>
				<MarkdownEditor value={montage.scene} onChange={setScene} />
			</Space>
		);
	};

	const getMontageSectionsSection = () => {
		const addSection = () => {
			const copy = Utils.copy(montage);
			copy.sections.push(FactoryLogic.createMontageSection());
			setMontage(copy);
			props.onChange(copy);
		};

		const setSectionName = (index: number, value: string) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[index];
			s.name = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setSectionDescription = (index: number, value: string) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[index];
			s.description = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setSectionTwistInfo = (index: number, value: string) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[index];
			s.twistInfo = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const moveSection = (index: number, direction: 'up' | 'down') => {
			const copy = Utils.copy(montage);
			copy.sections = Collections.move(copy.sections, index, direction);
			setMontage(copy);
			props.onChange(copy);
		};

		const deleteSection = (id: string) => {
			const copy = Utils.copy(montage);
			copy.sections = copy.sections.filter(s => s.id !== id);
			setMontage(copy);
			props.onChange(copy);
		};

		const addChallenge = (sectionIndex: number) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			s.challenges.push(FactoryLogic.createMontageChallenge({
				id: Utils.guid(),
				name: '',
				description: ''
			}));
			setMontage(copy);
			props.onChange(copy);
		};

		const setChallengeName = (sectionIndex: number, challengeIndex: number, value: string) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			const c = s.challenges[challengeIndex];
			c.name = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setChallengeDescription = (sectionIndex: number, challengeIndex: number, value: string) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			const c = s.challenges[challengeIndex];
			c.description = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setChallengeCharacteristics = (sectionIndex: number, challengeIndex: number, value: Characteristic[]) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			const c = s.challenges[challengeIndex];
			c.characteristics = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setChallengeSkills = (sectionIndex: number, challengeIndex: number, value: string) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			const c = s.challenges[challengeIndex];
			c.skills = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setChallengeAbilities = (sectionIndex: number, challengeIndex: number, value: string) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			const c = s.challenges[challengeIndex];
			c.abilities = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setChallengeUses = (sectionIndex: number, challengeIndex: number, value: number) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			const c = s.challenges[challengeIndex];
			c.uses = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const moveChallenge = (sectionIndex: number, challengeIndex: number, direction: 'up' | 'down') => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			s.challenges = Collections.move(s.challenges, challengeIndex, direction);
			setMontage(copy);
			props.onChange(copy);
		};

		const deleteChallenge = (sectionIndex: number, id: string) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			s.challenges = s.challenges.filter(c => c.id !== id);
			setMontage(copy);
			props.onChange(copy);
		};

		const addTwist = (sectionIndex: number) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			s.twists.push(FactoryLogic.createMontageChallenge({
				id: Utils.guid(),
				name: '',
				description: ''
			}));
			setMontage(copy);
			props.onChange(copy);
		};

		const setTwistName = (sectionIndex: number, twistIndex: number, value: string) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			const t = s.twists[twistIndex];
			t.name = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setTwistDescription = (sectionIndex: number, twistIndex: number, value: string) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			const t = s.twists[twistIndex];
			t.description = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setTwistCharacteristics = (sectionIndex: number, twistIndex: number, value: Characteristic[]) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			const t = s.twists[twistIndex];
			t.characteristics = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setTwistSkills = (sectionIndex: number, twistIndex: number, value: string) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			const t = s.twists[twistIndex];
			t.skills = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setTwistAbilities = (sectionIndex: number, twistIndex: number, value: string) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			const t = s.twists[twistIndex];
			t.abilities = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setTwistUses = (sectionIndex: number, twistIndex: number, value: number) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			const t = s.twists[twistIndex];
			t.uses = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const moveTwist = (sectionIndex: number, twistIndex: number, direction: 'up' | 'down') => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			s.twists = Collections.move(s.twists, twistIndex, direction);
			setMontage(copy);
			props.onChange(copy);
		};

		const deleteTwist = (sectionIndex: number, id: string) => {
			const copy = Utils.copy(montage);
			const s = copy.sections[sectionIndex];
			s.twists = s.twists.filter(t => t.id !== id);
			setMontage(copy);
			props.onChange(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<HeaderText
					extra={
						<Button type='text' icon={<PlusOutlined />} onClick={addSection} />
					}
				>
					Sections
				</HeaderText>
				<FoldingList>
					{montage.sections.map((s, sectionIndex) => (
						<Expander
							key={s.id}
							title={s.name || 'Section'}
							extra={[
								<Button key='up' type='text' title='Move Up' icon={<CaretUpOutlined />} onClick={e => { e.stopPropagation(); moveSection(sectionIndex, 'up'); }} />,
								<Button key='down' type='text' title='Move Down' icon={<CaretDownOutlined />} onClick={e => { e.stopPropagation(); moveSection(sectionIndex, 'down'); }} />,
								<DangerButton key='delete' mode='clear' onConfirm={e => { e.stopPropagation(); deleteSection(s.id); }} />
							]}
						>
							<MontageCharacteristics section={s} />
							<Tabs
								items={[
									{
										key: '1',
										label: 'Section',
										children: (
											<div>
												<HeaderText>Name</HeaderText>
												<MarkdownEditor value={s.name} onChange={value => setSectionName(sectionIndex, value)} />
												<HeaderText>Description</HeaderText>
												<MarkdownEditor value={s.description} onChange={value => setSectionDescription(sectionIndex, value)} />
											</div>
										)
									},
									{
										key: '2',
										label: <TabLabel count={s.challenges.length}>Challenges</TabLabel>,
										children: (
											<Space orientation='vertical' style={{ width: '100%' }}>
												<HeaderText
													extra={
														<Button type='text' icon={<PlusOutlined />} onClick={() => addChallenge(sectionIndex)} />
													}
												>
													Challenges
												</HeaderText>
												<FoldingList>
													{s.challenges.map((c, challengeIndex) => (
														<Expander
															key={c.id}
															title={c.name || 'Challenge'}
															extra={[
																<Button key='up' type='text' title='Move Up' icon={<CaretUpOutlined />} onClick={e => { e.stopPropagation(); moveChallenge(sectionIndex, challengeIndex, 'up'); }} />,
																<Button key='down' type='text' title='Move Down' icon={<CaretDownOutlined />} onClick={e => { e.stopPropagation(); moveChallenge(sectionIndex, challengeIndex, 'down'); }} />,
																<DangerButton key='delete' mode='clear' onConfirm={e => { e.stopPropagation(); deleteChallenge(sectionIndex, c.id); }} />
															]}
														>
															<HeaderText>Name</HeaderText>
															<TextInput
																status={c.name === '' ? 'warning' : ''}
																placeholder='Name'
																allowClear={true}
																value={c.name}
																onChange={value => setChallengeName(sectionIndex, challengeIndex, value)}
															/>
															<HeaderText>Description</HeaderText>
															<MarkdownEditor value={c.description} onChange={value => setChallengeDescription(sectionIndex, challengeIndex, value)} />
															<HeaderText>Characteristics</HeaderText>
															<Select
																style={{ width: '100%' }}
																mode='multiple'
																placeholder='Select characteristics'
																options={[ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ].map(ch => ({ value: ch }))}
																optionRender={option => <div className='ds-text'>{option.data.value}</div>}
																value={c.characteristics}
																onChange={value => setChallengeCharacteristics(sectionIndex, challengeIndex, value)}
															/>
															<HeaderText>Skills</HeaderText>
															<TextInput
																placeholder='Skills'
																allowClear={true}
																value={c.skills}
																onChange={value => setChallengeSkills(sectionIndex, challengeIndex, value)}
															/>
															<HeaderText>Abilities</HeaderText>
															<TextInput
																placeholder='Abilities'
																allowClear={true}
																value={c.abilities}
																onChange={value => setChallengeAbilities(sectionIndex, challengeIndex, value)}
															/>
															<HeaderText>Uses</HeaderText>
															<NumberSpin label='Uses' min={1} value={c.uses} onChange={value => setChallengeUses(sectionIndex, challengeIndex, value)} />
														</Expander>
													))}
												</FoldingList>
												{
													s.challenges.length === 0 ?
														<Empty />
														: null
												}
											</Space>
										)
									},
									{
										key: '3',
										label: <TabLabel count={s.twists.length}>Twists</TabLabel>,
										children: (
											<Space orientation='vertical' style={{ width: '100%' }}>
												<HeaderText
													extra={
														<Button type='text' icon={<PlusOutlined />} onClick={() => addTwist(sectionIndex)} />
													}
												>
													Twists
												</HeaderText>
												<MarkdownEditor value={s.twistInfo} onChange={value => setSectionTwistInfo(sectionIndex, value)} />
												<FoldingList>
													{s.twists.map((t, twistIndex) => (
														<Expander
															key={t.id}
															title={t.name || 'Twist'}
															extra={[
																<Button key='up' type='text' title='Move Up' icon={<CaretUpOutlined />} onClick={e => { e.stopPropagation(); moveTwist(sectionIndex, twistIndex, 'up'); }} />,
																<Button key='down' type='text' title='Move Down' icon={<CaretDownOutlined />} onClick={e => { e.stopPropagation(); moveTwist(sectionIndex, twistIndex, 'down'); }} />,
																<DangerButton key='delete' mode='clear' onConfirm={e => { e.stopPropagation(); deleteTwist(sectionIndex, t.id); }} />
															]}
														>
															<HeaderText>Name</HeaderText>
															<TextInput
																status={t.name === '' ? 'warning' : ''}
																placeholder='Name'
																allowClear={true}
																value={t.name}
																onChange={value => setTwistName(sectionIndex, twistIndex, value)}
															/>
															<HeaderText>Description</HeaderText>
															<MarkdownEditor value={t.description} onChange={value => setTwistDescription(sectionIndex, twistIndex, value)} />
															<HeaderText>Characteristics</HeaderText>
															<Select
																style={{ width: '100%' }}
																status={t.characteristics.length < 2 ? 'warning' : ''}
																mode='multiple'
																placeholder='Select characteristics'
																options={[ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ].map(ch => ({ value: ch }))}
																optionRender={option => <div className='ds-text'>{option.data.value}</div>}
																value={t.characteristics}
																onChange={value => setTwistCharacteristics(sectionIndex, twistIndex, value)}
															/>
															<HeaderText>Skills</HeaderText>
															<TextInput
																status={t.skills === '' ? 'warning' : ''}
																placeholder='Skills'
																allowClear={true}
																value={t.skills}
																onChange={value => setTwistSkills(sectionIndex, twistIndex, value)}
															/>
															<HeaderText>Abilities</HeaderText>
															<TextInput
																status={t.abilities === '' ? 'warning' : ''}
																placeholder='Skills'
																allowClear={true}
																value={t.abilities}
																onChange={value => setTwistAbilities(sectionIndex, twistIndex, value)}
															/>
															<HeaderText>Uses</HeaderText>
															<NumberSpin label='Uses' min={1} value={t.uses} onChange={value => setTwistUses(sectionIndex, twistIndex, value)} />
														</Expander>
													))}
												</FoldingList>
												{
													s.twists.length === 0 ?
														<Empty />
														: null
												}
											</Space>
										)
									}
								]}
							/>
						</Expander>
					))}
				</FoldingList>
				{
					montage.sections.length === 0 ?
						<Empty />
						: null
				}
			</Space>
		);
	};

	const getMontageOutcomesSection = () => {
		const setSuccess = (value: string) => {
			const copy = Utils.copy(montage);
			copy.outcomes.totalSuccess = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setPartial = (value: string) => {
			const copy = Utils.copy(montage);
			copy.outcomes.partialSuccess = value;
			setMontage(copy);
			props.onChange(copy);
		};

		const setFailure = (value: string) => {
			const copy = Utils.copy(montage);
			copy.outcomes.totalFailure = value;
			setMontage(copy);
			props.onChange(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<EndingCards montage={montage} selected={selectedEnding} onSelect={setSelectedEnding} />
				<HeaderText>{selectedEnding}</HeaderText>
				{selectedEnding === 'Total Success' ? <MarkdownEditor key='success' value={montage.outcomes.totalSuccess} onChange={setSuccess} /> : null}
				{selectedEnding === 'Partial Success' ? <MarkdownEditor key='partial' value={montage.outcomes.partialSuccess} onChange={setPartial} /> : null}
				{selectedEnding === 'Total Failure' ? <MarkdownEditor key='failure' value={montage.outcomes.totalFailure} onChange={setFailure} /> : null}
			</Space>
		);
	};

	return (
		<UndoStepContext value={history.steps}>
			<div className='montage-edit-panel'>
				<div className='montage-workspace-column'>
					<Tabs
						activeKey={activeTab}
						onChange={setActiveTab}
						tabBarExtraContent={<UndoButtons history={history} />}
						items={[
							{
								key: '1',
								label: 'Montage',
								children: getNameAndDescriptionSection()
							},
							{
								key: '2',
								label: 'Scene',
								children: getMontageSceneSection()
							},
							{
								key: '3',
								label: <TabLabel count={montage.sections.length}>Sections</TabLabel>,
								children: getMontageSectionsSection()
							},
							{
								key: '4',
								label: <TabLabel marked={marks.includes('4')}>Outcomes</TabLabel>,
								children: getMontageOutcomesSection()
							}
						]}
					/>
				</div>
				{
					props.mode === PanelMode.Full ?
						<div className='montage-preview-column'>
							<Tabs
								items={[
									{
										key: '1',
										label: 'Preview',
										children: (
											<SelectablePanel>
												<MontagePanel
													montage={montage}
													sourcebooks={props.sourcebooks}
													mode={PanelMode.Full}
												/>
											</SelectablePanel>
										)
									}
								]}
							/>
						</div>
						: null
				}
			</div>
		</UndoStepContext>
	);
};
