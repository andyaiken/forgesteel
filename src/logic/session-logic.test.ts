import { ConditionEndType, ConditionType } from '@/enums/condition-type';
import { describe, expect, test } from 'vitest';
import { EncounterData } from '@/data/encounter-data';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { EncounterDifficultyLogic } from '@/logic/encounter-difficulty-logic';
import { EncounterLogic } from '@/logic/encounter-logic';
import { FactoryLogic } from '@/logic/factory-logic';
import { Hero } from '@/models/hero';
import { MonsterData } from '@/data/monster-data';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { Options } from '@/models/options';
import { SessionLogic } from '@/logic/session-logic';
import { Sourcebook } from '@/models/sourcebook';
import { Utils } from '@/utils/utils';
import { core } from '@/data/sourcebooks/official/core';

const createPartyHero = (folder: string, isActive = true) => {
	const hero = FactoryLogic.createHero();
	hero.folder = folder;
	hero.isActive = isActive;
	return hero;
};

describe('startEncounter', () => {
	test('adds only active heroes when a party is configured', () => {
		const heroes: Hero[] = [
			createPartyHero('party'),
			createPartyHero('party'),
			createPartyHero('party', false)
		];
		const encounter = FactoryLogic.createEncounter();
		const options = { party: 'party' } as Options;

		const started = SessionLogic.startEncounter(encounter, [], heroes, options);

		expect(started.heroes).toHaveLength(2);
	});

	test('skips group monster population when active party is below minHeroCount', () => {
		const heroes: Hero[] = [
			createPartyHero('party'),
			createPartyHero('party', false),
			createPartyHero('party', false)
		];
		const encounter = FactoryLogic.createEncounter();
		encounter.groups.push(FactoryLogic.createEncounterGroup());
		encounter.groups[0].minHeroCount = 2;
		encounter.groups[0].slots.push(FactoryLogic.createEncounterSlot('test-monster'));
		const options = { party: 'party' } as Options;

		const started = SessionLogic.startEncounter(encounter, [], heroes, options);

		expect(started.groups[0].slots[0].monsters).toHaveLength(0);
		expect(started.heroes).toHaveLength(1);
	});
});

describe('startEncounter with monster copies already in its slots', () => {
	// Encounters made by the generator used to be saved with a monster copy in each slot
	test('makes exactly the slot\'s monsters, all numbered, with nothing left over', () => {
		const goblins = MonsterData.goblin.monsters;
		const minion = goblins.find(m => m.role.organization === MonsterOrganizationType.Minion)!;
		const other = goblins.find(m => m.role.organization !== MonsterOrganizationType.Minion)!;
		const encounter = FactoryLogic.createEncounter();
		const group = FactoryLogic.createEncounterGroup();
		group.slots.push(FactoryLogic.createEncounterSlotFromMonster(minion), FactoryLogic.createEncounterSlotFromMonster(other));
		group.slots[1].count = 2;
		encounter.groups.push(group);

		const started = SessionLogic.startEncounter(encounter, [ core ], [], { party: '' } as Options);

		const [ minions, others ] = started.groups[0].slots;
		expect(minions.monsters).toHaveLength(MonsterLogic.getRoleMultiplier(MonsterOrganizationType.Minion));
		expect(others.monsters).toHaveLength(2);
		[ ...minions.monsters, ...others.monsters ].forEach(m => expect(m.name).toMatch(/ \d+$/));
	});
});

describe('startEncounter customization presets', () => {
	const sourcebooks = [ { monsterGroups: [ MonsterData.goblin ] } as Sourcebook ];

	test('applies preset stamina damage, temp stamina, and conditions to generated non-minion monsters', () => {
		const heroes: Hero[] = [ createPartyHero('party') ];
		const encounter = FactoryLogic.createEncounter();
		encounter.groups.push(FactoryLogic.createEncounterGroup());
		const slot = FactoryLogic.createEncounterSlot('goblin-5'); // Goblin Assassin, a non-minion (Horde)
		slot.customization.staminaDamage = 2;
		slot.customization.staminaTemp = 3;
		slot.customization.conditions = [ { id: 'c1', type: ConditionType.Dazed, text: '', ends: ConditionEndType.UntilRemoved } ];
		encounter.groups[0].slots.push(slot);
		const options = { party: 'party' } as Options;

		const started = SessionLogic.startEncounter(encounter, sourcebooks, heroes, options);

		const monsters = started.groups[0].slots[0].monsters;
		expect(monsters.length).toBeGreaterThan(0);
		monsters.forEach(m => {
			expect(m.state.staminaDamage).toBe(2);
			expect(m.state.staminaTemp).toBe(3);
			expect(m.state.conditions).toHaveLength(1);
			expect(m.state.conditions[0].type).toBe(ConditionType.Dazed);
		});
	});

	test('applies preset stamina damage and conditions to the pooled slot state for minions, not individual monsters', () => {
		const heroes: Hero[] = [ createPartyHero('party') ];
		const encounter = FactoryLogic.createEncounter();
		encounter.groups.push(FactoryLogic.createEncounterGroup());
		const slot = FactoryLogic.createEncounterSlot('goblin-1'); // Goblin Runner, a minion
		slot.customization.staminaDamage = 5;
		slot.customization.conditions = [ { id: 'c1', type: ConditionType.Prone, text: '', ends: ConditionEndType.UntilRemoved } ];
		encounter.groups[0].slots.push(slot);
		const options = { party: 'party' } as Options;

		const started = SessionLogic.startEncounter(encounter, sourcebooks, heroes, options);

		const resultSlot = started.groups[0].slots[0];
		expect(resultSlot.state.staminaDamage).toBe(5);
		expect(resultSlot.state.conditions).toHaveLength(1);
		expect(resultSlot.state.conditions[0].type).toBe(ConditionType.Prone);
		expect(resultSlot.monsters.length).toBeGreaterThan(0);
		resultSlot.monsters.forEach(m => {
			expect(m.state.staminaDamage).toBe(0);
			expect(m.state.conditions).toHaveLength(0);
		});
	});
});

