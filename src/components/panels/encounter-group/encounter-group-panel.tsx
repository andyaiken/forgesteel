import { Alert, Button, Flex, Popover, Segmented, Space, Tag } from 'antd';
import { CSSProperties, useState } from 'react';
import { DownOutlined, EllipsisOutlined, GiftOutlined, HeartFilled, PlusOutlined } from '@ant-design/icons';
import { Encounter, EncounterGroup } from '@/models/encounter';
import { GroupColorDot, GroupColorPicker } from '@/components/controls/group-color/group-color';
import { HeroInfo, MonsterInfo, TerrainInfo } from '@/components/panels/token/token';
import { Characteristic } from '@/enums/characteristic';
import { ConditionTags } from '@/components/panels/condition-tags/condition-tags';
import { CountingNumber } from '@/components/controls/counting-number/counting-number';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { DropdownButton } from '@/components/controls/dropdown-button/dropdown-button';
import { EncounterSlot } from '@/models/encounter';
import { FactionType } from '@/enums/faction-type';
import { Format } from '@/utils/format';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { Monster } from '@/models/monster';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { RemoteMark } from '@/components/panels/remote-mark/remote-mark';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { Terrain } from '@/models/terrain';
import { TerrainLogic } from '@/logic/terrain-logic';
import { TextInput } from '@/components/controls/text-input/text-input';
import { Toggle } from '@/components/controls/toggle/toggle';
import { getEncounterGroupColor } from '@/data/encounter-group-colors';
import { useDimensions } from '@/hooks/use-dimensions';
import { useHeldValue } from '@/hooks/use-held-value';

import './encounter-group-panel.scss';

const widthBase = 500;
const widthStaminaColumn = 90;
const widthCharacteristicsColumn = 80;
const widthStatsColumn = 75;

// A thin bar of what's left, under the figure. A loss leaves a paler ghost of itself for a moment, to show how big it was.
// Like the figure, it waits while something covers the list
const StaminaBar = (props: { value: number, max: number }) => {
	const shown = useHeldValue(props.value);
	// (What it has at its best waits with it, so that the two are never out of step)
	const max = useHeldValue(props.max);

	// A loss lands as a hit on the row, as hard as its share of what the creature has at its best
	// (Not when what it has at its best changes, like a squad that a minion is taken out of: that isn't damage)
	const [ seen, setSeen ] = useState({ value: shown, max: max, hits: 0, strength: 0 });
	if ((seen.value !== shown) || (seen.max !== max)) {
		const loss = seen.value - shown;
		const hit = (loss > 0) && (max > 0) && (seen.max === max);
		setSeen(hit ? { value: shown, max: max, hits: seen.hits + 1, strength: Math.min(Math.max(loss / max, 0.1), 1) } : { ...seen, value: shown, max: max });
	}

	const width = `${max > 0 ? Math.min(Math.max(shown / max, 0), 1) * 100 : 0}%`;
	const state = shown <= 0 ? 'dying' : (shown <= Math.floor(max / 2) ? 'winded' : 'healthy');
	const bar = (
		<span className={`stamina-bar ${state}`} aria-hidden={true}>
			<span className='stamina-bar-ghost' style={{ width: width }} />
			<span className='stamina-bar-fill' style={{ width: width }} />
		</span>
	);
	return (
		<>
			{bar}
			{seen.hits > 0 ? <span key={seen.hits} className='stamina-hit' style={{ '--hit': seen.strength } as CSSProperties} aria-hidden={true} /> : null}
		</>
	);
};

// What's left of a creature's Stamina, which counts down (or up) as it changes: "13 / 33 +5", or just "33" if it's unhurt
const StaminaFigure = (props: { max: number, damage: number, temp: number }) => {
	const value = Math.max(props.max - props.damage, 0);
	return (
		<span className='stamina-figure'>
			<span>
				<CountingNumber
					value={value}
					showChange={true}
					format={v => v < props.max ? `${v} / ${props.max}` : v}
				/>
				<CountingNumber value={props.temp} format={v => v > 0 ? <span className='stamina-temp'>+{v}</span> : null} />
			</span>
			<StaminaBar value={value} max={props.max} />
		</span>
	);
};

