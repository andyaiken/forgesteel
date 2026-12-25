import { FeatureMalice, FeatureMaliceAbility } from '@/models/feature';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Encounter } from '@/models/encounter';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { EncounterDifficultyLogic } from '@/logic/encounter-difficulty-logic';
import { EncounterLogic } from '@/logic/encounter-logic';
import { FactoryLogic } from '@/logic/factory-logic';
import { HeroLogic } from '@/logic/hero-logic';
import { Monster } from '@/models/monster';
import { MonsterData } from '@/data/monster-data';
import { MonsterGroup } from '@/models/monster-group';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { ResourceGainFrequency } from '@/enums/resource-gain-frequency';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { Utils } from '@/utils/utils';
import { core } from '@/data/sourcebooks/official/core';
import { fury } from '@/data/classes/fury/fury';

describe('EncounterLogic.addHero', () => {
	afterEach(() => vi.restoreAllMocks());

	test('a hero brings their companions, controlled by them, and nobody else controls them', () => {
		const companion = { ...MonsterData.angulotl.monsters[0], id: 'companion', name: 'Wolf' };
		vi.spyOn(HeroLogic, 'getCompanions').mockImplementation(hero => hero.id === 'keth' ? [ companion ] : []);
		const encounter = FactoryLogic.createEncounter();
		const keth = { ...FactoryLogic.createHero(), id: 'keth' };
		const bob = { ...FactoryLogic.createHero(), id: 'bob' };
		EncounterLogic.addHero(encounter, keth);
		EncounterLogic.addHero(encounter, bob);

		const wolves = keth.state.controlledSlots.flatMap(s => s.monsters);
		expect(wolves.map(m => m.name)).toEqual([ 'Wolf' ]);
		// The encounter's copy is a new monster, linked to the hero who controls it
		expect(wolves[0].id).not.toBe('companion');
		expect(EncounterLogic.getController(encounter, wolves[0].id)?.id).toBe('keth');
		expect(bob.state.controlledSlots).toEqual([]);
		expect(EncounterLogic.getController(encounter, 'companion')).toBeNull();
	});
});

describe('EncounterLogic.setRound', () => {
	const createEncounter = () => {
		const hero = FactoryLogic.createHero();
		hero.class = Utils.copy(fury);
		hero.class.level = 4;
		const encounter = FactoryLogic.createEncounter();
		encounter.heroes.push(hero);
		HeroLogic.getAllResourceGains(encounter.heroes[0]).forEach(g => g.used = true);
		return encounter;
	};
	const used = (encounter: Encounter) => HeroLogic.getAllResourceGains(encounter.heroes[0]).filter(g => g.used).map(g => g.frequency);

	test('a new round frees up the heroes\' per-round gains, but not their per-encounter ones', () => {
		const encounter = createEncounter();
		encounter.round = 1;
		expect(used(encounter)).toContain(ResourceGainFrequency.OncePerRound);
		expect(used(encounter)).toContain(ResourceGainFrequency.OncePerEncounter);

		EncounterLogic.setRound(encounter, 2);
		expect(encounter.round).toBe(2);
		expect(used(encounter)).not.toContain(ResourceGainFrequency.OncePerRound);
		expect(used(encounter)).toContain(ResourceGainFrequency.OncePerEncounter);
	});

	test('going back a round changes nothing but the round', () => {
		const encounter = createEncounter();
		encounter.round = 3;
		const before = used(encounter);
		EncounterLogic.setRound(encounter, 2);
		expect(encounter.round).toBe(2);
		expect(used(encounter)).toEqual(before);
	});

	test('the first round starts the fight: heroic resource is set to victories, and every gain is freed up', () => {
		const encounter = createEncounter();
		const hero = encounter.heroes[0];
		hero.state.victories = 3;
		const ferocity = () => HeroLogic.getHeroicResources(hero).find(hr => hr.type === 'heroic')?.value;
		expect(ferocity()).toBe(0);

		EncounterLogic.setRound(encounter, 1);
		expect(ferocity()).toBe(3);
		expect(used(encounter)).toEqual([]);

		// Later rounds leave it alone
		hero.state.victories = 5;
		EncounterLogic.setRound(encounter, 2);
		expect(ferocity()).toBe(3);
	});
});

