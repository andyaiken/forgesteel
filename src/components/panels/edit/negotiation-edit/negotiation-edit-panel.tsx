import { Button, Select, Space, Tabs } from 'antd';
import { CaretDownOutlined, CaretUpOutlined, PlusOutlined } from '@ant-design/icons';
import { OutcomeLadder, getInterestColor } from '@/components/panels/outcome-ladder/outcome-ladder';
import { TabLabel, useTabMarks } from '@/components/controls/tab-label/tab-label';
import { UndoStepContext, useUndoHistory } from '@/hooks/use-undo-history';
import { useEffect, useState } from 'react';
import { AttitudeType } from '@/enums/attitude-type';
import { Collections } from '@/utils/collections';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { Empty } from '@/components/controls/empty/empty';
import { Expander } from '@/components/controls/expander/expander';
import { Field } from '@/components/controls/field/field';
import { FoldingList } from '@/components/controls/folding-list/folding-list';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { MarkdownEditor } from '@/components/controls/markdown/markdown';
import { NameDescEditPanel } from '@/components/panels/edit/name-desc-edit/name-desc-edit-panel';
import { Negotiation } from '@/models/negotiation';
import { NegotiationLogic } from '@/logic/negotiation-logic';
import { NegotiationPanel } from '@/components/panels/elements/negotiation-panel/negotiation-panel';
import { NegotiationTrait } from '@/enums/negotiation-trait';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { PanelMode } from '@/enums/panel-mode';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { StepTrack } from '@/components/controls/step-track/step-track';
import { UndoButtons } from '@/components/controls/undo-buttons/undo-buttons';
import { Utils } from '@/utils/utils';

import './negotiation-edit-panel.scss';

interface Props {
	negotiation: Negotiation;
	sourcebooks: Sourcebook[];
	mode?: PanelMode;
	onChange: (negotiation: Negotiation) => void;
}

