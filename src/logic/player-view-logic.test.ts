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

	test('shares a regional map without the places hidden from players', () => {
		const { session } = createSession();
		const regionMap = FactoryLogic.createRegionMap();
		const shown = FactoryLogic.createRegionMapPin(0.2, 0.3);
		const hidden = FactoryLogic.createRegionMapPin(0.5, 0.5);
		hidden.hidden = true;
		shown.links.push({ id: 'link', kind: 'encounter', contentID: 'secret-encounter' });
		regionMap.pins.push(shown, hidden);
		session.regionMaps.push(regionMap, FactoryLogic.createRegionMap());
		session.playerViewID = regionMap.id;

		const shared = PlayerViewLogic.getSharedSession(session);
		expect(shared.playerViewID).toBe(regionMap.id);
		expect(shared.regionMaps.map(rm => rm.id)).toEqual([ regionMap.id ]);
		expect(shared.regionMaps[0].pins.map(p => p.id)).toEqual([ shown.id ]);
		// Nor what the director has linked to the places they can see
		expect(shared.regionMaps[0].pins[0].links).toEqual([]);
		expect(shared.tacticalMaps).toEqual([]);
		// The director's own copy still has the hidden place
		expect(session.regionMaps[0].pins).toHaveLength(2);
		expect(session.regionMaps[0].pins[0].links).toHaveLength(1);
	});

	test('shares no regional maps when another thing is shared', () => {
		const { session, map } = createSession();
		session.regionMaps.push(FactoryLogic.createRegionMap());
		session.playerViewID = map.id;
		expect(PlayerViewLogic.getSharedSession(session).regionMaps).toEqual([]);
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

describe('PlayerViewLogic party', () => {
	const createHeroes = () => {
		const keth = { ...FactoryLogic.createHero(), id: 'keth', folder: 'Party', isActive: true };
		const bob = { ...FactoryLogic.createHero(), id: 'bob', folder: 'Party', isActive: false };
		const sam = { ...FactoryLogic.createHero(), id: 'sam', folder: '', isActive: true };
		return { keth, bob, sam, heroes: [ keth, bob, sam ] };
	};

	test('is the active heroes in the party\'s folder', () => {
		const { heroes } = createHeroes();
		const party = PlayerViewLogic.getParty(heroes, 'Party');
		expect(party.name).toBe('Party');
		expect(party.heroes.map(h => h.id)).toEqual([ 'keth' ]);
	});

	test('is every active hero when no party is set', () => {
		const { heroes } = createHeroes();
		const party = PlayerViewLogic.getParty(heroes, '');
		expect(party.name).toBe('');
		expect(party.heroes.map(h => h.id)).toEqual([ 'keth', 'sam' ]);
	});

	test('is only the claimed heroes while hosting a campaign, even when none are claimed', () => {
		const { bob, heroes } = createHeroes();
		expect(PlayerViewLogic.getParty(heroes, 'Party', [ bob ]).heroes.map(h => h.id)).toEqual([ 'bob' ]);
		expect(PlayerViewLogic.getParty(heroes, 'Party', []).heroes).toEqual([]);
	});

	test('is sent only while nothing is shown', () => {
		const { session, map } = createSession();
		const { heroes } = createHeroes();
		const party = PlayerViewLogic.getParty(heroes, 'Party');

		session.playerViewID = null;
		expect(PlayerViewLogic.getSharedSession(session, [], heroes, party).party).toEqual(party);
		expect(PlayerViewLogic.withShownFile(session, [], heroes, party).party).toEqual(party);

		session.playerViewID = map.id;
		expect(PlayerViewLogic.getSharedSession(session, [], heroes, party).party).toBeNull();
		expect(PlayerViewLogic.withShownFile(session, [], heroes, party).party).toBeNull();
	});
});
