import { Feature, FeatureAbility, FeatureAbilityCost, FeatureAbilityDamage, FeatureAbilityData, FeatureAbilityDistance, FeatureAbilityKeyword, FeatureAddOn, FeatureAncestryChoice, FeatureAncestryFeatureChoice, FeatureBonus, FeatureCharacteristicBonus, FeatureChoice, FeatureClassAbility, FeatureCompanion, FeatureComplication, FeatureConditionImmunity, FeatureDamageModifier, FeatureDomain, FeatureDomainFeature, FeatureFixture, FeatureFollower, FeatureForCompanion, FeatureForController, FeatureHeroicResource, FeatureHeroicResourceGain, FeatureHeroicResourceThreshold, FeatureItemChoice, FeatureKit, FeatureLanguage, FeatureLanguageChoice, FeatureMalice, FeatureMaliceAbility, FeatureMovementMode, FeatureMultiple, FeaturePackage, FeaturePackageContent, FeaturePerk, FeaturePotencyResistance, FeatureProficiency, FeatureRetainer, FeatureRollModifier, FeatureSaveThreshold, FeatureSize, FeatureSkillCancelChoice, FeatureSkillChoice, FeatureSpeed, FeatureSummon, FeatureSummonChoice, FeatureSummonFormation, FeatureSurgeGain, FeatureSwitchOptions, FeatureSwitchValue, FeatureTaggedFeature, FeatureTaggedFeatureChoice, FeatureText, FeatureTitleChoice, FeatureToggle } from '@/models/feature';
import { Ability } from '@/models/ability';
import { AbilityKeyword } from '@/enums/ability-keyword';
import { AbilityUsage } from '@/enums/ability-usage';
import { Characteristic } from '@/enums/characteristic';
import { ConditionType } from '@/enums/condition-type';
import { DamageModifier } from '@/models/damage-modifier';
import { DamageType } from '@/enums/damage-type';
import { FeatureAddOnType } from '@/enums/feature-addon-type';
import { FeatureField } from '@/enums/feature-field';
import { FeatureType } from '@/enums/feature-type';
import { Fixture } from '@/models/fixture';
import { Follower } from '@/models/follower';
import { Format } from '@/utils/format';
import { ItemType } from '@/enums/item-type';
import { KitArmor } from '@/enums/kit-armor';
import { KitWeapon } from '@/enums/kit-weapon';
import { LanguageType } from '@/enums/language-type';
import { Monster } from '@/models/monster';
import { Perk } from '@/models/perk';
import { PerkList } from '@/enums/perk-list';
import { PowerRoll } from '@/models/power-roll';
import { ResourceGain } from '@/models/resource-gain';
import { ResourceGainFrequency } from '@/enums/resource-gain-frequency';
import { RollModifierType } from '@/enums/roll-modifier-type';
import { RollType } from '@/enums/roll-type';
import { SkillList } from '@/enums/skill-list';
import { StatBlockIcon } from '@/enums/stat-block-icon';
import { Summon } from '@/models/summon';

export class FactoryFeatureLogic {
	create = (data: { id: string, name: string, description: string }): FeatureText => {
		return {
			id: data.id,
			name: data.name,
			description: data.description,
			type: FeatureType.Text,
			data: null
		};
	};

	createAbility = (data: FeatureAbilityData): FeatureAbility => {
		return {
			id: data.ability.id,
			name: data.ability.name,
			description: data.ability.description,
			type: FeatureType.Ability,
			data: {
				ability: data.ability
			}
		};
	};

	createAbilityCost = (data: { id: string, name?: string, description?: string, keywords: AbilityKeyword[], modifier: number }): FeatureAbilityCost => {
		return {
			id: data.id,
			name: data.name || 'Ability cost modifier',
			description: data.description || '',
			type: FeatureType.AbilityCost,
			data: {
				keywords: data.keywords,
				modifier: data.modifier
			}
		};
	};