export const NegotiationEditPanel = (props: Props) => {
	// Motivations and pitfalls have nothing of their own to tell them apart (two can have the same trait),
	// so each row is given a key here that stays with it as rows are added, moved and removed
	const [ rowKeys, setRowKeys ] = useState({
		motivations: props.negotiation.motivations.map(() => Utils.guid()),
		pitfalls: props.negotiation.pitfalls.map(() => Utils.guid())
	});
	// The keys that went with each state of the negotiation, so that undo and redo bring the rows back as themselves
	const [ keysFor ] = useState(() => new WeakMap<Negotiation, typeof rowKeys>());
	// (Undo and redo tell whoever owns the negotiation, as an edit does)
	const history = useUndoHistory<Negotiation>(props.negotiation, props.onChange, {
		onStep: (_, to) => setRowKeys(keysFor.get(to) ?? { motivations: to.motivations.map(() => Utils.guid()), pitfalls: to.pitfalls.map(() => Utils.guid()) })
	});
	const negotiation = history.value;
	const setNegotiation = history.set;
	useEffect(() => {
		keysFor.set(negotiation, rowKeys);
	}, [ keysFor, negotiation, rowKeys ]);
	// The outcome being written, on the Outcomes tab: to begin with, the one the negotiation would end on if nothing changed
	const [ selectedOutcome, setSelectedOutcome ] = useState(props.negotiation.interest);
	// The tab that's showing, so that a tab whose contents change out of sight can say so
	// (The outcomes are laid out from the interest the negotiation starts at, which is set on the Details tab)
	const [ activeTab, setActiveTab ] = useState('1');
	const marks = useTabMarks(activeTab, { 5: negotiation.interest });

	const getNameAndDescriptionSection = () => {
		const onChange = (name: string, desc: string) => {
			const copy = Utils.copy(negotiation);
			copy.name = name;
			copy.description = desc;
			setNegotiation(copy);
			props.onChange(copy);
		};

		return (
			<NameDescEditPanel
				element={negotiation}
				onChange={onChange}
			/>
		);
	};

	const getNegotiationDetailsSection = () => {
		const setAttitude = (value: AttitudeType) => {
			const copy = Utils.copy(negotiation);
			copy.attitude = value;
			copy.interest = NegotiationLogic.getInterest(value);
			copy.patience = NegotiationLogic.getPatience(value);
			delete copy.initialInterest;
			delete copy.initialPatience;
			setNegotiation(copy);
			props.onChange(copy);
		};

		const setInterest = (value: number) => {
			const copy = Utils.copy(negotiation);
			copy.interest = value;
			delete copy.initialInterest;
			delete copy.initialPatience;
			setNegotiation(copy);
			props.onChange(copy);
		};

		const setPatience = (value: number) => {
			const copy = Utils.copy(negotiation);
			copy.patience = value;
			delete copy.initialInterest;
			delete copy.initialPatience;
			setNegotiation(copy);
			props.onChange(copy);
		};

		const setImpression = (value: number) => {
			const copy = Utils.copy(negotiation);
			copy.impression = value;
			setNegotiation(copy);
			props.onChange(copy);
		};

		const setLanguages = (value: string[]) => {
			const copy = Utils.copy(negotiation);
			copy.languages = value;
			setNegotiation(copy);
			props.onChange(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<HeaderText>Attitude</HeaderText>
				<Select
					style={{ width: '100%' }}
					options={[ AttitudeType.Trusting, AttitudeType.Friendly, AttitudeType.Open, AttitudeType.Neutral, AttitudeType.Suspicious, AttitudeType.Hostile ].map(a => ({ value: a, label: a, desc: NegotiationLogic.getAttitudeDescription(a) }))}
					optionRender={option => <Field label={option.data.value} value={option.data.desc} />}
					value={negotiation.attitude}
					onChange={setAttitude}
				/>
				<HeaderText>Interest and Patience</HeaderText>
				<NumberSpin min={0} max={5} value={negotiation.interest} onChange={setInterest}>
					<StepTrack
						label='Interest'
						value={negotiation.interest}
						color={getInterestColor(negotiation.interest)}
						mark={NegotiationLogic.getInterest(negotiation.attitude)}
						markLabel={`${negotiation.attitude} starts at ${NegotiationLogic.getInterest(negotiation.attitude)}`}
					/>
				</NumberSpin>
				<NumberSpin min={0} max={5} value={negotiation.patience} onChange={setPatience}>
					<StepTrack
						label='Patience'
						value={negotiation.patience}
						mark={NegotiationLogic.getPatience(negotiation.attitude)}
						markLabel={`${negotiation.attitude} starts at ${NegotiationLogic.getPatience(negotiation.attitude)}`}
					/>
				</NumberSpin>
				<HeaderText>Impression</HeaderText>
				<NumberSpin min={0} max={15} value={negotiation.impression} onChange={setImpression} />
				<HeaderText>Languages</HeaderText>
				<Select
					style={{ width: '100%' }}
					mode='tags'
					placeholder='Select languages'
					options={SourcebookLogic.getLanguages(props.sourcebooks).map(l => ({ value: l.name, label: l.name, desc: l.description }))}
					optionRender={option => <Field label={option.data.value} value={option.data.desc} />}
					value={negotiation.languages}
					onChange={setLanguages}
				/>
			</Space>
		);
	};

	const getNegotiationMotivationsSection = () => {
		const addMotivation = () => {
			const copy = Utils.copy(negotiation);
			copy.motivations.push({
				trait: NegotiationTrait.Benevolence,
				description: ''
			});
			setRowKeys({ ...rowKeys, motivations: [ ...rowKeys.motivations, Utils.guid() ] });
			setNegotiation(copy);
			props.onChange(copy);
		};

		const setMotivationTrait = (index: number, value: NegotiationTrait) => {
			const copy = Utils.copy(negotiation);
			const m = copy.motivations[index];
			m.trait = value;
			setNegotiation(copy);
			props.onChange(copy);
		};

		const setMotivationDescription = (index: number, value: string) => {
			const copy = Utils.copy(negotiation);
			const m = copy.motivations[index];
			m.description = value;
			setNegotiation(copy);
			props.onChange(copy);
		};

		const moveMotivation = (index: number, direction: 'up' | 'down') => {
			const copy = Utils.copy(negotiation);
			copy.motivations = Collections.move(copy.motivations, index, direction);
			setRowKeys({ ...rowKeys, motivations: Collections.move([ ...rowKeys.motivations ], index, direction) });
			setNegotiation(copy);
			props.onChange(copy);
		};

		const deleteMotivation = (index: number) => {
			const copy = Utils.copy(negotiation);
			copy.motivations = copy.motivations.filter((_, n) => n !== index);
			setRowKeys({ ...rowKeys, motivations: rowKeys.motivations.filter((_, n) => n !== index) });
			setNegotiation(copy);
			props.onChange(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<HeaderText
					extra={
						<Button type='text' icon={<PlusOutlined />} onClick={addMotivation} />
					}
				>
					Motivations
				</HeaderText>
				<FoldingList>
					{negotiation.motivations.map((m, n) => (
						<Expander
							key={rowKeys.motivations[n] ?? `m${n}`}
							title={m.trait}
							extra={[
								<Button key='up' type='text' title='Move Up' icon={<CaretUpOutlined />} onClick={e => { e.stopPropagation(); moveMotivation(n, 'up'); }} />,
								<Button key='down' type='text' title='Move Down' icon={<CaretDownOutlined />} onClick={e => { e.stopPropagation(); moveMotivation(n, 'down'); }} />,
								<DangerButton key='delete' mode='clear' onConfirm={e => { e.stopPropagation(); deleteMotivation(n); }} />
							]}
						>
							<HeaderText>Motivation</HeaderText>
							<Space orientation='vertical' style={{ width: '100%' }}>
								<Select
									style={{ width: '100%' }}
									placeholder='Trait'
									options={[ NegotiationTrait.Benevolence, NegotiationTrait.Discovery, NegotiationTrait.Freedom, NegotiationTrait.Greed, NegotiationTrait.HigherAuthority, NegotiationTrait.Justice, NegotiationTrait.Legacy, NegotiationTrait.Peace, NegotiationTrait.Power, NegotiationTrait.Protection, NegotiationTrait.Revelry, NegotiationTrait.Vengeance ].map(nt => ({ label: nt, value: nt, desc: NegotiationLogic.getMotivationDescription(nt) }))}
									optionRender={option => <Field label={option.data.label} value={option.data.desc} />}
									value={m.trait}
									onChange={t => setMotivationTrait(n, t)}
								/>
								<MarkdownEditor placeholder='Description' value={m.description} onChange={value => setMotivationDescription(n, value)} />
							</Space>
						</Expander>
					))}
				</FoldingList>
				{
					negotiation.motivations.length === 0 ?
						<Empty />
						: null
				}
			</Space>
		);
	};

	const getNegotiationPitfallsSection = () => {
		const addPitfall = () => {
			const copy = Utils.copy(negotiation);
			copy.pitfalls.push({
				trait: NegotiationTrait.Benevolence,
				description: ''
			});
			setRowKeys({ ...rowKeys, pitfalls: [ ...rowKeys.pitfalls, Utils.guid() ] });
			setNegotiation(copy);
			props.onChange(copy);
		};

		const setPitfallTrait = (index: number, value: NegotiationTrait) => {
			const copy = Utils.copy(negotiation);
			const m = copy.pitfalls[index];
			m.trait = value;
			setNegotiation(copy);
			props.onChange(copy);
		};

		const setPitfallDescription = (index: number, value: string) => {
			const copy = Utils.copy(negotiation);
			const m = copy.pitfalls[index];
			m.description = value;
			setNegotiation(copy);
			props.onChange(copy);
		};

		const movePitfall = (index: number, direction: 'up' | 'down') => {
			const copy = Utils.copy(negotiation);
			copy.pitfalls = Collections.move(copy.pitfalls, index, direction);
			setRowKeys({ ...rowKeys, pitfalls: Collections.move([ ...rowKeys.pitfalls ], index, direction) });
			setNegotiation(copy);
			props.onChange(copy);
		};

		const deletePitfall = (index: number) => {
			const copy = Utils.copy(negotiation);
			copy.pitfalls = copy.pitfalls.filter((_, n) => n !== index);
			setRowKeys({ ...rowKeys, pitfalls: rowKeys.pitfalls.filter((_, n) => n !== index) });
			setNegotiation(copy);
			props.onChange(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<HeaderText
					extra={
						<Button type='text' icon={<PlusOutlined />} onClick={addPitfall} />
					}
				>
					Pitfalls
				</HeaderText>
				<FoldingList>
					{negotiation.pitfalls.map((p, n) => (
						<Expander
							key={rowKeys.pitfalls[n] ?? `p${n}`}
							title={p.trait}
							extra={[
								<Button key='up' type='text' title='Move Up' icon={<CaretUpOutlined />} onClick={e => { e.stopPropagation(); movePitfall(n, 'up'); }} />,
								<Button key='down' type='text' title='Move Down' icon={<CaretDownOutlined />} onClick={e => { e.stopPropagation(); movePitfall(n, 'down'); }} />,
								<DangerButton key='delete' mode='clear' onConfirm={e => { e.stopPropagation(); deletePitfall(n); }} />
							]}
						>
							<HeaderText>Pitfall</HeaderText>
							<Space orientation='vertical' style={{ width: '100%' }}>
								<Select
									style={{ width: '100%' }}
									placeholder='Trait'
									options={[ NegotiationTrait.Benevolence, NegotiationTrait.Discovery, NegotiationTrait.Freedom, NegotiationTrait.Greed, NegotiationTrait.HigherAuthority, NegotiationTrait.Justice, NegotiationTrait.Legacy, NegotiationTrait.Peace, NegotiationTrait.Power, NegotiationTrait.Protection, NegotiationTrait.Revelry, NegotiationTrait.Vengeance ].map(nt => ({ label: nt, value: nt, desc: NegotiationLogic.getPitfallDescription(nt) }))}
									optionRender={option => <Field label={option.data.label} value={option.data.desc} />}
									value={p.trait}
									onChange={t => setPitfallTrait(n, t)}
								/>
								<MarkdownEditor placeholder='Description' value={p.description} onChange={value => setPitfallDescription(n, value)} />
							</Space>
						</Expander>
					))}
				</FoldingList>
				{
					negotiation.pitfalls.length === 0 ?
						<Empty />
						: null
				}
			</Space>
		);
	};

	const getNegotiationOutcomesSection = () => {
		const setOutcome = (index: number, value: string) => {
			const copy = Utils.copy(negotiation);
			copy.outcomes[index] = value;
			setNegotiation(copy);
			props.onChange(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<OutcomeLadder
					outcomes={negotiation.outcomes}
					start={negotiation.interest}
					selected={selectedOutcome}
					onSelect={setSelectedOutcome}
				/>
				<HeaderText>Outcome {selectedOutcome}: {NegotiationLogic.getDefaultOutcome(selectedOutcome)}</HeaderText>
				<MarkdownEditor key={selectedOutcome} value={negotiation.outcomes[selectedOutcome] ?? ''} onChange={value => setOutcome(selectedOutcome, value)} />
			</Space>
		);
	};

	return (
		<UndoStepContext value={history.steps}>
			<div className='negotiation-edit-panel'>
				<div className='negotiation-workspace-column'>
					<Tabs
						activeKey={activeTab}
						onChange={setActiveTab}
						tabBarExtraContent={<UndoButtons history={history} />}
						items={[
							{
								key: '1',
								label: 'Negotiation',
								children: getNameAndDescriptionSection()
							},
							{
								key: '2',
								label: 'Details',
								children: getNegotiationDetailsSection()
							},
							{
								key: '3',
								label: <TabLabel count={negotiation.motivations.length}>Motivations</TabLabel>,
								children: getNegotiationMotivationsSection()
							},
							{
								key: '4',
								label: <TabLabel count={negotiation.pitfalls.length}>Pitfalls</TabLabel>,
								children: getNegotiationPitfallsSection()
							},
							{
								key: '5',
								label: <TabLabel marked={marks.includes('5')}>Outcomes</TabLabel>,
								children: getNegotiationOutcomesSection()
							}
						]}
					/>
				</div>
				{
					props.mode === PanelMode.Full ?
						<div className='negotiation-preview-column'>
							<Tabs
								items={[
									{
										key: '1',
										label: 'Preview',
										children: (
											<SelectablePanel>
												<NegotiationPanel
													negotiation={negotiation}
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
