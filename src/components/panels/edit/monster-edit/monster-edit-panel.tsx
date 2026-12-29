import { Alert, Button, Divider, Drawer, Flex, Popover, Segmented, Select, Space, Tabs, Tooltip, Upload } from 'antd';
import { DownloadOutlined, ImportOutlined, InfoCircleOutlined, ThunderboltOutlined, ToolOutlined } from '@ant-design/icons';
import { ReactNode, useState } from 'react';
import { TabLabel, useTabMarks } from '@/components/controls/tab-label/tab-label';
import { UndoStepContext, useUndoHistory } from '@/hooks/use-undo-history';
import { AbilityUsage } from '@/enums/ability-usage';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { CaptainBonus } from '@/models/captain-bonus';
import { CaptainBonusType } from '@/enums/captain-bonus-type';
import { CaptainLogic } from '@/logic/captain-logic';
import { Characteristic } from '@/enums/characteristic';
import { CharacteristicRadar } from '@/components/panels/characteristic-radar/characteristic-radar';
import { Collections } from '@/utils/collections';
import { DamageType } from '@/enums/damage-type';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { Empty } from '@/components/controls/empty/empty';
import { Expander } from '@/components/controls/expander/expander';
import { FactoryLogic } from '@/logic/factory-logic';
import { Feature } from '@/models/feature';
import { FeatureEditPanel } from '@/components/panels/edit/feature-edit/feature-edit-panel';
import { FeatureListEditPanel } from '@/components/panels/edit/list-edit/list-edit-panel';
import { FeatureLogic } from '@/logic/feature-logic';
import { FeaturePanel } from '@/components/panels/elements/feature-panel/feature-panel';
import { FeatureType } from '@/enums/feature-type';
import { Field } from '@/components/controls/field/field';
import { GenespliceResult } from '@/components/panels/genesplice-result/genesplice-result';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { HistogramPanel } from '@/components/panels/histogram/histogram-panel';
import { Monster } from '@/models/monster';
import { MonsterFeatureCategory } from '@/enums/monster-feature-category';
import { MonsterGroup } from '@/models/monster-group';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { MonsterPanel } from '@/components/panels/elements/monster-panel/monster-panel';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { MonsterSelectModal } from '@/components/modals/select/monster-select/monster-select-modal';
import { MonsterStandee } from '@/components/panels/monster-standee/monster-standee';
import { NameDescEditPanel } from '@/components/panels/edit/name-desc-edit/name-desc-edit-panel';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { PanelMode } from '@/enums/panel-mode';
import { Pill } from '@/components/controls/pill/pill';
import { RadioGroup } from '@/components/controls/radio-group/radio-group';
import { RetainerLogic } from '@/logic/retainer-logic';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { SizeFootprint } from '@/components/controls/size-footprint/size-footprint';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { TextInput } from '@/components/controls/text-input/text-input';
import { TurningCheckIcon } from '@/components/controls/check-icon/check-icon';
import { UndoButtons } from '@/components/controls/undo-buttons/undo-buttons';
import { Utils } from '@/utils/utils';
import { useChangeCount } from '@/hooks/use-change-count';
import { useOptions } from '@/contexts/data-context';

import './monster-edit-panel.scss';

interface Props {
	monster: Monster;
	monsterGroup?: MonsterGroup;
	sourcebooks: Sourcebook[];
	mode?: PanelMode;
	onChange: (monster: Monster) => void;
	onSelectMonster?: (monster: Monster, group: MonsterGroup) => void;
}

// How many of the monster's stats are out of line with what's suggested: shown on the Suggested Statistics tab,
// so that it can be seen from any of the other tabs
const OutOfLineCount = (props: { failures: number, warnings: number }) => {
	const count = props.failures + props.warnings;
	const changes = useChangeCount(count);

	if (count === 0) {
		return null;
	}

	const parts = [];
	if (props.failures > 0) {
		parts.push(`${props.failures} off`);
	}
	if (props.warnings > 0) {
		parts.push(`${props.warnings} close`);
	}

	return (
		<span
			key={changes}
			className={`out-of-line-count ${props.failures > 0 ? 'failure' : 'warning'} ${changes > 0 ? 'changed' : ''}`}
			title={`Compared with what's suggested: ${parts.join(', ')}`}
		>
			{count}
		</span>
	);
};

