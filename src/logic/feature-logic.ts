import { Feature, FeatureAbilityCostData, FeatureAbilityDamage, FeatureAbilityDamageData, FeatureAbilityData, FeatureAbilityDistanceData, FeatureAbilityKeywordData, FeatureAddOnData, FeatureAncestryChoiceData, FeatureAncestryFeatureChoiceData, FeatureBonus, FeatureBonusData, FeatureCharacteristicBonusData, FeatureChoiceData, FeatureClassAbilityData, FeatureCompanionData, FeatureComplicationData, FeatureConditionImmunityData, FeatureDamageModifierData, FeatureDomainData, FeatureDomainFeatureData, FeatureFixtureData, FeatureFollowerData, FeatureHeroicResourceData, FeatureHeroicResourceGainData, FeatureHeroicResourceThresholdData, FeatureItemChoiceData, FeatureKitData, FeatureLanguageChoiceData, FeatureLanguageData, FeatureMaliceAbilityData, FeatureMaliceData, FeatureMovementModeData, FeatureMultipleData, FeaturePackageContentData, FeaturePackageData, FeaturePerkData, FeaturePotencyResistanceData, FeatureProficiencyData, FeatureRetainerData, FeatureRollModifierData, FeatureSaveThresholdData, FeatureSizeData, FeatureSkillCancelChoiceData, FeatureSkillChoiceData, FeatureSpeedData, FeatureSummonChoiceData, FeatureSummonData, FeatureSummonFormationData, FeatureSurgeGainData, FeatureSwitchOptionsData, FeatureSwitchValueData, FeatureTaggedFeatureChoiceData, FeatureTaggedFeatureData, FeatureTitleChoiceData, FeatureToggleData, RollModifierScope } from '@/models/feature';
import { AbilityKeyword } from '@/enums/ability-keyword';
import { AbilityUsage } from '@/enums/ability-usage';
import { Ancestry } from '@/models/ancestry';
import { AncestryLogic } from '@/logic/ancestry-logic';
import { Career } from '@/models/career';
import { Characteristic } from '@/enums/characteristic';
import { Collections } from '@/utils/collections';
import { Complication } from '@/models/complication';
import { Culture } from '@/models/culture';
import { DamageType } from '@/enums/damage-type';
import { FactoryLogic } from '@/logic/factory-logic';
import { FeatureAddOnType } from '@/enums/feature-addon-type';
import { FeatureField } from '@/enums/feature-field';
import { FeatureType } from '@/enums/feature-type';
import { FollowerType } from '@/enums/follower-type';
import { Hero } from '@/models/hero';
import { HeroClass } from '@/models/class';
import { HeroLogic } from '@/logic/hero-logic';
import { Item } from '@/models/item';
import { ItemType } from '@/enums/item-type';
import { Kit } from '@/models/kit';
import { LanguageType } from '@/enums/language-type';
import { Monster } from '@/models/monster';
import { MonsterFeatureCategory } from '@/enums/monster-feature-category';
import { MonsterLogic } from './monster-logic';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { ResourceGainFrequency } from '@/enums/resource-gain-frequency';
import { RollModifierType } from '@/enums/roll-modifier-type';
import { RollType } from '@/enums/roll-type';
import { Sourcebook } from '@/models/sourcebook';
import { TerrainRoleType } from '@/enums/terrain-role-type';
import { Title } from '@/models/title';
import { TutorialMode } from '@/enums/tutorial-mode';
import { Utils } from '@/utils/utils';

export class FeatureLogic {
	static getFeaturesFromAncestry = (ancestry: Ancestry, heroLevel: number, tutorialMode: TutorialMode) => {
		const features: { feature: Feature, source: string, level: number | undefined }[] = [];

		features.push(...ancestry.features.map(f => ({ feature: f, source: ancestry.name, level: undefined })));

		return FeatureLogic.simplifyFeatures(features, heroLevel, tutorialMode);
	};

	static getFeaturesFromCulture = (culture: Culture, heroLevel: number, tutorialMode: TutorialMode) => {
		const features: { feature: Feature, source: string, level: number | undefined }[] = [];

		features.push({
			feature: culture.language,
			source: culture.name,
			level: undefined
		});

		if (culture.environment) {
			features.push({ feature: culture.environment, source: culture.name, level: undefined });
		}
		if (culture.organization) {
			features.push({ feature: culture.organization, source: culture.name, level: undefined });
		}
		if (culture.upbringing) {
			features.push({ feature: culture.upbringing, source: culture.name, level: undefined });
		}

		features.push({
			feature: FactoryLogic.feature.create({
				id: `${culture.name.toLocaleLowerCase().replaceAll(' ', '-')}-culture-lore-influence`,
				name: `${culture.name} Culture`.trim(),
				description: 'You gain an edge on tests made to recall lore about your culture, and on tests made to influence and interact with people of your culture.'
			}),
			source: culture.name,
			level: undefined
		});

		return FeatureLogic.simplifyFeatures(features, heroLevel, tutorialMode);
	};

	static getFeaturesFromCareer = (career: Career, heroLevel: number, tutorialMode: TutorialMode) => {
		const features: { feature: Feature, source: string, level: number | undefined }[] = [];

		features.push(...career.features.map(f => ({ feature: f, source: career.name, level: undefined })));

		return FeatureLogic.simplifyFeatures(features, heroLevel, tutorialMode);
	};

	static getFeaturesFromClass = (heroClass: HeroClass, heroLevel: number, tutorialMode: TutorialMode) => {
		const features: { feature: Feature, source: string, level: number | undefined }[] = [];

		const classLevel = heroClass.level;

		heroClass.featuresByLevel.forEach(lvl => {
			if (lvl.level <= classLevel) {
				features.push(...lvl.features.map(f => ({ feature: f, source: heroClass.name, level: lvl.level })));
			}
		});

		heroClass.subclasses
			.filter(sc => sc.selected)
			.forEach(sc => {
				sc.featuresByLevel.forEach(lvl => {
					if (lvl.level <= classLevel) {
						features.push(...lvl.features.map(f => ({ feature: f, source: sc.name, level: lvl.level })));
					}
				});
			});

		return FeatureLogic.simplifyFeatures(features, heroLevel, tutorialMode);
	};

