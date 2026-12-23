import { Feature, FeatureAbility, FeatureAbilityDamage, FeatureClassAbility, FeatureForController, FeatureHeroicResource, FeatureHeroicResourceThreshold, FeatureLanguageChoice, FeatureSwitchOptions, FeatureSwitchValue } from '@/models/feature';
import { Hero, HeroOverview } from '@/models/hero';
import { Kit, KitDamageBonus } from '@/models/kit';
import { Ability } from '@/models/ability';
import { AbilityData } from '@/data/ability-data';
import { AbilityDistanceType } from '@/enums/ability-distance-type';
import { AbilityKeyword } from '@/enums/ability-keyword';
import { AbilityLogic } from '@/logic/ability-logic';
import { AbilityUsage } from '@/enums/ability-usage';
import { Ancestry } from '@/models/ancestry';
import { AncestryData } from '@/data/ancestry-data';
import { Characteristic } from '@/enums/characteristic';
import { Collections } from '@/utils/collections';
import { Complication } from '@/models/complication';
import { ConditionType } from '@/enums/condition-type';
import { CreatureLogic } from '@/logic/creature-logic';
import { CultureData } from '@/data/culture-data';
import { DamageType } from '@/enums/damage-type';
import { FactoryLogic } from '@/logic/factory-logic';
import { FeatureField } from '@/enums/feature-field';
import { FeatureLogic } from '@/logic/feature-logic';
import { FeatureType } from '@/enums/feature-type';
import { HeroClass } from '@/models/class';
import { Item } from '@/models/item';
import { ItemLogic } from '@/logic/item-logic';
import { ItemType } from '@/enums/item-type';
import { Language } from '@/models/language';
import { LanguageType } from '@/enums/language-type';
import { ModifierLogic } from '@/logic/modifier-logic';
import { Monster } from '@/models/monster';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { NameGenerator } from '@/utils/name-generator';
import { Options } from '@/models/options';
import { ResourceGain } from '@/models/resource-gain';
import { ResourceGainFrequency } from '@/enums/resource-gain-frequency';
import { RollLogic } from '@/logic/roll-logic';
import { RollType } from '@/enums/roll-type';
import { Size } from '@/models/size';
import { Skill } from '@/models/skill';
import { SkillList } from '@/enums/skill-list';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { SummonLogic } from '@/logic/summon-logic';
import { TutorialMode } from '@/enums/tutorial-mode';
import { Utils } from '@/utils/utils';

export class HeroLogic {
	static getPartyHeroes = (heroes: Hero[], party: string) => {
		return heroes.filter(h => h.folder === party).filter(h => h.isActive);
	};

	static getHeroDescription = (hero: Hero) => {
		if (!hero.class || !hero.ancestry) {
			return 'Hero';
		}

		return `Level ${hero.class.level} ${hero.ancestry.name} ${hero.class.name}`;
	};

	static getFeatures = (hero: Hero, includeCustomizations = true) => {
		let features: { feature: Feature, source: string, level: number | undefined }[] = [];
		const heroLevel = hero.class?.level || 1;

		if (hero.ancestry) {
			try {
				const list = FeatureLogic.getFeaturesFromAncestry(hero.ancestry, heroLevel, hero.state.tutorialMode);
				features.push(...list);
			} catch (ex) {
				console.error('Error in ancestry features');
				console.error(ex);
			}
		}

		if (hero.culture) {
			try {
				const list = FeatureLogic.getFeaturesFromCulture(hero.culture, heroLevel, hero.state.tutorialMode);
				features.push(...list);
			} catch (ex) {
				console.error('Error in culture features');
				console.error(ex);
			}
		}

		if (hero.career) {
			try {
				const list = FeatureLogic.getFeaturesFromCareer(hero.career, heroLevel, hero.state.tutorialMode);
				features.push(...list);
			} catch (ex) {
				console.error('Error in career features');
				console.error(ex);
			}
		}

		if (hero.class) {
			try {
				const list = FeatureLogic.getFeaturesFromClass(hero.class, heroLevel, hero.state.tutorialMode);
				features.push(...list);
			} catch (ex) {
				console.error('Error in class features');
				console.error(ex);
			}
		}

		if (hero.complication) {
			try {
				const list = FeatureLogic.getFeaturesFromComplication(hero.complication, heroLevel, hero.state.tutorialMode);
				features.push(...list);
			} catch (ex) {
				console.error('Error in complication features');
				console.error(ex);
			}
		}

		if (hero.features.length > 0) {
			try {
				const list = FeatureLogic.getFeaturesFromCustomization(hero, hero.state.tutorialMode);
				features.push(...list);
			} catch (ex) {
				console.error('Error in custom features');
				console.error(ex);
			}
		}

		hero.state.titles.forEach(title => {
			try {
				const list = FeatureLogic.getFeaturesFromTitle(title, heroLevel, hero.state.tutorialMode);
				features.push(...list);
			} catch (ex) {
				console.error(`Error in title features: ${title.name}`);
				console.error(ex);
			}
		});

		hero.state.inventory.forEach(item => {
			try {
				const list = FeatureLogic.getFeaturesFromItem(item, heroLevel, hero.state.tutorialMode);
				features.push(...list);
			} catch (ex) {
				console.error(`Error in item features: ${item.name}`);
				console.error(ex);
			}
		});

		// Handle switches
		while (features.some(f => f.feature.type === FeatureType.SwitchOptions)) {
			const switchFeatures = features.filter(f => f.feature.type === FeatureType.SwitchOptions);
			const switchFeatureIDs = switchFeatures.map(sf => sf.feature.id);
			features = features.filter(f => !switchFeatureIDs.includes(f.feature.id));

			const switchValues = features.filter(f => f.feature.type === FeatureType.SwitchValue).map(f => f.feature) as FeatureSwitchValue[];
			const valueMap = switchValues.reduce((map, sv) => {
				map[sv.data.switch] = sv.data.value;
				return map;
			}, {} as { [key: string]: string });

			switchFeatures.forEach(f => {
				try {
					const optionsFeature = f.feature as FeatureSwitchOptions;
					const value = valueMap[optionsFeature.data.switch];
					if (value) {
						const option = optionsFeature.data.options.find(o => o.value === value);
						if (option) {
							const simplified = FeatureLogic.simplifyFeatures([ { feature: option.feature, source: f.source, level: f.level } ], heroLevel, hero.state.tutorialMode);
							features.push(...simplified);
						}
					} else if (optionsFeature.data.defaultOption) {
						const simplified = FeatureLogic.simplifyFeatures([ { feature: optionsFeature.data.defaultOption, source: f.source, level: f.level } ], heroLevel, hero.state.tutorialMode);
						features.push(...simplified);
					}
				} catch (ex) {
					console.error(`Error in switch feature: ${f.feature.name}`);
					console.error(ex);
				}
			});
		}

		// Handle heroic resource thresholds
		const thresholdsHandled: string[] = [];
		let unlockedFeatures: { feature: Feature, source: string, level: number | undefined }[] = [];
		do {
			const resources = features
				.map(f => f.feature)
				.filter(f => f.type === FeatureType.HeroicResource)
				.map(f => f as FeatureHeroicResource);

			unlockedFeatures = [];

			features
				.filter(f => f.feature.type === FeatureType.HeroicResourceThreshold)
				.filter(f => !thresholdsHandled.includes(f.feature.id))
				.forEach(f => {
					thresholdsHandled.push(f.feature.id);

					try {
						const threshold = f.feature as FeatureHeroicResourceThreshold;

						if (heroLevel < threshold.data.level) {
							return;
						}

						// An empty resource name means 'the hero's heroic resource'
						const resource = threshold.data.resource ?
							resources.find(r => r.name === threshold.data.resource)
							: resources.find(r => r.data.type === 'heroic');
						if (!resource || (resource.data.value < threshold.data.value)) {
							return;
						}

						const simplified = FeatureLogic.simplifyFeatures([ { feature: threshold.data.feature, source: f.source, level: f.level } ], heroLevel, hero.state.tutorialMode);
						unlockedFeatures.push(...simplified);
					} catch (ex) {
						console.error(`Error in heroic resource threshold feature: ${f.feature.name}`);
						console.error(ex);
					}
				});

			features.push(...unlockedFeatures);
		} while (unlockedFeatures.length > 0);

		// Get any 'for controller' features from monsters we control
		const featuresFromControlledMonsters: { feature: Feature, source: string, level: number | undefined }[] = [];
		features.forEach(f => {
			const addMonster = (monster: Monster) => {
				const monsterFeatures = monster.features.map(f => ({ feature: f, source: monster.name, level: undefined }));
				const simplified = FeatureLogic.simplifyFeatures(monsterFeatures, heroLevel, hero.state.tutorialMode);
				simplified
					.filter(ft => ft.feature.type === FeatureType.ForController)
					.forEach(ft => {
						featuresFromControlledMonsters.push({
							feature: (ft.feature as FeatureForController).data.feature,
							source: monster.name,
							level: undefined
						});
					});
			};

			switch (f.feature.type) {
				case FeatureType.Companion:
				case FeatureType.Retainer: {
					if (f.feature.data.selected) {
						addMonster(f.feature.data.selected);
					}
					break;
				}
				case FeatureType.Summon:
					f.feature.data.summons.forEach(s => addMonster(s.monster));
					break;
				case FeatureType.SummonChoice:
					f.feature.data.selected.forEach(s => addMonster(s.monster));
					break;
			}
		});
		features.push(...featuresFromControlledMonsters);

		switch (hero.state.tutorialMode) {
			case TutorialMode.Stage1:
				features = features.filter(f => !((f.feature.type === FeatureType.Bonus) && (f.feature.data.field === FeatureField.Disengage)));
				break;
			case TutorialMode.Stage2:
			case TutorialMode.Stage3:
			case TutorialMode.Complete:
				// Nothing to do here
				break;
		}

		return Collections
			.sort(features, f => f.feature.name)
			.map(f => {
				if (!includeCustomizations) {
					return f;
				}

				const customization = hero.abilityCustomizations.find(ac => ac.abilityID === f.feature.id) || null;
				if (!customization) {
					return f;
				}

				const feature = Utils.copy(f.feature);

				feature.name = customization.name || feature.name;
				feature.description = customization.description || feature.description;

				return { feature: feature, source: f.source, level: f.level };
			});
	};