describe('EncounterLogic reactions', () => {
	const createEncounter = () => {
		const monster = (id: string) => ({ ...Utils.copy(MonsterData.angulotl.monsters[0]), id: id });
		const encounter = FactoryLogic.createEncounter();
		const hero = { ...FactoryLogic.createHero(), id: 'keth' };
		const controlled = FactoryLogic.createEncounterSlot('companion');
		controlled.monsters.push(monster('wolf'));
		hero.state.controlledSlots.push(controlled);
		encounter.heroes.push(hero);
		const group = FactoryLogic.createEncounterGroup();
		const slot = FactoryLogic.createEncounterSlot('goblin');
		slot.monsters.push(monster('goblin'), monster('minion'));
		group.slots.push(slot);
		encounter.groups.push(group);
		encounter.round = 1;
		return encounter;
	};
	const used = (encounter: Encounter) => [ 'keth', 'wolf', 'goblin', 'minion' ].filter(id => EncounterLogic.getCombatant(encounter, id)?.state.reactionUsed);

	test('marks a hero, a monster, a minion or a controlled monster as having used their reaction, and clears it', () => {
		const encounter = createEncounter();
		expect(used(encounter)).toEqual([]);
		[ 'keth', 'wolf', 'goblin', 'minion' ].forEach(id => expect(EncounterLogic.setReactionUsed(encounter, id, true)).toBe(true));
		expect(used(encounter)).toEqual([ 'keth', 'wolf', 'goblin', 'minion' ]);

		EncounterLogic.setReactionUsed(encounter, 'goblin', false);
		expect(used(encounter)).toEqual([ 'keth', 'wolf', 'minion' ]);
	});

	test('there is no one to mark with an unknown ID', () => {
		expect(EncounterLogic.setReactionUsed(createEncounter(), 'nobody', true)).toBe(false);
	});

	test('a new round frees up everyone\'s reaction', () => {
		const encounter = createEncounter();
		[ 'keth', 'wolf', 'goblin', 'minion' ].forEach(id => EncounterLogic.setReactionUsed(encounter, id, true));
		EncounterLogic.setRound(encounter, 2);
		expect(used(encounter)).toEqual([]);
	});

	test('going back a round leaves reactions as they are', () => {
		const encounter = createEncounter();
		encounter.round = 3;
		EncounterLogic.setReactionUsed(encounter, 'keth', true);
		EncounterLogic.setRound(encounter, 2);
		expect(used(encounter)).toEqual([ 'keth' ]);
	});
});

describe('getAllMaliceFeatures', () => {
	afterEach(() => {
		vi.resetAllMocks();
	});

	test('returns the basic malice features', () => {
		const encounter = {} as Encounter;
		vi.spyOn(EncounterLogic, 'getMonsterGroups').mockReturnValue([]);

		const result = EncounterLogic.getAllMaliceFeatures(encounter, []);

		expect(result.length).toBe(1);
		MonsterData.malice.forEach(malice => {
			expect(result[0].features).toContain(malice);
		});
	});

	test('returns relevant monster group malice features', () => {
		const encounter = {} as Encounter;
		const malice1 = { id: 'fake-1' } as FeatureMalice;
		const malice2 = { id: 'fake-2' } as FeatureMaliceAbility;
		const group1 = { name: 'testGroup', malice: [ malice1, malice2 ] } as MonsterGroup;
		vi.spyOn(EncounterLogic, 'getMonsterGroups').mockReturnValue([
			group1
		]);

		const result = EncounterLogic.getAllMaliceFeatures(encounter, []);
		expect(result.length).toBe(2);
		const resultGroup = result.find(g => g.group === 'testGroup');
		expect(resultGroup?.features).toContain(malice1);
		expect(resultGroup?.features).toContain(malice2);
	});
});

