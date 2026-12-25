import { Ability, AbilitySectionField, AbilitySectionPackage, AbilitySectionRoll, AbilitySectionText } from '@/models/ability';
import { Alert, Flex, Popover, Space, Tag } from 'antd';
import { CSSProperties, Fragment, ReactNode, useEffect, useRef, useState } from 'react';
import { CheckOutlined, CopyOutlined, ThunderboltFilled, ThunderboltOutlined, UndoOutlined, WarningFilled } from '@ant-design/icons';
import { HeaderTag, HeaderText } from '@/components/controls/header-text/header-text';
import { Pill, ResourcePill } from '@/components/controls/pill/pill';
import { AbilityData } from '@/data/ability-data';
import { AbilityInfoPanel } from '@/components/panels/ability-info/ability-info-panel';
import { AbilityKeyword } from '@/enums/ability-keyword';
import { AbilityLogic } from '@/logic/ability-logic';
import { AbilityUsage } from '@/enums/ability-usage';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { Characteristic } from '@/enums/characteristic';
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
import { getMotion } from '@/utils/motion';
import { useChangeCount } from '@/hooks/use-change-count';
import { useClipboard } from '@/hooks/use-clipboard';
import { useOptions } from '@/contexts/data-context';

import './ability-panel.scss';

// Somewhere to pay for the ability from (a hero's heroic resource, an encounter's malice), and what has been paid so far
export interface AbilityPay {
	available: number;
	canBeNegative?: boolean;
	// How many times each cost has been paid: 'cost' for the ability's own, and 'field-n' for the nth of its sections
	paid: Record<string, number>;
	// For a moment after a paid cost goes back to being unpaid by itself, its button does nothing: a press then was meant to take the payment back
	settling?: boolean;
	// How many surges the hero has, to have them spent here too (on extra damage, or a higher potency): those are paid with the keys 'surge-damage' and 'surge-potency'
	surges?: number;
	// Pay a cost once more (times is 1) or take one payment back (-1); the element is what was pressed
	onPay: (key: string, amount: number, times: 1 | -1, element: HTMLElement) => void;
}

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
	// Give this to have the power roll's header roll the dice
	onRoll?: () => void;
	// Give this to make each cost a button that pays it
	pay?: AbilityPay;
	mode?: PanelMode;
	// How the conditions that affect the ability are shown: each spelled out in a box of its own or, where the card is one of many and they're explained elsewhere on screen, named on one line (and spelled out in each one's tooltip)
	warnings?: 'full' | 'brief';
	// A row is the ability at a glance, for a list on a small screen: its name, what it costs, and how and on whom it's used
	layout?: 'card' | 'row';
	style?: CSSProperties;
}

interface PayButtonProps {
	amount: number;
	repeatable: boolean;
	isPaid: boolean;
	canPay: boolean;
	settling: boolean;
	// What it says, in place of 'Pay' (or 'Paid') and the amount
	label?: ReactNode;
	paidLabel?: ReactNode;
	// What it does, in place of 'Pay' and the amount
	title?: string;
	// Whether it flares when it becomes affordable (it does unless this is false)
	flare?: boolean;
	onPress: (element: HTMLElement) => void;
}

