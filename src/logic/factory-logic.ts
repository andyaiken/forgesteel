import { Ability, AbilityDistance, AbilitySectionField, AbilitySectionPackage, AbilitySectionRoll, AbilitySectionText, AbilityType } from '@/models/ability';
import { Encounter, EncounterGroup, EncounterObjective } from '@/models/encounter';
import { Kit, KitDamageBonus } from '@/models/kit';
import { MapFog, MapFurniture, MapFurnitureKind, MapLight, MapMini, MapSticker, MapStickerKind, MapTile, MapWall, MapZone, TacticalMap } from '@/models/tactical-map';
import { MonsterFilter, TerrainFilter } from '@/models/filter';
import { Montage, MontageChallenge, MontageSection } from '@/models/montage';
import { Project, ProjectProgress } from '@/models/project';
import { RegionMap, RegionMapPin } from '@/models/region-map';
import { Terrain, TerrainRole } from '@/models/terrain';
import { AbilityKeyword } from '@/enums/ability-keyword';
import { Adventure } from '@/models/adventure';
import { Ancestry } from '@/models/ancestry';
import { AttitudeType } from '@/enums/attitude-type';
import { Campaign } from '@/models/campaign';
import { CaptainBonus } from '@/models/captain-bonus';
import { CaptainBonusType } from '@/enums/captain-bonus-type';
import { Career } from '@/models/career';
import { Characteristic } from '@/enums/characteristic';
import { Complication } from '@/models/complication';
import { ConnectionSettings } from '@/models/connection-settings';
import { Culture } from '@/models/culture';
import { CultureType } from '@/enums/culture-type';
import { DamageType } from '@/enums/damage-type';
import { Domain } from '@/models/domain';
import { Element } from '@/models/element';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { EncounterSlot } from '@/models/encounter';
import { Extension } from '@/models/extension';
import { FactionType } from '@/enums/faction-type';
import { FactoryAbilityTypeLogic } from '@/logic/factory-ability-type-logic';
import { FactoryDamageModifierLogic } from '@/logic/factory-damage-modifier-logic';
import { FactoryDistanceLogic } from '@/logic/factory-distance-logic';
import { FactoryFeatureLogic } from '@/logic/factory-feature-logic';
import { Feature } from '@/models/feature';
import { FeatureField } from '@/enums/feature-field';
import { FeatureType } from '@/enums/feature-type';
import { Follower } from '@/models/follower';
import { FollowerType } from '@/enums/follower-type';
import { Hero } from '@/models/hero';
import { HeroClass } from '@/models/class';
import { HeroState } from '@/models/hero-state';
import { Imbuement } from '@/models/imbuement';
import { Item } from '@/models/item';
import { ItemType } from '@/enums/item-type';
import { KitArmor } from '@/enums/kit-armor';
import { KitWeapon } from '@/enums/kit-weapon';
import { LanguageType } from '@/enums/language-type';
import { Monster } from '@/models/monster';
import { MonsterGroup } from '@/models/monster-group';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { MonsterRole } from '@/models/monster-role';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { MonsterState } from '@/models/monster-state';
import { Negotiation } from '@/models/negotiation';
import { Options } from '@/models/options';
import { PanelWidth } from '@/enums/panel-width';
import { Perk } from '@/models/perk';
import { PerkList } from '@/enums/perk-list';
import { Plot } from '@/models/plot';
import { PowerRoll } from '@/models/power-roll';
import { Pregen } from '@/models/pregen';
import { ResourceGainFrequency } from '@/enums/resource-gain-frequency';
import { RetainerLogic } from '@/logic/retainer-logic';
import { Session } from '@/models/session';
import { SheetPageSize } from '@/enums/sheet-page-size';
import { Size } from '@/models/size';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookType } from '@/enums/sourcebook-type';
import { Speed } from '@/models/speed';
import { SubClass } from '@/models/subclass';
import { Summon } from '@/models/summon';
import { TerrainCategory } from '@/enums/terrain-category';
import { TerrainRoleType } from '@/enums/terrain-role-type';
import { Title } from '@/models/title';
import { TutorialMode } from '@/enums/tutorial-mode';
import { Utils } from '@/utils/utils';