interface EncounterGroupHeroProps {
	hero: Hero;
	encounter: Encounter;
	sourcebooks: Sourcebook[];
	onSelect: (hero: Hero) => void;
	onSelectMonster: (monster: Monster, monsterGroupID: string) => void;
	onSelectMinionSlot: (slot: EncounterSlot) => void;
	onSetState: (hero: Hero, value: 'ready' | 'current' | 'finished') => void;
	onAddSquad: (hero: Hero, monster: Monster, count: number) => void;
	onRemoveSquad: (hero: Hero, slotID: string) => void;
	onAddMonsterToSquad: (hero: Hero, slotID: string) => void;
	onRemoveMonsterFromSquad: (hero: Hero, slotID: string, monsterID: string) => void;
	onSetMonsterDefeated: (monster: Monster, value: boolean) => void;
	onSetMonsterHidden: (monster: Monster, value: boolean) => void;
	// Whether the hero, or a monster they control, has taken their triggered action this round
	onSetReactionUsed: (id: string, value: boolean) => void;
	onDelete: (hero: Hero) => void;
}

export const EncounterGroupHero = (props: EncounterGroupHeroProps) => {
	const [ setRef, size ] = useDimensions();

	const showStamina = size.width >= (widthBase + widthStaminaColumn);
	const showCharacteristics = size.width >= (widthBase + widthStaminaColumn + widthCharacteristicsColumn);
	const showStats = size.width >= (widthBase + widthStaminaColumn + widthCharacteristicsColumn + widthStatsColumn);

	// A defeat is seen to land: like the Stamina figure, it waits while something covers the list
	const defeated = useHeldValue(props.hero.state.defeated);

	let className = 'encounter-group';
	if (defeated) {
		className += ' defeated';
	} else if (props.hero.state.encounterState === 'finished') {
		className += ' acted';
	}

	return (
		<div className={className}>
			<div className='group-column hero'>
				<Flex align='center' justify='space-between'>
					<div className='group-name'>
						Hero
					</div>
					<Popover
						trigger='click'
						content={(
							<div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
								<Segmented
									disabled={props.hero.state.defeated}
									options={[
										{ value: 'ready', label: 'Ready To Act' },
										{ value: 'current', label: 'Acting Now' },
										{ value: 'finished', label: 'Finished' }
									]}
									value={props.hero.state.encounterState}
									onChange={value => props.onSetState(props.hero, value as 'ready' | 'current' | 'finished')}
								/>
								<Toggle label='Reaction used' value={!!props.hero.state.reactionUsed} onChange={value => props.onSetReactionUsed(props.hero.id, value)} />
								<DangerButton mode='block' onConfirm={() => props.onDelete(props.hero)} />
							</div>
						)}
					>
						<Button type='text' icon={<EllipsisOutlined />} />
					</Popover>
				</Flex>
			</div>
			<div className='encounter-slots hero'>
				<div className='encounter-slot' ref={setRef}>
					<Flex key='minions' align='center' gap={5}>
						<div
							style={{ flex: '1 1 0' }}
							className={defeated ? 'encounter-slot-row defeated' : 'encounter-slot-row'}
							onClick={() => props.onSelect(props.hero)}
						>
							<RemoteMark id={props.hero.id} />
							<div className='name-column'>
								<HeroInfo hero={props.hero} />
							</div>
							{
								showStamina ?
									HeroLogic.getStamina(props.hero) === 0 ?
										<div className='stamina-column' />
										:
										<div className='stamina-column'>
											<StaminaFigure max={HeroLogic.getStamina(props.hero)} damage={props.hero.state.staminaDamage} temp={props.hero.state.staminaTemp} />
											<HeartFilled style={{ color: 'rgb(200, 0, 0)' }} />
										</div>
									: null
							}
							{
								showCharacteristics ?
									<div className='characteristics-column'>
										<div className='characteristics-column-item'>
											<div>M</div>
											<div>{HeroLogic.getCharacteristic(props.hero, Characteristic.Might)}</div>
										</div>
										<div className='characteristics-column-item'>
											<div>A</div>
											<div>{HeroLogic.getCharacteristic(props.hero, Characteristic.Agility)}</div>
										</div>
										<div className='characteristics-column-item'>
											<div>R</div>
											<div>{HeroLogic.getCharacteristic(props.hero, Characteristic.Reason)}</div>
										</div>
										<div className='characteristics-column-item'>
											<div>I</div>
											<div>{HeroLogic.getCharacteristic(props.hero, Characteristic.Intuition)}</div>
										</div>
										<div className='characteristics-column-item'>
											<div>P</div>
											<div>{HeroLogic.getCharacteristic(props.hero, Characteristic.Presence)}</div>
										</div>
									</div>
									: null
							}
							{
								showStats ?
									<div className='stats-column'>
										<div className='stats-column-item'>
											<div>Spd</div>
											<div>{HeroLogic.getSpeed(props.hero).value}</div>
										</div>
										<div className='stats-column-item'>
											<div>Stab</div>
											<div>{HeroLogic.getStability(props.hero)}</div>
										</div>
										<div className='stats-column-item'>
											<div>FS</div>
											<div>-</div>
										</div>
									</div>
									: null
							}
							<div className='conditions-column'>
								<Flex gap={3}>
									{[ 'healthy', 'injured' ].includes(HeroLogic.getCombatState(props.hero)) ? null : <Tag variant='outlined'>{Format.capitalize(HeroLogic.getCombatState(props.hero))}</Tag>}
									{props.hero.state.hidden ? <Tag variant='outlined'>Hidden</Tag> : null}
									{props.hero.state.reactionUsed ? <Tag variant='outlined'>Reaction used</Tag> : null}
									<ConditionTags conditions={props.hero.state.conditions} />
								</Flex>
							</div>
						</div>
						{
							HeroLogic.getCompanions(props.hero).length + HeroLogic.getRetainers(props.hero).length + HeroLogic.getSummons(props.hero).length > 0 ?
								<Popover
									trigger='click'
									content={
										<Space orientation='vertical' style={{ width: '100%' }}>
											{
												HeroLogic.getCompanions(props.hero).map(m => (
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
												HeroLogic.getRetainers(props.hero).map(m => (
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
												HeroLogic.getSummons(props.hero).map(m => (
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
									<Button
										type='text'
										icon={<PlusOutlined />}
										title='Add a controlled monster'
										onClick={e => e.stopPropagation()}
									/>
								</Popover>
								: null
						}
					</Flex>
					{
						props.hero.state.controlledSlots.map(slot => (
							<div key={slot.id} className='encounter-slot controlled-slot'>
								<Flex align='center' style={{ paddingLeft: '5px' }}>
									<b style={{ flex: '1 1 0' }}>Controlling</b>
									<Button type='text' icon={<PlusOutlined />} onClick={() => props.onAddMonsterToSquad(props.hero, slot.id)} />
									<DangerButton mode='clear' onConfirm={() => props.onRemoveSquad(props.hero, slot.id)} />
								</Flex>
								<MonsterSlot
									slot={slot}
									encounter={props.encounter}
									sourcebooks={props.sourcebooks}
									onSelectMonster={props.onSelectMonster}
									onSelectMinionSlot={props.onSelectMinionSlot}
									onSetDefeated={props.onSetMonsterDefeated}
									onSetHidden={props.onSetMonsterHidden}
									onSetReactionUsed={props.onSetReactionUsed}
									onRemove={monster => props.onRemoveMonsterFromSquad(props.hero, slot.id, monster.id)}
								/>
								{slot.monsters.length === 0 ? <div>Empty</div> : null}
							</div>
						))
					}
				</div>
			</div>
		</div>
	);
};

interface EncounterGroupMonsterProps {
	group: EncounterGroup;
	index: number;
	encounter: Encounter;
	sourcebooks: Sourcebook[];
	onSelectMonster: (monster: Monster, monsterGroupID: string) => void;
	onSelectMinionSlot: (slot: EncounterSlot) => void;
	onSetName: (group: EncounterGroup, value: string) => void;
	onSetFaction: (group: EncounterGroup, value: FactionType) => void;
	onSetColor: (group: EncounterGroup, value: string | undefined) => void;
	onSetArrivesInRound: (group: EncounterGroup, value: number | undefined) => void;
	onSetState: (group: EncounterGroup, value: 'ready' | 'current' | 'finished') => void;
	onDuplicate: (group: EncounterGroup) => void;
	onDelete: (group: EncounterGroup) => void;
	onSetDefeated: (monster: Monster, value: boolean) => void;
	onSetHidden: (monster: Monster, value: boolean) => void;
	// Whether a monster has taken their triggered action this round
	onSetReactionUsed: (id: string, value: boolean) => void;
	onDuplicateMonster: (slot: EncounterSlot, monster: Monster) => void;
	onRemoveMonster: (slot: EncounterSlot, monster: Monster) => void;
	onMoveSlot: (slot: EncounterSlot, toGroupID: string) => void;
	onCopySlot: (slot: EncounterSlot, toGroupID: string) => void;
}

export const EncounterGroupMonster = (props: EncounterGroupMonsterProps) => {
	const defeated = useHeldValue(props.group.slots.every(s => s.state.defeated || s.monsters.every(m => m.state.defeated)));
	let className = 'encounter-group';
	if (defeated) {
		className += ' defeated';
	} else if (props.group.encounterState === 'finished') {
		className += ' acted';
	}

	return (
		<div className={className}>
			<div
				className={`group-column ${props.group.faction.toLowerCase()}${getEncounterGroupColor(props.group.color) ? ' colored' : ''}`}
				style={getEncounterGroupColor(props.group.color) ? { '--group-color': getEncounterGroupColor(props.group.color)!.value } as CSSProperties : undefined}
			>
				<Flex align='center' justify='space-between'>
					<div className='group-name'>
						<GroupColorDot color={props.group.color} />
						{props.group.name || `Group ${props.index + 1}`}
					</div>
					<Popover
						trigger='click'
						content={(
							<div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '300px' }}>
								<TextInput
									placeholder='Group name'
									allowClear={true}
									value={props.group.name}
									onChange={value => props.onSetName(props.group, value)}
								/>
								<Segmented
									block={true}
									disabled={defeated}
									options={[
										{ value: 'ready', label: 'Ready To Act' },
										{ value: 'current', label: 'Acting Now' },
										{ value: 'finished', label: 'Finished' }
									]}
									value={props.group.encounterState}
									onChange={value => props.onSetState(props.group, value as 'ready' | 'current' | 'finished')}
								/>
								<Segmented
									block={true}
									disabled={defeated}
									options={[ FactionType.Enemy, FactionType.Ally ].map(ft => ({ value: ft, label: ft }))}
									value={props.group.faction}
									onChange={value => props.onSetFaction(props.group, value)}
								/>
								<GroupColorPicker
									disabled={defeated}
									value={props.group.color}
									onChange={value => props.onSetColor(props.group, value)}
								/>
								{
									(props.group.arrivesInRound || 0) > props.encounter.round || props.group.encounterState === 'ready' ?
										<Toggle
											disabled={defeated}
											label={(props.group.arrivesInRound || 0) > props.encounter.round ? `Reinforcements: joins at the start of round ${props.group.arrivesInRound}` : 'Hold back as reinforcements'}
											value={(props.group.arrivesInRound || 0) > props.encounter.round}
											onChange={checked => props.onSetArrivesInRound(props.group, checked ? Math.max(2, props.encounter.round + 1) : undefined)}
										/>
										: null
								}
								{
									(props.group.arrivesInRound || 0) > props.encounter.round ?
										<NumberSpin
											label='Arrives in round'
											value={props.group.arrivesInRound!}
											min={Math.max(2, props.encounter.round + 1)}
											onChange={value => props.onSetArrivesInRound(props.group, value)}
										/>
										: null
								}
								{
									props.group.slots.map(slot => (
										<DropdownButton
											key={`mode-${slot.id}`}
											label={`Move ${slot.monsters[0].name}${slot.monsters.length > 1 ? ' (et al)' : ''} To`}
											items={[
												...props.encounter.groups
													.filter(g => g.id !== props.group.id)
													.map(g => ({ key: g.id, label: <Button type='text' block={true}>{g.name || `Group ${props.encounter.groups.indexOf(g) + 1}`}</Button> })),
												{ key: '', label: <Button type='text' block={true}>New Group</Button> }
											]}
											onClick={toGroupID => props.onMoveSlot(slot, toGroupID)}
										/>
									))
								}
								{
									props.group.slots.map(slot => (
										<DropdownButton
											key={`copy-${slot.id}`}
											label={`Copy ${slot.monsters[0].name}${slot.monsters.length > 1 ? ' (et al)' : ''} To`}
											items={[
												...props.encounter.groups
													.filter(g => g.id !== props.group.id)
													.map(g => ({ key: g.id, label: <Button type='text' block={true}>{g.name || `Group ${props.encounter.groups.indexOf(g) + 1}`}</Button> })),
												{ key: '', label: <Button type='text' block={true}>New Group</Button> }
											]}
											onClick={toGroupID => props.onCopySlot(slot, toGroupID)}
										/>
									))
								}
								<Button block={true} onClick={() => props.onDuplicate(props.group)}>Duplicate Group</Button>
								<DangerButton mode='block' onConfirm={() => props.onDelete(props.group)} />
							</div>
						)}
					>
						<Button type='text' icon={<EllipsisOutlined />} />
					</Popover>
				</Flex>
			</div>
			<div className={`encounter-slots ${props.group.faction.toLowerCase()}`}>
				{
					props.group.slots.map(slot => (
						<MonsterSlot
							key={slot.id}
							slot={slot}
							encounter={props.encounter}
							sourcebooks={props.sourcebooks}
							onSelectMonster={props.onSelectMonster}
							onSelectMinionSlot={props.onSelectMinionSlot}
							onSetDefeated={props.onSetDefeated}
							onSetHidden={props.onSetHidden}
							onSetReactionUsed={props.onSetReactionUsed}
							onDuplicate={monster => props.onDuplicateMonster(slot, monster)}
							onRemove={monster => props.onRemoveMonster(slot, monster)}
						/>
					))
				}
			</div>
		</div>
	);
};

interface MonsterSlotProps {
	slot: EncounterSlot;
	encounter?: Encounter;
	sourcebooks: Sourcebook[];
	onSelectMonster: (monster: Monster, monsterGroupID: string) => void;
	onSelectMinionSlot: (slot: EncounterSlot) => void;
	onSetDefeated: (monster: Monster, value: boolean) => void;
	onSetHidden: (monster: Monster, value: boolean) => void;
	// Whether a monster has taken their triggered action this round (leave it out where there's no running encounter)
	onSetReactionUsed?: (id: string, value: boolean) => void;
	// Adds a fresh copy of the monster to its slot (leave it out where the slot has its own way to add monsters)
	onDuplicate?: (monster: Monster) => void;
	onRemove: (monster: Monster) => void;
}

export const MonsterSlot = (props: MonsterSlotProps) => {
	const [ setRef, size ] = useDimensions();

	const showStamina = size.width >= (widthBase + widthStaminaColumn);
	const showCharacteristics = size.width >= (widthBase + widthStaminaColumn + widthCharacteristicsColumn);
	const showStats = size.width >= (widthBase + widthStaminaColumn + widthCharacteristicsColumn + widthStatsColumn);

	const isMinionSlot = props.slot.monsters.every(m => m.role.organization === MonsterOrganizationType.Minion);
	const [ showMonsters, setShowMonsters ] = useState<boolean>(!isMinionSlot);

	// A defeat is seen to land: like the Stamina figure, it waits while something covers the list
	const slotDefeated = useHeldValue(props.slot.state.defeated);
	const defeatedIDs = useHeldValue(props.slot.monsters.filter(m => props.slot.state.defeated || m.state.defeated).map(m => m.id).join(' ')).split(' ');
	// How many minions the squad's Stamina leaves standing, or fewer if more have been marked as defeated
	const minionsLeft = useHeldValue(props.slot.state.defeated ? 0 : Math.min(props.slot.monsters.filter(m => !m.state.defeated).length, MonsterLogic.getExpectedMinionCount(props.slot)));

	const monsterGroup = SourcebookLogic.getMonsterGroup(props.sourcebooks, props.slot.monsterID);
	const allItems = SourcebookLogic.getItems(props.sourcebooks);
	const itemTags = props.slot.customization.itemIDs
		.map(id => allItems.find(i => i.id === id))
		.filter(i => !!i)
		.map(i => <Tag key={`item-${i.id}`} variant='outlined' icon={<GiftOutlined />}>{i.name}</Tag>);

	const getMinionCountMessage = () => {
		if (!isMinionSlot) {
			return null;
		}

		const minionsExpected = MonsterLogic.getExpectedMinionCount(props.slot);
		const minionsAlive = props.slot.monsters.filter(m => !m.state.defeated).length;

		if (minionsAlive !== minionsExpected) {
			return (
				<Alert
					type='warning'
					showIcon={true}
					title={`There should be ${minionsExpected} active minions, not ${minionsAlive}.`}
				/>
			);
		}

		return null;
	};

	const getMinionCaptainTag = () => {
		if (!isMinionSlot) {
			return null;
		}

		if (!props.encounter) {
			return null;
		}

		if (props.slot.state.captainID) {
			const captain = props.encounter.groups
				.flatMap(g => g.slots)
				.flatMap(s => s.monsters)
				.find(m => m.id === props.slot.state.captainID);
			if (captain) {
				return (
					<Tag variant='outlined'>
						Captain: {captain.name}
					</Tag>
				);
			}
		}

		return (
			<Tag variant='outlined'>No captain</Tag>
		);
	};

	return (
		<div key={props.slot.id} className='encounter-slot' ref={setRef}>
			{
				isMinionSlot ?
					<Flex key='minions' align='center' gap={5}>
						<div
							style={{ flex: '1 1 0' }}
							className={slotDefeated ? 'encounter-slot-row minion defeated' : 'encounter-slot-row minion'}
							onClick={() => props.onSelectMinionSlot(props.slot)}
						>
							<RemoteMark id={props.slot.id} />
							<div className='name-column'>
								<b>Minions</b>
								<span className='minion-pips' aria-hidden={true}>
									{props.slot.monsters.map((_m, n) => <span key={n} className={n < minionsLeft ? 'minion-pip' : 'minion-pip lost'} />)}
								</span>
							</div>
							{
								showStamina ?
									<div className='stamina-column'>
										<StaminaFigure max={MonsterLogic.getMinionSquadStamina(props.slot)} damage={props.slot.state.staminaDamage} temp={props.slot.state.staminaTemp} />
										<HeartFilled style={{ color: 'rgb(200, 0, 0)' }} />
									</div>
									: null
							}
							{
								showCharacteristics ?
									<div className='characteristics-column'>
										<div className='characteristics-column-item'>
											<div>M</div>
											<div>{MonsterLogic.getCharacteristic(props.slot.monsters[0], Characteristic.Might)}</div>
										</div>
										<div className='characteristics-column-item'>
											<div>A</div>
											<div>{MonsterLogic.getCharacteristic(props.slot.monsters[0], Characteristic.Agility)}</div>
										</div>
										<div className='characteristics-column-item'>
											<div>R</div>
											<div>{MonsterLogic.getCharacteristic(props.slot.monsters[0], Characteristic.Reason)}</div>
										</div>
										<div className='characteristics-column-item'>
											<div>I</div>
											<div>{MonsterLogic.getCharacteristic(props.slot.monsters[0], Characteristic.Intuition)}</div>
										</div>
										<div className='characteristics-column-item'>
											<div>P</div>
											<div>{MonsterLogic.getCharacteristic(props.slot.monsters[0], Characteristic.Presence)}</div>
										</div>
									</div>
									: null
							}
							{
								showStats ?
									<div className='stats-column'>
										<div className='stats-column-item'>
											<div>Spd</div>
											<div>{MonsterLogic.getSpeed(props.slot.monsters[0]).value}</div>
										</div>
										<div className='stats-column-item'>
											<div>Stab</div>
											<div>{props.slot.monsters[0].stability}</div>
										</div>
										<div className='stats-column-item'>
											<div>FS</div>
											<div>{props.slot.monsters[0].freeStrikeDamage}</div>
										</div>
									</div>
									: null
							}
							<div className='conditions-column'>
								<Flex gap={3}>
									{getMinionCaptainTag()}
									{itemTags}
									<ConditionTags conditions={props.slot.state.conditions} />
								</Flex>
							</div>
						</div>
						<Button
							type='text'
							icon={showMonsters ? <DownOutlined rotate={180} /> : <DownOutlined />}
							onClick={e => {
								e.stopPropagation();
								setShowMonsters(!showMonsters);
							}}
						/>
					</Flex>
					: null
			}
			{
				isMinionSlot ? getMinionCountMessage() : null
			}
			{
				showMonsters ?
					props.slot.monsters.map(monster => (
						<Flex key={monster.id} align='center' gap={5}>
							<div
								style={{ flex: '1 1 0' }}
								className={defeatedIDs.includes(monster.id) ? 'encounter-slot-row defeated' : 'encounter-slot-row'}
								onClick={() => props.onSelectMonster(monster, monsterGroup ? monsterGroup.id : '')}
							>
								<RemoteMark id={monster.id} />
								<div className='name-column'>
									<MonsterInfo monster={monster} />
								</div>
								{
									showStamina ?
										isMinionSlot ?
											<div className='stamina-column' />
											:
											<div className='stamina-column'>
												<StaminaFigure max={MonsterLogic.getStamina(monster)} damage={monster.state.staminaDamage} temp={monster.state.staminaTemp} />
												<HeartFilled style={{ color: 'rgb(200, 0, 0)' }} />
											</div>
										: null
								}
								{
									showCharacteristics ?
										<div className='characteristics-column'>
											<div className='characteristics-column-item'>
												<div>M</div>
												<div>{MonsterLogic.getCharacteristic(monster, Characteristic.Might)}</div>
											</div>
											<div className='characteristics-column-item'>
												<div>A</div>
												<div>{MonsterLogic.getCharacteristic(monster, Characteristic.Agility)}</div>
											</div>
											<div className='characteristics-column-item'>
												<div>R</div>
												<div>{MonsterLogic.getCharacteristic(monster, Characteristic.Reason)}</div>
											</div>
											<div className='characteristics-column-item'>
												<div>I</div>
												<div>{MonsterLogic.getCharacteristic(monster, Characteristic.Intuition)}</div>
											</div>
											<div className='characteristics-column-item'>
												<div>P</div>
												<div>{MonsterLogic.getCharacteristic(monster, Characteristic.Presence)}</div>
											</div>
										</div>
										: null
								}
								{
									showStats ?
										<div className='stats-column'>
											<div className='stats-column-item'>
												<div>Spd</div>
												<div>{MonsterLogic.getSpeed(monster).value}</div>
											</div>
											<div className='stats-column-item'>
												<div>Stab</div>
												<div>{monster.stability}</div>
											</div>
											<div className='stats-column-item'>
												<div>FS</div>
												<div>{props.slot.monsters[0].freeStrikeDamage}</div>
											</div>
										</div>
										: null
								}
								<div className='conditions-column'>
									<Flex gap={3}>
										{[ 'healthy', 'injured' ].includes(MonsterLogic.getCombatState(monster)) ? null : <Tag variant='outlined'>{Format.capitalize(MonsterLogic.getCombatState(monster))}</Tag>}
										{monster.state.hidden ? <Tag variant='outlined'>Hidden</Tag> : null}
										{monster.state.reactionUsed ? <Tag variant='outlined'>Reaction used</Tag> : null}
										{isMinionSlot ? null : itemTags}
										<ConditionTags conditions={monster.state.conditions} />
									</Flex>
								</div>
							</div>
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
											value={monster.state.defeated}
											onChange={value => props.onSetDefeated(monster, value)}
										/>
										<Toggle label='Hidden' value={monster.state.hidden} onChange={value => props.onSetHidden(monster, value)} />
										{
											props.onSetReactionUsed ?
												<Toggle label='Reaction used' value={monster.state.reactionUsed} onChange={value => props.onSetReactionUsed!(monster.id, value)} />
												: null
										}
										{
											props.onDuplicate ?
												<Button block={true} onClick={() => props.onDuplicate!(monster)}>Duplicate</Button>
												: null
										}
										<DangerButton mode='block' label={isMinionSlot ? 'Remove From Squad' : 'Remove'} onConfirm={() => props.onRemove(monster)} />
									</div>
								)}
							>
								<Button type='text' icon={<EllipsisOutlined />} />
							</Popover>
						</Flex>
					))
					: null
			}
		</div>
	);
};

interface EncounterGroupTerrainProps {
	terrain: Terrain;
	onSelect: (terrain: Terrain) => void;
	onDuplicate: (terrain: Terrain) => void;
	onDelete: (terrain: Terrain) => void;
}

export const EncounterGroupTerrain = (props: EncounterGroupTerrainProps) => {
	return (
		<div className='encounter-group'>
			<div className='group-column terrain'>
				<Flex align='center' justify='space-between'>
					<div className='group-name'>
						Terrain
					</div>
					<Popover
						trigger='click'
						content={(
							<div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
								<Button block={true} onClick={() => props.onDuplicate(props.terrain)}>Duplicate</Button>
								<DangerButton onConfirm={() => props.onDelete(props.terrain)} />
							</div>
						)}
					>
						<Button type='text' icon={<EllipsisOutlined />} />
					</Popover>
				</Flex>
			</div>
			<div className='encounter-slots terrain'>
				<div className='encounter-slot'>
					<div className='encounter-slot-row' onClick={() => props.onSelect(props.terrain)}>
						<div className='name-column'>
							<TerrainInfo terrain={props.terrain} />
						</div>
						<div className='stamina-column'>
							{TerrainLogic.getStaminaValue(props.terrain)}
							<HeartFilled style={{ color: 'rgb(200, 0, 0)' }} />
						</div>
						<div className='conditions-column'>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
};
