import { Alert, Button, Drawer, Input, Space } from 'antd';
import { AppFooter, FooterParams } from '@/components/panels/app-footer/app-footer';
import { LogoutOutlined, ThunderboltOutlined, UserOutlined } from '@ant-design/icons';
import { PlayerAbilitiesModal, PlayerCreaturePage } from '@/components/modals/player-abilities/player-abilities-modal';
import { PlayerConnection, getClientID, getPlayerJoinStatusText, usePlayerJoinContext } from '@/hooks/use-player-join';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { TableLogic, TableViewer } from '@/logic/table-logic';
import { useHeroes, useSourcebooks } from '@/contexts/data-context';
import { Ability } from '@/models/ability';
import { AbilitySpend } from '@/models/player-chat';
import { AbilityUseBar } from '@/components/panels/ability-use-bar/ability-use-bar';
import { AppHeader } from '@/components/panels/app-header/app-header';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { Characteristic } from '@/enums/characteristic';
import { ChooseHeroModal } from '@/components/modals/choose-hero/choose-hero-modal';
import { CreatureLogic } from '@/logic/creature-logic';
import { Empty } from '@/components/controls/empty/empty';
import { EncounterGroupColors } from '@/data/encounter-group-colors';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { FeatureFlags } from '@/utils/feature-flags';
import { GroupColorDot } from '@/components/controls/group-color/group-color';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { Modal } from '@/components/modals/modal/modal';
import { Monster } from '@/models/monster';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerChatPanel } from '@/components/panels/player-chat/player-chat-panel';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { PlayerViewContent } from '@/components/panels/player-view-content/player-view-content';
import { RollState } from '@/enums/roll-state';
import { Sourcebook } from '@/models/sourcebook';
import { TablePanel } from '@/components/panels/table/table-panel';
import { TurnBanner } from '@/components/panels/turn-banner/turn-banner';
import { Utils } from '@/utils/utils';
import { useIsSmall } from '@/hooks/use-is-small';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useParams } from 'react-router';

import './session-join-page.scss';

const PLAYER_NAME_KEY = 'forgesteel-player-name';

// The ability a player is using (choosing its targets), kept for this tab so it survives the page reloading
const USING_KEY = 'forgesteel-player-using';

interface UsingPick {
	/** The session it's in, so it isn't carried into another */
	code: string;
	abilityID: string;
	/** Who's using it, when it isn't the hero: a creature the hero controls */
	actorID?: string;
	rollState: RollState;
	/** The minis chosen as its targets */
	targetIDs: string[];
	/** What's spent on it beyond its own cost */
	spend?: AbilitySpend;
}

const getStoredPick = (code: string): UsingPick | null => {
	try {
		const pick = JSON.parse(sessionStorage.getItem(USING_KEY) ?? 'null') as UsingPick | null;
		return pick && (pick.code === code) && (typeof pick.abilityID === 'string') && Array.isArray(pick.targetIDs) ? pick : null;
	} catch {
		return null;
	}
};

const storePick = (pick: UsingPick | null) => {
	if (pick) {
		sessionStorage.setItem(USING_KEY, JSON.stringify(pick));
	} else {
		sessionStorage.removeItem(USING_KEY);
	}
};

interface FrameProps {
	params: FooterParams;
	header?: ReactNode;
	status?: ReactNode;
	children: ReactNode;
}

/**
 * The page around the join form and the joined view; each supplies its own header buttons.
 */
const JoinPageFrame = (props: FrameProps) => {
	return (
		<ErrorBoundary>
			<div className='session-join-page'>
				<AppHeader subheader='Forge Steel'>
					{props.header}
				</AppHeader>
				<ErrorBoundary>
					<div className='session-join-page-content'>
						{props.children}
					</div>
				</ErrorBoundary>
				<AppFooter
					page='player-view'
					hero={null}
					params={props.params}
					status={props.status}
				/>
			</div>
		</ErrorBoundary>
	);
};