	static getConditionalFeatures = (hero: Hero) => {
		return HeroLogic.getFeatures(hero)
			.filter(f => {
				switch (f.feature.type) {
					case FeatureType.Choice:
					case FeatureType.Domain:
					case FeatureType.LanguageChoice:
					case FeatureType.SkillChoice:
						return f.feature.data.selectAt === 'play';
					case FeatureType.Toggle:
						return true;
					default:
						return false;
				}
			});
	};

	static getAbilities = (hero: Hero, sourcebooks: Sourcebook[], standardAbilityIDs: string[]) => {
		const choices: { ability: Ability, source: string, level: number | undefined }[] = [];

		HeroLogic.getFeatures(hero)
			.filter(f => f.feature.type === FeatureType.Ability)
			.forEach(f => {
				choices.push({ ability: (f.feature as FeatureAbility).data.ability, source: f.source, level: f.level });
			});

		HeroLogic.getFeatures(hero)
			.filter(f => f.feature.type === FeatureType.ClassAbility)
			.forEach(f => {
				const feature = f.feature as FeatureClassAbility;
				let heroClass = hero.class;
				if (feature.data.classID) {
					heroClass = SourcebookLogic.getClasses(sourcebooks)
						.find(c => c.id === feature.data.classID) || null;
				}
				if (heroClass) {
					const abilities = SourcebookLogic.getAbilitiesFromClass(heroClass, feature.data.source.fromClassAbilities, feature.data.source.fromSelectedSubclassAbilities, feature.data.source.fromUnselectedSubclassAbilities, feature.data.source.fromClassLevels, feature.data.source.fromSelectedSubclassLevels, feature.data.source.fromUnselectedSubclassLevels);
					feature.data.selectedIDs.forEach(abilityID => {
						const ability = abilities.find(a => a.id === abilityID);
						if (ability) {
							choices.push({ ability: ability, source: f.source, level: f.level });
						}
					});
				}
			});

		const companionMonsters: Monster[] = [];
		HeroLogic.getFeatures(hero).forEach(f => {
			switch (f.feature.type) {
				case FeatureType.Companion:
				case FeatureType.Retainer:
					if (f.feature.data.selected) {
						companionMonsters.push(f.feature.data.selected);
					}
					break;
				case FeatureType.Summon:
					f.feature.data.summons.forEach(s => companionMonsters.push(s.monster));
					break;
				case FeatureType.SummonChoice:
					f.feature.data.selected.forEach(s => companionMonsters.push(s.monster));
					break;
			}
		});
		companionMonsters.forEach(monster => {
			monster.features
				.filter(cf => cf.type === FeatureType.Ability)
				.map(cf => cf as FeatureAbility)
				.filter(cf => cf.data.ability.keywords.includes(AbilityKeyword.Companion))
				.forEach(cf => {
					choices.push({ ability: cf.data.ability, source: monster.name, level: undefined });
				});
		});

		let abilities = choices
			.sort((a, b) => a.ability.name.localeCompare(b.ability.name))
			.sort((a, b) => {
				if (a.ability.cost === 'signature' && b.ability.cost === 'signature') {
					return 0;
				}
				if (a.ability.cost === 'signature') {
					return -1;
				}
				if (b.ability.cost === 'signature') {
					return 1;
				}
				return a.ability.cost - b.ability.cost;
			})
			.sort((a, b) => a.ability.type.usage.localeCompare(b.ability.type.usage));

		AbilityData.standardAbilities
			.filter(a => standardAbilityIDs.includes(a.id))
			.forEach(a => abilities.push({ ability: a, source: 'Standard', level: undefined }));

		switch (hero.state.tutorialMode) {
			case TutorialMode.Stage1:
				abilities = abilities.filter(a => a.ability.type.usage !== AbilityUsage.Trigger);
				abilities = abilities.filter(a => (a.ability.cost === 'signature' ? 0 : a.ability.cost) <= 0);
				break;
			case TutorialMode.Stage2:
				abilities = abilities.filter(a => (a.ability.cost === 'signature' ? 0 : a.ability.cost) <= 3);
				break;
			case TutorialMode.Stage3:
			case TutorialMode.Complete:
				// Nothing to do here
		}

		return abilities.map(a => ({ ability: HeroLogic.applyAbilityCustomization(hero, a.ability), source: a.source, level: a.level }));
	};

	static applyAbilityCustomization = (hero: Hero, ability: Ability) => {
		const customization = hero.abilityCustomizations.find(ac => ac.abilityID === ability.id) || null;
		if (!customization) {
			return ability;
		}

		const copy = Utils.copy(ability);

		copy.name = customization.name || copy.name;
		copy.description = customization.description || copy.description;

		if (copy.cost !== 'signature') {
			copy.cost += customization.costModifier;
		}

		// Distance bonus / damage bonus are handled separately

		if (customization.characteristic) {
			copy.sections.filter(s => s.type === 'roll').forEach(s => s.roll.characteristic = [ customization.characteristic! ]);
		}

		if (customization.notes) {
			copy.sections.push(FactoryLogic.createAbilitySectionField({ name: 'Notes', effect: customization.notes }));
		}

		return copy;
	};