describe('removeMonsterFromSlot', () => {
	// A squad of four minions with 5 Stamina each
	const createSquad = () => {
		const minion = FactoryLogic.createMonster({
			id: 'minion',
			name: 'Minion',
			level: 1,
			role: FactoryLogic.createMonsterRole(MonsterOrganizationType.Minion),
			keywords: [],
			encounterValue: 1,
			size: FactoryLogic.createSize(1, 'M'),
			speed: FactoryLogic.createSpeed(5),
			stamina: 5,
			stability: 0,
			freeStrikeDamage: 1,
			characteristics: FactoryLogic.createCharacteristics(0, 0, 0, 0, 0),
			features: []
		});

		const slot = FactoryLogic.createEncounterSlotFromMonster(minion);
		while (slot.monsters.length < 4) {
			const m = Utils.copy(minion);
			m.id = Utils.guid();
			slot.monsters.push(m);
		}
		return slot;
	};

	test('removes an active minion without changing the damage the squad has taken', () => {
		const slot = createSquad();
		slot.state.staminaDamage = 5;
		slot.monsters[0].state.defeated = true;

		EncounterLogic.removeMonsterFromSlot(slot, slot.monsters[1].id);

		expect(slot.monsters.length).toBe(3);
		expect(slot.state.staminaDamage).toBe(5);
		expect(MonsterLogic.getExpectedMinionCount(slot)).toBe(2);
	});

	test('removes the damage that defeated a minion along with it', () => {
		const slot = createSquad();
		slot.state.staminaDamage = 7;
		slot.monsters[0].state.defeated = true;

		EncounterLogic.removeMonsterFromSlot(slot, slot.monsters[0].id);

		expect(slot.monsters.length).toBe(3);
		expect(slot.state.staminaDamage).toBe(2);
		expect(MonsterLogic.getExpectedMinionCount(slot)).toBe(3);
	});

	test('never leaves the squad with negative damage', () => {
		const slot = createSquad();
		slot.state.staminaDamage = 2;
		slot.monsters[0].state.defeated = true;

		EncounterLogic.removeMonsterFromSlot(slot, slot.monsters[0].id);

		expect(slot.state.staminaDamage).toBe(0);
	});

	test('does nothing for a monster that is not in the slot', () => {
		const slot = createSquad();

		EncounterLogic.removeMonsterFromSlot(slot, 'not-a-monster');

		expect(slot.monsters.length).toBe(4);
	});
});

describe('generateEncounter', () => {
	const sourcebooks = [ core ];
	const seeded = (seed: number) => {
		let value = seed;
		return () => {
			value = (value * 9301 + 49297) % 233280;
			return value / 233280;
		};
	};

	test.each([ 1, 2, 3, 4, 5, 6, 7, 8 ])('reaches the target strength with sensible groups (seed %i)', seed => {
		const encounter = FactoryLogic.createEncounter();
		EncounterLogic.generateEncounter(encounter, sourcebooks, {
			heroCount: 4,
			heroLevel: 1,
			keywords: [],
			minStrength: 25,
			maxStrength: 30,
			maxLevel: 2,
			rng: seeded(seed)
		});

		const strength = EncounterDifficultyLogic.getStrength(encounter, sourcebooks, 4);
		expect(strength).toBeGreaterThanOrEqual(25);
		expect(strength).toBeLessThanOrEqual(30);

		const monsters = encounter.groups.flatMap(g => g.slots).map(s => SourcebookLogic.getMonster(sourcebooks, s.monsterID)!);
		expect(new Set(monsters.map(m => m.id)).size).toBeLessThanOrEqual(6);
		expect(monsters.filter(m => m.role.organization === MonsterOrganizationType.Leader).length).toBeLessThanOrEqual(1);
		expect(monsters.some(m => m.role.organization === MonsterOrganizationType.Solo)).toBe(false);
		encounter.groups.forEach(g => {
			expect(EncounterDifficultyLogic.getGroupStrength(g, sourcebooks)).toBeLessThanOrEqual(12);
		});
	});

	test('leaves its slots empty, so starting the encounter doesn\'t make an extra monster in each', () => {
		const encounter = FactoryLogic.createEncounter();
		EncounterLogic.generateEncounter(encounter, sourcebooks, {
			heroCount: 4,
			heroLevel: 1,
			keywords: [],
			minStrength: 25,
			maxStrength: 30,
			maxLevel: 2,
			rng: seeded(1)
		});

		const slots = encounter.groups.flatMap(g => g.slots);
		expect(slots.length).toBeGreaterThan(0);
		slots.forEach(s => expect(s.monsters).toHaveLength(0));
	});

	test('only uses monsters with the given keywords', () => {
		const encounter = FactoryLogic.createEncounter();
		EncounterLogic.generateEncounter(encounter, sourcebooks, {
			heroCount: 4,
			heroLevel: 1,
			keywords: [ 'Goblin' ],
			minStrength: 25,
			maxStrength: 30,
			maxLevel: 2,
			rng: seeded(3)
		});

		const monsters = encounter.groups.flatMap(g => g.slots).map(s => SourcebookLogic.getMonster(sourcebooks, s.monsterID)!);
		expect(monsters.length).toBeGreaterThan(0);
		monsters.forEach(m => expect(m.keywords).toContain('Goblin'));
	});

	test('keeps existing groups', () => {
		const encounter = FactoryLogic.createEncounter();
		const existing = FactoryLogic.createEncounterGroup();
		existing.slots.push(FactoryLogic.createEncounterSlot(MonsterData.goblin.monsters[0].id));
		encounter.groups.push(existing);

		EncounterLogic.generateEncounter(encounter, sourcebooks, {
			heroCount: 4,
			heroLevel: 1,
			keywords: [],
			minStrength: 25,
			maxStrength: 30,
			maxLevel: 2,
			rng: seeded(5)
		});

		expect(encounter.groups[0]).toBe(existing);
		expect(encounter.groups.length).toBeGreaterThan(1);
	});
});

