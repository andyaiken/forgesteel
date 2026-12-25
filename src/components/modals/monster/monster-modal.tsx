import { Button, Divider, Flex, Segmented, Space } from 'antd';
import { CopyOutlined, EditFilled, EditOutlined, UploadOutlined } from '@ant-design/icons';
import { Ability } from '@/models/ability';
import { CaptainLogic } from '@/logic/captain-logic';
import { ControlledMonsterCustomizePanel } from '@/components/panels/controlled-monster-customize/controlled-monster-customize-panel';
import { Element } from '@/models/element';
import { Encounter } from '@/models/encounter';
import { Expander } from '@/components/controls/expander/expander';
import { ExtractedCondition } from '@/logic/condition-extraction-logic';
import { FeatureData } from '@/models/feature';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { MalicePanel } from '@/components/panels/malice/malice-panel';
import { Modal } from '@/components/modals/modal/modal';
import { Monster } from '@/models/monster';
import { MonsterGroup } from '@/models/monster-group';
import { MonsterHealthPanel } from '@/components/panels/health/health-panel';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterPanel } from '@/components/panels/elements/monster-panel/monster-panel';
import { MonsterToken } from '@/components/panels/token/token';
import { PanelMode } from '@/enums/panel-mode';
import { SharedElementKind } from '@/logic/sharing-logic';
import { Sourcebook } from '@/models/sourcebook';
import { SummoningInfo } from '@/models/summon';
import { TextInput } from '@/components/controls/text-input/text-input';
import { Utils } from '@/utils/utils';
import { useState } from 'react';

import './monster-modal.scss';

interface Props {
	monster: Monster;
	monsterGroup?: MonsterGroup;
	encounter?: Encounter;
	encounterConditions?: ExtractedCondition[];
	summon?: SummoningInfo;
	sourcebooks: Sourcebook[];
	controller?: Hero;
	onChange?: (monster: Monster) => void;
	onClose: () => void;
	updateMonster?: (monster: Monster) => void;
	updateEncounter?: (encounter: Encounter) => void;
	exportElementData?: (category: string, element: Element) => void;
	copyElementCode?: (kind: SharedElementKind, element: Element) => void;
	// Use one of its abilities at the table (the director, for a monster on the map)
	onUseAbility?: (ability: Ability) => void;
	// Whether the monster is a minion in a squad that has a captain (if not given, worked out from the encounter)
	hasCaptain?: boolean;
}

