import { HostResult, HostState, HostWorld, PlayerHostLogic } from '@/logic/player-host-logic';
import { describe, expect, test } from 'vitest';
import { Ability } from '@/models/ability';
import { AbilityData } from '@/data/ability-data';
import { AbilityUsage } from '@/enums/ability-usage';
import { CaptainBonusType } from '@/enums/captain-bonus-type';
import { CaptainLogic } from '@/logic/captain-logic';
import { Characteristic } from '@/enums/characteristic';
import { ConditionType } from '@/enums/condition-type';
import { ConsumableData } from '@/data/items/consumable-data';
import { DIRECTOR_CHAT_ID } from '@/models/player-chat';
import { EncounterLogic } from '@/logic/encounter-logic';
import { FactoryLogic } from '@/logic/factory-logic';
import { FeatureHeroicResource } from '@/models/feature';
import { FeatureType } from '@/enums/feature-type';
import { Hero } from '@/models/hero';
import { HeroClaimLogic } from '@/logic/hero-claim-logic';
import { HeroLogic } from '@/logic/hero-logic';
import { MonsterData } from '@/data/monster-data';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { PlayerMessage } from '@/models/player-message';
import { PlayerProtocolLogic } from '@/logic/player-protocol-logic';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { RollState } from '@/enums/roll-state';
import { Session } from '@/models/session';
import { TableLogic } from '@/logic/table-logic';
import { Utils } from '@/utils/utils';

// A 10x10 floor for minis to move about on
const floor = () => ({ ...FactoryLogic.createMapTile(), position: { x: 0, y: 0, z: 0 }, dimensions: { width: 10, height: 10, depth: 1 } });

const createHero = (id: string, name: string) => {
	const hero = FactoryLogic.createHero();
	hero.id = id;
	hero.name = name;
	hero.folder = 'Party';
	return hero;
};

const createWorld = (heroes: Hero[] = [ createHero('keth', 'Keth'), createHero('lliarion', 'Lliarion') ]): HostWorld => {
	const campaign = { ...FactoryLogic.createCampaign('Party', []), id: 'campaign' };
	return {
		session: FactoryLogic.createSession(),
		heroes: heroes,
		sourcebooks: [],
		campaign: campaign,
		campaignHeroes: HeroClaimLogic.getCampaignHeroes(heroes, campaign),
		selectedElementID: null,
		now: 1000,
		// Every die comes up 10
		rng: () => 0.99
	};
};

const createState = () => PlayerHostLogic.createState({ revision: 1, value: FactoryLogic.createSession(), assets: {} });

const hello = (clientID: string, name: string): PlayerMessage => {
	return { kind: 'hello', version: PlayerProtocolLogic.VERSION, clientID: clientID, name: name, assetIDs: [] };
};

// Ann (peer p-ann) and Bob (peer p-bob) have joined; Ann is playing Keth
const createJoined = (world: HostWorld): HostState => {
	let state = createState();
	state = PlayerHostLogic.receive(state, world, hello('ann', 'Ann'), 'p-ann').state;
	state = PlayerHostLogic.receive(state, world, hello('bob', 'Bob'), 'p-bob').state;
	return PlayerHostLogic.receive(state, world, { kind: 'claim-hero', heroID: 'keth' }, 'p-ann').state;
};

const kinds = (outbox: { message: PlayerMessage }[]) => outbox.map(o => o.message.kind);

// The world once a result's session save has landed (as the hook does), so the next step sees it
const after = (world: HostWorld, result: HostResult): HostWorld => {
	const save = result.saves.filter(s => s.kind === 'session').pop();
	return save && (save.kind === 'session') ? { ...world, session: save.session } : world;
};

// What's on the table, once a result's session save has landed
const tableOf = (world: HostWorld, result: HostResult) => after(world, result).session.table;