	createAbilityDamage = (data: { id: string, name?: string, description?: string, keywords: AbilityKeyword[], value?: number, valueFromController?: FeatureField, valueCharacteristics?: Characteristic[], valueCharacteristicMultiplier?: number, valuePerLevel?: number, valuePerEchelon?: number, damageType?: DamageType }): FeatureAbilityDamage => {
		return {
			id: data.id,
			name: data.name || 'Ability damage modifier',
			description: data.description || '',
			type: FeatureType.AbilityDamage,
			data: {
				keywords: data.keywords,
				value: data.value || 0,
				valueFromController: data.valueFromController || null,
				valueCharacteristics: data.valueCharacteristics || [],
				valueCharacteristicMultiplier: data.valueCharacteristicMultiplier || 0,
				valuePerLevel: data.valuePerLevel || 0,
				valuePerEchelon: data.valuePerEchelon || 0,
				damageType: data.damageType || DamageType.Damage
			}
		};
	};

	createAbilityDistance = (data: { id: string, name?: string, description?: string, keywords: AbilityKeyword[], value?: number, valueFromController?: FeatureField, valueCharacteristics?: Characteristic[], valueCharacteristicMultiplier?: number, valuePerLevel?: number, valuePerEchelon?: number }): FeatureAbilityDistance => {
		return {
			id: data.id,
			name: data.name || 'Ability distance modifier',
			description: data.description || '',
			type: FeatureType.AbilityDistance,
			data: {
				keywords: data.keywords,
				value: data.value || 0,
				valueFromController: data.valueFromController || null,
				valueCharacteristics: data.valueCharacteristics || [],
				valueCharacteristicMultiplier: data.valueCharacteristicMultiplier || 0,
				valuePerLevel: data.valuePerLevel || 0,
				valuePerEchelon: data.valuePerEchelon || 0
			}
		};
	};

	createAbilityKeyword = (data: { id: string, name?: string, description?: string, keywords: AbilityKeyword[], toAdd: AbilityKeyword[], toRemove: AbilityKeyword[] }): FeatureAbilityKeyword => {
		return {
			id: data.id,
			name: data.name || 'Ability keyword modifier',
			description: data.description || '',
			type: FeatureType.AbilityKeyword,
			data: {
				keywords: data.keywords,
				toAdd: data.toAdd,
				toRemove: data.toRemove
			}
		};
	};

	createAddOn = (data: { id: string, name: string, description: string, category: FeatureAddOnType, cost: number, repeatable?: boolean }): FeatureAddOn => {
		return {
			id: data.id,
			name: data.name,
			description: data.description,
			type: FeatureType.AddOn,
			data: {
				category: data.category,
				cost: data.cost,
				repeatable: data.repeatable || false
			}
		};
	};

	createAncestry = (data: { id: string, name?: string, description?: string }): FeatureAncestryChoice => {
		return {
			id: data.id,
			name: data.name || 'Ancestry',
			description: data.description || '',
			type: FeatureType.AncestryChoice,
			data: {
				selected: null
			}
		};
	};

	createAncestryFeature = (data: { id: string, name?: string, description?: string, current: boolean, former: boolean, customID: string, value: number }): FeatureAncestryFeatureChoice => {
		return {
			id: data.id,
			name: data.name || 'Ancestry Feature',
			description: data.description || '',
			type: FeatureType.AncestryFeatureChoice,
			data: {
				source: {
					current: data.current,
					former: data.former,
					customID: data.customID
				},
				value: data.value,
				selected: null
			}
		};
	};

