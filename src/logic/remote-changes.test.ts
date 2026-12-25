import { describe, expect, test } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { RemoteChanges } from '@/logic/remote-changes';
import { Session } from '@/models/session';
import { Utils } from '@/utils/utils';

describe('RemoteChanges', () => {
	test('whoever in an encounter is different after a change is found: heroes, monsters and squads', () => {
		const encounter = FactoryLogic.createEncounter();
		const keth = { ...FactoryLogic.createHero(), id: 'keth' };
		const bob = { ...FactoryLogic.createHero(), id: 'bob' };
		encounter.heroes = [ keth, bob ];
		const slot = FactoryLogic.createEncounterSlot('goblin');
		slot.id = 'slot';
		const create = (id: string) => FactoryLogic.createMonster({
			id: id,
			name: 'Goblin',
			level: 1,
			role: FactoryLogic.createMonsterRole(MonsterOrganizationType.Horde, MonsterRoleType.Brute),
			keywords: [],
			encounterValue: 3,
			size: FactoryLogic.createSize(1, 'M'),
			speed: FactoryLogic.createSpeed(5),
			stamina: 9,
			stability: 0,
			freeStrikeDamage: 2,
			characteristics: FactoryLogic.createCharacteristics(2, 1, 0, 0, 0),
			features: []
		});
		const goblin = create('goblin-1');
		const other = create('goblin-2');
		slot.monsters = [ goblin, other ];
		const group = FactoryLogic.createEncounterGroup();
		group.slots = [ slot ];
		encounter.groups = [ group ];
		const before = { encounters: [ encounter ] } as unknown as Session;

		// Nothing changed
		expect(RemoteChanges.getDifferences(before, Utils.copy(before))).toEqual([]);

		const after = Utils.copy(before);
		after.encounters[0].heroes[0].state.surges = 3;
		after.encounters[0].groups[0].slots[0].monsters[1].state.staminaDamage = 4;
		expect(RemoteChanges.getDifferences(before, after)).toEqual([ 'keth', 'goblin-2' ]);

		// A squad's own state is the slot's
		const squad = Utils.copy(before);
		squad.encounters[0].groups[0].slots[0].state.staminaDamage = 2;
		expect(RemoteChanges.getDifferences(before, squad)).toEqual([ 'slot' ]);

		// Something other than someone's state (the encounter's malice), or an encounter that wasn't there, marks nobody
		const malice = Utils.copy(before);
		malice.encounters[0].malice = 9;
		expect(RemoteChanges.getDifferences(before, malice)).toEqual([]);
		expect(RemoteChanges.getDifferences({ encounters: [] } as unknown as Session, after)).toEqual([]);
	});
});
