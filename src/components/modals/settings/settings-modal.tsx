import { Alert, Button, Drawer, Flex, Segmented, Select, Space } from 'antd';
import { DiceColor, DiceMarkingsColor } from '@/components/controls/dice-color/dice-color';
import { FlagFilled, FlagOutlined, MoonOutlined, SettingOutlined, SunOutlined } from '@ant-design/icons';
import { useDataManager, useHeroes, useOptions } from '@/contexts/data-context';
import { AbilityData } from '@/data/ability-data';
import { Collections } from '@/utils/collections';
import { ConnectionSettings } from '@/models/connection-settings';
import { ConnectionSettingsPanel } from '@/components/panels/connection-settings/connection-settings-panel';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { DataService } from '@/services/data-service';
import { DropboxConnectPanel } from '@/components/panels/connection-settings/dropbox-connect-panel';
import { Empty } from '@/components/controls/empty/empty';
import { Expander } from '@/components/controls/expander/expander';
import { FeatureFlags } from '@/utils/feature-flags';
import { Field } from '@/components/controls/field/field';
import { LabelControl } from '@/components/controls/label-control/label-control';
import { Modal } from '@/components/modals/modal/modal';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { Options } from '@/models/options';
import { PanelWidth } from '@/enums/panel-width';
import { PatreonConnectPanel } from '@/components/panels/connection-settings/patreon-connect-panel';
import { SheetPageSize } from '@/enums/sheet-page-size';
import { StandardAbilitySelectModal } from '@/components/modals/select/standard-ability-select/standard-ability-select-modal';
import { TextInput } from '@/components/controls/text-input/text-input';
import { Toggle } from '@/components/controls/toggle/toggle';
import { Utils } from '@/utils/utils';
import { WarehouseActionsPanel } from '@/components/panels/connection-settings/warehouse-actions-panel';
import { useState } from 'react';
import { useTheme } from '@/hooks/use-theme';

import './settings-modal.scss';

interface Props {
	connectionSettings: ConnectionSettings;
	dataService: DataService;
	setConnectionSettings: (settings: ConnectionSettings) => void
	onClose: () => void;
}

