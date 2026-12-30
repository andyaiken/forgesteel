import { Alert, Button, Divider, Flex, Space } from 'antd';
import { ConditionEndType, ConditionType } from '@/enums/condition-type';
import { Encounter, EncounterGroup } from '@/models/encounter';
import { HeroInfo, MonsterInfo } from '@/components/panels/token/token';
import { useContext, useEffect, useRef, useState } from 'react';
import { Condition } from '@/models/condition';
import { ConditionLogic } from '@/logic/condition-logic';
import { DiceThrow } from '@/components/panels/dice-throw/dice-throw';
import { DieResult } from '@/models/die-result';
import { DieType } from '@/enums/die-type';
import { EncounterLogic } from '@/logic/encounter-logic';
import { FactionType } from '@/enums/faction-type';
import { FailedSaves } from '@/components/panels/condition-tags/condition-tags';
import { Field } from '@/components/controls/field/field';
import { Format } from '@/utils/format';
import { GroupColorDot } from '@/components/controls/group-color/group-color';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { Markdown } from '@/components/controls/markdown/markdown';
import { Modal } from '@/components/modals/modal/modal';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { PlayerHostContext } from '@/hooks/use-player-host';
import { Random } from '@/utils/random';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { Utils } from '@/utils/utils';
import { useChangeCount } from '@/hooks/use-change-count';
import { useOptions } from '@/contexts/data-context';

import './encounter-turn-modal.scss';

interface Props {
	encounter: Encounter;
	updateEncounter: (encounter: Encounter) => void;
	onClose: () => void;
}