	static getPerks = (hero: Hero) => {
		return HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Perk)
			.flatMap(f => f.data.selected);
	};

	static getKits = (hero: Hero) => {
		return HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Kit)
			.flatMap(f => f.data.selected);
	};

	static getComplications = (hero: Hero): Complication[] => {
		return [
			hero.complication,
			...HeroLogic.getFeatures(hero)
				.map(f => f.feature)
				.filter(f => f.type === FeatureType.Complication)
				.map(f => f.data.selected)
		].filter(c => c !== null);
	};

	static getTitles = (hero: Hero) => {
		return [
			...hero.state.titles,
			...HeroLogic.getFeatures(hero)
				.map(f => f.feature)
				.filter(f => f.type === FeatureType.TitleChoice)
				.flatMap(f => f.data.selected)
		];
	};

	static getClassSpecialization = (hero: Hero): string[] => {
		if (!hero.class) {
			return [];
		}

		const selected = hero.class.subclasses.filter(sc => sc.selected).map(sc => sc.name);
		if (selected.length > 0) {
			return selected;
		}

		const domains = HeroLogic.getDomains(hero).map(d => d.name);
		if (domains.length > 0) {
			return [ domains.join('/') ];
		}

		return [];
	};

	static getDomains = (hero: Hero) => {
		return HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Domain)
			.flatMap(f => f.data.selected);
	};

	static getItems = (hero: Hero) => {
		return HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.ItemChoice)
			.flatMap(f => f.data.selected);
	};

	static getFormerAncestries = (hero: Hero) => {
		return HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.AncestryChoice)
			.map(f => f.data.selected)
			.filter(a => !!a);
	};

	static getAncestryPoints = (hero: Hero) => {
		let value = 0;

		if (hero.ancestry) {
			value += hero.ancestry.ancestryPoints;

			if (hero.ancestry.id === AncestryData.revenant.id) {
				const size = HeroLogic.getSize(hero);
				if ((size.value == 1) && (size.mod === 'S')) {
					value += 1;
				}
			}
		}

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Bonus)
			.filter(f => f.data.field === FeatureField.AncestryPoints)
			.forEach(f => value += ModifierLogic.calculateModifierValue(f.data, hero));

		return value;
	};

	static getCompanions = (hero: Hero) => {
		return HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Companion)
			.map(f => f.data.selected)
			.filter(a => !!a)
			.sort((a, b) => a.name.localeCompare(b.name));
	};

	static getFollowers = (hero: Hero) => {
		return HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Follower)
			.map(f => f.data.follower)
			.filter(a => !!a)
			.sort((a, b) => a.name.localeCompare(b.name));
	};

	static getRetainers = (hero: Hero) => {
		return HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Retainer)
			.map(f => f.data.selected)
			.filter(a => !!a)
			.sort((a, b) => a.name.localeCompare(b.name));
	};

	static getSummons = (hero: Hero) => {
		return HeroLogic.getFeatures(hero)
			.flatMap(f => {
				switch (f.feature.type) {
					case FeatureType.Summon:
						return f.feature.data.summons;
					case FeatureType.SummonChoice:
						return f.feature.data.selected;
				}
				return [];
			})
			.filter(s => !!s)
			.map(s => {
				const copy = Utils.copy(s);
				copy.info.level = hero.class?.level || 1;
				copy.monster = SummonLogic.getSummonedMonster(copy, hero);
				return copy;
			})
			.sort((a, b) => {
				let result = a.info.cost - b.info.cost;
				if (result === 0) {
					result = a.name.localeCompare(b.name);
				}
				return result;
			});
	};

	static getFixtures = (hero: Hero) => {
		return HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Fixture)
			.map(f => f.data.fixture)
			.sort((a, b) => a.name.localeCompare(b.name));
	};

	static getCharacteristic = (hero: Hero, characteristic: Characteristic) => {
		let value = 0;

		if (hero.class) {
			const ch = hero.class.characteristics.find(ch => ch.characteristic === characteristic);
			if (ch) {
				value += ch.value;
			}
		}

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.CharacteristicBonus)
			.filter(f => f.data.characteristic === characteristic)
			.forEach(f => value += f.data.value);

		return value;
	};

	static getLanguages = (hero: Hero, sourcebooks: Sourcebook[]) => {
		const languageNames: string[] = [];

		// Collate from features
		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Language)
			.forEach(f => {
				languageNames.push(f.data.language);
			});
		HeroLogic.getFeatures(hero)
			.filter(f => f.feature.type === FeatureType.LanguageChoice)
			.forEach(f => {
				const feature = f.feature as FeatureLanguageChoice;
				const selected = Utils.copy(feature.data.selected);
				if (selected.length < feature.data.count) {
					selected.push(`I Speak Their Language (${f.source})`);
				}
				languageNames.push(...selected);
			});

		const allLanguages = sourcebooks.flatMap(sb => sb.languages);

		const languages: Language[] = [];
		Collections.distinct(languageNames, l => l)
			.forEach(name => {
				const language = allLanguages.find(l => l.name === name);
				if (language) {
					languages.push(language);
				} else {
					languages.push({ name: name, description: '', type: LanguageType.Custom, related: [] });
				}
			});

		return Collections.sort(languages, l => l.name);
	};

	static resolveSkills = (skillNames: string[], sourcebooks: Sourcebook[]) => {
		const skills: Skill[] = [];
		Collections.distinct(skillNames, s => s)
			.forEach(name => {
				const skill = SourcebookLogic.getSkill(name, sourcebooks);
				if (skill) {
					skills.push(skill);
				} else {
					skills.push({ name: name, description: '', list: SkillList.Custom });
				}
			});

		return Collections.sort(skills, s => s.name);
	};

	static getSkills = (hero: Hero, sourcebooks: Sourcebook[]) => {
		const skillNames: string[] = [];

		// Collate from features
		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.SkillChoice)
			.forEach(f => {
				skillNames.push(...f.data.selected);
			});

		// Skills which have been cancelled are lost
		const cancelled = HeroLogic.getCancelledSkillNames(hero);

		return HeroLogic.resolveSkills(skillNames.filter(name => !cancelled.includes(name)), sourcebooks);
	};

	static getCancelledSkillNames = (hero: Hero) => {
		const skillNames: string[] = [];

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.SkillCancelChoice)
			.forEach(f => {
				skillNames.push(...f.data.selected);
			});

		return Collections.distinct(skillNames, s => s);
	};

	static getCancelledSkills = (hero: Hero, sourcebooks: Sourcebook[]) => {
		return HeroLogic.resolveSkills(HeroLogic.getCancelledSkillNames(hero), sourcebooks);
	};

	static getConditionImmunities = (hero: Hero) => {
		const conditions: ConditionType[] = [];

		// Collate from features
		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.ConditionImmunity)
			.forEach(f => {
				f.data.conditions.forEach(c => {
					if (!conditions.includes(c)) {
						conditions.push(c);
					}
				});
			});

		return Collections.sort(conditions, c => c);
	};

	static getDamageModifiers = (hero: Hero) => {
		const features = HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.DamageModifier);
		return ModifierLogic.getDamageModifiers(features, hero);
	};

	static getRollModifiers = (hero: Hero) => {
		return HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.RollModifier);
	};

	static getRollModifiersForSkill = (hero: Hero, skill: Skill) => {
		return HeroLogic.getRollModifiers(hero)
			.filter(f => f.data.rollType === RollType.Test)
			.filter(f => f.data.skills.includes(skill.name) || f.data.skillLists.includes(skill.list));
	};

	// The edges and banes the hero has whenever this skill is used, to be marked beside the skill.
	// A modifier with a condition isn't counted: it might not apply to the test being made, and is listed with the roll modifiers
	static getSkillModifiers = (hero: Hero, skill: Skill) => {
		return HeroLogic.getRollModifiersForSkill(hero, skill)
			.filter(f => !f.data.condition)
			.map(f => f.data.modifier);
	};

	static getRollModifiersForTest = (hero: Hero, characteristics: Characteristic[]) => {
		return HeroLogic.getRollModifiers(hero)
			.filter(f => f.data.rollType === RollType.Test)
			.filter(f => (f.data.characteristics.length === 0)
				|| f.data.characteristics.some(ch => characteristics.includes(ch)));
	};

	// The edge or bane the hero has on every test made with this characteristic, once the edges and banes have cancelled each other.
	// A modifier that applies only with certain skills, or only in some situation, isn't counted: it might not apply to the test being made
	static getTestModifier = (hero: Hero, characteristic: Characteristic) => {
		const modifiers = HeroLogic.getRollModifiersForTest(hero, [ characteristic ])
			.filter(f => (f.data.skills.length === 0) && (f.data.skillLists.length === 0) && !f.data.condition)
			.map(f => f.data.modifier);

		return RollLogic.combineModifiers(modifiers);
	};

	static getRollModifiersForAbility = (hero: Hero, ability: Ability) => {
		const maneuverRollTypes: Record<string, RollType> = {
			'grab': RollType.Grab,
			'escape-grab': RollType.EscapeGrab,
			'knockback': RollType.Knockback
		};

		const maneuver = maneuverRollTypes[ability.id];
		return HeroLogic.getRollModifiers(hero)
			.filter(f => {
				switch (f.data.rollType) {
					case RollType.Ability:
						return true;
					case RollType.Strike:
						return ability.keywords.includes(AbilityKeyword.Strike);
					default:
						return f.data.rollType === maneuver;
				}
			});
	};

	static getRollModifiersForProject = (hero: Hero) => {
		return HeroLogic.getRollModifiers(hero)
			.filter(f => f.data.rollType === RollType.Project);
	};

	///////////////////////////////////////////////////////////////////////////

	static getStamina = (hero: Hero) => {
		let value = 0;

		// Add maximum from kits
		const kits = HeroLogic.getKits(hero);
		const v = Collections.max(kits.map(kit => kit.stamina), value => value) || 0;
		if (hero.class) {
			value += v * CreatureLogic.getEchelon(hero.class.level);
		}

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Bonus)
			.map(f => f.data)
			.filter(data => data.field === FeatureField.Stamina)
			.forEach(data => value += ModifierLogic.calculateModifierValue(data, hero));

		return value;
	};

	static getWindedThreshold = (hero: Hero) => {
		return Math.floor(HeroLogic.getStamina(hero) / 2);
	};

	static getDeadThreshold = (hero: Hero) => {
		return -HeroLogic.getWindedThreshold(hero);
	};

	// Changes the hero: damage comes off temporary Stamina first, and stops at the Stamina at which the hero dies
	static takeDamage = (hero: Hero, value: number) => {
		const damageToTemp = Math.min(value, hero.state.staminaTemp);
		const damage = hero.state.staminaDamage + value - damageToTemp;
		// A hero whose Stamina hasn't been worked out yet (one with no class, say) has no limit
		const maxDamage = HeroLogic.getStamina(hero) - HeroLogic.getDeadThreshold(hero);
		hero.state.staminaDamage = (maxDamage > 0) ? Math.min(damage, maxDamage) : damage;
		hero.state.staminaTemp -= damageToTemp;
	};

	static getRecoveryValue = (hero: Hero) => {
		let value = Math.floor(HeroLogic.getStamina(hero) / 3);

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Bonus)
			.map(f => f.data)
			.filter(data => data.field === FeatureField.RecoveryValue)
			.forEach(data => value += ModifierLogic.calculateModifierValue(data, hero));

		return value;
	};

	static getRecoveries = (hero: Hero) => {
		let value = 0;

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Bonus)
			.map(f => f.data)
			.filter(data => data.field === FeatureField.Recoveries)
			.forEach(data => value += ModifierLogic.calculateModifierValue(data, hero));

		return value;
	};

	static getSize = (hero: Hero) => {
		const featureSizes = HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Size)
			.map(f => f.data.size);
		if (featureSizes.length > 0) {
			const value = Collections.max(featureSizes.map(s => s.value), v => v);
			const mods = Collections.distinct(featureSizes.map(s => s.mod), m => m);
			return {
				value: value,
				mod: value === 1 ? mods[0] : ''
			} as Size;
		}

		const ancestrySizes = HeroLogic.getFormerAncestries(hero)
			.flatMap(a => a.features.filter(f => f.type === FeatureType.Size))
			.map(f => f.data.size);
		if (ancestrySizes.length > 0) {
			const value = Collections.max(ancestrySizes.map(s => s.value), v => v);
			const mods = Collections.distinct(ancestrySizes.map(s => s.mod), m => m);
			return {
				value: value,
				mod: value === 1 ? mods[0] : ''
			} as Size;
		}

		return {
			value: 1,
			mod: 'M'
		} as Size;
	};

	static getSpeed = (hero: Hero) => {
		const getValue = (hero: Hero) => {
			let value = 5;

			const features = HeroLogic.getFeatures(hero)
				.map(f => f.feature)
				.filter(f => f.type === FeatureType.Speed);
			if (features.length > 0) {
				const datas = features.map(f => f.data);
				value = Collections.max(datas.map(d => d.speed), v => v) || 0;
			}

			// Add maximum from kits
			const kits = HeroLogic.getKits(hero);
			value += Collections.max(kits.map(kit => kit.speed), value => value) || 0;

			HeroLogic.getFeatures(hero)
				.map(f => f.feature)
				.filter(f => f.type === FeatureType.Bonus)
				.map(f => f.data)
				.filter(data => data.field === FeatureField.Speed)
				.forEach(data => value += ModifierLogic.calculateModifierValue(data, hero));

			if (hero.state.conditions.some(c => [ ConditionType.Grabbed, ConditionType.Restrained ].includes(c.type))) {
				value = 0;
			}
			if (hero.state.conditions.some(c => [ ConditionType.Slowed ].includes(c.type))) {
				value = Math.min(value, 2);
			}

			return value;
		};

		const getModes = (hero: Hero) => {
			const modes = HeroLogic.getFeatures(hero)
				.map(f => f.feature)
				.filter(f => f.type === FeatureType.MovementMode)
				.map(f => f.data.mode);
			return Collections.sort(Collections.distinct(modes, m => m), m => m) || [];
		};

		return {
			value: getValue(hero),
			modes: getModes(hero)
		};
	};

	static getSpeedModified = (hero: Hero) => {
		if (hero.state.conditions.some(c => [ ConditionType.Grabbed, ConditionType.Restrained, ConditionType.Slowed ].includes(c.type))) {
			return true;
		}

		return false;
	};

	static getStability = (hero: Hero) => {
		let value = 0;

		// Add maximum from kits
		const kits = HeroLogic.getKits(hero);
		value += Collections.max(kits.map(kit => kit.stability), value => value) || 0;

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Bonus)
			.map(f => f.data)
			.filter(data => data.field === FeatureField.Stability)
			.forEach(data => value += ModifierLogic.calculateModifierValue(data, hero));

		return value;
	};

	static getDisengage = (hero: Hero) => {
		let value = 1;

		// Add maximum from kits
		const kits = HeroLogic.getKits(hero);
		value += Collections.max(kits.map(kit => kit.disengage), value => value) || 0;

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Bonus)
			.map(f => f.data)
			.filter(data => data.field === FeatureField.Disengage)
			.forEach(data => value += ModifierLogic.calculateModifierValue(data, hero));

		return value;
	};

	static getSaveThreshold = (hero: Hero) => {
		const values = [ 6 ];

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.SaveThreshold)
			.forEach(f => values.push(f.data.value));

		return Math.min(...values);
	};

	static getSaveBonus = (hero: Hero) => {
		let value = 0;

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Bonus)
			.map(f => f.data)
			.filter(data => data.field === FeatureField.Save)
			.forEach(data => value += ModifierLogic.calculateModifierValue(data, hero));

		return value;
	};

	static getPotencyResistances = (hero: Hero) => {
		const values = new Map<Characteristic, number>();

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.PotencyResistance)
			.map(f => f.data)
			.forEach(data => {
				const characteristics = data.characteristics.length > 0 ? data.characteristics : [ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ];
				characteristics.forEach(ch => values.set(ch, (values.get(ch) || 0) + data.value));
			});

		return values;
	};

	static getRolledDamageBonus = (hero: Hero) => {
		let value = 0;

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Bonus)
			.map(f => f.data)
			.filter(data => data.field === FeatureField.RolledDamage)
			.forEach(data => value += ModifierLogic.calculateModifierValue(data, hero));

		return value;
	};

	static getRenown = (hero: Hero) => {
		let value = hero.state.renown;

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Bonus)
			.map(f => f.data)
			.filter(data => data.field === FeatureField.Renown)
			.forEach(data => value += ModifierLogic.calculateModifierValue(data, hero));

		return value;
	};

	static getProjectPoints = (hero: Hero) => {
		let value = hero.state.projectPoints;

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Bonus)
			.map(f => f.data)
			.filter(data => data.field === FeatureField.ProjectPoints)
			.forEach(data => value += ModifierLogic.calculateModifierValue(data, hero));

		return value;
	};

	static getWealth = (hero: Hero) => {
		let value = hero.state.wealth;

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Bonus)
			.map(f => f.data)
			.filter(data => data.field === FeatureField.Wealth)
			.forEach(data => value += ModifierLogic.calculateModifierValue(data, hero));

		return value;
	};

	static getForcedMovementBonus = (hero: Hero, type: 'push' | 'pull' | 'slide') => {
		let value = 0;

		let field = FeatureField.ForcedMovementPush;
		switch (type) {
			case 'push':
				field = FeatureField.ForcedMovementPush;
				break;
			case 'pull':
				field = FeatureField.ForcedMovementPull;
				break;
			case 'slide':
				field = FeatureField.ForcedMovementSlide;
				break;
		}

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Bonus)
			.map(f => f.data)
			.filter(data => data.field === field)
			.forEach(data => value += ModifierLogic.calculateModifierValue(data, hero));

		return value;
	};

	///////////////////////////////////////////////////////////////////////////

	static getKitDamageBonusOptions = (hero: Hero) => {
		const kits: { id: string, name: string, type: 'melee' | 'ranged', tier1: number, tier2: number, tier3: number }[] = [];

		HeroLogic.getKits(hero)
			.forEach(kit => {
				if (kit.meleeDamage) {
					kits.push({
						id: kit.id,
						name: kit.name,
						type: 'melee',
						tier1: kit.meleeDamage.tier1,
						tier2: kit.meleeDamage.tier2,
						tier3: kit.meleeDamage.tier3
					});
				}
				if (kit.rangedDamage) {
					kits.push({
						id: kit.id,
						name: kit.name,
						type: 'ranged',
						tier1: kit.rangedDamage.tier1,
						tier2: kit.rangedDamage.tier2,
						tier3: kit.rangedDamage.tier3
					});
				}
			});

		const kitToString = (info: { id: string, name: string, type: 'melee' | 'ranged', tier1: number, tier2: number, tier3: number }) => {
			return `${info.type} ${info.tier1} ${info.tier2} ${info.tier3}`;
		};

		// Collate functionally identical kits together
		const uniqueKits = Collections
			.distinct(kits.map(kitToString), x => x)
			.map(str => {
				const toCombine = kits.filter(k => kitToString(k) === str);
				return {
					kitIDs: toCombine.map(k => k.id),
					name: toCombine.map(k => k.name).join(' / '),
					type: toCombine[0].type,
					tier1: toCombine[0].tier1,
					tier2: toCombine[0].tier2,
					tier3: toCombine[0].tier3
				};
			});

		return uniqueKits.filter(k => {
			return !uniqueKits
				.filter(k2 => k2.type === k.type)
				.some(k2 => (k.tier1 < k2.tier1) && (k.tier2 < k2.tier2) && (k.tier3 < k2.tier3));
		});
	};

	static hasSelectableKitDamageBonuses = (hero: Hero) => {
		return ([ 'melee', 'ranged' ] as const)
			.some(type => HeroLogic.getKitDamageBonusOptions(hero).filter(option => option.type === type).length > 1);
	};

	static getKitDamageBonus = (hero: Hero, type: 'melee' | 'ranged'): (KitDamageBonus & { name: string, type: 'melee' | 'ranged' }) | null => {
		const selectedKitID = type === 'melee' ?
			hero.selectedMeleeDamageBonus :
			hero.selectedRangedDamageBonus;
		const kits = HeroLogic.getKits(hero);
		const selectedKit = kits.find(kit => kit.id === selectedKitID) || kits.find(kit => {
			return type === 'melee' ? !!kit.meleeDamage : !!kit.rangedDamage;
		});
		const damage = selectedKit ? (type === 'melee' ? selectedKit.meleeDamage : selectedKit.rangedDamage) : null;

		return damage && selectedKit ?
			{
				...damage,
				name: selectedKit.name,
				type: type
			}
			: null;
	};

	static updateKitDamageBonusSelections = (hero: Hero) => {
		const options = HeroLogic.getKitDamageBonusOptions(hero);
		const getSelection = (type: 'melee' | 'ranged', currentKitID: string | null | undefined) => {
			const available = options.filter(option => option.type === type);
			const selected = available.find(option => option.kitIDs.includes(currentKitID || '')) || available[0];
			return selected?.kitIDs[0] || null;
		};

		hero.selectedMeleeDamageBonus = getSelection('melee', hero.selectedMeleeDamageBonus);
		hero.selectedRangedDamageBonus = getSelection('ranged', hero.selectedRangedDamageBonus);
	};

	static getBonusFromModifier = (hero: Hero, attrFn: (kit: Kit) => number): number => {
		const kits = HeroLogic.getKits(hero);
		const result = Collections.max(kits.map(attrFn), s => s) || 0;

		return result;
	};

	static getFeatureDamageBonuses = (hero: Hero, ability: Ability, distance: AbilityDistanceType | undefined) => {
		const array: { feature: string, value: number, type: DamageType }[] = [];

		const keywords = AbilityLogic.getKeywords(ability, hero);
		const heroLevel = hero.class?.level || 1;

		const applies = (f: FeatureAbilityDamage) => {
			if ((distance === AbilityDistanceType.Melee) && f.data.keywords.includes(AbilityKeyword.Ranged)) {
				return false;
			}

			if ((distance === AbilityDistanceType.Ranged) && f.data.keywords.includes(AbilityKeyword.Melee)) {
				return false;
			}

			return f.data.keywords.every(kw => keywords.includes(kw));
		};

		// An ability can benefit from only one weapon or implement at a time,
		// so damage bonuses from those items are handled separately, below
		const wielded = hero.state.inventory
			.filter(item => ItemLogic.isWeapon(item) || ItemLogic.isImplement(item))
			.map(item => ({
				item: item,
				features: FeatureLogic.getFeaturesFromItem(item, heroLevel, hero.state.tutorialMode).map(f => f.feature)
			}));
		const wieldedFeatureIDs = wielded.flatMap(w => w.features).map(f => f.id);

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => !wieldedFeatureIDs.includes(f.id))
			.filter(f => f.type === FeatureType.AbilityDamage)
			.filter(applies)
			.forEach(f => {
				const mod = ModifierLogic.calculateModifierValue(f.data, hero);
				array.push({
					feature: f.name,
					value: mod,
					type: f.data.damageType
				});
			});

		// A weapon's damage bonus only adds to ranged abilities if your kit has a ranged damage bonus
		const isRanged = distance ?
			(distance === AbilityDistanceType.Ranged)
			: (keywords.includes(AbilityKeyword.Ranged) && !keywords.includes(AbilityKeyword.Melee));
		const hasRangedKit = HeroLogic.getKits(hero).some(kit => !!kit.rangedDamage);

		const best = Collections.max(
			wielded
				.filter(w => !(ItemLogic.isWeapon(w.item) && isRanged && !hasRangedKit))
				.map(w => w.features
					.filter(f => f.type === FeatureType.AbilityDamage)
					.filter(applies)
					.map(f => ({
						feature: f.name || w.item.name,
						value: ModifierLogic.calculateModifierValue(f.data, hero),
						type: f.data.damageType
					}))
				),
			bonuses => Collections.sum(bonuses, b => b.value)
		);
		if (best) {
			array.push(...best);
		}

		hero.abilityCustomizations
			.filter(ac => ac.abilityID === ability.id)
			.filter(ac => ac.damageBonus !== 0)
			.forEach(ac => {
				array.push({
					feature: 'Customization',
					value: ac.damageBonus,
					type: DamageType.Damage
				});
			});

		return array;
	};

	static getDistanceBonus = (hero: Hero, ability: Ability) => {
		let value = 0;

		const keywords = AbilityLogic.getKeywords(ability, hero);

		const kitBonuses: number[] = [];
		if (keywords.includes(AbilityKeyword.Melee) && keywords.includes(AbilityKeyword.Weapon)) {
			// Add melee distance bonus from kits
			kitBonuses.push(...HeroLogic.getKits(hero).map(kit => kit.meleeDistance));
		}
		if (keywords.includes(AbilityKeyword.Ranged) && keywords.includes(AbilityKeyword.Weapon)) {
			// Add ranged distance bonus from kits
			kitBonuses.push(...HeroLogic.getKits(hero).map(kit => kit.rangedDistance));
		}
		value += Collections.max(kitBonuses, x => x) || 0;

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.AbilityDistance)
			.filter(f => f.data.keywords.every(kw => keywords.includes(kw)))
			.forEach(f => {
				const mod = ModifierLogic.calculateModifierValue(f.data, hero);
				value += mod;
			});

		hero.abilityCustomizations
			.filter(ac => ac.abilityID === ability.id)
			.forEach(ac => value += ac.distanceBonus);

		return value;
	};

	static getThresholdFeatures = (hero: Hero, features: Feature[]) => {
		const heroLevel = hero.class?.level || 1;
		const found = new Map<string, { feature: Feature, requirement: string }>();

		let queue: { feature: Feature, requirement: string }[] = features.map(f => ({ feature: f, requirement: '' }));
		while (queue.length > 0) {
			const next: { feature: Feature, requirement: string }[] = [];

			queue.forEach(entry => {
				const threshold = entry.feature;
				if (threshold.type !== FeatureType.HeroicResourceThreshold) {
					return;
				}

				if (heroLevel < threshold.data.level) {
					return;
				}

				const requirement = FeatureLogic.getThresholdRequirement(threshold.data);

				FeatureLogic.simplifyFeatures([ { feature: threshold.data.feature, source: '', level: undefined } ], heroLevel, hero.state.tutorialMode)
					.map(f => f.feature)
					.filter(f => !found.has(f.id))
					.forEach(f => {
						const unlocked = { feature: f, requirement: requirement };
						found.set(f.id, unlocked);
						next.push(unlocked);
					});
			});

			queue = next;
		}

		return [ ...found.values() ];
	};

	static getThresholdRequirements = (hero: Hero) => {
		const features = HeroLogic.getFeatures(hero, false).map(f => f.feature);

		return new Map(HeroLogic.getThresholdFeatures(hero, features).map(t => [ t.feature.id, t.requirement ]));
	};

	static getAllSurgeGains = (hero: Hero) => {
		const features = HeroLogic.getFeatures(hero, false).map(f => f.feature);

		const unlocked = HeroLogic.getThresholdFeatures(hero, features).map(t => t.feature);

		return Collections.distinct([ ...features, ...unlocked ], f => f.id)
			.filter(f => f.type === FeatureType.SurgeGain);
	};

	static getAllResourceGains = (hero: Hero): ResourceGain[] => {
		const features = HeroLogic.getFeatures(hero, false).map(f => f.feature);

		const unlocked = HeroLogic.getThresholdFeatures(hero, features).map(t => t.feature);

		const all = Collections.distinct([ ...features, ...unlocked ], f => f.id);

		return [
			...all.filter(f => f.type === FeatureType.HeroicResource).flatMap(f => f.data.gains),
			...all.filter(f => f.type === FeatureType.HeroicResourceGain).map(f => f.data),
			...all.filter(f => f.type === FeatureType.SurgeGain).map(f => f.data),
			...all.filter(f => f.type === FeatureType.Domain).flatMap(f => f.data.selected).flatMap(d => d.resourceGains)
		];
	};

	static resetGains = (hero: Hero, frequency?: ResourceGainFrequency) => {
		HeroLogic.getAllResourceGains(hero)
			.filter(g => !frequency || (g.frequency === frequency))
			.forEach(g => g.used = false);
	};

	static getSurgeGainTags = (gains: { tag: string, replacesTags: string[] }[], tag: string) => {
		return new Set<string>([
			tag,
			...gains.filter(g => g.tag === tag).flatMap(g => g.replacesTags),
			...gains.filter(g => g.replacesTags.includes(tag)).map(g => g.tag)
		]);
	};

	static getSurgeGains = (hero: Hero) => {
		const gains = HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.SurgeGain);

		const replacedTags = gains.flatMap(f => f.data.replacesTags);

		return Collections.distinct(gains.filter(f => !replacedTags.includes(f.data.tag)), f => f.data.tag);
	};

	static getHeroicResources = (hero: Hero) => {
		const features = HeroLogic.getFeatures(hero).map(f => f.feature);
		const resourceFeatures = features.filter(f => f.type === FeatureType.HeroicResource);
		const thresholdFeatures = features.filter(f => f.type === FeatureType.HeroicResourceThreshold);

		// A threshold that doesn't name a resource keys off the hero's heroic resource
		const defaultResourceName = resourceFeatures.find(f => f.data.type === 'heroic')?.name;

		return resourceFeatures
			.map(f => {
				let gains = [];
				switch (f.data.type) {
					case 'heroic': {
						// Resource gain features don't name a resource, so they key off the hero's heroic resource
						const gainsFromFeatures = f.name === defaultResourceName ?
							features
								.filter(g => g.type === FeatureType.HeroicResourceGain)
								.map(g => g.data)
							: [];

						const gainsFromDomains = HeroLogic.getDomains(hero)
							.flatMap(d => d.resourceGains)
							.filter(g => g.resource === f.name);

						const replacedTags = gainsFromFeatures.flatMap(g => g.replacesTags);

						gains = [
							...f.data.gains,
							...gainsFromFeatures,
							...gainsFromDomains
						].filter(g => !replacedTags.includes(g.tag));
						break;
					}
					case 'epic': {
						gains = f.data.gains;
						break;
					}
				}

				const thresholds = thresholdFeatures
					.filter(t => (t.data.resource || defaultResourceName) === f.name)
					.map(t => t.data)
					.sort((a, b) => a.value - b.value);

				return {
					id: f.id,
					name: f.name,
					type: f.data.type,
					gains: gains,
					thresholds: thresholds,
					details: f.data.details,
					canBeNegative: f.data.canBeNegative,
					value: f.data.value
				};
			});
	};

	///////////////////////////////////////////////////////////////////////////

	static getProficiencies = (hero: Hero) => {
		return [
			...HeroLogic.getArmorProficiencies(hero),
			...HeroLogic.getWeaponProficiencies(hero)
		];
	};

	static getArmorProficiencies = (hero: Hero) => {
		return Collections.distinct([
			...HeroLogic.getKits(hero).flatMap(k => k.armor),
			...HeroLogic.getFeatures(hero).map(f => f.feature).filter(f => f.type === FeatureType.Proficiency).flatMap(f => f.data.armor)
		], x => x);
	};

	static getWeaponProficiencies = (hero: Hero) => {
		return Collections.distinct([
			...HeroLogic.getKits(hero).flatMap(k => k.weapon),
			...HeroLogic.getFeatures(hero).map(f => f.feature).filter(f => f.type === FeatureType.Proficiency).flatMap(f => f.data.weapons)
		], x => x);
	};

	static canUseItem = (hero: Hero, item: Item) => {
		switch (item.type) {
			case ItemType.LeveledArmor: {
				const profs = HeroLogic.getArmorProficiencies(hero);
				return profs.some(a => item.keywords.includes(a));
			}
			case ItemType.LeveledWeapon: {
				const profs = HeroLogic.getWeaponProficiencies(hero);
				return profs.some(w => item.keywords.includes(w));
			}
		}

		return true;
	};

	/**
	 * Works out a class's primary characteristics when they were never recorded, as with heroes made from a pregen.
	 * A class with one option can only have that one; otherwise the hero's values have to single out exactly one
	 * option (every characteristic in it at 2 or more), or the choice is left to the player.
	 */
	static inferPrimaryCharacteristics = (heroClass: HeroClass): Characteristic[] => {
		if (heroClass.primaryCharacteristics.length > 0) {
			return heroClass.primaryCharacteristics;
		}

		const options = heroClass.primaryCharacteristicsOptions;
		if (options.length === 1) {
			return [ ...options[0] ];
		}

		const getValue = (ch: Characteristic) => heroClass.characteristics.find(c => c.characteristic === ch)?.value ?? 0;
		const matches = options.filter(option => option.every(ch => getValue(ch) >= 2));
		return matches.length === 1 ? [ ...matches[0] ] : [];
	};

	static getCharacteristicArrays = (primaryCount: number) => {
		if (primaryCount === 2) {
			return [
				[ 2, -1, -1 ],
				[ 1, 0, 0 ],
				[ 1, 1, -1 ]
			];
		}

		if (primaryCount === 1) {
			return [
				[ 2, 2, -1, -1 ],
				[ 2, 1, 1, -1 ],
				[ 2, 1, 0, 0 ],
				[ 1, 1, 1, 0 ]
			];
		}

		return [];
	};

	static calculateCharacteristicArrays = (array: number[], primary: Characteristic[]) => {
		const all = [ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ];
		const others = all.filter(c => !primary.includes(c));

		return Collections.distinct(Collections.getPermutations(array), item => item.join(', ')).map(arr => {
			return all.map(ch => {
				let value;
				if (primary.includes(ch)) {
					value = 2;
				} else {
					const index = others.indexOf(ch);
					value = arr[index];
				}
				return {
					characteristic: ch,
					value: value
				};
			});
		});
	};

	static getPotency = (hero: Hero, strength: 'weak' | 'average' | 'strong') => {
		const value = Math.max(
			HeroLogic.getCharacteristic(hero, Characteristic.Might),
			HeroLogic.getCharacteristic(hero, Characteristic.Agility),
			HeroLogic.getCharacteristic(hero, Characteristic.Reason),
			HeroLogic.getCharacteristic(hero, Characteristic.Intuition),
			HeroLogic.getCharacteristic(hero, Characteristic.Presence)
		);

		switch (strength) {
			case 'weak':
				return value - 2;
			case 'average':
				return value - 1;
			case 'strong':
				return value;
		}
	};

	static calculateSurgeDamage = (hero: Hero) => {
		return hero.class && (hero.class.characteristics.length > 0) ?
			Math.max(...hero.class.characteristics.map(c => this.getCharacteristic(hero, c.characteristic)))
			: 0;
	};

	static getCombatState = (hero: Hero) => {
		const maxStamina = HeroLogic.getStamina(hero);
		if (maxStamina > 0) {
			const winded = HeroLogic.getWindedThreshold(hero);
			const dead = HeroLogic.getDeadThreshold(hero);
			const currentStamina = maxStamina - hero.state.staminaDamage;

			if (currentStamina <= dead) {
				return 'dead';
			}

			if (currentStamina <= 0) {
				return 'dying';
			}

			if (currentStamina <= winded) {
				return 'winded';
			}

			if (currentStamina < maxStamina) {
				return 'injured';
			}
		}

		return 'healthy';
	};

	static getMinXP = (level: number, options: Options) => {
		return Math.max(0, (level - 1) * options.xpPerLevel);
	};

	static canLevelUp = (hero: Hero, options: Options) => {
		if (!hero.class) {
			return false;
		}

		const maxLevel = Math.max(
			...hero.class.featuresByLevel.flatMap(lvl => lvl.level),
			...hero.class.subclasses.flatMap(sc => sc.featuresByLevel).flatMap(lvl => lvl.level)
		);
		if (hero.class.level >= maxLevel) {
			return false;
		}

		return hero.state.xp >= HeroLogic.getMinXP(hero.class.level + 1, options);
	};

	static setLevel = (hero: Hero, options: Options, level: number) => {
		if (hero.class) {
			hero.class.level = level;
			hero.state.xp = Math.max(hero.state.xp, HeroLogic.getMinXP(level, options));
		}

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Companion)
			.forEach(f => {
				if (f.data.selected && f.data.selected.retainer) {
					f.data.selected.retainer.level = Math.max(f.data.selected.level, f.data.selected.retainer.level, level);
				}
			});

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Retainer)
			.forEach(f => {
				if (f.data.selected && f.data.selected.retainer) {
					f.data.selected.retainer.level = Math.max(f.data.selected.level, f.data.selected.retainer.level, level);
				}
			});

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.Summon)
			.forEach(f => {
				f.data.summons.forEach(s => s.info.level = level);
			});

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.SummonChoice)
			.forEach(f => {
				f.data.options.forEach(o => o.info.level = level);
				f.data.selected.forEach(s => s.info.level = level);
			});
	};

	static takeRespite = (hero: Hero) => {
		hero.state.staminaDamage = 0;
		hero.state.staminaTemp = 0;
		hero.state.recoveriesUsed = 0;
		hero.state.surges = 0;
		hero.state.xp += hero.state.victories;
		hero.state.victories = 0;
		hero.state.conditions = [];
		hero.state.hidden = false;
		hero.state.encounterState = 'ready';
		hero.state.defeated = false;

		HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.HeroicResource)
			.filter(f => f.data.type === 'heroic')
			.forEach(f => f.data.value = 0);
	};

	static startEncounter = (hero: Hero) => {
		HeroLogic.getFeatures(hero, false)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.HeroicResource)
			.filter(f => f.data.type === 'heroic')
			.forEach(f => f.data.value = f.name === 'Rampage' ? 0 : hero.state.victories);

		HeroLogic.resetGains(hero);
	};

	static endEncounter = (hero: Hero) => {
		HeroLogic.getFeatures(hero, false)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.HeroicResource)
			.filter(f => f.data.type === 'heroic')
			.forEach(f => f.data.value = 0);

		HeroLogic.resetGains(hero);

		hero.state.victories += 1;
		hero.state.surges = 0;
	};

	///////////////////////////////////////////////////////////////////////////

	static createRandomHero = (sourcebooks: Sourcebook[]) => {
		const hero = FactoryLogic.createHero();
		hero.name = NameGenerator.generateName();
		hero.sourcebookIDs = sourcebooks.map(sb => sb.id);
		// Everything taken from the sourcebooks is copied, because the choices below are written into it
		hero.ancestry = Utils.copy(Collections.draw(SourcebookLogic.getAncestries(sourcebooks)));
		hero.culture = Utils.copy(Collections.draw(SourcebookLogic.getCultures(sourcebooks, true)));
		hero.career = Utils.copy(Collections.draw(SourcebookLogic.getCareers(sourcebooks)));
		hero.class = Utils.copy(Collections.draw(SourcebookLogic.getClasses(sourcebooks)));

		hero.class.primaryCharacteristics = Collections.draw(hero.class.primaryCharacteristicsOptions);
		const array = Collections.draw(HeroLogic.getCharacteristicArrays(hero.class.primaryCharacteristics.length));
		hero.class.characteristics = Collections.draw(HeroLogic.calculateCharacteristicArrays(array, hero.class.primaryCharacteristics));

		while (hero.class.subclasses.filter(sc => sc.selected).length < hero.class.subclassCount) {
			const options = hero.class.subclasses.filter(sc => !sc.selected);
			Collections.draw(options).selected = true;
		}

		const choices = HeroLogic.getFeatures(hero)
			.map(f => f.feature)
			.filter(feature => FeatureLogic.isChoice(feature));

		[
			// Skills can only be cancelled once they've all been chosen
			...choices.filter(f => f.type !== FeatureType.SkillCancelChoice),
			...choices.filter(f => f.type === FeatureType.SkillCancelChoice)
		]
			.forEach(feature => {
				switch (feature.type) {
					case FeatureType.AncestryChoice: {
						const options = SourcebookLogic.getAncestries(sourcebooks);
						feature.data.selected = Utils.copy(Collections.draw(options));
						break;
					}
					case FeatureType.AncestryFeatureChoice: {
						const ancestries: Ancestry[] = [];
						if (feature.data.source.current) {
							if (hero.ancestry) {
								ancestries.push(hero.ancestry);
							}
						}
						if (feature.data.source.former) {
							ancestries.push(...HeroLogic.getFormerAncestries(hero));
						}
						const options = ancestries
							.flatMap(a => a.features)
							.filter(f => f.type === FeatureType.Choice)
							.flatMap(f => f.data.options)
							.filter(opt => feature.data.value === opt.value)
							.filter(opt => opt.feature.type !== FeatureType.AncestryFeatureChoice)
							.map(opt => opt.feature);
						feature.data.selected = Collections.draw(options);
						break;
					}
					case FeatureType.Choice: {
						let remaining = feature.data.count === 'ancestry' ? HeroLogic.getAncestryPoints(hero) : feature.data.count;
						while (feature.data.options.some(o => o.value <= remaining)) {
							const currentIDs = feature.data.selected.map(f => f.id);
							const options = feature.data.options
								.filter(o => !currentIDs.includes(o.feature.id))
								.filter(o => o.value <= remaining);
							if (options.length === 0) {
								break;
							}
							const selected = Collections.draw(options);
							feature.data.selected.push(selected.feature);
							remaining -= selected.value;
						}
						break;
					}
					case FeatureType.ClassAbility: {
						// The same options the hero builder offers for this feature
						let heroClass = hero.class;
						if (feature.data.classID) {
							heroClass = SourcebookLogic.getClasses(sourcebooks).find(c => c.id === feature.data.classID) || null;
						}
						if (heroClass) {
							const allOptions = SourcebookLogic.getClassAbilityOptions(heroClass, feature.data);
							while (feature.data.selectedIDs.length < feature.data.count) {
								const currentIDs = [ ...HeroLogic.getAbilities(hero, sourcebooks, []).map(a => a.ability.id), ...feature.data.selectedIDs ];
								const options = allOptions.filter(a => !currentIDs.includes(a.id));
								if (options.length === 0) {
									break;
								}
								const selected = Collections.draw(options);
								feature.data.selectedIDs.push(selected.id);
							}
						}
						break;
					}
					case FeatureType.Companion: {
						const options = SourcebookLogic
							.getMonsterGroups(sourcebooks)
							.flatMap(mg => mg.monsters);
						feature.data.selected = Collections.draw(Utils.copy(options));
						break;
					}
					case FeatureType.Retainer: {
						const options = SourcebookLogic
							.getMonsterGroups(sourcebooks)
							.flatMap(mg => mg.monsters)
							.filter(m => m.role.organization === MonsterOrganizationType.Retainer);
						feature.data.selected = Collections.draw(Utils.copy(options));
						break;
					}
					case FeatureType.Domain: {
						while (feature.data.selected.length < feature.data.count) {
							const currentIDs = HeroLogic.getDomains(hero).map(d => d.id);
							const options = SourcebookLogic
								.getDomains(sourcebooks)
								.filter(a => !currentIDs.includes(a.id));
							if (options.length === 0) {
								break;
							}
							feature.data.selected.push(Utils.copy(Collections.draw(options)));
						}
						break;
					}
					case FeatureType.DomainFeature: {
						while (feature.data.selected.length < feature.data.count) {
							const currentIDs = HeroLogic.getFeatures(hero).map(f => f.feature.id);
							const options = HeroLogic.getDomains(hero)
								.flatMap(d => d.featuresByLevel)
								.filter(lvl => lvl.level === feature.data.level)
								.flatMap(lvl => lvl.features)
								.filter(f => !currentIDs.includes(f.id));
							if (options.length === 0) {
								break;
							}
							feature.data.selected.push(Collections.draw(options));
						}
						break;
					}
					case FeatureType.ItemChoice: {
						while (feature.data.selected.length < feature.data.count) {
							const currentIDs = feature.data.selected.map(d => d.id);
							const options = SourcebookLogic
								.getItems(sourcebooks)
								.filter(i => !currentIDs.includes(i.id))
								.filter(i => (feature.data.types.length === 0) || feature.data.types.includes(i.type));
							if (options.length === 0) {
								break;
							}
							feature.data.selected.push(Utils.copy(Collections.draw(options)));
						}
						break;
					}
					case FeatureType.Kit: {
						while (feature.data.selected.length < feature.data.count) {
							const currentIDs = HeroLogic.getKits(hero).map(k => k.id);
							const options = SourcebookLogic
								.getKits(sourcebooks)
								.filter(k => !currentIDs.includes(k.id))
								.filter(k => (feature.data.types.length === 0) || feature.data.types.includes(k.type));
							if (options.length === 0) {
								break;
							}
							feature.data.selected.push(Utils.copy(Collections.draw(options)));
						}
						break;
					}
					case FeatureType.LanguageChoice: {
						while (feature.data.selected.length < feature.data.count) {
							const current = HeroLogic.getLanguages(hero, sourcebooks).map(l => l.name);
							const options = SourcebookLogic
								.getLanguages(sourcebooks)
								.filter(l => !current.includes(l.name));
							if (options.length === 0) {
								break;
							}
							feature.data.selected.push(Collections.draw(options).name);
						}
						break;
					}
					case FeatureType.Perk: {
						while (feature.data.selected.length < feature.data.count) {
							const currentIDs = HeroLogic.getPerks(hero).map(p => p.id);
							const options = SourcebookLogic
								.getPerks(sourcebooks)
								.filter(p => !currentIDs.includes(p.id))
								.filter(p => (feature.data.lists.length === 0) || feature.data.lists.includes(p.list));
							if (options.length === 0) {
								break;
							}
							feature.data.selected.push(Utils.copy(Collections.draw(options)));
						}
						break;
					}
					case FeatureType.SkillCancelChoice: {
						while (feature.data.selected.length < feature.data.count) {
							const allOptions = feature.data.knownSkillsOnly ?
								HeroLogic.getSkills(hero, sourcebooks).map(s => s.name)
								:
								SourcebookLogic.getSkills(sourcebooks).map(s => s.name);
							const options = allOptions
								.filter(s => !feature.data.selected.includes(s));
							if (options.length === 0) {
								break;
							}
							feature.data.selected.push(Collections.draw(options));
						}
						break;
					}
					case FeatureType.SkillChoice: {
						while (feature.data.selected.length < feature.data.count) {
							const current = [
								...HeroLogic.getSkills(hero, sourcebooks).map(s => s.name),
								...HeroLogic.getCancelledSkillNames(hero)
							];
							const allOptions = [ ...feature.data.options ];
							feature.data.listOptions.forEach(list => {
								SourcebookLogic
									.getSkills(sourcebooks)
									.filter(s => s.list === list)
									.map(s => s.name)
									.forEach(s => allOptions.push(s));
							});
							const options = allOptions
								.filter(s => !current.includes(s));
							if (options.length === 0) {
								break;
							}
							feature.data.selected.push(Collections.draw(options));
						}
						break;
					}
					case FeatureType.TaggedFeatureChoice: {
						while (feature.data.selected.length < feature.data.count) {
							const taggedFeatures = HeroLogic.getFeatures(hero)
								.map(f => f.feature)
								.filter(f => f.type === FeatureType.TaggedFeature)
								.filter(f => f.data.tag === feature.data.tag);
							const currentIDs = HeroLogic.getFeatures(hero)
								.map(f => f.feature)
								.filter(f => f.type === FeatureType.TaggedFeatureChoice)
								.flatMap(f => f.data.selected)
								.map(f => f.id);
							const options = taggedFeatures
								.filter(t => !currentIDs.includes(t.id));
							if (options.length === 0) {
								break;
							}
							feature.data.selected.push(Collections.draw(options));
						}
						break;
					}
					case FeatureType.TitleChoice: {
						while (feature.data.selected.length < feature.data.count) {
							const currentIDs = HeroLogic.getTitles(hero).map(t => t.id);
							const options = SourcebookLogic
								.getTitles(sourcebooks)
								.filter(t => !currentIDs.includes(t.id))
								.filter(t => feature.data.echelon === t.echelon);
							if (options.length === 0) {
								break;
							}
							feature.data.selected.push(Utils.copy(Collections.draw(options)));
						}
						break;
					}
				};
			});

		// Choose career inciting incident
		hero.career.incitingIncidents.selected = Utils.copy(Collections.draw(hero.career.incitingIncidents.options));

		return hero;
	};

	static createOverview = (hero: Hero) => {
		const background: string[] = [];
		if (hero.culture && (hero.culture.id !== CultureData.bespoke.id)) {
			background.push(hero.culture.name);
		}
		if (hero.career) {
			background.push(hero.career.name);

			if (hero.career.incitingIncidents.selected) {
				background.push(hero.career.incitingIncidents.selected.name);
			}
		}

		const overview: HeroOverview = {
			id: hero.id,
			name: hero.name,
			ancestry: hero.ancestry ? hero.ancestry.name : null,
			background: background.length > 0 ? background.join(', ') : null,
			class: hero.class ? `${hero.class.name} (${[ `Level ${hero.class.level}`, ...HeroLogic.getClassSpecialization(hero) ].join(' ')})` : null,
			complication: hero.complication ? hero.complication.name : null,
			picture: hero.picture,
			folder: hero.folder,
			isActive: hero.isActive
		};

		return overview;
	};
}
