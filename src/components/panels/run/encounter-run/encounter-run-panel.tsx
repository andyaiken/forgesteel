import { Alert, Button, Divider, Drawer, Flex, Space, Tabs } from 'antd';
import { CSSProperties, ReactNode, ViewTransition, addTransitionType, startTransition, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CountingHoldContext, CountingNumber } from '@/components/controls/counting-number/counting-number';
import { EditFilled, EditOutlined, InfoCircleOutlined, MenuFoldOutlined, MenuUnfoldOutlined, PlusOutlined, RedoOutlined, UndoOutlined, UsergroupAddOutlined } from '@ant-design/icons';
import { Encounter, EncounterGroup } from '@/models/encounter';
import { EncounterGroupHero, EncounterGroupMonster, EncounterGroupTerrain } from '@/components/panels/encounter-group/encounter-group-panel';
import { useHeroes, useOptions } from '@/contexts/data-context';
import { Ability } from '@/models/ability';
import { AbilityPanel } from '@/components/panels/elements/ability-panel/ability-panel';
import { AbilityUsage } from '@/enums/ability-usage';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { CaptainLogic } from '@/logic/captain-logic';
import { ChangeLogic } from '@/logic/change-logic';
import { Collections } from '@/utils/collections';
import { ConditionExtractionLogic } from '@/logic/condition-extraction-logic';
import { Element } from '@/models/element';
import { ElementEditPanel } from '../../edit/element-edit/element-edit-panel';
import { Empty } from '@/components/controls/empty/empty';
import { EncounterDifficultyPanel } from '@/components/panels/encounter-difficulty/encounter-difficulty-panel';
import { EncounterLogic } from '@/logic/encounter-logic';
import { EncounterObjectiveBar } from '@/components/panels/run/encounter-objective-bar/encounter-objective-bar';
import { EncounterObjectiveLogic } from '@/logic/encounter-objective-logic';
import { EncounterSlot } from '@/models/encounter';
import { EncounterTurnModal } from '@/components/modals/encounter-turn/encounter-turn-modal';
import { FactionType } from '@/enums/faction-type';
import { FactoryLogic } from '@/logic/factory-logic';
import { FailedSaves } from '@/components/panels/condition-tags/condition-tags';
import { FeaturePanel } from '@/components/panels/elements/feature-panel/feature-panel';
import { FeatureType } from '@/enums/feature-type';
import { Field } from '@/components/controls/field/field';
import { FightLogic } from '@/logic/fight-logic';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroSelectModal } from '@/components/modals/select/hero-select/hero-select-modal';
import { HeroVitalsModal } from '@/components/modals/hero-vitals/hero-vitals-modal';
import { ItemPanel } from '@/components/panels/elements/item-panel/item-panel';
import { MalicePanel } from '@/components/panels/malice/malice-panel';
import { Markdown } from '@/components/controls/markdown/markdown';
import { MinionSlotModal } from '@/components/modals/minion-slot/minion-slot-modal';
import { Monster } from '@/models/monster';
import { MonsterGroup } from '@/models/monster-group';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterModal } from '@/components/modals/monster/monster-modal';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { MonsterPanel } from '@/components/panels/elements/monster-panel/monster-panel';
import { MonsterSelectModal } from '@/components/modals/select/monster-select/monster-select-modal';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { PanelMode } from '@/enums/panel-mode';
import { RemoteChanges } from '@/logic/remote-changes';
import { ResourceTokens } from '@/components/controls/resource-tokens/resource-tokens';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { SessionLogic } from '@/logic/session-logic';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { StatsRow } from '@/components/panels/stats-row/stats-row';
import { Terrain } from '@/models/terrain';
import { TerrainModal } from '@/components/modals/terrain/terrain-modal';
import { Utils } from '@/utils/utils';
import { sendGain } from '@/components/controls/resource-tokens/resource-motes';
import { useChangeCount } from '@/hooks/use-change-count';
import { useIsSmall } from '@/hooks/use-is-small';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useMotion } from '@/hooks/use-motion';
import { useUndoHistory } from '@/hooks/use-undo-history';

import './encounter-run-panel.scss';

const TURN_SUBTEXT: Record<string, string> = {
	'No Heroes': 'To start, add your heroes',
	'Initiative': 'Click here to set initiative',
	'Start Turn': 'Click here to start a turn',
	'End Turn': 'Click here to finish this turn'
};

interface SelectedMonsterInfo {
	monster: Monster;
	monsterGroup?: MonsterGroup;
	isFriendly: boolean;
}

interface Props {
	encounter: Encounter;
	sourcebooks: Sourcebook[];
	onChange: (encounter: Encounter) => void;
	showTools?: (tool: string) => void;
	onFinish?: () => void;
	// For the director: how to use one of a hero's or monster's abilities on the map, if they have a mini on one (undefined if not)
	getAbilityUse?: (creature: Hero | Monster) => ((ability: Ability) => void) | undefined;
}

