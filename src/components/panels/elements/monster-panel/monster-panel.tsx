import { Alert, Divider, Drawer, Flex } from 'antd';
import { CSSProperties, ReactNode, useState } from 'react';
import { HeaderTag, HeaderText } from '@/components/controls/header-text/header-text';
import { Ability } from '@/models/ability';
import { AbilityModal } from '@/components/modals/ability/ability-modal';
import { AbilityPanel } from '@/components/panels/elements/ability-panel/ability-panel';
import { AbilityUsage } from '@/enums/ability-usage';
import { CaptainLogic } from '@/logic/captain-logic';
import { Characteristic } from '@/enums/characteristic';
import { CountingNumber } from '@/components/controls/counting-number/counting-number';
import { DamageModifierType } from '@/enums/damage-modifier-type';
import { DamageType } from '@/enums/damage-type';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { Expander } from '@/components/controls/expander/expander';
import { Feature } from '@/models/feature';
import { FeaturePanel } from '@/components/panels/elements/feature-panel/feature-panel';
import { FeatureType } from '@/enums/feature-type';
import { Field } from '@/components/controls/field/field';
import { Format } from '@/utils/format';
import { FormatLogic } from '@/logic/format-logic';
import { Markdown } from '@/components/controls/markdown/markdown';
import { Monster } from '@/models/monster';
import { MonsterGroup } from '@/models/monster-group';
import { MonsterLabel } from '@/components/panels/monster-label/monster-label';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { MonsterToken } from '@/components/panels/token/token';
import { PanelMode } from '@/enums/panel-mode';
import { RollModal } from '@/components/modals/roll/roll-modal';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { SheetFormatter } from '@/logic/classic-sheet/sheet-formatter';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { SourcebookType } from '@/enums/sourcebook-type';
import { StatsRow } from '@/components/panels/stats-row/stats-row';
import { SummoningInfo } from '@/models/summon';

import './monster-panel.scss';

interface Props {
	monster: Monster;
	monsterGroup?: MonsterGroup;
	summon?: SummoningInfo;
	sourcebooks: Sourcebook[];
	mode?: PanelMode;
	style?: CSSProperties;
	extra?: ReactNode;
	// Whether the monster is a minion in a squad that has a captain
	hasCaptain?: boolean;
	onRoll?: (ch: Characteristic) => void;
	// For a monster that's being edited: its figures count to their new values, and its role label fades from one role to the next.
	// Leave it off anywhere the stat block has to be still, such as an export.
	live?: boolean;
	// Use one of its abilities at the table (the director, for a monster on the map)
	onUseAbility?: (ability: Ability) => void;
	// The malice of the encounter the monster is in: its abilities can then be paid for from it
	malice?: { value: number, onChange: (value: number) => void };
}