	static getFeaturesFromComplication = (complication: Complication, heroLevel: number, tutorialMode: TutorialMode) => {
		const features: { feature: Feature, source: string, level: number | undefined }[] = [];

		features.push(...complication.features.map(f => ({ feature: f, source: complication.name, level: undefined })));

		return FeatureLogic.simplifyFeatures(features, heroLevel, tutorialMode);
	};

	static getFeaturesFromTitle = (title: Title, heroLevel: number, tutorialMode: TutorialMode) => {
		const features: { feature: Feature, source: string, level: number | undefined }[] = [];

		features.push(
			...title.features
				.filter(f => title.selectedFeatureID ? (f.id === title.selectedFeatureID) : true)
				.map(f => ({ feature: f, source: title.name, level: undefined }))
		);

		return FeatureLogic.simplifyFeatures(features, heroLevel, tutorialMode);
	};

	static getFeaturesFromCustomization = (hero: Hero, tutorialMode: TutorialMode) => {
		const features: { feature: Feature, source: string, level: number | undefined }[] = [];

		features.push(...hero.features.map(f => {
			let source = 'Customization';
			switch (f.type) {
				case FeatureType.TitleChoice:
					source = f.data.selected.length === 1 ? f.data.selected[0].name : 'Title';
					break;
				case FeatureType.Complication:
					source = f.data.selected ? f.data.selected.name : 'Complication';
					break;
				case FeatureType.Companion:
				case FeatureType.Follower:
					source = 'Follower';
					break;
			}
			return ({ feature: f, source: source, level: undefined });
		}));

		const heroLevel = hero.class?.level || 1;
		return FeatureLogic.simplifyFeatures(features, heroLevel, tutorialMode);
	};

	static getFeaturesFromItem = (item: Item, heroLevel: number, tutorialMode: TutorialMode) => {
		const features: { feature: Feature, source: string, level: number | undefined }[] = [];

		const ft = FactoryLogic.feature.create({
			id: item.id,
			name: item.count === 1 ? item.name : `${item.name} x${item.count}`,
			description: item.effect || item.description
		});
		features.push({ feature: ft, source: item.name, level: undefined });

		item.featuresByLevel
			.filter(lvl => lvl.level <= heroLevel)
			.forEach(lvl => {
				lvl.features.forEach(f => {
					if (f.type === FeatureType.Text) {
						if (f.description) {
							if (f.name) {
								ft.description += '\n\n';
								ft.description += `**${f.name}**`;
							}
							ft.description += '\n\n';
							ft.description += f.description;
						}
					} else {
						features.push({ feature: f, source: item.name, level: undefined });
					}
				});
			});

		item.imbuements.map(imbuement => imbuement.feature)
			.forEach(feature => {
				if (feature.type === FeatureType.Text) {
					if (feature.description) {
						if (feature.name) {
							ft.description += '\n\n';
							ft.description += `**${feature.name}**`;
						}
						ft.description += '\n\n';
						ft.description += feature.description;
					}
				} else {
					features.push({ feature: feature, source: item.name, level: undefined });
				}
			});

		const hasLvl1 = item.imbuements.filter(lvl => lvl.level === 1).length > 0;
		const hasLvl5 = item.imbuements.filter(lvl => lvl.level === 5).length > 0;
		const hasLvl9 = item.imbuements.filter(lvl => lvl.level === 9).length > 0;
		if (item.type === ItemType.ImbuedArmor) {
			// Imbued armor grants +6 / +12 / +21 stamina based on highest enhancement tier
			if (hasLvl1) {
				features.push({
					feature: FactoryLogic.feature.createBonus({
						id: item.name + '-bonus-1',
						field: FeatureField.Stamina,
						value: 6
					}),
					source: item.name,
					level: undefined
				});
			}
			if (hasLvl5) {
				features.push({
					feature: FactoryLogic.feature.createBonus({
						id: item.name + '-bonus-5',
						field: FeatureField.Stamina,
						value: 6
					}),
					source: item.name,
					level: undefined
				});
			}
			if (hasLvl9) {
				features.push({
					feature: FactoryLogic.feature.createBonus({
						id: item.name + '-bonus-9',
						field: FeatureField.Stamina,
						value: 9
					}),
					source: item.name,
					level: undefined
				});
			}
		}
		if (item.type === ItemType.ImbuedImplement) {
			// Imbued implement grants +1 / +2 / +3 damage to magic / psionic abilities based on highest enhancement tier
			if (hasLvl1) {
				features.push({
					feature: FactoryLogic.feature.createAbilityDamage({
						id: item.name + '-bonus-1a',
						keywords: [ AbilityKeyword.Magic ],
						value: 1
					}),
					source: item.name,
					level: undefined
				});
				features.push({
					feature: FactoryLogic.feature.createAbilityDamage({
						id: item.name + '-bonus-1b',
						keywords: [ AbilityKeyword.Psionic ],
						value: 1
					}),
					source: item.name,
					level: undefined
				});
			}
			if (hasLvl5) {
				features.push({
					feature: FactoryLogic.feature.createAbilityDamage({
						id: item.name + '-bonus-5a',
						keywords: [ AbilityKeyword.Magic ],
						value: 1
					}),
					source: item.name,
					level: undefined
				});
				features.push({
					feature: FactoryLogic.feature.createAbilityDamage({
						id: item.name + '-bonus-5b',
						keywords: [ AbilityKeyword.Psionic ],
						value: 1
					}),
					source: item.name,
					level: undefined
				});
			}
			if (hasLvl9) {
				features.push({
					feature: FactoryLogic.feature.createAbilityDamage({
						id: item.name + '-bonus-9a',
						keywords: [ AbilityKeyword.Magic ],
						value: 1
					}),
					source: item.name,
					level: undefined
				});
				features.push({
					feature: FactoryLogic.feature.createAbilityDamage({
						id: item.name + '-bonus-9b',
						keywords: [ AbilityKeyword.Psionic ],
						value: 1
					}),
					source: item.name,
					level: undefined
				});
			}
		}
		if (item.type === ItemType.ImbuedWeapon) {
			// Imbued weapon grants +1 / +2 / +3 damage to weapon abilities based on highest enhancement tier
			if (hasLvl1) {
				features.push({
					feature: FactoryLogic.feature.createAbilityDamage({
						id: item.name + '-bonus-1',
						keywords: [ AbilityKeyword.Weapon ],
						value: 1
					}),
					source: item.name,
					level: undefined
				});
			}
			if (hasLvl5) {
				features.push({
					feature: FactoryLogic.feature.createAbilityDamage({
						id: item.name + '-bonus-5',
						keywords: [ AbilityKeyword.Weapon ],
						value: 1
					}),
					source: item.name,
					level: undefined
				});
			}
			if (hasLvl9) {
				features.push({
					feature: FactoryLogic.feature.createAbilityDamage({
						id: item.name + '-bonus-9',
						keywords: [ AbilityKeyword.Weapon ],
						value: 1
					}),
					source: item.name,
					level: undefined
				});
			}
		}

		return FeatureLogic.simplifyFeatures(features, heroLevel, tutorialMode);
	};