export class FactoryLogic {
	static createElement = (name?: string, description?: string): Element => {
		return {
			id: Utils.guid(),
			name: name || '',
			description: description || ''
		};
	};

	static createHero = (): Hero => {
		return {
			id: Utils.guid(),
			name: '',
			picture: null,
			folder: '',
			sourcebookIDs: [],
			extensionIDs: [],
			ancestry: null,
			culture: null,
			class: null,
			career: null,
			complication: null,
			features: [
				FactoryLogic.feature.createLanguageChoice({
					id: 'default-language',
					name: 'Default Language',
					allowedTypes: [ LanguageType.Common ]
				})
			],
			state: FactoryLogic.createHeroState(),
			abilityCustomizations: [],
			selectedMeleeDamageBonus: null,
			selectedRangedDamageBonus: null,
			isActive: true
		};
	};

	static createHeroState = (): HeroState => {
		return {
			tutorialMode: TutorialMode.Complete,
			staminaDamage: 0,
			staminaTemp: 0,
			recoveriesUsed: 0,
			surges: 0,
			victories: 0,
			xp: 0,
			renown: 0,
			wealth: 1,
			projectPoints: 0,
			conditions: [],
			inventory: [],
			projects: [],
			titles: [],
			controlledSlots: [],
			notes: '',
			inventoryText: '',
			encounterState: 'ready',
			hidden: false,
			defeated: false
		};
	};

