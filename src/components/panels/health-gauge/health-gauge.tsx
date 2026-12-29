import { CSSProperties, ReactNode, useState } from 'react';
import { BumpingValue } from '@/components/controls/bumping-value/bumping-value';
import { CountingNumber } from '@/components/controls/counting-number/counting-number';
import { Format } from '@/utils/format';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { useChangeCount } from '@/hooks/use-change-count';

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

/**
 * A creature's Stamina as a track with a marker on it, and its Recoveries as pips.
 * When the Stamina changes, the number counts to its new value, the stretch of track the marker crossed stays lit for a beat
 * and then drains toward the marker, and a new state (winded, dying) is stamped in. How much it moves follows the Motion option.
 */
export const HealthGauge = (props: Props) => {
	const max = props.stamina ? props.stamina.staminaMax : 0;
	// Stamina can't go below the point where the creature dies: 0, unless it can be dying
	const lowest = Math.min(props.stamina?.staminaMin ?? 0, 0);
	const current = Math.max(max - (props.stamina ? props.stamina.staminaDamage : 0), lowest);
	const winded = Math.floor(max / 2);
	const currentBand = (current <= 0) ? 'dying' : (current <= winded) ? 'winded' : 'healthy';

	// A minion squad loses a minion each time the pool drops past that minion's share
	const sections = (props.stamina?.sections || []).filter(s => s > 0);
	const sectionEnds = sections.map((_, n) => sections.slice(0, n + 1).reduce((sum, s) => sum + s, 0));
	const isSquad = sections.length > 0;
	const sectionsLeft = sectionEnds.filter((end, n) => current > end - sections[n]).length;

	// The part of the track the marker is in: for a squad, half its pool means nothing, but each minion lost does
	const stretch = isSquad ? `${sectionsLeft}` : currentBand;

	// What was drawn last time, to know when the Stamina has just changed, where the marker has come from, and whether that change took it into another stretch
	const [ seen, setSeen ] = useState({ current: current, cameFrom: current, changes: 0, stretch: stretch, crossed: false, crossings: 0 });
	if (seen.current !== current) {
		const crossed = seen.stretch !== stretch;
		setSeen({ current: current, cameFrom: seen.current, changes: seen.changes + 1, stretch: stretch, crossed: crossed, crossings: seen.crossings + (crossed ? 1 : 0) });
	}
	// Whether it has just crossed into another band or state: become winded, started dying, died, or come back from any of them.
	// Being injured isn't one of these: it has no label, and any first hit would count
	const bandChanges = useChangeCount(`${currentBand} ${props.stamina && ![ 'healthy', 'injured' ].includes(props.stamina.state) ? props.stamina.state : ''}`);

	// Whether temporary Stamina has just been gained, so that it can be seen to arrive
	const temp = props.staminaTemp ? Math.max(props.staminaTemp.staminaTemp, 0) : 0;
	const [ seenTemp, setSeenTemp ] = useState({ temp: temp, gains: 0 });
	if (seenTemp.temp !== temp) {
		setSeenTemp({ temp: temp, gains: temp > seenTemp.temp ? seenTemp.gains + 1 : seenTemp.gains });
	}

	// When several Recoveries come back at once (after a respite), they come back one after another
	const recoveriesMax = props.recoveries ? props.recoveries.recoveriesMax : 0;
	const recoveriesLeft = props.recoveries ? Math.max(props.recoveries.recoveriesMax - props.recoveries.recoveriesUsed, 0) : 0;
	const [ seenRecoveries, setSeenRecoveries ] = useState({ left: recoveriesLeft, cameFrom: recoveriesLeft });
	if (seenRecoveries.left !== recoveriesLeft) {
		setSeenRecoveries({ left: recoveriesLeft, cameFrom: seenRecoveries.left });
	}
	const regained = recoveriesLeft - seenRecoveries.cameFrom;
	const refilled = regained > 1;

	if (!props.stamina) {
		return null;
	}

	// The track runs from the lowest Stamina the creature can have up to its maximum, and then any temporary Stamina
	const from = lowest;
	const to = Math.max(max + temp, current, 1);
	const pct = (value: number) => `${100 * (Math.min(Math.max(value, from), to) - from) / (to - from)}%`;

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
	// The stretch of track the marker has just crossed
	const trail = (seen.changes > 0) && (seen.cameFrom !== current) ?
		{ from: Math.min(seen.cameFrom, current), to: Math.max(seen.cameFrom, current), type: current < seen.cameFrom ? 'lost' : 'regained' }
		: null;

	// With a lot of minions the numbers would run into each other
	const marks = isSquad ? ((sections.length <= 8) ? [ 0, ...sectionEnds ] : [ 0, max ]) : [ from, 0, winded, max ];
	const ticks = [ ...new Set(marks) ];

	const stateName = [ 'healthy', 'injured' ].includes(props.stamina.state) ? null : props.stamina.state;

	const getPip = (n: number) => {
		const order = n - seenRecoveries.cameFrom;
		const inTurn = refilled && (order >= 0) && (n < recoveriesLeft);
		return (
			<div
				key={n}
				className={n < recoveriesLeft ? (inTurn ? 'pip in-turn' : 'pip') : 'pip used'}
				// However many there are, the last isn't long after the first
				style={inTurn ? { '--pip-delay': `${Math.round(order * Math.min(70, 600 / regained))}ms` } as CSSProperties : undefined}
			/>
		);
	};
	const pips = recoveriesMax <= 20 ?
		<div className='pips' role='img' aria-label={`${recoveriesLeft} of ${recoveriesMax} Recoveries left`}>
			{Array.from({ length: recoveriesMax }, (_, n) => getPip(n))}
		</div>
		: null;

	return (
		<div className={[ 'health-gauge', props.stamina.state === 'dying' ? 'dying' : '', refilled && (current === max) ? 'refilled' : '' ].filter(c => !!c).join(' ')}>
			<HeaderText
				style={{ margin: 'unset' }}
				extra={
					<div className='gauge-summary'>
						{stateName ? <div key={bandChanges} className={`gauge-state ${currentBand} ${bandChanges > 0 ? 'stamped' : ''}`}>{Format.capitalize(stateName)}</div> : null}
						{isSquad ? <div className='gauge-state'>{sectionsLeft} of {sections.length} minions</div> : null}
						<div className='gauge-value'>
							<span className='gauge-number stamina'><CountingNumber value={current} showChange={true} /></span>
							<span className='gauge-max'>/ <CountingNumber value={max} /></span>
							{temp > 0 ? <span className='gauge-temp'>+<BumpingValue value={temp} /> temp</span> : null}
						</div>
					</div>
				}
			>
				Stamina
			</HeaderText>
			<div
				// The track isn't remade for the jolt, so that the marker still slides; two names for one animation let it play again.
				// Only the change that took it into a worse stretch jolts it, not the ones after
				className={seen.crossed && trail && (trail.type === 'lost') ? `gauge-track jolted-${seen.crossings % 2}` : 'gauge-track'}
				role='img'
				aria-label={`Stamina ${current} of ${max}${temp > 0 ? `, with ${temp} temporary Stamina` : ''}${stateName ? `; ${stateName}` : ''}${isSquad ? `; ${sectionsLeft} of ${sections.length} minions left` : ''}`}
			>
				{
					bands.map(b => (
						<div
							key={(b.type === 'temp') ? `temp-${seenTemp.gains}` : b.key}
							className={`band ${b.type} ${b.lit ? 'current' : ''} ${(b.type === 'temp') && (seenTemp.gains > 0) ? 'gained' : ''}`}
							style={{ left: pct(b.from), width: `calc(${pct(b.to)} - ${pct(b.from)})` }}
						/>
					))
				}
				{
					trail ?
						<div
							key={seen.changes}
							className={`trail ${trail.type}`}
							style={{ left: pct(trail.from), width: `calc(${pct(trail.to)} - ${pct(trail.from)})` }}
						/>
						: null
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
										<span className='gauge-number'><CountingNumber value={recoveriesLeft} /></span>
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