describe('PlayerHostLogic', () => {
	test('a player who says hello joins, and is sent the session, the chat, the heroes, their own hero and the table', () => {
		const result = PlayerHostLogic.receive(createState(), createWorld(), hello('ann', 'Ann'), 'p-ann');
		expect(result.state.players['p-ann']).toEqual({ peerID: 'p-ann', clientID: 'ann', name: 'Ann', color: 'red', joinedAt: 1000, lastHeardAt: 1000 });
		expect(kinds(result.outbox)).toEqual([ 'session-snapshot', 'chat-history', 'heroes', 'your-hero', 'table' ]);
		expect(result.outbox.every(o => o.to === 'p-ann')).toBe(true);
	});

	test('a player who reconnects replaces their old connection, and keeps when they joined', () => {
		const world = createWorld();
		const first = PlayerHostLogic.receive(createState(), world, hello('ann', 'Ann'), 'p-old').state;
		const result = PlayerHostLogic.receive(first, { ...world, now: 5000 }, hello('ann', 'Ann'), 'p-new');
		expect(Object.keys(result.state.players)).toEqual([ 'p-new' ]);
		expect(result.state.players['p-new'].joinedAt).toBe(1000);
		expect(Object.keys(result.state.peerAssets)).toEqual([ 'p-new' ]);
	});

	test('an app on another version, or a removed player, is turned away', () => {
		const world = createWorld();
		const older = PlayerHostLogic.receive(createState(), world, { kind: 'hello', clientID: 'ann', name: 'Ann', assetIDs: [] }, 'p-ann');
		expect(older.state.players).toEqual({});
		expect(older.outbox).toEqual([ { message: { kind: 'version-mismatch', version: PlayerProtocolLogic.VERSION }, to: 'p-ann' } ]);

		const removed = PlayerHostLogic.removePlayer(createJoined(world), 'p-ann').state;
		const back = PlayerHostLogic.receive(removed, world, hello('ann', 'Ann'), 'p-ann2');
		expect(back.state.players['p-ann2']).toBeUndefined();
		expect(kinds(back.outbox)).toEqual([ 'removed' ]);
	});

	test('messages from a device that hasn\'t said hello are ignored', () => {
		const state = createState();
		const result = PlayerHostLogic.receive(state, createWorld(), { kind: 'ping', sentAt: 1 }, 'stranger');
		expect(result.state).toBe(state);
		expect(result.outbox).toEqual([]);
	});

	test('a ping is answered, and the player marked as heard from', () => {
		const world = createWorld();
		const result = PlayerHostLogic.receive(createJoined(world), { ...world, now: 9000 }, { kind: 'ping', sentAt: 42 }, 'p-bob');
		expect(result.state.players['p-bob'].lastHeardAt).toBe(9000);
		expect(result.outbox).toEqual([ { message: { kind: 'pong', sentAt: 42 }, to: 'p-bob' } ]);
	});

	test('a player can claim a free hero, but not one someone else has', () => {
		const world = createWorld();
		const state = createJoined(world);
		expect(state.claims).toEqual({ ann: { heroID: 'keth', playerName: 'Ann' } });

		const taken = PlayerHostLogic.receive(state, world, { kind: 'claim-hero', heroID: 'keth' }, 'p-bob');
		expect(taken.state.claims).toBe(state.claims);
		// Bob is put straight about who has what
		expect(taken.outbox).toEqual([ expect.objectContaining({ message: expect.objectContaining({ kind: 'heroes' }), to: 'p-bob' }) ]);
	});

	test('a player can\'t speak as a hero they aren\'t playing, or in a language it doesn\'t know', () => {
		const world = createWorld();
		const state = createJoined(world);
		const send = (from: string, asHero: boolean, language: string | null) => PlayerHostLogic.receive(state, world, { kind: 'chat-send', to: null, text: 'Hi', asHero: asHero, language: language }, from);

		expect(send('p-bob', true, null).outbox).toEqual([]);
		expect(send('p-ann', true, 'Draconic').outbox).toEqual([]);

		const said = send('p-ann', true, null);
		expect(said.state.chatLog).toHaveLength(1);
		expect(said.state.chatLog[0].hero).toBe('Keth');
		// Everyone connected is sent it
		expect(said.outbox.map(o => o.to).sort()).toEqual([ 'p-ann', 'p-bob' ]);
	});

	test('a private message goes only to the player it\'s for', () => {
		const world = createWorld();
		const result = PlayerHostLogic.sendChat(createJoined(world), world, 'bob', 'Psst');
		expect(result.outbox).toEqual([ expect.objectContaining({ message: expect.objectContaining({ kind: 'chat' }), to: 'p-bob' }) ]);
	});

	test('a request for a roll goes on the table, and is answered once by each hero asked; then it leaves, and the log keeps it', () => {
		const world = createWorld();
		const spec = { kind: 'power' as const, characteristics: [], count: 2, sides: 10 };
		const asked = PlayerHostLogic.requestRoll(createJoined(world), world, spec, RollState.Edge, [ 'keth', 'lliarion', 'nobody' ]);
		const item = tableOf(world, asked)[0];
		expect(item.heroes.map(h => h.id)).toEqual([ 'keth', 'lliarion' ]);
		// The log says so, but doesn't hold it
		expect(asked.state.chatLog.map(e => [ !!e.notice, !!e.record ])).toEqual([ [ true, false ] ]);
		const world1 = after(world, asked);

		const answer: PlayerMessage = { kind: 'roll-send', spec: spec, characteristic: null, rollState: RollState.Edge, modifier: 0, itemID: item.id };
		const answered = PlayerHostLogic.receive(asked.state, world1, answer, 'p-ann');
		expect(tableOf(world1, answered)[0].request?.results.map(r => [ r.actor.playerName, r.actor.heroName, r.roll.total ])).toEqual([ [ 'Ann', 'Keth', 22 ] ]);
		const world2 = after(world1, answered);

		// A second answer from the same hero is ignored; so is one from a player with no hero
		expect(PlayerHostLogic.receive(answered.state, world2, answer, 'p-ann').saves).toEqual([]);
		expect(PlayerHostLogic.receive(answered.state, world2, answer, 'p-bob').saves).toEqual([]);

		// Once every hero asked has rolled, it's finished: it leaves the table, and its record goes in the log
		const bob = PlayerHostLogic.receive(answered.state, world2, { kind: 'claim-hero', heroID: 'lliarion' }, 'p-bob').state;
		const done = PlayerHostLogic.receive(bob, world2, answer, 'p-bob');
		expect(tableOf(world2, done)).toEqual([]);
		const record = done.state.chatLog[done.state.chatLog.length - 1].record!;
		expect(record.request?.results.map(r => r.actor.heroName)).toEqual([ 'Keth', 'Lliarion' ]);
	});

	test('a poll is answered once by each hero asked, and the director can end it', () => {
		const world = createWorld();
		const asked = PlayerHostLogic.requestPoll(createJoined(world), world, 'Left or right?', [ 'Left', 'Right' ], false, [ 'keth', 'lliarion' ]);
		expect(kinds(asked.outbox)).toEqual([ 'chat', 'chat' ]);
		const item = tableOf(world, asked)[0];
		expect(item.heroes.map(h => h.id)).toEqual([ 'keth', 'lliarion' ]);
		const world1 = after(world, asked);

		const vote: PlayerMessage = { kind: 'poll-vote', itemID: item.id, option: 1 };
		const answered = PlayerHostLogic.receive(asked.state, world1, vote, 'p-ann');
		expect(tableOf(world1, answered)[0].poll?.votes.map(v => [ v.actor?.heroID, v.option ])).toEqual([ [ 'keth', 1 ] ]);
		const world2 = after(world1, answered);

		// A second answer from the same hero is ignored
		expect(PlayerHostLogic.receive(answered.state, world2, { ...vote, option: 0 }, 'p-ann').saves).toEqual([]);

		const ended = PlayerHostLogic.removeTableItem(answered.state, world2, item.id);
		expect(tableOf(world2, ended)).toEqual([]);
		expect(ended.state.chatLog[ended.state.chatLog.length - 1].record?.poll?.closed).toBe(true);
		expect(PlayerHostLogic.receive(ended.state, after(world2, ended), vote, 'p-bob').saves).toEqual([]);
	});

	test('offered items go into the inventory of the hero taking them, wherever it\'s live', () => {
		const world = createWorld();
		const offered = PlayerHostLogic.offerItems(createJoined(world), world, 'In the chest', [ { item: ConsumableData.healingPotion, count: 2 } ], [ 'keth', 'lliarion' ]);
		expect(kinds(offered.outbox)).toEqual([ 'chat', 'chat' ]);
		const item = tableOf(world, offered)[0];
		const world1 = after(world, offered);
		const take: PlayerMessage = { kind: 'item-take', itemID: item.id, lotID: item.offer!.lots[0].id };

		const taken = PlayerHostLogic.receive(offered.state, world1, take, 'p-ann');
		expect(tableOf(world1, taken)[0].offer?.takes.map(t => t.actor.heroID)).toEqual([ 'keth' ]);
		const heroSave = taken.saves.find(s => s.kind === 'hero');
		expect(heroSave?.kind === 'hero' && heroSave.hero.id).toBe('keth');
		expect(heroSave?.kind === 'hero' && heroSave.hero.state.inventory.map(i => i.name)).toEqual([ 'Healing Potion' ]);
		const world2 = after(world1, taken);

		// Bob isn't playing a hero, so has nowhere to put it
		expect(PlayerHostLogic.receive(taken.state, world2, take, 'p-bob').saves).toEqual([]);

		// In an encounter, the encounter's copy of the hero gets it; with both taken, the offer leaves the table
		const encounter = { ...FactoryLogic.createEncounter(), heroes: [ Utils.copy(world.heroes[0]) ] };
		const inEncounter = { ...world2, session: { ...world2.session, encounters: [ encounter ] } };
		const fought = PlayerHostLogic.receive(taken.state, inEncounter, take, 'p-ann');
		expect(fought.saves.map(s => s.kind)).toEqual([ 'session' ]);
		const session = after(inEncounter, fought).session;
		expect(session.encounters[0].heroes[0].state.inventory).toHaveLength(1);
		expect(session.table).toEqual([]);
		expect(fought.state.chatLog[fought.state.chatLog.length - 1].record?.offer?.takes).toHaveLength(2);

		const ended = PlayerHostLogic.removeTableItem(offered.state, world1, item.id);
		expect(PlayerHostLogic.receive(ended.state, after(world1, ended), take, 'p-ann').saves).toEqual([]);
	});

	test('in an anonymous poll, players aren\'t told who answered what', () => {
		const world = createWorld();
		const asked = PlayerHostLogic.requestPoll(createJoined(world), world, 'Comfortable?', [ 'Yes', 'No' ], true, [ 'keth', 'lliarion' ]);
		const world1 = after(world, asked);
		const answered = PlayerHostLogic.receive(asked.state, world1, { kind: 'poll-vote', itemID: world1.session.table[0].id, option: 1 }, 'p-ann');
		const sent = PlayerHostLogic.sendTableToAll(answered.state, after(world1, answered));
		const toBob = sent.outbox.find(o => o.to === 'p-bob')!.message;
		expect(toBob.kind === 'table' && toBob.items[0].poll?.votes).toEqual([ { actor: null, option: -1 } ]);
		const toAnn = sent.outbox.find(o => o.to === 'p-ann')!.message;
		expect(toAnn.kind === 'table' && toAnn.items[0].poll?.votes.map(v => v.actor?.heroID)).toEqual([ 'keth' ]);
	});

	test('each player is sent the table as they can see it, only when it changes', () => {
		const world = createWorld();
		const state = createJoined(world);
		const first = PlayerHostLogic.sendTableToAll(state, world);
		expect(first.outbox.map(o => o.message.kind)).toEqual([]);

		const asked = PlayerHostLogic.requestRoll(state, world, { kind: 'save', characteristics: [], count: 1, sides: 10 }, RollState.Standard, [ 'keth' ]);
		const world1 = after(world, asked);
		const sent = PlayerHostLogic.sendTableToAll(asked.state, world1);
		expect(sent.outbox.map(o => [ o.to, o.message.kind ]).sort()).toEqual([ [ 'p-ann', 'table' ], [ 'p-bob', 'table' ] ]);
		expect(PlayerHostLogic.sendTableToAll(sent.state, world1).outbox).toEqual([]);

		// What only the director sees isn't sent
		const secret = { ...world1.session.table[0], id: 'secret', directorOnly: true };
		const world2 = { ...world1, session: { ...world1.session, table: [ ...world1.session.table, secret ] } };
		expect(PlayerHostLogic.sendTableToAll(sent.state, world2).outbox).toEqual([]);
	});

	test('a player spends the party\'s hero tokens for their hero: the tokens are taken, the hero gains, and everyone is told', () => {
		const world = createWorld();
		world.session.heroTokens = 2;
		const state = createJoined(world);

		const spent = PlayerHostLogic.receive(state, world, { kind: 'hero-token-spend', spend: 'surges' }, 'p-ann');
		const world1 = after(world, spent);
		expect(world1.session.heroTokens).toBe(1);
		const heroSave = spent.saves.find(s => s.kind === 'hero');
		expect(heroSave?.kind === 'hero' && [ heroSave.hero.id, heroSave.hero.state.surges ]).toEqual([ 'keth', 2 ]);
		expect(spent.state.chatLog[0].notice).toBe('Keth spent a hero token: 2 surges');

		// Not more than there are; and Bob isn't playing a hero
		expect(PlayerHostLogic.receive(spent.state, world1, { kind: 'hero-token-spend', spend: 'stamina' }, 'p-ann').saves).toEqual([]);
		expect(PlayerHostLogic.receive(spent.state, world1, { kind: 'hero-token-spend', spend: 'save' }, 'p-bob').saves).toEqual([]);

		// A hero in an encounter gains in the encounter, in the same save as the tokens
		const encounter = { ...FactoryLogic.createEncounter(), heroes: [ Utils.copy(world.heroes[0]) ] };
		const inEncounter = { ...world1, session: { ...world1.session, encounters: [ encounter ] } };
		const fought = PlayerHostLogic.receive(spent.state, inEncounter, { kind: 'hero-token-spend', spend: 'surges' }, 'p-ann');
		expect(fought.saves.map(s => s.kind)).toEqual([ 'session' ]);
		const session = after(inEncounter, fought).session;
		expect([ session.heroTokens, session.encounters[0].heroes[0].state.surges ]).toEqual([ 0, 2 ]);
	});

	test('the director sets the party\'s hero tokens; refreshing them says so, and players are sent them with the table', () => {
		const world = createWorld();
		const state = createJoined(world);
		const refreshed = PlayerHostLogic.setHeroTokens(state, world, 2, true);
		const world1 = after(world, refreshed);
		expect(world1.session.heroTokens).toBe(2);
		expect(refreshed.state.chatLog[0].notice).toBe('The party\'s hero tokens were refreshed: 2 tokens');
		expect(after(world, PlayerHostLogic.setHeroTokens(state, world, -4)).session.heroTokens).toBe(0);

		const sent = PlayerHostLogic.sendTableToAll(refreshed.state, world1);
		const toAnn = sent.outbox.find(o => o.to === 'p-ann')!.message;
		expect(toAnn.kind === 'table' && toAnn.heroTokens).toBe(2);
	});

	test('a roll nobody asked for is checked, then added to the chat', () => {
		const world = createWorld();
		const state = createJoined(world);
		const rolled = PlayerHostLogic.receive(state, world, { kind: 'roll-send', spec: { kind: 'dice', characteristics: [], count: 3, sides: 6 }, characteristic: null, rollState: RollState.Standard, modifier: 0, itemID: null }, 'p-bob');
		expect(rolled.state.chatLog[0].roll?.dice).toEqual([ 6, 6, 6 ]);

		const cheat = PlayerHostLogic.receive(state, world, { kind: 'roll-send', spec: { kind: 'dice', characteristics: [], count: 99, sides: 6 }, characteristic: null, rollState: RollState.Standard, modifier: 0, itemID: null }, 'p-bob');
		expect(cheat.outbox).toEqual([]);
	});

	test('a player\'s hero uses an ability: the director\'s app rolls it and tells everyone; only the hero\'s own abilities, and only with a hero', () => {
		const world = createWorld();
		const state = createJoined(world);

		// Escape Grab rolls Might or Agility; every die comes up 10, with an edge
		const escapeGrab = AbilityData.standardAbilities.find(a => a.id === 'escape-grab')!;
		const used = PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'escape-grab', rollState: RollState.Edge, targetIDs: [] }, 'p-ann');
		const entry = used.state.chatLog[0];
		expect(entry.hero).toBe('Keth');
		expect(entry.from.id).toBe('ann');
		expect(entry.to).toBeNull();
		expect(entry.ability?.ability.name).toBe('Escape Grab');
		expect(entry.ability?.heroID).toBe('keth');
		expect(entry.ability?.roll?.spec.characteristics).toEqual([ Characteristic.Might, Characteristic.Agility ]);
		expect(entry.ability?.roll?.total).toBe(22);
		expect(entry.ability?.roll?.tier).toBe(3);
		// Worked out as Keth's sheet does it (which puts conditions in bold)
		expect(entry.ability?.effect).toBe(PlayerRollLogic.getTierEffect(escapeGrab, entry.ability!.roll, world.heroes[0]));
		expect(entry.ability?.effect).toContain('**grabbed**');
		expect(kinds(used.outbox)).toEqual([ 'chat', 'chat' ]);

		// One with no power roll is just said
		const charged = PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'charge', rollState: RollState.Standard, targetIDs: [] }, 'p-ann');
		expect(charged.state.chatLog[0].ability?.ability.name).toBe('Charge');
		expect(charged.state.chatLog[0].ability?.roll).toBeNull();

		// Not an ability Keth has; Bob, who has no hero
		expect(PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'fireball', rollState: RollState.Standard, targetIDs: [] }, 'p-ann').outbox).toEqual([]);
		expect(PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'charge', rollState: RollState.Standard, targetIDs: [] }, 'p-bob').outbox).toEqual([]);
	});

	test('a player can use the abilities of a creature their hero controls, which it rolls with its own numbers and pays nothing for; not another hero\'s creature', () => {
		const world = createWorld();
		// Keth (played by Ann) controls a creature; Lliarion (nobody's) controls another
		const creature = { ...Utils.copy(MonsterData.angulotl.monsters[0]), id: 'pet' };
		world.heroes[0].state.controlledSlots = [ { ...FactoryLogic.createEncounterSlot('p'), monsters: [ creature ] } ];
		world.heroes[1].state.controlledSlots = [ { ...FactoryLogic.createEncounterSlot('o'), monsters: [ { ...Utils.copy(MonsterData.angulotl.monsters[0]), id: 'other' } ] } ];
		const state = createJoined(world);
		const abilities = PlayerRollLogic.getUsableAbilities(creature, world.sourcebooks);
		const ability = abilities.find(a => a.ability.sections.some(sec => sec.type === 'roll'))!.ability;

		const used = PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: ability.id, rollState: RollState.Standard, targetIDs: [], actorID: 'pet' }, 'p-ann');
		const entry = used.state.chatLog[0];
		expect(entry.hero).toBe(MonsterLogic.getMonsterName(creature));
		expect(entry.ability?.heroID).toBe('pet');
		expect(entry.ability?.ability.name).toBe(ability.name);
		expect(entry.ability?.roll?.tier).toBe(3);
		expect(entry.ability?.cost ?? null).toBeNull();
		expect(used.saves).toEqual([]);

		// Not one of the hero's abilities for the creature; not the creature's ability for the hero
		expect(PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'charge', rollState: RollState.Standard, targetIDs: [], actorID: 'pet' }, 'p-ann').outbox).toEqual([]);
		// Another hero's creature, or one that doesn't exist
		expect(PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: ability.id, rollState: RollState.Standard, targetIDs: [], actorID: 'other' }, 'p-ann').outbox).toEqual([]);
		expect(PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: ability.id, rollState: RollState.Standard, targetIDs: [], actorID: 'nobody' }, 'p-ann').outbox).toEqual([]);
		// Naming the hero is the same as naming no one
		expect(PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'charge', rollState: RollState.Standard, targetIDs: [], actorID: 'keth' }, 'p-ann').state.chatLog[0].hero).toBe('Keth');
	});

	test('using an ability that costs heroic resource spends it, and saves the hero; the card says what it cost', () => {
		// Keth has 5 Ferocity, and an ability that costs 3
		const keth = createHero('keth', 'Keth');
		keth.class = FactoryLogic.createClass();
		keth.class.featuresByLevel[0].features.push(FactoryLogic.feature.createAbility({ ability: { ...AbilityData.standardAbilities.find(a => a.id === 'grab')!, id: 'big-grab', name: 'Big Grab', cost: 3 } }));
		keth.class.featuresByLevel
			.flatMap(lvl => lvl.features)
			.filter(f => f.type === FeatureType.HeroicResource)
			.forEach(f => {
				f.name = 'Ferocity';
				(f as FeatureHeroicResource).data.value = 5;
			});
		const world = createWorld([ keth, createHero('lliarion', 'Lliarion') ]);
		const state = createJoined(world);

		const used = PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'big-grab', rollState: RollState.Standard, targetIDs: [] }, 'p-ann');
		expect(used.state.chatLog[0].ability?.cost).toEqual({ resource: 'Ferocity', amount: 3, before: 5, paid: true });
		expect(used.saves).toHaveLength(1);
		const save = used.saves[0];
		expect(save.kind).toBe('hero');
		expect(save.kind === 'hero' ? HeroLogic.getHeroicResources(save.hero).find(r => r.name === 'Ferocity')?.value : null).toBe(2);

		// An ability that costs nothing saves nothing
		expect(PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'grab', rollState: RollState.Standard, targetIDs: [] }, 'p-ann').saves).toEqual([]);
	});

	test('extra costs and surges chosen with an ability are paid for; the first target gets what the surges add; a monster the director uses pays in malice', () => {
		// Keth has 6 Ferocity and 4 surges, and an ability that costs 3, with an extra cost of 2 and a repeatable one of 1
		const keth = createHero('keth', 'Keth');
		keth.class = FactoryLogic.createClass();
		const smash: Ability = { ...Utils.copy(AbilityData.standardAbilities.find(a => a.id === 'grab')!), id: 'smash', name: 'Smash', cost: 3 };
		smash.sections.filter(sec => sec.type === 'roll').forEach(sec => {
			sec.roll.tier1 = sec.roll.tier2 = sec.roll.tier3 = '5 damage; M < [strong], grabbed';
		});
		smash.sections.push(
			{ type: 'field', name: 'Harder', value: 2, repeatable: false, effect: 'It hurts more.' },
			{ type: 'field', name: 'Again', value: 1, repeatable: true, effect: 'Another target.' },
			// What it costs to keep it going isn't paid as it's used
			{ type: 'field', name: 'Persist', value: 1, repeatable: false, effect: 'It goes on.' }
		);
		keth.class.featuresByLevel[0].features.push(FactoryLogic.feature.createAbility({ ability: smash }));
		// An ability that only deals damage (and has a potency) at its higher tiers
		const feint: Ability = { ...Utils.copy(AbilityData.standardAbilities.find(a => a.id === 'grab')!), id: 'feint', name: 'Feint' };
		feint.sections.filter(sec => sec.type === 'roll').forEach(sec => {
			sec.roll.tier1 = 'Slide 1';
			sec.roll.tier2 = sec.roll.tier3 = '5 damage; M < [strong], grabbed';
		});
		keth.class.featuresByLevel[0].features.push(FactoryLogic.feature.createAbility({ ability: feint }));
		keth.class.featuresByLevel
			.flatMap(lvl => lvl.features)
			.filter(f => f.type === FeatureType.HeroicResource)
			.forEach(f => {
				f.name = 'Ferocity';
				(f as FeatureHeroicResource).data.value = 6;
			});
		keth.state.surges = 4;
		// Might 2, so each surge adds 2 damage, and a strong potency is 2
		keth.class.characteristics = [ { characteristic: Characteristic.Might, value: 2 } ];
		const world = createWorld([ keth, createHero('lliarion', 'Lliarion') ]);
		const encounter = FactoryLogic.createEncounter();
		encounter.malice = 5;
		const goblin = (id: string) => {
			const monster = Utils.copy(MonsterData.angulotl.monsters[0]);
			monster.id = id;
			monster.stamina = 50;
			monster.characteristics = monster.characteristics.map(c => ({ ...c, value: 2 }));
			monster.state = { ...monster.state, staminaDamage: 0, staminaTemp: 0, conditions: [] };
			return monster;
		};
		const first = goblin('first');
		const costly: Ability = { ...Utils.copy(smash), id: 'costly', name: 'Costly', cost: 2 };
		first.features.push(FactoryLogic.feature.createAbility({ ability: costly }));
		encounter.groups.push({ ...FactoryLogic.createEncounterGroup(), slots: [ { ...FactoryLogic.createEncounterSlot('g'), monsters: [ first, goblin('second') ] } ] });
		world.session.encounters.push(encounter);
		const map = FactoryLogic.createTacticalMap();
		map.items.push(
			{ ...FactoryLogic.createMapMini(), id: 'm-first', content: { type: 'monster', encounterID: encounter.id, id: 'first' } },
			{ ...FactoryLogic.createMapMini(), id: 'm-second', content: { type: 'monster', encounterID: encounter.id, id: 'second' } }
		);
		world.session.tacticalMaps.push(map);
		world.session.playerViewID = map.id;
		const state = createJoined(world);
		const riders = smash.sections.map(sec => (sec.type === 'field') ? 1 : 0);
		const ferocity = (hero: Hero) => HeroLogic.getHeroicResources(hero).find(r => r.name === 'Ferocity')?.value;
		const savedHero = (r: HostResult) => r.saves.flatMap(sv => sv.kind === 'hero' ? [ sv.hero ] : [])[0];

		// Both extra costs, two surges on damage and two on potency
		const used = PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'smash', rollState: RollState.Standard, targetIDs: [ 'm-first', 'm-second' ], spend: { riders: riders, surgeDamage: 2, surgePotency: true } }, 'p-ann');
		const ability = used.state.chatLog[0].ability!;
		expect(ability.cost).toEqual({
			resource: 'Ferocity',
			amount: 6,
			before: 6,
			paid: true,
			riders: [ { name: 'Harder', amount: 2, times: 1, effect: 'It hurts more.' }, { name: 'Again', amount: 1, times: 1, effect: 'Another target.' } ]
		});
		const each = PlayerRollLogic.getSurgeDamage(keth);
		expect(each).toBe(2);
		expect(ability.surges).toEqual({ damage: 2, each: each, potency: true, before: 4, target: MonsterLogic.getMonsterName(first) });
		expect(ferocity(savedHero(used))).toBe(0);
		expect(savedHero(used).state.surges).toBe(0);
		// The first target gets the extra damage, and resists only at the higher potency; the second gets the ability as it is
		const outcomes = tableOf(world, used)[0].outcomes!.outcomes;
		expect(outcomes.map(o => o.parts.map(p => p.text))).toEqual([
			[ `${5 + (2 * each)} damage`, 'grabbed' ],
			[ '5 damage', 'resisted grabbed' ]
		]);

		// More than they have: a repeatable cost three times comes to 8, so nothing is paid; surges are spent as far as they go, damage first
		const many = smash.sections.map(sec => (sec.type === 'field') ? (sec.repeatable ? 3 : 1) : 0);
		keth.state.surges = 3;
		const short = PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'smash', rollState: RollState.Standard, targetIDs: [], spend: { riders: many, surgeDamage: 9, surgePotency: true } }, 'p-ann');
		expect(short.state.chatLog[0].ability!.cost).toMatchObject({ amount: 8, before: 6, paid: false });
		expect(short.state.chatLog[0].ability!.surges).toEqual({ damage: 3, each: each, potency: false, before: 3, target: null });
		expect(ferocity(savedHero(short))).toBe(6);
		expect(savedHero(short).state.surges).toBe(0);

		// With one surge, one is spent, however many are asked for
		keth.state.surges = 1;
		const few = PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'smash', rollState: RollState.Standard, targetIDs: [], spend: { riders: [], surgeDamage: 3, surgePotency: true } }, 'p-ann');
		expect(few.state.chatLog[0].ability!.surges).toEqual({ damage: 1, each: each, potency: false, before: 1, target: null });

		// Surges only go on what the roll did: at a tier with no damage and no potency, they're kept
		keth.state.surges = 4;
		const low = PlayerHostLogic.receive(state, { ...world, rng: () => 0 }, { kind: 'ability-use', abilityID: 'feint', rollState: RollState.Standard, targetIDs: [ 'm-first' ], spend: { riders: [], surgeDamage: 2, surgePotency: true } }, 'p-ann');
		expect(low.state.chatLog[0].ability!.roll?.tier).toBe(1);
		expect(low.state.chatLog[0].ability!.surges).toBeUndefined();
		expect(low.saves.filter(sv => sv.kind === 'hero')).toEqual([]);
		const high = PlayerHostLogic.receive(state, { ...world, rng: () => 0.99 }, { kind: 'ability-use', abilityID: 'feint', rollState: RollState.Standard, targetIDs: [ 'm-first' ], spend: { riders: [], surgeDamage: 2, surgePotency: true } }, 'p-ann');
		expect(high.state.chatLog[0].ability!.surges).toMatchObject({ damage: 2, potency: true });

		// Rubbish is ignored: a cost that isn't repeatable is paid once at most, and what isn't an extra cost isn't paid at all
		const odd = PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'smash', rollState: RollState.Standard, targetIDs: [], spend: { riders: smash.sections.map(() => 5), surgeDamage: -1, surgePotency: 'yes' } as never }, 'p-ann');
		expect(odd.state.chatLog[0].ability!.cost).toMatchObject({ amount: 3 + 2 + 5, paid: false });
		expect(odd.state.chatLog[0].ability!.surges).toBeUndefined();
		// No spend at all (an older app): its own cost, as before
		const plain = PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'smash', rollState: RollState.Standard, targetIDs: [] }, 'p-ann');
		expect(plain.state.chatLog[0].ability!.cost).toEqual({ resource: 'Ferocity', amount: 3, before: 6, paid: true });

		// A hero in an encounter pays from the encounter's copy of them, and a triggered action still takes their reaction
		const inEncounter = Utils.copy(keth);
		const fighting: HostWorld = { ...world, session: { ...world.session, encounters: [ { ...encounter, heroes: [ inEncounter ] } ] } };
		const fought = PlayerHostLogic.receive(state, fighting, { kind: 'ability-use', abilityID: 'smash', rollState: RollState.Standard, targetIDs: [ 'm-first' ], spend: { riders: [], surgeDamage: 1, surgePotency: false } }, 'p-ann');
		expect(fought.saves.map(sv => sv.kind)).toEqual([ 'session' ]);
		const fighter = fought.saves.flatMap(sv => sv.kind === 'session' ? [ sv.session ] : [])[0].encounters[0].heroes[0];
		expect(ferocity(fighter)).toBe(3);
		expect(fighter.state.surges).toBe(3);

		// The director uses the goblin's ability with its extra cost: 2 + 2 malice, from the encounter's 5
		const monsterUse = PlayerHostLogic.directorUseAbility(state, world, 'first', 'costly', RollState.Standard, map.id, [], { riders: costly.sections.map(sec => (sec.type === 'field') && !sec.repeatable ? 1 : 0), surgeDamage: 2, surgePotency: false });
		expect(monsterUse.state.chatLog[0].ability!.cost).toEqual({ resource: 'Malice', amount: 4, before: 5, paid: true, riders: [ { name: 'Harder', amount: 2, times: 1, effect: 'It hurts more.' } ] });
		expect(monsterUse.state.chatLog[0].ability!.surges).toBeUndefined();
		const session = monsterUse.saves.flatMap(sv => sv.kind === 'session' ? [ sv.session ] : [])[0];
		expect(session.encounters[0].malice).toBe(1);
		// Without enough, nothing is spent
		const world2 = after(world, monsterUse);
		const again = PlayerHostLogic.directorUseAbility(monsterUse.state, world2, 'first', 'costly', RollState.Standard, map.id, []);
		expect(again.state.chatLog[1].ability!.cost).toEqual({ resource: 'Malice', amount: 2, before: 1, paid: false });
		expect(again.saves.filter(sv => sv.kind === 'session')).toEqual([]);
	});

	test('the director can use an ability as any monster or hero in an encounter, choosing targets on any map (hidden minis included); a hero still pays for it', () => {
		// Keth has 5 Ferocity, and an ability that costs 3; in an encounter with a goblin, and a hidden one
		const keth = createHero('keth', 'Keth');
		keth.class = FactoryLogic.createClass();
		keth.class.featuresByLevel[0].features.push(FactoryLogic.feature.createAbility({ ability: { ...AbilityData.standardAbilities.find(a => a.id === 'grab')!, id: 'big-grab', name: 'Big Grab', cost: 3 } }));
		keth.class.featuresByLevel
			.flatMap(lvl => lvl.features)
			.filter(f => f.type === FeatureType.HeroicResource)
			.forEach(f => {
				f.name = 'Ferocity';
				(f as FeatureHeroicResource).data.value = 5;
			});
		const world = createWorld([ keth, createHero('lliarion', 'Lliarion') ]);
		const encounter = FactoryLogic.createEncounter();
		encounter.heroes.push(Utils.copy(keth));
		const goblin = { ...Utils.copy(MonsterData.angulotl.monsters[0]), id: 'goblin', name: 'Goblin Sniper' };
		const hidden = { ...Utils.copy(MonsterData.angulotl.monsters[0]), id: 'hidden', name: 'Goblin Stinker' };
		hidden.state.hidden = true;
		encounter.groups.push({ ...FactoryLogic.createEncounterGroup(), slots: [ { ...FactoryLogic.createEncounterSlot('g'), monsters: [ goblin, hidden ] } ] });
		world.session.encounters.push(encounter);
		// A map that isn't shared with the players
		const map = FactoryLogic.createTacticalMap();
		map.items.push({ ...FactoryLogic.createMapMini(), id: 'm-goblin', content: { type: 'monster' as const, encounterID: encounter.id, id: 'goblin' } });
		map.items.push({ ...FactoryLogic.createMapMini(), id: 'm-hidden', content: { type: 'monster' as const, encounterID: encounter.id, id: 'hidden' } });
		map.items.push({ ...FactoryLogic.createMapMini(), id: 'm-keth', content: { type: 'hero' as const, encounterID: encounter.id, id: 'keth' } });
		world.session.tacticalMaps.push(map);
		const state = createJoined(world);

		// As the goblin, at Keth: said by the director, as the goblin, with its own roll
		const goblinAbility = PlayerRollLogic.getUsableAbilities(goblin, world.sourcebooks).find(a => a.ability.sections.some(sec => sec.type === 'roll'))!.ability;
		const attacked = PlayerHostLogic.directorUseAbility(state, world, 'goblin', goblinAbility.id, RollState.Standard, map.id, [ 'm-keth' ]);
		const entry = attacked.state.chatLog[0];
		expect(entry.from.id).toBe(DIRECTOR_CHAT_ID);
		expect(entry.hero).toBe(MonsterLogic.getMonsterName(goblin));
		expect(entry.ability?.heroID).toBe('goblin');
		expect(entry.ability?.targets).toEqual([ 'Keth' ]);
		// A monster pays nothing; what it did to Keth goes on the table, for the director to apply
		expect(tableOf(world, attacked).map(i => i.outcomes?.outcomes.map(o => o.name))).toEqual([ [ 'Keth' ] ]);

		// As Keth (standing in for their player), at the hidden goblin: Keth pays, from the encounter's copy
		const grabbed = PlayerHostLogic.directorUseAbility(state, world, 'keth', 'big-grab', RollState.Standard, map.id, [ 'm-hidden' ]);
		expect(grabbed.state.chatLog[0].hero).toBe('Keth');
		expect(grabbed.state.chatLog[0].ability?.targets).toEqual([ 'Goblin Stinker' ]);
		expect(grabbed.state.chatLog[0].ability?.cost).toEqual({ resource: 'Ferocity', amount: 3, before: 5, paid: true });
		expect(grabbed.saves.map(sv => sv.kind)).toEqual([ 'session' ]);

		// Nobody, or an ability they don't have
		expect(PlayerHostLogic.directorUseAbility(state, world, 'nobody', 'grab', RollState.Standard, map.id, []).outbox).toEqual([]);
		expect(PlayerHostLogic.directorUseAbility(state, world, 'goblin', 'big-grab', RollState.Standard, map.id, []).outbox).toEqual([]);
	});

	test('a triggered action takes the hero\'s or monster\'s reaction for the round, in the encounter they\'re in; a free one, or any other action, doesn\'t', () => {
		const grab = AbilityData.standardAbilities.find(a => a.id === 'grab')!;
		const triggered = (id: string, free: boolean) => ({ ...grab, id: id, name: id, type: { ...grab.type, usage: AbilityUsage.Trigger, free: free } });
		// Keth has 5 Ferocity, a triggered action that costs 3, and a free triggered action
		const keth = createHero('keth', 'Keth');
		keth.class = FactoryLogic.createClass();
		keth.class.featuresByLevel[0].features.push(
			FactoryLogic.feature.createAbility({ ability: { ...triggered('parry', false), cost: 3 } }),
			FactoryLogic.feature.createAbility({ ability: triggered('dodge', true) })
		);
		keth.class.featuresByLevel
			.flatMap(lvl => lvl.features)
			.filter(f => f.type === FeatureType.HeroicResource)
			.forEach(f => (f as FeatureHeroicResource).data.value = 5);
		const world = createWorld([ keth, createHero('lliarion', 'Lliarion') ]);
		// A goblin with a triggered action of its own
		const goblin = { ...Utils.copy(MonsterData.angulotl.monsters[0]), id: 'goblin' };
		goblin.features.push(FactoryLogic.feature.createAbility({ ability: triggered('snap', false) }));
		const encounter = FactoryLogic.createEncounter();
		encounter.heroes.push(Utils.copy(keth));
		encounter.groups.push({ ...FactoryLogic.createEncounterGroup(), slots: [ { ...FactoryLogic.createEncounterSlot('g'), monsters: [ goblin ] } ] });
		world.session.encounters.push(encounter);
		const state = createJoined(world);
		const savedSession = (result: HostResult) => result.saves.map(sv => sv.kind === 'session' ? sv.session : null).find(sv => !!sv) ?? null;
		const used = (session: Session | null, id: string) => !!session && !!EncounterLogic.getCombatant(session.encounters[0], id)?.state.reactionUsed;

		// The player uses Keth's triggered action: it's paid for and the reaction is used, in one save of the encounter
		const parried = PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'parry', rollState: RollState.Standard, targetIDs: [] }, 'p-ann');
		expect(parried.saves.map(sv => sv.kind)).toEqual([ 'session' ]);
		const afterParry = savedSession(parried);
		expect(used(afterParry, 'keth')).toBe(true);
		expect(HeroLogic.getHeroicResources(afterParry!.encounters[0].heroes[0]).find(r => r.type === 'heroic')?.value).toBe(2);

		// A free triggered action, or a main action, leaves it alone
		expect(PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'dodge', rollState: RollState.Standard, targetIDs: [] }, 'p-ann').saves).toEqual([]);
		expect(PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'grab', rollState: RollState.Standard, targetIDs: [] }, 'p-ann').saves).toEqual([]);

		// The director uses the goblin's triggered action
		const snapped = PlayerHostLogic.directorUseAbility(state, world, 'goblin', 'snap', RollState.Standard, 'no-map', []);
		expect(used(savedSession(snapped), 'goblin')).toBe(true);
		expect(used(savedSession(snapped), 'keth')).toBe(false);

		// Once it's used, using another triggered action saves nothing more
		world.session.encounters[0].groups[0].slots[0].monsters[0].state.reactionUsed = true;
		expect(PlayerHostLogic.directorUseAbility(state, world, 'goblin', 'snap', RollState.Standard, 'no-map', []).saves).toEqual([]);

		// A hero who isn't in an encounter has no reaction to use (Lliarion isn't in one)
		expect(PlayerHostLogic.setReactionUsed(world.session, 'lliarion', null)).toBeNull();
	});

	test('the director uses a minion\'s ability with its captain bonus, while its squad has a captain', () => {
		const world = createWorld();
		const source = MonsterData.goblin.monsters.find(m => m.withCaptain?.type === CaptainBonusType.StrikeDamage)!;
		const minion = { ...Utils.copy(source), id: 'minion' };
		const slot = { ...FactoryLogic.createEncounterSlot(source.id), monsters: [ minion ] };
		const encounter = FactoryLogic.createEncounter();
		encounter.groups.push({ ...FactoryLogic.createEncounterGroup(), slots: [ slot ] });
		world.session.encounters.push(encounter);
		const state = createJoined(world);

		const strike = PlayerRollLogic.getUsableAbilities(minion, world.sourcebooks).map(a => a.ability).find(CaptainLogic.isStrike)!;
		const used = () => PlayerHostLogic.directorUseAbility(state, world, 'minion', strike.id, RollState.Standard, 'no-map', []).state.chatLog[0].ability!.ability;

		// Without a captain, it's the ability as written
		expect(used()).toEqual(strike);

		// With one, it's the ability with the captain's damage bonus
		slot.state.captainID = 'captain';
		expect(used()).toEqual(PlayerRollLogic.getUsableAbilities(CaptainLogic.applyBonus(minion), world.sourcebooks).map(a => a.ability).find(a => a.id === strike.id));
		expect(used()).not.toEqual(strike);
	});

	test('a minion\'s strike starts with its captain\'s edge, while its squad has a captain', () => {
		const source = Object.values(MonsterData)
			.filter(g => g && Array.isArray(g.monsters))
			.flatMap(g => g.monsters)
			.find(m => m.withCaptain?.type === CaptainBonusType.Edge)!;
		const minion = { ...Utils.copy(source), id: 'minion' };
		const slot = { ...FactoryLogic.createEncounterSlot(source.id), monsters: [ minion ] };
		const encounter = FactoryLogic.createEncounter();
		encounter.groups.push({ ...FactoryLogic.createEncounterGroup(), slots: [ slot ] });
		const strike = PlayerRollLogic.getUsableAbilities(minion, []).map(a => a.ability).find(CaptainLogic.isStrike)!;

		expect(CaptainLogic.getStartingRollState([ encounter ], minion, strike)).toBe(RollState.Standard);
		slot.state.captainID = 'captain';
		expect(CaptainLogic.getStartingRollState([ encounter ], minion, strike)).toBe(RollState.Edge);
	});

	test('an ability\'s targets are the minis the player chose on the shared map that players can see, by name, each once', () => {
		const world = createWorld();
		// Keth and two goblins are in an encounter on the shared map; one goblin is hidden
		const encounter = FactoryLogic.createEncounter();
		encounter.heroes.push(world.heroes[0]);
		const goblin = { ...MonsterData.angulotl.monsters[0], id: 'goblin', name: 'Goblin Sniper' };
		const hidden = { ...MonsterData.angulotl.monsters[0], id: 'hidden', name: 'Goblin Stinker', state: { ...MonsterData.angulotl.monsters[0].state, hidden: true } };
		encounter.groups.push({ ...FactoryLogic.createEncounterGroup(), slots: [ { ...FactoryLogic.createEncounterSlot('g'), monsters: [ goblin, hidden ] } ] });
		world.session.encounters.push(encounter);
		const map = FactoryLogic.createTacticalMap();
		const mini = (id: string, type: 'hero' | 'monster', contentID: string) => ({ ...FactoryLogic.createMapMini(), id: id, content: { type: type, encounterID: encounter.id, id: contentID } });
		map.items.push(mini('m-keth', 'hero', 'keth'), mini('m-goblin', 'monster', 'goblin'), mini('m-hidden', 'monster', 'hidden'));
		world.session.tacticalMaps.push(map);
		world.session.playerViewID = map.id;
		const state = createJoined(world);

		const used = PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'grab', rollState: RollState.Standard, targetIDs: [ 'm-goblin', 'm-goblin', 'm-hidden', 'm-keth', 'nothing' ] }, 'p-ann');
		expect(used.state.chatLog[0].ability?.targets).toEqual([ 'Goblin Sniper', 'Keth' ]);

		// With no map shared, there are no targets
		world.session.playerViewID = null;
		const unshared = PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'grab', rollState: RollState.Standard, targetIDs: [ 'm-goblin' ] }, 'p-ann');
		expect(unshared.state.chatLog[0].ability?.targets).toEqual([]);
	});

	test('the director applies (or skips) what an ability did to its targets; everyone sees which, and it can\'t be done twice', () => {
		// Keth has an ability that does 5 damage and grabs (unless the target has Might 3 or more)
		const keth = createHero('keth', 'Keth');
		keth.class = FactoryLogic.createClass();
		const grab = AbilityData.standardAbilities.find(a => a.id === 'grab')!;
		const smash = { ...Utils.copy(grab), id: 'smash', name: 'Smash' };
		smash.sections.filter(s => s.type === 'roll').forEach(s => {
			s.roll.tier1 = s.roll.tier2 = s.roll.tier3 = '5 damage; M < 3, grabbed';
		});
		keth.class.featuresByLevel[0].features.push(FactoryLogic.feature.createAbility({ ability: smash }));
		const world = createWorld([ keth, createHero('lliarion', 'Lliarion') ]);

		// Two goblins, with Might 0 and Might 3, on the shared map
		const encounter = FactoryLogic.createEncounter();
		const goblin = (id: string, might: number) => {
			const monster = Utils.copy(MonsterData.angulotl.monsters[0]);
			monster.stamina = 20;
			monster.id = id;
			monster.role.organization = MonsterOrganizationType.Platoon;
			monster.characteristics = monster.characteristics.map(c => ({ ...c, value: c.characteristic === Characteristic.Might ? might : 0 }));
			monster.state = { ...monster.state, staminaDamage: 0, staminaTemp: 0, conditions: [] };
			return monster;
		};
		encounter.groups.push({ ...FactoryLogic.createEncounterGroup(), slots: [ { ...FactoryLogic.createEncounterSlot('g'), monsters: [ goblin('weak', 0), goblin('strong', 3) ] } ] });
		world.session.encounters.push(encounter);
		const map = FactoryLogic.createTacticalMap();
		map.items.push(
			{ ...FactoryLogic.createMapMini(), id: 'm-weak', content: { type: 'monster', encounterID: encounter.id, id: 'weak' } },
			{ ...FactoryLogic.createMapMini(), id: 'm-strong', content: { type: 'monster', encounterID: encounter.id, id: 'strong' } }
		);
		world.session.tacticalMaps.push(map);
		world.session.playerViewID = map.id;
		const state = createJoined(world);

		const used = PlayerHostLogic.receive(state, world, { kind: 'ability-use', abilityID: 'smash', rollState: RollState.Standard, targetIDs: [ 'm-weak', 'm-strong' ] }, 'p-ann');
		// The ability goes in the log; what it did goes on the table, for the director only
		expect(used.state.chatLog[0].ability?.ability.name).toBe('Smash');
		const world1 = after(world, used);
		const item = world1.session.table[0];
		expect(item.directorOnly).toBe(true);
		expect(TableLogic.getForPlayer(world1.session.table, 'keth')).toEqual([]);
		const outcomes = item.outcomes!.outcomes;
		expect(outcomes.map(o => [ o.miniID, o.parts.map(p => [ p.text, p.status ]) ])).toEqual([
			[ 'm-weak', [ [ '5 damage', 'pending' ], [ 'grabbed', 'pending' ] ] ],
			[ 'm-strong', [ [ '5 damage', 'pending' ], [ 'resisted grabbed', 'none' ] ] ]
		]);

		// The weak goblin's damage and grab, applied: the session is saved with it hurt and grabbed, and everyone is sent the card again
		const applied = PlayerHostLogic.resolveOutcome(used.state, world1, item.id, 'm-weak', null, true);
		expect(applied.saves.map(s => s.kind)).toEqual([ 'session' ]);
		const world2 = after(world1, applied);
		const weak = world2.session.encounters[0].groups[0].slots[0].monsters[0];
		expect(weak.state.staminaDamage).toBe(5);
		expect(weak.state.conditions.map(c => c.type)).toEqual([ ConditionType.Grabbed ]);
		expect(world2.session.table[0].outcomes!.outcomes.map(o => o.parts.map(p => p.status))).toEqual([ [ 'done', 'done' ], [ 'pending', 'none' ] ]);

		// Not twice
		expect(after(world2, PlayerHostLogic.resolveOutcome(applied.state, world2, item.id, 'm-weak', null, true)).session.encounters[0].groups[0].slots[0].monsters[0].state.staminaDamage).toBe(5);

		// The strong goblin's damage, skipped: nothing else changes; with everything dealt with, it leaves the table, and the director's log keeps it
		const dismissed = PlayerHostLogic.resolveOutcome(applied.state, world2, item.id, 'm-strong', 0, false);
		const world3 = after(world2, dismissed);
		expect(world3.session.table).toEqual([]);
		expect(world3.session.encounters[0].groups[0].slots[0].monsters[1].state.staminaDamage).toBe(0);
		const record = dismissed.state.chatLog[dismissed.state.chatLog.length - 1];
		expect(record.record?.outcomes?.outcomes.map(o => o.parts.map(p => p.status))).toEqual([ [ 'done', 'done' ], [ 'dismissed', 'none' ] ]);
		expect(record.to?.id).toBe(DIRECTOR_CHAT_ID);
		// Only the director is sent it
		expect(dismissed.outbox).toEqual([]);
	});

	test('the director asks for initiative; the first player to roll it decides which side acts first, and the encounter is set', () => {
		const world = createWorld();
		const encounter = { ...FactoryLogic.createEncounter(), name: 'Goblin Ambush' };
		encounter.heroes.push(Utils.copy(world.heroes[0]));
		encounter.heroes[0].state.encounterState = 'finished';
		world.session.encounters.push(encounter);
		const state = createJoined(world);

		const asked = PlayerHostLogic.requestInitiative(state, world, encounter.id);
		const world1 = after(world, asked);
		const item = world1.session.table[0];
		expect(item.initiative).toEqual({ encounterID: encounter.id, encounterName: 'Goblin Ambush', roll: null, roller: null, side: null });
		expect(kinds(asked.outbox)).toEqual([ 'chat', 'chat' ]);
		// Not for an encounter that isn't there
		expect(PlayerHostLogic.requestInitiative(state, world, 'nothing').saves).toEqual([]);

		// Ann rolls a 10: the heroes act first, and everyone is ready for the first round; it leaves the table, and the log keeps it
		const rolled = PlayerHostLogic.receive(asked.state, world1, { kind: 'initiative-roll', itemID: item.id }, 'p-ann');
		const world2 = after(world1, rolled);
		expect(world2.session.table).toEqual([]);
		expect([ world2.session.encounters[0].initiative, world2.session.encounters[0].heroes[0].state.encounterState ]).toEqual([ 'heroes', 'ready' ]);
		const initiative = rolled.state.chatLog[rolled.state.chatLog.length - 1].record!.initiative!;
		expect(initiative.roll?.total).toBe(10);
		expect(initiative.roller).toEqual({ heroID: 'keth', heroName: 'Keth', playerName: 'Ann' });
		expect(initiative.side).toBe('heroes');

		// Only the first roll counts
		expect(PlayerHostLogic.receive(rolled.state, world2, { kind: 'initiative-roll', itemID: item.id }, 'p-bob').saves).toEqual([]);

		// The director can roll it too; a 1 means the monsters act first
		const low = { ...world1, rng: () => 0 };
		const director = PlayerHostLogic.rollInitiative(asked.state, low, item.id);
		expect(after(low, director).session.encounters[0].initiative).toBe('monsters');
		expect(director.state.chatLog[director.state.chatLog.length - 1].record!.initiative!.roller!.playerName).toBe('Director');
	});

	test('a player can end their hero\'s turn, only while it\'s their turn; everyone is told', () => {
		const world = createWorld();
		// Keth (Ann's hero) and Lliarion are in an encounter
		const encounter = FactoryLogic.createEncounter();
		encounter.heroes.push(Utils.copy(world.heroes[0]), Utils.copy(world.heroes[1]));
		world.session.encounters.push(encounter);
		const state = createJoined(world);
		const endTurn = () => PlayerHostLogic.receive(state, world, { kind: 'end-turn' }, 'p-ann');

		// Not Keth's turn: nothing happens
		expect(endTurn().saves).toEqual([]);
		encounter.heroes[1].state.encounterState = 'current';
		expect(endTurn().saves).toEqual([]);

		// Keth's turn: it's finished, and the chat says so
		encounter.heroes[1].state.encounterState = 'ready';
		encounter.heroes[0].state.encounterState = 'current';
		const ended = endTurn();
		const save = ended.saves[0];
		expect(save.kind).toBe('session');
		expect(save.kind === 'session' ? save.session.encounters[0].heroes.map(h => h.state.encounterState) : null).toEqual([ 'finished', 'ready' ]);
		expect(ended.state.chatLog[0].notice).toBe('Keth ended their turn');
		expect(kinds(ended.outbox)).toEqual([ 'chat', 'chat' ]);
		// The director's own session is left as it was
		expect(encounter.heroes[0].state.encounterState).toBe('current');

		// Bob isn't playing anyone
		expect(PlayerHostLogic.receive(state, world, { kind: 'end-turn' }, 'p-bob').saves).toEqual([]);
	});

	test('a player can move the minis of monsters their hero controls in the encounter, but not other players\' ones', () => {
		const world = createWorld();
		// In this encounter Keth (played by Ann) controls a wolf
		const encounter = FactoryLogic.createEncounter();
		const keth = { ...FactoryLogic.createHero(), id: 'keth' };
		keth.state.controlledSlots = [ { ...FactoryLogic.createEncounterSlot('w'), monsters: [ { ...MonsterData.angulotl.monsters[0], id: 'wolf' } ] } ];
		encounter.heroes.push(keth);
		world.session.encounters.push(encounter);
		const map = FactoryLogic.createTacticalMap();
		map.items.push(floor());
		map.items.push({ ...FactoryLogic.createMapMini(), id: 'mini-wolf', content: { type: 'monster' as const, encounterID: encounter.id, id: 'wolf' } });
		world.session.tacticalMaps.push(map);
		world.session.playerViewID = map.id;
		const state = createJoined(world);

		const move = (from: string) => PlayerHostLogic.receive(state, world, { kind: 'mini-move', mapID: map.id, miniID: 'mini-wolf', x: 3, y: 4 }, from);
		expect(move('p-ann').saves).toHaveLength(1);
		expect(move('p-bob').saves).toEqual([]);
	});

	test('a player\'s move counts towards the squares their hero has moved, once the encounter has started', () => {
		const world = createWorld();
		const encounter = FactoryLogic.createEncounter();
		encounter.round = 0;
		encounter.heroes.push({ ...FactoryLogic.createHero(), id: 'keth' });
		world.session.encounters.push(encounter);
		const map = FactoryLogic.createTacticalMap();
		map.items.push(floor());
		map.items.push({ ...FactoryLogic.createMapMini(), id: 'mini-keth', position: { x: 1, y: 1, z: 0 }, content: { type: 'hero' as const, encounterID: encounter.id, id: 'keth' } });
		world.session.tacticalMaps.push(map);
		world.session.playerViewID = map.id;
		const state = createJoined(world);

		const movedSquares = () => {
			const saved = PlayerHostLogic.receive(state, world, { kind: 'mini-move', mapID: map.id, miniID: 'mini-keth', x: 4, y: 3 }, 'p-ann').saves[0];
			return saved.kind === 'session' ? saved.session.encounters[0].heroes[0].state.squaresMoved : null;
		};

		// Setting out minis before the first turn isn't movement
		expect(movedSquares()).toBeUndefined();
		// Three across and two down is three squares, going diagonally
		encounter.round = 1;
		expect(movedSquares()).toBe(3);
	});

	test('a player can move their own hero\'s mini on the shared map, and nothing else', () => {
		const world = createWorld();
		const map = FactoryLogic.createTacticalMap();
		const keth = { ...FactoryLogic.createMapMini(), id: 'mini-keth', content: { type: 'hero' as const, encounterID: '', id: 'keth' } };
		const goblin = { ...FactoryLogic.createMapMini(), id: 'mini-goblin', content: { type: 'monster' as const, encounterID: 'e', id: 'goblin' } };
		map.items.push(floor(), keth, goblin);
		world.session.tacticalMaps.push(map);
		world.session.playerViewID = map.id;
		const state = createJoined(world);

		const move = (miniID: string, from: string, x: number) => PlayerHostLogic.receive(state, world, { kind: 'mini-move', mapID: map.id, miniID: miniID, x: x, y: 4 }, from);

		const moved = move('mini-keth', 'p-ann', 3);
		expect(moved.saves).toHaveLength(1);
		const saved = moved.saves[0];
		expect(saved.kind).toBe('session');
		const position = saved.kind === 'session' ? saved.session.tacticalMaps[0].items.find(i => i.id === 'mini-keth') : null;
		expect(position && (position.type === 'mini') ? position.position : null).toEqual({ x: 3, y: 4, z: keth.position.z });
		// The director's session itself is left alone; the save carries the change
		expect(keth.position.x).not.toBe(3);

		// A monster, a player with no hero, half a square, or a map that isn't shared
		expect(move('mini-goblin', 'p-ann', 3).saves).toEqual([]);
		expect(move('mini-keth', 'p-bob', 3).saves).toEqual([]);
		expect(move('mini-keth', 'p-ann', 2.5).saves).toEqual([]);
		const notShared = { ...world, session: { ...world.session, playerViewID: null } };
		expect(PlayerHostLogic.receive(state, notShared, { kind: 'mini-move', mapID: map.id, miniID: 'mini-keth', x: 3, y: 4 }, 'p-ann').saves).toEqual([]);
	});

	test('a player can\'t move a mini off the tiles or through a wall that blocks movement', () => {
		const world = createWorld();
		const map = FactoryLogic.createTacticalMap();
		const keth = { ...FactoryLogic.createMapMini(), id: 'mini-keth', position: { x: 1, y: 4, z: 0 }, content: { type: 'hero' as const, encounterID: '', id: 'keth' } };
		const wall = { ...FactoryLogic.createMapWall(), pointA: { x: 5, y: 0, z: 0 }, pointB: { x: 5, y: 10, z: 0 }, blocksMovement: true };
		map.items.push(floor(), wall, keth);
		world.session.tacticalMaps.push(map);
		world.session.playerViewID = map.id;
		const state = createJoined(world);

		const move = (x: number, y: number) => PlayerHostLogic.receive(state, world, { kind: 'mini-move', mapID: map.id, miniID: 'mini-keth', x: x, y: y }, 'p-ann');
		expect(move(3, 4).saves).toHaveLength(1);
		// Off the floor, and through the wall
		expect(move(1, 12).saves).toEqual([]);
		expect(move(7, 4).saves).toEqual([]);
		// A wall that doesn't block movement can be walked through
		wall.blocksMovement = false;
		expect(move(7, 4).saves).toHaveLength(1);
	});

	test('a dragged mini can go round the end of a wall, and every square it goes through counts', () => {
		const world = createWorld();
		const encounter = FactoryLogic.createEncounter();
		encounter.round = 1;
		encounter.heroes.push({ ...FactoryLogic.createHero(), id: 'keth' });
		world.session.encounters.push(encounter);
		const map = FactoryLogic.createTacticalMap();
		const keth = { ...FactoryLogic.createMapMini(), id: 'mini-keth', position: { x: 3, y: 4, z: 0 }, content: { type: 'hero' as const, encounterID: encounter.id, id: 'keth' } };
		// A wall between columns 4 and 5, from the top down to row 6, which is open
		const wall = { ...FactoryLogic.createMapWall(), pointA: { x: 5, y: 0, z: 0 }, pointB: { x: 5, y: 6, z: 0 }, blocksMovement: true };
		map.items.push(floor(), wall, keth);
		world.session.tacticalMaps.push(map);
		world.session.playerViewID = map.id;
		const state = createJoined(world);

		const move = (path?: { x: number, y: number }[]) => PlayerHostLogic.receive(state, world, path ? { kind: 'mini-move', mapID: map.id, miniID: 'mini-keth', x: 7, y: 4, path: path } : { kind: 'mini-move', mapID: map.id, miniID: 'mini-keth', x: 7, y: 4 }, 'p-ann');
		const squaresMoved = (result: ReturnType<typeof move>) => {
			const saved = result.saves[0];
			return saved && (saved.kind === 'session') ? saved.session.encounters[0].heroes[0].state.squaresMoved : null;
		};

		// Straight across goes through the wall
		expect(move().saves).toEqual([]);
		expect(move([ { x: 3, y: 4 }, { x: 4, y: 4 }, { x: 5, y: 4 }, { x: 6, y: 4 }, { x: 7, y: 4 } ]).saves).toEqual([]);
		// Round the end of it is fine, and counts five squares rather than four
		const around = [ { x: 3, y: 4 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }, { x: 6, y: 5 }, { x: 7, y: 4 } ];
		expect(squaresMoved(move(around))).toBe(5);
		// A path with a jump in it isn't one
		expect(move([ { x: 3, y: 4 }, { x: 4, y: 6 }, { x: 5, y: 6 }, { x: 6, y: 5 }, { x: 7, y: 4 } ]).saves).toEqual([]);
		// With Shift held, the move is made but doesn't count
		const free = PlayerHostLogic.receive(state, world, { kind: 'mini-move', mapID: map.id, miniID: 'mini-keth', x: 7, y: 4, path: around, free: true }, 'p-ann');
		expect(free.saves).toHaveLength(1);
		expect(squaresMoved(free)).toBeUndefined();
	});

	test('a player can change level only by taking the stairs their mini is on', () => {
		const world = createWorld();
		const map = FactoryLogic.createTacticalMap();
		const keth = { ...FactoryLogic.createMapMini(), id: 'mini-keth', position: { x: 1, y: 4, z: 0 }, content: { type: 'hero' as const, encounterID: '', id: 'keth' } };
		const stairs = { ...FactoryLogic.createMapFurniture('stairs'), position: { x: 1, y: 4, z: 0 }, dimensions: { width: 1, height: 2, depth: 1 }, toLevel: 3 };
		map.items.push(floor(), stairs, keth);
		world.session.tacticalMaps.push(map);
		world.session.playerViewID = map.id;
		const state = createJoined(world);

		const move = (x: number, y: number, z: number) => PlayerHostLogic.receive(state, world, { kind: 'mini-move', mapID: map.id, miniID: 'mini-keth', x: x, y: y, z: z }, 'p-ann');
		// Not to a level the stairs don't go to, and not while moving across the map
		expect(move(1, 4, 2).saves).toEqual([]);
		expect(move(2, 4, 3).saves).toEqual([]);
		const saves = move(1, 4, 3).saves;
		expect(saves).toHaveLength(1);
		const saved = saves[0].kind === 'session' ? saves[0].session.tacticalMaps[0].items.find(i => i.id === 'mini-keth') : null;
		expect(saved && (saved.type === 'mini') ? saved.position : null).toEqual({ x: 1, y: 4, z: 3 });
		// Off the stairs, there's no way up
		keth.position = { x: 3, y: 4, z: 0 };
		expect(move(3, 4, 3).saves).toEqual([]);
	});

	test('a ping on the shared map goes to everyone, labelled with the hero, at most once a second each', () => {
		const world = createWorld();
		const map = FactoryLogic.createTacticalMap();
		world.session.tacticalMaps.push(map);
		world.session.playerViewID = map.id;
		const state = createJoined(world);
		const ping = (from: string, now: number, mapID = map.id, x = 3) => PlayerHostLogic.receive(state, { ...world, now: now }, { kind: 'map-ping-send', mapID: mapID, x: x, y: 4 }, from);

		const sent = ping('p-ann', 2000);
		expect(sent.pings).toHaveLength(1);
		expect(sent.pings[0]).toMatchObject({ mapID: map.id, x: 3, y: 4, label: 'Keth' });
		expect(sent.outbox).toEqual([ { message: { kind: 'map-ping', ping: sent.pings[0] }, to: [ 'p-ann', 'p-bob' ] } ]);
		// Bob isn't playing anyone, so his own name is shown; everyone keeps the same colour
		expect(ping('p-bob', 2000).pings[0].label).toBe('Bob');
		expect(ping('p-ann', 9000).pings[0].color).toBe(sent.pings[0].color);

		// Too soon after the last one, half a square, or a map that isn't being shared
		expect(PlayerHostLogic.receive(sent.state, { ...world, now: 2500 }, { kind: 'map-ping-send', mapID: map.id, x: 3, y: 4 }, 'p-ann').pings).toEqual([]);
		expect(PlayerHostLogic.receive(sent.state, { ...world, now: 3001 }, { kind: 'map-ping-send', mapID: map.id, x: 3, y: 4 }, 'p-ann').pings).toHaveLength(1);
		expect(ping('p-ann', 2000, map.id, 2.5).pings).toEqual([]);
		expect(ping('p-ann', 2000, 'another-map').pings).toEqual([]);

		// A ping keeps the level it was made on; from an older app it has none, and shows on every level
		expect(PlayerHostLogic.receive(state, { ...world, now: 2000 }, { kind: 'map-ping-send', mapID: map.id, x: 3, y: 4, z: 2 }, 'p-ann').pings[0].z).toBe(2);
		expect(sent.pings[0].z).toBeUndefined();
		expect(PlayerHostLogic.receive(state, { ...world, now: 2000 }, { kind: 'map-ping-send', mapID: map.id, x: 3, y: 4, z: 1.5 }, 'p-ann').pings).toEqual([]);
		expect(PlayerHostLogic.sendPing(createState(), world, map.id, 1, 1, 4).pings[0].z).toBe(4);

		// The director can ping too, even with nobody connected (for the second screen)
		const alone = PlayerHostLogic.sendPing(createState(), world, map.id, 1, 1);
		expect(alone.pings[0].label).toBe('Director');
		expect(alone.outbox).toEqual([]);
	});

	test('a ping on a shared regional map can be anywhere on the picture, but not off it or on a level', () => {
		const world = createWorld();
		const regionMap = FactoryLogic.createRegionMap();
		world.session.regionMaps.push(regionMap);
		world.session.playerViewID = regionMap.id;
		const state = createJoined(world);
		const ping = (x: unknown, y: unknown, z?: unknown) => PlayerHostLogic.receive(state, { ...world, now: 2000 }, { kind: 'map-ping-send', mapID: regionMap.id, x: x, y: y, z: z } as PlayerMessage, 'p-ann').pings;

		expect(ping(0.25, 0.75)[0]).toMatchObject({ mapID: regionMap.id, x: 0.25, y: 0.75, label: 'Keth' });
		expect(ping(0, 1)).toHaveLength(1);
		expect(ping(1.5, 0.5)).toEqual([]);
		expect(ping(-0.1, 0.5)).toEqual([]);
		expect(ping('0.5', 0.5)).toEqual([]);
		expect(ping(0.5, 0.5, 1)).toEqual([]);

		// The director too
		expect(PlayerHostLogic.sendPing(createState(), world, regionMap.id, 0.5, 0.5).pings).toHaveLength(1);

		// Only while it's the map being shared
		world.session.playerViewID = null;
		expect(PlayerHostLogic.sendPing(createState(), world, regionMap.id, 0.5, 0.5).pings).toEqual([]);
	});

	test('each player is given a colour as they join: the free one least like those in use', () => {
		const world = createWorld();
		const join = (state: HostState, clientID: string) => PlayerHostLogic.receive(state, world, hello(clientID, clientID), `p-${clientID}`).state;
		const colorOf = (state: HostState, clientID: string) => state.players[`p-${clientID}`].color;

		// The first, then whichever is furthest round the colour wheel from those in use
		let state = join(createState(), 'ann');
		expect(colorOf(state, 'ann')).toBe('red');
		state = join(state, 'bob');
		expect(colorOf(state, 'bob')).toBe('teal');
		state = join(state, 'cat');
		expect(colorOf(state, 'cat')).toBe('purple');
		expect(PlayerHostLogic.chooseColor([ 'blue' ])).toBe('yellow');
		// Once every colour is taken, one of the least used
		const all = [ 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink' ];
		expect(PlayerHostLogic.chooseColor([ ...all, 'red' ])).not.toBe('red');

		// A player who drops out and comes back keeps their colour, unless someone else has been given it meanwhile
		const left = PlayerHostLogic.peerLeft(state, 'p-bob');
		expect(colorOf(join(left, 'bob'), 'bob')).toBe('teal');
		expect(PlayerHostLogic.chooseColor([ 'red', 'purple', 'teal' ], 'teal')).not.toBe('teal');
		expect(PlayerHostLogic.chooseColor([ 'red' ], 'pink')).toBe('pink');
		expect(PlayerHostLogic.chooseColor([ 'red' ], 'red')).toBe('teal');

		// Pings and measures are shown in it; the director's are in a colour of their own
		expect(PlayerHostLogic.getSenderColor(state, 'ann')).toBe(PlayerHostLogic.getColorValue('red'));
		expect(PlayerHostLogic.getSenderColor(state, DIRECTOR_CHAT_ID)).not.toBe(PlayerHostLogic.getColorValue('red'));
		// And everyone is told everyone else's
		expect(PlayerHostLogic.getParticipants(state.players, {}, []).find(p => p.id === 'cat')?.color).toBe(PlayerHostLogic.getColorValue('purple'));
	});

	test('an X-card reaches the director, saying nothing about who sent it', () => {
		const world = createWorld();
		const state = createJoined(world);
		const result = PlayerHostLogic.receive(state, world, { kind: 'x-card' }, 'p-ann');
		expect(result.xCard).toBe(true);
		// Nobody else is told, nothing is said in chat, and nothing about Ann is kept
		expect(result.outbox).toEqual([]);
		expect(result.state).toEqual(state);
		expect(JSON.stringify(result)).toBe(JSON.stringify({ ...PlayerHostLogic.receive(state, world, { kind: 'x-card' }, 'p-bob'), state: result.state }));
		// Only from a player who's connected
		expect(PlayerHostLogic.receive(state, world, { kind: 'x-card' }, 'p-stranger').xCard).toBe(false);
	});

	test('a player can change to a colour nobody else has, and keeps it if they come back', () => {
		const world = createWorld();
		// Ann is red, Bob is teal
		const state = createJoined(world);
		const setColor = (from: string, color: unknown) => PlayerHostLogic.receive(state, world, { kind: 'set-color', color: color } as PlayerMessage, from).state;

		const changed = setColor('p-ann', 'pink');
		expect(changed.players['p-ann'].color).toBe('pink');
		expect(PlayerHostLogic.getParticipants(changed.players, {}, []).find(p => p.id === 'ann')?.color).toBe(PlayerHostLogic.getColorValue('pink'));
		expect(PlayerHostLogic.receive(PlayerHostLogic.peerLeft(changed, 'p-ann'), world, hello('ann', 'Ann'), 'p-ann2').state.players['p-ann2'].color).toBe('pink');

		// Not to Bob's colour, or to something that isn't a colour; their own colour is fine
		expect(setColor('p-ann', 'teal').players['p-ann'].color).toBe('red');
		expect(setColor('p-ann', 'tartan').players['p-ann'].color).toBe('red');
		expect(setColor('p-ann', 'red').players['p-ann'].color).toBe('red');
		// Nor from someone who isn't connected
		expect(setColor('p-stranger', 'pink')).toEqual(state);
	});

	test('what a player measures on the shared map goes, exactly as sent, to everyone else and the director\'s screens', () => {
		const world = createWorld();
		const map = FactoryLogic.createTacticalMap();
		const mini = { ...FactoryLogic.createMapMini(), id: 'mini-keth', position: { x: 1, y: 1, z: 0 } };
		map.items.push(floor(), mini);
		world.session.tacticalMaps.push(map);
		world.session.playerViewID = map.id;
		const state = createJoined(world);
		const route = { mapID: map.id, miniID: mini.id, mode: 'route' as const, from: { x: 1, y: 1 }, square: { x: 3, y: 1, z: 0 }, path: [ { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 } ], distance: 2 };
		const measure = (measure: unknown, from = 'p-ann') => PlayerHostLogic.receive(state, world, { kind: 'map-measure-send', measure: measure } as PlayerMessage, from);

		const sent = measure(route);
		const shared = sent.measures[0].measure!;
		expect(shared).toEqual({ ...route, senderID: 'ann', label: 'Keth', color: PlayerHostLogic.getSenderColor(state, 'ann') });
		// Not back to the player who sent it
		expect(sent.outbox).toEqual([ { message: { kind: 'map-measure', senderID: 'ann', measure: shared }, to: [ 'p-bob' ] } ]);

		// A straight-line distance, and a route that can't be made, are fine too
		expect(measure({ ...route, mode: 'distance', path: null }).measures[0].measure).not.toBeNull();
		expect(measure({ ...route, path: null, distance: null }).measures[0].measure).not.toBeNull();

		// Stopping, and anything unsound, is taken as stopping
		[
			null,
			{ ...route, mapID: 'another-map' },
			{ ...route, miniID: 'no-such-mini' },
			{ ...route, mode: 'teleport' },
			{ ...route, from: { x: 1.5, y: 1 } },
			{ ...route, distance: -1 },
			{ ...route, path: [] },
			{ ...route, path: null },
			{ ...route, mode: 'distance', path: null, distance: null }
		].forEach(bad => {
			const result = measure(bad);
			expect(result.measures).toEqual([ { senderID: 'ann', measure: null } ]);
			expect(result.outbox[0].message).toEqual({ kind: 'map-measure', senderID: 'ann', measure: null });
		});

		// When they go, whatever they were measuring goes with them
		const left = PlayerHostLogic.leave(state, 'p-ann');
		expect(left.state.players['p-ann']).toBeUndefined();
		expect(left.measures).toEqual([ { senderID: 'ann', measure: null } ]);
		expect(left.outbox).toEqual([ { message: { kind: 'map-measure', senderID: 'ann', measure: null }, to: [ 'p-bob' ] } ]);

		// The director can measure too, even with nobody connected (for the second screen)
		const alone = PlayerHostLogic.sendMeasure(createState(), world, route);
		expect(alone.measures[0].measure).toMatchObject({ senderID: DIRECTOR_CHAT_ID, label: 'Director', distance: 2 });
		expect(alone.outbox).toEqual([]);
	});

	test('a player playing a hero can send changes to it, which are saved', () => {
		const world = createWorld();
		const hero = { ...createHero('keth', 'Keth the Bold') };
		const result = PlayerHostLogic.receive(createJoined(world), world, { kind: 'submit-hero', hero: hero, update: true }, 'p-ann');
		expect(result.saves).toEqual([ { kind: 'hero', hero: expect.objectContaining({ id: 'keth', name: 'Keth the Bold' }) } ]);
		expect(result.outbox).toEqual([ { message: { kind: 'submit-hero-result', heroName: 'Keth the Bold', update: true, problems: [] }, to: 'p-ann' } ]);
	});

	test('a player\'s changes to their hero\'s vitals (and their companion\'s) go into the encounter they\'re in', () => {
		const world = createWorld();
		const encounter = FactoryLogic.createEncounter();
		const inEncounter = Utils.copy(world.heroes[0]);
		const wolf = { ...Utils.copy(MonsterData.angulotl.monsters[0]), id: 'wolf', name: 'Wolf' };
		inEncounter.state.controlledSlots.push({ ...FactoryLogic.createEncounterSlot('w'), monsters: [ wolf ] });
		encounter.heroes.push(inEncounter);
		world.session.encounters.push(encounter);
		world.selectedElementID = encounter.id;

		const changed = Utils.copy(inEncounter);
		changed.state.staminaDamage = 7;
		changed.state.controlledSlots[0].monsters[0].state.staminaDamage = 3;
		const result = PlayerHostLogic.receive(createJoined(world), world, { kind: 'submit-hero', hero: changed, update: true }, 'p-ann');
		expect(result.saves).toHaveLength(1);
		const saved = result.saves[0].kind === 'session' ? result.saves[0].session.encounters[0].heroes[0] : null;
		expect(saved?.state.staminaDamage).toBe(7);
		expect(saved?.state.controlledSlots[0].monsters[0].state.staminaDamage).toBe(3);
		// The hero list's copy is left alone while they're in the encounter
		expect(result.saves.some(s => s.kind === 'hero')).toBe(false);
	});

	test('a hero is refused when no campaign is being hosted', () => {
		const world = createWorld();
		const result = PlayerHostLogic.receive(createJoined(world), { ...world, campaign: null }, { kind: 'submit-hero', hero: createHero('new', 'New'), update: false }, 'p-bob');
		expect(result.saves).toEqual([]);
		expect(result.outbox[0].message).toEqual(expect.objectContaining({ kind: 'submit-hero-result', problems: [ 'The director isn\'t running a campaign.' ] }));
	});

	test('removing a player tells them, frees their hero, and forgets them', () => {
		const result = PlayerHostLogic.removePlayer(createJoined(createWorld()), 'p-ann');
		expect(result.outbox).toEqual([ { message: { kind: 'removed' }, to: 'p-ann' } ]);
		expect(result.state.claims).toEqual({});
		expect(Object.keys(result.state.players)).toEqual([ 'p-bob' ]);
		expect(result.state.blockedClientIDs).toEqual([ 'ann' ]);
	});

	test('a hero is sent to its player as active, so marking it active isn\'t a change for them', () => {
		const world = createWorld([ { ...createHero('keth', 'Keth'), isActive: false }, createHero('lliarion', 'Lliarion') ]);
		const state = createJoined(world);
		const sent = PlayerHostLogic.sendHeroToAll(state, world);
		const message = sent.outbox.find(o => o.message.kind === 'your-hero')!.message;
		expect(message.kind === 'your-hero' && message.hero?.isActive).toBe(true);

		const marked = { ...world, heroes: [ createHero('keth', 'Keth'), world.heroes[1] ] };
		expect(PlayerHostLogic.sendHeroToAll(sent.state, marked).outbox).toEqual([]);
	});

	test('a hero is only sent again when it has changed', () => {
		const world = createWorld();
		const state = createJoined(world);
		expect(PlayerHostLogic.sendHeroToAll(state, world).outbox.filter(o => o.message.kind === 'your-hero').map(o => o.to)).toEqual([ 'p-ann' ]);

		const sent = PlayerHostLogic.sendHeroToAll(state, world).state;
		expect(PlayerHostLogic.sendHeroToAll(sent, world).outbox).toEqual([]);

		const renamed = { ...world, heroes: [ createHero('keth', 'Keth the Bold'), world.heroes[1] ] };
		expect(kinds(PlayerHostLogic.sendHeroToAll(sent, renamed).outbox)).toEqual([ 'your-hero' ]);
	});

	test('a campaign hero is active exactly when it\'s claimed', () => {
		const world = createWorld();
		const state = createJoined(world);
		// Both heroes start active; Ann has claimed Keth
		expect(PlayerHostLogic.getActiveChanges(world.campaignHeroes, state.claims).map(h => [ h.id, h.isActive ])).toEqual([ [ 'lliarion', false ] ]);

		const released = PlayerHostLogic.receive(state, world, { kind: 'claim-hero', heroID: null }, 'p-ann').state;
		const inactive = world.campaignHeroes.map(h => ({ ...h, isActive: false }));
		expect(PlayerHostLogic.getActiveChanges(inactive, released.claims)).toEqual([]);
		expect(PlayerHostLogic.getActiveChanges(inactive, state.claims).map(h => [ h.id, h.isActive ])).toEqual([ [ 'keth', true ] ]);
	});

	test('a change to what\'s shared is sent to everyone, and counts as a new revision', () => {
		const world = createWorld();
		const state = createJoined(world);
		const unchanged = PlayerHostLogic.updateShared(state, { value: state.sync.value, assets: {} });
		expect(unchanged.state).toBe(state);
		expect(unchanged.outbox).toEqual([]);

		const changed = PlayerHostLogic.updateShared(state, { value: { ...state.sync.value, playerViewID: 'map' }, assets: {} });
		expect(changed.state.sync.revision).toBe(2);
		expect(changed.outbox).toHaveLength(1);
		expect([ 'session-patch', 'session-snapshot' ]).toContain(changed.outbox[0].message.kind);
		expect([ ...changed.outbox[0].to ].sort()).toEqual([ 'p-ann', 'p-bob' ]);
	});
});
