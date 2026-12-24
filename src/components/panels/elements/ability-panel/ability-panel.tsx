import { Ability, AbilitySectionField, AbilitySectionPackage, AbilitySectionRoll, AbilitySectionText } from '@/models/ability';
import { Alert, Flex, Popover, Space, Tag } from 'antd';
import { CSSProperties, Fragment, useState } from 'react';
import { CopyOutlined, ThunderboltFilled, ThunderboltOutlined, WarningFilled } from '@ant-design/icons';
import { HeaderTag, HeaderText } from '@/components/controls/header-text/header-text';
import { Pill, ResourcePill } from '@/components/controls/pill/pill';
import { AbilityData } from '@/data/ability-data';
import { AbilityInfoPanel } from '@/components/panels/ability-info/ability-info-panel';
import { AbilityKeyword } from '@/enums/ability-keyword';
import { AbilityLogic } from '@/logic/ability-logic';
import { AbilityUsage } from '@/enums/ability-usage';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { Collections } from '@/utils/collections';
import { ConditionType } from '@/enums/condition-type';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { FeatureType } from '@/enums/feature-type';
import { Field } from '@/components/controls/field/field';
import { FormatLogic } from '@/logic/format-logic';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { Markdown } from '@/components/controls/markdown/markdown';
import { Monster } from '@/models/monster';
import { MonsterLogic } from '@/logic/monster-logic';
import { PanelMode } from '@/enums/panel-mode';
import { PowerRollPanel } from '@/components/panels/power-roll/power-roll-panel';
import { RollModifierPanel } from '@/components/panels/roll-modifier-panel/roll-modifier-panel';
import { SheetFormatter } from '@/logic/classic-sheet/sheet-formatter';
import { useClipboard } from '@/hooks/use-clipboard';
import { useOptions } from '@/contexts/data-context';

import './ability-panel.scss';

interface Props {
	ability: Ability;
	hero?: Hero;
	monster?: Monster;
	cost?: number | 'signature';
	repeatable?: boolean;
	tags?: HeaderTag[];
	highlightTier?: number;
	// Whether the rolled tier came from a critical hit
	highlightCritical?: boolean;
	odds?: number[];
	mode?: PanelMode;
	// How the conditions that affect the ability are shown: each spelled out in a box of its own or, where the card is one of many and they're explained elsewhere on screen, named on one line (and spelled out in each one's tooltip)
	warnings?: 'full' | 'brief';
	// A row is the ability at a glance, for a list on a small screen: its name, what it costs, and how and on whom it's used
	layout?: 'card' | 'row';
	style?: CSSProperties;
}

