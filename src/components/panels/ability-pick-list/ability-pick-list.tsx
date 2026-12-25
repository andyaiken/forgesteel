import { Pill, ResourcePill } from '@/components/controls/pill/pill';
import { Ability } from '@/models/ability';
import { AbilityLogic } from '@/logic/ability-logic';
import { AbilityUsage } from '@/enums/ability-usage';
import { CreatureLogic } from '@/logic/creature-logic';
import { Empty } from '@/components/controls/empty/empty';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { Monster } from '@/models/monster';
import { PlayerRollLogic } from '@/logic/player-roll-logic';

import './ability-pick-list.scss';

interface Props {
	// Whose abilities they are: for what they cost, and their distances
	creature: Hero | Monster;
	abilities: { ability: Ability, source: string }[];
	onPick: (ability: Ability) => void;
}

// The groups the hero sheet uses, in its order
const GROUPS: { title: string, usages: AbilityUsage[] }[] = [
	{ title: 'Main Actions', usages: [ AbilityUsage.MainAction ] },
	{ title: 'Maneuvers', usages: [ AbilityUsage.Maneuver ] },
	{ title: 'Move Actions', usages: [ AbilityUsage.Move ] },
	{ title: 'Triggered Actions', usages: [ AbilityUsage.Trigger ] },
	{ title: 'Free Strikes', usages: [ AbilityUsage.FreeStrike ] },
	{ title: 'Other Abilities', usages: [ AbilityUsage.Other, AbilityUsage.NoAction ] }
];

/**
 * A creature's abilities, grouped as the hero sheet groups them, each a button to pick it.
 */
export const AbilityPickList = (props: Props) => {
	const hero = CreatureLogic.isHero(props.creature) ? props.creature : null;

	const getRow = (ability: Ability, source: string) => {
		// What it costs this hero, as the director will charge it
		// (the abilities listed already have the hero's customizations)
		const cost = PlayerRollLogic.getAbilityCost(ability, props.creature, true);
		return (
			<button
				key={ability.id}
				type='button'
				className='ability-pick-row'
				data-usage={AbilityLogic.getUsageMonogram(ability, hero ?? undefined) || undefined}
				data-cost={(ability.cost === 'signature') ? 'signature' : ((cost > 0) ? 'resource' : undefined)}
				data-resource-cost={cost || undefined}
				onClick={() => props.onPick(ability)}
			>
				<div className='ability-pick-row-header'>
					<b>{ability.name || 'Unnamed Ability'}</b>
					{
						ability.cost === 'signature' ?
							<Pill className='signature'>Signature</Pill>
							:
							(cost > 0) ? <ResourcePill value={cost} repeatable={ability.repeatable} /> : null
					}
				</div>
				<div className='ability-pick-row-details'>
					{[ ability.distance.map(d => AbilityLogic.getDistance(d, ability, hero ?? undefined)).join(' or '), ability.target, (source !== 'Standard') ? source : null ].filter(s => !!s).join(' · ')}
				</div>
				{ability.type.trigger ? <div className='ability-pick-row-details'>{ability.type.trigger}</div> : null}
			</button>
		);
	};

	if (props.abilities.length === 0) {
		return <Empty />;
	}

	return (
		<div className='ability-pick-list'>
			{
				GROUPS.map(group => {
					const abilities = props.abilities.filter(a => group.usages.includes(a.ability.type.usage));
					if (abilities.length === 0) {
						return null;
					}
					return (
						<div key={group.title} className='ability-pick-group'>
							<HeaderText level={3}>{group.title}</HeaderText>
							{abilities.map(a => getRow(a.ability, a.source))}
						</div>
					);
				})
			}
		</div>
	);
};