	static getFeaturesFromControlledMonster = (monster: Monster, heroLevel: number, tutorialMode: TutorialMode) => {
		const features = MonsterLogic.getFeatures(monster)
			.filter(f => f.type === FeatureType.ForController)
			.map(f => {
				return { feature: f, source: monster.name, level: undefined };
			});

		return FeatureLogic.simplifyFeatures(features, heroLevel, tutorialMode);
	};

	static getFeaturesFromKit = (kit: Kit, heroLevel: number, tutorialMode: TutorialMode) => {
		const features: { feature: Feature, source: string, level: number | undefined }[] = [];

		if (!kit) {
			return FeatureLogic.simplifyFeatures(features, heroLevel, tutorialMode);
		}

		features.push(...kit.features.map(f => ({ feature: f, source: kit.name, level: undefined })));

		return FeatureLogic.simplifyFeatures(features, heroLevel, tutorialMode);
	};

	static simplifyFeatures = (features: { feature: Feature, source: string, level: number | undefined }[], heroLevel: number, tutorialMode: TutorialMode) => {
		const list: { feature: Feature, source: string, level: number | undefined }[] = [];

		const addFeature = (feature: Feature, source: string, level: number | undefined) => {
			if (!feature) {
				return;
			}

			list.push({ feature: feature, source: source, level: level });

			switch (feature.type) {
				case FeatureType.AncestryFeatureChoice:
					if (feature.data.selected) {
						addFeature(feature.data.selected, source, level);
					}
					break;
				case FeatureType.Choice:
					feature.data.selected.forEach(f => addFeature(f, source, level));
					break;
				case FeatureType.Domain:
					feature.data.selected.forEach(d => {
						if (d.defaultFeatures) {
							d.defaultFeatures.forEach(f => addFeature(f, `${d.name} Domain`, level));
						}
					});
					break;
				case FeatureType.DomainFeature:
					feature.data.selected.forEach(f => addFeature(f, source, level));
					break;
				case FeatureType.ItemChoice:
					feature.data.selected.forEach(item => FeatureLogic.getFeaturesFromItem(item, heroLevel, tutorialMode).forEach(f => addFeature(f.feature, f.source, level)));
					break;
				case FeatureType.Kit:
					feature.data.selected.forEach(kit => kit.features.forEach(f => addFeature(f, kit.name, undefined)));
					break;
				case FeatureType.Multiple:
					feature.data.features.forEach(f => addFeature(f, source, level));
					break;
				case FeatureType.Perk:
					if (tutorialMode === TutorialMode.Complete) {
						feature.data.selected.forEach(f => addFeature(f, source, level));
					}
					break;
				case FeatureType.TaggedFeatureChoice:
					feature.data.selected.forEach(f => addFeature(f, source, level));
					break;
				case FeatureType.Complication:
					if (feature.data.selected) {
						feature.data.selected.features.forEach(f => addFeature(f, source, level));
					}
					break;
				case FeatureType.TitleChoice:
					feature.data.selected.forEach(title => title.features.filter(f => f.id === title.selectedFeatureID).forEach(f => addFeature(f, source, level)));
					break;
				case FeatureType.Toggle:
					if (feature.data.checked && feature.data.featureChecked) {
						addFeature(feature.data.featureChecked, source, level);
					}
					if (!feature.data.checked && feature.data.featureUnchecked) {
						addFeature(feature.data.featureUnchecked, source, level);
					}
					break;
			}
		};

		features.forEach(f => addFeature(f.feature, f.source, f.level));

		return list;
	};

	// Combine Features that do the 'same thing' - e.g. multiple Stamina bonuses into one
	static reduceFeatures = (features: Feature[]): Feature[] => {
		const reduced: Feature[] = [];

		features.forEach(f => {
			switch (f.type) {
				case FeatureType.Bonus: {
					const match = reduced.find(m => m.type === FeatureType.Bonus
							&& this.matchDataFields(m.data, f.data, [ 'field' ]));
					if (match) {
						(match as FeatureBonus).data.value += f.data.value;
					} else {
						reduced.push(Utils.copy(f));
					}
					break;
				}
				case FeatureType.AbilityDamage: {
					const match = reduced.find(m => m.type === FeatureType.AbilityDamage
						&& this.matchDataFields(m.data, f.data, [ 'damageType', 'keywords' ]));
					if (match) {
						(match as FeatureAbilityDamage).data.value += f.data.value;
					} else {
						reduced.push(Utils.copy(f));
					}
					break;
				}
				default:
					reduced.push(Utils.copy(f));
					break;
			}
		});

		return reduced;
	};

