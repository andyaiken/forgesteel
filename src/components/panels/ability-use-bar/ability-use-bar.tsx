import { Alert, Button, Segmented } from 'antd';
import { MinusOutlined, PlusOutlined } from '@ant-design/icons';
import { Ability } from '@/models/ability';
import { AbilityLogic } from '@/logic/ability-logic';
import { AbilitySpend } from '@/models/player-chat';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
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
	// What's spent on it beyond its own cost, and what it's all paid from: give these to have its extra costs (and a hero's surges) chosen here
	spend?: AbilitySpend;
	onChangeSpend?: (spend: AbilitySpend) => void;
	// What pays for it (a hero's heroic resource, or an encounter's malice), and what it all comes to with the extra costs chosen
	purse?: { name: string, value: number, canBeNegative: boolean, total: number };
	// A hero's surges, and the damage each adds
	surges?: { value: number, each: number };
	onCancel: () => void;
	onUse: () => void;
}

/**
 * The bar shown while someone is using an ability: what it is, how many targets are chosen, its edges or banes, what's spent on it, and buttons to cancel or use it;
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

	// What's chosen, as far as the ability allows it
	const spend = PlayerRollLogic.sanitizeSpend(props.spend, props.ability);
	const change = (changes: Partial<AbilitySpend>) => props.onChangeSpend?.({ ...spend, ...changes });
	const setRider = (index: number, times: number) => change({ riders: spend.riders.map((r, n) => n === index ? times : r) });

	const getSpend = () => {
		if (!props.onChangeSpend) {
			return null;
		}

		const purse = props.purse;
		const roll = props.ability.sections.find(s => s.type === 'roll');
		const surges = props.surges && roll ? props.surges : null;
		const canDamage = !!surges && AbilityLogic.usesDamage(props.ability);
		const canPotency = !!surges && !!roll && AbilityLogic.usesPotency(roll.roll);
		const riders = purse ? props.ability.sections.flatMap((s, n) => PlayerRollLogic.isExtraCost(s) ? [ { section: s, index: n } ] : []) : [];
		const showSurges = !!surges && (canDamage || canPotency) && ((surges.value > 0) || (spend.surgeDamage > 0) || spend.surgePotency);
		if ((riders.length === 0) && !showSurges && !(purse && (purse.total > 0))) {
			return null;
		}

		const short = !!purse && (purse.total > 0) && !purse.canBeNegative && (purse.value < purse.total);
		const surgesLeft = surges ? surges.value - spend.surgeDamage - (spend.surgePotency ? 2 : 0) : 0;
		return (
			<div className='ability-use-bar-spend'>
				{
					riders.map(r => {
						const times = spend.riders[r.index] || 0;
						const name = r.section.name || 'Extra';
						const label = `${name} · ${r.section.value}${r.section.repeatable ? ' each' : ''}`;
						return r.section.repeatable ?
							<span key={r.index} className='spend-rider' title={r.section.effect}>
								<Button size='small' icon={<MinusOutlined />} aria-label={`Pay for ${name} one time fewer`} disabled={times <= 0} onClick={() => setRider(r.index, times - 1)} />
								<span className={times > 0 ? 'spend-rider-label chosen' : 'spend-rider-label'}>{label}{times > 0 ? ` ×${times}` : ''}</span>
								<Button size='small' icon={<PlusOutlined />} aria-label={`Pay for ${name} one more time`} disabled={times >= PlayerRollLogic.MAX_RIDER_TIMES} onClick={() => setRider(r.index, times + 1)} />
							</span>
							:
							<Button key={r.index} size='small' type={times > 0 ? 'primary' : 'default'} aria-pressed={times > 0} title={r.section.effect} onClick={() => setRider(r.index, times > 0 ? 0 : 1)}>
								{label}
							</Button>;
					})
				}
				{
					purse && (purse.total > 0) ?
						<span className={short ? 'spend-total short' : 'spend-total'} aria-live='polite'>
							{short ? `Costs ${purse.total} ${purse.name}, and there's only ${purse.value}: nothing will be spent` : `Costs ${purse.total} ${purse.name} (of ${purse.value})`}
						</span>
						: null
				}
				{
					showSurges && surges ?
						<span className='spend-surges'>
							<span className='ds-text dimmed-text'>Surges ({surges.value})</span>
							{
								canDamage ?
									<Segmented
										size='small'
										aria-label='Surges spent on extra damage'
										options={[ 0, 1, 2, 3 ].map(n => ({ value: n, label: n === 0 ? 'None' : `+${n * surges.each} damage`, disabled: (n > spend.surgeDamage) && ((n - spend.surgeDamage) > surgesLeft) }))}
										value={spend.surgeDamage}
										onChange={n => change({ surgeDamage: n })}
									/>
									: null
							}
							{
								canPotency ?
									<Button size='small' type={spend.surgePotency ? 'primary' : 'default'} aria-pressed={spend.surgePotency} disabled={!spend.surgePotency && (surgesLeft < 2)} title='Spend 2 surges to raise its potency by 1' onClick={() => change({ surgePotency: !spend.surgePotency })}>
										Potency +1
									</Button>
									: null
							}
							{(spend.surgeDamage > 0) || spend.surgePotency ? <span className='ds-text dimmed-text'>for the first target chosen</span> : null}
						</span>
						: null
				}
			</div>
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
			{getSpend()}
			<div className='ability-use-bar-buttons'>
				<Button onClick={props.onCancel}>Cancel</Button>
				<Button type='primary' onClick={props.onUse}>{hasRoll ? 'Use and roll' : 'Use'}</Button>
			</div>
		</div>
	);
};
