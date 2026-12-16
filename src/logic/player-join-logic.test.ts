import { JoinState, PlayerJoinLogic } from '@/logic/player-join-logic';
import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { HeroSyncLogic } from '@/logic/hero-sync-logic';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerProtocolLogic } from '@/logic/player-protocol-logic';
import { PlayerSyncLogic } from '@/logic/player-sync-logic';

const createHero = (name: string) => {
	const hero = FactoryLogic.createHero();
	hero.id = 'keth';
	hero.name = name;
	return hero;
};

// Connected to the director (peer 'host'), at revision 1
const createConnected = (): JoinState => {
	const session = FactoryLogic.createSession();
	return PlayerJoinLogic.receive(PlayerJoinLogic.createState(), { kind: 'session-snapshot', session: session, revision: 1 }, 'host').state;
};

const chatEntry = (text: string) => PlayerChatLogic.createEntry({ id: 'director', name: 'Director' }, null, text, [], 1000)!;

describe('PlayerJoinLogic', () => {
	test('the device that sends the session is the director', () => {
		const state = createConnected();
		expect(state.status).toBe('connected');
		expect(state.hostID).toBe('host');
		expect(state.revision).toBe(1);
	});

	test('a change is applied when it follows on from what the player has', () => {
		const state = createConnected();
		const operations = PlayerSyncLogic.diff(state.synced, { ...state.synced, playerViewID: 'map' });
		const result = PlayerJoinLogic.receive(state, { kind: 'session-patch', baseRevision: 1, revision: 2, operations: operations }, 'host');
		expect(result.state.synced?.playerViewID).toBe('map');
		expect(result.state.revision).toBe(2);
		expect(result.changed.session).toBe(true);
		expect(result.replies).toEqual([]);
	});

	test('after a missed change, the player asks for everything, once', () => {
		const state = createConnected();
		const missed = PlayerJoinLogic.receive(state, { kind: 'session-patch', baseRevision: 5, revision: 6, operations: [] }, 'host');
		expect(missed.replies).toEqual([ { kind: 'snapshot-request' } ]);
		expect(missed.state.revision).toBe(1);

		const again = PlayerJoinLogic.receive(missed.state, { kind: 'session-patch', baseRevision: 6, revision: 7, operations: [] }, 'host');
		expect(again.replies).toEqual([]);

		// The snapshot arrives, and the player is in step again
		const caughtUp = PlayerJoinLogic.receive(again.state, { kind: 'session-snapshot', session: FactoryLogic.createSession(), revision: 7 }, 'host');
		expect(caughtUp.state.awaitingSnapshot).toBe(false);
		expect(caughtUp.state.revision).toBe(7);
	});

	test('a change that can\'t be applied means asking for everything', () => {
		const result = PlayerJoinLogic.receive(createConnected(), { kind: 'session-patch', baseRevision: 1, revision: 2, operations: [ { path: [ 'no', 'such', 'thing' ], remove: true } ] }, 'host');
		expect(result.replies).toEqual([ { kind: 'snapshot-request' } ]);
	});

	test('a ping is shown only if it comes from the director', () => {
		const state = createConnected();
		const ping = { id: 'p', mapID: 'map', x: 1, y: 2, label: 'Keth', color: '#d0453b' };
		expect(PlayerJoinLogic.receive(state, { kind: 'map-ping', ping: ping }, 'host').ping).toEqual(ping);
		expect(PlayerJoinLogic.receive(state, { kind: 'map-ping', ping: ping }, 'stranger').ping).toBeNull();
	});

	test('what someone is measuring is shown only if it comes from the director', () => {
		const state = createConnected();
		const measure = { mapID: 'map', miniID: 'mini', mode: 'distance' as const, from: { x: 1, y: 1 }, square: { x: 4, y: 1, z: 0 }, path: null, distance: 3, senderID: 'bob', label: 'Bob', color: '#d0453b' };
		expect(PlayerJoinLogic.receive(state, { kind: 'map-measure', senderID: 'bob', measure: measure }, 'host').measure).toEqual({ senderID: 'bob', measure: measure });
		expect(PlayerJoinLogic.receive(state, { kind: 'map-measure', senderID: 'bob', measure: null }, 'host').measure).toEqual({ senderID: 'bob', measure: null });
		expect(PlayerJoinLogic.receive(state, { kind: 'map-measure', senderID: 'bob', measure: measure }, 'stranger').measure).toBeNull();
	});

	test('chat, heroes and the player\'s hero are only taken from the director', () => {
		const state = createConnected();
		const entry = chatEntry('Hello');
		expect(PlayerJoinLogic.receive(state, { kind: 'chat', entry: entry }, 'player').state.chat).toEqual([]);
		expect(PlayerJoinLogic.receive(state, { kind: 'chat', entry: entry }, 'host').state.chat).toEqual([ entry ]);
		expect(PlayerJoinLogic.receive(state, { kind: 'your-hero', hero: createHero('Keth') }, 'player').state.syncedHero).toBeNull();
		expect(PlayerJoinLogic.receive(state, { kind: 'heroes', heroes: [], rules: null }, 'player').state).toBe(state);
	});

	test('the table is replaced whole by each copy the director sends', () => {
		const state = createConnected();
		const item = { id: 'i', createdAt: 0, from: { heroID: null, heroName: null, playerName: 'Director' }, heroes: [] };
		expect(PlayerJoinLogic.receive(state, { kind: 'table', items: [ item ], heroTokens: 3 }, 'player').state.table).toEqual([]);
		const added = PlayerJoinLogic.receive(state, { kind: 'table', items: [ item ], heroTokens: 3 }, 'host').state;
		expect(added.table).toEqual([ item ]);
		expect(added.heroTokens).toBe(3);
		expect(PlayerJoinLogic.receive(added, { kind: 'table', items: [], heroTokens: 0 }, 'host').state.table).toEqual([]);
	});

	test('what only the director sends, arriving before it\'s known who the director is, is taken once they are (and only from them)', () => {
		const state = PlayerJoinLogic.createState();
		const entry = chatEntry('Hello');
		let next = PlayerJoinLogic.receive(state, { kind: 'chat-history', entries: [ entry ] }, 'host').state;
		next = PlayerJoinLogic.receive(next, { kind: 'chat-history', entries: [ chatEntry('Forged') ] }, 'player').state;
		expect(next.chat).toEqual([]);
		next = PlayerJoinLogic.receive(next, { kind: 'session-snapshot', session: FactoryLogic.createSession(), revision: 1 }, 'host').state;
		expect(next.chat).toEqual([ entry ]);
		expect(next.held).toEqual([]);
	});

	test('a chat entry is updated in place', () => {
		const state = createConnected();
		const entry = chatEntry('Roll');
		const added = PlayerJoinLogic.receive(state, { kind: 'chat', entry: entry }, 'host').state;
		const updated = PlayerJoinLogic.receive(added, { kind: 'chat-update', entry: { ...entry, text: 'Rolled' } }, 'host').state;
		expect(updated.chat.map(e => e.text)).toEqual([ 'Rolled' ]);
	});

	test('the director\'s answer to a hero is kept, unless it\'s an accepted change to the hero being played', () => {
		const state = createConnected();
		const accepted = PlayerJoinLogic.receive(state, { kind: 'submit-hero-result', heroName: 'Keth', update: true, problems: [] }, 'host');
		expect(accepted.state.submitResult).toBeNull();
		const refused = PlayerJoinLogic.receive(state, { kind: 'submit-hero-result', heroName: 'Keth', update: true, problems: [ 'Conflict' ] }, 'host');
		expect(refused.state.submitResult).toEqual({ heroName: 'Keth', update: true, problems: [ 'Conflict' ] });
		const brought = PlayerJoinLogic.receive(state, { kind: 'submit-hero-result', heroName: 'Keth', update: false, problems: [] }, 'host');
		expect(brought.state.submitResult).toEqual({ heroName: 'Keth', update: false, problems: [] });
	});

	test('the connection ends when the player is removed, hosting stops, or the apps don\'t match; then nothing more is taken', () => {
		const state = createConnected();
		expect(PlayerJoinLogic.receive(state, { kind: 'removed' }, 'host').state.status).toBe('removed');
		expect(PlayerJoinLogic.receive(state, { kind: 'hosting-stopped' }, 'host').state.status).toBe('stopped');
		expect(PlayerJoinLogic.receive(state, { kind: 'version-mismatch', version: PlayerProtocolLogic.VERSION + 1 }, 'host').state.status).toBe('outdated');
		expect(PlayerJoinLogic.receive(state, { kind: 'version-mismatch', version: PlayerProtocolLogic.VERSION - 1 }, 'host').state.status).toBe('director-outdated');

		const stopped = PlayerJoinLogic.receive(state, { kind: 'hosting-stopped' }, 'host').state;
		const after = PlayerJoinLogic.receive(stopped, { kind: 'session-snapshot', session: FactoryLogic.createSession(), revision: 9 }, 'host');
		expect(after.state).toBe(stopped);
		expect(PlayerJoinLogic.peerLeft(stopped, 'host')).toBe(stopped);
	});

	test('losing the director means looking for them again, keeping what\'s shown', () => {
		const state = { ...createConnected(), chat: [ chatEntry('Hi') ] };
		expect(PlayerJoinLogic.peerLeft(state, 'player')).toBe(state);
		const lost = PlayerJoinLogic.peerLeft(state, 'host');
		expect(lost.status).toBe('reconnecting');
		expect(lost.hostID).toBeNull();

		const fresh = PlayerJoinLogic.reconnect(state);
		expect(fresh.hostID).toBeNull();
		expect(fresh.revision).toBeNull();
		expect(fresh.chat).toHaveLength(1);

		expect(PlayerJoinLogic.wentQuiet(state).status).toBe('reconnecting');
		expect(PlayerJoinLogic.wentQuiet(PlayerJoinLogic.createState()).status).toBe('connecting');
	});

	test('when the director\'s app closes, the player waits for it, keeping what\'s shown, until it\'s back', () => {
		const state = { ...createConnected(), chat: [ chatEntry('Hi') ] };
		// Only the director can say they're away
		expect(PlayerJoinLogic.receive(state, { kind: 'director-away' }, 'player').state).toBe(state);

		const away = PlayerJoinLogic.receive(state, { kind: 'director-away' }, 'host').state;
		expect(away.status).toBe('away');
		expect(away.hostID).toBeNull();
		expect(away.chat).toHaveLength(1);
		expect(PlayerJoinLogic.isFinished(away.status)).toBe(false);

		// Their connection closing, going quiet, or starting a fresh connection, doesn't change that
		expect(PlayerJoinLogic.peerLeft(away, 'host').status).toBe('away');
		expect(PlayerJoinLogic.wentQuiet(away).status).toBe('away');
		expect(PlayerJoinLogic.reconnect(away).status).toBe('away');

		// Back again (as a new device, after their page reloads)
		const back = PlayerJoinLogic.receive(away, { kind: 'session-snapshot', session: FactoryLogic.createSession(), revision: 1 }, 'host-again').state;
		expect(back.status).toBe('connected');
		expect(back.hostID).toBe('host-again');
	});

	test('missing files are listed until they arrive', () => {
		const portrait = `data:image/png;base64,${'A'.repeat(2000)}`;
		const extracted = PlayerSyncLogic.extractAssets({ ...createHero('Keth'), picture: portrait });
		const state = PlayerJoinLogic.receive(createConnected(), { kind: 'your-hero', hero: extracted.value }, 'host').state;
		const ids = Object.keys(extracted.assets);
		expect(PlayerJoinLogic.getMissing(state, () => undefined)).toEqual(ids);
		expect(PlayerJoinLogic.getMissing(state, id => extracted.assets[id])).toEqual([]);
	});

	test('a hero claimed for the first time is saved, with a notice', () => {
		const step = PlayerJoinLogic.getHeroSyncStep(null, createHero('Keth'), null);
		expect(step.save?.name).toBe('Keth');
		expect(step.notice).toEqual({ type: 'success', text: 'Keth has been saved to your heroes.' });
	});

	test('the player\'s own changes are sent, and the director\'s are taken', () => {
		const director = createHero('Keth');
		const base = HeroSyncLogic.getKey(director);

		const mine = { ...director, name: 'Keth the Bold' };
		const sending = PlayerJoinLogic.getHeroSyncStep(mine, director, base);
		expect(sending.send).toBe(mine);
		expect(sending.save).toBeNull();

		const theirs = { ...director, name: 'Keth the Brave' };
		const taking = PlayerJoinLogic.getHeroSyncStep({ ...director, folder: 'Mine' }, theirs, base);
		expect(taking.save).toEqual({ ...theirs, folder: 'Mine' });
		expect(taking.notice).toBeNull();
		expect(taking.base).toBe(HeroSyncLogic.getKey(theirs));
	});

	test('when both copies changed, the director\'s wins, with a warning', () => {
		const director = createHero('Keth');
		const base = HeroSyncLogic.getKey(director);
		const step = PlayerJoinLogic.getHeroSyncStep({ ...director, name: 'Mine' }, { ...director, name: 'Theirs' }, base);
		expect(step.save?.name).toBe('Theirs');
		expect(step.notice?.type).toBe('warning');
	});
});
