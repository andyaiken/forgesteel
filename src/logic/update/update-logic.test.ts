import { describe, expect, it } from 'vitest';
import { FactoryLogic } from '@/logic/factory-logic';
import { Options } from '@/models/options';
import { UpdateLogic } from '@/logic/update/update-logic';

describe('updateOptions', () => {
	it('shows 3D dice by default when updating existing options', () => {
		const options = {} as Options;

		UpdateLogic.updateOptions(options);

		expect(options.show3DDice).toBe(false);
	});

	it('gives existing options plastic dice', () => {
		const options = {} as Options;

		UpdateLogic.updateOptions(options);

		expect(options.diceStyle).toBe('plastic');
	});

	it('gives existing options dice of the usual colour', () => {
		const options = {} as Options;

		UpdateLogic.updateOptions(options);

		expect(options.diceColor).toBe('#1c1c1e');
		expect(options.diceMarkingsColor).toBeNull();
	});

	it('keeps the dice quiet in existing options', () => {
		const options = {} as Options;

		UpdateLogic.updateOptions(options);

		expect(options.diceSound).toBe(false);
	});
});

describe('updateSourcebook', () => {
	it('adds extensions when updating a sourcebook created before extensions existed', () => {
		const sourcebook = FactoryLogic.createSourcebook();
		Reflect.deleteProperty(sourcebook, 'extensions');

		UpdateLogic.updateSourcebook(sourcebook);

		expect(sourcebook.extensions).toEqual([]);
	});
});

describe('updateFeature', () => {
	const part = (id: string, name: string) => FactoryLogic.feature.create({ id: id, name: name, description: `${name} description` });

	const multiple = (id: string, description?: string) => FactoryLogic.feature.createMultiple({
		id: id,
		name: 'Draining',
		description: description,
		features: [ part(`${id}a`, 'Draining'), part(`${id}b`, 'Draining') ]
	});

	it('clears the name list that createMultiple used to generate', () => {
		const feature = multiple('m1');
		// what a hero saved before the change carries
		feature.description = 'Draining, Draining';

		UpdateLogic.updateFeature(feature);

		expect(feature.description).toBe('');
	});

	it('keeps a description the Multiple was actually given', () => {
		const feature = multiple('m2', 'This weapon drains the life from those it strikes.');

		UpdateLogic.updateFeature(feature);

		expect(feature.description).toBe('This weapon drains the life from those it strikes.');
	});

	it('clears the name list whatever order and spacing it was saved with', () => {
		const feature = multiple('m4');
		feature.data.features[ 0 ].name = 'Alpha';
		feature.data.features[ 1 ].name = 'Beta';
		feature.description = 'Beta,Alpha';

		UpdateLogic.updateFeature(feature);

		expect(feature.description).toBe('');
	});

	it('keeps a description that does not account for every child', () => {
		const feature = multiple('m5');
		// Both children are named 'Draining', so a lone 'Draining' is prose, not the generated list
		feature.description = 'Draining';

		UpdateLogic.updateFeature(feature);

		expect(feature.description).toBe('Draining');
	});

	it('leaves a Multiple built today alone', () => {
		const feature = multiple('m3');

		UpdateLogic.updateFeature(feature);

		expect(feature.description).toBe('');
	});

	it('defaults class ability choices to any ability type', () => {
		const feature = FactoryLogic.feature.createClassAbilityChoice({
			id: 'class-ability',
			cost: 0
		});
		Reflect.deleteProperty(feature.data, 'type');

		UpdateLogic.updateFeature(feature);

		expect(feature.data.type).toBe('Any');
	});

	it('defaults class ability choices to abilities through level 10', () => {
		const feature = FactoryLogic.feature.createClassAbilityChoice({
			id: 'class-ability',
			cost: 0
		});

		expect(feature.data.maxLevel).toBe(10);
	});

	it('adds a maximum level to existing class ability choices', () => {
		const feature = FactoryLogic.feature.createClassAbilityChoice({
			id: 'class-ability',
			cost: 0
		});
		Reflect.deleteProperty(feature.data, 'maxLevel');

		UpdateLogic.updateFeature(feature);

		expect(feature.data.maxLevel).toBe(10);
	});
});

describe('updateTacticalMap', () => {
	it('turns old openable walls into doors, and other old walls into masonry, and drops the old flag', () => {
		const map = FactoryLogic.createTacticalMap();
		const oldWall = (isOpenable: boolean) => {
			const wall = FactoryLogic.createMapWall() as ReturnType<typeof FactoryLogic.createMapWall> & { isOpenable?: boolean };
			delete (wall as { texture?: string }).texture;
			wall.isOpenable = isOpenable;
			return wall;
		};
		const door = oldWall(true);
		const wall = oldWall(false);
		const glass = { ...FactoryLogic.createMapWall(), texture: 'window' as const, isOpenable: false };
		map.items.push(door, wall, glass);

		UpdateLogic.updateTacticalMap(map);

		expect(door.texture).toBe('door');
		expect(wall.texture).toBe('masonry');
		// A wall that already has a texture keeps it
		expect(glass.texture).toBe('window');
		map.items.forEach(item => expect('isOpenable' in item).toBe(false));
	});
});
