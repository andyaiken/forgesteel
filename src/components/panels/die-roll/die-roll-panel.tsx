import { Alert, Button, Drawer, Flex, Segmented, Slider, Statistic } from 'antd';
import { ReactNode, RefObject, useEffect, useRef, useState } from 'react';
import { BarChartOutlined } from '@ant-design/icons';
import { Collections } from '@/utils/collections';
import { CreatureLogic } from '@/logic/creature-logic';
import { DiceThrow } from '@/components/panels/dice-stage/dice-throw';
import { DieResult } from '@/models/die-result';
import { DieType } from '@/enums/die-type';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { HistogramPanel } from '@/components/panels/histogram/histogram-panel';
import { Modal } from '@/components/modals/modal/modal';
import { Monster } from '@/models/monster';
import { Random } from '@/utils/random';
import { RollLogic } from '@/logic/roll-logic';
import { RollState } from '@/enums/roll-state';
import { useOptions } from '@/contexts/data-context';

import './die-roll-panel.scss';

interface Props {
	type: 'Power Roll' | 'Saving Throw';
	modifiers: number[];
	rollState: RollState;
	creature: Hero | Monster | null;
	onRollStateChange: (value: RollState) => void;
	// Called with the tier rolled; and with no tier when dice are thrown, until they come to rest
	onRoll?: (tier: number | null, critical: boolean) => void;
	// Give this to roll from somewhere else (the header of an ability's power roll, say): the panel then has no button of its own
	rollRef?: RefObject<(() => void) | null>;
}