interface JoinedProps {
	connection: PlayerConnection;
	sourcebooks: Sourcebook[];
	params: FooterParams;
}

const Joined = (props: JoinedProps) => {
	const isSmall = useIsSmall();
	const { session, status, error, chat, table, participants, sendChat, sendRoll, heroes, claimHero, hero, rules, submitHero, submitResult, syncNotice, clearSyncNotice, leaveSession } = props.connection;
	// Who's looking at the table: this player, as the hero they're playing (if any)
	const viewer: TableViewer = { director: false, heroID: hero ? hero.id : null };
	// This device's own heroes, any of which the player can bring into the campaign
	const ownHeroes = useHeroes();
	const ownSourcebooks = useSourcebooks();
	// The hero this player is playing, for speaking as it in chat
	const chatHero = useMemo(
		() => hero ?
			{
				name: hero.name || 'Unnamed Hero',
				languages: HeroLogic.getLanguages(hero, [ ...props.sourcebooks, ...ownSourcebooks ]).map(l => l.name),
				characteristics: Object.fromEntries(Object.values(Characteristic).map(ch => [ ch, CreatureLogic.getCharacteristic(hero, ch) ]))
			}
			: null,
		[ hero, props.sourcebooks, ownSourcebooks ]
	);
	const [ choosingHero, setChoosingHero ] = useState(false);
	// The hero's abilities: the list open to pick one, and the one picked (with its edges or banes, and the minis chosen as its targets)
	const [ choosingAbility, setChoosingAbility ] = useState(false);
	// The list's tabs: the Abilities button opens it on their abilities, double-clicking their mini on their vitals
	const [ drawerPage, setDrawerPage ] = useState<PlayerCreaturePage>('Abilities');
	// Waiting for the director to end the hero's turn, after the player said so
	const [ endingTurn, setEndingTurn ] = useState(false);
	// (Kept for this tab, with the session's code, so that if the page reloads mid-pick the player carries on where they were)
	const code = props.connection.joined?.code ?? '';
	const [ usingPick, setUsingPick ] = useState<UsingPick | null>(() => getStoredPick(code));
	useEffect(() => storePick(usingPick), [ usingPick ]);
	// Who the player is acting as: their hero, or a creature their hero controls (picked in the abilities list, or by clicking its mini); null for the hero
	const [ actorID, setActorID ] = useState<string | null>(null);
	const actors = useMemo(() => hero ? PlayerRollLogic.getActors(hero) : [], [ hero ]);
	const actor = actors.find(a => a.id === actorID) ?? hero;
	const getAbilities = (creature: Hero | Monster | null) => creature ? PlayerRollLogic.getUsableAbilities(creature, [ ...props.sourcebooks, ...ownSourcebooks ]) : [];
	const abilities = useMemo(
		() => getAbilities(actor),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[ actor, props.sourcebooks, ownSourcebooks ]
	);
	// The ability being used, once whoever's using it (with it) is here
	const pickActor = usingPick ? (actors.find(a => a.id === (usingPick.actorID ?? hero?.id)) ?? null) : null;
	const usingAbility = usingPick && pickActor ? (getAbilities(pickActor).find(a => a.ability.id === usingPick.abilityID)?.ability ?? null) : null;
	const using = usingPick && usingAbility ? { ability: usingAbility, rollState: usingPick.rollState, targetIDs: usingPick.targetIDs, spend: PlayerRollLogic.sanitizeSpend(usingPick.spend, usingAbility) } : null;
	const finished = [ 'removed', 'stopped', 'outdated', 'director-outdated' ].includes(status);
	const clientID = getClientID();

	const yourHero = heroes.find(h => h.yours) ?? null;
	// A hero already in the party is chosen from the party, unless it's this player's, when their copy can replace the director's
	const bringable = ownHeroes.filter(own => !heroes.some(h => (h.id === own.id) && !h.yours));
	// The hero button is also where the player sees (and changes) their colour, so it's always there
	const heroLabel = yourHero ? yourHero.name : 'Choose a hero';
	// Everyone's colour comes with the participants list; the player's own is the one under their client ID
	const colorKey = (value: string | undefined) => EncounterGroupColors.find(c => c.value === value)?.key;
	const myColor = colorKey(participants.find(p => p.id === clientID)?.color);
	const takenColors = Object.fromEntries(
		participants
			.filter(p => (p.id !== clientID) && !!colorKey(p.color))
			.map(p => [ colorKey(p.color)!, p.heroName ? `${p.heroName} (${p.name})` : p.name ])
	);

	const leaveLabel = finished ? 'Back' : 'Leave';

	// Whether this player has sent an X-card, to tell them it's gone
	const [ xCardSent, setXCardSent ] = useState(false);
	// On a phone, whether the table is open
	const [ showingTable, setShowingTable ] = useState(false);
	const isNarrow = useMediaQuery('(max-width: 767px)');
	const tableWaiting = TableLogic.getWaitingCount(table, viewer);
	// The table shows while anything is on it, the party's hero tokens included
	const heroTokens = props.connection.heroTokens;
	const showTable = (table.length > 0) || (heroTokens > 0);

	const getTablePanel = () => (
		<TablePanel
			items={table}
			viewer={viewer}
			sourcebooks={[ ...props.sourcebooks, ...ownSourcebooks ]}
			disabled={status !== 'connected'}
			characteristics={chatHero ? chatHero.characteristics : null}
			onRoll={sendRoll}
			onRollInitiative={props.connection.sendInitiativeRoll}
			onVote={props.connection.sendPollVote}
			onTake={hero ? props.connection.sendItemTake : undefined}
			heroTokens={props.connection.heroTokens}
			tokenHeroes={hero ? [ { id: hero.id, name: hero.name || 'Unnamed Hero' } ] : []}
			onSpendHeroTokens={hero ? (_heroID, spend) => props.connection.sendHeroTokenSpend(spend) : undefined}
		/>
	);
	const sendXCard = () => {
		props.connection.sendXCard();
		setXCardSent(true);
	};
	const xCardPopover = (
		<div className='session-join-x-card'>
			<div className='ds-text'>
				Send an X-card if you'd like the game to move on from what's happening now.
				Your director is told that someone sent it, but not who, and you don't need to explain why.
			</div>
			{xCardSent ? <Alert type='success' showIcon={true} title='Sent. Your director has been told.' /> : null}
			<Button danger={true} block={true} disabled={status !== 'connected'} onClick={sendXCard}>
				{xCardSent ? 'Send another' : 'Send an X-card'}
			</Button>
		</div>
	);
	const canUseAbilities = !!hero && (status === 'connected');
	// Targets are minis on the shared map, so there are only targets to choose when a map is shared
	const mapShared = !!session && session.tacticalMaps.some(m => m.id === session.playerViewID);
	const usingNow = canUseAbilities ? using : null;
	// A hero pays for what they use, and can spend more on it; a creature they control doesn't
	const usingHero = usingNow && hero && pickActor && (pickActor.id === hero.id) ? hero : null;
	const usingPurse = usingHero ? HeroLogic.getHeroicResources(usingHero).find(r => r.type === 'heroic') : undefined;
	// It's the player's turn when the director has started their hero's turn in the encounter
	const isTurn = !!hero && canUseAbilities && (hero.state.encounterState === 'current');
	const endingTurnNow = isTurn && endingTurn;

	// Once the turn has moved on, End turn is ready for the hero's next turn
	useEffect(() => {
		if (!isTurn) {
			setEndingTurn(false);
		}
	}, [ isTurn ]);

	const endTurn = () => {
		setEndingTurn(true);
		props.connection.sendEndTurn();
	};

	const pickAbility = (ability: Ability) => {
		const pick: UsingPick = { code: code, abilityID: ability.id, rollState: RollState.Standard, targetIDs: [] };
		if (actor && hero && (actor.id !== hero.id)) {
			pick.actorID = actor.id;
		}
		setUsingPick(pick);
		setChoosingAbility(false);
	};

	// Clicking one of their own minis makes that creature the one they act as
	const selectMini = (contentID: string) => {
		if (actors.some(a => a.id === contentID)) {
			setActorID(contentID === hero?.id ? null : contentID);
		}
	};

	const openAbilities = () => {
		setDrawerPage('Abilities');
		setChoosingAbility(true);
	};

	// Double-clicking one of their own minis opens that creature's vitals
	const openMini = (contentID: string) => {
		if (actors.some(a => a.id === contentID)) {
			setActorID(contentID === hero?.id ? null : contentID);
			setDrawerPage('Vitals');
			setChoosingAbility(true);
		}
	};

	// The player changes the vitals of their hero, or of a creature their hero controls (which lives in the hero)
	const changeCreature = (creature: Hero | Monster) => {
		if (!hero) {
			return;
		}
		if (CreatureLogic.isHero(creature)) {
			props.connection.updateHero(creature);
			return;
		}
		const copy = Utils.copy(hero);
		copy.state.controlledSlots.forEach(slot => {
			const index = slot.monsters.findIndex(m => m.id === creature.id);
			if (index !== -1) {
				slot.monsters[index] = creature;
			}
		});
		props.connection.updateHero(copy);
	};

	const toggleTarget = (miniID: string) => {
		setUsingPick(u => u ? { ...u, targetIDs: u.targetIDs.includes(miniID) ? u.targetIDs.filter(id => id !== miniID) : [ ...u.targetIDs, miniID ] } : u);
	};

	const submitAbility = () => {
		if (usingNow) {
			props.connection.sendAbility(usingNow.ability.id, usingNow.rollState, mapShared ? usingNow.targetIDs : [], usingPick?.actorID, usingHero ? usingNow.spend : undefined);
			setUsingPick(null);
		}
	};
	// The Abilities button says whose abilities it shows, when it isn't the hero's
	const abilitiesLabel = actor && hero && (actor.id !== hero.id) ? `Abilities · ${PlayerRollLogic.getActorName(actor)}` : 'Abilities';
	const header = (
		<ButtonGroup
			buttons={[
				canUseAbilities && !finished ? { type: 'button', label: isSmall ? undefined : abilitiesLabel, tooltip: abilitiesLabel, icon: <ThunderboltOutlined />, onClick: openAbilities } : null,
				!finished ? { type: 'button', label: isSmall ? undefined : heroLabel, tooltip: heroLabel, icon: myColor ? <GroupColorDot color={myColor} /> : <UserOutlined />, primary: !yourHero && ((heroes.length > 0) || !!rules), onClick: () => setChoosingHero(true) } : null,
				!finished ? { type: 'dropdown', label: isSmall ? undefined : 'Safety', tooltip: 'Safety', popover: xCardPopover } : null,
				{ type: 'button', label: isSmall ? undefined : leaveLabel, tooltip: leaveLabel, icon: <LogoutOutlined />, onClick: leaveSession }
			]}
		/>
	);

	return (
		<JoinPageFrame
			params={props.params}
			header={header}
		>
			<div className='session-join-joined'>
				{
					error === 'peer-connect-failed' ?
						<Alert
							type='warning'
							showIcon={true}
							title={
								<span>
									This device couldn't connect to your director's. This usually happens on mobile data, or on networks that block direct connections. <a href='#/help/faq-connected-players'>Find out more</a>.
								</span>
							}
						/>
						: null
				}
				{
					status === 'away' ?
						<Alert type='info' showIcon={true} title={getPlayerJoinStatusText('away')} />
						: null
				}
				{
					syncNotice && !finished ?
						<Alert type={syncNotice.type} showIcon={true} closable={{ onClose: clearSyncNotice }} title={syncNotice.text} />
						: null
				}
				{
					submitResult && !finished ?
						<Alert
							type={submitResult.problems.length === 0 ? 'success' : 'warning'}
							showIcon={true}
							closable={true}
							title={
								submitResult.problems.length === 0 ?
									`${submitResult.heroName || 'Your hero'} is in the party, and you're playing them.`
									:
									(
										submitResult.update ?
											`Your changes to ${submitResult.heroName || 'your hero'} weren't accepted by your director's app: ${submitResult.problems.join(' ')}`
											:
											`Your director's app didn't accept ${submitResult.heroName || 'your hero'}: ${submitResult.problems.join(' ')}`
									)
							}
						/>
						: null
				}
				<div className='session-join-body'>
					<div className='session-join-main'>
						{
							// On a phone there's no room for the table beside the map: a bar says what's on it, and opens it
							showTable && isNarrow ?
								<div className='session-join-table-bar' data-waiting={tableWaiting > 0 || undefined}>
									<span>
										<b>Table</b>: {[
											heroTokens > 0 ? (heroTokens === 1 ? '1 hero token' : `${heroTokens} hero tokens`) : null,
											table.length > 0 ? (table.length === 1 ? '1 item' : `${table.length} items`) : null,
											tableWaiting > 0 ? `${tableWaiting} waiting on you` : null
										].filter(Boolean).join(', ')}
									</span>
									<Button size='small' type={tableWaiting > 0 ? 'primary' : 'default'} onClick={() => setShowingTable(true)}>Open</Button>
								</div>
								: null
						}
						<div className='session-join-content'>
							{session ? <TurnBanner session={session} heroID={yourHero?.id} /> : null}
							{
								session ?
									<PlayerViewContent
										session={session}
										sourcebooks={props.sourcebooks}
										heroID={yourHero?.id}
										onMoveMini={props.connection.moveMini}
										pings={props.connection.pings}
										onPing={props.connection.sendPing}
										measures={props.connection.measures}
										onMeasure={props.connection.sendMeasure}
										targetIDs={usingNow ? usingNow.targetIDs : undefined}
										onToggleTarget={usingNow ? toggleTarget : undefined}
										onSelectMini={selectMini}
										onOpenMini={openMini}
									/>
									:
									<Empty text={finished ? getPlayerJoinStatusText(status) : 'Waiting for your director...'} />
							}
						</div>
						{
							isTurn ?
								<div className='session-join-turn-bar'>
									<div className='session-join-turn-bar-text'>
										<b>It's your turn</b>
										<span className='ds-text dimmed-text'> · Move, use abilities, then end your turn</span>
									</div>
									<Button type='primary' loading={endingTurnNow} onClick={endTurn}>End turn</Button>
								</div>
								: null
						}
						{
							usingNow ?
								<AbilityUseBar
									ability={usingNow.ability}
									actorName={pickActor && (pickActor.id !== hero?.id) ? PlayerRollLogic.getActorName(pickActor) : undefined}
									rollState={usingNow.rollState}
									onChangeRollState={rollState => setUsingPick(u => u ? { ...u, rollState: rollState } : u)}
									targetCount={mapShared ? usingNow.targetIDs.length : null}
									reactionUsed={!!pickActor?.state.reactionUsed}
									spend={usingNow.spend}
									onChangeSpend={usingHero ? spend => setUsingPick(u => u ? { ...u, spend: spend } : u) : undefined}
									purse={usingPurse && usingHero ? { name: usingPurse.name, value: usingPurse.value, canBeNegative: usingPurse.canBeNegative, total: PlayerRollLogic.getTotalCost(usingNow.ability, usingHero, usingNow.spend, true) } : undefined}
									surges={usingHero ? { value: usingHero.state.surges, each: PlayerRollLogic.getSurgeDamage(usingHero) } : undefined}
									onCancel={() => setUsingPick(null)}
									onUse={submitAbility}
								/>
								: null
						}
					</div>
					{
						showTable && !isNarrow ?
							<div className='session-join-table'>
								{getTablePanel()}
							</div>
							: null
					}
					<div className='session-join-chat'>
						<HeaderText>Chat</HeaderText>
						<PlayerChatPanel
							entries={chat}
							selfID={clientID}
							viewer={viewer}
							recipients={PlayerChatLogic.getRecipients(participants, clientID)}
							disabled={status !== 'connected'}
							hero={chatHero}
							onSend={sendChat}
							onRoll={sendRoll}
							sourcebooks={[ ...props.sourcebooks, ...ownSourcebooks ]}
							heroes={hero ? [ hero ] : []}
						/>
					</div>
				</div>
			</div>
			<Drawer open={showingTable && isNarrow && showTable} onClose={() => setShowingTable(false)} closeIcon={null} size={500} destroyOnHidden={true}>
				<Modal content={getTablePanel()} onClose={() => setShowingTable(false)} />
			</Drawer>
			<Drawer open={choosingAbility && canUseAbilities && !finished} onClose={() => setChoosingAbility(false)} closeIcon={null} size={500} destroyOnHidden={true}>
				{
					actor ?
						<PlayerAbilitiesModal
							creature={actor}
							actors={actors}
							onChangeActor={id => setActorID(id === hero?.id ? null : id)}
							abilities={abilities}
							onPick={pickAbility}
							page={drawerPage}
							sourcebooks={[ ...props.sourcebooks, ...ownSourcebooks ]}
							onChangePage={setDrawerPage}
							onChange={changeCreature}
							onClose={() => setChoosingAbility(false)}
						/>
						: null
				}
			</Drawer>
			<Drawer open={choosingHero && !finished} onClose={() => setChoosingHero(false)} closeIcon={null} size={500}>
				<ChooseHeroModal
					heroes={heroes}
					rules={rules}
					ownHeroes={bringable}
					sourcebooks={ownSourcebooks}
					connected={status === 'connected'}
					color={myColor}
					takenColors={takenColors}
					onSetColor={props.connection.setColor}
					onClaim={claimHero}
					onSubmit={submitHero}
					onClose={() => setChoosingHero(false)}
				/>
			</Drawer>
		</JoinPageFrame>
	);
};