	static matchDataFields<T>(a: T, b: T, fields: string[]): boolean {
		return fields.every(field => {
			if (Object.prototype.hasOwnProperty.call(a, field)
				&& Object.prototype.hasOwnProperty.call(b, field)) {
				const aField = a[field as keyof T];
				const bField = b[field as keyof T];

				if (aField instanceof Array && bField instanceof Array) {
					return aField.every(x => bField.includes(x));
				} else {
					return aField === bField;
				}
			} else {
				return false;
			}
		});
	};

	static switchFeatureCharacteristic = (feature: Feature, fromCharacteristic: Characteristic, toCharacteristic: Characteristic) => {
		const fromStr = fromCharacteristic.toString();
		const toStr = toCharacteristic.toString();

		const fromChar = fromStr[0];
		const toChar = toStr[0];

		feature.description = feature.description.replaceAll(fromStr, toStr);

		switch (feature.type) {
			case FeatureType.Ability:
				feature.data.ability.sections.forEach(s => {
					switch (s.type) {
						case 'text':
							s.text = s.text.replaceAll(fromStr, toStr);
							break;
						case 'field':
							s.effect = s.effect.replaceAll(fromStr, toStr);
							break;
						case 'roll':
							s.roll.characteristic = [ toCharacteristic ];
							s.roll.tier1 = s.roll.tier1.replaceAll(fromStr, toStr);
							s.roll.tier1 = s.roll.tier1.replaceAll(`+ ${fromChar}`, `+ ${toChar}`);
							s.roll.tier2 = s.roll.tier2.replaceAll(fromStr, toStr);
							s.roll.tier2 = s.roll.tier2.replaceAll(`+ ${fromChar}`, `+ ${toChar}`);
							s.roll.tier3 = s.roll.tier3.replaceAll(fromStr, toStr);
							s.roll.tier3 = s.roll.tier3.replaceAll(`+ ${fromChar}`, `+ ${toChar}`);
							break;
					}
				});
				break;
			case FeatureType.Choice:
				[ ...feature.data.options.map(f => f.feature), ...feature.data.selected ]
					.forEach(f => FeatureLogic.switchFeatureCharacteristic(f, fromCharacteristic, toCharacteristic));
				break;
			case FeatureType.HeroicResourceThreshold:
				FeatureLogic.switchFeatureCharacteristic(feature.data.feature, fromCharacteristic, toCharacteristic);
				break;
			case FeatureType.Multiple:
				feature.data.features.forEach(f => FeatureLogic.switchFeatureCharacteristic(f, fromCharacteristic, toCharacteristic));
				break;
		}
	};

	///////////////////////////////////////////////////////////////////////////

	static getSelectableFeatureTypes = () => {
		return [
			FeatureType.Text,
			FeatureType.Ability,
			FeatureType.AbilityCost,
			FeatureType.AbilityDamage,
			FeatureType.AbilityDistance,
			FeatureType.AbilityKeyword,
			FeatureType.AncestryChoice,
			FeatureType.AncestryFeatureChoice,
			FeatureType.Bonus,
			FeatureType.CharacteristicBonus,
			FeatureType.Choice,
			FeatureType.ClassAbility,
			FeatureType.Companion,
			FeatureType.ConditionImmunity,
			FeatureType.DamageModifier,
			FeatureType.Domain,
			FeatureType.DomainFeature,
			FeatureType.Fixture,
			FeatureType.Follower,
			FeatureType.ForCompanion,
			FeatureType.ForController,
			FeatureType.HeroicResource,
			FeatureType.HeroicResourceGain,
			FeatureType.HeroicResourceThreshold,
			FeatureType.ItemChoice,
			FeatureType.Kit,
			FeatureType.Language,
			FeatureType.LanguageChoice,
			FeatureType.MovementMode,
			FeatureType.Multiple,
			FeatureType.Package,
			FeatureType.PackageContent,
			FeatureType.Perk,
			FeatureType.PotencyResistance,
			FeatureType.Proficiency,
			FeatureType.Retainer,
			FeatureType.SaveThreshold,
			FeatureType.Size,
			FeatureType.SkillCancelChoice,
			FeatureType.SkillChoice,
			FeatureType.Speed,
			FeatureType.Summon,
			FeatureType.SummonChoice,
			FeatureType.SummonFormation,
			FeatureType.SurgeGain,
			FeatureType.SwitchOptions,
			FeatureType.SwitchValue,
			FeatureType.TaggedFeature,
			FeatureType.TaggedFeatureChoice,
			FeatureType.RollModifier,
			FeatureType.TitleChoice,
			FeatureType.Toggle
		];
	};

