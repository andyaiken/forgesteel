import { HeaderTag, HeaderText } from '@/components/controls/header-text/header-text';
import { MonsterInfo, TerrainInfo } from '@/components/panels/token/token';
import { Segmented, Space, Tag } from 'antd';
import { useHeroes, useOptions } from '@/contexts/data-context';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { CreatureLogic } from '@/logic/creature-logic';
import { Empty } from '@/components/controls/empty/empty';
import { Encounter } from '@/models/encounter';
import { EncounterDifficultyLogic } from '@/logic/encounter-difficulty-logic';
import { EncounterDifficultyPanel } from '@/components/panels/encounter-difficulty/encounter-difficulty-panel';
import { EncounterLogic } from '@/logic/encounter-logic';
import { EncounterMuster } from '@/components/panels/encounter-muster/encounter-muster';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { FactionType } from '@/enums/faction-type';
import { FeaturePanel } from '@/components/panels/elements/feature-panel/feature-panel';
import { FeatureType } from '@/enums/feature-type';
import { Field } from '@/components/controls/field/field';
import { GroupColorDot } from '@/components/controls/group-color/group-color';
import { ItemPanel } from '@/components/panels/elements/item-panel/item-panel';
import { Markdown } from '@/components/controls/markdown/markdown';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterPanel } from '@/components/panels/elements/monster-panel/monster-panel';
import { OptionsLogic } from '@/logic/options-logic';
import { PanelMode } from '@/enums/panel-mode';
import { Pill } from '@/components/controls/pill/pill';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { SheetFormatter } from '@/logic/classic-sheet/sheet-formatter';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { SourcebookType } from '@/enums/sourcebook-type';
import { TerrainPanel } from '@/components/panels/elements/terrain-panel/terrain-panel';
import { useState } from 'react';

import './encounter-panel.scss';

interface Props {
	encounter: Encounter;
	sourcebooks: Sourcebook[];
	mode?: PanelMode;
	showTools?: (tool: string) => void;
}