	createBonus = (data: { id: string, name?: string, description?: string, field: FeatureField, value?: number, valueFromController?: FeatureField, valueCharacteristics?: Characteristic[], valueCharacteristicMultiplier?: number, valuePerLevel?: number, valuePerEchelon?: number }): FeatureBonus => {
		return {
			id: data.id,
			name: data.name || data.field.toString(),
			description: data.description || '',
			type: FeatureType.Bonus,
			data: {
				field: data.field,
				value: data.value || 0,
				valueFromController: data.valueFromController || null,
				valueCharacteristics: data.valueCharacteristics || [],
				valueCharacteristicMultiplier: data.valueCharacteristicMultiplier || 1,
				valuePerLevel: data.valuePerLevel || 0,
				valuePerEchelon: data.valuePerEchelon || 0
			}
		};
	};

	createCharacteristicBonus = (data: { id: string, name?: string, description?: string, characteristic: Characteristic, value: number }): FeatureCharacteristicBonus => {
		return {
			id: data.id,
			name: data.name || data.characteristic.toString(),
			description: data.description || '',
			type: FeatureType.CharacteristicBonus,
			data: {
				characteristic: data.characteristic,
				value: data.value
			}
		};
	};

	createChoice = (data: { id: string, name?: string, description?: string, options: { feature: Feature, value: number }[], selectAt?: 'build' | 'respite' | 'play', count?: number | 'ancestry' }): FeatureChoice => {
		return {
			id: data.id,
			name: data.name || 'Choice',
			description: data.description || '',
			type: FeatureType.Choice,
			data: {
				options: data.options,
				count: data.count || 1,
				selectAt: data.selectAt || 'build',
				selected: []
			}
		};
	};

	createClassAbilityChoice = (data: { id: string, classID?: string, name?: string, description?: string, cost: number | 'signature', type?: AbilityUsage | 'Any', fromClass?: boolean, fromSubclass?: boolean, fromUnselectedSubclass?: boolean, fromClassLevels?: boolean, fromSelectedSubclassLevels?: boolean, fromUnselectedSubclassLevels?: boolean, minLevel?: number, maxLevel?: number, count?: number }): FeatureClassAbility => {
		return {
			id: data.id,
			name: data.name || `${data.cost === 'signature' ? 'Signature' : `${data.cost}pt`} Ability`,
			description: data.description || '',
			type: FeatureType.ClassAbility,
			data: {
				classID: data.classID,
				cost: data.cost,
				type: data.type || 'Any',
				source: {
					fromClassAbilities: (data.fromClass ?? true) ? true : false,
					fromSelectedSubclassAbilities: (data.fromSubclass ?? true) ? true : false,
					fromUnselectedSubclassAbilities: (data.fromUnselectedSubclass ?? false) ? true : false,
					fromClassLevels: (data.fromClassLevels ?? false) ? true : false,
					fromSelectedSubclassLevels: (data.fromSelectedSubclassLevels ?? false) ? true : false,
					fromUnselectedSubclassLevels: (data.fromUnselectedSubclassLevels ?? false) ? true : false
				},
				minLevel: data.minLevel || 1,
				maxLevel: data.maxLevel || 10,
				count: data.count || 1,
				selectedIDs: []
			}
		};
	};

	createCompanion = (data: { id: string, name?: string, description?: string }): FeatureCompanion => {
		return {
			id: data.id,
			name: data.name || 'Companion / Mount',
			description: data.description || '',
			type: FeatureType.Companion,
			data: {
				selected: null
			}
		};
	};

	createComplication = (data: { id: string, name?: string, description?: string }): FeatureComplication => {
		return {
			id: data.id,
			name: data.name || 'Complication',
			description: data.description || 'Choose a complication.',
			type: FeatureType.Complication,
			data: {
				selected: null
			}
		};
	};

	createConditionImmunity = (data: { id: string, name?: string, description?: string, conditions: ConditionType[] }): FeatureConditionImmunity => {
		return {
			id: data.id,
			name: data.name || 'Condition Immunity',
			description: data.description || '',
			type: FeatureType.ConditionImmunity,
			data: {
				conditions: data.conditions
			}
		};
	};

