import { ConditionEndType, ConditionType } from '@/enums/condition-type';
import { describe, expect, test } from 'vitest';
import { AbilityOutcomeLogic } from '@/logic/ability-outcome-logic';
import { Characteristic } from '@/enums/characteristic';
import { DamageModifierType } from '@/enums/damage-modifier-type';
import { DamageType } from '@/enums/damage-type';
import { FactoryLogic } from '@/logic/factory-logic';
import { Monster } from '@/models/monster';
import { MonsterData } from '@/data/monster-data';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { Utils } from '@/utils/utils';

// A monster with Might 1, and these features
const createMonster = (id: string, features: Monster['features'] = []): Monster => {
	const monster = Utils.copy(MonsterData.angulotl.monsters[0]);
	monster.id = id;
	monster.name = 'Goblin';
	monster.stamina = 20;
	monster.characteristics = monster.characteristics.map(c => ({ ...c, value: c.characteristic === Characteristic.Might ? 1 : 0 }));
	monster.features = features;
	monster.role.organization = MonsterOrganizationType.Platoon;
	monster.state.staminaDamage = 0;
	monster.state.staminaTemp = 0;
	monster.state.conditions = [];
	return monster;
};

describe('AbilityOutcomeLogic', () => {
	test('damage is read from effect text: amounts, and types (or the types the hero chooses from); not dice, or anything else', () => {
		expect(AbilityOutcomeLogic.getDamage('8 damage')).toEqual([ { amount: 8, type: null } ]);
		expect(AbilityOutcomeLogic.getDamage('5 fire damage')).toEqual([ { amount: 5, type: 'fire' } ]);
		expect(AbilityOutcomeLogic.getDamage('3 acid damage, 3 lightning damage')).toEqual([ { amount: 3, type: 'acid' }, { amount: 3, type: 'lightning' } ]);
		expect(AbilityOutcomeLogic.getDamage('4 cold, fire, or sonic damage')).toEqual([ { amount: 4, type: 'cold or fire or sonic' } ]);
		expect(AbilityOutcomeLogic.getDamage('1d6 + 3 damage')).toBeNull();
		expect(AbilityOutcomeLogic.getDamage('push 3')).toBeNull();
	});

	test('conditions are read from effect text, with how they end; not when the text says anything more', () => {
		expect(AbilityOutcomeLogic.getConditions('grabbed')).toEqual([ { type: ConditionType.Grabbed, ends: ConditionEndType.UntilRemoved } ]);
		expect(AbilityOutcomeLogic.getConditions('knocked prone')).toEqual([ { type: ConditionType.Prone, ends: ConditionEndType.UntilRemoved } ]);
		expect(AbilityOutcomeLogic.getConditions('slowed and weakened (save ends)')).toEqual([
			{ type: ConditionType.Slowed, ends: ConditionEndType.SaveEnds },
			{ type: ConditionType.Weakened, ends: ConditionEndType.SaveEnds }
		]);
		expect(AbilityOutcomeLogic.getConditions('Taunted (EoT)')).toEqual([ { type: ConditionType.Taunted, ends: ConditionEndType.EndOfTurn } ]);
		expect(AbilityOutcomeLogic.getConditions('if the target is already slowed, it is restrained')).toBeNull();
		expect(AbilityOutcomeLogic.getConditions('push 3')).toBeNull();
	});

	test('a target\'s outcome has a part for each part of the effect: damage and conditions to apply, what it resisted, and the rest for the director', () => {
		const goblin = createMonster('goblin');
		// The worked-out text, as the chat shows it
		const outcome = AbilityOutcomeLogic.getOutcome('5 fire damage; push 2; **slowed** (save ends); `M < 2` **grabbed**; `M < 1` **prone**', goblin, 'm-goblin', 'Goblin');
		expect(outcome.miniID).toBe('m-goblin');
		expect(outcome.name).toBe('Goblin');
		expect(outcome.parts).toEqual([
			{ text: '5 fire damage', kind: 'auto', damage: [ { amount: 5, type: 'fire', modifier: null } ], conditions: [], status: 'pending' },
			{ text: 'push 2', kind: 'manual', damage: [], conditions: [], status: 'pending' },
			{ text: 'slowed (save ends)', kind: 'auto', damage: [], conditions: [ { type: ConditionType.Slowed, ends: ConditionEndType.SaveEnds } ], status: 'pending' },
			{ text: 'grabbed', kind: 'auto', damage: [], conditions: [ { type: ConditionType.Grabbed, ends: ConditionEndType.UntilRemoved } ], status: 'pending' },
			// Might 1 beats a potency of 1
			{ text: 'resisted prone', kind: 'resisted', damage: [], conditions: [], status: 'none' }
		]);
	});

	test('damage is changed by the target\'s immunity and weakness, to all damage or to its type; it can be immune to a condition', () => {
		const goblin = createMonster('goblin', [
			FactoryLogic.feature.createDamageModifier({ id: 'fire', modifiers: [ FactoryLogic.damageModifier.create({ damageType: DamageType.Fire, modifierType: DamageModifierType.Immunity, value: 3 }) ] }),
			FactoryLogic.feature.createDamageModifier({ id: 'holy', modifiers: [ FactoryLogic.damageModifier.create({ damageType: DamageType.Holy, modifierType: DamageModifierType.Weakness, value: 2 }) ] }),
			FactoryLogic.feature.createConditionImmunity({ id: 'unslowable', conditions: [ ConditionType.Slowed ] })
		]);
		const outcome = AbilityOutcomeLogic.getOutcome('5 fire damage, 5 holy damage, 2 fire damage; **slowed** and **prone** (save ends)', goblin, 'm', 'Goblin');
		expect(outcome.parts.map(p => [ p.text, p.kind ])).toEqual([
			[ '2 fire damage (immunity 3), 7 holy damage (weakness 2), 0 fire damage (immunity 3)', 'auto' ],
			[ 'prone (save ends)', 'auto' ],
			[ 'immune to slowed', 'resisted' ]
		]);

		// When the hero chooses the type, only immunity to all damage counts
		expect(AbilityOutcomeLogic.getOutcome('5 fire or cold damage', goblin, 'm', 'Goblin').parts[0].damage).toEqual([ { amount: 5, type: 'fire or cold', modifier: null } ]);
	});

	// A session with a goblin (with 3 temporary stamina, already grabbed) and a minion in an encounter, and Keth (not in it), each with a mini
	const createSession = () => {
		const goblin = createMonster('goblin');
		goblin.state.staminaTemp = 3;
		goblin.state.conditions = [ { id: 'c', type: ConditionType.Grabbed, text: '', ends: ConditionEndType.UntilRemoved } ];
		const minion = createMonster('minion');
		minion.role.organization = MonsterOrganizationType.Minion;
		const keth = { ...FactoryLogic.createHero(), id: 'keth', name: 'Keth' };

		const session = FactoryLogic.createSession();
		const encounter = FactoryLogic.createEncounter();
		encounter.groups.push({ ...FactoryLogic.createEncounterGroup(), slots: [ { ...FactoryLogic.createEncounterSlot('g'), id: 'goblins', monsters: [ goblin ] }, { ...FactoryLogic.createEncounterSlot('m'), id: 'minions', monsters: [ minion ] } ] });
		session.encounters.push(encounter);
		const map = FactoryLogic.createTacticalMap();
		const mini = (id: string, type: 'hero' | 'monster', contentID: string, encounterID: string) => ({ ...FactoryLogic.createMapMini(), id: id, content: { type: type, encounterID: encounterID, id: contentID } });
		map.items.push(mini('m-goblin', 'monster', 'goblin', encounter.id), mini('m-minion', 'monster', 'minion', encounter.id), mini('m-keth', 'hero', 'keth', ''));
		session.tacticalMaps.push(map);
		return { session: session, goblin: goblin, keth: keth };
	};

	test('applying changes the target wherever its mini points: temporary stamina first, conditions once; a minion\'s squad', () => {
		const { session, keth } = createSession();
		const damage = [ { amount: 8, type: null, modifier: null } ];
		const conditions = [ { type: ConditionType.Grabbed, ends: ConditionEndType.UntilRemoved }, { type: ConditionType.Prone, ends: ConditionEndType.UntilRemoved } ];

		const applied = AbilityOutcomeLogic.apply('m-goblin', damage, conditions, session, [ keth ]);
		const changed = (applied as { session: typeof session }).session.encounters[0].groups[0].slots[0].monsters[0];
		expect(changed.state.staminaTemp).toBe(0);
		expect(changed.state.staminaDamage).toBe(5);
		expect(changed.state.conditions.map(c => c.type)).toEqual([ ConditionType.Grabbed, ConditionType.Prone ]);
		// Damage stops at the Stamina the creature has: 20 for the goblin
		const overkill = AbilityOutcomeLogic.apply('m-goblin', [ { amount: 50, type: null, modifier: null } ], [], session, [ keth ]);
		expect((overkill as { session: typeof session }).session.encounters[0].groups[0].slots[0].monsters[0].state.staminaDamage).toBe(20);
		// The session it was given is left as it was
		expect(session.encounters[0].groups[0].slots[0].monsters[0].state.staminaDamage).toBe(0);

		const squad = (AbilityOutcomeLogic.apply('m-minion', damage, conditions, session, [ keth ]) as { session: typeof session }).session.encounters[0].groups[0].slots[1];
		expect(squad.state.staminaDamage).toBe(8);
		expect(squad.monsters[0].state.staminaDamage).toBe(0);

		// A hero who isn't in an encounter: the hero changes
		const hero = (AbilityOutcomeLogic.apply('m-keth', damage, conditions, session, [ keth ]) as { hero: typeof keth }).hero;
		expect(hero.state.staminaDamage).toBe(8);

		expect(AbilityOutcomeLogic.apply('gone', damage, conditions, session, [ keth ])).toBeNull();
	});

	test('the director deals with one part, one target, or everything; doing several applies damage and conditions but doesn\'t mark the director\'s own parts done', () => {
		const { session, goblin, keth } = createSession();
		const outcomes = [
			AbilityOutcomeLogic.getOutcome('5 damage; push 2; **prone**', goblin, 'm-goblin', 'Goblin'),
			AbilityOutcomeLogic.getOutcome('5 damage; push 2; **prone**', keth, 'm-keth', 'Keth')
		];
		const statuses = (o: { parts: { status: string }[] }[]) => o.map(x => x.parts.map(p => p.status));
		expect(AbilityOutcomeLogic.getPendingCount(outcomes)).toBe(6);

		// One part: the goblin's push, which the director did
		const pushed = AbilityOutcomeLogic.resolve(outcomes, 'm-goblin', 1, true, session, [ keth ])!;
		expect(statuses(pushed.outcomes)).toEqual([ [ 'pending', 'done', 'pending' ], [ 'pending', 'pending', 'pending' ] ]);
		expect(pushed.session).toBeNull();
		expect(pushed.heroes).toEqual([]);

		// Apply all: both targets' damage and conditions, saved; Keth's push still waits
		const all = AbilityOutcomeLogic.resolve(pushed.outcomes, null, null, true, session, [ keth ])!;
		expect(statuses(all.outcomes)).toEqual([ [ 'done', 'done', 'done' ], [ 'done', 'pending', 'done' ] ]);
		expect(all.session!.encounters[0].groups[0].slots[0].monsters[0].state.staminaDamage).toBe(2);
		expect(all.heroes.map(h => h.state.staminaDamage)).toEqual([ 5 ]);
		expect(AbilityOutcomeLogic.isFinished(all.outcomes)).toBe(false);

		// Skip all: whatever's left; now it's finished
		const skipped = AbilityOutcomeLogic.resolve(all.outcomes, null, null, false, session, [ keth ])!;
		expect(statuses(skipped.outcomes)).toEqual([ [ 'done', 'done', 'done' ], [ 'done', 'dismissed', 'done' ] ]);
		expect(AbilityOutcomeLogic.isFinished(skipped.outcomes)).toBe(true);
		expect(AbilityOutcomeLogic.getPendingCount(skipped.outcomes)).toBe(0);

		// Nothing left to do
		expect(AbilityOutcomeLogic.resolve(skipped.outcomes, null, null, true, session, [ keth ])).toBeNull();
	});
});