describe('reinforcements', () => {
	const createEncounterWithGroups = () => {
		const encounter = FactoryLogic.createEncounter();
		const present = FactoryLogic.createEncounterGroup();
		present.slots.push(FactoryLogic.createEncounterSlot('present'));
		present.slots[0].monsters.push({ id: 'm1', state: { defeated: false } } as Monster);
		const reinforcements = FactoryLogic.createEncounterGroup();
		reinforcements.arrivesInRound = 3;
		reinforcements.slots.push(FactoryLogic.createEncounterSlot('reinforcement'));
		reinforcements.slots[0].monsters.push({ id: 'm2', state: { defeated: false } } as Monster);
		encounter.groups.push(present, reinforcements);
		return { encounter, present, reinforcements };
	};

	test('a group is pending until its arrival round starts', () => {
		const { encounter, reinforcements } = createEncounterWithGroups();

		encounter.round = 2;
		expect(EncounterLogic.isGroupPending(reinforcements, encounter)).toBe(true);
		expect(EncounterLogic.getArrivingGroups(encounter)).toEqual([]);

		encounter.round = 3;
		expect(EncounterLogic.isGroupPending(reinforcements, encounter)).toBe(false);
		expect(EncounterLogic.getArrivingGroups(encounter)).toEqual([ reinforcements ]);

		encounter.round = 4;
		expect(EncounterLogic.getArrivingGroups(encounter)).toEqual([]);
	});

	test('pending groups are listed as reinforcements, not ready to act', () => {
		const { encounter, present, reinforcements } = createEncounterWithGroups();
		encounter.round = 1;

		const combatants = EncounterLogic.getCombatants(encounter);
		expect(combatants.find(c => c.id === present.id)?.section).toBe('ready');
		expect(combatants.find(c => c.id === reinforcements.id)?.section).toBe('reinforcements');
	});

	test('the heroes have not won while reinforcements are still to come', () => {
		const { encounter, present } = createEncounterWithGroups();
		encounter.round = 1;
		present.slots[0].monsters.forEach(m => m.state.defeated = true);

		expect(EncounterLogic.getEncounterVictory(encounter)).toBeNull();
	});
});