export const MonsterPanel = (props: Props) => {
	const [ selectedAbility, setSelectedAbility ] = useState<Ability | null>(null);
	const [ selectedCharacteristic, setSelectedCharacteristic ] = useState<Characteristic | null>(null);

	// While its squad has a captain, show the minion with its captain bonus applied
	const captained = !!props.hasCaptain && !!props.monster.withCaptain;
	const monster = captained ? CaptainLogic.applyBonus(props.monster) : props.monster;

	const speed = MonsterLogic.getSpeed(monster);
	const signatureBonus = MonsterLogic.getSignatureDamageBonus(monster);

	let speedStr = speed.value.toString();
	if (MonsterLogic.getSpeedModified(monster)) {
		speedStr += '*';
	}

	const conditions = MonsterLogic.getConditionImmunities(monster);
	const damageModifiers = MonsterLogic.getDamageModifiers(monster);
	const immunities = damageModifiers.filter(dm => dm.modifierType === DamageModifierType.Immunity);
	const weaknesses = damageModifiers.filter(dm => dm.modifierType === DamageModifierType.Weakness);

	const allFeatures = MonsterLogic.getFeatures(monster);
	const features = allFeatures.filter(f => (f.type === FeatureType.Text) || (f.type === FeatureType.AddOn));
	const abilities = allFeatures.filter(f => f.type === FeatureType.Ability).map(f => f.data.ability);

	const tags: HeaderTag[] = [];
	if (props.summon && props.summon.isSignature) {
		tags.push('Signature');
	}
	if (props.sourcebooks.length > 0) {
		const sourcebook = SourcebookLogic.getMonsterSourcebook(props.sourcebooks, monster);
		if (sourcebook && (sourcebook.type !== SourcebookType.Official)) {
			tags.push({ label: sourcebook.type, title: sourcebook.name });
		}
	}

	// A figure that counts to its new value while the monster is being edited
	const count = (value: number) => props.live ? <CountingNumber value={value} /> : value;
	const plainStamina = (monster.state.staminaDamage <= 0) && (monster.state.staminaTemp <= 0);

	let rightOfTags = null;
	if (props.summon) {
		if (props.summon.cost > 0) {
			rightOfTags = `${props.summon.cost} essence ${props.summon.count === 1 ? 'per minion summoned' : `for ${props.summon.count} minions`}`;
		}
	} else if (monster.encounterValue > 0) {
		switch (monster.role.organization) {
			case MonsterOrganizationType.Minion:
				rightOfTags = (
					<Field orientation='vertical' label='EV' value={<>{count(monster.encounterValue)} for 4 minions</>} />
				);
				break;
			default:
				rightOfTags = (
					<Field orientation='vertical' label='EV' value={count(monster.encounterValue)} />
				);
				break;
		}
	}

	const higherLevels: { level: number, feature: Feature }[] = [];
	if (monster.retainer) {
		if (monster.retainer.level4 && (monster.retainer.level < 4)) {
			higherLevels.push({ level: 4, feature: monster.retainer.level4 });
		}
		if (monster.retainer.level7 && (monster.retainer.level < 7)) {
			higherLevels.push({ level: 7, feature: monster.retainer.level7 });
		}
		if (monster.retainer.level10 && (monster.retainer.level < 10)) {
			higherLevels.push({ level: 10, feature: monster.retainer.level10 });
		}
	}
	if (props.summon) {
		if (props.summon.level < 3) {
			props.summon.level3.forEach(f => higherLevels.push({ level: 3, feature: f }));
		}
		if (props.summon.level < 6) {
			props.summon.level6.forEach(f => higherLevels.push({ level: 6, feature: f }));
		}
		if (props.summon.level < 10) {
			props.summon.level10.forEach(f => higherLevels.push({ level: 10, feature: f }));
		}
	}

	return (
		<ErrorBoundary>
			<div className={props.mode === PanelMode.Full ? 'monster-panel' : 'monster-panel compact'} id={props.mode === PanelMode.Full ? SheetFormatter.getPageId('monster', monster.id) : undefined} style={props.style}>
				<HeaderText
					level={1}
					ribbon={
						props.live ?
							<span className={`live-token ${monster.role.organization.toLowerCase().replace(' ', '')}`}>
								<MonsterToken monster={monster} monsterGroup={props.monsterGroup} size={28} />
							</span>
							:
							<MonsterToken monster={monster} monsterGroup={props.monsterGroup} size={28} />
					}
					tags={tags}
					extra={props.extra}
				>
					{MonsterLogic.getMonsterName(monster, props.monsterGroup)}
				</HeaderText>
				<MonsterLabel monster={monster} extra={rightOfTags} live={props.live} />
				<Markdown text={monster.description} />
				{
					props.mode === PanelMode.Full ?
						<>
							<StatsRow>
								<Field orientation='vertical' compact={true} label='Size' value={FormatLogic.getSize(monster.size)} />
								<Field orientation='vertical' compact={true} label='Speed' value={speedStr} />
								<Field orientation='vertical' compact={true} label='Stamina' value={plainStamina ? count(MonsterLogic.getStamina(monster)) : MonsterLogic.getStaminaDescription(monster)} />
								<Field orientation='vertical' compact={true} label='Stability' value={count(MonsterLogic.getStability(monster))} />
								<Field orientation='vertical' compact={true} label='Free Strike' value={count(MonsterLogic.getFreeStrikeDamage(monster))} />
							</StatsRow>
							{
								![ 'healthy', 'injured' ].includes(MonsterLogic.getCombatState(monster)) ?
									<Alert
										type='warning'
										showIcon={true}
										title={`${MonsterLogic.getMonsterName(monster, props.monsterGroup)} is ${MonsterLogic.getCombatState(monster)}.`}
									/>
									: null
							}
							<Flex gap={5}>
								{
									[ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ]
										.map(ch => (
											<StatsRow key={ch} style={{ flex: '1 1 0' }} onClick={() => setSelectedCharacteristic(ch)}>
												<Field orientation='vertical' compact={true} label={ch.substring(0, 1)} value={count(MonsterLogic.getCharacteristic(monster, ch))} />
											</StatsRow>
										))
								}
							</Flex>
							{
								signatureBonus || monster.withCaptain || (conditions.length > 0) || (immunities.length > 0) || (weaknesses.length > 0) || (features.length > 0) ?
									<div className='features'>
										{
											speed.modes.length > 0 ?
												<Field
													label='Movement'
													value={Format.capitalize(FormatLogic.getSpeedModes(speed.modes))}
												/>
												: null
										}
										{
											immunities.length > 0 ?
												<Field
													label='Immunities'
													value={immunities.map(mod => `${mod.damageType} ${mod.value}`).join(', ')}
												/>
												: null
										}
										{
											weaknesses.length > 0 ?
												<Field
													label='Weaknesses'
													value={weaknesses.map(mod => `${mod.damageType} ${mod.value}`).join(', ')}
												/>
												: null
										}
										{
											conditions.length > 0 ?
												<Field
													label='Cannot Be'
													value={conditions.join(', ')}
												/>
												: null
										}
										{
											monster.freeStrikeType !== DamageType.Damage ?
												<Field
													label='Free Strike Type'
													value={monster.freeStrikeType}
												/>
												: null
										}
										{
											monster.role.organization === MonsterOrganizationType.Minion ?
												<Field
													label='Minion'
													value='On their turn, each minion can take only a move action and a main action, a move action and a maneuver, or two move actions.'
												/>
												: null
										}
										{
											abilities.some(a => a.type.usage === AbilityUsage.VillainAction) ?
												<Field
													label='Villain Actions'
													value='This creature can use a villain action at the end of any other creature’s turn during combat. Each villain action can be used only once per encounter, and no more than one villain action can be used per round.'
												/>
												: null
										}
										{
											signatureBonus ?
												<Field
													label='Signature Ability Damage'
													value={`+${signatureBonus.tier1} / +${signatureBonus.tier2} / +${signatureBonus.tier3}`}
												/>
												: null
										}
										{
											monster.withCaptain ?
												<Field label={captained ? 'With Captain (applied)' : 'With Captain'} value={CaptainLogic.format(monster.withCaptain)} />
												: null
										}
										{
											features.map(f => (
												<Field
													key={f.id}
													label={f.name}
													value={<Markdown text={f.description} useSpan={true} />}
												/>
											))
										}
									</div>
									: null
							}
							{
								abilities.length > 0 ?
									<div className='abilities'>
										{
											abilities.map(a => (
												<SelectablePanel key={a.id} onSelect={() => setSelectedAbility(a)}>
													<AbilityPanel ability={a} monster={monster} mode={PanelMode.Full} />
												</SelectablePanel>
											))
										}
									</div>
									: null
							}
							{
								higherLevels.length > 0 ?
									<>
										<Divider />
										<Expander title='At Higher Levels'>
											{
												[ 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 ].map(lvl => {
													const features = higherLevels.filter(f => f.level === lvl);
													return features.length > 0 ?
														<div key={lvl}>
															<HeaderText level={1}>Level {lvl}</HeaderText>
															{
																features.map(f => (
																	<FeaturePanel
																		key={f.feature.id}
																		feature={f.feature}
																		mode={PanelMode.Full}
																	/>
																))
															}
														</div>
														: null;
												})
											}
										</Expander>
									</>
									: null
							}
						</>
						: null
				}
				<Drawer open={selectedAbility !== null} onClose={() => setSelectedAbility(null)} closeIcon={null} size={500}>
					{
						selectedAbility ?
							<AbilityModal
								ability={selectedAbility}
								monster={monster}
								rollState={captained ? CaptainLogic.getRollState(monster, selectedAbility) : undefined}
								malice={props.malice}
								onClose={() => setSelectedAbility(null)}
								onUse={
									props.onUseAbility ?
										() => {
											props.onUseAbility!(selectedAbility);
											setSelectedAbility(null);
										}
										: undefined
								}
							/>
							: null
					}
				</Drawer>
				<Drawer open={selectedCharacteristic !== null} onClose={() => setSelectedCharacteristic(null)} closeIcon={null} size={500}>
					{
						selectedCharacteristic ?
							<RollModal
								characteristics={[ selectedCharacteristic ]}
								creature={monster}
								onClose={() => setSelectedCharacteristic(null)}
							/>
							: null
					}
				</Drawer>
			</div>
		</ErrorBoundary>
	);
};