	createDamageModifier = (data: { id: string, name?: string, description?: string, modifiers: DamageModifier[] }): FeatureDamageModifier => {
		return {
			id: data.id,
			name: data.name || 'Damage Modifier',
			description: data.description || '',
			type: FeatureType.DamageModifier,
			data: {
				modifiers: data.modifiers
			}
		};
	};

	createDomainChoice = (data: { id: string, name?: string, description?: string, characteristic?: Characteristic, levels?: number[], count?: number, selectAt?: 'build' | 'respite' | 'play' }): FeatureDomain => {
		return {
			id: data.id,
			name: data.name || 'Domain',
			description: data.description || '',
			type: FeatureType.Domain,
			data: {
				characteristic: data.characteristic || Characteristic.Intuition,
				levels: data.levels || [ 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 ],
				count: data.count || 1,
				selectAt: data.selectAt || 'build',
				selected: []
			}
		};
	};

	createDomainFeature = (data: { id: string, name?: string, description?: string, level: number, count?: number }): FeatureDomainFeature => {
		return {
			id: data.id,
			name: data.name || 'Domain Feature Choice',
			description: data.description || `Choose a level ${data.level} domain feature.`,
			type: FeatureType.DomainFeature,
			data: {
				level: data.level,
				count: data.count || 1,
				selected: []
			}
		};
	};

	createFixture = (data: { fixture: Fixture }): FeatureFixture => {
		return {
			id: data.fixture.id,
			name: `Fixture: ${data.fixture.name}`,
			description: '',
			type: FeatureType.Fixture,
			data: {
				fixture: data.fixture
			}
		};
	};

	createFollower = (data: { id: string, name?: string, description?: string, follower: Follower }): FeatureFollower => {
		return {
			id: data.id,
			name: data.name || 'Follower',
			description: data.description || '',
			type: FeatureType.Follower,
			data: {
				follower: data.follower
			}
		};
	};

	createForCompanion = (data: { feature: Feature }): FeatureForCompanion => {
		return {
			id: `${data.feature.id}-companion`,
			name: `${data.feature.name} (for companion)`,
			description: data.feature.description || '',
			type: FeatureType.ForCompanion,
			data: {
				feature: data.feature
			}
		};
	};

	createForController = (data: { feature: Feature }): FeatureForController => {
		return {
			id: `${data.feature.id}-controller`,
			name: `${data.feature.name} (for controller)`,
			description: data.feature.description || '',
			type: FeatureType.ForController,
			data: {
				feature: data.feature
			}
		};
	};

	createHeroicResource = (data: { id: string, name: string, description?: string, type?: 'heroic' | 'epic', gains?: ResourceGain[], details?: string, canBeNegative?: boolean }): FeatureHeroicResource => {
		return {
			id: data.id,
			name: data.name,
			description: data.description || '',
			type: FeatureType.HeroicResource,
			data: {
				type: data.type || 'heroic',
				gains: data.gains || [],
				thresholds: [],
				details: data.details || '',
				canBeNegative: data.canBeNegative ?? false,
				value: 0
			}
		};
	};

	createHeroicResourceGain = (data: { id: string, name: string, tag: string, trigger: string, value: string, frequency: ResourceGainFrequency, replacesTags?: string[] }): FeatureHeroicResourceGain => {
		return {
			id: data.id,
			name: data.name,
			description: '',
			type: FeatureType.HeroicResourceGain,
			data: {
				tag: data.tag,
				trigger: data.trigger,
				value: data.value,
				frequency: data.frequency,
				used: false,
				replacesTags: data.replacesTags || []
			}
		};
	};

	createHeroicResourceThreshold = (data: { id: string, name?: string, description?: string, resource?: string, value: number, level?: number, feature: Feature }): FeatureHeroicResourceThreshold => {
		return {
			id: data.id,
			name: data.name || `${data.resource || 'Resource'} ${data.value}`,
			description: data.description || '',
			type: FeatureType.HeroicResourceThreshold,
			data: {
				resource: data.resource || '',
				value: data.value,
				level: data.level || 1,
				feature: data.feature
			}
		};
	};

