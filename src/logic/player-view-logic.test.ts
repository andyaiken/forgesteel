import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { PlayerViewLogic } from '@/logic/player-view-logic';

const createSession = () => {
	const session = FactoryLogic.createSession();

	const sharedEncounter = FactoryLogic.createEncounter();
	const secretEncounter = FactoryLogic.createEncounter();
	const miniEncounter = FactoryLogic.createEncounter();

	const map = FactoryLogic.createTacticalMap();
	const mini = FactoryLogic.createMapMini();
	mini.content = { type: 'monster', encounterID: miniEncounter.id, id: 'monster' };
	map.items.push(mini, FactoryLogic.createMapMini());

	session.encounters.push(sharedEncounter, secretEncounter, miniEncounter);
	session.tacticalMaps.push(map, FactoryLogic.createTacticalMap());
	session.montages.push(FactoryLogic.createMontage());
	session.negotiations.push(FactoryLogic.createNegotiation());

	return { session, sharedEncounter, miniEncounter, map };
};

describe('PlayerViewLogic.getSharedSession', () => {
	test('never shares campaigns', () => {
		const { session, sharedEncounter } = createSession();
		session.campaigns.push(FactoryLogic.createCampaign('Party', []));
		session.playerViewID = sharedEncounter.id;
		expect(PlayerViewLogic.getSharedSession(session).campaigns).toEqual([]);
	});

	test('shares nothing when nothing is shared', () => {
		const { session } = createSession();
		const shared = PlayerViewLogic.getSharedSession(session);
		expect(shared.playerViewID).toBeNull();
		expect([ ...shared.encounters, ...shared.montages, ...shared.negotiations, ...shared.tacticalMaps, ...shared.counters ]).toEqual([]);
	});

	test('only maps and files can be shared: anything else counts as sharing nothing', () => {
		const { session, sharedEncounter } = createSession();
		session.playerViewID = sharedEncounter.id;
		const shared = PlayerViewLogic.getSharedSession(session);
		expect(shared.playerViewID).toBeNull();
		expect([ ...shared.encounters, ...shared.montages, ...shared.negotiations, ...shared.tacticalMaps, ...shared.counters ]).toEqual([]);

		session.playerViewID = session.montages[0].id;
		expect(PlayerViewLogic.getSharedSession(session).montages).toEqual([]);
	});

	test('shares a map with the encounters its minis belong to', () => {
		const { session, map, miniEncounter } = createSession();
		session.playerViewID = map.id;
		const shared = PlayerViewLogic.getSharedSession(session);
		expect(shared.tacticalMaps.map(tm => tm.id)).toEqual([ map.id ]);
		expect(shared.encounters.map(e => e.id)).toEqual([ miniEncounter.id ]);
	});

	test('shares the file being shown, and only that one', () => {
		const { session } = createSession();
		const shown = { id: 'shown', name: 'Handout', type: 'image' as const, data: 'data:image/png;base64,AAAA' };
		const other = { id: 'other', name: 'Secret', type: 'pdf' as const, data: 'data:application/pdf;base64,BBBB' };
		session.playerViewID = shown.id;
		const shared = PlayerViewLogic.getSharedSession(session, [ shown, other ]);
		expect(shared.playerViewID).toBe(shown.id);
		expect(shared.file).toEqual(shown);
		expect([ ...shared.encounters, ...shared.tacticalMaps ]).toEqual([]);
	});

	test('a file that is no longer loaded counts as sharing nothing', () => {
		const { session } = createSession();
		session.playerViewID = 'gone';
		const shared = PlayerViewLogic.getSharedSession(session, []);
		expect(shared.playerViewID).toBeNull();
		expect(shared.file).toBeNull();
	});

	test('does not share loaded files while a map is shown', () => {
		const { session, map } = createSession();
		session.playerViewID = map.id;
		expect(PlayerViewLogic.getSharedSession(session, [ { id: 'image', name: 'Image', type: 'image', data: '' } ]).file).toBeNull();
	});

	test('a second screen gets the whole session, with only the file being shown', () => {
		const { session } = createSession();
		const shown = { id: 'shown', name: 'Handout', type: 'pdf' as const, data: '' };
		session.playerViewID = shown.id;
		const viewed = PlayerViewLogic.withShownFile(session, [ shown, { id: 'other', name: 'Other', type: 'image' as const, data: '' } ]);
		expect(viewed.file).toEqual(shown);
		expect(viewed.montages).toEqual(session.montages);
		expect(session.file).toBeUndefined();
	});

	test('does not change the session', () => {
		const { session, map } = createSession();
		session.playerViewID = map.id;
		const before = JSON.stringify(session);
		PlayerViewLogic.getSharedSession(session);
		expect(JSON.stringify(session)).toBe(before);
	});
});

describe('PlayerViewLogic map heroes', () => {
	test('sends the list heroes that minis on the shown map stand for, and only while a map is shown', () => {
		const { session, map } = createSession();
		const keth = { ...FactoryLogic.createHero(), id: 'keth' };
		const bob = { ...FactoryLogic.createHero(), id: 'bob' };
		const mini = FactoryLogic.createMapMini();
		mini.content = { type: 'hero', encounterID: '', id: 'keth' };
		map.items.push(mini);

		session.playerViewID = map.id;
		expect(PlayerViewLogic.getSharedSession(session, [], [ keth, bob ]).mapHeroes!.map(h => h.id)).toEqual([ 'keth' ]);
		expect(PlayerViewLogic.withShownFile(session, [], [ keth, bob ]).mapHeroes!.map(h => h.id)).toEqual([ 'keth' ]);

		session.playerViewID = null;
		expect(PlayerViewLogic.getSharedSession(session, [], [ keth, bob ]).mapHeroes).toEqual([]);
	});
});