export const AbilityPanel = (props: Props) => {
	const [ autoCalc, setAutoCalc ] = useState<boolean>(true);
	const options = useOptions();
	const clipboard = useClipboard();

	const keywords = AbilityLogic.getKeywords(props.ability, props.hero);
	const isSignature = (props.cost ?? props.ability.cost) === 'signature';

	const getCost = () => {
		if (isSignature) {
			return 0;
		}

		const cost = (props.cost ?? props.ability.cost) as number;
		if (cost <= 0 || !props.hero) {
			return cost;
		}

		const modifierSum = HeroLogic.getFeatures(props.hero)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.AbilityCost)
			.filter(f => f.data.keywords.every(k => keywords.includes(k)))
			.map(f => f.data.modifier)
			.reduce((sum, m) => sum + m, 0);

		return Math.max(cost + modifierSum, 1);
	};

	const parseText = (text: string) => {
		return AbilityLogic.getTextEffect(text, autoCalc ? props.hero : undefined);
	};

	const autoCalcAvailable = () => {
		// Only a hero's values can be worked out
		if (!props.hero) {
			return false;
		}

		if ((props.ability.sections || []).some(s => s.type === 'roll')) {
			return true;
		}

		const texts = [
			...(props.ability.sections || []).filter(s => s.type === 'text').map(s => s.text),
			...(props.ability.sections || []).filter(s => s.type === 'field').map(s => s.effect)
		];

		// Compare against the text without a hero rather than the raw text, since some
		// formatting (such as potency chips) is applied either way and isn't a calculation
		return texts.some(text => AbilityLogic.getTextEffect(text, props.hero) !== AbilityLogic.getTextEffect(text, undefined));
	};

	const getWarnings = () => {
		let conditions: ConditionType[] = [];
		let state = 'healthy';
		let level = 1;
		if (props.hero) {
			conditions = props.hero.state.conditions.map(c => c.type);
			state = HeroLogic.getCombatState(props.hero);
			level = props.hero.class?.level ?? 1;
		}
		if (props.monster) {
			conditions = props.monster.state.conditions.map(c => c.type);
			state = MonsterLogic.getCombatState(props.monster);
			level = props.monster.level ?? 1;
		}

		const warnings: { label: string, text: string }[] = [];

		const hasRoll = (props.ability.sections || []).some(s => s.type === 'roll');

		if ((conditions.includes(ConditionType.Bleeding) || ((state === 'dying') && (props.ability.id !== AbilityData.catchBreath.id))) && [ AbilityUsage.MainAction, AbilityUsage.Trigger ].includes(props.ability.type.usage)) {
			warnings.push({
				label: ConditionType.Bleeding,
				text: `After using this ability, you lose 1d6 + ${level} Stamina.`
			});
		}
		if (conditions.includes(ConditionType.Dazed) && (props.ability.type.usage === AbilityUsage.Trigger)) {
			warnings.push({
				label: ConditionType.Dazed,
				text: 'You can’t use this ability.'
			});
		}
		if (conditions.includes(ConditionType.Dazed) && ((props.ability.type.usage === AbilityUsage.Maneuver) && props.ability.type.free)) {
			warnings.push({
				label: ConditionType.Dazed,
				text: 'You can’t use this ability.'
			});
		}
		if (conditions.includes(ConditionType.Frightened) && hasRoll) {
			warnings.push({
				label: ConditionType.Frightened,
				text: 'This ability takes a bane if it targets the source of your fear.'
			});
		}
		if (conditions.includes(ConditionType.Grabbed) && hasRoll) {
			warnings.push({
				label: ConditionType.Grabbed,
				text: 'This ability takes a bane if it doesn’t target the creature grabbing you.'
			});
		}
		if (conditions.includes(ConditionType.Grabbed) && (props.ability.id === AbilityData.knockback.id)) {
			warnings.push({
				label: ConditionType.Grabbed,
				text: 'You can’t use this ability.'
			});
		}
		if (conditions.includes(ConditionType.Prone) && keywords.includes(AbilityKeyword.Strike)) {
			warnings.push({
				label: ConditionType.Prone,
				text: 'This ability takes a bane.'
			});
		}
		if (conditions.includes(ConditionType.Restrained) && hasRoll) {
			warnings.push({
				label: ConditionType.Restrained,
				text: 'This ability takes a bane.'
			});
		}
		if (conditions.includes(ConditionType.Restrained) && (props.ability.id === AbilityData.standUp.id)) {
			warnings.push({
				label: ConditionType.Restrained,
				text: 'You can’t use this ability.'
			});
		}
		if (conditions.includes(ConditionType.Taunted) && hasRoll) {
			warnings.push({
				label: ConditionType.Taunted,
				text: 'This ability takes a double bane if it doesn’t target the creature who taunted you, and you have line of effect to that creature.'
			});
		}
		if (conditions.includes(ConditionType.Weakened) && hasRoll) {
			warnings.push({
				label: ConditionType.Weakened,
				text: 'This ability takes a bane.'
			});
		}
		if ((state === 'dying') && (props.ability.id === AbilityData.catchBreath.id)) {
			warnings.push({
				label: 'Dying',
				text: 'You can’t use this ability.'
			});
		}

		return warnings;
	};

	// Each condition by name, with what it does to this ability a hover (or a tap) away.
	// A chip keeps its clicks to itself, as the card or row it's on is usually something to click as well
	const getWarningChips = () => {
		return getWarnings().map((warn, n) => (
			<Popover
				key={n}
				trigger={[ 'hover', 'click' ]}
				title={warn.label}
				content={<div style={{ maxWidth: '260px' }}>{warn.text}</div>}
			>
				<span className='warning-name' onClick={e => e.stopPropagation()}>{warn.label}</span>
			</Popover>
		));
	};

	const getRibbon = () => {
		if (isSignature) {
			return (
				<Pill className='signature'>Signature</Pill>
			);
		}

		const cost = getCost();
		if (cost > 0) {
			const resource = props.hero ? Collections.sum(HeroLogic.getHeroicResources(props.hero), r => r.value) : 0;
			return (
				<ResourcePill
					value={cost}
					units={cost === 1 ? 'pt' : 'pts'}
					repeatable={props.repeatable ?? props.ability.repeatable}
					satisfied={props.hero && (cost <= resource)}
				/>
			);
		}

		return null;
	};

	const getSection = (section: AbilitySectionText | AbilitySectionField | AbilitySectionRoll | AbilitySectionPackage, index: number) => {
		switch (section.type) {
			case 'text': {
				return (
					<Markdown key={index} text={parseText(section.text)} />
				);
			}
			case 'field': {
				const cost = getCost() + section.value;
				const resource = props.hero ? Collections.sum(HeroLogic.getHeroicResources(props.hero), r => r.value) : 0;
				return (
					<Field
						key={index}
						danger={(section.name === 'Strained') && (resource < 0)}
						label={section.name}
						labelTag={
							section.value ?
								<ResourcePill
									value={section.value}
									repeatable={section.repeatable}
									satisfied={props.hero && (cost <= resource)}
								/>
								: null
						}
						value={<Markdown text={parseText(section.effect)} useSpan={true} />}
					/>
				);
			}
			case 'roll': {
				return (
					<PowerRollPanel
						key={index}
						powerRoll={section.roll}
						ability={props.ability}
						creature={props.hero || props.monster}
						autoCalc={autoCalc}
						highlightTier={props.highlightTier}
						highlightCritical={props.highlightCritical}
						odds={props.odds}
					/>
				);
			}
			case 'package': {
				if (props.hero) {
					return (
						<div key={index}>
							{
								HeroLogic.getFeatures(props.hero)
									.map(f => f.feature)
									.filter(f => f.type === FeatureType.PackageContent)
									.filter(f => f.data.tag === section.tag)
									.map(f => (
										<Field
											key={f.id}
											label={f.name}
											value={<Markdown text={parseText(f.description)} useSpan={true} />}
										/>
									))
							}
						</div>
					);
				} else {
					return null;
				}
			}
		}
	};

	// Where the ability is browsed rather than used, show that it can't be chosen at level 1;
	// on a hero's sheet it has already been chosen
	const tags: HeaderTag[] = [ ...(props.tags || []) ];
	if (!props.hero && (props.ability.minLevel > 1)) {
		tags.push(`Level ${props.ability.minLevel}+`);
	}

	if (props.layout === 'row') {
		const distance = props.ability.distance.map(d => AbilityLogic.getDistance(d, props.ability, props.hero)).join(' or ');
		const facts = [
			FormatLogic.getAbilityType(props.ability.type),
			distance,
			props.ability.target !== distance ? props.ability.target : ''
		].filter(f => !!f);
		const warnings = getWarnings();

		return (
			<ErrorBoundary>
				<div className='ability-panel row' data-usage={AbilityLogic.getUsageMonogram(props.ability, props.hero) || undefined} style={props.style}>
					<div className='row-main'>
						<div className='row-name'>{props.ability.name || 'Unnamed Ability'}</div>
						<div className='row-facts'>
							{
								facts.map((f, n) => (
									<Fragment key={n}>
										{n > 0 ? ' · ' : null}
										<Markdown useSpan={true} text={f} />
									</Fragment>
								))
							}
						</div>
						{
							warnings.length > 0 ?
								<div className='ability-warnings-brief'>
									<WarningFilled className='warning-icon' aria-hidden={true} />
									{getWarningChips()}
								</div>
								: null
						}
					</div>
					{getRibbon()}
				</div>
			</ErrorBoundary>
		);
	}

	if (props.mode !== PanelMode.Full) {
		return (
			<ErrorBoundary>
				<div className='ability-panel compact' style={props.style}>
					<HeaderText
						ribbon={getRibbon()}
						tags={tags}
					>
						{props.ability.name || 'Unnamed Ability'}
					</HeaderText>
					<Markdown text={props.ability.description} className='ability-description-text' />
				</div>
			</ErrorBoundary>
		);
	}

	// The cost pill and where the ability comes from, in a line above the name
	const ribbon = getRibbon();
	const eyebrow = (ribbon || (tags.length > 0)) ?
		<div className='ability-eyebrow'>
			{ribbon}
			{
				tags.length > 0 ?
					<div className='ability-source'>
						{
							tags.map((t, n) => (
								<Fragment key={n}>
									{n > 0 ? ' · ' : null}
									{typeof t === 'string' ? t : <span title={t.title}>{t.label}</span>}
								</Fragment>
							))
						}
					</div>
					: null
			}
		</div>
		: null;

	const rollModifiers = props.hero ? HeroLogic.getRollModifiersForAbility(props.hero, props.ability) : [];

	return (
		<ErrorBoundary>
			<div className='ability-panel' id={SheetFormatter.getPageId('ability', props.ability.id)} data-usage={AbilityLogic.getUsageMonogram(props.ability, props.hero) || undefined} data-cost={isSignature ? 'signature' : (getCost() > 0 ? 'resource' : undefined)} style={props.style}>
				{
					(props.ability.type.usage === AbilityUsage.VillainAction) && props.ability.type.order ?
						<div className='ability-order'>{props.ability.type.order}</div>
						: null
				}
				{
					props.warnings === 'brief' ?
						<div className='ability-warnings-brief'>
							{getWarnings().length > 0 ? <WarningFilled className='warning-icon' aria-hidden={true} /> : null}
							{getWarningChips()}
						</div>
						:
						<Space orientation='vertical' style={{ marginTop: '15px', width: '100%' }}>
							{
								getWarnings().map((warn, n) => (
									<Alert
										key={n}
										type='warning'
										showIcon={true}
										title={<div><b>{warn.label}</b>: {warn.text}</div>}
									/>
								))
							}
						</Space>
				}
				{eyebrow}
				<HeaderText
					extra={
						<ButtonGroup
							buttons={[
								autoCalcAvailable() ?
									{
										type: 'button',
										icon: autoCalc ? <ThunderboltFilled style={{ color: 'var(--fs-accent)' }} /> : <ThunderboltOutlined />,
										tooltip: 'Auto-calculate damage, potency, etc',
										onClick: () => setAutoCalc(!autoCalc)
									}
									: null,
								options.showClipboardOptions ?
									{ type: 'button', icon: <CopyOutlined />, tooltip: 'Copy Ability', onClick: () => clipboard.setData(props.ability) }
									: null
							]}
						/>
					}
				>
					{props.ability.name || 'Unnamed Ability'}
				</HeaderText>
				<Markdown text={props.ability.description} className='ability-description-text' />
				{
					keywords.length > 0 ?
						<Flex className='ability-keywords' gap={4} wrap={true}>{keywords.map((k, n) => <Tag key={n} variant='outlined'>{k}</Tag>)}</Flex>
						: null
				}
				<AbilityInfoPanel ability={props.ability} hero={props.hero} />
				{(props.ability.sections || []).map(getSection)}
				{
					rollModifiers.length > 0 ?
						<div>
							<HeaderText>Roll Modifiers</HeaderText>
							{rollModifiers.map(f => <RollModifierPanel key={f.id} modifier={f} />)}
						</div>
						: null
				}
				{
					keywords.includes(AbilityKeyword.Charge) && (props.ability.id !== AbilityData.freeStrikeMelee.id) ?
						<Alert
							type='info'
							showIcon={true}
							title='This ability can be used in place of a melee free strike when you take the Charge action.'
						/>
						: null
				}
			</div>
		</ErrorBoundary>
	);
};