describe('startEncounter without party', () => {
	test('adds no heroes when party is not configured', () => {
		const heroes: Hero[] = [ createPartyHero('party') ];
		const encounter = FactoryLogic.createEncounter();
		const options = { party: '' } as Options;

		const started = SessionLogic.startEncounter(encounter, [], heroes, options);

		expect(started.heroes).toHaveLength(0);
	});
});

describe('rescaling a started encounter', () => {
	const sourcebooks = [ core ];

	const createLevelledHero = (level: number) => {
		const hero = createPartyHero('party');
		hero.class = FactoryLogic.createClass();
		hero.class.level = level;
		return hero;
	};

	const start = (heroLevel: number, heroCount: number) => {
		const options = { ...FactoryLogic.createOptions(), party: 'party', heroParty: '', heroCount: 4, heroLevel: 1, heroVictories: 0 };
		const heroes = Array.from({ length: heroCount }, () => createLevelledHero(heroLevel));
		const encounter = Utils.copy(EncounterData.goblinAmbush);
		encounter.party = { count: 4, level: 1, victories: 0 };
		return { options: options, heroes: heroes, started: SessionLogic.startEncounter(encounter, sourcebooks, heroes, options) };
	};

	test('suggests nothing when the heroes match the party it was built for', () => {
		const { options, heroes, started } = start(1, 4);

		expect(SessionLogic.getRescaleSuggestion(started, sourcebooks, options, heroes)).toBeNull();
	});

	test('suggests a rescale for a stronger party, and the rescale keeps the difficulty', () => {
		const { options, heroes, started } = start(3, 5);

		const suggestion = SessionLogic.getRescaleSuggestion(started, sourcebooks, options, heroes)!;
		expect(suggestion).not.toBeNull();
		expect(suggestion.from).toEqual({ count: 4, level: 1, victories: 0 });
		expect(suggestion.to).toEqual({ count: 5, level: 3, victories: 0 });
		expect(suggestion.toDifficulty).not.toBe(suggestion.fromDifficulty);

		const rescaled = SessionLogic.rescaleStartedEncounter(started, sourcebooks, suggestion.from, suggestion.to, suggestion.fromDifficulty);
		const strength = EncounterDifficultyLogic.getStrength(rescaled, sourcebooks, 5);
		expect(EncounterDifficultyLogic.getDifficultyForParty(strength, 5, 3, 0)).toBe(suggestion.fromDifficulty);
		expect(SessionLogic.getRescaleSuggestion(rescaled, sourcebooks, options, heroes)).toBeNull();

		// The monster copies match the new counts
		rescaled.groups.flatMap(g => g.slots).forEach(slot => {
			const monster = EncounterLogic.getCustomizedMonster(slot.monsterID, slot.customization, sourcebooks)!;
			expect(slot.monsters).toHaveLength((slot.count * MonsterLogic.getRoleMultiplier(monster.role.organization)) + slot.customization.minionCountAdjustment);
		});
	});

	test('keeps the IDs of monsters that survive, so map minis still find them', () => {
		const { heroes, started } = start(3, 5);
		const before = new Set(started.groups.flatMap(g => g.slots).flatMap(s => s.monsters).map(m => m.id));

		const rescaled = SessionLogic.rescaleStartedEncounter(started, sourcebooks, { count: 4, level: 1, victories: 0 }, { count: heroes.length, level: 3, victories: 0 }, EncounterDifficulty.Standard);
		const kept = rescaled.groups.flatMap(g => g.slots).flatMap(s => s.monsters).filter(m => before.has(m.id));

		expect(kept.length).toBeGreaterThan(0);
	});

	test('suggests nothing once the director has chosen to keep the monsters', () => {
		const { options, heroes, started } = start(3, 5);
		const suggestion = SessionLogic.getRescaleSuggestion(started, sourcebooks, options, heroes)!;
		started.party = { ...suggestion.to };

		expect(SessionLogic.getRescaleSuggestion(started, sourcebooks, options, heroes)).toBeNull();
	});

	test('counts the heroes actually in the fight', () => {
		const { started } = start(3, 5);

		expect(SessionLogic.getPlayingParty(started)).toEqual({ count: 5, level: 3, victories: 0 });
		expect(SessionLogic.getPlayingParty({ ...started, heroes: [] })).toBeNull();
	});

	test('suggests nothing once the fight has begun', () => {
		const { options, heroes, started } = start(3, 5);
		started.initiative = 'heroes';

		expect(SessionLogic.getRescaleSuggestion(started, sourcebooks, options, heroes)).toBeNull();
	});
});

