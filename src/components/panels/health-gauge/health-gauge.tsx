import { Format } from '@/utils/format';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { ReactNode } from 'react';

import './health-gauge.scss';

interface Props {
	stamina?: {
		staminaMax: number;
		staminaDamage: number;
		// The lowest Stamina the creature can have before it dies, for a creature that can be dying (a hero); leave out for a creature that dies at 0
		staminaMin?: number;
		state: string;
		// For a minion squad: the Stamina each minion adds to the pool. The gauge is then split into a section for each minion, not into winded and healthy
		sections?: number[];
	};
	staminaTemp?: {
		staminaTemp: number;
	}
	recoveries?: {
		recoveriesMax: number;
		recoveriesUsed: number;
		// The Stamina regained by spending a Recovery; shown beside the count if given
		recoveryValue?: number;
	}
	// Controls to go directly under each gauge
	staminaControls?: ReactNode;
	recoveriesControls?: ReactNode;
	// Give this to put buttons beside the Recoveries gauge that spend a Recovery (without regaining Stamina) and regain one
	onChangeRecoveriesUsed?: (value: number) => void;
}

export const HealthGauge = (props: Props) => {
	if (!props.stamina) {
		return null;
	}

	const max = props.stamina.staminaMax;
	// Stamina can't go below the point where the creature dies: 0, unless it can be dying
	const lowest = Math.min(props.stamina.staminaMin ?? 0, 0);
	const current = Math.max(max - props.stamina.staminaDamage, lowest);
	const winded = Math.floor(max / 2);
	const temp = props.staminaTemp ? Math.max(props.staminaTemp.staminaTemp, 0) : 0;
	// The track runs from the lowest Stamina the creature can have up to its maximum, and then any temporary Stamina
	const from = lowest;
	const to = Math.max(max + temp, current, 1);
	const pct = (value: number) => `${100 * (Math.min(Math.max(value, from), to) - from) / (to - from)}%`;

	// A minion squad loses a minion each time the pool drops past that minion's share
	const sections = (props.stamina.sections || []).filter(s => s > 0);
	const sectionEnds = sections.map((_, n) => sections.slice(0, n + 1).reduce((sum, s) => sum + s, 0));
	const isSquad = sections.length > 0;
	const sectionsLeft = sectionEnds.filter((end, n) => current > end - sections[n]).length;

	const bands = (
		isSquad ?
			[
				...sectionEnds.map((end, n) => ({ key: `section-${n}`, type: 'healthy', from: end - sections[n], to: end, lit: current > end - sections[n] })),
				{ key: 'temp', type: 'temp', from: max, to: max + temp, lit: true }
			]
			:
			[
				{ key: 'dying', type: 'dying', from: from, to: 0, lit: current <= 0 },
				{ key: 'winded', type: 'winded', from: 0, to: winded, lit: (current > 0) && (current <= winded) },
				{ key: 'healthy', type: 'healthy', from: winded, to: max, lit: current > winded },
				{ key: 'temp', type: 'temp', from: max, to: max + temp, lit: true }
			]
	).filter(b => b.to > b.from);
	const currentBand = (current <= 0) ? 'dying' : (current <= winded) ? 'winded' : 'healthy';

	// With a lot of minions the numbers would run into each other
	const marks = isSquad ? ((sections.length <= 8) ? [ 0, ...sectionEnds ] : [ 0, max ]) : [ from, 0, winded, max ];
	const ticks = [ ...new Set(marks) ];

	const stateName = [ 'healthy', 'injured' ].includes(props.stamina.state) ? null : props.stamina.state;

	const recoveriesMax = props.recoveries ? props.recoveries.recoveriesMax : 0;
	const recoveriesLeft = props.recoveries ? Math.max(props.recoveries.recoveriesMax - props.recoveries.recoveriesUsed, 0) : 0;

	const pips = recoveriesMax <= 20 ?
		<div className='pips' role='img' aria-label={`${recoveriesLeft} of ${recoveriesMax} Recoveries left`}>
			{Array.from({ length: recoveriesMax }, (_, n) => <div key={n} className={n < recoveriesLeft ? 'pip' : 'pip used'} />)}
		</div>
		: null;

	return (
		<div className='health-gauge'>
			<HeaderText
				style={{ margin: 'unset' }}
				extra={
					<div className='gauge-summary'>
						{stateName ? <div className={`gauge-state ${currentBand}`}>{Format.capitalize(stateName)}</div> : null}
						{isSquad ? <div className='gauge-state'>{sectionsLeft} of {sections.length} minions</div> : null}
						<div className='gauge-value'>
							<span className='gauge-number'>{current}</span>
							<span className='gauge-max'>/ {max}</span>
							{temp > 0 ? <span className='gauge-temp'>+{temp} temp</span> : null}
						</div>
					</div>
				}
			>
				Stamina
			</HeaderText>
			<div
				className='gauge-track'
				role='img'
				aria-label={`Stamina ${current} of ${max}${temp > 0 ? `, with ${temp} temporary Stamina` : ''}${stateName ? `; ${stateName}` : ''}${isSquad ? `; ${sectionsLeft} of ${sections.length} minions left` : ''}`}
			>
				{
					bands.map(b => (
						<div
							key={b.key}
							className={`band ${b.type} ${b.lit ? 'current' : ''}`}
							style={{ left: pct(b.from), width: `calc(${pct(b.to)} - ${pct(b.from)})` }}
						/>
					))
				}
				<div className='marker' style={{ left: pct(current) }} />
			</div>
			<div className='gauge-ticks' aria-hidden={true}>
				{ticks.map(t => <div key={t} className='tick' style={{ left: pct(t) }}>{t}</div>)}
			</div>
			{props.staminaControls ? <div className='gauge-controls'>{props.staminaControls}</div> : null}
			{
				props.recoveries && (recoveriesMax > 0) ?
					<>
						<HeaderText
							extra={
								<div className='gauge-summary'>
									<div className='gauge-value'>
										<span className='gauge-number'>{recoveriesLeft}</span>
										<span className='gauge-max'>/ {recoveriesMax}</span>
										{props.recoveries.recoveryValue !== undefined ? <span className='gauge-temp'>+{props.recoveries.recoveryValue} Stamina</span> : null}
									</div>
								</div>
							}
						>
							Recoveries
						</HeaderText>
						{
							props.onChangeRecoveriesUsed ?
								<NumberSpin
									min={0}
									max={recoveriesMax}
									value={recoveriesLeft}
									onChange={value => props.onChangeRecoveriesUsed!(recoveriesMax - value)}
								>
									{pips ? <div className='gauge-recoveries spin-middle'>{pips}</div> : undefined}
								</NumberSpin>
								:
								pips ? <div className='gauge-recoveries'>{pips}</div> : null
						}
						{props.recoveriesControls ? <div className='gauge-controls'>{props.recoveriesControls}</div> : null}
					</>
					: null
			}
		</div>
	);
};
