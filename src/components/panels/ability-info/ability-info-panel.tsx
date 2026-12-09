import { Ability } from '@/models/ability';
import { AbilityLogic } from '@/logic/ability-logic';
import { AbilityUsage } from '@/enums/ability-usage';
import { FormatLogic } from '@/logic/format-logic';
import { Hero } from '@/models/hero';
import { Markdown } from '@/components/controls/markdown/markdown';
import { ReactNode } from 'react';

import './ability-info-panel.scss';

interface Props {
	ability: Ability;
	hero?: Hero;
}

export const AbilityInfoPanel = (props: Props) => {
	if ((props.ability.type.usage === AbilityUsage.NoAction) && (props.ability.distance.length === 0) && (props.ability.target === '') && (props.ability.type.trigger === '')) {
		return null;
	}

	const getBox = (label: string, value: ReactNode, className = '') => {
		return (
			<div className={`ability-info-box ${className}`}>
				<div className='ability-info-label'>{label}</div>
				<div className='ability-info-value'>{value}</div>
			</div>
		);
	};

	const distance = props.ability.distance.map(d => AbilityLogic.getDistance(d, props.ability, props.hero)).join(' or ');
	const monogram = AbilityLogic.getUsageMonogram(props.ability, props.hero);

	return (
		<div className='ability-info-panel'>
			{getBox('Action', FormatLogic.getAbilityType(props.ability.type), `usage-box type-${monogram || 'none'}`)}
			{
				distance ?
					getBox(props.ability.target !== distance ? 'Distance' : 'Distance / Target', <Markdown useSpan={true} text={distance} />)
					: null
			}
			{
				props.ability.target && (props.ability.target !== distance) ?
					getBox('Target', <Markdown useSpan={true} text={props.ability.target} />)
					: null
			}
			{
				props.ability.type.trigger ?
					getBox('Trigger', <Markdown useSpan={true} text={props.ability.type.trigger} />, 'full-width')
					: null
			}
		</div>
	);
};
