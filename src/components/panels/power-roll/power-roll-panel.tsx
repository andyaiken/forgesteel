import { Button, Segmented } from 'antd';
import { Ability } from '@/models/ability';
import { AbilityDistanceType } from '@/enums/ability-distance-type';
import { AbilityKeyword } from '@/enums/ability-keyword';
import { AbilityLogic } from '@/logic/ability-logic';
import { BarChartOutlined } from '@ant-design/icons';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { Collections } from '@/utils/collections';
import { CreatureLogic } from '@/logic/creature-logic';
import { DamageType } from '@/enums/damage-type';
import { Field } from '@/components/controls/field/field';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { Markdown } from '@/components/controls/markdown/markdown';
import { Monster } from '@/models/monster';
import { PowerRoll } from '@/models/power-roll';
import { useChangeCount } from '@/hooks/use-change-count';
import { useState } from 'react';

import './power-roll-panel.scss';

interface Props {
	powerRoll: PowerRoll;
	ability?: Ability;
	creature?: Hero | Monster;
	test?: boolean;
	autoCalc?: boolean;
	highlightTier?: number;
	// Whether the rolled tier came from a critical hit
	highlightCritical?: boolean;
	odds?: number[];
	// Give this to have the header roll the dice: where the bonus has been worked out, the button is in place of the characteristics it came from
	onRoll?: () => void;
	// Surges spent on the roll: the damage they add, and how much they raise its potencies by (shown in the tiers where they've been worked out)
	surges?: { damage: number, potency: number };
}