	createItemChoice = (data: { id: string, name?: string, description?: string, types?: ItemType[], count?: number }): FeatureItemChoice => {
		const type = data.types && (data.types.length === 1) ? data.types[0] : 'Item';
		return {
			id: data.id,
			name: data.name || type,
			description: data.description || '',
			type: FeatureType.ItemChoice,
			data: {
				types: data.types || [ ItemType.Artifact, ItemType.Consumable1st, ItemType.Consumable2nd, ItemType.Consumable3rd, ItemType.Consumable4th, ItemType.Leveled, ItemType.Trinket1st, ItemType.Trinket2nd, ItemType.Trinket3rd, ItemType.Trinket4th ],
				count: data.count || 1,
				selected: []
			}
		};
	};

	createKitChoice = (data: { id: string, name?: string, description?: string, types?: string[], count?: number }): FeatureKit => {
		return {
			id: data.id,
			name: data.name || 'Kit',
			description: data.description || '',
			type: FeatureType.Kit,
			data: {
				types: data.types || [ '' ],
				count: data.count || 1,
				selected: []
			}
		};
	};

	createLanguage = (data: { id: string, name?: string, description?: string, language: string }): FeatureLanguage => {
		return {
			id: data.id,
			name: data.name || data.language,
			description: data.description || '',
			type: FeatureType.Language,
			data: {
				language: data.language
			}
		};
	};

	createLanguageChoice = (data: { id: string, name?: string, description?: string, options?: string[], allowedTypes?: LanguageType[], count?: number, selectAt?: 'build' | 'respite' | 'play', selected?: string[] }): FeatureLanguageChoice => {
		const allowedTypes = data.allowedTypes || [ LanguageType.Common, LanguageType.Regional, LanguageType.Cultural, LanguageType.Dead ];
		const count = data.count || 1;

		const source = (allowedTypes.length === 4) ? '' : allowedTypes.join(', ');
		const description = data.description || (count > 1 ?
			`Choose ${count} ${source} languages.`
			:
			`Choose a ${source} language.`);

		return {
			id: data.id,
			name: data.name || (count === 1 ? 'Language' : 'Languages'),
			description: description,
			type: FeatureType.LanguageChoice,
			data: {
				options: data.options || [],
				allowedTypes: allowedTypes,
				count: count,
				selectAt: data.selectAt || 'build',
				selected: data.selected || []
			}
		};
	};

	createMalice = (data: { id: string, name: string, cost: number, repeatable?: boolean, sections: (string | PowerRoll)[], echelon?: number, icon?: StatBlockIcon }): FeatureMalice => {
		return {
			id: data.id,
			name: data.name,
			description: '',
			type: FeatureType.Malice,
			data: {
				cost: data.cost,
				repeatable: data.repeatable || false,
				sections: data.sections,
				echelon: data.echelon || 1,
				icon: data.icon
			}
		};
	};

	createMaliceAbility = (data: { ability: Ability, echelon?: number }): FeatureMaliceAbility => {
		return {
			id: data.ability.id,
			name: data.ability.name,
			description: data.ability.description,
			type: FeatureType.MaliceAbility,
			data: {
				ability: data.ability,
				echelon: data.echelon || 1
			}
		};
	};

	createMovementMode = (data: { id: string, name?: string, description?: string, mode: string }): FeatureMovementMode => {
		return {
			id: data.id,
			name: data.name || 'Movement Mode',
			description: data.description || '',
			type: FeatureType.MovementMode,
			data: {
				mode: data.mode
			}
		};
	};

	createMultiple = (data: { id: string, name?: string, description?: string, features: Feature[] }): FeatureMultiple => {
		return {
			id: data.id,
			name: data.name || data.features.map(f => f.name || 'Unnamed Feature').join(', '),
			description: data.description || '',
			type: FeatureType.Multiple,
			data: {
				features: data.features
			}
		};
	};

