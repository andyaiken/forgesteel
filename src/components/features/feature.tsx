import { ConfigAncestryChoice, InfoAncestryChoice } from '@/components/features/feature-data/ancestry-choice';
import { ConfigAncestryFeatureChoice, EditAncestryFeatureChoice, InfoAncestryFeatureChoice } from '@/components/features/feature-data/ancestry-feature-choice';
import { ConfigChoice, EditChoice, InfoChoice } from '@/components/features/feature-data/choice';
import { ConfigClassAbility, EditClassAbility, InfoClassAbility } from '@/components/features/feature-data/class-ability';
import { ConfigCompanion, InfoCompanion } from '@/components/features/feature-data/companion';
import { ConfigComplication, InfoComplication } from '@/components/features/feature-data/complication';
import { ConfigDomain, EditDomain, InfoDomain } from '@/components/features/feature-data/domain';
import { ConfigDomainFeature, EditDomainFeature, InfoDomainFeature } from '@/components/features/feature-data/domain-feature';
import { ConfigItemChoice, EditItemChoice, InfoItemChoice } from '@/components/features/feature-data/item-choice';
import { ConfigKit, EditKit, InfoKit } from '@/components/features/feature-data/kit';
import { ConfigLanguageChoice, EditLanguageChoice, InfoLanguageChoice } from '@/components/features/feature-data/language-choice';
import { ConfigPerk, EditPerk, InfoPerk } from '@/components/features/feature-data/perk';
import { ConfigRetainer, InfoRetainer } from '@/components/features/feature-data/retainer';
import { ConfigSkillCancelChoice, EditSkillCancelChoice, InfoSkillCancelChoice } from '@/components/features/feature-data/skill-cancel-choice';
import { ConfigSkillChoice, EditSkillChoice, InfoSkillChoice } from '@/components/features/feature-data/skill-choice';
import { ConfigSummonChoice, EditSummonChoice, InfoSummonChoice } from '@/components/features/feature-data/summon-choice';
import { ConfigTaggedFeatureChoice, EditTaggedFeatureChoice, InfoTaggedFeatureChoice } from '@/components/features/feature-data/tagged-feature-choice';
import { ConfigTitleChoice, EditTitleChoice, InfoTitleChoice } from '@/components/features/feature-data/title-choice';
import { ConfigToggle, EditToggle, InfoToggle } from './feature-data/toggle';
import { EditAbilityCost, InfoAbilityCost } from '@/components/features/feature-data/ability-cost';
import { EditAbilityDamage, InfoAbilityDamage } from '@/components/features/feature-data/ability-damage';
import { EditAbilityDistance, InfoAbilityDistance } from '@/components/features/feature-data/ability-distance';
import { EditAbilityKeyword, InfoAbilityKeyword } from '@/components/features/feature-data/ability-keyword';
import { EditBonus, InfoBonus } from '@/components/features/feature-data/bonus';
import { EditCharacteristicBonus, InfoCharacteristicBonus } from '@/components/features/feature-data/characteristic-bonus';
import { EditConditionImmunity, InfoConditionImmunity } from '@/components/features/feature-data/condition-immunity';
import { EditDamageModifier, InfoDamageModifier } from '@/components/features/feature-data/damage-modifier';
import { EditFixture, InfoFixture } from '@/components/features/feature-data/fixture';
import { EditForController, InfoForController } from '@/components/features/feature-data/for-controller';
import { EditHeroicResource, InfoHeroicResource } from '@/components/features/feature-data/heroic-resource';
import { EditHeroicResourceGain, InfoHeroicResourceGain } from '@/components/features/feature-data/heroic-resource-gain';
import { EditHeroicResourceThreshold, InfoHeroicResourceThreshold } from '@/components/features/feature-data/heroic-resource-threshold';
import { EditLanguage, InfoLanguage } from '@/components/features/feature-data/language';
import { EditMalice, InfoMalice } from '@/components/features/feature-data/malice';
import { EditMovementMode, InfoMovementMode } from '@/components/features/feature-data/movement-mode';
import { EditMultiple, InfoMultiple } from '@/components/features/feature-data/multiple';
import { EditPackage, InfoPackage } from '@/components/features/feature-data/package';
import { EditPotencyResistance, InfoPotencyResistance } from '@/components/features/feature-data/potency-resistance';
import { EditProficiency, InfoProficiency } from '@/components/features/feature-data/proficiency';
import { EditRollModifier, InfoRollModifier } from '@/components/features/feature-data/roll-modifier';
import { EditSaveThreshold, InfoSaveThreshold } from '@/components/features/feature-data/save-threshold';
import { EditSize, InfoSize } from '@/components/features/feature-data/size';
import { EditSpeed, InfoSpeed } from '@/components/features/feature-data/speed';
import { EditSummon, InfoSummon } from '@/components/features/feature-data/summon';
import { EditSummonFormation, InfoSummonFormation } from './feature-data/summon-formation';
import { EditSurgeGain, InfoSurgeGain } from '@/components/features/feature-data/surge-gain';
import { EditSwitchOptions, InfoSwitchOptions } from '@/components/features/feature-data//switch-options';
import { EditSwitchValue, InfoSwitchValue } from '@/components/features/feature-data//switch-value';
import { EditTaggedFeature, InfoTaggedFeature } from '@/components/features/feature-data/tagged-feature';
import { Feature, FeatureData } from '@/models/feature';
import { EditAbilityData } from '@/components/features/feature-data/ability';
import { EditAddOn } from '@/components/features/feature-data/addon';
import { EditFollower } from '@/components/features/feature-data/follower';
import { EditMaliceAbility } from '@/components/features/feature-data/malice-ability';
import { EditPackageContent } from '@/components/features/feature-data/package-content';
import { FeatureType } from '@/enums/feature-type';
import { Hero } from '@/models/hero';
import { Sourcebook } from '@/models/sourcebook';