export const PowerRollPanel = (props: Props) => {
	// Whether the lit row has changed since the card was shown: a row that's lit from the start doesn't arrive
	const lit = useChangeCount(`${props.highlightTier ?? ''} ${props.highlightCritical ? 'critical' : ''}`);
	const [ distance, setDistance ] = useState<AbilityDistanceType | undefined>(props.ability && props.ability.distance.length > 1 ? props.ability.distance[0].type : undefined);
	const [ showOdds, setShowOdds ] = useState<boolean>(false);

	// The roll on the left of the header, and the characteristic it uses on the right
	const getHeader = (): { roll: string, characteristic: string, worked?: boolean } => {
		if (props.test) {
			if (props.powerRoll.characteristic.length === 0) {
				return { roll: 'Test', characteristic: '' };
			}
			if (props.powerRoll.characteristic.length === 5) {
				return { roll: 'Highest Characteristic Test', characteristic: '' };
			}
			return { roll: `${props.powerRoll.characteristic.join(' or ')} Test`, characteristic: '' };
		}

		let rollCharacteristics = props.powerRoll.characteristic;
		if (props.ability) {
			rollCharacteristics = AbilityLogic.getPowerRollCharacteristics(props.ability, props.creature);
		}
		const characteristic = rollCharacteristics.length === 5 ? 'Highest Characteristic' : rollCharacteristics.join(' or ');

		if ((CreatureLogic.isHero(props.creature) || (CreatureLogic.isMonster(props.creature) && props.creature.retainer)) && props.autoCalc) {
			let bonus;
			if (props.ability) {
				bonus = AbilityLogic.getPowerRollBonusValue(props.ability, props.creature);
			} else {
				const values = props.powerRoll.characteristic.map(ch => CreatureLogic.getCharacteristic(props.creature, ch));
				bonus = Collections.max(values, v => v) || 0;
			}
			const sign = bonus >= 0 ? '+' : '';
			return { roll: `2d10 ${sign} ${bonus}`, characteristic: characteristic, worked: true };
		}

		if (rollCharacteristics.length > 0) {
			return { roll: 'Power Roll', characteristic: characteristic };
		}

		const sign = props.powerRoll.bonus >= 0 ? '+' : '';
		return { roll: `Power Roll ${sign} ${props.powerRoll.bonus}`, characteristic: '' };
	};

	const getFooter = () => {
		if (props.test) {
			return null;
		}

		if (props.creature && props.ability) {
			const sections = [];

			// #region Kits

			if (CreatureLogic.isHero(props.creature)) {
				const keywords = AbilityLogic.getKeywords(props.ability, props.creature);
				let isMelee = keywords.includes(AbilityKeyword.Melee) && keywords.includes(AbilityKeyword.Weapon);
				let isRanged = keywords.includes(AbilityKeyword.Ranged) && keywords.includes(AbilityKeyword.Weapon);
				if (props.autoCalc && distance) {
					isMelee = distance === AbilityDistanceType.Melee;
					isRanged = distance === AbilityDistanceType.Ranged;
				}

				const kitBonuses = [
					isMelee ? HeroLogic.getKitDamageBonus(props.creature, 'melee') : null,
					isRanged ? HeroLogic.getKitDamageBonus(props.creature, 'ranged') : null
				].filter(bonus => bonus !== null);

				// Auto-calculated rolls already include the selected mode's bonus. If the ability
				// has no selected mode, keep both applicable bonuses visible as a reference.
				const showKitBonuses = !props.autoCalc || (isMelee && isRanged);
				if (showKitBonuses) {
					kitBonuses.forEach((bonus, n) => {
						const format = (value: number) => value > 0 ? `+${value}` : `${value}`;
						sections.push(
							<Field
								key={`kit-${n}`}
								label={`${bonus.name}`}
								value={`${format(bonus.tier1)} / ${format(bonus.tier2)} / ${format(bonus.tier3)} ${bonus.type} damage`}
							/>
						);
					});
				}
			}

			// #endregion

			// #region Damage bonuses

			if (!props.autoCalc && CreatureLogic.isHero(props.creature)) {
				HeroLogic
					.getFeatureDamageBonuses(props.creature, props.ability, distance)
					.forEach((bonus, n) => {
						const sign = bonus.value >= 0 ? '+' : '';
						const type = (bonus.type && (bonus.type !== DamageType.Damage)) ? `${bonus.type.toLowerCase()} ` : '';
						const value = `${sign}${bonus.value} ${type}damage`;
						sections.push(<Field key={`feature-${n}`} label={bonus.feature} value={value} />);
					});
			}

			// #endregion

			// #region Potency

			if (!props.autoCalc && CreatureLogic.isHero(props.creature)) {
				const usesPotency = AbilityLogic.usesPotency(props.powerRoll);
				if (usesPotency) {
					const weak = HeroLogic.getPotency(props.creature, 'weak');
					const avg = HeroLogic.getPotency(props.creature, 'average');
					const strong = HeroLogic.getPotency(props.creature, 'strong');
					sections.push(
						<Field
							key='potency'
							label='Potency'
							value={`weak ${weak}, average ${avg}, strong ${strong}`}
						/>
					);
				}
			}

			// #endregion

			if (sections.length > 0) {
				return (
					<div>
						{sections}
					</div>
				);
			}
		}

		return null;
	};

	// The rolled tier's row is lit; tier 3 more brightly, and in gold if it was a critical hit
	const getRowClass = (tier: number) => {
		if (props.highlightTier !== tier) {
			return 'power-roll-row';
		}

		return `power-roll-row highlight-row${lit > 0 ? ' lit' : ''}${tier === 3 ? ' top' : ''}${props.highlightCritical ? ' critical' : ''}`;
	};

	const getTier = (tier: number, value: string) => {
		if (props.autoCalc && props.ability) {
			const effect = AbilityLogic.getTierEffectCreature(value, tier, props.ability, distance, props.creature);
			return props.surges ? AbilityLogic.addSurges(effect, props.surges.damage, props.surges.potency) : effect;
		}

		return value;
	};

	const header = getHeader();
	const footer = getFooter();

	return (
		<div className='power-roll-panel'>
			<div className='power-roll-row power-roll-header'>
				<div className='power-roll-title'>{header.roll}</div>
				{header.characteristic && !(props.onRoll && header.worked) ? <div className='power-roll-characteristic'>{header.characteristic}</div> : null}
				<div className='power-roll-buttons' onClick={e => e.stopPropagation()} hidden={!props.onRoll && !props.odds && !(props.autoCalc && props.ability && (props.ability.distance.length > 1))}>
					<ButtonGroup
						buttons={[
							props.onRoll ?
								{
									type: 'control',
									control: (
										<Button
											key='roll'
											className='power-roll-button'
											type='text'
											title={header.worked && header.characteristic ? `Roll ${header.roll} (${header.characteristic})` : 'Roll 2d10'}
											onClick={() => props.onRoll?.()}
										>
											Roll
										</Button>
									)
								}
								: null,
							props.autoCalc && props.ability && (props.ability.distance.length > 1) ?
								{
									type: 'control',
									control: (
										<Segmented
											key='distance'
											options={props.ability.distance.map(d => d.type)}
											value={distance}
											onChange={setDistance}
										/>
									)
								}
								: null,
							props.odds ?
								{
									type: 'button',
									tooltip: 'Odds',
									icon: <BarChartOutlined style={showOdds ? { color: 'var(--fs-accent)' } : undefined} />,
									onClick: () => setShowOdds(!showOdds)
								}
								: null
						]}
					/>
				</div>
			</div>
			<div className={getRowClass(1)}>
				<div className='tier'>!</div>
				<div className='effect'><Markdown text={getTier(1, props.powerRoll.tier1)} /></div>
				{showOdds && props.odds ? <div className='odds'>{props.odds.filter(n => n === 1).length}%</div> : null}
			</div>
			<div className={getRowClass(2)}>
				<div className='tier'>@</div>
				<div className='effect'><Markdown text={getTier(2, props.powerRoll.tier2)} /></div>
				{showOdds && props.odds ? <div className='odds'>{props.odds.filter(n => n === 2).length}%</div> : null}
			</div>
			<div className={getRowClass(3)}>
				<div className='tier'>#</div>
				<div className='effect'><Markdown text={getTier(3, props.powerRoll.tier3)} /></div>
				{showOdds && props.odds ? <div className='odds'>{props.odds.filter(n => n === 3).length}%</div> : null}
			</div>
			{footer ? <div className='power-roll-row power-roll-footer'>{footer}</div> : null}
		</div>
	);
};
