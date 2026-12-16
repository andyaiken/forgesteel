import { CampaignHeroSync, CampaignHeroSyncSaves } from '@/logic/campaign-hero-sync';
import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { Hero } from '@/models/hero';
import { HeroClaims } from '@/logic/hero-claim-logic';
import { MonsterData } from '@/data/monster-data';
import { Session } from '@/models/session';
import { Utils } from '@/utils/utils';

const createHero = (id: string, name: string) => {
	const hero = FactoryLogic.createHero();
	hero.id = id;
	hero.name = name;
	hero.folder = 'Party';
	hero.isActive = true;
	return hero;
};

/**
 * The director's data as the app keeps it: what the sync is given each time it runs is what's been saved so far.
 * Saves don't land straight away, as the data manager's don't: they wait until land() is called.
 */
const createStore = (heroes: Hero[], session: Session) => {
	const store = {
		heroes: heroes,
		session: session,
		pending: [] as CampaignHeroSyncSaves[],
		// The sync runs (as the hook's effect does, whenever what it's given changes), and its saves are started
		run: (sync: CampaignHeroSync, claims: HeroClaims = {}) => {
			const saves = sync.run({ campaignHeroes: store.heroes, claims: claims, session: store.session, selectedElementID: null });
			if (saves) {
				store.pending.push(Utils.copy(saves));
			}
			return saves;
		},
		// Every save started so far comes back, and the sync is told
		land: (sync: CampaignHeroSync) => {
			const pending = store.pending;
			store.pending = [];
			let again = false;
			pending.forEach(saves => {
				saves.heroes.forEach(hero => {
					store.heroes = store.heroes.map(h => h.id === hero.id ? hero : h);
					again = sync.saved();
				});
				if (saves.session) {
					store.session = saves.session;
					again = sync.saved();
				}
			});
			return again;
		}
	};
	return store;
};

// Keth in the hero list, and in an encounter where his copy has moved on (he's been hurt, and has a companion with him)
const createRunningEncounter = () => {
	const keth = createHero('keth', 'Keth');
	const encounterKeth = Utils.copy(keth);
	encounterKeth.state.staminaDamage = 7;
	encounterKeth.state.controlledSlots = [ { ...FactoryLogic.createEncounterSlotFromMonster(Utils.copy(MonsterData.angulotl.monsters[0])), id: 'wolf-slot' } ];
	const encounter = { ...FactoryLogic.createEncounter(), id: 'ambush', heroes: [ encounterKeth ] };
	const session = { ...FactoryLogic.createSession(), encounters: [ encounter ] };
	return createStore([ keth ], session);
};

const encounterKeth = (session: Session) => session.encounters[0].heroes[0];

describe('CampaignHeroSync', () => {
	test('when hosting starts, a hero is saved once, with both its encounter copy and whether it\'s active', () => {
		const store = createRunningEncounter();
		const sync = new CampaignHeroSync();

		// No one has claimed Keth, so he's not in the party; and his encounter copy goes to the hero list
		const saves = store.run(sync)!;
		expect(saves.heroes).toHaveLength(1);
		expect(saves.heroes[0].isActive).toBe(false);
		expect(saves.heroes[0].state.staminaDamage).toBe(7);
		expect(saves.heroes[0].state.controlledSlots).toHaveLength(1);
		expect(saves.session).toBeNull();
	});

	test('a run before its saves have come back waits, rather than copying the old hero list over the encounter', () => {
		const store = createRunningEncounter();
		const sync = new CampaignHeroSync();
		store.run(sync);
		expect(sync.isSaving()).toBe(true);

		// Something else changes (such as a player joining), so it runs again, before the hero list has Keth's encounter copy;
		// that old copy looks like a change to the hero list, which used to be copied over the encounter, losing what happened in it
		expect(store.run(sync)).toBeNull();
		expect(store.run(sync)).toBeNull();

		expect(store.land(sync)).toBe(true);
		expect(sync.isSaving()).toBe(false);
		// Now both copies match: nothing more to do, and the encounter still has what happened in it
		expect(store.run(sync)).toBeNull();
		expect(encounterKeth(store.session).state.staminaDamage).toBe(7);
		expect(encounterKeth(store.session).state.controlledSlots).toHaveLength(1);
		expect(store.heroes[0].state.staminaDamage).toBe(7);
		expect(store.heroes[0].isActive).toBe(false);
	});

	test('it settles, rather than saving the same heroes again and again', () => {
		const store = createRunningEncounter();
		const sync = new CampaignHeroSync();
		const claims: HeroClaims = { ann: { heroID: 'keth', playerName: 'Ann' } };
		for (let n = 0; n < 5; n++) {
			store.run(sync, claims);
			store.land(sync);
		}
		expect(store.run(sync, claims)).toBeNull();
		expect(store.heroes[0].isActive).toBe(true);
		expect(encounterKeth(store.session).state.staminaDamage).toBe(7);
	});

	test('a claimed hero is marked active, without changing anything else', () => {
		const keth = createHero('keth', 'Keth');
		keth.isActive = false;
		const store = createStore([ keth ], FactoryLogic.createSession());
		const sync = new CampaignHeroSync();
		const saves = store.run(sync, { ann: { heroID: 'keth', playerName: 'Ann' } })!;
		expect(saves.heroes).toEqual([ { ...keth, isActive: true } ]);
		expect(saves.session).toBeNull();
	});

	test('once in step, a change to the hero list goes to the encounter', () => {
		const store = createRunningEncounter();
		const sync = new CampaignHeroSync();
		store.run(sync);
		store.land(sync);

		// The director changes Keth in the hero list
		store.heroes = [ { ...store.heroes[0], state: { ...store.heroes[0].state, staminaDamage: 2 } } ];
		const saves = store.run(sync)!;
		expect(saves.heroes).toEqual([]);
		expect(encounterKeth(saves.session!).state.staminaDamage).toBe(2);
		store.land(sync);
		expect(store.run(sync)).toBeNull();
	});

	test('it says to run again only once the last of its saves has come back', () => {
		const claims: HeroClaims = { ann: { heroID: 'keth', playerName: 'Ann' } };
		const store = createStore([ { ...createHero('keth', 'Keth'), isActive: false }, createHero('lliarion', 'Lliarion') ], FactoryLogic.createSession());
		const sync = new CampaignHeroSync();
		expect(store.run(sync, claims)!.heroes.map(h => [ h.id, h.isActive ])).toEqual([ [ 'keth', true ], [ 'lliarion', false ] ]);
		expect(sync.saved()).toBe(false);
		expect(sync.saved()).toBe(true);
	});
});
