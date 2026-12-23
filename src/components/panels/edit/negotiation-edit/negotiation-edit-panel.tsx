import { Button, Select, Space, Tabs } from 'antd';
import { CaretDownOutlined, CaretUpOutlined, PlusOutlined } from '@ant-design/icons';
import { OutcomeLadder, getInterestColor } from '@/components/panels/outcome-ladder/outcome-ladder';
import { AttitudeType } from '@/enums/attitude-type';
import { Collections } from '@/utils/collections';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { Empty } from '@/components/controls/empty/empty';
import { Expander } from '@/components/controls/expander/expander';
import { Field } from '@/components/controls/field/field';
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
import { Utils } from '@/utils/utils';
import { useState } from 'react';

import './negotiation-edit-panel.scss';

interface Props {
	negotiation: Negotiation;
	sourcebooks: Sourcebook[];
	mode?: PanelMode;
	onChange: (negotiation: Negotiation) => void;
}

export const NegotiationEditPanel = (props: Props) => {
	const [ negotiation, setNegotiation ] = useState<Negotiation>(props.negotiation);
	// The outcome being written, on the Outcomes tab: to begin with, the one the negotiation would end on if nothing changed
	const [ selectedOutcome, setSelectedOutcome ] = useState(props.negotiation.interest);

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
			setNegotiation(copy);
			props.onChange(copy);
		};

		const deleteMotivation = (trait: NegotiationTrait) => {
			const copy = Utils.copy(negotiation);
			copy.motivations = copy.motivations.filter(m => m.trait !== trait);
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
				{
					negotiation.motivations.map((m, n) => (
						<Expander
							key={`m${n}`}
							title={m.trait}
							extra={[
								<Button key='up' type='text' title='Move Up' icon={<CaretUpOutlined />} onClick={e => { e.stopPropagation(); moveMotivation(n, 'up'); }} />,
								<Button key='down' type='text' title='Move Down' icon={<CaretDownOutlined />} onClick={e => { e.stopPropagation(); moveMotivation(n, 'down'); }} />,
								<DangerButton key='delete' mode='clear' onConfirm={e => { e.stopPropagation(); deleteMotivation(m.trait); }} />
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
					))
				}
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
			setNegotiation(copy);
			props.onChange(copy);
		};

		const deletePitfall = (trait: NegotiationTrait) => {
			const copy = Utils.copy(negotiation);
			copy.pitfalls = copy.pitfalls.filter(m => m.trait !== trait);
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
				{
					negotiation.pitfalls.map((p, n) => (
						<Expander
							key={`p${n}`}
							title={p.trait}
							extra={[
								<Button key='up' type='text' title='Move Up' icon={<CaretUpOutlined />} onClick={e => { e.stopPropagation(); movePitfall(n, 'up'); }} />,
								<Button key='down' type='text' title='Move Down' icon={<CaretDownOutlined />} onClick={e => { e.stopPropagation(); movePitfall(n, 'down'); }} />,
								<DangerButton key='delete' mode='clear' onConfirm={e => { e.stopPropagation(); deletePitfall(p.trait); }} />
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
					))
				}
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
		<div className='negotiation-edit-panel'>
			<div className='negotiation-workspace-column'>
				<Tabs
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
							label: 'Motivations',
							children: getNegotiationMotivationsSection()
						},
						{
							key: '4',
							label: 'Pitfalls',
							children: getNegotiationPitfallsSection()
						},
						{
							key: '5',
							label: 'Outcomes',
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
	);
};