interface Props {
	sourcebooks: Sourcebook[];
	params: FooterParams;
}

export const SessionJoinPage = (props: Props) => {
	const { code: codeParam } = useParams<{ code: string }>();
	const [ code, setCode ] = useState((codeParam ?? '').toUpperCase());
	const [ name, setName ] = useState(localStorage.getItem(PLAYER_NAME_KEY) ?? '');
	// The connection lasts across the app, so the player can go to their hero and come back
	const connection = usePlayerJoinContext();

	const join = () => {
		localStorage.setItem(PLAYER_NAME_KEY, name.trim());
		connection?.joinSession(code, name.trim());
	};

	if (!FeatureFlags.hasFlag(FeatureFlags.connectedPlayers.code)) {
		return (
			<JoinPageFrame params={props.params}>
				<Empty text='This feature is not enabled.' />
			</JoinPageFrame>
		);
	}

	if (connection && connection.joined) {
		return (
			<Joined
				connection={connection}
				sourcebooks={props.sourcebooks}
				params={props.params}
			/>
		);
	}

	return (
		<JoinPageFrame params={props.params}>
			<div className='session-join-form'>
				<Space orientation='vertical' style={{ width: '100%' }}>
					{
						connection && connection.ended ?
							<Alert className='session-join-ended' type='info' showIcon={true} closable={{ onClose: connection.clearEnded }} title={connection.ended} />
							: null
					}
					<HeaderText>Join your director's session</HeaderText>
					<p>Enter the code your director gives you. You'll see whatever they're sharing.</p>
					<Input
						placeholder='Code'
						value={code}
						onChange={e => setCode(e.target.value.toUpperCase().trim())}
					/>
					<Input
						placeholder='Your name'
						value={name}
						onChange={e => setName(e.target.value)}
						onPressEnter={() => code && name.trim() && join()}
					/>
					<Button type='primary' block={true} disabled={!code || !name.trim()} onClick={join}>
						Join
					</Button>
				</Space>
			</div>
		</JoinPageFrame>
	);
};
