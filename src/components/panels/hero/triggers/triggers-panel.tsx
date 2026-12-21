import { Ability } from '@/models/ability';
import { AbilityLogic } from '@/logic/ability-logic';
import { AbilityUsage } from '@/enums/ability-usage';
import { Field } from '@/components/controls/field/field';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { Sourcebook } from '@/models/sourcebook';
import { Space } from 'antd';

interface Props {
	hero: Hero;
	sourcebooks: Sourcebook[];
}

// A reminder of the events the player needs to watch out for: each triggered action, with its trigger
export const TriggersPanel = (props: Props) => {
	const getTrigger = (ability: Ability) => {
		const showTarget = ability.type.trigger.toLowerCase().includes('the target');
		const distance = ability.distance.map(d => AbilityLogic.getDistance(d, ability, props.hero)).join(' or ');

		return (
			<div key={ability.id}>
				{
					ability.type.trigger ?
						<Field
							compact={true}
							label={ability.name || 'Unnamed Ability'}
							value={ability.type.trigger}
						/>
						: null
				}
				{
					showTarget && distance ?
						<Field
							compact={true}
							label={ability.target !== distance ? 'Distance' : 'Distance / Target'}
							value={distance}
						/>
						: null
				}
				{
					showTarget && ability.target && (ability.target !== distance) ?
						<Field
							compact={true}
							label='Target'
							value={ability.target}
						/>
						: null
				}
			</div>
		);
	};

	const triggers = HeroLogic.getAbilities(props.hero, props.sourcebooks, []).filter(a => a.ability.type.usage === AbilityUsage.Trigger);
	if (triggers.length === 0) {
		return null;
	}

	return (
		<div className='overview-tile'>
			<HeaderText>Triggered Actions</HeaderText>
			<Space orientation='vertical'>
				{triggers.map(t => getTrigger(t.ability))}
			</Space>
		</div>
	);
};