interface InfoProps {
	feature: Feature;
	hero?: Hero;
	sourcebooks?: Sourcebook[];
}

export const InfoFeature = (props: InfoProps) => {
	switch (props.feature.type) {
		case FeatureType.AbilityCost:
			return <InfoAbilityCost data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.AbilityDamage:
			return <InfoAbilityDamage data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.AbilityDistance:
			return <InfoAbilityDistance data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.AbilityKeyword:
			return <InfoAbilityKeyword data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.AncestryChoice:
			return <InfoAncestryChoice data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.AncestryFeatureChoice:
			return <InfoAncestryFeatureChoice data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Bonus:
			return <InfoBonus data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.CharacteristicBonus:
			return <InfoCharacteristicBonus data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Choice:
			return <InfoChoice data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.ClassAbility:
			return <InfoClassAbility data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Companion:
			return <InfoCompanion data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Complication:
			return <InfoComplication data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.ConditionImmunity:
			return <InfoConditionImmunity data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.DamageModifier:
			return <InfoDamageModifier data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Domain:
			return <InfoDomain data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.DomainFeature:
			return <InfoDomainFeature data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Fixture:
			return <InfoFixture data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.ForCompanion:
		case FeatureType.ForController:
			return <InfoForController data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.HeroicResource:
			return <InfoHeroicResource data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.HeroicResourceGain:
			return <InfoHeroicResourceGain data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.HeroicResourceThreshold:
			return <InfoHeroicResourceThreshold data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.ItemChoice:
			return <InfoItemChoice data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Kit:
			return <InfoKit data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Language:
			return <InfoLanguage data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.LanguageChoice:
			return <InfoLanguageChoice data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Malice:
			return <InfoMalice data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.MovementMode:
			return <InfoMovementMode data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Multiple:
			return <InfoMultiple data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Package:
			return <InfoPackage data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Perk:
			return <InfoPerk data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.PotencyResistance:
			return <InfoPotencyResistance data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Proficiency:
			return <InfoProficiency data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Retainer:
			return <InfoRetainer data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.SaveThreshold:
			return <InfoSaveThreshold data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Size:
			return <InfoSize data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.SkillCancelChoice:
			return <InfoSkillCancelChoice data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.SkillChoice:
			return <InfoSkillChoice data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Speed:
			return <InfoSpeed data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Summon:
			return <InfoSummon data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.SummonChoice:
			return <InfoSummonChoice data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.SummonFormation:
			return <InfoSummonFormation data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.SurgeGain:
			return <InfoSurgeGain data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.SwitchOptions:
			return <InfoSwitchOptions data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.SwitchValue:
			return <InfoSwitchValue data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.TaggedFeature:
			return <InfoTaggedFeature data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.TaggedFeatureChoice:
			return <InfoTaggedFeatureChoice data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.RollModifier:
			return <InfoRollModifier data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.TitleChoice:
			return <InfoTitleChoice data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
		case FeatureType.Toggle:
			return <InfoToggle data={props.feature.data} feature={props.feature} hero={props.hero} sourcebooks={props.sourcebooks} />;
	}

	return null;
};