export const MonsterModal = (props: Props) => {
	const [ monster, setMonster ] = useState<Monster>(Utils.copy(props.monster));
	const [ encounter, setEncounter ] = useState<Encounter | undefined>(props.encounter ? Utils.copy(props.encounter) : undefined);
	const [ page, setPage ] = useState<string>(props.updateMonster ? 'Vitals' : 'Stat Block');
	const [ editingName, setEditingName ] = useState<boolean>(false);

	const updateMonster = (monster: Monster) => {
		setMonster(monster);
		if (props.updateMonster) {
			props.updateMonster(monster);
		}
	};

	const exportMonster = () => {
		if (props.exportElementData) {
			props.exportElementData('monster', props.monster);
		}
	};

	const copyMonsterCode = () => {
		if (props.copyElementCode) {
			// Whatever is on screen, rather than what arrived in props - a retainer which has been
			// customised should go to the recipient in the state its owner is looking at
			props.copyElementCode('monster', monster);
		}
	};

	const getToolbar = () => {
		if (props.updateMonster) {
			return (
				<Flex align='center' justify='center' style={{ width: '100%' }}>
					<Segmented
						name='tabs'
						options={encounter ? [ 'Vitals', 'Stat Block', 'Malice' ] : [ 'Vitals', 'Stat Block' ]}
						value={page}
						onChange={setPage}
					/>
				</Flex>
			);
		}

		if (props.exportElementData || props.copyElementCode) {
			return (
				<>
					{
						props.copyElementCode ?
							<Button icon={<CopyOutlined />} onClick={copyMonsterCode}>
								Copy Code
							</Button>
							: null
					}
					{
						props.exportElementData ?
							<Button icon={<UploadOutlined />} onClick={exportMonster}>
								Export
							</Button>
							: null
					}
				</>
			);
		}

		return null;
	};

	const getContent = () => {
		const onChangeName = (name: string) => {
			if (props.onChange) {
				const copy = Utils.copy(monster);
				copy.name = name;
				setMonster(copy);
				props.onChange(copy);
			}
		};

		const onChangeFeature = (featureID: string, data: FeatureData) => {
			if (props.onChange) {
				const copy = Utils.copy(monster);
				MonsterLogic.getFeatures(copy)
					.filter(f => f.id === featureID)
					.forEach(f => f.data = data);
				setMonster(copy);
				props.onChange(copy);
			}
		};

		switch (page) {
			case 'Vitals':
				return (
					<div style={{ padding: '0 20px' }}>
						<HeaderText
							level={1}
							ribbon={<MonsterToken monster={monster} monsterGroup={props.monsterGroup} size={28} />}
							extra={
								props.updateMonster ?
									<Button
										type='text'
										title='Edit the name'
										icon={editingName ? <EditFilled style={{ color: 'var(--fs-accent-light)' }} /> : <EditOutlined />}
										onClick={() => setEditingName(!editingName)}
									/>
									: undefined
							}
						>
							{MonsterLogic.getMonsterName(monster, props.monsterGroup)}
						</HeaderText>
						{
							editingName && props.updateMonster ?
								<div>
									<TextInput
										placeholder='Name'
										allowClear={true}
										value={monster.name}
										onChange={value => {
											const copy = Utils.copy(monster);
											copy.name = value;
											updateMonster(copy);
										}}
									/>
									<Divider />
								</div>
								: null
						}
						<MonsterHealthPanel
							monster={monster}
							encounterConditions={props.encounterConditions}
							onChange={updateMonster}
						/>
					</div>
				);
			case 'Stat Block':
				return (
					<>
						<MonsterPanel
							monster={monster}
							monsterGroup={props.monsterGroup}
							summon={props.summon}
							sourcebooks={props.sourcebooks}
							mode={PanelMode.Full}
							hasCaptain={props.hasCaptain ?? (props.encounter ? CaptainLogic.hasCaptain(props.encounter.groups.flatMap(g => g.slots), monster) : false)}
							onUseAbility={props.onUseAbility}
							malice={
								props.encounter && props.updateEncounter ?
									{
										value: props.encounter.malice,
										onChange: value => {
											const copy = Utils.copy(props.encounter!);
											copy.malice = value;
											props.updateEncounter!(copy);
										}
									}
									: undefined
							}
						/>
						{
							props.controller && props.onChange ?
								<div style={{ padding: '0 20px 20px 20px' }}>
									<Expander title='Customize'>
										<ControlledMonsterCustomizePanel
											monster={monster}
											hero={props.controller}
											sourcebooks={props.sourcebooks}
											onChangeName={onChangeName}
											onChangeFeature={onChangeFeature}
										/>
									</Expander>
								</div>
								: null
						}
					</>
				);
			case 'Malice':
				return (
					<Space orientation='vertical' style={{ width: '100%', padding: '20px' }}>
						{
							MonsterLogic.getMaliceOptions(monster, props.monsterGroup)
								.map(malice => (
									<MalicePanel
										key={malice.id}
										malice={malice}
										currentMalice={encounter ? encounter.malice : undefined}
										updateCurrentMalice={
											encounter ?
												value => {
													const copy = Utils.copy(encounter);
													copy.malice = value;
													setEncounter(copy);
													if (props.updateEncounter) {
														props.updateEncounter(copy);
													}
												}
												: undefined
										}
									/>
								))
						}
					</Space>
				);
		}

		return null;
	};

	return (
		<Modal
			toolbar={getToolbar()}
			content={
				<div className='monster-modal'>
					{getContent()}
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