	createPackage = (data: { id: string, name: string, description: string, tag: string }): FeaturePackage => {
		return {
			id: data.id,
			name: data.name,
			description: data.description,
			type: FeatureType.Package,
			data: {
				tag: data.tag
			}
		};
	};

	createPackageContent = (data: { id: string, name: string, description: string, tag: string }): FeaturePackageContent => {
		return {
			id: data.id,
			name: data.name,
			description: data.description,
			type: FeatureType.PackageContent,
			data: {
				tag: data.tag
			}
		};
	};

	createPerk = (data: { id: string, name?: string, description?: string, lists?: PerkList[], count?: number, selected?: Perk[] }): FeaturePerk => {
		const count = data.count || 1;
		const lists = data.lists || [];

		const prefix = (lists.length > 0) && (lists.length < 6) ? `${lists.join(' / ')} ` : '';

		return {
			id: data.id,
			name: data.name || (count > 1 ? `${prefix}Perks` : `${prefix}Perk`),
			description: data.description || '',
			type: FeatureType.Perk,
			data: {
				lists: data.lists || [ PerkList.Crafting, PerkList.Exploration, PerkList.Interpersonal, PerkList.Intrigue, PerkList.Lore, PerkList.Supernatural ],
				count: count,
				selected: data.selected || []
			}
		};
	};

	createPotencyResistance = (data: { id: string, name?: string, description?: string, characteristics: Characteristic[], value?: number }): FeaturePotencyResistance => {
		return {
			id: data.id,
			name: data.name || 'Potency Resistance',
			description: data.description || '',
			type: FeatureType.PotencyResistance,
			data: {
				characteristics: data.characteristics,
				value: data.value || 1
			}
		};
	};

	createProficiency = (data: { id: string, name?: string, description?: string, weapons?: KitWeapon[], armor?: KitArmor[] }): FeatureProficiency => {
		return {
			id: data.id,
			name: data.name || 'Proficiency',
			description: data.description || '',
			type: FeatureType.Proficiency,
			data: {
				weapons: data.weapons || [],
				armor: data.armor || []
			}
		};
	};

	createRetainer = (data: { id: string, name?: string, description?: string, retainer?: Monster }): FeatureRetainer => {
		return {
			id: data.id,
			name: data.name || 'Retainer',
			description: data.description || '',
			type: FeatureType.Retainer,
			data: {
				selected: data.retainer || null
			}
		};
	};

	createSaveThreshold = (data: { id: string, name?: string, description?: string, value: number }): FeatureSaveThreshold => {
		return {
			id: data.id,
			name: data.name || 'Save Threshold',
			description: data.description || '',
			type: FeatureType.SaveThreshold,
			data: {
				value: data.value
			}
		};
	};

	createSize = (data: { id: string, name?: string, description?: string, sizeValue: number, sizeMod?: 'T' | 'S' | 'M' | 'L' }): FeatureSize => {
		return {
			id: data.id,
			name: data.name || 'Size',
			description: data.description || '',
			type: FeatureType.Size,
			data: {
				size: {
					value: data.sizeValue,
					mod: data.sizeMod || ''
				}
			}
		};
	};

	createSkillCancelChoice = (data: { id: string, name?: string, description?: string, knownSkillsOnly?: boolean, count?: number, selected?: string[] }): FeatureSkillCancelChoice => {
		const count = data.count || 1;
		const knownSkillsOnly = data.knownSkillsOnly !== false;

		const source = knownSkillsOnly ? 'the skills you know' : 'any list';
		const description = data.description || (count === 1 ?
			`Choose a skill from ${source}; you lose it and can never learn it again.`
			:
			`Choose ${count === -1 ? 'any number of skills' : `${count} skills`} from ${source}; you lose them and can never learn them again.`);

		return {
			id: data.id,
			name: data.name || (count === 1 ? 'Lost Skill' : 'Lost Skills'),
			description: description,
			type: FeatureType.SkillCancelChoice,
			data: {
				knownSkillsOnly: knownSkillsOnly,
				count: count,
				selected: data.selected || []
			}
		};
	};

