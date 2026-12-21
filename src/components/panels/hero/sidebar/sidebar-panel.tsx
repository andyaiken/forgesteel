import { Alert, Button, Flex, Popover, Segmented, Space, Tabs, Tag } from 'antd';
import { CloseOutlined, EllipsisOutlined, HeartFilled, PlusOutlined } from '@ant-design/icons';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { Condition } from '@/models/condition';
import { ConditionAddMenu } from '@/components/panels/condition-add-menu/condition-add-menu';
import { ConditionLogic } from '@/logic/condition-logic';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { Empty } from '@/components/controls/empty/empty';
import { EncounterSlot } from '@/models/encounter';
import { Feature } from '@/models/feature';
import { FeaturePanel } from '../../elements/feature-panel/feature-panel';
import { FeatureType } from '@/enums/feature-type';
import { Format } from '@/utils/format';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroModalType } from '@/enums/hero-modal-type';
import { Markdown } from '@/components/controls/markdown/markdown';
import { Monster } from '@/models/monster';
import { MonsterInfo } from '@/components/panels/token/token';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { RollModifierPanel } from '../../roll-modifier-panel/roll-modifier-panel';
import { Sourcebook } from '@/models/sourcebook';
import { Toggle } from '@/components/controls/toggle/toggle';
import { TriggersPanel } from '../triggers/triggers-panel';
import { Utils } from '@/utils/utils';
import { useState } from 'react';

import './sidebar-panel.scss';

interface Props {
	hero: Hero;
	sourcebooks: Sourcebook[];
	// Give this to make conditions something that's managed here: each is one line (its rules a click away), and can be added and removed.
	// Without it each is a tile with its rules in full, and a click opens the drawer that changes them
	onChange?: (hero: Hero) => void;
	onShowState: (type: HeroModalType) => void;
	onAddSquad: (hero: Hero, monster: Monster, count: number) => void;
	onRemoveSquad: (hero: Hero, slotID: string) => void;
	onAddMonsterToSquad: (hero: Hero, slotID: string) => void;
	onRemoveMonsterFromSquad: (hero: Hero, slotID: string, monsterID: string) => void;
	onSelectControlledMonster: (hero: Hero, monster: Monster) => void;
	onSelectControlledSquad: (hero: Hero, slot: EncounterSlot) => void;
	onSetControlledMonsterDefeated: (hero: Hero, monster: Monster, value: boolean) => void;
	onSetControlledMonsterHidden: (hero: Hero, monster: Monster, value: boolean) => void;
}