export const EncounterTurnModal = (props: Props) => {
	const [ encounter, setEncounter ] = useState<Encounter>(Utils.copy(props.encounter));
	// Hosting players: the director can ask them to roll initiative
	const host = useContext(PlayerHostContext);
	const canAskForInitiative = !!host && !!host.code && (host.players.length > 0);
	// Initiative has just been won, here or by a player's roll: whoever could start the fight lights up
	const initiativeChanges = useChangeCount(encounter.initiative);
	const [ askedForInitiative, setAskedForInitiative ] = useState(false);
	// The conditions whose save, rolled here, has been counted as failed
	const failedSavesRef = useRef(new Set<string>());

	// The encounter can change while this is open (such as when a player rolls initiative)
	useEffect(() => {
		if (JSON.stringify(props.encounter) !== JSON.stringify(encounter)) {
			setEncounter(Utils.copy(props.encounter));
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ props.encounter ]);

	const getConditions = (id: string, name: string, conditions: Condition[]) => {
		const removeCondition = (conditionID: string) => {
			const copy = Utils.copy(encounter);
			copy.groups.flatMap(g => g.slots).forEach(s => {
				s.state.conditions = s.state.conditions.filter(c => c.id !== conditionID);
			});
			copy.groups.flatMap(g => g.slots).flatMap(s => s.monsters).forEach(m => {
				m.state.conditions = m.state.conditions.filter(c => c.id !== conditionID);
			});
			copy.heroes.forEach(h => {
				h.state.conditions = h.state.conditions.filter(c => c.id !== conditionID);
			});
			setEncounter(copy);
			props.updateEncounter(copy);
		};

		if (conditions.length > 0) {
			return (
				<div key={id}>
					<HeaderText>{name}: Conditions</HeaderText>
					{
						conditions.map(c => (
							<div key={c.id}>
								<Flex key={c.id} align='center' justify='space-between' gap={10}>
									<Field label={ConditionLogic.getName(c)} value={c.ends} />
									<Button
										type={c.ends === ConditionEndType.EndOfTurn ? 'primary' : 'default'}
										onClick={() => removeCondition(c.id)}
									>
										Remove
									</Button>
								</Flex>
								{(c.type === ConditionType.Custom) && ConditionLogic.getText(c) ? <Markdown text={ConditionLogic.getText(c)} /> : null}
								{
									c.ends === ConditionEndType.SaveEnds ?
										<SimpleRollPanel
											label='Save Ends'
											text1to5='With this roll, typically the condition would **persist**.'
											text6to0='With this roll, typically the condition would **end**.'
											onRoll={value => {
												// A failed save shows on the condition's tag in the list. With dice on the table it can be rolled again:
												// it's the roll that stands that counts, and it counts once
												const failed = value <= 5;
												const counted = failedSavesRef.current.has(c.id);
												if (failed && !counted) {
													failedSavesRef.current.add(c.id);
													FailedSaves.add(c.id);
												} else if (!failed && counted) {
													failedSavesRef.current.delete(c.id);
													FailedSaves.remove(c.id);
												}
											}}
										/>
										: null
								}
							</div>
						))
					}
				</div>
			);
		}

		return null;
	};

	const getContent = () => {
		const content = [];

		const startRound = (combatantID: string | null) => {
			const copy = Utils.copy(encounter);

			copy.malice += EncounterLogic.getMaliceGained(copy);
			// Which also starts the heroes' fight (in round 1), or frees up their per-round gains
			EncounterLogic.setRound(copy, copy.round + 1);
			copy.groups.forEach(g => g.encounterState = 'ready');
			copy.heroes.forEach(h => h.state.encounterState = 'ready');
			if (combatantID) {
				EncounterLogic.startTurn(copy, combatantID);
			}
			copy.additionalTurnsTaken = [];

			setEncounter(copy);
			props.updateEncounter(copy);

			if (combatantID) {
				props.onClose();
			}
		};

		// Everyone becomes ready again, so the next step is choosing who starts the new round
		const endRound = () => {
			const copy = Utils.copy(encounter);

			copy.groups.forEach(g => {
				g.encounterState = 'ready';
			});
			copy.heroes.forEach(h => h.state.encounterState = 'ready');

			setEncounter(copy);
			props.updateEncounter(copy);
		};

		const endTurnAndStartNext = (currentID: string, nextID: string) => {
			const copy = Utils.copy(encounter);

			copy.groups
				.filter(g => g.id === currentID)
				.forEach(g => {
					const isSolo = g.slots.some(slot => slot.monsters.some(m => m.role.organization === MonsterOrganizationType.Solo));

					// Allow for multiple turns
					if (isSolo && !copy.additionalTurnsTaken.includes(g.id)) {
						g.encounterState = 'ready';
						copy.additionalTurnsTaken.push(g.id);
					} else {
						g.encounterState = 'finished';
					}
				});
			copy.heroes
				.filter(h => h.id === currentID)
				.forEach(h => h.state.encounterState = 'finished');
			EncounterLogic.startTurn(copy, nextID);

			setEncounter(copy);
			props.updateEncounter(copy);
			props.onClose();
		};

		// Shown at the end of every turn: once everyone has gone it is the only way on,
		// but before then it lets the director skip whatever turns are left
		const getEndRoundButton = (othersRemain: boolean) => {
			if (!othersRemain) {
				return (
					<Button block={true} onClick={endRound}>
						Next Round
					</Button>
				);
			}

			return (
				<>
					<Divider size='small' />
					<Button block={true} className='tall-button' onClick={endRound}>
						<div>
							<div>End Round</div>
							<div className='subtext'>Skip the remaining turns this round</div>
						</div>
					</Button>
				</>
			);
		};

		const getGroupButton = (group: EncounterGroup, onClick: () => void) => {
			return (
				<SelectablePanel key={group.id} onSelect={onClick}>
					<HeaderText tags={group.faction === FactionType.Ally ? [ 'Ally' ] : []} style={{ marginTop: '0' }}>
						<GroupColorDot color={group.color} />{group.name ? group.name : `Group ${encounter.groups.indexOf(group) + 1}`}
					</HeaderText>
					<Space orientation='vertical' style={{ width: '100%' }}>
						{
							group.slots
								.flatMap(s => s.monsters)
								.filter(m => !m.state.defeated)
								.map(m => (
									<MonsterInfo key={m.id} monster={m} />
								))
						}
					</Space>
				</SelectablePanel>
			);
		};

		const getHeroButton = (hero: Hero, onClick: () => void) => {
			return (
				<SelectablePanel key={hero.id} onSelect={onClick} style={{ paddingTop: '10px', paddingBottom: '10px' }}>
					<Space orientation='vertical' style={{ width: '100%' }}>
						<HeroInfo hero={hero} />
						{
							hero.state.controlledSlots
								.flatMap(s => s.monsters)
								.filter(m => !m.state.defeated)
								.map(m => (
									<MonsterInfo key={m.id} monster={m} />
								))
						}
					</Space>
				</SelectablePanel>
			);
		};

		// Reinforcements that haven't arrived yet don't take turns
		const inFight = encounter.groups.filter(g => !EncounterLogic.isGroupDefeated(g) && !EncounterLogic.isGroupPending(g, encounter));
		const activeEnemyGroups = inFight.filter(g => g.faction === FactionType.Enemy);
		const activeAllyGroups = inFight.filter(g => g.faction === FactionType.Ally);
		const arrivingNextRound = encounter.groups.filter(g => (g.slots.length > 0) && (g.arrivesInRound === encounter.round + 1));
		const activeHeroes = encounter.heroes.filter(h => !h.state.defeated);

		if (!encounter.initiative) {
			const setEncounterInitiative = (value: 'monsters' | 'heroes') => {
				const copy = Utils.copy(encounter);

				copy.initiative = value;
				copy.groups.forEach(g => g.encounterState = 'ready');
				copy.heroes.forEach(h => h.state.encounterState = 'ready');

				setEncounter(copy);
				props.updateEncounter(copy);
			};

			content.push(
				<div key='initiative'>
					<HeaderText>Initiative</HeaderText>
					<div className='ds-text'>Which side will act first each round?</div>
					<Flex gap={10}>
						<Button block={true} onClick={() => setEncounterInitiative('monsters')}>Monsters</Button>
						<Button block={true} onClick={() => setEncounterInitiative('heroes')}>Heroes</Button>
					</Flex>
					<SimpleRollPanel
						label='Initiative'
						text1to5='With this roll, typically the **monsters** would go first.'
						text6to0='With this roll, typically the **heroes** would go first.'
					/>
					{
						canAskForInitiative ?
							(
								askedForInitiative ?
									<div className='ds-text dimmed-text'>Asked: anyone at the table can roll it in the chat, and it'll be set here.</div>
									:
									<Button
										block={true}
										onClick={() => {
											host!.requestInitiative(encounter.id);
											setAskedForInitiative(true);
										}}
									>
										Ask the players to roll
									</Button>
							)
							: null
					}
				</div>
			);
		} else {
			content.push(
				<div key='initiative'>
					<HeaderText>Initiative</HeaderText>
					<div className='ds-text'>
						{`${Format.capitalize(encounter.initiative || 'None')} will act first each round.`}
					</div>
				</div>
			);

			const allMonstersReady = activeEnemyGroups.every(g => g.encounterState === 'ready');
			const allFriendliesReady = activeAllyGroups.every(g => g.encounterState === 'ready') && activeHeroes.every(h => h.state.encounterState === 'ready');
			const allMonstersFinished = activeEnemyGroups.every(g => g.encounterState === 'finished');
			const allFriendliesFinished = activeAllyGroups.every(g => g.encounterState === 'finished') && activeHeroes.every(h => h.state.encounterState === 'finished');
			if ((allMonstersReady && allFriendliesReady) || (allMonstersFinished && allFriendliesFinished)) {
				content.push(
					<div key='start-round'>
						<HeaderText>Round {encounter.round + 1}</HeaderText>
						{
							arrivingNextRound.length > 0 ?
								<Alert
									type='warning'
									showIcon={true}
									style={{ marginBottom: '10px' }}
									title={`Reinforcements arrive this round: ${arrivingNextRound.map(g => g.name || `Group ${encounter.groups.indexOf(g) + 1}`).join(', ')}`}
								/>
								: null
						}
						<div className='ds-text'>
							Select a {encounter.initiative === 'monsters' ? 'monster group' : 'hero or ally'} to start the round and gain <b>{EncounterLogic.getMaliceGained(encounter)} malice</b>.
						</div>
						<Space orientation='vertical' style={{ width: '100%' }} className={(initiativeChanges > 0) && (encounter.round === 0) ? 'acts-first-list' : undefined}>
							{
								encounter.initiative === 'monsters' ?
									[ ...activeEnemyGroups, ...arrivingNextRound.filter(g => g.faction === FactionType.Enemy) ]
										.filter(g => g.encounterState === 'ready')
										.map(g => getGroupButton(g, () => startRound(g.id)))
									:
									[
										...[ ...activeAllyGroups, ...arrivingNextRound.filter(g => g.faction === FactionType.Ally) ]
											.filter(g => g.encounterState === 'ready')
											.map(g => getGroupButton(g, () => startRound(g.id))),
										...activeHeroes
											.filter(h => h.state.encounterState === 'ready')
											.map(h => getHeroButton(h, () => startRound(h.id)))
									]
							}
						</Space>
					</div>
				);
			} else {
				const noCurrentMonsters = activeEnemyGroups.every(g => g.encounterState !== 'current');
				const noCurrentFriendlies = activeAllyGroups.every(g => g.encounterState !== 'current') && activeHeroes.every(h => h.state.encounterState !== 'current');
				if (noCurrentMonsters && noCurrentFriendlies) {
					const selectGroup = (groupID: string) => {
						const copy = Utils.copy(encounter);
						const group = copy.groups.find(g => g.id === groupID);
						if (group) {
							EncounterLogic.startTurn(copy, groupID);
							setEncounter(copy);
							props.updateEncounter(copy);
							props.onClose();
						}
					};

					const selectHero = (heroID: string) => {
						const copy = Utils.copy(encounter);
						const hero = copy.heroes.find(h => h.id === heroID);
						if (hero) {
							EncounterLogic.startTurn(copy, heroID);
							setEncounter(copy);
							props.updateEncounter(copy);
							props.onClose();
						}
					};

					content.push(
						<Space key='select-group' orientation='vertical' style={{ width: '100%' }}>
							<HeaderText>Select a Group</HeaderText>
							{
								activeEnemyGroups
									.filter(g => g.encounterState === 'ready')
									.map(g => getGroupButton(g, () => selectGroup(g.id)))
							}
						</Space>
					);

					content.push(
						<Space key='select-hero' orientation='vertical' style={{ width: '100%' }}>
							<HeaderText>Select a Hero or Ally</HeaderText>
							{
								[
									...activeAllyGroups
										.filter(g => g.encounterState === 'ready')
										.map(g => getGroupButton(g, () => selectGroup(g.id))),
									...activeHeroes
										.filter(h => h.state.encounterState === 'ready')
										.map(h => getHeroButton(h, () => selectHero(h.id)))
								]
							}
						</Space>
					);

					content.push(
						<div key='end-round'>
							{getEndRoundButton(true)}
						</div>
					);
				}
			}

			const groups = activeEnemyGroups.filter(g => g.encounterState === 'ready');
			const allies = activeAllyGroups.filter(g => g.encounterState === 'ready');
			const heroes = activeHeroes.filter(h => h.state.encounterState === 'ready');

			encounter.groups
				.filter(g => g.encounterState === 'current')
				.forEach(group => {
					const groupButtons = groups.map(g => getGroupButton(g, () => endTurnAndStartNext(group.id, g.id)));
					const heroButtons = [
						...allies.map(g => getGroupButton(g, () => endTurnAndStartNext(group.id, g.id))),
						...heroes.map(h => getHeroButton(h, () => endTurnAndStartNext(group.id, h.id)))
					];

					content.push(
						<Space key={group.id} orientation='vertical' style={{ width: '100%' }}>
							{group.slots.map(s => getConditions(s.id, EncounterLogic.getSlotName(s), s.state.conditions))}
							{
								group.slots
									.flatMap(s => s.monsters)
									.map(m => getConditions(m.id, m.name, m.state.conditions))
							}
							<HeaderText>{EncounterLogic.getGroupName(group, encounter)}: End Turn</HeaderText>
							<div className='ds-text'>
								{
									(groups.length > 0) || (allies.length > 0) || (heroes.length > 0) ?
										'Ready to finish this turn? Choose who\'s next.'
										:
										'Ready to finish this turn? That\'ll be the end of this round.'
								}
							</div>
							{
								heroButtons.length > 0 ?
									<>
										{heroButtons}
										<div className='ds-text'>Or choose a monster group:</div>
										{groupButtons}
									</>
									:
									groupButtons
							}
							{getEndRoundButton((groups.length > 0) || (allies.length > 0) || (heroes.length > 0))}
						</Space>
					);
				});

			encounter.heroes
				.filter(h => h.state.encounterState === 'current')
				.forEach(hero => {
					const groupButtons = groups.map(g => getGroupButton(g, () => endTurnAndStartNext(hero.id, g.id)));
					const heroButtons = [
						...allies.map(g => getGroupButton(g, () => endTurnAndStartNext(hero.id, g.id))),
						...heroes.map(h => getHeroButton(h, () => endTurnAndStartNext(hero.id, h.id)))
					];

					content.push(
						<Space key={hero.id} orientation='vertical' style={{ width: '100%' }}>
							{getConditions(hero.id, hero.name, hero.state.conditions)}
							<HeaderText>{hero.name}: End Turn</HeaderText>
							<div className='ds-text'>
								{
									(groups.length > 0) || (allies.length > 0) || (heroes.length > 0) ?
										'Ready to finish this turn? Choose who\'s next.'
										:
										'Ready to finish this turn? That\'ll be the end of this round.'
								}
							</div>
							{
								groups.length > 0 ?
									<>
										{groupButtons}
										<div className='ds-text'>Or choose a hero or ally:</div>
										{heroButtons}
									</>
									:
									heroButtons
							}
							{getEndRoundButton((groups.length > 0) || (allies.length > 0) || (heroes.length > 0))}
						</Space>
					);
				});
		}

		return content;
	};

	return (
		<Modal
			content={
				<div className='encounter-turn-modal'>
					<Space orientation='vertical' style={{ width: '100%' }}>
						{getContent()}
					</Space>
				</div>
			}
			onClose={props.onClose}
		/>
	);
};

interface SimpleRollPanelProps {
	label: string;
	text1to5: string;
	text6to0: string;
	// Told what was rolled, once it's known
	onRoll?: (value: number) => void;
}

const SimpleRollPanel = (props: SimpleRollPanelProps) => {
	const [ roll, setRoll ] = useState<number | null>(null);
	const [ dice, setDice ] = useState<DieResult[] | null>(null);
	const [ rolling, setRolling ] = useState<boolean>(false);
	const options = useOptions();

	const rollDie = () => {
		const value = Random.die(10);
		setRoll(value);

		if (options.show3DDice) {
			// The result is revealed once the die comes to rest
			setDice([ { type: DieType.D10, value: value } ]);
			setRolling(true);
		} else {
			props.onRoll?.(value);
		}
	};

	return (
		<div className='simple-roll-panel'>
			{
				roll === null ?
					<Button block={true} onClick={rollDie}>
						{props.label}: Roll 1d10
					</Button>
					: null
			}
			{
				dice ?
					<DiceThrow
						dice={dice}
						onSettled={values => {
							setRoll(values[0]);
							setRolling(false);
							props.onRoll?.(values[0]);
						}}
						onReroll={() => setRolling(true)}
					/>
					: null
			}
			{
				(roll !== null) && !rolling ?
					<Field
						label={roll}
						value={<Markdown text={roll <= 5 ? props.text1to5 : props.text6to0} useSpan={true} />}
					/>
					: null
			}
		</div>
	);
};
