import { Pill, ResourcePill } from '@/components/controls/pill/pill';
import { Ability } from '@/models/ability';
import { AbilityLogic } from '@/logic/ability-logic';
import { AbilityUsage } from '@/enums/ability-usage';
import { Empty } from '@/components/controls/empty/empty';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { Modal } from '@/components/modals/modal/modal';
import { PlayerRollLogic } from '@/logic/player-roll-logic';

import './player-abilities-modal.scss';

interface Props {
	hero: Hero;
	abilities: { ability: Ability, source: string }[];
	onPick: (ability: Ability) => void;
	onClose: () => void;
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
 * A connected player's hero's abilities, to pick one to use at the table; with the hero's resources, to see what they can afford.
 */
export const PlayerAbilitiesModal = (props: Props) => {
	const resources = HeroLogic.getHeroicResources(props.hero).filter(r => r.type === 'heroic');

	const getRow = (ability: Ability, source: string) => {
		// What it costs this hero, as the director will charge it
		const cost = PlayerRollLogic.getAbilityCost(ability, props.hero);
		return (
			<button key={ability.id} type='button' className='player-ability-row' data-cost={cost || undefined} onClick={() => props.onPick(ability)}>
				<div className='player-ability-row-header'>
					<b>{ability.name || 'Unnamed Ability'}</b>
					{
						ability.cost === 'signature' ?
							<Pill>Signature</Pill>
							:
							(cost > 0) ? <ResourcePill value={cost} repeatable={ability.repeatable} /> : null
					}
				</div>
				<div className='player-ability-row-details'>
					{[ ability.distance.map(d => AbilityLogic.getDistance(d, ability, props.hero)).join(' or '), ability.target, (source !== 'Standard') ? source : null ].filter(s => !!s).join(' · ')}
				</div>
				{ability.type.trigger ? <div className='player-ability-row-details'>{ability.type.trigger}</div> : null}
			</button>
		);
	};

	return (
		<Modal
			content={
				<div className='player-abilities-modal'>
					<HeaderText level={1}>{props.hero.name || 'Your Hero'}</HeaderText>
					<div className='player-abilities-resources'>
						{resources.map(r => <div key={r.id}><span className='ds-text dimmed-text'>{r.name}</span> <b>{r.value}</b></div>)}
						<div><span className='ds-text dimmed-text'>Surges</span> <b>{props.hero.state.surges}</b></div>
					</div>
					{props.abilities.length === 0 ? <Empty /> : null}
					{
						GROUPS.map(group => {
							const abilities = props.abilities.filter(a => group.usages.includes(a.ability.type.usage));
							if (abilities.length === 0) {
								return null;
							}
							return (
								<div key={group.title} className='player-abilities-group'>
									<HeaderText>{group.title}</HeaderText>
									{abilities.map(a => getRow(a.ability, a.source))}
								</div>
							);
						})
					}
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