	createSkillChoice = (data: { id: string, name?: string, description?: string, options?: string[], listOptions?: SkillList[], count?: number, selectAt?: 'build' | 'respite' | 'play', selected?: string[] }): FeatureSkillChoice => {
		const count = data.count || 1;
		const options = data.options || [];
		let listOptions = data.listOptions || [];

		const prefix = (listOptions.length < 5) ? ((options.length === 0) && (listOptions.length > 0) ? `${listOptions.join(' / ')} ` : '') : '';

		if ((options.length === 0) && (listOptions.length === 0)) {
			// No options provided - let the user choose any skill
			listOptions = [ SkillList.Crafting, SkillList.Exploration, SkillList.Interpersonal, SkillList.Intrigue, SkillList.Lore ];
		}

		const source = [
			...options,
			...(listOptions.length === 5) ? [ 'any list' ] : listOptions.map(list => `${list} skills`)
		].join(', ');
		const description = data.description || (count > 1 ?
			`Choose ${count} from ${source}.`
			:
			`Choose a skill from ${source}.`);

		return {
			id: data.id,
			name: data.name || (count === 1 ? `${prefix}Skill` : `${prefix}Skills`),
			description: description,
			type: FeatureType.SkillChoice,
			data: {
				options: data.options || [],
				listOptions: listOptions || [],
				count: count,
				selectAt: data.selectAt || 'build',
				selected: data.selected || []
			}
		};
	};

	createSoloMonster = (data: { id: string, name: string, gender?: 'm' | 'f' | 'n', endEffect?: number }): FeatureText => {
		const capitalizedName = data.name.split(' ').map((n, i) => i === 0 ? Format.capitalize(n) : n).join(' ');
		const genderWithDefault = data.gender ?? 'n';
		const heSheThey = ({ m: 'he', f: 'she', n: 'they' } as const)[ genderWithDefault ];
		const hisHerTheir = ({ m: 'his', f: 'her', n: 'their' } as const)[ genderWithDefault ];
		const himHerThem = ({ m: 'him', f: 'her', n: 'them' } as const)[ genderWithDefault ];
		return {
			id: data.id,
			name: 'Solo Monster',
			description: `
* **End Effect** At the end of each of ${hisHerTheir} turns, ${data.name} can take ${data.endEffect || 5} damage to end one effect on ${himHerThem} that can be ended by a saving throw. This damage can’t be reduced in any way.
* **Solo Turns** ${capitalizedName} can take two turns each round. ${Format.capitalize(heSheThey)} can’t take turns consecutively.`,
			type: FeatureType.Text,
			data: null
		};
	};

	createSpeed = (data: { id: string, name?: string, description?: string, speed: number }): FeatureSpeed => {
		return {
			id: data.id,
			name: data.name || 'Speed',
			description: data.description || '',
			type: FeatureType.Speed,
			data: {
				speed: data.speed
			}
		};
	};

	createSummon = (data: { id: string, name?: string, description?: string, summons: Summon[] }): FeatureSummon => {
		return {
			id: data.id,
			name: data.name || 'Summon Choice',
			description: data.description || '',
			type: FeatureType.Summon,
			data: {
				summons: data.summons
			}
		};
	};

	createSummonChoice = (data: { id: string, name?: string, description?: string, options: Summon[], count?: number }): FeatureSummonChoice => {
		return {
			id: data.id,
			name: data.name || 'Summon Choice',
			description: data.description || '',
			type: FeatureType.SummonChoice,
			data: {
				options: data.options,
				count: data.count || 1,
				selected: []
			}
		};
	};

	createSummonFormation = (data: { id: string, name?: string, description?: string, minionFeatures?: Feature[] }): FeatureSummonFormation => {
		return {
			id: data.id,
			name: data.name || 'Summon Formation',
			description: data.description || '',
			type: FeatureType.SummonFormation,
			data: {
				minionFeatures: data.minionFeatures || []
			}
		};
	};