export const SettingsModal = (props: Props) => {
	const { themeMode, setTheme } = useTheme();
	const [ options, setOptions ] = useState<Options>(Utils.copy(useOptions()));
	const [ page, setPage ] = useState<string>('Settings');
	const [ standardAbilitiesMode, setStandardAbilitiesMode ] = useState<string>(() => {
		if (options.shownStandardAbilities.length === 0) {
			return 'none';
		}
		if (options.shownStandardAbilities.length === AbilityData.standardAbilities.length) {
			return 'all';
		}

		return 'custom';
	});
	const [ showAbilitySelector, setShowAbilitySelector ] = useState<boolean>(false);
	const [ flag, setFlag ] = useState<string>('');

	const [ connectionSettings, setConnectionSettings ] = useState<ConnectionSettings>(props.connectionSettings);
	const [ reloadNeeded, setReloadNeeded ] = useState<boolean>(false);

	const updateConnectionSettings = (value: ConnectionSettings) => {
		const copy = Utils.copy(value);
		setConnectionSettings(copy);
		props.setConnectionSettings(copy);
		setReloadNeeded(true);
	};

	const heroes = useHeroes();
	const dataManager = useDataManager();
	const saveOptions = (options: Options) => {
		dataManager.saveOptions(options);
	};

	const getAppearance = () => {
		const setShowDataSource = (value: boolean) => {
			const copy = Utils.copy(options);
			copy.showDataSource = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setDiceType = (value: Options['diceStyle'] | '') => {
			const copy = Utils.copy(options);
			if (value === '') {
				copy.show3DDice = false;
			} else {
				copy.show3DDice = true;
				copy.diceStyle = value;
			}
			setOptions(copy);
			saveOptions(copy);
		};

		const setDiceColor = (value: string) => {
			const copy = Utils.copy(options);
			copy.diceColor = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setDiceMarkingsColor = (value: string | null) => {
			const copy = Utils.copy(options);
			copy.diceMarkingsColor = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setDiceSound = (value: boolean) => {
			const copy = Utils.copy(options);
			copy.diceSound = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setMotion = (value: 'off' | 'subtle' | 'full') => {
			const copy = Utils.copy(options);
			copy.motion = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setSignatureDisplay = (value: 'none' | 'gold edge' | 'gilt' | 'foil') => {
			const copy = Utils.copy(options);
			copy.signatureDisplay = value;
			setOptions(copy);
			saveOptions(copy);
		};

		return (
			<Expander title='Appearance'>
				<Space orientation='vertical' style={{ width: '100%' }}>
					<Segmented
						block={true}
						value={themeMode}
						onChange={setTheme}
						options={[
							{ label: 'Light Mode', value: 'light', icon: <SunOutlined /> },
							{ label: 'System', value: 'system', icon: <SettingOutlined /> },
							{ label: 'Dark Mode', value: 'dark', icon: <MoonOutlined /> }
						]}
					/>
					<Toggle label='Show data source' value={options.showDataSource} onChange={setShowDataSource} />
					<LabelControl
						label='Dice'
						control={
							<Select
								style={{ width: '100%' }}
								aria-label='Dice'
								options={[
									{ value: '', label: 'Off' },
									{ value: 'plastic', label: 'Plastic' },
									{ value: 'metal', label: 'Metal' },
									{ value: 'stone', label: 'Stone' },
									{ value: 'marble', label: 'Marble' },
									{ value: 'gem', label: 'Gem' },
									{ value: 'glass', label: 'Glass' },
									{ value: 'pearl', label: 'Pearl' },
									{ value: 'glitter', label: 'Glitter' },
									{ value: 'iridescent', label: 'Iridescent' }
								]}
								optionRender={o => <div className='ds-text'>{o.data.label}</div>}
								value={options.show3DDice ? options.diceStyle : ''}
								onChange={setDiceType}
							/>
						}
					/>
					{options.show3DDice ? <DiceColor value={options.diceColor} onChange={setDiceColor} /> : null}
					{options.show3DDice ? <DiceMarkingsColor style={options.diceStyle} value={options.diceMarkingsColor} onChange={setDiceMarkingsColor} /> : null}
					{options.show3DDice ? <Toggle label='Dice sounds' value={options.diceSound} onChange={setDiceSound} /> : null}
					<LabelControl
						label='Motion'
						control={
							<Segmented
								name='motion'
								block={true}
								options={[
									{ value: 'off', label: 'Off' },
									{ value: 'subtle', label: 'Subtle' },
									{ value: 'full', label: 'Full' }
								]}
								value={options.motion}
								onChange={setMotion}
							/>
						}
					/>
					<LabelControl
						label='Signature ability cards'
						control={
							<Segmented
								name='signaturedisplay'
								block={true}
								options={[
									{ value: 'none', label: 'None' },
									{ value: 'gold edge', label: 'Edge' },
									{ value: 'gilt', label: 'Gilt' },
									{ value: 'foil', label: 'Foil' }
								]}
								value={options.signatureDisplay}
								onChange={setSignatureDisplay}
							/>
						}
					/>
				</Space>
			</Expander>
		);
	};

	const getHeroesGeneral = () => {
		const setXPPerLevel = (value: number) => {
			const copy = Utils.copy(options);
			copy.xpPerLevel = value;
			setOptions(copy);
			saveOptions(copy);
		};

		return (
			<Expander title='Heroes'>
				<Space orientation='vertical' style={{ width: '100%' }}>
					<NumberSpin label='XP per level' min={1} value={options.xpPerLevel} onChange={setXPPerLevel} />
				</Space>
			</Expander>
		);
	};

	const getHeroesInteractive = () => {
		const setAbilityWidth = (value: PanelWidth) => {
			const copy = Utils.copy(options);
			copy.abilityWidth = value;
			setOptions(copy);
			saveOptions(copy);
		};

		return (
			<Expander title='Heroes - Interactive View'>
				<Space orientation='vertical' style={{ width: '100%' }}>
					<LabelControl
						label='Ability card width'
						control={
							<Segmented
								name='abilitywidth'
								block={true}
								options={[
									{ value: PanelWidth.Narrow, label: 'S' },
									{ value: PanelWidth.Medium, label: 'M' },
									{ value: PanelWidth.Wide, label: 'L' },
									{ value: PanelWidth.ExtraWide, label: 'XL' }
								]}
								value={options.abilityWidth}
								onChange={setAbilityWidth}
							/>
						}
					/>
				</Space>
			</Expander>
		);
	};

	const getHeroesClassic = () => {
		const setIncludePlayState = (value: boolean) => {
			const copy = Utils.copy(options);
			copy.includePlayState = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setShowPowerRollCalculation = (value: boolean) => {
			const copy = Utils.copy(options);
			copy.showPowerRollCalculation = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setFeaturesInclude = (value: 'minimal' | 'no-basic' | 'all') => {
			const copy = Utils.copy(options);
			copy.featuresInclude = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setShownStandardAbilities = (value: string | string[]) => {
			const copy = Utils.copy(options);
			copy.shownStandardAbilities = [ value ].flat(1);
			setOptions(copy);
			saveOptions(copy);
		};

		const setShownStandardAbilitiesValue = (value: string) => {
			setStandardAbilitiesMode(value);

			switch (value) {
				case 'none':
					setShownStandardAbilities([]);
					break;
				case 'custom':
					setShowAbilitySelector(true);
					break;
				case 'all':
					setShownStandardAbilities(AbilityData.standardAbilities.map(a => a.id));
					break;
			}
		};

		const closeStandardAbilitiesModal = () => {
			if (options.shownStandardAbilities.length === 0) {
				setStandardAbilitiesMode('none');
			} else if (options.shownStandardAbilities.length === AbilityData.standardAbilities.length) {
				setStandardAbilitiesMode('all');
			} else {
				setStandardAbilitiesMode('custom');
			}

			setShowAbilitySelector(false);
		};

		return (
			<Expander title='Heroes - Classic View'>
				<Space orientation='vertical' style={{ width: '100%' }}>
					<Toggle label='Show play state' value={options.includePlayState} onChange={setIncludePlayState} />
					<Toggle label='Calculate Power Roll bonuses' value={options.showPowerRollCalculation} onChange={setShowPowerRollCalculation} />
					<LabelControl
						label='Show class features'
						control={
							<Select
								style={{ width: '100%' }}
								options={[
									{
										value: 'minimal',
										label: 'Minimal',
										desc: 'No abilities; only perks, text features, and the like.'
									},
									{
										value: 'no-basic',
										label: 'No Simple',
										desc: 'Does not show things like bonuses, skills, languages, etc; does still show abilities.'
									},
									{
										value: 'all',
										label: 'All',
										desc: 'Show all features. Useful for seeing where all of the numbers come from on the sheet.'
									}
								]}
								optionRender={option => <Field label={option.data.label} value={option.data.desc} />}
								value={options.featuresInclude}
								onChange={setFeaturesInclude}
							/>
						}
					/>
					<div>
						<LabelControl
							label='Show standard abilities'
							control={
								<Segmented
									block={true}
									options={[
										{ value: 'none', label: 'None' },
										{ value: 'custom', label: 'Custom' },
										{ value: 'all', label: 'All' }
									]}
									value={standardAbilitiesMode}
									onChange={setShownStandardAbilitiesValue}
								/>
							}
						/>
						{
							standardAbilitiesMode === 'custom' ?
								<Button block={true} onClick={() => setShowAbilitySelector(true)}>Select Abilities</Button>
								: null
						}
					</div>
				</Space>
				<Drawer open={showAbilitySelector} onClose={closeStandardAbilitiesModal} closeIcon={null} size={500}>
					<StandardAbilitySelectModal
						abilityIDs={options.shownStandardAbilities}
						onSelect={setShownStandardAbilities}
						onClose={closeStandardAbilitiesModal}
					/>
				</Drawer>
			</Expander>
		);
	};

	const getClassicView = () => {
		const setClassicSheetPageSize = (value: SheetPageSize) => {
			const copy = Utils.copy(options);
			copy.classicSheetPageSize = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setPageOrientation = (value: 'portrait' | 'landscape') => {
			const copy = Utils.copy(options);
			copy.pageOrientation = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setColorSheet = (value: boolean) => {
			const copy = Utils.copy(options);
			copy.colorSheet = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setColorScheme = (value: 'community' | 'classic') => {
			const copy = Utils.copy(options);
			copy.colorScheme = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const changeTextColor = (newColor: 'light' | 'default' | 'dark') => {
			setDrawColor(newColor);
			setSheetTextColor(newColor);
		};

		const setDrawColor = (newColor: 'light' | 'default' | 'dark') => {
			let value = 34;
			switch (newColor) {
				case 'light':
					value = 68;
					break;
				case 'dark':
					value = 0;
					break;
			}
			const base = `rgb(${value}, ${value}, ${value})`;
			document.documentElement.style.setProperty('--color-text', base);
			const lighter = `rgb(${value + 34}, ${value + 34}, ${value + 34})`;
			document.documentElement.style.setProperty('--color-text-lighter', lighter);
			const lightest = `rgb(${value + 68}, ${value + 68}, ${value + 68})`;
			document.documentElement.style.setProperty('--color-text-lightest', lightest);
		};
		setDrawColor(options.sheetTextColor);

		const setSheetTextColor = (value: 'light' | 'default' | 'dark') => {
			const copy = Utils.copy(options);
			copy.sheetTextColor = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setDebugClassicSheet = (value: boolean) => {
			const copy = Utils.copy(options);
			copy.debugClassicSheet = value;
			setOptions(copy);
			saveOptions(copy);
		};

		return (
			<Expander title='Classic View'>
				<Space orientation='vertical' style={{ width: '100%' }}>
					<LabelControl
						label='Page size'
						control={
							<Segmented
								name='pagesize'
								block={true}
								options={[ SheetPageSize.Letter, SheetPageSize.A4 ]}
								value={options.classicSheetPageSize}
								onChange={setClassicSheetPageSize}
							/>
						}
					/>
					<LabelControl
						label='Orientation'
						control={
							<Segmented
								name='orientation'
								block={true}
								options={[
									{ value: 'portrait', label: 'Portrait' },
									{ value: 'landscape', label: 'Landscape' }
								]}
								value={options.pageOrientation}
								onChange={setPageOrientation}
							/>
						}
					/>
					<Toggle label='Use color' value={options.colorSheet} onChange={setColorSheet} />
					{
						options.colorSheet &&
							<LabelControl
								label='Color scheme'
								control={
									<Segmented
										name='colorScheme'
										block={true}
										options={[
											{ value: 'community', label: 'Community' },
											{ value: 'classic', label: 'Classic' }
										]}
										value={options.colorScheme}
										onChange={setColorScheme}
									/>
								}
							/>
					}
					<LabelControl
						label='Text contrast'
						control={
							<Segmented
								name='textColor'
								block={true}
								options={[
									{ value: 'dark', label: 'Higher' },
									{ value: 'default', label: 'Default' },
									{ value: 'light', label: 'Lower' }
								]}
								value={options.sheetTextColor}
								onChange={changeTextColor}
							/>
						}
					/>
					<Toggle label='Debug classic sheet' value={options.debugClassicSheet} onChange={setDebugClassicSheet} />
				</Space>
			</Expander>
		);
	};

	const getMonsterBuilder = () => {
		const setSimilarLevel = (value: boolean) => {
			const copy = Utils.copy(options);
			copy.similarLevel = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setSimilarRole = (value: boolean) => {
			const copy = Utils.copy(options);
			copy.similarRole = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setSimilarOrganization = (value: boolean) => {
			const copy = Utils.copy(options);
			copy.similarOrganization = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setSimilarSize = (value: boolean) => {
			const copy = Utils.copy(options);
			copy.similarSize = value;
			setOptions(copy);
			saveOptions(copy);
		};

		return (
			<Expander title='Monster Builder'>
				<Space orientation='vertical' style={{ width: '100%' }}>
					<div className='ds-text'>Show data from similar monsters using these fields:</div>
					<Toggle label='Monster level' value={options.similarLevel} onChange={setSimilarLevel} />
					<Toggle label='Monster role' value={options.similarRole} onChange={setSimilarRole} />
					<Toggle label='Monster organization' value={options.similarOrganization} onChange={setSimilarOrganization} />
					<Toggle label='Monster size' value={options.similarSize} onChange={setSimilarSize} />
				</Space>
			</Expander>
		);
	};

	const getEncounterRunner = () => {
		const setParty = (value: string) => {
			const copy = Utils.copy(options);
			copy.party = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setShowDefeatedCombatants = (value: boolean) => {
			const copy = Utils.copy(options);
			copy.showDefeatedCombatants = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const parties = Collections
			.distinct(heroes.map(h => h.folder), f => f)
			.sort()
			.filter(f => !!f);

		return (
			<Expander title='Encounter Runner'>
				<Space orientation='vertical' style={{ width: '100%' }}>
					<Toggle label='Show defeated combatants' value={options.showDefeatedCombatants} onChange={setShowDefeatedCombatants} />
					{
						parties.length > 0 ?
							<LabelControl
								label='Start encounters with'
								control={
									<Select
										style={{ width: '100%' }}
										placeholder='Select a party'
										options={[ '', ...parties ].map(p => ({ value: p, label: p || 'No heroes' }))}
										optionRender={option => <div className='ds-text'>{option.data.label}</div>}
										value={options.party}
										onChange={p => setParty(p || '')}
									/>
								}
							/>
							: null
					}
				</Space>
			</Expander>
		);
	};

	const getTacticalMaps = () => {
		const setMapDistance = (value: Options['mapDistance']) => {
			const copy = Utils.copy(options);
			copy.mapDistance = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setMapGridHints = (value: boolean) => {
			const copy = Utils.copy(options);
			copy.mapGridHints = value;
			setOptions(copy);
			saveOptions(copy);
		};

		return (
			<Expander title='Tactical Maps'>
				<Space orientation='vertical' style={{ width: '100%' }}>
					<Toggle label='Show which squares curved floors and walls take in' value={options.mapGridHints} onChange={setMapGridHints} />
					<LabelControl
						label='Measure from the selected mini'
						control={
							<Segmented
								block={true}
								options={[
									{ value: 'none', label: 'Off' },
									{ value: 'distance', label: 'Distance' },
									{ value: 'route', label: 'Route' }
								]}
								value={options.mapDistance}
								onChange={setMapDistance}
							/>
						}
					/>
				</Space>
			</Expander>
		);
	};

	const getDifficulty = () => {
		const setHeroParty = (value: string) => {
			const copy = Utils.copy(options);
			copy.heroParty = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setHeroCount = (value: number) => {
			const copy = Utils.copy(options);
			copy.heroCount = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setHeroLevel = (value: number) => {
			const copy = Utils.copy(options);
			copy.heroLevel = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const setHeroVictories = (value: number) => {
			const copy = Utils.copy(options);
			copy.heroVictories = value;
			setOptions(copy);
			saveOptions(copy);
		};

		const parties = Collections
			.distinct(heroes.map(h => h.folder), f => f)
			.sort()
			.filter(f => !!f);

		return (
			<Expander title='Encounter / Montage Difficulty'>
				<Space orientation='vertical' style={{ width: '100%' }}>
					<LabelControl
						label='Calculate difficulty based on these heroes'
						control={
							<Select
								style={{ width: '100%' }}
								placeholder='Select a party'
								options={[ ...parties, '' ].map(p => ({ value: p, label: p || 'A custom party' }))}
								optionRender={option => <div className='ds-text'>{option.data.label}</div>}
								value={options.heroParty}
								onChange={p => setHeroParty(p || '')}
							/>
						}
					/>
					{
						options.heroParty === '' ?
							<>
								<NumberSpin label='Number of heroes' min={1} value={options.heroCount} onChange={setHeroCount} />
								<NumberSpin label='Hero level' min={1} max={10} value={options.heroLevel} onChange={setHeroLevel} />
								<NumberSpin label='Number of victories' min={0} value={options.heroVictories} onChange={setHeroVictories} />
							</>
							: null
					}
				</Space>
			</Expander>
		);
	};

	const getHomebrewing = () => {
		const setShowClipboardOptions = (value: boolean) => {
			const copy = Utils.copy(options);
			copy.showClipboardOptions = value;
			setOptions(copy);
			saveOptions(copy);
		};

		return (
			<Expander title='Homebrewing'>
				<Space orientation='vertical' style={{ width: '100%' }}>
					<Toggle label='Show clipboard buttons' value={options.showClipboardOptions} onChange={setShowClipboardOptions} />
				</Space>
			</Expander>
		);
	};

	const getConnections = () => {
		const getWarehouseConnection = () => {
			if (FeatureFlags.hasFlag(FeatureFlags.warehouse.code)) {
				return (
					<ConnectionSettingsPanel
						connectionSettings={connectionSettings}
						setConnectionSettings={updateConnectionSettings}
					/>
				);
			}

			return null;
		};

		return (
			<Expander title='Connections'>
				<Space orientation='vertical' style={{ width: '100%' }}>
					<PatreonConnectPanel
						connectionSettings={connectionSettings}
						setConnectionSettings={updateConnectionSettings}
					/>
					<DropboxConnectPanel
						connectionSettings={connectionSettings}
						setConnectionSettings={updateConnectionSettings}
					/>
					<WarehouseActionsPanel
						connectionSettings={connectionSettings}
					/>
					{getWarehouseConnection()}
					{
						reloadNeeded ?
							<Alert
								title='Reload Forge Steel to use new settings'
								type='info'
								showIcon
								action={
									<Button size='small' type='primary' onClick={() => location.reload()}>
										Reload
									</Button>
								}
							/>
							: null
					}
				</Space>
			</Expander>
		);
	};

	const getFeatureFlags = () => {
		return (
			<Expander title='Feature Flags'>
				<Space orientation='vertical' style={{ width: '100%' }}>
					<Flex align='center' justify='space-between' gap={10}>
						<TextInput
							placeholder='Enter a feature flag code'
							allowClear={true}
							value={flag}
							onChange={flag => {
								// console.error(`${flag}: ${Utils.hashCode(flag)}`);
								setFlag(flag);
							}}
						/>
						{
							flag && FeatureFlags.flagExists(Utils.hashCode(flag)) && !FeatureFlags.hasFlag(Utils.hashCode(flag)) ?
								<Button
									icon={<FlagOutlined />}
									onClick={() => {
										FeatureFlags.add(Utils.hashCode(flag));
										setFlag('');
									}}
								/>
								: null
						}
					</Flex>
					{
						FeatureFlags.active().map(flag => (
							<div key={flag.code} className='feature-flag'>
								<FlagFilled style={{ color: 'var(--fs-accent-light)' }} />
								<div className='ds-text' style={{ flex: '1 1 0' }}>{flag.description}</div>
								<DangerButton
									mode='clear'
									message='Removing this flag will reload the app.'
									onConfirm={() => {
										FeatureFlags.remove(flag.code);
										window.location.reload();
									}}
								/>
							</div>
						))
					}
					{
						FeatureFlags.active().length === 0 ?
							<Empty />
							: null
					}
				</Space>
			</Expander>
		);
	};

	const getContent = () => {
		switch (page) {
			case 'Settings':
				return (
					<Space orientation='vertical' style={{ width: '100%' }}>
						{getAppearance()}
						{getHeroesGeneral()}
						{getHeroesInteractive()}
						{getHeroesClassic()}
						{getClassicView()}
						{getMonsterBuilder()}
						{getEncounterRunner()}
						{getTacticalMaps()}
						{getDifficulty()}
						{getHomebrewing()}
						{getConnections()}
					</Space>
				);
			case 'Advanced':
				return (
					<Space orientation='vertical' style={{ width: '100%' }}>
						{getFeatureFlags()}
					</Space>
				);
		}

		return null;
	};

	return (
		<Modal
			toolbar={
				<Flex align='center' justify='center' style={{ width: '100%' }}>
					<Segmented
						name='tabs'
						options={[ 'Settings', 'Advanced' ]}
						value={page}
						onChange={setPage}
					/>
				</Flex>
			}
			content={
				<div className='settings-modal'>
					{getContent()}
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