interface EditProps {
	feature: Feature;
	sourcebooks: Sourcebook[];
	setData: (data: FeatureData) => void;
}

export const EditFeature = (props: EditProps) => {
	switch (props.feature.type) {
		case FeatureType.Ability:
			return <EditAbilityData data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.AbilityCost:
			return <EditAbilityCost data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.AbilityDamage:
			return <EditAbilityDamage data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.AbilityDistance:
			return <EditAbilityDistance data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.AbilityKeyword:
			return <EditAbilityKeyword data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.AddOn:
			return <EditAddOn data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.AncestryFeatureChoice:
			return <EditAncestryFeatureChoice data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Bonus:
			return <EditBonus data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.CharacteristicBonus:
			return <EditCharacteristicBonus data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Choice:
			return <EditChoice data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.ClassAbility:
			return <EditClassAbility data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.ConditionImmunity:
			return <EditConditionImmunity data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.DamageModifier:
			return <EditDamageModifier data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Domain:
			return <EditDomain data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.DomainFeature:
			return <EditDomainFeature data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Fixture:
			return <EditFixture data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Follower:
			return <EditFollower data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.ForCompanion:
		case FeatureType.ForController:
			return <EditForController data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.HeroicResource:
			return <EditHeroicResource data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.HeroicResourceGain:
			return <EditHeroicResourceGain data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.HeroicResourceThreshold:
			return <EditHeroicResourceThreshold data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.ItemChoice:
			return <EditItemChoice data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Kit:
			return <EditKit data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Language:
			return <EditLanguage data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.LanguageChoice:
			return <EditLanguageChoice data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Malice:
			return <EditMalice data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.MaliceAbility:
			return <EditMaliceAbility data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.MovementMode:
			return <EditMovementMode data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Multiple:
			return <EditMultiple data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Package:
			return <EditPackage data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.PackageContent:
			return <EditPackageContent data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Perk:
			return <EditPerk data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.PotencyResistance:
			return <EditPotencyResistance data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Proficiency:
			return <EditProficiency data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.SaveThreshold:
			return <EditSaveThreshold data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Size:
			return <EditSize data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.SkillCancelChoice:
			return <EditSkillCancelChoice data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.SkillChoice:
			return <EditSkillChoice data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Speed:
			return <EditSpeed data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Summon:
			return <EditSummon data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.SummonChoice:
			return <EditSummonChoice data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.SummonFormation:
			return <EditSummonFormation data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.SurgeGain:
			return <EditSurgeGain data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.SwitchOptions:
			return <EditSwitchOptions data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.SwitchValue:
			return <EditSwitchValue data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.TaggedFeature:
			return <EditTaggedFeature data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.TaggedFeatureChoice:
			return <EditTaggedFeatureChoice data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.RollModifier:
			return <EditRollModifier data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.TitleChoice:
			return <EditTitleChoice data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Toggle:
			return <EditToggle data={props.feature.data} sourcebooks={props.sourcebooks} setData={props.setData} />;
	}

	return null;
};

interface ConfigProps {
	feature: Feature;
	hero: Hero;
	sourcebooks: Sourcebook[];
	setData: (data: FeatureData) => void;
}

export const ConfigFeature = (props: ConfigProps) => {
	switch (props.feature.type) {
		case FeatureType.AncestryChoice:
			return <ConfigAncestryChoice data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.AncestryFeatureChoice:
			return <ConfigAncestryFeatureChoice data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Choice:
			return <ConfigChoice data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.ClassAbility:
			return <ConfigClassAbility data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Companion:
			return <ConfigCompanion data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Complication:
			return <ConfigComplication data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Domain:
			return <ConfigDomain data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.DomainFeature:
			return <ConfigDomainFeature data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.ItemChoice:
			return <ConfigItemChoice data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Kit:
			return <ConfigKit data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.LanguageChoice:
			return <ConfigLanguageChoice data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Perk:
			return <ConfigPerk data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Retainer:
			return <ConfigRetainer data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.SkillCancelChoice:
			return <ConfigSkillCancelChoice data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.SkillChoice:
			return <ConfigSkillChoice data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.SummonChoice:
			return <ConfigSummonChoice data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.TaggedFeatureChoice:
			return <ConfigTaggedFeatureChoice data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.TitleChoice:
			return <ConfigTitleChoice data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
		case FeatureType.Toggle:
			return <ConfigToggle data={props.feature.data} hero={props.hero} feature={props.feature} sourcebooks={props.sourcebooks} setData={props.setData} />;
	}

	return null;
};