describe('rescaleEncounter', () => {
	const sourcebooks = [ core ];
	const seeded = (seed: number) => {
		let value = seed;
		return () => {
			value = (value * 9301 + 49297) % 233280;
			return value / 233280;
		};
	};

	const build = (seed: number) => {
		const encounter = FactoryLogic.createEncounter();
		EncounterLogic.generateEncounter(encounter, sourcebooks, {
			heroCount: 4,
			heroLevel: 1,
			keywords: [],
			minStrength: 25,
			maxStrength: 30,
			maxLevel: 2,
			rng: seeded(seed)
		});
		return encounter;
	};

	test.each([
		{ count: 5, level: 1, victories: 0 },
		{ count: 3, level: 1, victories: 0 },
		{ count: 4, level: 3, victories: 2 },
		{ count: 6, level: 5, victories: 4 }
	])('keeps a standard encounter standard for $count heroes at level $level', to => {
		[ 1, 2, 3, 4, 5, 6, 7, 8 ].forEach(seed => {
			const encounter = build(seed);
			const from = { count: 4, level: 1, victories: 0 };
			expect(EncounterDifficultyLogic.getDifficultyForParty(EncounterDifficultyLogic.getStrength(encounter, sourcebooks, 4), 4, 1, 0)).toBe(EncounterDifficulty.Standard);

			EncounterLogic.rescaleEncounter(encounter, sourcebooks, from, to, EncounterDifficulty.Standard);

			const strength = EncounterDifficultyLogic.getStrength(encounter, sourcebooks, to.count);
			expect(EncounterDifficultyLogic.getDifficultyForParty(strength, to.count, to.level, to.victories)).toBe(EncounterDifficulty.Standard);
			encounter.groups.flatMap(g => g.slots).forEach(slot => {
				expect(slot.count).toBeGreaterThanOrEqual(1);
				const monster = SourcebookLogic.getMonster(sourcebooks, slot.monsterID)!;
				if (to.level !== from.level) {
					expect(monster.level + slot.customization.levelAdjustment).toBe(Math.min(10, monster.level + (to.level - from.level)));
				}
			});
		});
	});
});

describe('rescaleEncounter into a narrow band', () => {
	const sourcebooks = [ core ];

	test.each([ 1, 2, 3, 4, 5, 6, 7, 8 ])('keeps an easy encounter easy for 5 heroes at level 3 (seed %i)', seed => {
		let value = seed;
		const rng = () => {
			value = (value * 9301 + 49297) % 233280;
			return value / 233280;
		};

		const encounter = FactoryLogic.createEncounter();
		EncounterLogic.generateEncounter(encounter, sourcebooks, { heroCount: 4, heroLevel: 1, keywords: [], minStrength: 18, maxStrength: 23, maxLevel: 2, rng: rng });
		expect(EncounterDifficultyLogic.getDifficultyForParty(EncounterDifficultyLogic.getStrength(encounter, sourcebooks, 4), 4, 1, 0)).toBe(EncounterDifficulty.Easy);

		EncounterLogic.rescaleEncounter(encounter, sourcebooks, { count: 4, level: 1, victories: 0 }, { count: 5, level: 3, victories: 0 }, EncounterDifficulty.Easy);

		const strength = EncounterDifficultyLogic.getStrength(encounter, sourcebooks, 5);
		expect(EncounterDifficultyLogic.getDifficultyForParty(strength, 5, 3, 0)).toBe(EncounterDifficulty.Easy);
	});
});

