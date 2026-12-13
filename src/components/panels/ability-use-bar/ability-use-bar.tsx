import { Alert, Button, Segmented } from 'antd';
import { Ability } from '@/models/ability';
import { AbilityLogic } from '@/logic/ability-logic';
import { ROLL_STATES } from '@/components/modals/player-roll/player-roll-modal';
import { RollState } from '@/enums/roll-state';

import './ability-use-bar.scss';

interface Props {
	ability: Ability;
	// Who's using it, when that needs saying (a creature a player controls, or whoever the director is acting as)
	actorName?: string;
	rollState: RollState;
	onChangeRollState: (rollState: RollState) => void;
	// Its targets are minis on the shared map: how many are chosen, or null when there's no map to choose them on
	targetCount: number | null;
	// Whether whoever's using it has already taken their triggered action this round (if it's a triggered action, they're warned, but can still use it)
	reactionUsed?: boolean;
	onCancel: () => void;
	onUse: () => void;
}

/**
 * The bar shown while someone is using an ability: what it is, how many targets are chosen, its edges or banes, and buttons to cancel or use it;
 * and a warning when it's a triggered action and they've already taken one this round.
 */
export const AbilityUseBar = (props: Props) => {
	const hasRoll = props.ability.sections.some(s => s.type === 'roll');

	const getTargetText = () => {
		if (props.targetCount === null) {
			return 'There\'s no map shared, so there are no targets to choose';
		}
		if (props.targetCount === 0) {
			return 'Click minis on the map to choose its targets';
		}
		return `${props.targetCount} target${props.targetCount === 1 ? '' : 's'} chosen; click a mini to add or remove one`;
	};

	const getReactionWarning = () => {
		if (!props.reactionUsed || !AbilityLogic.usesReaction(props.ability)) {
			return null;
		}
		const text = props.actorName ?
			`${props.actorName} has already used a triggered action this round.`
			: 'You\'ve already used a triggered action this round.';
		return (
			<Alert
				className='ability-use-bar-warning'
				type='warning'
				showIcon={true}
				title={`${text} A creature can normally take only one each round.`}
			/>
		);
	};

	return (
		<div className='ability-use-bar'>
			{getReactionWarning()}
			<div className='ability-use-bar-text'>
				<div>
					{props.actorName ? <span>{props.actorName}: </span> : null}
					<b>{props.ability.name || 'Unnamed Ability'}</b>
					{props.ability.target ? <span className='ds-text dimmed-text'> · {props.ability.target}</span> : null}
				</div>
				<div className='ds-text dimmed-text'>{getTargetText()}</div>
			</div>
			{
				hasRoll ?
					<Segmented
						size='small'
						options={ROLL_STATES}
						value={props.rollState}
						onChange={props.onChangeRollState}
					/>
					: null
			}
			<div className='ability-use-bar-buttons'>
				<Button onClick={props.onCancel}>Cancel</Button>
				<Button type='primary' onClick={props.onUse}>{hasRoll ? 'Use and roll' : 'Use'}</Button>
			</div>
		</div>
	);
};