export const EncounterPanel = (props: Props) => {
	const [ page, setPage ] = useState<string>('overview');
	const options = OptionsLogic.forEncounter(useOptions(), props.encounter);
	const heroes = useHeroes();

	const heroCount = OptionsLogic.getHeroCount(options, heroes);
	const difficulty = EncounterDifficultyLogic.assessForOptions(props.encounter, props.sourcebooks, options, heroes).difficulty;

	const carriedItems = EncounterLogic.getCarriedItems(props.encounter, props.sourcebooks);

	const tags: HeaderTag[] = [];
	if (props.sourcebooks.length > 0) {
		const sourcebook = SourcebookLogic.getEncounterSourcebook(props.sourcebooks, props.encounter);
		if (sourcebook && (sourcebook.type !== SourcebookType.Official)) {
			tags.push({ label: sourcebook.type, title: sourcebook.name });
		}
	}
	tags.push(difficulty);

	const getOverview = () => {
		return (
			<>
				<Markdown text={props.encounter.description} />
				<EncounterDifficultyPanel encounter={props.encounter} sourcebooks={props.sourcebooks} />
				{props.encounter.notes.map(note => <Field key={note.id} label={note.name} value={<Markdown text={note.description} useSpan={true} />} />)}
				{
					carriedItems.length > 0 ?
						<Field
							label='Treasure'
							value={carriedItems.map(entry => `${entry.item.name} (carried by ${entry.carriers.join(', ')})`).join('; ')}
						/>
						: null
				}
			</>
		);
	};

	const getEncounterGroups = () => {
		const groups = props.encounter.groups
			.filter(g => {
				const minHeroes = g.minHeroCount || heroCount;
				return heroCount >= minHeroes;
			})
			.filter(g => g.slots.length > 0);

		if ((groups.length === 0) && (props.encounter.terrain.length === 0)) {
			return (
				<Empty text='No monsters or terrain' />
			);
		}

		const allItems = SourcebookLogic.getItems(props.sourcebooks);

		return (
			<div className='encounter-groups'>
				{
					groups.map((group, n) => (
						<SelectablePanel key={group.id} style={{ paddingTop: '0' }}>
							<HeaderText tags={[ ...(group.faction === FactionType.Ally ? [ 'Ally' ] : []), ...(group.arrivesInRound ? [ `Arrives round ${group.arrivesInRound}` ] : []) ]}>
								<GroupColorDot color={group.color} />{group.name || (groups.length > 1 ? `Group ${n + 1}` : 'Monsters')}
							</HeaderText>
							<Space orientation='vertical'>
								{
									group.slots.map(slot => {
										const monster = EncounterLogic.getCustomizedMonster(slot.monsterID, slot.customization, props.sourcebooks);
										if (!monster) {
											return null;
										}

										const count = (slot.count * MonsterLogic.getRoleMultiplier(monster.role.organization)) + slot.customization.minionCountAdjustment;
										const items = slot.customization.itemIDs
											.map(id => allItems.find(i => i.id === id))
											.filter(i => !!i);

										return (
											<div key={slot.id}>
												<div className='encounter-slot'>
													<MonsterInfo monster={monster} />
													{count > 1 ? <Pill>x{count}</Pill> : null}
												</div>
												{
													items.length > 0 ?
														<div className='encounter-slot-items'>
															{items.map(i => <Tag key={i.id} variant='outlined'>Carries: {i.name}</Tag>)}
														</div>
														: null
												}
											</div>
										);
									})
								}
								{
									group.slots.length === 0 ?
										<Empty />
										: null
								}
							</Space>
						</SelectablePanel>
					))
				}
				{
					props.encounter.terrain.length > 0 ?
						<SelectablePanel key='terrain' style={{ paddingTop: '0' }}>
							<HeaderText>Terrain</HeaderText>
							<Space orientation='vertical'>
								{
									props.encounter.terrain.map(slot => {
										const terrain = SourcebookLogic.getTerrains(props.sourcebooks).find(t => t.id === slot.terrainID);
										if (!terrain) {
											return null;
										}

										return (
											<div key={slot.id} className='terrain-slot'>
												<TerrainInfo terrain={terrain} />
												{slot.count > 1 ? <Pill>x{slot.count}</Pill> : null}
											</div>
										);
									})
								}
							</Space>
						</SelectablePanel>
						: null
				}
				{groups.length > 0 ? <EncounterMuster encounter={props.encounter} sourcebooks={props.sourcebooks} /> : null}
			</div>
		);
	};

	const getStatBlocks = () => {
		const monsterData = EncounterLogic.getMonsterData(props.encounter);
		if ((monsterData.length === 0) && (props.encounter.terrain.length === 0)) {
			return null;
		}

		return (
			<>
				<div className='encounter-stat-blocks'>
					{
						monsterData.map(data => {
							const monster = EncounterLogic.getCustomizedMonster(data.monsterID, data.customization, props.sourcebooks);
							const monsterGroup = SourcebookLogic.getMonsterGroup(props.sourcebooks, data.monsterID);
							if (monster && monsterGroup) {
								return (
									<MonsterPanel
										key={monster.id}
										monster={monster}
										monsterGroup={monsterGroup}
										sourcebooks={props.sourcebooks}
										mode={PanelMode.Full}
									/>
								);
							}

							return null;
						})
					}
					{
						props.encounter.terrain.map(slot => {
							const terrain = SourcebookLogic.getTerrains(props.sourcebooks).find(t => t.id === slot.terrainID);
							if (terrain) {
								return (
									<TerrainPanel
										key={terrain.id}
										terrain={terrain}
										upgradeIDs={slot.upgradeIDs}
										sourcebooks={props.sourcebooks}
										mode={PanelMode.Full}
									/>
								);
							}
							return null;
						})
					}
				</div>
			</>
		);
	};

	const getTreasure = () => {
		if (carriedItems.length === 0) {
			return (
				<Empty text='No monsters are carrying items' />
			);
		}

		return (
			<div className='encounter-treasure'>
				{
					carriedItems.map(entry => (
						<SelectablePanel key={entry.item.id}>
							<ItemPanel
								item={entry.item}
								sourcebooks={props.sourcebooks}
								mode={PanelMode.Full}
							/>
							<Field label='Carried by' value={entry.carriers.join(', ')} />
						</SelectablePanel>
					))
				}
			</div>
		);
	};

	const getMalice = () => {
		const monsterGroups = EncounterLogic.getMonsterGroups(props.encounter, props.sourcebooks);
		if (monsterGroups.length === 0) {
			return null;
		}

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				{
					monsterGroups.map(group => {
						let maxEchelon = 1;
						props.encounter.groups.forEach(g => {
							g.slots.forEach(s => {
								const monster = group.monsters.find(m => m.id === s.monsterID);
								if (monster) {
									const echelon = CreatureLogic.getEchelon(monster.level);
									maxEchelon = Math.max(maxEchelon, echelon);
								}
							});
						});

						const malice = group.malice
							.filter(m => {
								let echelon = 1;
								switch (m.type) {
									case FeatureType.Malice:
									case FeatureType.MaliceAbility:
										echelon = m.data.echelon;
										break;
								}
								return echelon <= maxEchelon;
							})
							.filter(m => !props.encounter.hiddenMaliceFeatures.includes(m.id));
						if (malice.length === 0) {
							return null;
						}

						return (
							<div key={group.id}>
								<HeaderText level={1}>{group.name} Malice</HeaderText>
								<div className='encounter-malice'>
									{
										malice
											.map(m => {
												let cost = undefined;
												switch (m.type) {
													case FeatureType.Malice:
														cost = m.data.cost;
														break;
													case FeatureType.MaliceAbility:
														cost = m.data.ability.cost;
														break;
												}
												return (
													<SelectablePanel key={m.id}>
														<FeaturePanel
															feature={m}
															mode={PanelMode.Full}
															cost={cost}
															repeatable={m.type === FeatureType.Malice ? m.data.repeatable : undefined}
														/>
													</SelectablePanel>
												);
											})
									}
								</div>
							</div>
						);
					})
				}
			</Space>
		);
	};

	const getContent = () => {
		let content = null;
		switch (page) {
			case 'overview':
				content = getOverview();
				break;
			case 'groups':
				content = getEncounterGroups();
				break;
			case 'statblocks':
				content = getStatBlocks();
				break;
			case 'treasure':
				content = getTreasure();
				break;
			case 'malice':
				content = getMalice();
				break;
		}

		return (
			<>
				<Segmented
					style={{ marginBottom: '20px' }}
					block={true}
					options={[
						{ value: 'overview', label: 'Overview' },
						{ value: 'groups', label: 'Groups' },
						{ value: 'statblocks', label: 'Stat Blocks' },
						...(carriedItems.length > 0 ? [ { value: 'treasure', label: 'Treasure' } ] : []),
						{ value: 'malice', label: 'Malice' }
					]}
					value={page}
					onChange={setPage}
				/>
				{content}
			</>
		);
	};

	if (props.mode !== PanelMode.Full) {
		return (
			<div className='encounter-panel compact'>
				<HeaderText
					level={1}
					tags={tags}
				>
					{props.encounter.name || 'Unnamed Encounter'}
				</HeaderText>
				<Markdown text={props.encounter.description} />
			</div>
		);
	}

	return (
		<ErrorBoundary>
			<div className='encounter-panel' id={SheetFormatter.getPageId('encounter', props.encounter.id)}>
				<HeaderText
					level={1}
					tags={tags}
					extra={
						props.showTools ?
							<ButtonGroup
								buttons={[
									{ type: 'button', label: 'Minis', onClick: () => props.showTools!('minis') }
								]}
							/>
							: null
					}
				>
					{props.encounter.name || 'Unnamed Encounter'}
				</HeaderText>
				{getContent()}
			</div>
		</ErrorBoundary>
	);
};