	static getFeatureData = (type: FeatureType) => {
		switch (type) {
			case FeatureType.Ability: {
				const data: FeatureAbilityData = {
					ability: FactoryLogic.createAbility({
						id: Utils.guid(),
						name: '',
						description: '',
						type: FactoryLogic.type.createMain(),
						distance: [ FactoryLogic.distance.createMelee() ],
						target: '',
						sections: []
					})
				};
				return data;
			}
			case FeatureType.AbilityCost: {
				const data: FeatureAbilityCostData = {
					keywords: [],
					modifier: -1
				};
				return data;
			}
			case FeatureType.AbilityDamage: {
				const data: FeatureAbilityDamageData = {
					keywords: [],
					value: 0,
					valueFromController: null,
					valueCharacteristics: [],
					valueCharacteristicMultiplier: 1,
					valuePerLevel: 0,
					valuePerEchelon: 0,
					damageType: DamageType.Damage
				};
				return data;
			}
			case FeatureType.AbilityDistance: {
				const data: FeatureAbilityDistanceData = {
					keywords: [],
					value: 0,
					valueFromController: null,
					valueCharacteristics: [],
					valueCharacteristicMultiplier: 1,
					valuePerLevel: 0,
					valuePerEchelon: 0
				};
				return data;
			}
			case FeatureType.AbilityKeyword: {
				const data: FeatureAbilityKeywordData = {
					keywords: [],
					toAdd: [],
					toRemove: []
				};
				return data;
			}
			case FeatureType.AddOn: {
				const data: FeatureAddOnData = {
					category: FeatureAddOnType.Defensive,
					cost: 1,
					repeatable: false
				};
				return data;
			}
			case FeatureType.AncestryChoice: {
				const data: FeatureAncestryChoiceData = {
					selected: null
				};
				return data;
			}
			case FeatureType.AncestryFeatureChoice: {
				const data: FeatureAncestryFeatureChoiceData = {
					source: {
						current: true,
						former: true,
						customID: ''
					},
					value: 1,
					selected: null
				};
				return data;
			}
			case FeatureType.Bonus: {
				const data: FeatureBonusData = {
					field: FeatureField.Recoveries,
					value: 0,
					valueFromController: null,
					valueCharacteristics: [],
					valueCharacteristicMultiplier: 1,
					valuePerLevel: 0,
					valuePerEchelon: 0
				};
				return data;
			}
			case FeatureType.CharacteristicBonus: {
				const data: FeatureCharacteristicBonusData = {
					characteristic: Characteristic.Might,
					value: 1
				};
				return data;
			}
			case FeatureType.Choice: {
				const data: FeatureChoiceData = {
					options: [],
					count: 1,
					selectAt: 'build',
					selected: []
				};
				return data;
			}
			case FeatureType.ClassAbility: {
				const data: FeatureClassAbilityData = {
					classID: undefined,
					cost: 1,
					type: 'Any',
					count: 1,
					source: {
						fromClassAbilities: true,
						fromSelectedSubclassAbilities: true,
						fromUnselectedSubclassAbilities: false,
						fromClassLevels: false,
						fromSelectedSubclassLevels: false,
						fromUnselectedSubclassLevels: false
					},
					minLevel: 1,
					maxLevel: 10,
					selectedIDs: []
				};
				return data;
			}
			case FeatureType.Companion: {
				const data: FeatureCompanionData = {
					selected: null
				};
				return data;
			}
			case FeatureType.Complication: {
				const data: FeatureComplicationData = {
					selected: null
				};
				return data;
			}
			case FeatureType.ConditionImmunity: {
				const data: FeatureConditionImmunityData = {
					conditions: []
				};
				return data;
			}
			case FeatureType.DamageModifier: {
				const data: FeatureDamageModifierData = {
					modifiers: []
				};
				return data;
			}
			case FeatureType.Domain: {
				const data: FeatureDomainData = {
					characteristic: Characteristic.Intuition,
					levels: [ 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 ],
					count: 1,
					selectAt: 'build',
					selected: []
				};
				return data;
			}
			case FeatureType.DomainFeature: {
				const data: FeatureDomainFeatureData = {
					level: 1,
					count: 1,
					selected: []
				};
				return data;
			}
			case FeatureType.Fixture: {
				const data: FeatureFixtureData = {
					fixture: {
						id: Utils.guid(),
						name: '',
						description: '',
						role: FactoryLogic.createTerrainRole(MonsterRoleType.NoRole, TerrainRoleType.Hazard),
						baseStamina: 20,
						size: FactoryLogic.createSize(2),
						featuresByLevel: [
							{
								level: 1,
								features: []
							},
							{
								level: 2,
								features: []
							},
							{
								level: 3,
								features: []
							},
							{
								level: 4,
								features: []
							},
							{
								level: 5,
								features: []
							},
							{
								level: 6,
								features: []
							},
							{
								level: 7,
								features: []
							},
							{
								level: 8,
								features: []
							},
							{
								level: 9,
								features: []
							},
							{
								level: 10,
								features: []
							}
						]
					}
				};
				return data;
			}
			case FeatureType.Follower: {
				const data: FeatureFollowerData = {
					follower: FactoryLogic.createFollower(FollowerType.Artisan)
				};
				return data;
			}
			case FeatureType.HeroicResource: {
				const data: FeatureHeroicResourceData = {
					type: 'heroic',
					gains: [],
					thresholds: [],
					details: '',
					canBeNegative: false,
					value: 0
				};
				return data;
			}
			case FeatureType.HeroicResourceGain: {
				const data: FeatureHeroicResourceGainData = {
					tag: '',
					trigger: '',
					value: '1',
					frequency: ResourceGainFrequency.OncePerRound,
					used: false,
					replacesTags: []
				};
				return data;
			}
			case FeatureType.HeroicResourceThreshold: {
				const data: FeatureHeroicResourceThresholdData = {
					resource: '',
					value: 1,
					level: 1,
					feature: FactoryLogic.feature.create({
						id: Utils.guid(),
						name: '',
						description: ''
					})
				};
				return data;
			}
			case FeatureType.ItemChoice: {
				const data: FeatureItemChoiceData = {
					types: [],
					count: 1,
					selected: []
				};
				return data;
			}
			case FeatureType.Kit: {
				const data: FeatureKitData = {
					types: [],
					count: 1,
					selected: []
				};
				return data;
			}
			case FeatureType.Language: {
				const data: FeatureLanguageData = {
					language: ''
				};
				return data;
			}
			case FeatureType.LanguageChoice: {
				const data: FeatureLanguageChoiceData = {
					options: [],
					allowedTypes: [ LanguageType.Common, LanguageType.Regional, LanguageType.Cultural, LanguageType.Dead ],
					count: 1,
					selectAt: 'build',
					selected: []
				};
				return data;
			}
			case FeatureType.MovementMode: {
				const data: FeatureMovementModeData = {
					mode: ''
				};
				return data;
			}
			case FeatureType.Malice: {
				const data: FeatureMaliceData = {
					cost: 3,
					repeatable: false,
					sections: [ '' ],
					echelon: 1,
					icon: undefined
				};
				return data;
			}
			case FeatureType.MaliceAbility: {
				const data: FeatureMaliceAbilityData = {
					ability: FactoryLogic.createAbility({
						id: Utils.guid(),
						name: '',
						description: '',
						type: FactoryLogic.type.createMain(),
						distance: [ FactoryLogic.distance.createMelee() ],
						target: '',
						sections: []
					}),
					echelon: 1
				};
				return data;
			}
			case FeatureType.Multiple: {
				const data: FeatureMultipleData = {
					features: []
				};
				return data;
			}
			case FeatureType.Package: {
				const data: FeaturePackageData = {
					tag: ''
				};
				return data;
			}
			case FeatureType.PackageContent: {
				const data: FeaturePackageContentData = {
					tag: ''
				};
				return data;
			}
			case FeatureType.Perk: {
				const data: FeaturePerkData = {
					lists: [],
					count: 1,
					selected: []
				};
				return data;
			}
			case FeatureType.PotencyResistance: {
				const data: FeaturePotencyResistanceData = {
					characteristics: [],
					value: 1
				};
				return data;
			}
			case FeatureType.Proficiency: {
				const data: FeatureProficiencyData = {
					weapons: [],
					armor: []
				};
				return data;
			}
			case FeatureType.Retainer: {
				const data: FeatureRetainerData = {
					selected: null
				};
				return data;
			}
			case FeatureType.SaveThreshold: {
				const data: FeatureSaveThresholdData = {
					value: 5
				};
				return data;
			}
			case FeatureType.Size: {
				const data: FeatureSizeData = {
					size: {
						value: 1,
						mod: 'M'
					}
				};
				return data;
			}
			case FeatureType.SkillCancelChoice: {
				const data: FeatureSkillCancelChoiceData = {
					knownSkillsOnly: true,
					count: 1,
					selected: []
				};
				return data;
			}
			case FeatureType.SkillChoice: {
				const data: FeatureSkillChoiceData = {
					options: [],
					listOptions: [],
					count: 1,
					selectAt: 'build',
					selected: []
				};
				return data;
			}
			case FeatureType.Speed: {
				const data: FeatureSpeedData = {
					speed: 5
				};
				return data;
			}
			case FeatureType.Summon: {
				const data: FeatureSummonData = {
					summons: []
				};
				return data;
			}
			case FeatureType.SummonChoice: {
				const data: FeatureSummonChoiceData = {
					options: [],
					count: 1,
					selected: []
				};
				return data;
			}
			case FeatureType.SummonFormation: {
				const data: FeatureSummonFormationData = {
					minionFeatures: []
				};
				return data;
			}
			case FeatureType.SurgeGain: {
				const data: FeatureSurgeGainData = {
					tag: '',
					trigger: '',
					value: '1',
					frequency: ResourceGainFrequency.OncePerRound,
					used: false,
					replacesTags: [],
					condition: ''
				};
				return data;
			}
			case FeatureType.SwitchOptions: {
				const data: FeatureSwitchOptionsData = {
					switch: '',
					options: [],
					defaultOption: null
				};
				return data;
			}
			case FeatureType.SwitchValue: {
				const data: FeatureSwitchValueData = {
					switch: '',
					value: ''
				};
				return data;
			}
			case FeatureType.TaggedFeature: {
				const data: FeatureTaggedFeatureData = {
					tag: '',
					feature: FactoryLogic.feature.create({
						id: Utils.guid(),
						name: '',
						description: ''
					})
				};
				return data;
			}
			case FeatureType.TaggedFeatureChoice: {
				const data: FeatureTaggedFeatureChoiceData = {
					tag: '',
					count: 1,
					selected: []
				};
				return data;
			}
			case FeatureType.RollModifier: {
				const data: FeatureRollModifierData = {
					modifier: RollModifierType.Edge,
					rollType: RollType.Test,
					skills: [],
					skillLists: [],
					characteristics: [],
					condition: ''
				};
				return data;
			}
			case FeatureType.TitleChoice: {
				const data: FeatureTitleChoiceData = {
					echelon: 1,
					count: 1,
					selected: []
				};
				return data;
			}
			case FeatureType.Toggle: {
				const data: FeatureToggleData = {
					condition: '',
					featureChecked: FactoryLogic.feature.create({
						id: Utils.guid(),
						name: '',
						description: ''
					}),
					featureUnchecked: null,
					checked: false
				};
				return data;
			}
		}

		return null;
	};