	createSurgeGain = (data: { id: string, name: string, description?: string, tag: string, trigger: string, value: string, frequency: ResourceGainFrequency, replacesTags?: string[], condition?: string }): FeatureSurgeGain => {
		return {
			id: data.id,
			name: data.name,
			description: data.description || '',
			type: FeatureType.SurgeGain,
			data: {
				tag: data.tag,
				trigger: data.trigger,
				value: data.value,
				frequency: data.frequency,
				used: false,
				replacesTags: data.replacesTags || [],
				condition: data.condition || ''
			}
		};
	};

	createSwitchOptions = (data: { id: string, name?: string, description?: string, switch: string, options: { value: string, feature: Feature }[], defaultOption?: Feature }): FeatureSwitchOptions => {
		return {
			id: data.id,
			name: data.name || 'Switch Options',
			description: data.description || '',
			type: FeatureType.SwitchOptions,
			data: {
				switch: data.switch,
				options: data.options,
				defaultOption: data.defaultOption || null
			}
		};
	};

	createSwitchValue = (data: { id: string, name?: string, description?: string, switch: string, value: string }): FeatureSwitchValue => {
		return {
			id: data.id,
			name: data.name || data.switch || 'Switch Value',
			description: data.description || '',
			type: FeatureType.SwitchValue,
			data: {
				switch: data.switch,
				value: data.value
			}
		};
	};

	createTaggedFeature = (data: { tag: string, feature: Feature }): FeatureTaggedFeature => {
		return {
			id: data.feature.id,
			name: data.feature.name,
			description: data.feature.description,
			type: FeatureType.TaggedFeature,
			data: {
				tag: data.tag,
				feature: data.feature
			}
		};
	};

	createTaggedFeatureChoice = (data: { id: string, name?: string, description?: string, tag: string, count?: number }): FeatureTaggedFeatureChoice => {
		return {
			id: data.id,
			name: data.name || 'Tagged Feature',
			description: data.description || '',
			type: FeatureType.TaggedFeatureChoice,
			data: {
				tag: data.tag,
				count: data.count || 1,
				selected: []
			}
		};
	};

	createRollModifier = (data: { id: string, name?: string, description?: string, modifier: RollModifierType, rollType?: RollType, skills?: string[], skillLists?: SkillList[], characteristics?: Characteristic[], condition?: string }): FeatureRollModifier => {
		return {
			id: data.id,
			name: data.name || 'Roll Modifier',
			description: data.description || '',
			type: FeatureType.RollModifier,
			data: {
				modifier: data.modifier,
				rollType: data.rollType || RollType.Test,
				skills: data.skills || [],
				skillLists: data.skillLists || [],
				characteristics: data.characteristics || [],
				condition: data.condition || ''
			}
		};
	};

	createTitleChoice = (data: { id: string, name?: string, description?: string, echelon?: number, count?: number }): FeatureTitleChoice => {
		const count = data.count || 1;
		return {
			id: data.id,
			name: data.name || 'Title',
			description: data.description || (count > 1 ? `Choose ${count} titles.` : 'Choose a title.'),
			type: FeatureType.TitleChoice,
			data: {
				echelon: data.echelon || 1,
				count: count,
				selected: []
			}
		};
	};

	createToggle = (data: { id: string, name?: string, description?: string, condition: string, featureChecked: Feature, featureUnchecked?: Feature, checked?: boolean }): FeatureToggle => {
		return {
			id: data.id,
			name: data.name || 'Toggle',
			description: data.description || '',
			type: FeatureType.Toggle,
			data: {
				condition: data.condition,
				featureChecked: data.featureChecked,
				featureUnchecked: data.featureUnchecked || null,
				checked: (data.checked ?? true) ? true : false
			}
		};
	};
}
