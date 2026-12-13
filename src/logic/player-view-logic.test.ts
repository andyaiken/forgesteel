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

	test('only maps can be shared: anything else counts as sharing nothing', () => {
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

	test('does not change the session', () => {
		const { session, map } = createSession();
		session.playerViewID = map.id;
		const before = JSON.stringify(session);
		PlayerViewLogic.getSharedSession(session);
		expect(JSON.stringify(session)).toBe(before);
	});
});