export const SidebarPanel = (props: Props) => {
	const [ page, setPage ] = useState<string>('hero');
	// The conditions whose rules are being shown in full
	const [ openConditions, setOpenConditions ] = useState<string[]>([]);
	const thresholdParts = (feature: Feature): Feature[] => feature.type === FeatureType.Multiple ? [ feature, ...feature.data.features ] : [ feature ];

	const companions = HeroLogic.getCompanions(props.hero);
	const retainers = HeroLogic.getRetainers(props.hero);
	const summons = HeroLogic.getSummons(props.hero);
	const showRetinue = (companions.length + retainers.length + summons.length > 0);

	const getHeroPage = () => {
		const onShowStats = () => {
			if (props.onShowState) {
				props.onShowState(HeroModalType.Resources);
			}
		};

		const onShowVitals = () => {
			if (props.onShowState) {
				props.onShowState(HeroModalType.Vitals);
			}
		};

		const heroicResources = HeroLogic.getHeroicResources(props.hero);
		const rollModifiers = HeroLogic.getRollModifiers(props.hero);

		// Every condition on one card, a line each: what it is and when it ends. Its rules are a click away, as they're only wanted the first few times
		const getConditionList = () => {
			const conditions = props.hero.state.conditions;

			const addCondition = (condition: Condition) => {
				const copy = Utils.copy(props.hero);
				copy.state.conditions.push(condition);
				props.onChange!(copy);
			};

			const removeCondition = (condition: Condition) => {
				const copy = Utils.copy(props.hero);
				copy.state.conditions = copy.state.conditions.filter(c => c.id !== condition.id);
				props.onChange!(copy);
			};

			const toggle = (id: string) => setOpenConditions(openConditions.includes(id) ? openConditions.filter(c => c !== id) : [ ...openConditions, id ]);

			return (
				<div className={conditions.length > 0 ? 'sidebar-conditions warning' : 'sidebar-conditions'}>
					<HeaderText
						style={{ margin: 'unset' }}
						extra={
							<ConditionAddMenu onAdd={addCondition}>
								<Button size='small' icon={<PlusOutlined />}>Add</Button>
							</ConditionAddMenu>
						}
					>
						Conditions
					</HeaderText>
					{conditions.length === 0 ? <div className='conditions-none'>None</div> : null}
					{
						conditions.map(c => {
							const open = openConditions.includes(c.id);
							const text = ConditionLogic.getText(c);
							return (
								<div key={c.id} className={open ? 'condition-row open' : 'condition-row'}>
									<button type='button' className='condition-summary' aria-expanded={open} title={open ? 'Hide its rules' : 'Show its rules'} onClick={() => toggle(c.id)}>
										<span className='condition-name'>{ConditionLogic.getName(c)}</span>
										<span className='condition-ends'>{c.ends}</span>
									</button>
									<Button type='text' size='small' icon={<CloseOutlined />} aria-label={`Remove ${ConditionLogic.getName(c)}`} title='Remove' onClick={() => removeCondition(c)} />
									{text ? <div className='condition-text'><Markdown text={text} /></div> : null}
								</div>
							);
						})
					}
				</div>
			);
		};

		return (
			<>
				{
					HeroLogic.getCombatState(props.hero) === 'dying' ?
						<div className='overview-tile danger clickable' onClick={onShowVitals}>
							<HeaderText>Dying</HeaderText>
							<div className='ds-text'>
								You can’t take the Catch Breath maneuver in combat, and you are bleeding, and this condition can’t be removed in any way until you are no longer dying.
							</div>
							<div className='ds-text'>
								Your allies can help you spend Recoveries in combat, and you can spend Recoveries out of combat as usual.
							</div>
						</div>
						: null
				}
				{
					props.onChange ?
						getConditionList()
						:
						props.hero.state.conditions.map(c =>
							<div key={c.id} className='overview-tile warning clickable' onClick={onShowVitals}>
								<HeaderText tags={[ c.ends ]}>{ConditionLogic.getName(c)}</HeaderText>
								{ConditionLogic.getText(c) ? <Markdown text={ConditionLogic.getText(c)} /> : null}
							</div>
						)
				}
				{
					// What earns each heroic resource, and surges, is in the hero's header; this is what the resource is doing for the hero at its current value
					heroicResources.map(hr => {
						const benefits = hr.thresholds
							.filter(t => (hr.value >= t.value) && ((props.hero.class?.level || 1) >= t.level))
							.flatMap(t => thresholdParts(t.feature))
							.filter(f => (f.type !== FeatureType.SurgeGain) && !!f.description);
						if (benefits.length === 0) {
							return null;
						}

						return (
							<div key={hr.id} className={hr.value >= 0 ? 'overview-tile clickable' : 'overview-tile warning clickable'} onClick={onShowStats}>
								<HeaderText
									extra={<div style={{ fontSize: '16px', fontWeight: '600' }}>{hr.value}</div>}
								>
									{hr.name}
								</HeaderText>
								{benefits.map(f => <div key={f.id} className='ds-text'>{f.description}</div>)}
							</div>
						);
					})
				}
				<TriggersPanel hero={props.hero} sourcebooks={props.sourcebooks} />
				{
					rollModifiers.length > 0 ?
						<div className='overview-tile'>
							<HeaderText>Roll Modifiers</HeaderText>
							{rollModifiers.map(f => <RollModifierPanel key={f.id} modifier={f} />)}
						</div>
						: null
				}
			</>
		);
	};

	const getRetinuePage = () => {
		const getSlot = (slot: EncounterSlot) => {
			const isMinionSlot = slot.monsters.every(m => m.role.organization === MonsterOrganizationType.Minion);
			const isRetainerSlot = slot.monsters.every(m => m.role.organization === MonsterOrganizationType.Retainer);
			const isCompanionSlot = !isMinionSlot && !isRetainerSlot;

			const getMinionCountMessage = () => {
				if (!isMinionSlot) {
					return null;
				}

				const minionsExpected = MonsterLogic.getExpectedMinionCount(slot);
				const minionsAlive = slot.monsters.filter(m => !m.state.defeated).length;

				if (minionsAlive === minionsExpected) {
					return null;
				}

				return (
					<Alert
						type='warning'
						showIcon={true}
						title={`There should be ${minionsExpected} active minions, not ${minionsAlive}.`}
					/>
				);
			};

			const getMonster = (m: Monster) => {
				const tags: string[] = [];
				if (m.state.defeated) {
					tags.push('Defeated');
				} else {
					if (![ 'healthy', 'injured' ].includes(MonsterLogic.getCombatState(m))) {
						tags.push(Format.capitalize(MonsterLogic.getCombatState(m)));
					}
					if (m.state.hidden) {
						tags.push('Hidden');
					}
					tags.push(...m.state.conditions.map(c => ConditionLogic.getFullDescription(c)));
				}

				return (
					<Flex key={m.id} align='center' gap={5}>
						<div
							style={{ flex: '1 1 0' }}
							className={m.state.defeated ? 'controlled-monster defeated' : 'controlled-monster'}
							onClick={() => props.onSelectControlledMonster(props.hero, m)}
						>
							<Space orientation='vertical' style={{ flex: '1 1 0' }}>
								<Flex align='center' justify='space-between' gap={5}>
									<MonsterInfo monster={m} />
									{
										!isMinionSlot ?
											<Flex gap={5}>
												{MonsterLogic.getStaminaDescription(m)}
												<HeartFilled style={{ color: 'rgb(200, 0, 0)' }} />
											</Flex>
											: null
									}
								</Flex>
								{
									tags.length > 0 ?
										<Flex gap={3}>
											{tags.map((tag, n) => <Tag key={n} variant='outlined'>{tag}</Tag>)}
										</Flex>
										: null
								}
							</Space>
						</div>
						{
							isMinionSlot ?
								<Popover
									trigger='click'
									content={(
										<div style={{ width: '200px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
											<Segmented
												block={true}
												options={[
													{ value: true, label: 'Defeated' },
													{ value: false, label: 'Active' }
												]}
												value={m.state.defeated}
												onChange={value => props.onSetControlledMonsterDefeated(props.hero, m, value)}
											/>
											<Toggle label='Hidden' value={m.state.hidden} onChange={value => props.onSetControlledMonsterHidden(props.hero, m, value)} />
											<DangerButton mode='block' label='Remove From Squad' onConfirm={() => props.onRemoveMonsterFromSquad(props.hero, slot.id, m.id)} />
										</div>
									)}
								>
									<Button type='text' icon={<EllipsisOutlined />} />
								</Popover>
								: null
						}
					</Flex>
				);
			};

			return (
				<div key={slot.id} className='overview-tile'>
					<HeaderText
						extra={
							<ButtonGroup
								buttons={[
									{ type: 'button', tooltip: 'Add Another', icon: <PlusOutlined />, onClick: () => props.onAddMonsterToSquad(props.hero, slot.id) },
									{ type: 'danger', onClick: () => props.onRemoveSquad(props.hero, slot.id) }
								]}
							/>
						}
					>
						{isMinionSlot ? 'Minion Squad' : ''}
						{isRetainerSlot ? 'Retainer' : ''}
						{isCompanionSlot ? 'Companion' : ''}
					</HeaderText>
					<Space orientation='vertical' style={{ width: '100%' }}>
						{
							isMinionSlot ?
								<div className='controlled-monster' onClick={() => props.onSelectControlledSquad(props.hero, slot)}>
									<Flex align='center' justify='space-between' style={{ width: '100%' }}>
										<b>Squad Stamina</b>
										<Flex gap={5}>
											{MonsterLogic.getMinionStaminaDescription(slot)}
											<HeartFilled style={{ color: 'rgb(200, 0, 0)' }} />
										</Flex>
									</Flex>
								</div>
								: null
						}
						{getMinionCountMessage()}
						{slot.monsters.map(getMonster)}
						{slot.monsters.length === 0 ? <div>Empty</div> : null}
					</Space>
				</div>
			);
		};

		return (
			<>
				<Popover
					trigger='click'
					content={
						<Space orientation='vertical' style={{ width: '100%' }}>
							{
								companions.map(m => (
									<Button
										key={m.id}
										type='text'
										block={true}
										onClick={e => {
											e.stopPropagation();
											props.onAddSquad(props.hero, m, 1);
										}}
									>
										Companion: {m.name}
									</Button>
								))
							}
							{
								retainers.map(m => (
									<Button
										key={m.id}
										type='text'
										block={true}
										onClick={e => {
											e.stopPropagation();
											props.onAddSquad(props.hero, m, 1);
										}}
									>
										Retainer: {m.name}
									</Button>
								))
							}
							{
								summons.map(m => (
									<Button
										key={m.id}
										type='text'
										block={true}
										onClick={e => {
											e.stopPropagation();
											props.onAddSquad(props.hero, m.monster, m.info.count);
										}}
									>
										{m.info.count === 1 ? `Summon: ${m.name}` : `Summon: ${m.name} (x${m.info.count})`}
									</Button>
								))
							}
						</Space>
					}
				>
					<Button block={true}>
						<PlusOutlined />
						Track Retinue Stats
					</Button>
				</Popover>
				{props.hero.state.controlledSlots.map(getSlot)}
				{props.hero.state.controlledSlots.length === 0 ? <Empty /> : null}
				{
					HeroLogic.getFeatures(props.hero)
						.map(f => f.feature)
						.filter(f => f.type === FeatureType.SummonFormation)
						.map(f => <FeaturePanel key={f.id} feature={f} hero={props.hero} sourcebooks={props.sourcebooks} />)
				}
			</>
		);
	};

	return (
		<div className='hero-sidebar column'>
			{
				showRetinue ?
					<Tabs
						className='sidebar-tabs'
						items={[
							{ key: 'hero', label: 'You' },
							{ key: 'retinue', label: 'Retinue' }
						]}
						activeKey={page}
						onChange={setPage}
					/>
					: null
			}
			{page === 'hero' ? getHeroPage() : null}
			{page === 'retinue' ? getRetinuePage() : null}
		</div>
	);
};
