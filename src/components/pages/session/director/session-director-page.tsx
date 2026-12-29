import { Alert, Button, Checkbox, Drawer, Flex, Segmented, Space } from 'antd';
import { AppFooter, FooterParams } from '@/components/panels/app-footer/app-footer';
import { CheckCircleFilled, PlayCircleOutlined, ReadOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';
import { useHeroes, useOptions, useSession } from '@/contexts/data-context';
import { AbilitySpend } from '@/models/player-chat';
import { AbilityUseBar } from '@/components/panels/ability-use-bar/ability-use-bar';
import { AdventureLogic } from '@/logic/adventure-logic';
import { AppHeader } from '@/components/panels/app-header/app-header';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { CaptainLogic } from '@/logic/captain-logic';
import { Counter } from '@/models/counter';
import { CounterRunPanel } from '@/components/panels/run/counter-run/counter-run-panel';
import { CountingNumber } from '@/components/controls/counting-number/counting-number';
import { CreatureLogic } from '@/logic/creature-logic';
import { DIRECTOR_CHAT_ID } from '@/models/player-chat';
import { DIRECTOR_VIEWER } from '@/logic/table-logic';
import { Empty } from '@/components/controls/empty/empty';
import { Encounter } from '@/models/encounter';
import { EncounterData } from '@/data/encounter-data';
import { EncounterDifficultyLogic } from '@/logic/encounter-difficulty-logic';
import { EncounterLogic } from '@/logic/encounter-logic';
import { EncounterObjectiveLogic } from '@/logic/encounter-objective-logic';
import { EncounterRunPanel } from '@/components/panels/run/encounter-run/encounter-run-panel';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { Format } from '@/utils/format';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { Modal } from '@/components/modals/modal/modal';
import { Monster } from '@/models/monster';
import { Montage } from '@/models/montage';
import { MontageData } from '@/data/montage-data';
import { MontageRunPanel } from '@/components/panels/run/montage-run/montage-run-panel';
import { Negotiation } from '@/models/negotiation';
import { NegotiationData } from '@/data/negotiation-data';
import { NegotiationRunPanel } from '@/components/panels/run/negotiation-run/negotiation-run-panel';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { OptionsLogic } from '@/logic/options-logic';
import { PanelMode } from '@/enums/panel-mode';
import { PlayerChatPanel } from '@/components/panels/player-chat/player-chat-panel';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { PlayerViewLogic } from '@/logic/player-view-logic';
import { RegionMap } from '@/models/region-map';
import { RegionMapPanel } from '@/components/panels/elements/region-map-panel/region-map-panel';
import { RollState } from '@/enums/roll-state';
import { SessionLogic } from '@/logic/session-logic';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { TablePanel } from '@/components/panels/table/table-panel';
import { TacticalMap } from '@/models/tactical-map';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { TacticalMapPanel } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';
import { TextInput } from '@/components/controls/text-input/text-input';
import { Utils } from '@/utils/utils';
import { getMotion } from '@/utils/motion';
import { useIsSmall } from '@/hooks/use-is-small';
import { useNavigation } from '@/hooks/use-navigation';
import { usePlayerHostContext } from '@/hooks/use-player-host';
import { useSecondScreenContext } from '@/hooks/use-second-screen';
import { useSharedFilesContext } from '@/hooks/use-shared-files';
import { useTitle } from '@/hooks/use-title';

import './session-director-page.scss';

interface Props {
	sourcebooks: Sourcebook[];
	params: FooterParams;
	showSharing: () => void;
	showHosting: () => void;
	showCampaigns: () => void;
	startEncounter: (encounter: Encounter) => Promise<string>;
	startMontage: (montage: Montage) => Promise<string>;
	startNegotiation: (negotiation: Negotiation) => Promise<string>;
	startMap: (map: TacticalMap) => Promise<string>;
	startRegionMap: (map: RegionMap) => Promise<string>;
	startCounter: (counter: Counter) => Promise<string>;
	updateHero: (hero: Hero) => void;
	updateEncounter: (encounter: Encounter) => void;
	updateMontage: (montage: Montage) => void;
	updateNegotiation: (negotiation: Negotiation) => void;
	updateMap: (map: TacticalMap, encounter?: Encounter) => void;
	updateRegionMap: (map: RegionMap) => void;
	updateCounter: (counter: Counter) => void;
	finishSessionElement: (id: string, heroTokens?: number) => string | null;
	showEncounterTools: (encounter: Encounter, tool: string) => void;
}

interface EncounterRewards {
	victories: number;
	wealth: number;
	renown: number;
	heroTokens: number;
}

const emptyRewards: EncounterRewards = {
	victories: 0,
	wealth: 0,
	renown: 0,
	heroTokens: 0
};

export const SessionDirectorPage = (props: Props) => {
	const playerHost = usePlayerHostContext();
	const secondScreen = useSecondScreenContext();
	const sharedFiles = useSharedFilesContext();
	const isSmall = useIsSmall();
	const settings = useOptions();
	const heroes = useHeroes();
	const navigation = useNavigation();
	const session = useSession();
	const [ selectedElementID, setSelectedElementID ] = useState<string | null>(() => {
		const options = AdventureLogic.getContentOptions(session);
		return options.length > 0 ? options[0].id : null;
	});
	const [ startElement, setStartElement ] = useState<string>('encounter');

	// Players' heroes in the selected encounter are played from it
	const setHostSelection = playerHost.setSelectedElementID;
	useEffect(() => {
		setHostSelection(selectedElementID);
		return () => setHostSelection(null);
	}, [ selectedElementID, setHostSelection ]);
	const [ newCounterName, setNewCounterName ] = useState<string>('');
	const [ newCounterValue, setNewCounterValue ] = useState<number>(0);
	const [ finishingEncounter, setFinishingEncounter ] = useState<Encounter | null>(null);
	const [ encounterRewards, setEncounterRewards ] = useState<EncounterRewards>(Utils.copy(emptyRewards));
	// The objective's bonus conditions the Director says were met, which can raise the victories awarded
	const [ bonusIDs, setBonusIDs ] = useState<string[]>([]);
	// The ability the director is using, as someone: the map its targets are chosen on, and the minis chosen
	const [ directorPick, setDirectorPick ] = useState<{ mapID: string, actorID: string, abilityID: string, rollState: RollState, targetIDs: string[], spend?: AbilitySpend } | null>(null);
	// Not hosting, there's no chat: the card for the ability just used is shown instead (by its chat entry)
	useTitle('Session');

	// A hero or monster in the session's encounters (or a hero in the hero list), by ID
	const findCreature = (id: string): Hero | Monster | null => session.encounters.map(e => EncounterLogic.getCombatant(e, id)).find(c => !!c) ?? heroes.find(h => h.id === id) ?? null;
	// A minion in a squad with a captain uses its abilities with its captain bonus applied
	const getAbilities = (creature: Hero | Monster) => PlayerRollLogic.getUsableAbilities(CreatureLogic.isMonster(creature) ? CaptainLogic.getActingMonster(session.encounters, creature) : creature, props.sourcebooks);

	const getSelector = () => {
		const options = AdventureLogic.getContentOptions(session).map(o => {
			return {
				value: o.id,
				label: o.name
			};
		});

		// Only a map or a file can be shared; anything else (or a file that's gone since a reload) is nothing
		const sharing = session.tacticalMaps.some(tm => tm.id === session.playerViewID)
			|| session.regionMaps.some(rm => rm.id === session.playerViewID)
			|| !!PlayerViewLogic.getShownFile(session, sharedFiles.files);
		// Someone's watching (the second screen, or players), with nothing chosen for them to see
		const watched = secondScreen.open || !!playerHost.code;

		// With nobody watching and nothing to switch between, there's nothing for the bar to do
		if (!watched && (options.length <= 1)) {
			return null;
		}

		return (
			<div className='session-page-content-selector'>
				<div className='session-page-content-selector-options'>
					{
						options.length > 0 ?
							<Segmented
								options={options}
								value={selectedElementID}
								onChange={setSelectedElementID}
							/>
							: null
					}
				</div>
				{
					watched && !sharing ?
						<Alert
							className='session-page-content-selector-sharing'
							type='warning'
							showIcon={true}
							title={secondScreen.open && !playerHost.code ? 'Nothing is being shared on the second screen.' : 'Nothing is being shared with your players.'}
							action={<Button onClick={props.showSharing}>Sharing</Button>}
						/>
						:
						<Button className='session-page-content-selector-sharing' onClick={props.showSharing}>Sharing</Button>
				}
			</div>
		);
	};

	const getSelectedContent = () => {
		if (selectedElementID) {
			const encounter = session.encounters.find(e => e.id === selectedElementID);
			if (encounter) {
				return (
					<div className='session-page-content-container'>
						<EncounterRunPanel
							key={encounter.id}
							encounter={encounter}
							sourcebooks={props.sourcebooks}
							onChange={props.updateEncounter}
							showTools={tool => props.showEncounterTools(encounter, tool)}
							onFinish={finish}
							getAbilityUse={creature => {
								// The map this creature's mini is on (the one the players see, if it's on more than one)
								const maps = session.tacticalMaps.filter(tm => tm.items.some(i => (i.type === 'mini') && i.content && (i.content.id === creature.id) && (i.content.encounterID === encounter.id)));
								const map = maps.find(tm => tm.id === session.playerViewID) ?? maps[0];
								return map ?
									ability => {
										setSelectedElementID(map.id);
										setDirectorPick({ mapID: map.id, actorID: creature.id, abilityID: ability.id, rollState: CaptainLogic.getStartingRollState(session.encounters, creature, ability), targetIDs: [] });
									}
									: undefined;
							}}
						/>
					</div>
				);
			}

			const montage = session.montages.find(m => m.id === selectedElementID);
			if (montage) {
				return (
					<div className='session-page-content-container'>
						<MontageRunPanel
							key={montage.id}
							montage={montage}
							onChange={props.updateMontage}
						/>
					</div>
				);
			}

			const negotiation = session.negotiations.find(n => n.id === selectedElementID);
			if (negotiation) {
				return (
					<div className='session-page-content-container'>
						<NegotiationRunPanel
							key={negotiation.id}
							negotiation={negotiation}
							onChange={props.updateNegotiation}
						/>
					</div>
				);
			}

			const map = session.tacticalMaps.find(tm => tm.id === selectedElementID);
			if (map) {
				// The party can be put on the map without an encounter (to explore, say): the heroes being played while hosting,
				// otherwise the party encounters start with, otherwise every active hero
				const mapHeroes = SessionLogic.getStartingHeroes(heroes, settings, playerHost.claimedHeroes) ?? heroes.filter(h => h.isActive);
				// The ability being used, as whoever, on this map
				const pick = directorPick && (directorPick.mapID === map.id) ? directorPick : null;
				const pickActor = pick ? findCreature(pick.actorID) : null;
				const pickAbility = pick && pickActor ? (getAbilities(pickActor).find(a => a.ability.id === pick.abilityID)?.ability ?? null) : null;
				// What pays for it: a hero's heroic resource, or (for one of the director's monsters) the malice of the encounter it's in
				const pickSpend = pickAbility ? PlayerRollLogic.sanitizeSpend(pick?.spend, pickAbility) : undefined;
				const pickHero = pickActor && CreatureLogic.isHero(pickActor) ? pickActor : null;
				const pickResource = pickHero ? HeroLogic.getHeroicResources(pickHero).find(r => r.type === 'heroic') : undefined;
				const pickEncounters = pickActor && !pickHero ? session.encounters.filter(e => e.groups.flatMap(g => g.slots).flatMap(sl => sl.monsters).some(m => m.id === pickActor.id)) : [];
				const pickEncounter = pickEncounters.find(e => e.id === selectedElementID) ?? pickEncounters[pickEncounters.length - 1];
				const pickTotal = pickActor && pickAbility && pickSpend ? PlayerRollLogic.getTotalCost(pickAbility, pickActor, pickSpend, true) : 0;
				const pickPurse = pickResource ?
					{ name: pickResource.name, value: pickResource.value, canBeNegative: pickResource.canBeNegative, total: pickTotal }
					: pickEncounter ? { name: 'Malice', value: pickEncounter.malice, canBeNegative: false, total: pickTotal } : undefined;
				return (
					<div className='session-page-content-container'>
						<TacticalMapPanel
							key={map.id}
							map={map}
							display={TacticalMapDisplayType.DirectorEdit}
							encounters={session.encounters}
							heroes={mapHeroes}
							sourcebooks={props.sourcebooks}
							mode={PanelMode.Full}
							updateMap={props.updateMap}
							updateHero={props.updateHero}
							updateEncounter={props.updateEncounter}
							pings={playerHost.pings}
							onPing={(session.playerViewID === map.id) && (!!playerHost.code || secondScreen.open) ? (x, y, z) => playerHost.sendPing(map.id, x, y, z) : undefined}
							measures={playerHost.measures}
							onMeasure={(session.playerViewID === map.id) && (!!playerHost.code || secondScreen.open) ? playerHost.sendMeasure : undefined}
							onUseAbility={(creature, ability) => setDirectorPick({ mapID: map.id, actorID: creature.id, abilityID: ability.id, rollState: CaptainLogic.getStartingRollState(session.encounters, creature, ability), targetIDs: [] })}
							targetIDs={pick ? pick.targetIDs : undefined}
							footer={
								pick && pickActor && pickAbility ?
									<AbilityUseBar
										ability={pickAbility}
										actorName={PlayerRollLogic.getActorName(pickActor)}
										rollState={pick.rollState}
										onChangeRollState={rollState => setDirectorPick(p => p ? { ...p, rollState: rollState } : p)}
										targetCount={pick.targetIDs.length}
										reactionUsed={!!pickActor.state.reactionUsed}
										spend={pickSpend}
										onChangeSpend={pickPurse || pickHero ? spend => setDirectorPick(p => p ? { ...p, spend: spend } : p) : undefined}
										purse={pickPurse}
										surges={pickHero ? { value: pickHero.state.surges, each: PlayerRollLogic.getSurgeDamage(pickHero) } : undefined}
										onCancel={() => setDirectorPick(null)}
										onUse={() => {
											// What it does to its targets goes on the table, for the director to apply (hosting or not)
											playerHost.sendAbility(pick.actorID, pick.abilityID, pick.rollState, pick.mapID, pick.targetIDs, pickSpend);
											setDirectorPick(null);
										}}
									/>
									: null
							}
							onToggleTarget={pick ? id => setDirectorPick(p => p ? { ...p, targetIDs: p.targetIDs.includes(id) ? p.targetIDs.filter(t => t !== id) : [ ...p.targetIDs, id ] } : p) : undefined}
						/>
					</div>
				);
			}

			const regionMap = session.regionMaps.find(rm => rm.id === selectedElementID);
			if (regionMap) {
				return (
					<div className='session-page-content-container region-map'>
						<RegionMapPanel
							key={regionMap.id}
							map={regionMap}
							display='edit'
							sourcebooks={props.sourcebooks}
							onChange={props.updateRegionMap}
							pings={playerHost.pings}
							onPing={(session.playerViewID === regionMap.id) && (!!playerHost.code || secondScreen.open) ? (x, y) => playerHost.sendPing(regionMap.id, x, y) : undefined}
							onStart={(kind, element) => {
								switch (kind) {
									case 'encounter':
										props.startEncounter(element as Encounter).then(setSelectedElementID);
										break;
									case 'montage':
										props.startMontage(element as Montage).then(setSelectedElementID);
										break;
									case 'negotiation':
										props.startNegotiation(element as Negotiation).then(setSelectedElementID);
										break;
									case 'tactical-map':
										props.startMap(element as TacticalMap).then(setSelectedElementID);
										break;
								}
							}}
						/>
					</div>
				);
			}

			const counter = session.counters.find(c => c.id === selectedElementID);
			if (counter) {
				return (
					<div className='session-page-content-container'>
						<CounterRunPanel
							key={counter.id}
							counter={counter}
							onChange={props.updateCounter}
						/>
					</div>
				);
			}
		}

		const options = AdventureLogic.getContentOptions(session);
		if (options.length === 0) {
			return (
				<Empty text='Nothing is currently in progress.' />
			);
		}

		return null;
	};

	const getStartContent = () => {
		const startEncounter = (encounter: Encounter) => {
			props.startEncounter(encounter).then(setSelectedElementID);
		};

		const startMontage = (montage: Montage) => {
			props.startMontage(montage).then(setSelectedElementID);
		};

		const startNegotiation = (negotiation: Negotiation) => {
			props.startNegotiation(negotiation).then(setSelectedElementID);
		};

		const startMap = (map: TacticalMap) => {
			props.startMap(map).then(setSelectedElementID);
		};

		const startRegionMap = (map: RegionMap) => {
			props.startRegionMap(map).then(setSelectedElementID);
		};

		const startCounter = () => {
			const counter = {
				id: Utils.guid(),
				name: newCounterName || 'New Counter',
				description: '',
				value: newCounterValue
			};
			setNewCounterName('');
			setNewCounterValue(0);

			props.startCounter(counter).then(setSelectedElementID);
		};

		const exampleEncounters = [
			EncounterData.goblinAmbush,
			EncounterData.dragonAttack
		];

		const exampleMontages = [
			MontageData.fightFire,
			MontageData.infiltrateThePalace,
			MontageData.prepareForBattle,
			MontageData.trackTheFugitive,
			MontageData.wildernessRace
		];

		const exampleNegotiations = [
			NegotiationData.banditChief,
			NegotiationData.knight,
			NegotiationData.guildmaster,
			NegotiationData.warlord,
			NegotiationData.burgomaster,
			NegotiationData.virtuoso,
			NegotiationData.highPriest,
			NegotiationData.duke,
			NegotiationData.dragon,
			NegotiationData.monarch,
			NegotiationData.lich,
			NegotiationData.deity
		];

		switch (startElement) {
			case 'encounter':
				return (
					<Space orientation='vertical' style={{ width: '100%' }}>
						<div className='ds-text bold-text'>Your encounters:</div>
						{
							SourcebookLogic.getEncounters(props.sourcebooks).map(e => (
								<Button key={e.id} block={true} onClick={() => startEncounter(e)}>{e.name || 'Unnamed Encounter'}</Button>
							))
						}
						{
							SourcebookLogic.getEncounters(props.sourcebooks).length === 0 ?
								<Alert
									type='warning'
									showIcon={true}
									title='You have not created any encounters.'
									action={<Button type='text' title='Encounters' icon={<ReadOutlined />} onClick={() => navigation.goToLibrary('encounter')} />}
								/>
								: null
						}
						<div className='ds-text bold-text'>Example encounters:</div>
						<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '10px' }}>
							{
								exampleEncounters.map(e => (
									<Button key={e.id} block={true} onClick={() => startEncounter(e)}>{e.name}</Button>
								))
							}
						</div>
					</Space>
				);
			case 'montage':
				return (
					<Space orientation='vertical' style={{ width: '100%' }}>
						<div className='ds-text bold-text'>Your montages:</div>
						{
							SourcebookLogic.getMontages(props.sourcebooks).map(m => (
								<Button key={m.id} block={true} onClick={() => startMontage(m)}>{m.name || 'Unnamed Montage'}</Button>
							))
						}
						{
							SourcebookLogic.getMontages(props.sourcebooks).length === 0 ?
								<Alert
									type='warning'
									showIcon={true}
									title='You have not created any montages.'
									action={<Button type='text' title='Montages' icon={<ReadOutlined />} onClick={() => navigation.goToLibrary('montage')} />}
								/>
								: null
						}
						<div className='ds-text bold-text'>Example montages:</div>
						<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '10px' }}>
							{
								exampleMontages.map(m => (
									<Button key={m.id} block={true} onClick={() => startMontage(m)}>{m.name}</Button>
								))
							}
						</div>
					</Space>
				);
			case 'negotiation':
				return (
					<Space orientation='vertical' style={{ width: '100%' }}>
						<div className='ds-text bold-text'>Your negotiations:</div>
						{
							SourcebookLogic.getNegotiations(props.sourcebooks).map(n => (
								<Button key={n.id} block={true} onClick={() => startNegotiation(n)}>{n.name || 'Unnamed Negotiation'}</Button>
							))
						}
						{
							SourcebookLogic.getNegotiations(props.sourcebooks).length === 0 ?
								<Alert
									type='warning'
									showIcon={true}
									title='You have not created any negotiations.'
									action={<Button type='text' title='Negotiations' icon={<ReadOutlined />} onClick={() => navigation.goToLibrary('negotiation')} />}
								/>
								: null
						}
						<div className='ds-text bold-text'>Example negotiations:</div>
						<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '10px' }}>
							{
								exampleNegotiations.map(n => (
									<Button key={n.id} block={true} onClick={() => startNegotiation(n)}>{n.name}</Button>
								))
							}
						</div>
					</Space>
				);
			case 'map':
				return (
					<Space orientation='vertical' style={{ width: '100%' }}>
						<div className='ds-text bold-text'>Your maps:</div>
						{
							SourcebookLogic.getTacticalMaps(props.sourcebooks).map(tm => (
								<Button key={tm.id} block={true} onClick={() => startMap(tm)}>{tm.name || 'Unnamed Map'}</Button>
							))
						}
						{
							SourcebookLogic.getTacticalMaps(props.sourcebooks).length === 0 ?
								<Alert
									type='warning'
									showIcon={true}
									title='You have not created any maps.'
									action={<Button type='text' title='Maps' icon={<ReadOutlined />} onClick={() => navigation.goToLibrary('tactical-map')} />}
								/>
								: null
						}
					</Space>
				);
			case 'region-map':
				return (
					<Space orientation='vertical' style={{ width: '100%' }}>
						<div className='ds-text bold-text'>Your regional maps:</div>
						{
							SourcebookLogic.getRegionMaps(props.sourcebooks).map(rm => (
								<Button key={rm.id} block={true} onClick={() => startRegionMap(rm)}>{rm.name || 'Unnamed Regional Map'}</Button>
							))
						}
						{
							SourcebookLogic.getRegionMaps(props.sourcebooks).length === 0 ?
								<Alert
									type='warning'
									showIcon={true}
									title='You have not created any regional maps.'
									action={<Button type='text' title='Regional Maps' icon={<ReadOutlined />} onClick={() => navigation.goToLibrary('region-map')} />}
								/>
								: null
						}
					</Space>
				);
			case 'counter':
				return (
					<Space orientation='vertical' style={{ width: '100%' }}>
						<div className='ds-text bold-text'>Create a new counter:</div>
						<TextInput
							placeholder='Counter Name'
							allowClear={true}
							value={newCounterName}
							onChange={setNewCounterName}
						/>
						<NumberSpin label='Starting Value' value={newCounterValue} onChange={setNewCounterValue} />
						<Button block={true} onClick={() => startCounter()}>Create counter</Button>
					</Space>
				);
		}
	};

	// The victories the encounter is worth by its objective and its difficulty for the heroes who fought it, or none if they lost
	const getEncounterWorth = (encounter: Encounter, bonuses: string[]) => {
		const getParty = () => {
			const party = SessionLogic.getPlayingParty(encounter);
			if (party) {
				return party;
			}

			const encounterOptions = OptionsLogic.forEncounter(settings, encounter);
			return {
				count: OptionsLogic.getHeroCount(encounterOptions, heroes),
				level: OptionsLogic.getHeroLevel(encounterOptions, heroes),
				victories: OptionsLogic.getHeroVictories(encounterOptions, heroes)
			};
		};

		const difficulty = EncounterDifficultyLogic.assess(encounter, props.sourcebooks, getParty()).difficulty;
		const outcome = EncounterLogic.getEncounterVictory(encounter);
		return {
			difficulty: difficulty,
			outcome: outcome,
			bonuses: outcome === 'monsters' ? [] : EncounterObjectiveLogic.getBonuses(encounter, difficulty),
			victories: EncounterObjectiveLogic.getAwardedVictories(encounter, difficulty, outcome, bonuses)
		};
	};

	const finish = () => {
		if (selectedElementID) {
			const encounter = session.encounters.find(e => e.id === selectedElementID);
			if (encounter && (encounter.heroes.length > 0)) {
				const met = getEncounterWorth(encounter, []).bonuses.filter(b => b.met).map(b => b.id);
				setFinishingEncounter(encounter);
				setBonusIDs(met);
				setEncounterRewards({ ...Utils.copy(emptyRewards), victories: getEncounterWorth(encounter, met).victories });
				return;
			}

			finishSessionElement(selectedElementID);
		}
	};

	const setBonus = (id: string, value: boolean) => {
		if (!finishingEncounter) {
			return;
		}

		const ids = value ? [ ...bonusIDs.filter(b => b !== id), id ] : bonusIDs.filter(b => b !== id);
		setBonusIDs(ids);
		setEncounterRewards({ ...encounterRewards, victories: getEncounterWorth(finishingEncounter, ids).victories });
	};

	const finishSessionElement = (id: string, heroTokens = 0) => {
		const nextID = props.finishSessionElement(id, heroTokens);
		setSelectedElementID(nextID);
	};

	const setReward = (field: keyof EncounterRewards, value: number) => {
		const copy = Utils.copy(encounterRewards);
		copy[field] = value;
		setEncounterRewards(copy);
	};

	// The rewards have been given, and the drawer stays for a moment while each hero's Victories go up, one after another
	const [ rewardsGiven, setRewardsGiven ] = useState(false);
	const [ victoriesCounted, setVictoriesCounted ] = useState(0);

	const closeEncounterRewards = () => {
		setRewardsGiven(false);
		setVictoriesCounted(0);
		setFinishingEncounter(null);
		setEncounterRewards(Utils.copy(emptyRewards));
		setBonusIDs([]);
	};

	const heroesToCount = rewardsGiven && finishingEncounter ? finishingEncounter.heroes.length : 0;
	useEffect(() => {
		if (heroesToCount === 0) {
			return;
		}
		const done = victoriesCounted >= heroesToCount;
		const timer = setTimeout(() => {
			if (done) {
				closeEncounterRewards();
			} else {
				setVictoriesCounted(victoriesCounted + 1);
			}
		}, done ? 550 : Math.min(150, 600 / heroesToCount));
		return () => clearTimeout(timer);
	}, [ heroesToCount, victoriesCounted ]);

	const finishEncounter = () => {
		if (!finishingEncounter || rewardsGiven) {
			// They've already been given: there's no need to wait for the count
			closeEncounterRewards();
			return;
		}

		finishingEncounter.heroes.forEach(hero => {
			const copy = Utils.copy(hero);
			copy.state.victories += encounterRewards.victories;
			copy.state.wealth += encounterRewards.wealth;
			copy.state.renown += encounterRewards.renown;
			// The fight is over, so it's nobody's turn (what players are shown goes by this)
			copy.state.encounterState = 'ready';
			props.updateHero(copy);
		});

		// Hero tokens are the party's: they go on the table
		finishSessionElement(finishingEncounter.id, encounterRewards.heroTokens);
		if ((getMotion() === 'full') && (encounterRewards.victories > 0)) {
			setRewardsGiven(true);
		} else {
			closeEncounterRewards();
		}
	};

	const getEncounterRewards = () => {
		if (!finishingEncounter) {
			return null;
		}

		return (
			<Drawer open={!!finishingEncounter} onClose={closeEncounterRewards} closeIcon={null} size={500}>
				<Modal
					toolbar={
						<Space>
							<Button type='primary' onClick={finishEncounter}>Finish Encounter</Button>
							<Button disabled={rewardsGiven} onClick={closeEncounterRewards}>Cancel</Button>
						</Space>
					}
					content={
						<Space orientation='vertical' style={{ width: '100%', padding: '0 20px 20px 20px', pointerEvents: rewardsGiven ? 'none' : undefined }}>
							<HeaderText level={1}>Encounter Rewards</HeaderText>
							<div className='ds-text'>
								Choose the rewards to grant to each hero in {finishingEncounter.name || 'this encounter'}.
							</div>
							{
								(() => {
									const worth = getEncounterWorth(finishingEncounter, bonusIDs);
									const objective = finishingEncounter.objective ? EncounterObjectiveLogic.getObjective(finishingEncounter.objective.objectiveID) : null;
									const reason = objective ? EncounterObjectiveLogic.getStatus(finishingEncounter).reason : null;
									if (worth.outcome === 'monsters') {
										return (
											<Alert
												type='warning'
												showIcon={true}
												title={objective ? `The heroes failed the objective${reason ? ` (${reason.toLowerCase()})` : ''}, so no victories are awarded by default.` : 'The heroes were defeated, so no victories are awarded by default.'}
											/>
										);
									}
									return (
										<>
											<Alert
												type='info'
												showIcon={true}
												title={`This was ${/^[aeiou]/i.test(worth.difficulty) ? 'an' : 'a'} ${worth.difficulty.toLowerCase()} encounter${objective ? ` (${objective.name})` : ''}, worth ${worth.victories} ${worth.victories === 1 ? 'victory' : 'victories'} for each hero.${worth.outcome === null ? (objective ? ' The objective hasn\'t been met yet.' : ' The fight isn\'t over yet.') : ''}`}
											/>
											{
												worth.bonuses.length > 0 ?
													<Space orientation='vertical' style={{ width: '100%' }}>
														<HeaderText>Bonus Victories</HeaderText>
														<div className='ds-text dimmed-text'>The heroes earn 2 victories if:</div>
														{
															worth.bonuses.map(b => (
																<Checkbox
																	key={b.id}
																	checked={bonusIDs.includes(b.id)}
																	onChange={e => setBonus(b.id, e.target.checked)}
																>
																	{b.label}
																</Checkbox>
															))
														}
													</Space>
													: null
											}
										</>
									);
								})()
							}
							<Space orientation='vertical' style={{ width: '100%' }}>
								<HeaderText>Heroes</HeaderText>
								{
									finishingEncounter.heroes.map((hero, n) => (
										<Flex key={hero.id} align='center' justify='space-between' gap={10} className='reward-hero-row'>
											<div className='ds-text bold-text'>{hero.name || 'Unnamed Hero'}</div>
											<div className='ds-text compact-text'>
												Victories <CountingNumber value={hero.state.victories + (n < victoriesCounted ? encounterRewards.victories : 0)} showChange={true} />{(encounterRewards.victories > 0) && !rewardsGiven ? ` → ${hero.state.victories + encounterRewards.victories}` : ''}; Wealth {hero.state.wealth}; Renown {hero.state.renown}
											</div>
										</Flex>
									))
								}
							</Space>
							<Space orientation='vertical' style={{ width: '100%' }}>
								<HeaderText>Individual Rewards</HeaderText>
								<NumberSpin
									label='Victories'
									min={0}
									value={encounterRewards.victories}
									onChange={value => setReward('victories', value)}
								/>
								<NumberSpin
									label='Wealth'
									min={0}
									value={encounterRewards.wealth}
									onChange={value => setReward('wealth', value)}
								/>
								<NumberSpin
									label='Renown'
									min={0}
									value={encounterRewards.renown}
									onChange={value => setReward('renown', value)}
								/>
								<HeaderText>Party Rewards</HeaderText>
								<NumberSpin
									label='Hero Tokens'
									min={0}
									value={encounterRewards.heroTokens}
									onChange={value => setReward('heroTokens', value)}
								/>
								<div className='ds-text dimmed-text'>
									The party has {session.heroTokens === 1 ? '1 hero token' : `${session.heroTokens} hero tokens`}{(encounterRewards.heroTokens > 0) && !rewardsGiven ? `; this makes ${session.heroTokens + encounterRewards.heroTokens}` : ''}. They're on the table.
								</div>
							</Space>
						</Space>
					}
					onClose={closeEncounterRewards}
				/>
			</Drawer>
		);
	};

	// While hosting, show how many players are connected
	const hostingLabel = playerHost.code ? `Hosting (${playerHost.players.length})` : 'Hosting';

	// The party, who can be asked for things on the table
	const tableHeroes = playerHost.campaignHeroes.map(h => ({ id: h.id, name: h.name || 'Unnamed Hero' }));
	// Who the director can spend hero tokens for: the party, or (without a campaign) the heroes in the session's encounters
	const tokenHeroes = tableHeroes.length > 0
		? tableHeroes
		: session.encounters.flatMap(e => e.heroes)
			.filter((h, n, all) => all.findIndex(x => x.id === h.id) === n)
			.map(h => ({ id: h.id, name: h.name || 'Unnamed Hero' }));
	// The sidebar shows while hosting, or while something is on the table (such as what an ability did, to apply, or hero tokens)
	const showSidebar = !!playerHost.code || (playerHost.table.length > 0) || (playerHost.heroTokens > 0);

	return (
		<ErrorBoundary>
			<div className='session-director-page'>
				<AppHeader subheader='Session'>
					<ButtonGroup
						buttons={[
							{
								type: 'dropdown',
								label: isSmall ? undefined : 'Start',
								tooltip: 'Start',
								icon: <PlayCircleOutlined />,
								primary: true,
								popover: (
									<div style={{ width: '500px', display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '500px', overflowY: 'auto' }}>
										<Segmented
											name='startelements'
											block={true}
											options={[ 'encounter', 'montage', 'negotiation', 'map', 'region-map', 'counter' ].map(o => ({ value: o, label: Format.elementKind(o) }))}
											value={startElement}
											onChange={setStartElement}
										/>
										{getStartContent()}
									</div>
								)
							},
							{ type: 'danger', label: isSmall ? undefined : 'Finish', disabled: !selectedElementID, onClick: finish },
							{ type: 'button', label: isSmall ? undefined : 'Open Second Screen', tooltip: 'Open Second Screen', disabled: secondScreen.open, onClick: secondScreen.openSecondScreen },
							playerHost.available ? { type: 'button', label: isSmall ? undefined : 'Campaigns', tooltip: 'Campaigns', onClick: props.showCampaigns } : null,
							playerHost.available ? { type: 'button', label: isSmall ? undefined : hostingLabel, tooltip: hostingLabel, icon: playerHost.code ? <CheckCircleFilled style={{ color: 'rgb(0, 120, 0)' }} /> : undefined, onClick: props.showHosting } : null,
							(secondScreen.open || !!playerHost.code) ? { type: 'button', label: isSmall ? undefined : 'Sharing', tooltip: 'Sharing', onClick: props.showSharing } : null
						]}
					/>
				</AppHeader>
				<div className='session-director-page-body'>
					<ErrorBoundary>
						<div className='session-director-page-content'>
							{getSelector()}
							{getSelectedContent()}
						</div>
					</ErrorBoundary>
					{
						showSidebar ?
							<ErrorBoundary>
								<div className='session-director-page-chat'>
									<div className='session-director-page-table'>
										<TablePanel
											items={playerHost.table}
											viewer={DIRECTOR_VIEWER}
											sourcebooks={props.sourcebooks}
											heroes={tableHeroes}
											onRollInitiative={playerHost.rollInitiative}
											onResolveOutcome={playerHost.resolveOutcome}
											onRemove={playerHost.removeTableItem}
											onRequestRoll={playerHost.code ? playerHost.requestRoll : undefined}
											onRequestPoll={playerHost.code ? playerHost.requestPoll : undefined}
											onOfferItems={playerHost.code ? playerHost.offerItems : undefined}
											heroTokens={playerHost.heroTokens}
											tokenHeroes={tokenHeroes}
											onSpendHeroTokens={playerHost.spendHeroTokens}
											onSetHeroTokens={playerHost.setHeroTokens}
										/>
									</div>
									{
										playerHost.code ?
											<>
												<HeaderText>Chat</HeaderText>
												<PlayerChatPanel
													entries={playerHost.chat}
													selfID={DIRECTOR_CHAT_ID}
													viewer={DIRECTOR_VIEWER}
													recipients={playerHost.chatRecipients}
													onSend={playerHost.sendChat}
													onRoll={(spec, _characteristic, rollState, modifier) => playerHost.sendRoll(spec, rollState, modifier)}
													sourcebooks={props.sourcebooks}
													heroes={[ ...(session.encounters.flatMap(e => e.heroes)), ...heroes ]}
												/>
											</>
											: null
									}
								</div>
							</ErrorBoundary>
							: null
					}
				</div>
				<AppFooter
					page='session'
					hero={null}
					params={props.params}
				/>
				{getEncounterRewards()}
			</div>
		</ErrorBoundary>
	);
};