export const DieRollPanel = (props: Props) => {
	const [ showOdds, setShowOdds ] = useState<boolean>(false);
	const [ results, setResults ] = useState<number[]>([]);
	const [ dice, setDice ] = useState<DieResult[] | null>(null);
	const [ rolling, setRolling ] = useState<boolean>(false);
	const options = useOptions();

	const roll = () => {
		const rolls: number[] = [];

		switch (props.type) {
			case 'Power Roll':
				rolls.push(Random.die(10), Random.die(10));
				break;
			case 'Saving Throw':
				rolls.push(Random.die(10));
				break;
		}

		setResults(rolls);

		if (options.show3DDice) {
			// The result is revealed once the dice come to rest
			setDice(rolls.map(r => ({ type: DieType.D10, value: r })));
			startRolling();
		} else {
			setTierResult(rolls, props.rollState);
		}
	};

	const rollRef = props.rollRef;
	useEffect(() => {
		if (rollRef) {
			rollRef.current = roll;
		}
	});

	// Rerolls one of the dice on the page
	const rerollRef = useRef<((index: number) => void) | null>(null);
	// The figures aren't shown while a die is in the air, so the button that rerolled it is gone, and the focus with it:
	// it goes back to that die's button when the die lands, unless the user has moved on
	const refocus = useRef<number | null>(null);
	const rowRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (rolling || (refocus.current === null)) {
			return;
		}
		const index = refocus.current;
		refocus.current = null;
		if (!document.activeElement || (document.activeElement === document.body)) {
			rowRef.current?.querySelectorAll<HTMLElement>('.die-reroll')[index]?.focus();
		}
	}, [ rolling ]);

	// While dice are in the air there's no result, so the last one stops being shown
	const startRolling = () => {
		setRolling(true);
		props.onRoll?.(null, false);
	};

	// Called after the first throw, and again after each die the user rerolls
	const onDiceSettled = (values: number[]) => {
		setResults(values);
		setRolling(false);
		setTierResult(values, props.rollState);
	};

	// A critical hit is 19 or 20 on the dice themselves
	const isCritical = (rolls: number[]) => (props.type === 'Power Roll') && (Collections.sum(rolls, r => r) >= 19);

	const getTier = (rolls: number[], rollState: RollState) => {
		// A critical hit is always tier 3, whatever is taken off the roll and even with a double bane
		if (isCritical(rolls)) {
			return 3;
		}

		const total = Collections.sum([ ...rolls, ...props.modifiers, RollLogic.getBonus(rollState) ], r => r);
		const tier = (total <= 11) ? 1 : (total <= 16) ? 2 : 3;

		switch (rollState) {
			case RollState.DoubleBane:
				return Math.max(1, tier - 1);
			case RollState.DoubleEdge:
				return Math.min(3, tier + 1);
		}

		return tier;
	};

	const setTierResult = (rolls: number[], rollState: RollState) => {
		if (props.onRoll) {
			props.onRoll(getTier(rolls, rollState), isCritical(rolls));
		}
	};

	// The dice flare for a critical hit, or for a tier 3 result
	const getFlourish = (values: number[]) => {
		if (props.type !== 'Power Roll') {
			return null;
		}

		return isCritical(values) ? 'crit' : (getTier(values, props.rollState) === 3) ? 'high' : null;
	};

	const getTierMessage = (rollState: RollState, type: string = 'Power Roll') => {
		if (type == 'Saving Throw') {
			return null;
		}

		switch (rollState) {
			case RollState.DoubleEdge:
				return 'Move the result up one tier.';
			case RollState.DoubleBane:
				return 'Move the result down one tier.';
		}

		return null;
	};

	const bonus = RollLogic.getBonus(props.rollState, props.type);
	const tierMessage = getTierMessage(props.rollState, props.type);

	const total = Collections.sum([ ...results, ...props.modifiers, bonus ], r => r);

	let max: number;
	const marks: Record<string | number, ReactNode> = {};
	switch (props.type) {
		case 'Power Roll':
			max = 20;
			marks[1] = <div className='ds-text dimmed-text small-text'>1</div>;
			marks[11.5] = <div className='ds-text dimmed-text small-text'>-</div>;
			marks[16.5] = <div className='ds-text dimmed-text small-text'>-</div>;
			marks[20] = <div className='ds-text dimmed-text small-text'>20</div>;
			break;
		case 'Saving Throw':
			max = 10;
			marks[1] = <div className='ds-text dimmed-text small-text'>1</div>;
			marks[(props.creature ? CreatureLogic.getSaveThreshold(props.creature) : 6) - 0.5] = <div className='ds-text dimmed-text small-text'>-</div>;
			marks[10] = <div className='ds-text dimmed-text small-text'>10</div>;
			break;
	}

	return (
		<>
			<div className='die-roll-panel'>
				{
					props.type === 'Power Roll' ?
						<Flex align='center' justify='space-evenly'>
							<Segmented
								className='roll-state-selector'
								options={[
									RollState.DoubleBane,
									RollState.Bane,
									RollState.Standard,
									RollState.Edge,
									RollState.DoubleEdge
								]}
								value={props.rollState}
								onChange={rs => {
									if ((results.length > 0) && !rolling) {
										setTierResult(results, rs);
									}
									props.onRollStateChange(rs);
								}}
							/>
							<Button title='Odds' icon={<BarChartOutlined />} onClick={() => setShowOdds(true)} />
						</Flex>
						: null
				}
				{
					props.rollRef ?
						null
						:
						<Button type='primary' block={true} onClick={roll}>
							{(props.type === 'Power Roll') ? 'Roll 2d10' : 'Roll 1d10' }
						</Button>
				}
				{
					dice ?
						<DiceThrow dice={dice} onSettled={onDiceSettled} onReroll={startRolling} getFlourish={getFlourish} rerollRef={rerollRef} />
						: null
				}
				{
					(results.length > 0) && !rolling ?
						<div className='result-row' ref={rowRef}>
							{
								(props.type === 'Power Roll') ?
									results.map((r, n) => (
										// With dice on the page, a die's own figure rerolls it, as a click on the die does
										dice && options.show3DDice ?
											<button
												key={n}
												type='button'
												className='die-reroll'
												data-for-dice={true}
												title='Reroll this die'
												aria-label={`d10: ${r}. Reroll this die`}
												onClick={() => {
													refocus.current = n;
													rerollRef.current?.(n);
												}}
											>
												<Statistic title='d10' value={r} />
											</button>
											:
											<Statistic key={n} title='d10' value={r} />
									))
									: null
							}
							{(props.type === 'Power Roll') ? props.modifiers.filter(m => m !== 0).map((m, n) => <Statistic key={n} title='Modifier' value={`${m >= 0 ? '+' : ''}${m}`} />) : null}
							{(props.type === 'Power Roll') && bonus ? <Statistic title={bonus > 0 ? 'Edge' : 'Bane'} value={`${bonus >= 0 ? '+' : ''}${bonus}`} /> : null}
							<Statistic className='total' title='Total' value={total} />
						</div>
						: null
				}
				{
					(results.length > 0) && !rolling ?
						<Slider
							range={true}
							marks={marks}
							min={Math.min(1, total)}
							max={Math.max(max, total)}
							value={[ total ]}
							styles={{
								track: {
									background: 'transparent'
								}
							}}
							tooltip={{ open: false }}
						/>
						: null
				}
				{
					// A critical hit is tier 3 whatever the roll's state, so there's no tier to move
					tierMessage && (rolling || !isCritical(results)) ?
						<Alert
							type='warning'
							showIcon={true}
							title={tierMessage}
						/>
						: null
				}
				{
					!rolling && isCritical(results) ?
						<Alert
							type='success'
							showIcon={true}
							title='Critical hit!'
						/>
						: null
				}
				{
					(props.type === 'Saving Throw') && !rolling && (total > 0) ?
						<Alert
							type='info'
							showIcon={true}
							title={`This roll would usually indicate a ${total >= (props.creature ? CreatureLogic.getSaveThreshold(props.creature) : 6) ? 'success' : 'failure'}.`}
						/>
						: null
				}
			</div>
			<Drawer open={showOdds} onClose={() => setShowOdds(false)} closeIcon={null} size={500}>
				<Modal
					content={
						<div style={{ padding: '0 20px 20px 20px' }}>
							<HeaderText>Odds</HeaderText>
							<div className='ds-text'>
								{
									[
										'2d10',
										props.rollState.toLowerCase(),
										...props.modifiers
											.filter(mod => mod !== 0)
											.map(mod => `${mod >= 0 ? '+' : ''}${mod}`)
									].join(', ')
								}
							</div>
							<HistogramPanel
								min={1}
								values={RollLogic.getOdds(props.modifiers, props.rollState, props.type)}
								showPercentages={true}
								getLabel={x => {
									switch (x) {
										case 4:
											return 'Crit';
										default:
											return `Tier ${x}`;
									}
								}}
							/>
						</div>
					}
					onClose={() => setShowOdds(false)}
				/>
			</Drawer>
		</>
	);
};