describe('EncounterLogic squares moved', () => {
	const createEncounter = () => {
		const encounter = FactoryLogic.createEncounter();
		const keth = { ...FactoryLogic.createHero(), id: 'keth' };
		keth.state.controlledSlots = [ { ...FactoryLogic.createEncounterSlot('w'), monsters: [ Utils.copy({ ...MonsterData.angulotl.monsters[0], id: 'wolf' }) ] } ];
		const bob = { ...FactoryLogic.createHero(), id: 'bob' };
		encounter.heroes.push(keth, bob);
		const group = { ...FactoryLogic.createEncounterGroup(), id: 'goblins' };
		group.slots = [ { ...FactoryLogic.createEncounterSlot('g'), monsters: [ Utils.copy({ ...MonsterData.angulotl.monsters[0], id: 'goblin' }) ] } ];
		encounter.groups.push(group);
		return encounter;
	};

	test('squares add up for heroes, their companions and monsters, and not for anyone else', () => {
		const encounter = createEncounter();
		expect(EncounterLogic.addSquaresMoved(encounter, 'keth', 3)).toBe(true);
		expect(EncounterLogic.addSquaresMoved(encounter, 'keth', 2)).toBe(true);
		expect(EncounterLogic.addSquaresMoved(encounter, 'wolf', 4)).toBe(true);
		expect(EncounterLogic.addSquaresMoved(encounter, 'goblin', 1)).toBe(true);
		expect(EncounterLogic.addSquaresMoved(encounter, 'nobody', 1)).toBe(false);
		expect(EncounterLogic.getCombatant(encounter, 'keth')?.state.squaresMoved).toBe(5);
		expect(EncounterLogic.getCombatant(encounter, 'wolf')?.state.squaresMoved).toBe(4);
		expect(EncounterLogic.getCombatant(encounter, 'goblin')?.state.squaresMoved).toBe(1);
		expect(EncounterLogic.getCombatant(encounter, 'bob')?.state.squaresMoved).toBeUndefined();
	});

	test('starting a turn clears the squares moved by whoever\'s turn it is, and only them', () => {
		const encounter = createEncounter();
		[ 'keth', 'wolf', 'bob', 'goblin' ].forEach(id => EncounterLogic.addSquaresMoved(encounter, id, 2));

		// A hero's companions act with them
		EncounterLogic.startTurn(encounter, 'keth');
		expect(encounter.heroes[0].state.encounterState).toBe('current');
		expect(EncounterLogic.getCombatant(encounter, 'keth')?.state.squaresMoved).toBeUndefined();
		expect(EncounterLogic.getCombatant(encounter, 'wolf')?.state.squaresMoved).toBeUndefined();
		expect(EncounterLogic.getCombatant(encounter, 'bob')?.state.squaresMoved).toBe(2);
		expect(EncounterLogic.getCombatant(encounter, 'goblin')?.state.squaresMoved).toBe(2);

		EncounterLogic.startTurn(encounter, 'goblins');
		expect(encounter.groups[0].encounterState).toBe('current');
		expect(EncounterLogic.getCombatant(encounter, 'goblin')?.state.squaresMoved).toBeUndefined();
		expect(EncounterLogic.getCombatant(encounter, 'bob')?.state.squaresMoved).toBe(2);
	});
});

describe('getMonsterData', () => {
	const createEncounter = (customize: (slot: ReturnType<typeof FactoryLogic.createEncounterSlot>) => void) => {
		const encounter = FactoryLogic.createEncounter();
		const group = FactoryLogic.createEncounterGroup();
		const plain = FactoryLogic.createEncounterSlot('goblin-5');
		const custom = FactoryLogic.createEncounterSlot('goblin-5');
		customize(custom);
		group.slots.push(plain, custom);
		encounter.groups.push(group);
		return encounter;
	};

	test('merges slots with the same customization', () => {
		expect(EncounterLogic.getMonsterData(createEncounter(() => { }))).toHaveLength(1);
	});

	test('keeps a level-adjusted slot apart', () => {
		expect(EncounterLogic.getMonsterData(createEncounter(s => s.customization.levelAdjustment = 2))).toHaveLength(2);
	});

	test('keeps a stamina-adjusted slot apart', () => {
		expect(EncounterLogic.getMonsterData(createEncounter(s => s.customization.staminaAdjustment = 10))).toHaveLength(2);
	});

	test('keeps a slot carrying items apart', () => {
		expect(EncounterLogic.getMonsterData(createEncounter(s => s.customization.itemIDs = [ 'item-black-ash-dart' ]))).toHaveLength(2);
	});
});