	static changeFeatureIDs = (feature: Feature) => {
		feature.id = Utils.guid();

		switch (feature.type) {
			case FeatureType.Ability:
			case FeatureType.MaliceAbility:
				feature.data.ability.id = feature.id;
				break;
			case FeatureType.Choice:
				feature.data.options.map(f => f.feature).forEach(FeatureLogic.changeFeatureIDs);
				break;
			case FeatureType.Companion:
				if (feature.data.selected) {
					feature.data.selected.id = Utils.guid();
				}
				break;
			case FeatureType.Complication:
				if (feature.data.selected) {
					feature.data.selected.features.forEach(FeatureLogic.changeFeatureIDs);
				}
				break;
			case FeatureType.Follower:
				feature.data.follower.id = Utils.guid();
				break;
			case FeatureType.HeroicResourceThreshold:
				feature.data.feature.id = Utils.guid();
				break;
			case FeatureType.Multiple:
				feature.data.features.forEach(FeatureLogic.changeFeatureIDs);
				break;
			case FeatureType.Retainer:
				if (feature.data.selected) {
					feature.data.selected.id = Utils.guid();
				}
				break;
			case FeatureType.Toggle:
				if (feature.data.featureChecked) {
					feature.data.featureChecked.id = Utils.guid();
				}
				if (feature.data.featureUnchecked) {
					feature.data.featureUnchecked.id = Utils.guid();
				}
				break;
		}
	};