export const MonsterEditPanel = (props: Props) => {
	// (Undo and redo tell whoever owns the monster, as an edit does.
	// The keyboard shortcut is only for a monster with the page to itself: several can be open at once inside another editor)
	const history = useUndoHistory<Monster>(props.monster, props.onChange, { keyboard: props.mode === PanelMode.Full });
	const monster = history.value;
	const setMonster = history.set;
	const [ selectedCategory, setSelectedCategory ] = useState<MonsterFeatureCategory>(MonsterFeatureCategory.Signature);
	const [ scratchpadMonsters, setScratchpadMonsters ] = useState<Monster[]>([]);
	const [ hiddenMonsterIDs, setHiddenMonsterIDs ] = useState<string[]>([]);
	const [ drawerOpen, setDrawerOpen ] = useState<boolean>(false);
	// The last genesplice, to show what it changed: it stops being shown once the monster is edited again
	const [ splice, setSplice ] = useState<{ before: Monster, after: Monster, sources: Monster[], id: number } | null>(null);
	const options = useOptions();
	// The tabs that are showing, on each side
	const [ activeTab, setActiveTab ] = useState('monster');
	const [ activeSideTab, setActiveSideTab ] = useState('1');

	const setEncounterValue = (value: number) => {
		const copy = Utils.copy(monster);
		copy.encounterValue = value;
		setMonster(copy);
		props.onChange(copy);
	};

	const setSpeedValue = (value: number) => {
		const copy = Utils.copy(monster);
		copy.speed.value = value;
		setMonster(copy);
		props.onChange(copy);
	};

	const setMovementModes = (value: string) => {
		const copy = Utils.copy(monster);
		copy.speed.modes = value ? [ value ] : [];
		setMonster(copy);
		props.onChange(copy);
	};

	const setStamina = (value: number) => {
		const copy = Utils.copy(monster);
		copy.stamina = value;
		setMonster(copy);
		props.onChange(copy);
	};

	const setStability = (value: number) => {
		const copy = Utils.copy(monster);
		copy.stability = value;
		setMonster(copy);
		props.onChange(copy);
	};

	const setFreeStrikeDamage = (value: number) => {
		const copy = Utils.copy(monster);
		copy.freeStrikeDamage = value;
		setMonster(copy);
		props.onChange(copy);
	};

	const setFreeStrikeType = (value: DamageType) => {
		const copy = Utils.copy(monster);
		copy.freeStrikeType = value;
		setMonster(copy);
		props.onChange(copy);
	};

	const setCharacteristic = (ch: Characteristic, value: number) => {
		const copy = Utils.copy(monster);
		copy.characteristics
			.filter(c => c.characteristic === ch)
			.forEach(c => c.value = value);
		setMonster(copy);
		props.onChange(copy);
	};

	const getNameAndDescriptionSection = () => {
		const setNameDesc = (name: string, desc: string) => {
			const copy = Utils.copy(monster);
			copy.name = name;
			copy.description = desc;
			setMonster(copy);
			props.onChange(copy);
		};

		const setPicture = (value: string | null) => {
			const copy = Utils.copy(monster);
			copy.picture = value;
			setMonster(copy);
			props.onChange(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<NameDescEditPanel
					element={monster}
					showNameGenerator={true}
					onChange={setNameDesc}
				/>
				<HeaderText>Portrait</HeaderText>
				{
					monster.picture ?
						<Flex align='center' justify='center' gap={10}>
							<MonsterStandee picture={monster.picture} role={monster.role.type} />
							<DangerButton mode='clear' onConfirm={() => setPicture(null)} />
						</Flex>
						:
						<Upload
							style={{ width: '100%' }}
							accept='.png,.webp,.gif,.jpg,.jpeg,.svg'
							showUploadList={false}
							beforeUpload={file => {
								const reader = new FileReader();
								reader.onload = async progress => {
									if (progress.target) {
										const content = progress.target.result as string;
										const resized = await Utils.getResizedImage(content);
										setPicture(resized);
									}
								};
								reader.readAsDataURL(file);
								return false;
							}}
						>
							<Button>
								<DownloadOutlined />
								Choose a picture
							</Button>
						</Upload>
				}
			</Space>
		);
	};

	const getTypeSection = () => {
		const setKeywords = (value: string) => {
			const copy = Utils.copy(monster);
			copy.keywords = value.split(', ');
			setMonster(copy);
			props.onChange(copy);
		};

		const setLevel = (value: number) => {
			const copy = Utils.copy(monster);
			copy.level = value;
			if (copy.retainer) {
				copy.retainer.level = copy.level;
				if (copy.level >= 4) {
					copy.retainer.level4 = undefined;
					copy.retainer.featuresByLevel = RetainerLogic.getRetainerAdvancementFeatures(copy.level, copy.role.type, copy.characteristics, copy.retainer.level4, copy.retainer.level7, copy.retainer.level10);
				}
				if (copy.level >= 7) {
					copy.retainer.level7 = undefined;
					copy.retainer.featuresByLevel = RetainerLogic.getRetainerAdvancementFeatures(copy.level, copy.role.type, copy.characteristics, copy.retainer.level4, copy.retainer.level7, copy.retainer.level10);
				}
				if (copy.level >= 10) {
					copy.retainer.level10 = undefined;
					copy.retainer.featuresByLevel = RetainerLogic.getRetainerAdvancementFeatures(copy.level, copy.role.type, copy.characteristics, copy.retainer.level4, copy.retainer.level7, copy.retainer.level10);
				}
			}
			setMonster(copy);
			props.onChange(copy);
		};

		const setRoleType = (value: MonsterRoleType | null) => {
			const copy = Utils.copy(monster);
			copy.role.type = value || MonsterRoleType.NoRole;
			if (copy.retainer) {
				copy.retainer.featuresByLevel = RetainerLogic.getRetainerAdvancementFeatures(copy.level, copy.role.type, copy.characteristics, copy.retainer.level4, copy.retainer.level7, copy.retainer.level10);
			}
			setMonster(copy);
			props.onChange(copy);
		};

		const setRoleOrganization = (value: MonsterOrganizationType | null) => {
			const copy = Utils.copy(monster);
			copy.role.organization = value || MonsterOrganizationType.NoOrganization;
			if (copy.role.organization === MonsterOrganizationType.Retainer) {
				const lvl4 = FactoryLogic.feature.createAbility({
					ability: FactoryLogic.createAbility({
						id: Utils.guid(),
						name: 'Level 4',
						type: FactoryLogic.type.createMain(),
						distance: [],
						target: '',
						sections: []
					})
				});

				const lvl7 = FactoryLogic.feature.createAbility({
					ability: FactoryLogic.createAbility({
						id: Utils.guid(),
						name: 'Level 7',
						type: FactoryLogic.type.createMain(),
						distance: [],
						target: '',
						sections: []
					})
				});

				const lvl10 = FactoryLogic.feature.createAbility({
					ability: FactoryLogic.createAbility({
						id: Utils.guid(),
						name: 'Level 10',
						type: FactoryLogic.type.createMain(),
						distance: [],
						target: '',
						sections: []
					})
				});

				copy.retainer = {
					level: copy.level,
					level4: lvl4,
					level7: lvl7,
					level10: lvl10,
					featuresByLevel: RetainerLogic.getRetainerAdvancementFeatures(copy.level, copy.role.type, copy.characteristics, lvl4, lvl7, lvl10)
				};
			} else {
				copy.retainer = null;
			}
			setMonster(copy);
			props.onChange(copy);
		};

		const setSizeValue = (value: number) => {
			const copy = Utils.copy(monster);
			copy.size.value = value;
			if (copy.size.value === 1) {
				copy.size.mod = 'M';
			}
			setMonster(copy);
			props.onChange(copy);
		};

		const setSizeMod = (value: '' | 'T' | 'S' | 'M' | 'L') => {
			const copy = Utils.copy(monster);
			copy.size.mod = value;
			setMonster(copy);
			props.onChange(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<HeaderText>Keywords</HeaderText>
				<TextInput
					placeholder='Keywords'
					allowClear={true}
					value={monster.keywords.join(', ')}
					onChange={setKeywords}
				/>
				<HeaderText>Level</HeaderText>
				<NumberSpin min={0} max={10} value={monster.level} onChange={setLevel} />
				<HeaderText>Role</HeaderText>
				<RadioGroup
					options={[ MonsterOrganizationType.Minion, MonsterOrganizationType.Horde, MonsterOrganizationType.Platoon, MonsterOrganizationType.Elite, MonsterOrganizationType.Leader, MonsterOrganizationType.Solo, MonsterOrganizationType.Retainer, MonsterOrganizationType.NoOrganization ]}
					value={monster.role.organization}
					onChange={setRoleOrganization}
				/>
				<Divider size='small' />
				<RadioGroup
					options={[ MonsterRoleType.Ambusher, MonsterRoleType.Artillery, MonsterRoleType.Brute, MonsterRoleType.Controller, MonsterRoleType.Defender, MonsterRoleType.Harrier, MonsterRoleType.Hexer, MonsterRoleType.Mount, MonsterRoleType.Support, MonsterRoleType.NoRole ]}
					value={monster.role.type}
					onChange={setRoleType}
				/>
				<HeaderText>Size</HeaderText>
				<div className='size-edit'>
					<div className='size-edit-controls'>
						<NumberSpin min={1} value={monster.size.value} onChange={setSizeValue} />
						{
							monster.size.value === 1 ?
								<Segmented<'' | 'T' | 'S' | 'M' | 'L'>
									name='sizemodtypes'
									block={true}
									options={[ 'T', 'S', 'M', 'L' ]}
									value={monster.size.mod}
									onChange={setSizeMod}
								/>
								: null
						}
					</div>
					<SizeFootprint size={monster.size} role={monster.role.type} />
				</div>
			</Space>
		);
	};

	const getStatsSection = () => {
		const suggested = MonsterLogic.getSuggestedRanges(monster);

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<HeaderText>Encounter Value</HeaderText>
				<NumberSpin min={0} value={monster.encounterValue} steps={[ 1, 10 ]} suggested={suggested.encounterValue} onChange={setEncounterValue} />
				<HeaderText>Speed</HeaderText>
				<NumberSpin min={0} value={monster.speed.value} suggested={suggested.speed} onChange={setSpeedValue} />
				<TextInput
					placeholder='Movement modes'
					allowClear={true}
					value={monster.speed.modes.join(', ')}
					onChange={setMovementModes}
				/>
				<HeaderText>Stamina</HeaderText>
				<NumberSpin min={0} value={monster.stamina} steps={[ 1, 10 ]} suggested={suggested.stamina} onChange={setStamina} />
				<HeaderText>Stability</HeaderText>
				<NumberSpin min={0} value={monster.stability} suggested={suggested.stability} onChange={setStability} />
				<HeaderText>Free Strike</HeaderText>
				<NumberSpin label='Damage' min={0} value={monster.freeStrikeDamage} steps={[ 1, 10 ]} suggested={suggested.freeStrikeDamage} onChange={setFreeStrikeDamage} />
				<Select
					style={{ width: '100%' }}
					placeholder='Damage type'
					options={[ DamageType.Damage, DamageType.Acid, DamageType.Cold, DamageType.Corruption, DamageType.Fire, DamageType.Holy, DamageType.Lightning, DamageType.Poison, DamageType.Psychic, DamageType.Sonic ].map(option => ({ value: option }))}
					optionRender={option => <div className='ds-text'>{option.data.value}</div>}
					value={monster.freeStrikeType}
					onChange={setFreeStrikeType}
				/>
			</Space>
		);
	};

	const getCharacteristicsSection = () => {
		const all = [ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ];
		// What the similar monsters have on average, to compare this monster's scores with
		const similarMonsters = getSimilarMonsters();
		const average = similarMonsters.length > 0 ?
			all.map(ch => Collections.mean(similarMonsters, m => MonsterLogic.getCharacteristic(m, ch)))
			: null;

		return (
			<div className='characteristics-edit'>
				<div className='characteristics-edit-layout'>
					<div className='characteristics-edit-radar'>
						<CharacteristicRadar
							values={all.map(ch => MonsterLogic.getCharacteristic(monster, ch))}
							ghost={average}
							ghostLabel={`The average of ${similarMonsters.length} similar ${similarMonsters.length === 1 ? 'monster' : 'monsters'}`}
							noGhostLabel='No similar monsters to compare with'
						/>
					</div>
					<Space className='characteristics-edit-scores' orientation='vertical'>
						{
							[
								Characteristic.Might,
								Characteristic.Agility,
								Characteristic.Reason,
								Characteristic.Intuition,
								Characteristic.Presence
							].map(ch => (
								<NumberSpin
									key={ch}
									label={ch}
									min={-5}
									max={5}
									value={MonsterLogic.getCharacteristic(monster, ch)}
									onChange={value => setCharacteristic(ch, value)}
								/>
							))
						}
					</Space>
				</div>
			</div>
		);
	};

	const getFeaturesSection = () => {
		const onChange = (features: Feature[]) => {
			const copy = Utils.copy(monster);
			copy.features = Utils.copy(features);
			setMonster(copy);
			props.onChange(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<FeatureListEditPanel
					title='Features'
					features={monster.features}
					allowedTypes={[ FeatureType.Text, FeatureType.Ability, FeatureType.Bonus, FeatureType.Choice, FeatureType.ConditionImmunity, FeatureType.DamageModifier, FeatureType.SkillChoice ]}
					sourcebooks={props.sourcebooks}
					folding={true}
					onChange={onChange}
				/>
			</Space>
		);
	};

	const getMinionSection = () => {
		const setWithCaptain = (value: CaptainBonus | null) => {
			const copy = Utils.copy(monster);
			copy.withCaptain = value ? Utils.copy(value) : null;
			setMonster(copy);
			props.onChange(copy);
		};

		const setType = (type: CaptainBonusType | null) => {
			if (!type) {
				setWithCaptain(null);
				return;
			}

			const value = CaptainLogic.hasValue(type) ? Math.max(monster.withCaptain?.value || 0, 1) : 0;
			const text = (type === CaptainBonusType.Text) ? (monster.withCaptain ? CaptainLogic.format(monster.withCaptain) : '') : '';
			setWithCaptain(FactoryLogic.createCaptainBonus(type, value, text));
		};

		const setValue = (value: number) => {
			if (monster.withCaptain) {
				setWithCaptain({ ...monster.withCaptain, value: value });
			}
		};

		const setText = (text: string) => {
			if (monster.withCaptain) {
				setWithCaptain({ ...monster.withCaptain, text: text });
			}
		};

		const values = getSimilarMonsters().map(m => m.withCaptain).filter(bonus => !!bonus);
		const options = Collections.distinct(values, b => CaptainLogic.format(b)).sort((a, b) => CaptainLogic.format(a).localeCompare(CaptainLogic.format(b))).map(bonus => ({
			bonus: bonus,
			count: values.filter(v => CaptainLogic.format(v) === CaptainLogic.format(bonus)).length
		}));

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<HeaderText>With Captain</HeaderText>
				<Select
					style={{ width: '100%' }}
					placeholder='No captain bonus'
					allowClear={true}
					options={Object.values(CaptainBonusType).map(option => ({ value: option }))}
					optionRender={option => <div className='ds-text'>{option.data.value}</div>}
					value={monster.withCaptain?.type ?? null}
					onChange={setType}
				/>
				{
					monster.withCaptain && CaptainLogic.hasValue(monster.withCaptain.type) ?
						<NumberSpin min={1} value={monster.withCaptain.value} onChange={setValue} />
						: null
				}
				{
					monster.withCaptain && (monster.withCaptain.type === CaptainBonusType.Text) ?
						<TextInput placeholder='Effect' allowClear={true} value={monster.withCaptain.text} onChange={setText} />
						: null
				}
				{
					monster.withCaptain ?
						<Field label='With Captain' value={CaptainLogic.format(monster.withCaptain)} />
						: null
				}
				{
					getSimilarMonsters().length > 0 ?
						<Expander title='Similar Monsters'>
							<HeaderText>With Captain</HeaderText>
							<Space orientation='vertical' style={{ width: '100%' }}>
								{
									options.map((opt, n) => (
										<Button key={n} block={true} onClick={() => setWithCaptain(opt.bonus)}>
											{CaptainLogic.format(opt.bonus)} {opt.count > 1 ? <Pill>x{opt.count}</Pill> : null}
										</Button>
									))
								}
							</Space>
						</Expander>
						: null
				}
			</Space>
		);
	};

	const getRetainerSection = () => {
		const changeRetainerFeature = (feature: Feature, level: 4 | 7 | 10) => {
			const copy = Utils.copy(monster);
			switch (level) {
				case 4:
					copy.retainer!.level4 = feature;
					break;
				case 7:
					copy.retainer!.level7 = feature;
					break;
				case 10:
					copy.retainer!.level10 = feature;
					break;
			}
			copy.retainer!.featuresByLevel = RetainerLogic.getRetainerAdvancementFeatures(copy.level, copy.role.type, copy.characteristics, copy.retainer!.level4, copy.retainer!.level7, copy.retainer!.level10);
			setMonster(copy);
			props.onChange(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				{
					monster.retainer && monster.retainer.level4 ?
						<Expander
							title='Level 4'
							tags={[ FeatureLogic.getFeatureTag(monster.retainer.level4) ]}
						>
							<FeatureEditPanel
								key={history.steps}
								feature={monster.retainer.level4}
								sourcebooks={props.sourcebooks}
								allowedTypes={[ FeatureType.Ability ]}
								onChange={f => changeRetainerFeature(f, 4)}
							/>
						</Expander>
						: null
				}
				{
					monster.retainer && monster.retainer.level7 ?
						<Expander
							title='Level 7'
							tags={[ FeatureLogic.getFeatureTag(monster.retainer.level7) ]}
						>
							<FeatureEditPanel
								key={history.steps}
								feature={monster.retainer.level7}
								sourcebooks={props.sourcebooks}
								allowedTypes={[ FeatureType.Ability ]}
								onChange={f => changeRetainerFeature(f, 7)}
							/>
						</Expander>
						: null
				}
				{
					monster.retainer && monster.retainer.level10 ?
						<Expander
							title='Level 10'
							tags={[ FeatureLogic.getFeatureTag(monster.retainer.level10) ]}
						>
							<FeatureEditPanel
								key={history.steps}
								feature={monster.retainer.level10}
								sourcebooks={props.sourcebooks}
								allowedTypes={[ FeatureType.Ability ]}
								onChange={f => changeRetainerFeature(f, 10)}
							/>
						</Expander>
						: null
				}
			</Space>
		);
	};

	const getSimilarMonsters = () => {
		const monsters = SourcebookLogic
			.getSimilarMonsters(props.sourcebooks, monster, options)
			.filter(m => !hiddenMonsterIDs.includes(m.id));

		scratchpadMonsters
			.filter(m => !monsters.map(monster => monster.id).includes(m.id))
			.forEach(m => monsters.push(m));

		return Collections.sort(monsters, m => MonsterLogic.getMonsterName(m));
	};

	const getMonsterStatsSection = () => {
		const similarMonsters = getSimilarMonsters();
		const stats = MonsterLogic.getSuggestedStats(monster);
		const ranges = MonsterLogic.getSuggestedRanges(monster);

		const abilities = MonsterLogic.getFeatures(monster)
			.filter(f => f.type === FeatureType.Ability)
			.map(f => f.data.ability);
		const abilityCount = {
			signature: abilities.filter(a => (a.cost === 'signature') && (a.type.usage === AbilityUsage.MainAction)).length,
			main: abilities.filter(a => (a.cost !== 'signature') && (a.type.usage === AbilityUsage.MainAction)).length,
			maneuver: abilities.filter(a => a.type.usage === AbilityUsage.Maneuver).length,
			triggered: abilities.filter(a => a.type.usage === AbilityUsage.Trigger).length,
			villain: abilities.filter(a => a.type.usage === AbilityUsage.VillainAction).length
		};

		// How each stat that can be judged has come out, for the count on this page's tab
		const verdicts: ('success' | 'warning' | 'failure')[] = [];

		const getSuggestion = (suggested: number | string, actual: number, tolerance: number = 0) => {
			const bounds = `${suggested}`.split(' - ').map(x => parseInt(x, 10));
			const min = bounds[0];
			const max = bounds[bounds.length - 1];

			let state: 'success' | 'warning' | 'failure' = 'failure';
			let title = `This monster has ${actual}`;
			if ((actual >= min) && (actual <= max)) {
				state = 'success';
				title = `This monster matches, with ${actual}`;
			} else if ((actual >= min - tolerance) && (actual <= max + tolerance)) {
				state = 'warning';
				title = `This monster has ${actual}, which is close`;
			}

			verdicts.push(state);

			return (
				<Space size={5}>
					{suggested}
					<Tooltip title={title}>
						<span>
							<TurningCheckIcon state={state} />
						</span>
					</Tooltip>
				</Space>
			);
		};

		const getChart = (title: string, getValue: (m: Monster) => number, onChange: (value: number) => void) => {
			const values = similarMonsters.map(getValue);
			const selected = getValue(monster);

			const min = Math.max(0, Math.min(...values, selected) - 3);
			const max = Math.max(...values, selected) + 3;
			const median = Math.round(Collections.median(values, x => x));

			return (
				<div style={{ width: '350px' }}>
					<Flex align='center' justify='space-between'>
						<b>{title}</b>
						<Field label='Median' compact={true} value={median} />
					</Flex>
					<Divider />
					{
						values.length > 0 ?
							<HistogramPanel min={min} max={max} values={values} selected={selected} onSelect={onChange} />
							:
							<Empty text='No similar monsters' />
					}
				</div>
			);
		};

		const content = (
			<div>
				<Alert
					type='info'
					showIcon={false}
					title={
						<>
							<div>This page shows typical values for a <b>{MonsterLogic.getMonsterDescription(monster)}</b> monster.</div>
							<div>Click on any <InfoCircleOutlined /> to see explanations and actual values from similar monsters.</div>
							<div>Where this monster can be compared to the suggestion, an icon shows whether it matches.</div>
						</>
					}
				/>
				<HeaderText>Stats</HeaderText>
				<Flex align='center' justify='space-between'>
					<Field
						orientation='vertical'
						label={
							<Space>
								EV
								<Popover
									trigger='click'
									content={getChart('Encounter Value', m => m.encounterValue, setEncounterValue)}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={getSuggestion(stats.ev, monster.encounterValue)}
					/>
					<Field
						orientation='vertical'
						label={
							<Space>
								Speed
								<Popover
									trigger='click'
									content={getChart('Speed', m => m.speed.value, setSpeedValue)}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={getSuggestion(`${ranges.speed.min} - ${ranges.speed.max}`, monster.speed.value)}
					/>
					<Field
						orientation='vertical'
						label={
							<Space>
								Stamina
								<Popover
									trigger='click'
									content={getChart('Stamina', m => m.stamina, setStamina)}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={getSuggestion(stats.stamina, monster.stamina, stats.staminaTolerance)}
					/>
					<Field
						orientation='vertical'
						label={
							<Space>
								Stability
								<Popover
									trigger='click'
									content={getChart('Stability', m => m.stability, setStability)}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={getSuggestion(`${ranges.stability.min} - ${ranges.stability.max}`, monster.stability)}
					/>
					<Field
						orientation='vertical'
						label={
							<Space>
								Free Strike
								<Popover
									trigger='click'
									content={getChart('Free Strike Damage', m => m.freeStrikeDamage, setFreeStrikeDamage)}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={getSuggestion(stats.freeStrikeDamage, monster.freeStrikeDamage)}
					/>
				</Flex>
				<HeaderText>Characteristics</HeaderText>
				<Flex align='center' justify='space-between'>
					<Field
						orientation='vertical'
						label='Highest'
						value={getSuggestion(stats.highestCharacteristic, Math.max(...[ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ].map(c => MonsterLogic.getCharacteristic(monster, c))))}
					/>
					<Field
						orientation='vertical'
						label={
							<Space>
								Potency
								<Popover
									trigger='click'
									content={<div>The weak, average and strong potency values for this monster&apos;s abilities</div>}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={`${stats.potencies.weak} / ${stats.potencies.average} / ${stats.potencies.strong}`}
					/>
					<Divider orientation='vertical' />
					<Field
						orientation='vertical'
						label={
							<Space>
								M
								<Popover
									trigger='click'
									content={getChart('Might', m => MonsterLogic.getCharacteristic(m, Characteristic.Might), value => setCharacteristic(Characteristic.Might, value))}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={stats.characteristics.m}
					/>
					<Field
						orientation='vertical'
						label={
							<Space>
								A
								<Popover
									trigger='click'
									content={getChart('Agility', m => MonsterLogic.getCharacteristic(m, Characteristic.Agility), value => setCharacteristic(Characteristic.Agility, value))}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={stats.characteristics.a}
					/>
					<Field
						orientation='vertical'
						label={
							<Space>
								R
								<Popover
									trigger='click'
									content={getChart('Reason', m => MonsterLogic.getCharacteristic(m, Characteristic.Reason), value => setCharacteristic(Characteristic.Reason, value))}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={stats.characteristics.r}
					/>
					<Field
						orientation='vertical'
						label={
							<Space>
								I
								<Popover
									trigger='click'
									content={getChart('Intuition', m => MonsterLogic.getCharacteristic(m, Characteristic.Intuition), value => setCharacteristic(Characteristic.Intuition, value))}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={stats.characteristics.i}
					/>
					<Field
						orientation='vertical'
						label={
							<Space>
								P
								<Popover
									trigger='click'
									content={getChart('Presence', m => MonsterLogic.getCharacteristic(m, Characteristic.Presence), value => setCharacteristic(Characteristic.Presence, value))}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={stats.characteristics.p}
					/>
				</Flex>
				<HeaderText>Number of Abilities</HeaderText>
				<Flex align='center' justify='space-between'>
					<Field
						orientation='vertical'
						label='Main (sig.)'
						value={getSuggestion(1, abilityCount.signature)}
					/>
					<Field
						orientation='vertical'
						label='Main (other)'
						value={getSuggestion(stats.actions.main, abilityCount.main)}
					/>
					<Field
						orientation='vertical'
						label='Maneuver'
						value={getSuggestion(stats.actions.maneuver, abilityCount.maneuver)}
					/>
					<Field
						orientation='vertical'
						label='Triggered'
						value={getSuggestion(stats.actions.triggered, abilityCount.triggered)}
					/>
					<Field
						orientation='vertical'
						label='Villain'
						value={getSuggestion(stats.actions.villain, abilityCount.villain)}
					/>
				</Flex>
				<HeaderText tags={[ stats.expectedTargets === 1 ? '1 target' : `${stats.expectedTargets} targets` ]}>Ability Damage</HeaderText>
				<Flex align='center' justify='space-between'>
					<Field
						orientation='vertical'
						label={
							<Space>
								Base
								<Popover
									trigger='click'
									content={
										<div>
											<p>The damage before the monster&apos;s characteristic is added. Villain actions, dragon breath, abilities with a reactive test, and areas smaller than 3 use this instead of a strike value.</p>
										</div>
									}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={`${stats.baseDamage.tier1} / ${stats.baseDamage.tier2} / ${stats.baseDamage.tier3}`}
					/>
					<Field
						orientation='vertical'
						label={
							<Space>
								Strike
								<Popover
									trigger='click'
									content={
										<div>
											<p>A strike against the expected number of targets for this monster.</p>
											<Divider />
											<p>Common riders:</p>
											<ul>
												<li>Forced movement: push / pull / slide 2</li>
												<li>Grabbed / prone at tier 2 and 3</li>
												<li>Bleeding / slowed</li>
											</ul>
										</div>
									}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={`${stats.damage.tier1} / ${stats.damage.tier2} / ${stats.damage.tier3}`}
					/>
					<Field
						orientation='vertical'
						label={
							<Space>
								More targets
								<Popover
									trigger='click'
									content={
										<div>
											<p>A strike against one more target than expected, or one carrying a heavier rider.</p>
											<Divider />
											<p>Common riders:</p>
											<ul>
												<li>Slowed / weakened (save ends)</li>
												<li>Dazed / frightened / restrained</li>
												<li>Grabbed / restrained at tier 2 and 3</li>
												<li>Forced movement, plus a condition</li>
											</ul>
										</div>
									}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={`${stats.damageMoreTargets.tier1} / ${stats.damageMoreTargets.tier2} / ${stats.damageMoreTargets.tier3}`}
					/>
					<Field
						orientation='vertical'
						label={
							<Space>
								Fewer targets
								<Popover
									trigger='click'
									content={
										<div>
											<p>A strike against one fewer target than expected, or one with a light rider or none at all.</p>
											<Divider />
											<p>Common riders:</p>
											<ul>
												<li>Forced movement: push / pull / slide 1</li>
												<li>Prone at tier 3</li>
											</ul>
										</div>
									}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={`${stats.damageFewerTargets.tier1} / ${stats.damageFewerTargets.tier2} / ${stats.damageFewerTargets.tier3}`}
					/>
					<Field
						orientation='vertical'
						label={
							<Space>
								Area
								<Popover
									trigger='click'
									content={
										<div>
											<p>An ability with an area of 3 or more. Smaller areas use the base damage instead.</p>
										</div>
									}
								>
									<InfoCircleOutlined />
								</Popover>
							</Space>
						}
						value={`${stats.areaDamage.tier1} / ${stats.areaDamage.tier2} / ${stats.areaDamage.tier3}`}
					/>
				</Flex>
			</div>
		);

		return {
			content: content,
			failures: verdicts.filter(v => v === 'failure').length,
			warnings: verdicts.filter(v => v === 'warning').length
		};
	};

	const getSimilarMonstersSection = () => {
		const similarMonsters = getSimilarMonsters();

		const genesplice = () => {
			const copy = Utils.copy(monster);
			MonsterLogic.genesplice(copy, similarMonsters);
			setSplice({ before: monster, after: copy, sources: similarMonsters, id: (splice ? splice.id : 0) + 1 });
			setMonster(copy);
			props.onChange(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<HeaderText
					extra={
						<ButtonGroup
							buttons={[
								{ type: 'button', icon: <ThunderboltOutlined />, tooltip: 'Genesplice', disabled: getSimilarMonsters().length < 2, onClick: genesplice },
								{
									type: 'dropdown',
									icon: <ToolOutlined />,
									popover: (
										<Space orientation='vertical'>
											<Button type='text' block={true} onClick={() => setDrawerOpen(true)}>Add a Monster</Button>
											<Button type='text' block={true} disabled={hiddenMonsterIDs.length === 0} onClick={() => setHiddenMonsterIDs([])}>Restore Hidden Monsters</Button>
										</Space>
									)
								}
							]}
						/>
					}
				>
					Similar Monsters
				</HeaderText>
				{
					splice && (splice.after === monster) ?
						<GenespliceResult key={splice.id} before={splice.before} after={splice.after} sources={splice.sources} />
						: null
				}
				{
					similarMonsters.map((m, n) => {
						const monsterGroup = SourcebookLogic.getMonsterGroup(props.sourcebooks, m.id);
						if (!monsterGroup) {
							return null;
						}

						return (
							<SelectablePanel
								key={`${m.id}-${n}`}
								action={
									<Button
										onClick={e => {
											e.stopPropagation();
											if (scratchpadMonsters.map(spm => spm.id).includes(m.id)) {
												let copy = Utils.copy(scratchpadMonsters) as Monster[];
												copy = copy.filter(cm => cm.id !== m.id);
												setScratchpadMonsters(copy);
											} else {
												const copy = Utils.copy(hiddenMonsterIDs) as string[];
												copy.push(m.id);
												setHiddenMonsterIDs(copy);
											}
										}}
									>
										Hide
									</Button>
								}
								onSelect={props.onSelectMonster ? () => props.onSelectMonster!(m, monsterGroup) : undefined}
							>
								<MonsterPanel
									monster={m}
									monsterGroup={monsterGroup}
									sourcebooks={props.sourcebooks}
								/>
							</SelectablePanel>
						);
					})
				}
				{
					similarMonsters.length === 0 ?
						<Empty text='No similar monsters.' />
						: null
				}
				<Drawer open={drawerOpen} closeIcon={null} onClose={() => setDrawerOpen(false)} size={500}>
					<MonsterSelectModal
						monsters={props.sourcebooks.flatMap(sb => sb.monsterGroups).flatMap(g => g.monsters)}
						sourcebooks={props.sourcebooks}
						onSelect={monster => {
							const copy = Utils.copy(scratchpadMonsters) as Monster[];
							copy.push(monster);
							setScratchpadMonsters(copy);
							setDrawerOpen(false);
						}}
						onClose={() => setDrawerOpen(false)}
					/>
				</Drawer>
			</Space>
		);
	};

	const getExampleAbilitiesSection = () => {
		const similar: { feature: Feature, count: number }[] = [];
		getSimilarMonsters().forEach(m => {
			m.features
				.filter(f => FeatureLogic.getFeatureCategory(f) === selectedCategory)
				.filter(f => !monster.features.some(mf => mf.name === f.name))
				.forEach(f => {
					const current = similar.find(sf => sf.feature.name === f.name);
					if (current) {
						current.count += 1;
					} else {
						similar.push({
							feature: f,
							count: 1
						});
					}
				});
		});
		const sortedSimilar = Collections.sort(similar, s => s.feature.name);

		const importFeature = (feature: Feature) => {
			const featureCopy = Utils.copy(feature);
			featureCopy.id = Utils.guid();

			const copy = Utils.copy(monster);
			copy.features.push(featureCopy);
			setMonster(copy);
			props.onChange(copy);
		};

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<Alert
					type='info'
					showIcon={true}
					title='These abilities come from the list of similar monsters.'
				/>
				<Segmented
					block={true}
					options={[
						{ value: MonsterFeatureCategory.Signature, label: 'Signature' },
						{ value: MonsterFeatureCategory.Action, label: 'Main' },
						{ value: MonsterFeatureCategory.Maneuver, label: 'Maneuver' },
						{ value: MonsterFeatureCategory.Trigger, label: 'Triggered' },
						{ value: MonsterFeatureCategory.Villain, label: 'Villain' }
					]}
					value={selectedCategory}
					onChange={setSelectedCategory}
				/>
				{
					sortedSimilar.map(s => (
						<Expander
							key={s.feature.id}
							title={s.feature.name}
							extra={[
								<Button key='up' type='text' title='Import' icon={<ImportOutlined />} onClick={e => { e.stopPropagation(); importFeature(s.feature); }} />
							]}
						>
							<FeaturePanel feature={s.feature} mode={PanelMode.Full} />
						</Expander>
					))
				}
				{
					sortedSimilar.length === 0 ?
						<Empty text='None in similar monsters' />
						: null
				}
			</Space>
		);
	};

	// A tab says so when what's on it changes while another tab is showing: stats, characteristics and features can all be changed
	// from elsewhere (genesplice, an imported ability), and the Minion and Retainer tabs come and go with the organization
	const similarIDs = getSimilarMonsters().map(m => m.id);
	// (The Minion and Retainer tabs can go while they're showing, when a genesplice changes the organization: then the first tab shows)
	const tabGone = ((activeTab === 'minion') && (monster.role.organization !== MonsterOrganizationType.Minion))
		|| ((activeTab === 'retainer') && (monster.role.organization !== MonsterOrganizationType.Retainer));
	if (tabGone) {
		setActiveTab('monster');
	}
	const marks = useTabMarks(activeTab, {
		stats: JSON.stringify([ monster.encounterValue, monster.speed, monster.stamina, monster.stability, monster.freeStrikeDamage, monster.freeStrikeType ]),
		characteristics: JSON.stringify(monster.characteristics),
		features: monster.features.map(f => f.id).join(),
		...(monster.role.organization === MonsterOrganizationType.Minion ? { minion: 1 } : {}),
		...(monster.role.organization === MonsterOrganizationType.Retainer ? { retainer: 1 } : {})
	});
	const sideMarks = useTabMarks(activeSideTab, { 3: similarIDs.join(), 4: similarIDs.join() });

	const tabs: { key: string, label: ReactNode, children: ReactNode }[] = [
		{
			key: 'monster',
			label: 'Monster',
			children: getNameAndDescriptionSection()
		},
		{
			key: 'type',
			label: 'Type',
			children: getTypeSection()
		},
		{
			key: 'stats',
			label: <TabLabel marked={marks.includes('stats')}>Stats</TabLabel>,
			children: getStatsSection()
		},
		{
			key: 'characteristics',
			label: <TabLabel marked={marks.includes('characteristics')}>Characteristics</TabLabel>,
			children: getCharacteristicsSection()
		},
		{
			key: 'features',
			label: <TabLabel count={monster.features.length} marked={marks.includes('features')}>Features</TabLabel>,
			children: getFeaturesSection()
		}
	];

	if (monster.role.organization === MonsterOrganizationType.Minion) {
		tabs.push({
			key: 'minion',
			label: <TabLabel marked={marks.includes('minion')}>Minion</TabLabel>,
			children: getMinionSection()
		});
	}

	if (monster.role.organization === MonsterOrganizationType.Retainer) {
		tabs.push({
			key: 'retainer',
			label: <TabLabel marked={marks.includes('retainer')}>Retainer</TabLabel>,
			children: getRetainerSection()
		});
	}

	const statsSection = getMonsterStatsSection();

	return (
		<UndoStepContext value={history.steps}>
			<div className='monster-edit-panel'>
				<div className='monster-workspace-column'>
					<Tabs activeKey={activeTab} onChange={setActiveTab} tabBarExtraContent={<UndoButtons history={history} />} items={tabs} />
				</div>
				{
					props.mode === PanelMode.Full ?
						<div className='monster-preview-column'>
							<Tabs
								activeKey={activeSideTab}
								onChange={setActiveSideTab}
								items={[
									{
										key: '1',
										label: 'Preview',
										children: (
											<SelectablePanel>
												<MonsterPanel
													monster={monster}
													sourcebooks={props.sourcebooks}
													mode={PanelMode.Full}
													live={true}
												/>
											</SelectablePanel>
										)
									},
									{
										key: '2',
										label: (
											<span className='suggested-stats-tab'>
												Suggested Statistics
												<OutOfLineCount failures={statsSection.failures} warnings={statsSection.warnings} />
											</span>
										),
										children: statsSection.content
									},
									{
										key: '3',
										label: <TabLabel count={similarIDs.length} marked={sideMarks.includes('3')}>Similar Monsters</TabLabel>,
										children: getSimilarMonstersSection()
									},
									{
										key: '4',
										label: <TabLabel marked={sideMarks.includes('4')}>Example Abilities</TabLabel>,
										children: getExampleAbilitiesSection()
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