describe('duplicateMonsterInSlot', () => {
	const createMonster = (name: string, organization: MonsterOrganizationType) => {
		const monster = FactoryLogic.createMonster({
			id: Utils.guid(),
			name: name,
			level: 1,
			role: FactoryLogic.createMonsterRole(organization),
			keywords: [],
			encounterValue: 1,
			size: FactoryLogic.createSize(1, 'M'),
			speed: FactoryLogic.createSpeed(5),
			stamina: 5,
			stability: 0,
			freeStrikeDamage: 1,
			characteristics: FactoryLogic.createCharacteristics(0, 0, 0, 0, 0),
			features: []
		});
		return monster;
	};

	const createEncounter = (names: string[], organization = MonsterOrganizationType.Horde) => {
		const encounter = FactoryLogic.createEncounter();
		const group = FactoryLogic.createEncounterGroup();
		const slot = FactoryLogic.createEncounterSlot('goblin');
		names.forEach(name => slot.monsters.push(createMonster(name, organization)));
		group.slots.push(slot);
		encounter.groups.push(group);
		return { encounter, slot };
	};

	test('adds an unharmed copy straight after the original', () => {
		const { encounter, slot } = createEncounter([ 'Goblin 1', 'Goblin 2' ]);
		const original = slot.monsters[0];
		original.state.staminaDamage = 3;
		original.state.defeated = true;
		original.state.hidden = true;

		const copy = EncounterLogic.duplicateMonsterInSlot(encounter, slot, original.id);

		expect(slot.monsters.map(m => m.name)).toEqual([ 'Goblin 1', 'Goblin 3', 'Goblin 2' ]);
		expect(copy!.id).not.toBe(original.id);
		expect(copy!.state.staminaDamage).toBe(0);
		expect(copy!.state.defeated).toBe(false);
		expect(copy!.state.hidden).toBe(false);
	});

	test('numbers a copy of a lone monster as the second', () => {
		const { encounter, slot } = createEncounter([ 'Goblin' ]);
		EncounterLogic.duplicateMonsterInSlot(encounter, slot, slot.monsters[0].id);
		expect(slot.monsters.map(m => m.name)).toEqual([ 'Goblin', 'Goblin 2' ]);
	});

	test('grows a minion squad\'s Stamina pool', () => {
		const { encounter, slot } = createEncounter([ 'Minion 1', 'Minion 2' ], MonsterOrganizationType.Minion);
		EncounterLogic.duplicateMonsterInSlot(encounter, slot, slot.monsters[0].id);
		expect(MonsterLogic.getMinionSquadStamina(slot)).toBe(15);
		expect(MonsterLogic.getExpectedMinionCount(slot)).toBe(3);
	});

	test('does nothing for a monster that is not in the slot', () => {
		const { encounter, slot } = createEncounter([ 'Goblin' ]);
		expect(EncounterLogic.duplicateMonsterInSlot(encounter, slot, 'missing')).toBeNull();
		expect(slot.monsters).toHaveLength(1);
	});
});

describe('clearCaptain', () => {
	test('removes the captain from squads it leads', () => {
		const encounter = FactoryLogic.createEncounter();
		const group = FactoryLogic.createEncounterGroup();
		const led = FactoryLogic.createEncounterSlot('minion');
		led.state.captainID = 'captain';
		const other = FactoryLogic.createEncounterSlot('minion');
		other.state.captainID = 'someone-else';
		group.slots.push(led, other);
		encounter.groups.push(group);

		EncounterLogic.clearCaptain(encounter, 'captain');

		expect(led.state.captainID).toBeUndefined();
		expect(other.state.captainID).toBe('someone-else');
	});
});

describe('getMaliceGainedParts', () => {
	test('the malice gained as a round starts is made up of its parts, which add up to it', () => {
		const encounter = FactoryLogic.createEncounter();
		expect(EncounterLogic.getMaliceGainedParts(encounter)).toEqual([]);
		expect(EncounterLogic.getMaliceGained(encounter)).toBe(0);

		const heroes = [ FactoryLogic.createHero(), FactoryLogic.createHero(), FactoryLogic.createHero() ];
		heroes.forEach(h => h.state.victories = 2);
		encounter.heroes = heroes;

		// Before the first round, the heroes' victories count too
		expect(EncounterLogic.getMaliceGainedParts(encounter)).toEqual([ { label: 'victories', value: 2 }, { label: 'heroes', value: 3 }, { label: 'round', value: 1 } ]);
		expect(EncounterLogic.getMaliceGained(encounter)).toBe(6);

		// Later, it's the heroes still standing and the round that's starting
		encounter.round = 2;
		heroes[0].state.defeated = true;
		expect(EncounterLogic.getMaliceGainedParts(encounter)).toEqual([ { label: 'heroes', value: 2 }, { label: 'round', value: 3 } ]);
		expect(EncounterLogic.getMaliceGained(encounter)).toBe(5);

		// A part that comes to nothing isn't one
		heroes.forEach(h => h.state.defeated = true);
		expect(EncounterLogic.getMaliceGainedParts(encounter)).toEqual([ { label: 'round', value: 3 } ]);
	});
});