	///////////////////////////////////////////////////////////////////////////

	static isChoice = (feature: Feature) => {
		switch (feature.type) {
			case FeatureType.AncestryChoice:
			case FeatureType.AncestryFeatureChoice:
			case FeatureType.Choice:
			case FeatureType.ClassAbility:
			case FeatureType.Companion:
			case FeatureType.Complication:
			case FeatureType.Domain:
			case FeatureType.DomainFeature:
			case FeatureType.ItemChoice:
			case FeatureType.Kit:
			case FeatureType.LanguageChoice:
			case FeatureType.Perk:
			case FeatureType.Retainer:
			case FeatureType.SkillCancelChoice:
			case FeatureType.SkillChoice:
			case FeatureType.SummonChoice:
			case FeatureType.TaggedFeatureChoice:
			case FeatureType.TitleChoice:
			case FeatureType.Toggle:
				return true;
		};

		return false;
	};

	static isChosen = (feature: Feature, hero: Hero, sourcebooks: Sourcebook[]) => {
		switch (feature.type) {
			case FeatureType.AncestryChoice:
				return !!feature.data.selected;
			case FeatureType.AncestryFeatureChoice:
				return !!feature.data.selected;
			case FeatureType.Choice: {
				let availableOptions = [ ...feature.data.options ];
				if (feature.data.count === 'ancestry') {
					availableOptions = sourcebooks
						.flatMap(sb => sb.ancestries)
						.flatMap(a => AncestryLogic.getPurchasedFeatures(a));
				}
				const selected = feature.data.selected
					.map(f => availableOptions.find(opt => opt.feature.id === f.id))
					.filter(opt => !!opt);
				const count = feature.data.count === 'ancestry' ? HeroLogic.getAncestryPoints(hero) : feature.data.count;
				return Collections.sum(selected, i => i.value) >= count;
			}
			case FeatureType.ClassAbility:
				return feature.data.selectedIDs.length >= feature.data.count;
			case FeatureType.Companion:
				return feature.data.selected !== null;
			case FeatureType.Complication:
				return feature.data.selected !== null;
			case FeatureType.Domain:
				return feature.data.selected.length >= feature.data.count;
			case FeatureType.DomainFeature:
				return feature.data.selected.length >= feature.data.count;
			case FeatureType.ItemChoice:
				return feature.data.selected.length >= feature.data.count;
			case FeatureType.Kit:
				return feature.data.selected.length >= feature.data.count;
			case FeatureType.LanguageChoice:
				return feature.data.selected.length >= feature.data.count;
			case FeatureType.Perk:
				return feature.data.selected.length >= feature.data.count;
			case FeatureType.Retainer:
				return feature.data.selected !== null;
			case FeatureType.SkillCancelChoice:
				return feature.data.selected.length >= feature.data.count;
			case FeatureType.SkillChoice:
				return feature.data.selected.length >= feature.data.count;
			case FeatureType.SummonChoice:
				return feature.data.selected.length >= feature.data.count;
			case FeatureType.TaggedFeatureChoice:
				return feature.data.selected.length >= feature.data.count;
			case FeatureType.TitleChoice:
				return feature.data.selected.length >= feature.data.count;
			case FeatureType.Toggle:
				return true;
		};

		return true;
	};

	///////////////////////////////////////////////////////////////////////////

	static getFeatureTag = (feature: Feature) => {
		if (feature.type === FeatureType.Ability) {
			if (feature.data.ability.cost === 'signature') {
				return 'Signature';
			}

			return feature.data.ability.type.usage;
		}

		return feature.type;
	};

	static getFeatureCategory = (feature: Feature) => {
		switch (feature.type) {
			case FeatureType.Ability:
				if (feature.data.ability.cost === 'signature') {
					return MonsterFeatureCategory.Signature;
				}
				switch (feature.data.ability.type.usage) {
					case AbilityUsage.MainAction:
						return MonsterFeatureCategory.Action;
					case AbilityUsage.Maneuver:
						return MonsterFeatureCategory.Maneuver;
					case AbilityUsage.Trigger:
						return MonsterFeatureCategory.Trigger;
					case AbilityUsage.VillainAction:
						return MonsterFeatureCategory.Villain;
				}
				return MonsterFeatureCategory.Other;
			case FeatureType.ConditionImmunity:
			case FeatureType.DamageModifier:
				return MonsterFeatureCategory.DamageMod;
		}

		return MonsterFeatureCategory.Text;
	};

	static getRollModifierScopes = (rollType: RollType): RollModifierScope[] => {
		switch (rollType) {
			case RollType.Test:
				return [ 'characteristics', 'skills', 'skillLists' ];
			default:
				return [];
		}
	};

	static clearRollModifierScopes = (data: FeatureRollModifierData): FeatureRollModifierData => {
		const allowed = FeatureLogic.getRollModifierScopes(data.rollType);
		return {
			...data,
			characteristics: allowed.includes('characteristics') ? data.characteristics : [],
			skills: allowed.includes('skills') ? data.skills : [],
			skillLists: allowed.includes('skillLists') ? data.skillLists : []
		};
	};

	static getThresholdRequirement = (data: FeatureHeroicResourceThresholdData) => {
		return `${data.resource || 'Resource'} ${data.value}+`;
	};