// A cost as a button that pays it. Like a cost that's only shown, it lights up the moment it can be paid: at full it flares, at subtle it fades into its new colour.
// It's the same button throughout (it may have the focus), so the flare is played on it, not by putting a new one in its place
const PayButton = (props: PayButtonProps) => {
	const ref = useRef<HTMLButtonElement>(null);
	const changes = useChangeCount(props.canPay);
	useEffect(() => {
		// Only when it has just become affordable: not when it's shown, and not when a payment is taken back
		const button = ref.current;
		const motion = getMotion();
		if ((changes === 0) || (props.flare === false) || !button || !button.classList.contains('satisfied') || (motion === 'off')) {
			return;
		}

		const before = { borderColor: getComputedStyle(button).getPropertyValue('--fs-accent').trim() || 'rgb(30, 91, 184)', backgroundColor: 'rgb(230, 244, 255)', color: 'rgb(9, 88, 217)' };
		const flare = (motion === 'full') ?
			button.animate([
				{ ...before, transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(22, 119, 0, 0.6)', transformOrigin: 'left center' },
				{ transform: 'scale(1.15)', boxShadow: '0 0 0 0 rgba(22, 119, 0, 0.6)', transformOrigin: 'left center', offset: 0.35 },
				{ transform: 'scale(1)', boxShadow: '0 0 0 8px rgba(22, 119, 0, 0)', transformOrigin: 'left center' }
			], { duration: 600, easing: 'ease-out' })
			:
			button.animate([ before, {} ], { duration: 300, easing: 'ease-out' });
		return () => flare.cancel();
	}, [ changes, props.flare ]);

	return (
		<button
			ref={ref}
			type='button'
			className={props.isPaid ? 'pill pay-button paid' : props.canPay ? 'pill pay-button satisfied' : 'pill pay-button'}
			disabled={props.settling || (!props.isPaid && !props.canPay)}
			aria-pressed={props.repeatable ? undefined : props.isPaid}
			title={props.title ?? (props.isPaid ? `Paid ${props.amount}: press to take it back` : props.canPay ? `Pay ${props.amount}` : `Not enough to pay ${props.amount}`)}
			onClick={e => props.onPress(e.currentTarget)}
		>
			{props.isPaid ? <><CheckOutlined /> {props.paidLabel ?? <>Paid {props.amount}</>}</> : (props.label ?? <>Pay {props.amount}{props.repeatable ? '+' : null}</>)}
		</button>
	);
};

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

	// A cost: a button that pays it, where there's something to pay from.
	// One that's paid once is taken back by pressing it again; one that can be paid over and over counts up, with a button beside it to take one back
	const getCostPill = (key: string, amount: number, repeatable: boolean | undefined, satisfied: boolean | undefined, units?: string) => {
		const pay = props.pay;
		if (!pay) {
			return <ResourcePill value={amount} units={units} repeatable={repeatable} satisfied={satisfied} />;
		}

		const times = pay.paid[key] || 0;
		const canPay = !!pay.canBeNegative || (pay.available >= amount);
		const isPaid = !repeatable && (times > 0);
		return (
			<span className='ability-pay' onClick={e => e.stopPropagation()}>
				<PayButton amount={amount} repeatable={!!repeatable} isPaid={isPaid} canPay={canPay} settling={!!pay.settling} onPress={element => pay.onPay(key, amount, isPaid ? -1 : 1, element)} />
				{
					repeatable && (times > 0) ?
						<>
							<span className='pay-times'>×{times}</span>
							<button type='button' className='pay-undo' title={`Take back ${amount}`} aria-label={`Take back ${amount}`} onClick={e => pay.onPay(key, amount, -1, e.currentTarget)}>
								<UndoOutlined />
							</button>
						</>
						: null
				}
			</span>
		);
	};

	// Surges are spent on the ability's first roll, if it has more than one
	const firstRoll = props.ability.sections.findIndex(s => s.type === 'roll');

	// What the surges spent on the roll add to it
	const getSurgeDamage = (hero: Hero) => Math.max(...[ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ].map(ch => HeroLogic.getCharacteristic(hero, ch)));
	const getSurgesSpent = () => {
		const pay = props.pay;
		if (!pay || (pay.surges === undefined) || !props.hero) {
			return undefined;
		}
		const onDamage = pay.paid['surge-damage'] || 0;
		const onPotency = pay.paid['surge-potency'] || 0;
		return (onDamage > 0) || (onPotency > 0) ? { damage: onDamage * getSurgeDamage(props.hero), potency: onPotency > 0 ? 1 : 0 } : undefined;
	};

	// Surges are spent on a roll: one to three for extra damage, each as much as the hero's highest characteristic, or two for a higher potency; either way, for one target
	const getSurges = (roll: AbilitySectionRoll['roll']) => {
		const pay = props.pay;
		if (!pay || (pay.surges === undefined) || !props.hero) {
			return null;
		}

		const hero = props.hero;
		const damage = AbilityLogic.usesDamage(props.ability);
		const potency = AbilityLogic.usesPotency(roll);
		const onDamage = pay.paid['surge-damage'] || 0;
		const onPotency = pay.paid['surge-potency'] || 0;
		if ((!damage && !potency) || ((pay.surges <= 0) && (onDamage === 0) && (onPotency === 0))) {
			return null;
		}

		const each = getSurgeDamage(hero);
		const effects = [
			onDamage > 0 ? `+${onDamage * each} damage` : '',
			onPotency > 0 ? 'potency +1' : ''
		].filter(e => !!e);

		return (
			<div className='ability-surges' onClick={e => e.stopPropagation()}>
				<span className='surges-label'>Surges</span>
				{
					damage ?
						<span className='ability-pay'>
							<PayButton
								amount={1}
								repeatable={true}
								isPaid={false}
								canPay={(pay.surges >= 1) && (onDamage < 3)}
								settling={!!pay.settling}
								label={<>1: +{each} damage</>}
								flare={false}
								title={onDamage >= 3 ? 'No more than 3 surges can be spent on damage' : (pay.surges >= 1) ? `Spend a surge: +${each} damage for one target` : 'No surges to spend'}
								onPress={element => pay.onPay('surge-damage', 1, 1, element)}
							/>
							{
								onDamage > 0 ?
									<>
										<span className='pay-times'>×{onDamage}</span>
										<button type='button' className='pay-undo' title='Take back a surge' aria-label='Take back a surge' onClick={e => pay.onPay('surge-damage', 1, -1, e.currentTarget)}>
											<UndoOutlined />
										</button>
									</>
									: null
							}
						</span>
						: null
				}
				{
					potency ?
						<span className='ability-pay'>
							<PayButton
								amount={2}
								repeatable={false}
								isPaid={onPotency > 0}
								canPay={pay.surges >= 2}
								settling={!!pay.settling}
								label='2: potency +1'
								paidLabel='Potency +1'
								title={onPotency > 0 ? 'Spent 2 surges: press to take them back' : (pay.surges >= 2) ? 'Spend 2 surges: potency +1 for one target' : 'Not enough surges'}
								onPress={element => pay.onPay('surge-potency', 2, onPotency > 0 ? -1 : 1, element)}
							/>
						</span>
						: null
				}
				{effects.length > 0 ? <span className='surges-effect' aria-live='polite'>{effects.join(' and ')} for one target</span> : null}
			</div>
		);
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
			return getCostPill('cost', cost, props.repeatable ?? props.ability.repeatable, props.hero && (cost <= resource), cost === 1 ? 'pt' : 'pts');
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
							section.value ? getCostPill(`field-${index}`, section.value, section.repeatable, props.hero && (cost <= resource)) : null
						}
						value={<Markdown text={parseText(section.effect)} useSpan={true} />}
					/>
				);
			}
			case 'roll': {
				return (
					<Fragment key={index}>
						<PowerRollPanel
							powerRoll={section.roll}
							ability={props.ability}
							creature={props.hero || props.monster}
							autoCalc={autoCalc}
							highlightTier={props.highlightTier}
							highlightCritical={props.highlightCritical}
							odds={props.odds}
							onRoll={props.onRoll}
							surges={index === firstRoll ? getSurgesSpent() : undefined}
						/>
						{index === firstRoll ? getSurges(section.roll) : null}
					</Fragment>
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