describe('SessionLogic.startEncounter with claimed heroes', () => {
	test('starts with the claimed heroes, ahead of the party in the options', () => {
		const claimed = createPartyHero('campaign');
		const other = createPartyHero('party');
		const options = { party: 'party' } as Options;

		const started = SessionLogic.startEncounter(FactoryLogic.createEncounter(), [], [ claimed, other ], options, [ claimed ]);

		expect(started.heroes.map(h => h.id)).toEqual([ claimed.id ]);
	});

	test('uses the party in the options when nobody has claimed a hero', () => {
		const hero = createPartyHero('party');
		const options = { party: 'party' } as Options;

		const started = SessionLogic.startEncounter(FactoryLogic.createEncounter(), [], [ hero ], options, []);

		expect(started.heroes.map(h => h.id)).toEqual([ hero.id ]);
	});

	test('starts with no heroes with neither', () => {
		const hero = createPartyHero('party');
		const options = { party: '' } as Options;

		const started = SessionLogic.startEncounter(FactoryLogic.createEncounter(), [], [ hero ], options, []);

		expect(started.heroes).toHaveLength(0);
	});

	test('doesn\'t change the heroes passed in', () => {
		const hero = createPartyHero('campaign');
		hero.state.controlledSlots = [ FactoryLogic.createEncounterSlot('x') ];

		SessionLogic.startEncounter(FactoryLogic.createEncounter(), [], [ hero ], { party: '' } as Options, [ hero ]);

		expect(hero.state.controlledSlots).toHaveLength(1);
	});
});

describe('SessionLogic.applyClaimChanges', () => {
	const createSession = (...encounters: ReturnType<typeof FactoryLogic.createEncounter>[]) => ({ ...FactoryLogic.createSession(), encounters: encounters });

	test('a newly claimed hero joins a party encounter that hasn\'t begun', () => {
		const a = createPartyHero('campaign');
		const b = createPartyHero('campaign');
		const encounter = FactoryLogic.createEncounter();
		EncounterLogic.addHero(encounter, Utils.copy(a));

		const next = SessionLogic.applyClaimChanges(createSession(encounter), [ a.id ], [ a, b ]);

		expect(next!.encounters[0].heroes.map(h => h.id)).toEqual([ a.id, b.id ]);
	});

	test('a newly claimed hero joins an encounter with no heroes', () => {
		const a = createPartyHero('campaign');

		const next = SessionLogic.applyClaimChanges(createSession(FactoryLogic.createEncounter()), [], [ a ]);

		expect(next!.encounters[0].heroes.map(h => h.id)).toEqual([ a.id ]);
	});

	test('a hero given up leaves a party encounter that hasn\'t begun', () => {
		const a = createPartyHero('campaign');
		const b = createPartyHero('campaign');
		const encounter = FactoryLogic.createEncounter();
		EncounterLogic.addHero(encounter, Utils.copy(a));
		EncounterLogic.addHero(encounter, Utils.copy(b));

		const next = SessionLogic.applyClaimChanges(createSession(encounter), [ a.id, b.id ], [ a ]);

		expect(next!.encounters[0].heroes.map(h => h.id)).toEqual([ a.id ]);
	});

	test('encounters that have begun, or are for other heroes, are left alone', () => {
		const a = createPartyHero('campaign');
		const b = createPartyHero('campaign');
		const stranger = createPartyHero('elsewhere');
		const underway = FactoryLogic.createEncounter();
		EncounterLogic.addHero(underway, Utils.copy(a));
		underway.round = 1;
		const rolled = FactoryLogic.createEncounter();
		EncounterLogic.addHero(rolled, Utils.copy(a));
		rolled.initiative = 'heroes';
		const others = FactoryLogic.createEncounter();
		EncounterLogic.addHero(others, Utils.copy(stranger));

		expect(SessionLogic.applyClaimChanges(createSession(underway, rolled, others), [ a.id ], [ a, b ])).toBeNull();
	});

	test('nothing changes when the claims haven\'t', () => {
		const a = createPartyHero('campaign');

		expect(SessionLogic.applyClaimChanges(createSession(FactoryLogic.createEncounter()), [ a.id ], [ a ])).toBeNull();
	});
});