	static getRollModifierScope = (data: FeatureRollModifierData) => {
		if (data.rollType === RollType.Test) {
			const characteristics = data.characteristics.join(', ');
			const skills = [ ...data.skills, ...data.skillLists.map(list => `${list} skills`) ].join(', ');

			if (characteristics && skills) {
				return `${characteristics} tests using ${skills}`;
			}
			if (characteristics) {
				return `${characteristics} tests`;
			}
			if (skills) {
				return skills;
			}
			return 'All tests';
		}

		const rollTypeScopes: Record<RollType, string> = {
			[RollType.Test]: 'All tests',
			[RollType.Ability]: 'Ability rolls',
			[RollType.Strike]: 'Strikes',
			[RollType.Grab]: 'the Grab maneuver',
			[RollType.EscapeGrab]: 'the Escape Grab maneuver',
			[RollType.Knockback]: 'the Knockback maneuver',
			[RollType.Project]: 'Project rolls'
		};

		return rollTypeScopes[data.rollType];
	};

	static getFeatureTypeDescription = (type: FeatureType) => {
		switch (type) {
			case FeatureType.Ability:
				return 'This feature grants you an ability.';
			case FeatureType.AbilityCost:
				return 'This feature modifies the cost to use an ability.';
			case FeatureType.AbilityDamage:
				return 'This feature modifies the damage of an ability.';
			case FeatureType.AbilityDistance:
				return 'This feature modifies the distance of an ability.';
			case FeatureType.AbilityKeyword:
				return 'This feature modifies the keywords of an ability.';
			case FeatureType.AddOn:
				return 'This feature grants you a monster customization.';
			case FeatureType.AncestryChoice:
				return 'This feature sets the hero\'s former ancestry.';
			case FeatureType.AncestryFeatureChoice:
				return 'This feature allows you to select a feature from an ancestry.';
			case FeatureType.Bonus:
				return 'This feature modifies a statistic.';
			case FeatureType.CharacteristicBonus:
				return 'This feature modifies a characteristic.';
			case FeatureType.Choice:
				return 'This feature allows you to choose from a collection of features.';
			case FeatureType.ClassAbility:
				return 'This feature allows you to choose an ability from your class.';
			case FeatureType.Companion:
				return 'This feature grants you a companion or mount.';
			case FeatureType.Complication:
				return 'This feature grants you a complication.';
			case FeatureType.ConditionImmunity:
				return 'This feature grants you immunity to one or more condition types.';
			case FeatureType.DamageModifier:
				return 'This feature grants you an immunity or a weakness.';
			case FeatureType.Domain:
				return 'This feature allows you to choose a domain.';
			case FeatureType.DomainFeature:
				return 'This feature allows you to choose a feature from your domain.';
			case FeatureType.Fixture:
				return 'This feature allows you to summon a fixture.';
			case FeatureType.Follower:
				return 'This feature grants you a follower.';
			case FeatureType.ForCompanion:
				return 'This feature applies a feature to your companion.';
			case FeatureType.ForController:
				return 'This feature applies a feature to a controlled creature\'s controller.';
			case FeatureType.HeroicResource:
				return 'This feature grants you a heroic (or epic) resource.';
			case FeatureType.HeroicResourceGain:
				return 'This feature grants you a way to gain your heroic resource.';
			case FeatureType.HeroicResourceThreshold:
				return 'This feature grants you another feature once your heroic resource reaches a given value.';
			case FeatureType.ItemChoice:
				return 'This feature allows you to choose an item.';
			case FeatureType.Kit:
				return 'This feature allows you to choose a kit.';
			case FeatureType.Language:
				return 'This feature grants you a language.';
			case FeatureType.LanguageChoice:
				return 'This feature allows you to choose a language.';
			case FeatureType.Malice:
				return 'This feature grants you a malice effect.';
			case FeatureType.MaliceAbility:
				return 'This feature grants you a malice ability.';
			case FeatureType.MovementMode:
				return 'This feature grants you an additional movement mode.';
			case FeatureType.Multiple:
				return 'This feature grants you a collection of features.';
			case FeatureType.Package:
				return 'This feature collates content from other features.';
			case FeatureType.PackageContent:
				return 'This feature provides content for a Package feature.';
			case FeatureType.Perk:
				return 'This feature allows you to choose a perk.';
			case FeatureType.PotencyResistance:
				return 'This feature treats one or more of your characteristic scores as higher when you resist potencies.';
			case FeatureType.Proficiency:
				return 'This feature grants you proficiency with weapons or armor.';
			case FeatureType.Retainer:
				return 'This feature grants you a retainer.';
			case FeatureType.SaveThreshold:
				return 'This feature modifies your threshold for saves.';
			case FeatureType.Size:
				return 'This feature sets your size.';
			case FeatureType.SkillCancelChoice:
				return 'This feature allows you to lose a skill.';
			case FeatureType.SkillChoice:
				return 'This feature allows you to choose a skill.';
			case FeatureType.Speed:
				return 'This feature sets your base speed.';
			case FeatureType.Summon:
				return 'This feature specifies monsters you can summon.';
			case FeatureType.SummonChoice:
				return 'This feature allows you to choose monsters you can summon.';
			case FeatureType.SummonFormation:
				return 'This feature adds information to your summoned creatures.';
			case FeatureType.SurgeGain:
				return 'This feature grants you a way to gain surges.';
			case FeatureType.SwitchOptions:
				return 'This feature grants one out of a set of features based on a switch value.';
			case FeatureType.SwitchValue:
				return 'This feature specifies a switch value for a \'switch options\' feature.';
			case FeatureType.TaggedFeature:
				return 'This feature describes a tagged feature.';
			case FeatureType.TaggedFeatureChoice:
				return 'This feature allows you to select a tagged feature.';
			case FeatureType.Text:
				return 'This feature has no special properties, just a text description.';
			case FeatureType.RollModifier:
				return 'This feature gives you an edge or a bane on certain rolls.';
			case FeatureType.TitleChoice:
				return 'This feature allows you to choose a title.';
			case FeatureType.Toggle:
				return 'This feature allows you to turn a feature on or off.';
		}
	};
}