	static createPregen = (): Pregen => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			sourcebookIDs: [],
			ancestryID: null,
			cultureID: null,
			careerID: null,
			classID: null,
			complicationID: null,
			incitingIncidentID: null,
			level: 1,
			characteristics: [],
			selectedSubclassIDs: [],
			featureSelections: []
		};
	};

	static createSourcebook = (): Sourcebook => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			type: SourcebookType.Homebrew,
			adventures: [],
			ancestries: [],
			careers: [],
			classes: [],
			complications: [],
			cultures: [],
			domains: [],
			encounters: [],
			extensions: [],
			imbuements: [],
			items: [],
			kits: [],
			monsterGroups: [],
			montages: [],
			negotiations: [],
			perks: [],
			projects: [],
			regionMaps: [],
			subclasses: [],
			tacticalMaps: [],
			terrain: [],
			titles: [],
			skills: [],
			languages: []
		};
	};

	static createSession = (): Session => {
		return {
			counters: [],
			encounters: [],
			montages: [],
			negotiations: [],
			tacticalMaps: [],
			regionMaps: [],
			table: [],
			heroTokens: 0,
			playerViewID: null,
			campaigns: []
		};
	};

	static createCampaign = (party: string, sourcebookIDs: string[]): Campaign => {
		return {
			id: Utils.guid(),
			name: '',
			party: party,
			sourcebookIDs: sourcebookIDs,
			heroLevel: 1
		};
	};

	static createAncestry = (): Ancestry => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			features: [
				FactoryLogic.feature.createChoice({
					id: Utils.guid(),
					name: 'Purchased Traits',
					options: [],
					count: 'ancestry'
				})
			],
			ancestryPoints: 3
		};
	};

	static createCulture = (name: string, description: string, type: CultureType, environment?: Feature, organization?: Feature, upbringing?: Feature, language?: string): Culture => {
		const id = name ? `culture-${name.replace(' ', '-').toLowerCase()}` : Utils.guid();

		return {
			id: id,
			name: name,
			description: description,
			type: type,
			language: FactoryLogic.feature.createLanguageChoice({
				id: `${id}-language`,
				selected: language ? [ language ] : []
			}),
			environment: environment || null,
			organization: organization || null,
			upbringing: upbringing || null
		};
	};

	static createCareer = (): Career => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			features: [],
			incitingIncidents: {
				options: [],
				selected: null
			}
		};
	};

	static createClass = (): HeroClass => {
		const hc: HeroClass = {
			id: Utils.guid(),
			name: '',
			description: '',
			type: 'standard',
			subclassName: '',
			subclassCount: 1,
			primaryCharacteristicsOptions: [],
			primaryCharacteristics: [],
			featuresByLevel: [ 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 ].map(n => ({ level: n, features: [] })),
			abilities: [],
			subclasses: [],
			level: 1,
			characteristics: []
		};

		hc.featuresByLevel
			.filter(lvl => lvl.level === 1)
			.forEach(lvl => {
				lvl.features.push(FactoryLogic.feature.createBonus({
					id: Utils.guid(),
					field: FeatureField.Stamina,
					value: 18,
					valuePerLevel: 9
				}));
				lvl.features.push(FactoryLogic.feature.createBonus({
					id: Utils.guid(),
					field: FeatureField.Recoveries,
					value: 8
				}));
				lvl.features.push(FactoryLogic.feature.createHeroicResource({
					id: Utils.guid(),
					name: 'Heroic Resource',
					gains: [
						{
							tag: 'start',
							trigger: 'Start of your turn',
							value: '2',
							frequency: ResourceGainFrequency.OncePerRound,
							used: false
						}
					]
				}));
			});

		return hc;
	};

	static createSubclass = (): SubClass => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			classID: '',
			featuresByLevel: [ 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 ].map(n => ({ level: n, features: [], optionalFeatures: [] })),
			abilities: [],
			selected: false
		};
	};

	static createComplication = (): Complication => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			features: []
		};
	};

	static createDomain = (): Domain => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			featuresByLevel: [ 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 ].map(n => ({ level: n, features: [], optionalFeatures: [] })),
			resourceGains: [],
			defaultFeatures: []
		};
	};

	static createExtension = (): Extension => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			targetKind: 'class',
			targetID: '',
			changes: []
		};
	};

	static createKit = (): Kit => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			type: '',
			armor: [],
			weapon: [],
			stamina: 0,
			speed: 0,
			stability: 0,
			meleeDamage: null,
			rangedDamage: null,
			meleeDistance: 0,
			rangedDistance: 0,
			disengage: 0,
			features: []
		};
	};

	static createKitDamageBonus = (tier1: number, tier2: number, tier3: number): KitDamageBonus => {
		return {
			tier1: tier1,
			tier2: tier2,
			tier3: tier3
		};
	};

	static createPerk = (): Perk => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			type: FeatureType.Text,
			data: null,
			list: PerkList.Crafting
		};
	};

	static createTerrain = (): Terrain => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			category: TerrainCategory.Environmental,
			level: 1,
			role: FactoryLogic.createTerrainRole(MonsterRoleType.Ambusher, TerrainRoleType.Fortification),
			encounterValue: 0,
			area: '',
			typicalSpace: '',
			direction: '',
			link: '',
			stamina: {
				base: 0,
				perSquare: 0
			},
			size: '',
			damageMods: [],
			sections: [],
			upgrades: [],
			state: {
				squares: 1,
				staminaDamage: 0
			}
		};
	};

	static createTerrainRole = (type: MonsterRoleType, terrainType: TerrainRoleType): TerrainRole => {
		return {
			type: type,
			terrainType: terrainType
		};
	};

	static createTitle = (): Title => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			echelon: 1,
			prerequisites: '',
			features: [],
			selectedFeatureID: ''
		};
	};

	static createItem = (data: {
		id: string,
		name: string,
		description: string,
		type: ItemType,
		keywords?: (AbilityKeyword | KitArmor | KitWeapon)[],
		crafting?: Project,
		effect?: string,
		featuresByLevel?: { level: number, features: Feature[] }[],
		imbuements?: Imbuement[]
	}): Item => {
		return {
			id: data.id,
			name: data.name,
			description: data.description,
			type: data.type,
			keywords: data.keywords || [],
			crafting: data.crafting || null,
			effect: data.effect || '',
			featuresByLevel: data.featuresByLevel || [
				{
					level: 1,
					features: []
				},
				{
					level: 5,
					features: []
				},
				{
					level: 9,
					features: []
				}
			],
			imbuements: data.imbuements || [],
			count: 1
		};
	};

	static createImbuement = (data: {
		type: ItemType,
		crafting?: Project,
		level: number,
		feature: Feature
	}): Imbuement => {
		return {
			id: data.feature.id,
			name: data.feature.name,
			description: data.feature.description,
			type: data.type,
			crafting: data.crafting || null,
			level: data.level,
			feature: data.feature
		};
	};

	static createProject = (data: {
		id?: string,
		name?: string,
		description?: string,
		prerequisites?: string,
		source?: string,
		characteristic?: Characteristic[],
		goal?: number,
		isCustom?: boolean
	}): Project => {
		return {
			id: data.id || Utils.guid(),
			name: data.name || '',
			description: data.description || '',
			itemPrerequisites: data.prerequisites || '',
			source: data.source || '',
			characteristic: data.characteristic || [ Characteristic.Reason ],
			goal: data.goal || 0,
			isCustom: data.isCustom ?? false,
			progress: null
		};
	};

	static createProjectProgress = (): ProjectProgress => {
		return {
			prerequisites: false,
			source: false,
			followerID: null,
			points: 0
		};
	};

	static createFollower = (type: FollowerType): Follower => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			type: type,
			characteristics: [
				{ characteristic: Characteristic.Might, value: type === FollowerType.Artisan ? 1 : 0 },
				{ characteristic: Characteristic.Agility, value: 0 },
				{ characteristic: Characteristic.Reason, value: 1 },
				{ characteristic: Characteristic.Intuition, value: type === FollowerType.Sage ? 1 : 0 },
				{ characteristic: Characteristic.Presence, value: 0 }
			],
			skills: [],
			languages: []
		};
	};

	static createMonsterGroup = (): MonsterGroup => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			picture: null,
			information: [],
			malice: [],
			addOns: [],
			monsters: []
		};
	};

	static createCharacteristics = (might: number, agility: number, reason: number, intuition: number, presence: number) => {
		return [
			{ characteristic: Characteristic.Might, value: might },
			{ characteristic: Characteristic.Agility, value: agility },
			{ characteristic: Characteristic.Reason, value: reason },
			{ characteristic: Characteristic.Intuition, value: intuition },
			{ characteristic: Characteristic.Presence, value: presence }
		];
	};

	static createMonster = (data: {
		id: string,
		name: string,
		description?: string,
		level: number,
		role: MonsterRole,
		keywords: string[],
		encounterValue: number,
		size: Size,
		speed: Speed,
		stamina: number,
		stability: number,
		freeStrikeDamage: number,
		freeStrikeType?: DamageType,
		characteristics: { characteristic: Characteristic, value: number }[],
		features: Feature[],
		withCaptain?: CaptainBonus,
		retainer?: { level4?: Feature, level7?: Feature, level10?: Feature }
	}): Monster => {
		return {
			id: data.id,
			name: data.name,
			description: data.description || '',
			picture: null,
			level: data.level,
			role: data.role,
			keywords: data.keywords,
			encounterValue: data.encounterValue,
			size: data.size,
			speed: data.speed,
			stamina: data.stamina,
			stability: data.stability,
			freeStrikeDamage: data.freeStrikeDamage,
			freeStrikeType: data.freeStrikeType || DamageType.Damage,
			characteristics: data.characteristics,
			features: data.features,
			withCaptain: data.withCaptain || null,
			retainer: data.retainer ?
				{
					level: data.level,
					level4: data.retainer.level4,
					level7: data.retainer.level7,
					level10: data.retainer.level10,
					featuresByLevel: RetainerLogic.getRetainerAdvancementFeatures(data.level, data.role.type, data.characteristics, data.retainer.level4, data.retainer.level7, data.retainer.level10)
				}
				: null,
			state: FactoryLogic.createMonsterState()
		};
	};

	static createSummon = (data: { monster: Monster, isSignature?: boolean, cost: number, count: number, level3?: Feature[], level6?: Feature[], level10?: Feature[] }): Summon => {
		return {
			id: data.monster.id,
			name: data.monster.name,
			description: data.monster.description,
			monster: data.monster,
			info: {
				isSignature: data.isSignature || false,
				cost: data.cost,
				count: data.count,
				level: 1,
				level3: data.level3 || [],
				level6: data.level6 || [],
				level10: data.level10 || []
			}
		};
	};

	static createMonsterRole = (organization: MonsterOrganizationType, type: MonsterRoleType = MonsterRoleType.NoRole): MonsterRole => {
		return {
			type: type,
			organization: organization
		};
	};

	static createSize = (value: number, mod?: 'T' | 'S' | 'M' | 'L' | ''): Size => {
		return {
			value: value,
			mod: mod || ''
		};
	};

	static createCaptainBonus = (type: CaptainBonusType, value = 0, text = ''): CaptainBonus => {
		return {
			type: type,
			value: value,
			text: text
		};
	};

	static createSpeed = (value: number, modes?: string): Speed => {
		return {
			value: value,
			modes: modes ? modes.split(',').map(m => m.trim()) : []
		};
	};

	static createMonsterState = (): MonsterState => {
		return {
			staminaDamage: 0,
			staminaTemp: 0,
			recoveriesUsed: 0,
			conditions: [],
			reactionUsed: false,
			hidden: false,
			defeated: false,
			captainID: undefined
		};
	};

	static createMonsterFilter = (): MonsterFilter => {
		return {
			name: '',
			keywords: [],
			roles: [],
			organizations: [],
			level: [],
			size: [],
			ev: []
		};
	};

	static createTerrainFilter = (): TerrainFilter => {
		return {
			name: '',
			roles: [],
			terrainRoles: [],
			level: [],
			ev: []
		};
	};

	static createEncounter = (): Encounter => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			groups: [],
			terrain: [],
			heroes: [],
			objective: null,
			notes: [
				FactoryLogic.createElement('Tactics'),
				FactoryLogic.createElement('Ending the Encounter')
			],
			initiative: undefined,
			round: 0,
			malice: 0,
			additionalTurnsTaken: [],
			hiddenMaliceFeatures: []
		};
	};

	static createEncounterGroup = (): EncounterGroup => {
		return {
			id: Utils.guid(),
			name: '',
			faction: FactionType.Enemy,
			slots: [],
			minHeroCount: undefined,
			encounterState: 'ready'
		};
	};

	static createEncounterSlot = (monsterID: string): EncounterSlot => {
		return {
			id: Utils.guid(),
			monsterID: monsterID,
			count: 1,
			customization: {
				addOnIDs: [],
				itemIDs: [],
				levelAdjustment: 0,
				staminaAdjustment: 0,
				minionCountAdjustment: 0,
				convertToSolo: false,
				staminaDamage: 0,
				staminaTemp: 0,
				conditions: []
			},
			monsters: [],
			state: {
				staminaDamage: 0,
				staminaTemp: 0,
				recoveriesUsed: 0,
				conditions: [],
				reactionUsed: false,
				hidden: false,
				defeated: false,
				captainID: undefined
			}
		};
	};

	static createEncounterSlotFromMonster = (monster: Monster): EncounterSlot => {
		const m = Utils.copy(monster);
		m.id = Utils.guid();

		return {
			id: Utils.guid(),
			monsterID: monster.id,
			count: 1,
			customization: {
				addOnIDs: [],
				itemIDs: [],
				levelAdjustment: 0,
				staminaAdjustment: 0,
				minionCountAdjustment: 0,
				convertToSolo: false,
				staminaDamage: 0,
				staminaTemp: 0,
				conditions: []
			},
			monsters: [ m ],
			state: {
				staminaDamage: 0,
				staminaTemp: 0,
				recoveriesUsed: 0,
				conditions: [],
				reactionUsed: false,
				hidden: false,
				defeated: false,
				captainID: undefined
			}
		};
	};

	static createEncounterObjective = (): EncounterObjective => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			difficultyModifier: '',
			successCondition: '',
			failureCondition: '',
			victories: ''
		};
	};

	static createNegotiation = (): Negotiation => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			attitude: AttitudeType.Neutral,
			impression: 0,
			interest: 1,
			patience: 1,
			motivations: [],
			pitfalls: [],
			languages: [],
			outcomes: [ '', '', '', '', '', '' ]
		};
	};

	static createMontage = (): Montage => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			difficulty: EncounterDifficulty.Standard,
			scene: '',
			sections: [ FactoryLogic.createMontageSection() ],
			outcomes: {
				totalSuccess: '',
				partialSuccess: '',
				totalFailure: ''
			}
		};
	};

	static createMontageSection = (): MontageSection => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			challenges: [],
			twistInfo: '',
			twists: []
		};
	};

	static createMontageChallenge = (data: {
		id: string,
		name: string,
		description: string,
		characteristics?: Characteristic[],
		skills?: string,
		abilities?: string,
		uses?: number
	}): MontageChallenge => {
		return {
			id: data.id,
			name: data.name,
			description: data.description,
			characteristics: data.characteristics || [],
			skills: data.skills || '',
			abilities: data.abilities || '',
			uses: data.uses ?? 1,
			successes: 0,
			failures: 0
		};
	};

	static createAdventure = (): Adventure => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			party: {
				count: 4,
				level: 1
			},
			introduction: [
				FactoryLogic.createElement('Introduction'),
				FactoryLogic.createElement('Hooks')
			],
			plot: FactoryLogic.createAdventurePlot()
		};
	};

	static createAdventurePlot = (name?: string): Plot => {
		return {
			id: Utils.guid(),
			name: name || '',
			description: '',
			content: [],
			plots: [],
			links: []
		};
	};

	static createAbility = (data: {
		id: string,
		name: string,
		description?: string,
		type?: AbilityType,
		keywords?: AbilityKeyword[],
		distance?: AbilityDistance[],
		target?: string,
		cost?: number | 'signature',
		repeatable?: boolean,
		minLevel?: number,
		sections: (AbilitySectionText | AbilitySectionField | AbilitySectionRoll | AbilitySectionPackage)[]
	}): Ability => {
		return {
			id: data.id,
			name: data.name,
			description: data.description || '',
			type: data.type || FactoryLogic.type.createNoAction(),
			keywords: data.keywords || [],
			distance: data.distance || [],
			target: data.target || '',
			cost: data.cost || 0,
			repeatable: data.repeatable ?? false,
			minLevel: data.minLevel || 1,
			sections: data.sections
		};
	};

	static createAbilitySectionText = (text: string): AbilitySectionText => {
		return {
			type: 'text',
			text: text
		};
	};

	static createAbilitySectionField = (data: {
		name: string,
		effect: string
	}): AbilitySectionField => {
		return {
			type: 'field',
			name: data.name,
			value: 0,
			repeatable: false,
			effect: data.effect
		};
	};

	static createAbilitySectionSpend = (data: {
		name?: string,
		effect: string,
		value?: number,
		repeatable?: boolean
	}): AbilitySectionField => {
		return {
			type: 'field',
			name: data.name || 'Spend',
			value: data.value || 1,
			repeatable: data.repeatable || false,
			effect: data.effect
		};
	};

	static createAbilitySectionRoll = (roll: PowerRoll): AbilitySectionRoll => {
		return {
			type: 'roll',
			roll: roll
		};
	};

	static createAbilitySectionPackage = (tag: string): AbilitySectionPackage => {
		return {
			type: 'package',
			tag: tag
		};
	};

	static createPowerRoll = (data: {
		characteristic?: Characteristic | Characteristic[],
		bonus?: number,
		tier1: string,
		tier2: string,
		tier3: string,
		crit?: string
	}): PowerRoll => {
		return {
			characteristic: data.characteristic ? Array.isArray(data.characteristic) ? data.characteristic : [ data.characteristic ] : [],
			bonus: data.bonus ?? 0,
			tier1: data.tier1,
			tier2: data.tier2,
			tier3: data.tier3
		};
	};

	static createTacticalMap = (): TacticalMap => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			items: []
		};
	};

	static createRegionMap = (): RegionMap => {
		return {
			id: Utils.guid(),
			name: '',
			description: '',
			imageData: '',
			pins: []
		};
	};

	static createRegionMapPin = (x: number, y: number): RegionMapPin => {
		return {
			id: Utils.guid(),
			name: '',
			notes: '',
			kind: 'settlement',
			color: '',
			x: x,
			y: y,
			hidden: false,
			links: []
		};
	};

	static createMapTile = (): MapTile => {
		return {
			id: Utils.guid(),
			type: 'tile',
			notes: '',
			position: {
				x: 0,
				y: 0,
				z: 0
			},
			dimensions: {
				width: 4,
				height: 4,
				depth: 1
			},
			corners: 'square',
			content: {
				type: 'texture',
				texture: 'flagstone'
			}
		};
	};

	static createMapWall = (): MapWall => {
		return {
			id: Utils.guid(),
			type: 'wall',
			notes: '',
			pointA: { x: 0, y: 0, z: 0 },
			pointB: { x: 0, y: 0, z: 0 },
			texture: 'masonry',
			blocksLineOfSight: true,
			blocksMovement: true,
			isConcealed: false,
			drawOpen: false,
			drawBroken: false
		};
	};

	static createMapZone = (): MapZone => {
		return {
			id: Utils.guid(),
			type: 'zone',
			notes: '',
			position: {
				x: 0,
				y: 0,
				z: 0
			},
			dimensions: {
				width: 4,
				height: 4,
				depth: 1
			},
			corners: 'rounded',
			color: '5599ff80'
		};
	};

	static createMapMini = (): MapMini => {
		return {
			id: Utils.guid(),
			type: 'mini',
			notes: '',
			position: {
				x: 0,
				y: 0,
				z: 0
			},
			dimensions: {
				width: 1,
				height: 1,
				depth: 1
			},
			content: null
		};
	};

	static createMapLight = (): MapLight => {
		return {
			id: Utils.guid(),
			type: 'light',
			notes: '',
			position: {
				x: 0,
				y: 0,
				z: 0
			},
			radius: 6,
			color: 'FFA040'
		};
	};

	static createMapFurniture = (kind: MapFurnitureKind): MapFurniture => {
		const defaults: Record<MapFurnitureKind, { width: number, height: number, blocksMovement: boolean, blocksLineOfSight: boolean }> = {
			'altar': { width: 2, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'barrel': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'bed': { width: 1, height: 2, blocksMovement: true, blocksLineOfSight: false },
			'bookshelf': { width: 2, height: 1, blocksMovement: true, blocksLineOfSight: true },
			'brazier': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'chair': { width: 1, height: 1, blocksMovement: false, blocksLineOfSight: false },
			'chest': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'crate': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'pillar': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: true },
			'pool': { width: 3, height: 3, blocksMovement: false, blocksLineOfSight: false },
			'rug': { width: 3, height: 2, blocksMovement: false, blocksLineOfSight: false },
			'statue': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: true },
			'table': { width: 2, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'cargo-container': { width: 2, height: 1, blocksMovement: true, blocksLineOfSight: true },
			'console': { width: 2, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'cryo-pod': { width: 1, height: 2, blocksMovement: true, blocksLineOfSight: true },
			'holo-table': { width: 2, height: 2, blocksMovement: true, blocksLineOfSight: false },
			'machinery': { width: 2, height: 2, blocksMovement: true, blocksLineOfSight: true },
			'reactor': { width: 3, height: 3, blocksMovement: true, blocksLineOfSight: true },
			'teleport-pad': { width: 2, height: 2, blocksMovement: false, blocksLineOfSight: false },
			'turret': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'alchemy-table': { width: 2, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'boiler': { width: 2, height: 2, blocksMovement: true, blocksLineOfSight: true },
			'clockwork': { width: 2, height: 2, blocksMovement: true, blocksLineOfSight: false },
			'crystal': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'orrery': { width: 2, height: 2, blocksMovement: true, blocksLineOfSight: false },
			'pipe': { width: 3, height: 1, blocksMovement: false, blocksLineOfSight: false },
			'tesla-coil': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'workbench': { width: 2, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'fireplace': { width: 2, height: 1, blocksMovement: true, blocksLineOfSight: true },
			'grandfather-clock': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'piano': { width: 2, height: 2, blocksMovement: true, blocksLineOfSight: false },
			'sofa': { width: 2, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'stairs': { width: 1, height: 2, blocksMovement: false, blocksLineOfSight: false },
			'ladder': { width: 1, height: 1, blocksMovement: false, blocksLineOfSight: false },
			'tent': { width: 3, height: 3, blocksMovement: true, blocksLineOfSight: true },
			'campfire': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'cart': { width: 2, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'market-stall': { width: 2, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'gravestone': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'coffin': { width: 1, height: 2, blocksMovement: true, blocksLineOfSight: false },
			'sarcophagus': { width: 1, height: 2, blocksMovement: true, blocksLineOfSight: false },
			'cage': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'gallows': { width: 2, height: 2, blocksMovement: true, blocksLineOfSight: false },
			'throne': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'banner': { width: 1, height: 1, blocksMovement: false, blocksLineOfSight: false },
			'weapon-rack': { width: 2, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'bar-counter': { width: 3, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'well': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'anvil': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'cauldron': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'haystack': { width: 2, height: 2, blocksMovement: true, blocksLineOfSight: true },
			'mine-cart': { width: 1, height: 2, blocksMovement: true, blocksLineOfSight: false },
			'tree-stump': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'mast': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'cannon': { width: 1, height: 2, blocksMovement: true, blocksLineOfSight: false },
			'rails': { width: 3, height: 1, blocksMovement: false, blocksLineOfSight: false },
			'support-beam': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'ships-wheel': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'rubble-pile': { width: 2, height: 2, blocksMovement: true, blocksLineOfSight: false },
			'wreckage': { width: 2, height: 2, blocksMovement: true, blocksLineOfSight: false },
			'trough': { width: 2, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'scarecrow': { width: 1, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'woodpile': { width: 2, height: 1, blocksMovement: true, blocksLineOfSight: false },
			'fallen-column': { width: 3, height: 1, blocksMovement: true, blocksLineOfSight: false }
		};
		const d = defaults[kind];

		return {
			id: Utils.guid(),
			type: 'furniture',
			notes: '',
			kind: kind,
			position: {
				x: 0,
				y: 0,
				z: 0
			},
			dimensions: {
				width: d.width,
				height: d.height,
				depth: 1
			},
			rotation: 0,
			color: '',
			seed: Math.floor(Math.random() * 100000),
			blocksMovement: d.blocksMovement,
			blocksLineOfSight: d.blocksLineOfSight
		};
	};

	static createMapSticker = (kind: MapStickerKind): MapSticker => {
		return {
			id: Utils.guid(),
			type: 'sticker',
			notes: '',
			kind: kind,
			position: {
				x: 0,
				y: 0,
				z: 0
			},
			size: 2,
			rotation: 0,
			color: '',
			seed: Math.floor(Math.random() * 100000)
		};
	};

	static createMapFog = (): MapFog => {
		return {
			id: Utils.guid(),
			type: 'fog',
			position: {
				x: 0,
				y: 0,
				z: 0
			}
		};
	};

	static createOptions = (): Options => {
		return {
			// App
			showDataSource: false,
			show3DDice: true,
			diceStyle: 'plastic',
			diceColor: '#1c1c1e',
			diceMarkingsColor: null,
			diceSound: false,
			signatureDisplay: 'gold edge',
			motion: 'full',
			// Hero
			shownStandardAbilities: [],
			xpPerLevel: 16,
			// Hero: Modern Sheet
			abilityWidth: PanelWidth.Medium,
			// Hero: Classic Sheet
			includePlayState: false,
			classicSheetPageSize: SheetPageSize.Letter,
			colorSheet: true,
			colorScheme: 'community',
			showPowerRollCalculation: true,
			sheetTextColor: 'default',
			featuresInclude: 'all',
			pageOrientation: 'portrait',
			debugClassicSheet: false,
			// Monster Builder
			similarLevel: true,
			similarRole: true,
			similarOrganization: true,
			similarSize: true,
			// Encounter
			party: '',
			// Encounter: Running
			showDefeatedCombatants: false,
			// Tactical Maps
			mapDistance: 'none',
			mapGridHints: false,
			// Encounter / Montage Difficulty
			heroParty: '',
			heroCount: 4,
			heroLevel: 1,
			heroVictories: 0,
			// Library
			showLibrarySidebar: true,
			showOfficialSourcebooksToolbar: false,
			showThirdPartySourcebooksToolbar: false,
			showHomebrewSourcebooksToolbar: false,
			// Homebrewing
			showClipboardOptions: false
		};
	};

	static createConnectionSettings = (): ConnectionSettings => {
		return {
			useManualWarehouse: false,
			warehouseHost: '',
			warehouseToken: '',
			patreonConnected: false,
			usePatreonWarehouse: false,
			patreonConnections: [],
			useDropbox: false,
			dataSource: undefined
		};
	};

	static damageModifier = new FactoryDamageModifierLogic();
	static distance = new FactoryDistanceLogic();
	static feature = new FactoryFeatureLogic();
	static type = new FactoryAbilityTypeLogic();
}