// Each combatant keeps one name across the sections, so a row leaving one section and arriving in another travels between them
const getTransitionName = (id: string) => `combatant-${id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

export const EncounterRunPanel = (props: Props) => {
	const isSmall = useIsSmall();
	const options = useOptions();
	const history = useUndoHistory<Encounter>(Utils.copy(props.encounter), props.onChange, {
		// Whoever an undo or a redo changed is marked, to show what it did
		onStep: (from, to) => {
			// (A turn that's still to come is only news the first time)
			RemoteChanges.mark(ChangeLogic.getEncounterChanges(from, to).filter(c => c.type !== 'extra turn'), 'undo');
			FightLogic.markStepped(to);
		}
	});
	const encounter = history.value;
	const updateEncounter = (value: Encounter) => {
		FightLogic.clearStepped(value);
		if (value.additionalTurnsTaken.length > encounter.additionalTurnsTaken.length) {
			RemoteChanges.mark(ChangeLogic.getEncounterChanges(encounter, value).filter(c => c.type === 'extra turn'), 'turn');
		}
		history.set(value);
		props.onChange(value);
	};
	// The encounter can also change from outside this panel (a connected player changing their hero); take those changes in
	const historyRef = useRef(history);
	historyRef.current = history;
	useEffect(() => {
		if (JSON.stringify(props.encounter) !== JSON.stringify(historyRef.current.value)) {
			FightLogic.clearStepped(props.encounter);
			historyRef.current.set(Utils.copy(props.encounter));
		}
	}, [ props.encounter ]);
	const heroes = useHeroes();
	// Using an ability on the map closes the drawer it was picked from
	const getAbilityUse = (creature: Hero | Monster, close: () => void) => {
		const use = props.getAbilityUse ? props.getAbilityUse(creature) : undefined;
		return use ?
			(ability: Ability) => {
				close();
				use(ability);
			}
			: undefined;
	};
	const [ tab, setTab ] = useState<string>('combatants');
	// The sidebar takes a fixed 400px, which squeezes the combatant list on a tablet, so it starts
	// hidden on narrower screens - until the director picks for themselves, which then sticks
	const isNarrow = useMediaQuery('(max-width: 1200px)');
	const [ sidebarChoice, setSidebarChoice ] = useState<boolean | null>(null);
	const showSidebar = sidebarChoice ?? !isNarrow;
	const [ addingHeroes, setAddingHeroes ] = useState<boolean>(false);
	const [ addingMonsters, setAddingMonsters ] = useState<boolean>(false);
	const [ selectingGroup, setSelectingGroup ] = useState<boolean>(false);
	const [ selectedMonster, setSelectedMonster ] = useState<SelectedMonsterInfo | null>(null);
	const [ selectedHero, setSelectedHero ] = useState<Hero | null>(null);
	const [ selectedTerrain, setSelectedTerrain ] = useState<Terrain | null>(null);
	const [ selectedMinionSlot, setSelectedMinionSlot ] = useState<EncounterSlot | null>(null);

	// Which section of the list each combatant is in. The list shows a copy of this that catches up in a React transition,
	// which is what makes a row travel from one section to another: whether the change was a click, an undo or a connected player's.
	const combatants = EncounterLogic.getCombatants(encounter);
	const placement = JSON.stringify(combatants.map(c => [ c.id, c.section ]));
	const round = encounter.round;
	// Everyone's conditions, and the saves against them that failed: a change to those is shown on a row's tags, where the row is
	const failedSaves = useSyncExternalStore(FailedSaves.subscribe, FailedSaves.getKey);
	const tags = [
		...encounter.heroes.map(h => h.state.conditions),
		...encounter.groups.flatMap(g => g.slots).flatMap(s => [ s.state.conditions, ...s.monsters.map(m => m.state.conditions) ])
	].flatMap(list => list.map(c => c.id)).join(' ') + failedSaves;
	const [ shown, setShown ] = useState({ placement: placement, round: round, tags: tags });
	// With the Motion option off there's nothing to wait for: the list shows where everyone is
	const motion = useMotion(options.motion);
	const moving = motion !== 'off';
	const shownSections = new Map(JSON.parse(moving ? shown.placement : placement) as [ string, string ][]);
	// Travelling rows are drawn above everything else, so they wait for a drawer that covers the list to close.
	// Most turns start and end in the turn drawer, so this is when the director is looking at the list again.
	const covered = addingHeroes || addingMonsters || selectingGroup || !!selectedMonster || !!selectedHero || !!selectedTerrain || !!selectedMinionSlot;
	// ... and for a moment longer, while the drawer slides away
	const [ lingering, setLingering ] = useState(false);
	if (covered && !lingering) {
		setLingering(true);
	}
	const held = moving && (covered || lingering);
	useEffect(() => {
		if (covered || !lingering) {
			return;
		}
		const timer = setTimeout(() => setLingering(false), 300);
		return () => clearTimeout(timer);
	}, [ covered, lingering ]);
	useEffect(() => {
		if (held) {
			return;
		}
		if ((placement === shown.placement) && (round === shown.round)) {
			if (tags !== shown.tags) {
				// Nobody's moving: the tags have shown their change where they are
				setShown({ ...shown, tags: tags });
			}
			return;
		}
		// Let a defeat show on the row for a moment before the row leaves; and a condition that ended, or a save that failed.
		// (A row that moves to another section is drawn afresh there, and what its tags were doing is lost)
		const before = new Map(JSON.parse(shown.placement) as [ string, string ][]);
		const defeat = (JSON.parse(placement) as [ string, string ][]).some(([ id, section ]) => (section === 'defeated') && before.has(id) && (before.get(id) !== 'defeated'));
		const timer = setTimeout(() => {
			if (!moving) {
				setShown({ placement: placement, round: round, tags: tags });
				return;
			}
			startTransition(() => {
				// Going back to Ready To Act one after another is a flourish
				if ((round > shown.round) && (motion === 'full')) {
					addTransitionType('round-turn');
				}
				setShown({ placement: placement, round: round, tags: tags });
			});
		}, (moving && (defeat || (tags !== shown.tags))) ? 450 : 0);
		return () => clearTimeout(timer);
	}, [ placement, round, tags, shown, held, moving, motion ]);

	// Malice gained as a round starts goes to its counter a part at a time, saying what each is for; the counter goes up as each lands.
	// Like the rows, that waits for the turn drawer to close
	const roundRef = useRef<HTMLDivElement>(null);
	const maliceRef = useRef<HTMLDivElement>(null);
	const nextGain = EncounterLogic.getMaliceGainedParts(encounter);
	const gainKey = `${encounter.id} ${encounter.round} ${encounter.malice} ${JSON.stringify(nextGain)}`;
	const [ maliceSeen, setMaliceSeen ] = useState({ key: gainKey, id: encounter.id, round: encounter.round, malice: encounter.malice, next: nextGain });
	const [ maliceArriving, setMaliceArriving ] = useState<{ label: string, value: number }[]>([]);
	const [ maliceFlying, setMaliceFlying ] = useState(0);
	if (maliceSeen.key !== gainKey) {
		const gained = Collections.sum(maliceSeen.next, part => part.value);
		const roundStarted = moving && (encounter.id === maliceSeen.id) && (encounter.round === maliceSeen.round + 1) && (gained > 0) && (encounter.malice - maliceSeen.malice === gained);
		setMaliceSeen({ key: gainKey, id: encounter.id, round: encounter.round, malice: encounter.malice, next: nextGain });
		if (roundStarted) {
			setMaliceArriving([ ...maliceArriving, ...maliceSeen.next ]);
		} else if ((encounter.id !== maliceSeen.id) || (encounter.round !== maliceSeen.round)) {
			// Anything else that moves the round (an undo, or another encounter) ends what was arriving: the counter shows what there is.
			// (Malice spent meanwhile doesn't: what was gained still arrives)
			setMaliceArriving([]);
		}
	}
	useEffect(() => {
		if (held || (maliceArriving.length === 0)) {
			return;
		}
		const part = maliceArriving[0];
		const timer = setTimeout(() => {
			const wait = sendGain(roundRef.current, maliceRef.current, `+${part.value} ${part.label}`, part.value, 'malice');
			setMaliceArriving(list => list.slice(1));
			if (wait > 0) {
				// It's on its way: the counter has it when it lands, whatever happens here meanwhile
				setMaliceFlying(value => value + part.value);
				window.setTimeout(() => setMaliceFlying(value => value - part.value), wait);
			}
		}, 260);
		return () => clearTimeout(timer);
	}, [ held, maliceArriving ]);
	// The round number turns over as a round starts: when the turn drawer has gone, like the rest
	const [ roundShown, setRoundShown ] = useState(encounter.round);
	if (!held && (roundShown !== encounter.round)) {
		setRoundShown(encounter.round);
	}
	const roundTurns = useChangeCount(roundShown);

	// What the turn button says: it hands over to its new label once the turn drawer has gone
	const getTurnLabel = () => {
		if (encounter.heroes.length === 0) {
			return 'No Heroes';
		}
		if (!encounter.initiative) {
			return 'Initiative';
		}
		if (encounter.groups.every(g => g.encounterState !== 'current') && encounter.heroes.every(h => h.state.encounterState !== 'current')) {
			return 'Start Turn';
		}
		return 'End Turn';
	};
	const turnLabelNow = getTurnLabel();
	const [ turnLabel, setTurnLabel ] = useState(turnLabelNow);
	if (!held && (turnLabel !== turnLabelNow)) {
		setTurnLabel(turnLabelNow);
	}
	const turnLabelChanges = useChangeCount(turnLabel);

	// Whoever has won: the notice unfolds from the turn button, if the encounter wasn't already won when it was opened
	const victoryNow = EncounterLogic.getEncounterVictory(encounter);
	const [ victory, setVictory ] = useState(victoryNow);
	if (!held && (victory !== victoryNow) && (!victoryNow || !moving)) {
		setVictory(victoryNow);
	}
	useEffect(() => {
		if (held || !victoryNow || (victory === victoryNow)) {
			return;
		}
		// The last defeat is seen first: it shows on the row, and the row leaves
		const timer = setTimeout(() => setVictory(victoryNow), 900);
		return () => clearTimeout(timer);
	}, [ held, victory, victoryNow ]);
	const victoryChanges = useChangeCount(victory);

	// The side that has just won initiative lights up, one after another; but not if a turn has started by the time the list can be seen
	const initiative = encounter.initiative ?? null;
	const [ initiativeSeen, setInitiativeSeen ] = useState(initiative);
	const [ actsFirst, setActsFirst ] = useState<'heroes' | 'monsters' | null>(null);
	if (!held && (initiativeSeen !== initiative)) {
		const waiting = combatants.every(c => c.section !== 'current');
		setInitiativeSeen(initiative);
		setActsFirst(!initiativeSeen && waiting && !FightLogic.isStepped(encounter) ? initiative : null);
	}
	useEffect(() => {
		if (!actsFirst) {
			return;
		}
		const timer = setTimeout(() => setActsFirst(null), 2000);
		return () => clearTimeout(timer);
	}, [ actsFirst ]);
	const isActingFirst = (c: { type: 'group' | 'hero', id: string }) => {
		const enemy = (c.type === 'group') && (encounter.groups.find(g => g.id === c.id)?.faction === FactionType.Enemy);
		return !!actsFirst && (enemy === (actsFirst === 'monsters'));
	};
	const maliceShown = Math.max(encounter.malice - Collections.sum(maliceArriving, part => part.value) - maliceFlying, 0);

	const getEncounterConditions = () => {
		return ConditionExtractionLogic.getConditionsForEncounter(encounter, props.sourcebooks);
	};

	const setRound = (value: number) => {
		const copy = Utils.copy(encounter);
		EncounterLogic.setRound(copy, value);
		updateEncounter(copy);
	};

	const setMalice = (value: number) => {
		const copy = Utils.copy(encounter);
		copy.malice = value;
		updateEncounter(copy);
	};

	const nextTurn = () => {
		setSelectingGroup(true);
	};

	const addHeroes = (heroes: Hero[]) => {
		const copy = Utils.copy(encounter);
		heroes.forEach(h => EncounterLogic.addHero(copy, h));
		updateEncounter(copy);
	};

	const addSlot = (monster: Monster) => {
		const slot = FactoryLogic.createEncounterSlot(monster.id);
		slot.count = MonsterLogic.getRoleMultiplier(monster.role.organization);

		while (slot.monsters.length < slot.count) {
			const monsterCopy = Utils.copy(monster);
			monsterCopy.id = Utils.guid();
			slot.monsters.push(monsterCopy);
		}

		const group = FactoryLogic.createEncounterGroup();
		group.slots.push(slot);

		const copy = Utils.copy(encounter);
		copy.groups.push(group);

		updateEncounter(copy);
	};

	const getRescaleNotice = () => {
		const suggestion = SessionLogic.getRescaleSuggestion(encounter, props.sourcebooks, options, heroes);
		if (!suggestion) {
			return null;
		}

		const describeParty = (party: { count: number, level: number }) => `${party.count} ${party.count === 1 ? 'hero' : 'heroes'} at level ${party.level}`;
		const { from, to, fromDifficulty, toDifficulty } = suggestion;

		// Keeping the monsters as they are: this copy is now for the heroes playing it, which also
		// stops the note coming back when the director looks away and back again
		const keep = () => {
			const copy = Utils.copy(encounter);
			copy.party = { count: to.count, level: to.level, victories: to.victories };
			updateEncounter(copy);
		};

		return (
			<Alert
				className='rescale-notice'
				type='info'
				showIcon={true}
				closable={{ onClose: keep }}
				title={
					fromDifficulty === toDifficulty
						? `This encounter was built for ${describeParty(from)}; you have ${describeParty(to)}. It's still ${toDifficulty}, but the monsters were picked for level ${from.level}.`
						: `This encounter was built for ${describeParty(from)}; with ${describeParty(to)} it's ${toDifficulty} rather than ${fromDifficulty}.`
				}
				action={
					<Button
						size='small'
						onClick={() => updateEncounter(SessionLogic.rescaleStartedEncounter(encounter, props.sourcebooks, from, to, fromDifficulty))}
					>
						Rescale to keep it {fromDifficulty}
					</Button>
				}
			/>
		);
	};

	const getControlSection = () => {
		const objectiveReason = encounter.objective ? EncounterObjectiveLogic.getStatus(encounter).reason : null;

		return (
			<StatsRow>
				<NumberSpin style={{ flex: '0 0 120px' }} min={0} value={encounter.round} onChange={setRound}>
					<div ref={roundRef}>
						<Field
							orientation='vertical'
							label='Round'
							value={<span key={roundTurns} className={roundTurns > 0 ? 'round-number turned' : 'round-number'}>{roundShown || '-'}</span>}
						/>
					</div>
				</NumberSpin>
				{
					victory ?
						<Alert
							className={victoryChanges > 0 ? 'initiative-button victory-alert unfold' : 'initiative-button victory-alert'}
							type='info'
							showIcon={true}
							title={(
								<div className='victory-content'>
									<div>
										The <b>{victory}</b> have won this encounter.{objectiveReason ? ` ${objectiveReason}.` : ''}
									</div>
									{
										props.onFinish ?
											<Button size='small' type='primary' onClick={props.onFinish}>{victory === 'heroes' ? 'Finish and award victories' : 'Finish'}</Button>
											: null
									}
								</div>
							)}
						/>
						:
						<Button className='initiative-button' type='primary' disabled={encounter.heroes.length === 0} onClick={nextTurn}>
							{/* It's the Director's move again: one soft pulse */}
							{(turnLabelChanges > 0) && (turnLabel === 'Start Turn') ? <span key={`pulse-${turnLabelChanges}`} className='turn-pulse' aria-hidden={true} /> : null}
							<Space key={turnLabelChanges} className={turnLabelChanges > 0 ? 'turn-label handed' : 'turn-label'} orientation='vertical'>
								<div className='maintext'>
									{turnLabel}
								</div>
								<div className='subtext'>
									{TURN_SUBTEXT[turnLabel]}
								</div>
							</Space>
						</Button>
				}
				<NumberSpin style={{ flex: '0 0 120px' }} min={0} value={encounter.malice} onChange={setMalice}>
					<div ref={maliceRef} className='malice-counter'>
						<Field orientation='vertical' label='Malice' value={maliceShown} />
						<ResourceTokens kind='malice' count={maliceShown} />
					</div>
				</NumberSpin>
			</StatsRow>
		);
	};

	const getCombatants = () => {
		const setReactionUsed = (id: string, value: boolean) => {
			const copy = Utils.copy(encounter);
			EncounterLogic.setReactionUsed(copy, id, value);
			updateEncounter(copy);
		};

		const getMonsterGroup = (group: EncounterGroup, index: number) => {
			const duplicateGroup = () => {
				const copy = Utils.copy(encounter);
				const index = copy.groups.findIndex(g => g.id === group.id);
				if (index !== -1) {
					const groupCopy = Utils.copy(group);
					groupCopy.id = Utils.guid();
					groupCopy.slots.forEach(s => {
						s.id = Utils.guid();
						MonsterLogic.resetState(s.state);
						s.monsters.forEach(m => {
							m.id = Utils.guid();
							MonsterLogic.resetState(m.state);
						});
					});
					copy.groups.splice(index + 1, 0, groupCopy);
				}
				updateEncounter(copy);
			};

			const deleteGroup = () => {
				const copy = Utils.copy(encounter);
				copy.groups = copy.groups.filter(g => g.id !== group.id);
				updateEncounter(copy);
			};

			const setGroupName = (value: string) => {
				const copy = Utils.copy(encounter);
				copy.groups
					.filter(g => g.id === group.id)
					.forEach(g => g.name = value);
				updateEncounter(copy);
			};

			const setGroupColor = (value: string | undefined) => {
				const copy = Utils.copy(encounter);
				copy.groups
					.filter(g => g.id === group.id)
					.forEach(g => g.color = value);
				updateEncounter(copy);
			};

			const setGroupArrivesInRound = (value: number | undefined) => {
				const copy = Utils.copy(encounter);
				copy.groups
					.filter(g => g.id === group.id)
					.forEach(g => {
						g.arrivesInRound = value;
						if (value) {
							g.encounterState = 'ready';
						}
					});
				updateEncounter(copy);
			};

			const setGroupFaction = (value: FactionType) => {
				const copy = Utils.copy(encounter);
				copy.groups
					.filter(g => g.id === group.id)
					.forEach(g => g.faction = value);
				updateEncounter(copy);
			};

			const setGroupEncounterState = (value: 'ready' | 'current' | 'finished') => {
				const copy = Utils.copy(encounter);
				if ((value === 'current') && (group.encounterState !== 'current')) {
					// Starting the group's turn by hand
					EncounterLogic.startTurn(copy, group.id);
				} else {
					copy.groups
						.filter(g => g.id === group.id)
						.forEach(g => g.encounterState = value);
				}
				updateEncounter(copy);
			};

			const setDefeated = (monster: Monster, value: boolean) => {
				const copy = Utils.copy(encounter);
				copy.groups
					.filter(g => g.id === group.id)
					.flatMap(g => g.slots)
					.flatMap(s => s.monsters)
					.filter(m => m.id === monster.id)
					.forEach(m => m.state.defeated = value);
				updateEncounter(copy);
			};

			const setHidden = (monster: Monster, value: boolean) => {
				const copy = Utils.copy(encounter);
				copy.groups
					.filter(g => g.id === group.id)
					.flatMap(g => g.slots)
					.flatMap(s => s.monsters)
					.filter(m => m.id === monster.id)
					.forEach(m => m.state.hidden = value);
				updateEncounter(copy);
			};

			const removeMonster = (slot: EncounterSlot, monster: Monster) => {
				const copy = Utils.copy(encounter);
				copy.groups
					.filter(g => g.id === group.id)
					.forEach(g => {
						g.slots
							.filter(s => s.id === slot.id)
							.forEach(s => EncounterLogic.removeMonsterFromSlot(s, monster.id));

						// A squad with no monsters left in it goes too
						g.slots = g.slots.filter(s => (s.id !== slot.id) || (s.monsters.length > 0));
					});
				EncounterLogic.clearCaptain(copy, monster.id);
				updateEncounter(copy);
			};

			const duplicateMonster = (slot: EncounterSlot, monster: Monster) => {
				const copy = Utils.copy(encounter);
				copy.groups
					.filter(g => g.id === group.id)
					.flatMap(g => g.slots)
					.filter(s => s.id === slot.id)
					.forEach(s => EncounterLogic.duplicateMonsterInSlot(copy, s, monster.id));
				updateEncounter(copy);
			};

			const moveSlot = (slot: EncounterSlot, toGroupID: string) => {
				const copy = Utils.copy(encounter);

				let toGroup = copy.groups.find(g => g.id === toGroupID);
				if (!toGroup) {
					toGroup = FactoryLogic.createEncounterGroup();
					copy.groups.push(toGroup);
				}

				const fromGroup = copy.groups.find(g => g.id === group.id);
				if (fromGroup && toGroup && (fromGroup.id !== toGroup.id)) {
					const slotIndex = fromGroup.slots.findIndex(s => s.id === slot.id);
					if (slotIndex !== -1) {
						const [ moved ] = fromGroup.slots.splice(slotIndex, 1);
						toGroup.slots.push(moved);
					}
				}

				updateEncounter(copy);
			};

			const copySlot = (slot: EncounterSlot, toGroupID: string) => {
				const copy = Utils.copy(encounter);

				let toGroup = copy.groups.find(g => g.id === toGroupID);
				if (!toGroup) {
					toGroup = FactoryLogic.createEncounterGroup();
					copy.groups.push(toGroup);
				}

				const fromGroup = copy.groups.find(g => g.id === group.id);
				if (fromGroup && toGroup && (fromGroup.id !== toGroup.id)) {
					const slotIndex = fromGroup.slots.findIndex(s => s.id === slot.id);
					if (slotIndex !== -1) {
						const moved = Utils.copy(fromGroup.slots[slotIndex]);
						moved.id = Utils.guid();
						moved.monsters.forEach(m => m.id = Utils.guid());
						toGroup.slots.push(moved);
					}
				}

				updateEncounter(copy);
			};

			return (
				<EncounterGroupMonster
					key={group.id}
					group={group}
					index={index}
					encounter={encounter}
					sourcebooks={props.sourcebooks}
					onSelectMonster={(monster, monsterGroupID) => {
						const monsterGroup = SourcebookLogic.getMonsterGroups(props.sourcebooks).find(g => g.id === monsterGroupID);
						setSelectedMonster({ monster: monster, monsterGroup: monsterGroup, isFriendly: group.faction === FactionType.Ally });
					}}
					onSelectMinionSlot={setSelectedMinionSlot}
					onSetName={(_group, value) => setGroupName(value)}
					onSetFaction={(_group, value) => setGroupFaction(value)}
					onSetColor={(_group, value) => setGroupColor(value)}
					onSetArrivesInRound={(_group, value) => setGroupArrivesInRound(value)}
					onSetState={(_group, value) => setGroupEncounterState(value)}
					onDuplicate={duplicateGroup}
					onDelete={deleteGroup}
					onSetDefeated={setDefeated}
					onSetHidden={setHidden}
					onSetReactionUsed={setReactionUsed}
					onDuplicateMonster={duplicateMonster}
					onRemoveMonster={removeMonster}
					onMoveSlot={moveSlot}
					onCopySlot={copySlot}
				/>
			);
		};

		const getHeroGroup = (hero: Hero) => {
			const deleteHero = (hero: Hero) => {
				const copy = Utils.copy(encounter);
				copy.heroes = copy.heroes.filter(h => h.id !== hero.id);
				updateEncounter(copy);
			};

			const setEncounterState = (hero: Hero, value: 'ready' | 'current' | 'finished') => {
				const copy = Utils.copy(encounter);
				if ((value === 'current') && (hero.state.encounterState !== 'current')) {
					// Starting the hero's turn by hand
					EncounterLogic.startTurn(copy, hero.id);
				} else {
					copy.heroes
						.filter(h => h.id === hero.id)
						.forEach(h => h.state.encounterState = value);
				}
				updateEncounter(copy);
			};

			const addSquad = (hero: Hero, monster: Monster, count: number) => {
				const copy = Utils.copy(encounter);
				copy.heroes
					.filter(h => h.id === hero.id)
					.forEach(h => {
						const slot = FactoryLogic.createEncounterSlotFromMonster(monster);
						while (slot.monsters.length < count) {
							const m = Utils.copy(monster);
							m.id = Utils.guid();
							slot.monsters.push(m);
						}
						h.state.controlledSlots.push(slot);
					});
				updateEncounter(copy);
			};

			const addMonsterToSquad = (hero: Hero, slotID: string) => {
				const monsters = [
					...HeroLogic.getCompanions(hero),
					...HeroLogic.getRetainers(hero),
					...HeroLogic.getSummons(hero).map(s => s.monster)
				];

				const copy = Utils.copy(encounter);
				copy.heroes
					.filter(h => h.id === hero.id)
					.forEach(h => {
						h.state.controlledSlots
							.filter(s => s.id === slotID)
							.forEach(slot => {
								const original = monsters.find(m => m.id === slot.monsterID);
								if (original) {
									const m = Utils.copy(original);
									m.id = Utils.guid();
									slot.monsters.push(m);
								}
							});
					});
				updateEncounter(copy);
			};

			const removeSquad = (hero: Hero, slotID: string) => {
				const copy = Utils.copy(encounter);
				copy.heroes
					.filter(h => h.id === hero.id)
					.forEach(h => h.state.controlledSlots = h.state.controlledSlots.filter(s => s.id !== slotID));
				updateEncounter(copy);
			};

			const removeMonsterFromSquad = (hero: Hero, slotID: string, monsterID: string) => {
				const copy = Utils.copy(encounter);
				copy.heroes
					.filter(h => h.id === hero.id)
					.forEach(h => {
						h.state.controlledSlots
							.filter(s => s.id === slotID)
							.forEach(slot => EncounterLogic.removeMonsterFromSlot(slot, monsterID));

						// A squad with no monsters left in it goes too
						h.state.controlledSlots = h.state.controlledSlots.filter(s => (s.id !== slotID) || (s.monsters.length > 0));
					});
				EncounterLogic.clearCaptain(copy, monsterID);
				updateEncounter(copy);
			};

			const setMonsterDefeated = (monster: Monster, value: boolean) => {
				const copy = Utils.copy(encounter);
				copy.heroes
					.filter(h => h.id === hero.id)
					.flatMap(h => h.state.controlledSlots)
					.flatMap(s => s.monsters)
					.filter(m => m.id === monster.id)
					.forEach(m => m.state.defeated = value);
				updateEncounter(copy);
			};

			const setMonsterHidden = (monster: Monster, value: boolean) => {
				const copy = Utils.copy(encounter);
				copy.heroes
					.filter(h => h.id === hero.id)
					.flatMap(h => h.state.controlledSlots)
					.flatMap(s => s.monsters)
					.filter(m => m.id === monster.id)
					.forEach(m => m.state.hidden = value);
				updateEncounter(copy);
			};

			return (
				<EncounterGroupHero
					key={hero.id}
					hero={hero}
					encounter={encounter}
					sourcebooks={props.sourcebooks}
					onSelect={setSelectedHero}
					onSelectMonster={(monster, monsterGroupID) => {
						const group = SourcebookLogic.getMonsterGroups(props.sourcebooks).find(g => g.id === monsterGroupID);
						setSelectedMonster({ monster: monster, monsterGroup: group, isFriendly: true });
					}}
					onSelectMinionSlot={setSelectedMinionSlot}
					onSetState={setEncounterState}
					onAddSquad={addSquad}
					onAddMonsterToSquad={addMonsterToSquad}
					onRemoveSquad={removeSquad}
					onRemoveMonsterFromSquad={removeMonsterFromSquad}
					onSetMonsterDefeated={setMonsterDefeated}
					onSetMonsterHidden={setMonsterHidden}
					onSetReactionUsed={setReactionUsed}
					onDelete={deleteHero}
				/>
			);
		};

		const sections = [ 'current', 'ready', 'finished' ];
		if (options.showDefeatedCombatants) {
			sections.push('defeated');
		}

		// Where each combatant is shown, which lags where it is (see above); someone new goes straight to their own section
		const listed = combatants.map(c => ({ ...c, listedIn: shownSections.get(c.id) ?? c.section }));
		if (listed.some(c => c.listedIn === 'reinforcements')) {
			sections.push('reinforcements');
		}

		const groupLabel = (group: EncounterGroup) => group.name || `Group ${encounter.groups.indexOf(group) + 1}`;

		const bringInNow = (group: EncounterGroup) => {
			const copy = Utils.copy(encounter);
			copy.groups
				.filter(g => g.id === group.id)
				.forEach(g => {
					g.arrivesInRound = undefined;
					g.encounterState = 'ready';
				});
			updateEncounter(copy);
		};

		const getRow = (c: { type: 'group' | 'hero', id: string, section: string }) => {
			switch (c.type) {
				case 'group': {
					const group = encounter.groups.find(g => g.id === c.id);
					if (!group) {
						return null;
					}
					if (c.section === 'reinforcements') {
						return (
							<div className='reinforcement-group'>
								<Flex align='center' justify='space-between' className='reinforcement-info'>
									<div className='reinforcement-caption'>
										Joins at the start of round {group.arrivesInRound}
										{group.arrivesInRound! - encounter.round === 1 ? ' (next round)' : ` (in ${group.arrivesInRound! - encounter.round} rounds)`}
									</div>
									<Button size='small' onClick={() => bringInNow(group)}>Bring in now</Button>
								</Flex>
								{getMonsterGroup(group, encounter.groups.indexOf(group))}
							</div>
						);
					}
					return getMonsterGroup(group, encounter.groups.indexOf(group));
				}
				case 'hero': {
					const hero = encounter.heroes.find(h => h.id === c.id);
					return hero ? getHeroGroup(hero) : null;
				}
			}
		};

		const arriving = EncounterLogic.getArrivingGroups(encounter);

		return (
			<div className='encounter-groups'>
				{
					arriving.length > 0 ?
						<Alert
							type='warning'
							showIcon={true}
							title={`Reinforcements arrive this round: ${arriving.map(groupLabel).join(', ')}`}
						/>
						: null
				}
				{
					sections.map(section => {
						let heading = '';
						switch (section) {
							case 'current':
								heading = 'Acting Now';
								break;
							case 'ready':
								heading = 'Ready To Act';
								break;
							case 'finished':
								heading = 'Finished';
								break;
							case 'defeated':
								heading = 'Defeated';
								break;
							case 'reinforcements':
								heading = 'Reinforcements';
								break;
						}

						return (
							<div key={section}>
								<ViewTransition default='combatant-row'>
									<HeaderText>
										{heading}{' '}
										{
											// How many are in it: for Ready To Act, that's who's left this round
											listed.filter(c => c.listedIn === section).length > 0 ?
												<span className='section-count'><CountingNumber value={listed.filter(c => c.listedIn === section).length} /></span>
												: null
										}
									</HeaderText>
								</ViewTransition>
								{
									listed
										.filter(c => c.listedIn === section)
										.map((c, n) => {
											const row = getRow(c);
											return row ?
												<ViewTransition key={c.id} name={getTransitionName(c.id)} default={`combatant-row stagger-${Math.min(n, 8)}`} exit='combatant-row combatant-exit'>
													<div
														className={`combatant-row section-${section} ${(section === 'ready') && isActingFirst(c) ? 'acts-first' : ''}`}
														style={{ '--order': Math.min(n, 8) } as CSSProperties}
													>
														{row}
													</div>
												</ViewTransition>
												: null;
										})
								}
								{
									listed.filter(c => c.listedIn === section).length === 0 ?
										<ViewTransition default='combatant-row'>
											<div className='ds-text dimmed-text'>No one</div>
										</ViewTransition>
										: null
								}
							</div>
						);
					})
				}
			</div>
		);
	};

	const getTerrain = () => {
		if (encounter.terrain.length === 0) {
			return (
				<Empty />
			);
		}

		const getTerrainSlot = (terrain: Terrain) => {
			const duplicateTerrain = () => {
				const copy = Utils.copy(encounter);
				copy.terrain.forEach(ts => {
					if (ts.terrain.map(t => t.id).includes(terrain.id)) {
						const terrainCopy = Utils.copy(terrain);
						terrainCopy.id = Utils.guid();
						terrainCopy.state.staminaDamage = 0;
						ts.terrain.push(terrainCopy);
					}
				});
				updateEncounter(copy);
			};

			const deleteTerrain = () => {
				const copy = Utils.copy(encounter);
				copy.terrain.forEach(ts => {
					ts.terrain = ts.terrain.filter(t => t.id !== terrain.id);
				});
				updateEncounter(copy);
			};

			return (
				<EncounterGroupTerrain
					key={terrain.id}
					terrain={terrain}
					onSelect={terrain => setSelectedTerrain(terrain)}
					onDuplicate={() => duplicateTerrain()}
					onDelete={() => deleteTerrain()}
				/>
			);
		};

		return (
			<div className='encounter-groups'>
				<div>
					{encounter.terrain.flatMap(ts => ts.terrain).map(getTerrainSlot)}
				</div>
			</div>
		);
	};

	const getSidebar = () => {
		const getNotes = () => {
			const addNote = () => {
				const copy = Utils.copy(encounter);
				copy.notes.push({
					id: Utils.guid(),
					name: '',
					description: ''
				});
				updateEncounter(copy);
			};

			const setNote = (note: Element) => {
				const copy = Utils.copy(encounter);
				const index = copy.notes.findIndex(n => n.id === note.id);
				if (index !== -1) {
					copy.notes[index] = note;
				}
				updateEncounter(copy);
			};

			return (
				<div style={{ padding: '5px' }}>
					<Space orientation='vertical' style={{ width: '100%' }}>
						{
							encounter.description ?
								<SelectablePanel>
									<HeaderText level={1}>Encounter Description</HeaderText>
									<Markdown text={encounter.description} />
								</SelectablePanel>
								: null
						}
						{encounter.notes.map(note => <NotePanel key={note.id} note={note} onChange={setNote} />)}
					</Space>
					<Divider />
					<Button block={true} icon={<PlusOutlined />} onClick={addNote}>Add a Note</Button>
				</div>
			);
		};

		const getReminders = () => {
			const reminders: ReactNode[] = [];

			encounter.groups
				.flatMap(g => g.slots)
				.flatMap(s => s.monsters)
				.filter(m => !m.state.defeated)
				.filter(m => {
					return MonsterLogic.getFeatures(m)
						.filter(f => f.type === FeatureType.Ability)
						.some(f => f.data.ability.type.usage === AbilityUsage.Trigger);
				})
				.forEach(m => (
					MonsterLogic.getFeatures(m)
						.filter(f => f.type === FeatureType.Ability)
						.filter(f => f.data.ability.type.usage === AbilityUsage.Trigger)
						.map(f => {
							const copy = Utils.copy(f.data.ability);
							copy.name = `${m.name}: ${f.data.ability.name}`;
							reminders.push(
								<AbilityPanel
									key={`${m.id} ${copy.id}`}
									ability={copy}
									mode={PanelMode.Full}
								/>
							);
						})
				));

			encounter.terrain
				.flatMap(s => s.terrain)
				.filter(t => {
					return t.sections
						.flatMap(s => s.content)
						.some(f => f.name === 'Trigger');
				})
				.forEach(t => (
					t.sections
						.flatMap(s => s.content)
						.filter(f => f.name === 'Trigger')
						.map(f => {
							const copy = Utils.copy(f);
							copy.name = `${t.name}: ${f.name}`;
							reminders.push(
								<FeaturePanel
									key={`${t.id} ${copy.id}`}
									feature={copy}
									mode={PanelMode.Full}
								/>
							);
						})
				));

			encounter.groups
				.flatMap(g => g.slots)
				.flatMap(s => s.monsters)
				.filter(m => !m.state.defeated)
				.filter(m => {
					return MonsterLogic.getFeatures(m)
						.filter(f => f.type === FeatureType.Ability)
						.some(f => f.data.ability.type.usage === AbilityUsage.VillainAction);
				})
				.forEach(m => (
					MonsterLogic.getFeatures(m)
						.filter(f => f.type === FeatureType.Ability)
						.filter(f => f.data.ability.type.usage === AbilityUsage.VillainAction)
						.map(f => {
							const copy = Utils.copy(f.data.ability);
							copy.name = `${m.name}: ${f.data.ability.name}`;
							reminders.push(
								<AbilityPanel
									key={`${m.id} ${copy.id}`}
									ability={copy}
									mode={PanelMode.Full}
								/>
							);
						})
				));

			encounter.groups
				.flatMap(g => g.slots)
				.filter(s => s.customization.itemIDs.length > 0)
				.forEach(s => (
					s.customization.itemIDs
						.map(itemID => SourcebookLogic.getItems(props.sourcebooks).find(i => i.id === itemID))
						.filter(i => !!i)
						.map(i => {
							const copy = Utils.copy(i);
							copy.name = `${s.monsters.map(m => m.name).join(', ')} using ${i.name}`;
							reminders.push(
								<ItemPanel
									key={`${s.id} ${copy.id}`}
									item={copy}
									sourcebooks={props.sourcebooks}
									mode={PanelMode.Full}
									style={{ paddingLeft: '0', paddingRight: '0' }}
								/>
							);
						})
				));

			return (
				<Space orientation='vertical' style={{ width: '100%' }}>
					<div style={{ margin: '0 10px' }}>
						<EncounterDifficultyPanel
							encounter={encounter}
							sourcebooks={props.sourcebooks}
						/>
					</div>
					{
						reminders.length > 0 ?
							<>
								<Alert
									type='info'
									showIcon={true}
									title='Here are some things you might need to remember during this encounter.'
								/>
								{reminders}
							</>
							: null
					}
				</Space>
			);
		};

		const active: SelectedMonsterInfo[] = [];
		encounter.groups
			.filter(g => g.encounterState === 'current')
			.forEach(g => {
				g.slots.forEach(s => {
					const monsterGroup = SourcebookLogic.getMonsterGroup(props.sourcebooks, s.monsterID);
					s.monsters
						.filter(m => !m.state.defeated)
						.forEach(m => active.push({
							monster: m,
							monsterGroup: monsterGroup || undefined,
							isFriendly: g.faction === FactionType.Ally
						}));
				});
			});

		const tabs = [];

		if (active.length > 0) {
			tabs.push({
				key: 'active',
				label: active.length > 1 ? 'Active Monsters' : 'Active Monster',
				children: (
					active.map(m => (
						<MonsterPanel
							key={m.monster.id}
							monster={m.monster}
							sourcebooks={props.sourcebooks}
							mode={PanelMode.Full}
							hasCaptain={CaptainLogic.hasCaptain(encounter.groups.flatMap(g => g.slots), m.monster)}
							malice={m.isFriendly ? undefined : { value: encounter.malice, onChange: setMalice }}
							style={{ padding: '0 5px' }}
							extra={[
								<Button
									key='select'
									type='text'
									title='Show stat block'
									icon={<InfoCircleOutlined />}
									onClick={() => setSelectedMonster(m)}
								/>
							]}
						/>
					))
				)
			});

			tabs.push({
				key: 'malice',
				label: 'Malice',
				children: (
					<Space orientation='vertical' style={{ width: '100%', padding: '0 5px 10px 5px' }}>
						<div className='ds-text'>
							At the beginning of this turn, spend malice to activate one of these options.
						</div>
						{
							MonsterLogic.getMaliceOptions(active[0].monster, active[0].monsterGroup)
								.filter(malice => !encounter.hiddenMaliceFeatures.includes(malice.id))
								.map(malice => (
									<MalicePanel
										key={malice.id}
										malice={malice}
										currentMalice={encounter.malice}
										updateCurrentMalice={value => {
											const copy = Utils.copy(encounter);
											copy.malice = value;
											updateEncounter(copy);
										}}
									/>
								))
						}
					</Space>
				)
			});
		}

		tabs.push({
			key: 'notes',
			label: 'Notes',
			children: getNotes()
		});

		tabs.push({
			key: 'reminders',
			label: 'Reminders',
			children: getReminders()
		});

		return (
			<Tabs items={tabs} />
		);
	};

	let className = 'encounter-run-panel';
	if (isSmall) {
		className += ' is-small';
	}

	return (
		<>
			<div className={className} id={encounter.id}>
				<Flex align='flex-start' gap={20} style={{ height: '100%' }}>
					<div style={{ flex: '1 1 0', height: '100%', padding: '0 5px', overflowY: 'auto' }}>
						<HeaderText
							level={1}
							extra={
								<ButtonGroup
									buttons={[
										{ type: 'button', icon: <UndoOutlined />, tooltip: 'Undo (Ctrl+Z)', disabled: !history.canUndo, onClick: history.undo },
										{ type: 'button', icon: <RedoOutlined />, tooltip: 'Redo (Ctrl+Shift+Z)', disabled: !history.canRedo, onClick: history.redo },
										{ type: 'button', label: 'Minis', disabled: !props.showTools, onClick: () => props.showTools!('minis') },
										isSmall ?
											{ type: 'button', icon: showSidebar ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />, tooltip: showSidebar ? 'Hide Sidebar' : 'Show Sidebar', onClick: () => setSidebarChoice(!showSidebar) }
											: { type: 'button', label: showSidebar ? 'Hide Sidebar' : 'Show Sidebar', onClick: () => setSidebarChoice(!showSidebar) }
									]}
								/>
							}
						>
							{encounter.name || 'Unnamed Encounter'}
						</HeaderText>
						{getRescaleNotice()}
						{getControlSection()}
						<CountingHoldContext value={held}><EncounterObjectiveBar encounter={encounter} sourcebooks={props.sourcebooks} onChange={updateEncounter} /></CountingHoldContext>
						<Tabs
							items={[
								{
									key: 'combatants',
									label: 'Combatants',
									children: <CountingHoldContext value={held}>{getCombatants()}</CountingHoldContext>
								},
								{
									key: 'terrain',
									label: 'Terrain',
									children: getTerrain()
								}
							]}
							activeKey={tab}
							onChange={setTab}
							tabBarExtraContent={
								tab === 'combatants' ?
									<ButtonGroup
										buttons={[
											// Icon-only on a phone, or the labels push the Combatants and Terrain tabs off-screen
											{ type: 'button', label: isSmall ? undefined : 'Add hero(es)', icon: isSmall ? <UsergroupAddOutlined /> : undefined, tooltip: isSmall ? 'Add hero(es)' : undefined, onClick: () => setAddingHeroes(true) },
											{ type: 'button', label: isSmall ? undefined : 'Add a monster', icon: isSmall ? <PlusOutlined /> : undefined, tooltip: isSmall ? 'Add a monster' : undefined, onClick: () => setAddingMonsters(true) }
										]}
									/>
									: null
							}
						/>
					</div>
					{
						showSidebar && !isSmall ?
							<div style={{ flex: '0 0 400px', height: '100%', overflowY: 'auto' }}>
								{getSidebar()}
							</div>
							: null
					}
				</Flex>
			</div>
			{/* There's no room beside the encounter on a phone, so there the sidebar opens over it */}
			<Drawer open={isSmall && showSidebar} onClose={() => setSidebarChoice(false)} closeIcon={null}>
				<div style={{ padding: '10px' }}>
					{getSidebar()}
				</div>
			</Drawer>
			<Drawer open={addingHeroes} onClose={() => setAddingHeroes(false)} closeIcon={null} size={500}>
				<HeroSelectModal
					sourcebooks={props.sourcebooks}
					onClose={() => setAddingHeroes(false)}
					onSelect={heroes => {
						setAddingHeroes(false);
						addHeroes(heroes);
					}}
				/>
			</Drawer>
			<Drawer open={addingMonsters} onClose={() => setAddingMonsters(false)} closeIcon={null} size={500}>
				<MonsterSelectModal
					monsters={props.sourcebooks.flatMap(sb => sb.monsterGroups).flatMap(g => g.monsters)}
					sourcebooks={props.sourcebooks}
					onClose={() => setAddingMonsters(false)}
					onSelect={m => {
						setAddingMonsters(false);
						addSlot(m);
					}}
				/>
			</Drawer>
			<Drawer open={selectingGroup} onClose={() => setSelectingGroup(false)} closeIcon={null} size={500}>
				{
					selectingGroup ?
						<EncounterTurnModal
							encounter={encounter}
							updateEncounter={enc => {
								updateEncounter(enc);
							}}
							onClose={() => setSelectingGroup(false)}
						/>
						: null
				}
			</Drawer>
			<Drawer open={!!selectedMonster} onClose={() => setSelectedMonster(null)} closeIcon={null} size={500}>
				{
					selectedMonster ?
						<MonsterModal
							monster={selectedMonster.monster}
							monsterGroup={selectedMonster.monsterGroup}
							encounter={selectedMonster.isFriendly ? undefined : encounter}
							hasCaptain={CaptainLogic.hasCaptain(encounter.groups.flatMap(g => g.slots), selectedMonster.monster)}
							encounterConditions={getEncounterConditions()}
							sourcebooks={props.sourcebooks}
							onClose={() => setSelectedMonster(null)}
							onUseAbility={getAbilityUse(selectedMonster.monster, () => setSelectedMonster(null))}
							updateMonster={monster => {
								const copy = Utils.copy(encounter);

								[
									...copy.groups.flatMap(g => g.slots),
									...copy.heroes.flatMap(h => h.state.controlledSlots)
								].forEach(slot => {
									const index = slot.monsters.findIndex(m => m.id === monster.id);
									if (index !== -1) {
										slot.monsters[index] = monster;
									}
								});

								// Make sure no minion groups have a dead captain
								const captainIDs = copy.groups
									.flatMap(g => g.slots)
									.flatMap(s => s.monsters)
									.filter(m => m.role.organization !== MonsterOrganizationType.Minion)
									.filter(m => !m.state.defeated)
									.map(m => m.id);
								copy.groups.forEach(g => {
									g.slots.forEach(s => {
										if (s.state.captainID && !captainIDs.includes(s.state.captainID)) {
											s.state.captainID = undefined;
										}
									});
								});

								updateEncounter(copy);
							}}
							updateEncounter={encounter => {
								const copy = Utils.copy(encounter);
								updateEncounter(copy);
							}}
						/>
						: null
				}
			</Drawer>
			<Drawer open={!!selectedHero} onClose={() => setSelectedHero(null)} closeIcon={null} size={500}>
				{
					selectedHero ?
						<HeroVitalsModal
							hero={selectedHero}
							showEncounterControls={true}
							encounterConditions={getEncounterConditions()}
							sourcebooks={props.sourcebooks}
							onUseAbility={getAbilityUse(selectedHero, () => setSelectedHero(null))}
							onClose={() => setSelectedHero(null)}
							onChange={hero => {
								const copy = Utils.copy(encounter);
								const index = copy.heroes.findIndex(h => h.id === hero.id);
								if (index !== -1) {
									copy.heroes[index] = hero;
								}
								updateEncounter(copy);
							}}
						/>
						: null
				}
			</Drawer>
			<Drawer open={!!selectedTerrain} onClose={() => setSelectedTerrain(null)} closeIcon={null} size={500}>
				{
					selectedTerrain ?
						<TerrainModal
							terrain={selectedTerrain}
							upgradeIDs={[]}
							sourcebooks={props.sourcebooks}
							onClose={() => setSelectedTerrain(null)}
							updateTerrain={terrain => {
								const copy = Utils.copy(encounter);
								copy.terrain.forEach(slot => {
									const index = slot.terrain.findIndex(t => t.id === terrain.id);
									if (index !== -1) {
										slot.terrain[index] = terrain;
									}
								});
								updateEncounter(copy);
							}}
						/>
						: null
				}
			</Drawer>
			<Drawer open={!!selectedMinionSlot} onClose={() => setSelectedMinionSlot(null)} closeIcon={null} size={500}>
				{
					selectedMinionSlot ?
						<MinionSlotModal
							slot={selectedMinionSlot}
							encounter={encounter}
							encounterConditions={getEncounterConditions()}
							updateSlot={slot => {
								const copy = Utils.copy(encounter);

								copy.groups.forEach(g => {
									const index = g.slots.findIndex(s => s.id === slot.id);
									if (index !== -1) {
										g.slots[index] = slot;
									}
								});
								copy.heroes.forEach(h => {
									const index = h.state.controlledSlots.findIndex(s => s.id === slot.id);
									if (index !== -1) {
										h.state.controlledSlots[index] = slot;
									}
								});

								updateEncounter(copy);
							}}
							onClose={() => setSelectedMinionSlot(null)}
						/>
						: null
				}
			</Drawer>
		</>
	);
};

interface NotePanelProps {
	note: Element;
	onChange: (value: Element) => void;
}

const NotePanel = (props: NotePanelProps) => {
	const [ note, setNote ] = useState<Element>(Utils.copy(props.note));
	const [ editing, setEditing ] = useState<boolean>(false);

	const onChange = (value: Element) => {
		setNote(value);
		props.onChange(value);
	};

	const editBtn = (
		<Button
			type='text'
			icon={editing ? <EditFilled style={{ color: 'var(--fs-accent-light)' }} /> : <EditOutlined />}
			onClick={() => setEditing(!editing)}
		/>
	);

	if (editing) {
		return (
			<SelectablePanel key={note.id}>
				<HeaderText level={1} extra={editBtn}>
					Note
				</HeaderText>
				<ElementEditPanel element={note} onChange={onChange} />
			</SelectablePanel>

		);
	}

	return (
		<SelectablePanel key={note.id}>
			<HeaderText level={1} extra={editBtn}>
				{note.name || 'Note'}
			</HeaderText>
			{note.description ? <Markdown text={note.description} /> : <Empty />}
		</SelectablePanel>
	);
};
