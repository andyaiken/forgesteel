import { ArrowDownOutlined, ArrowUpOutlined, DownOutlined, MinusOutlined, PlusOutlined, UpOutlined } from '@ant-design/icons';
import { Button, Dropdown, Space, Tag } from 'antd';
import { CSSProperties, ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CountingHoldContext, CountingNumber } from '@/components/controls/counting-number/counting-number';
import { DiceThrow, MAX_DICE_THROWN } from '@/components/panels/dice-stage/dice-throw';
import { sendGain, sendPoured, sendSpent } from '@/components/controls/resource-tokens/resource-motes';
import { BumpingValue } from '@/components/controls/bumping-value/bumping-value';
import { Characteristic } from '@/enums/characteristic';
import { Condition } from '@/models/condition';
import { ConditionLogic } from '@/logic/condition-logic';
import { DieResult } from '@/models/die-result';
import { FeatureType } from '@/enums/feature-type';
import { Format } from '@/utils/format';
import { FormatLogic } from '@/logic/format-logic';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { HealthGauge } from '@/components/panels/health-gauge/health-gauge';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroModalType } from '@/enums/hero-modal-type';
import { HeroToken } from '@/components/panels/token/token';
import { Pill } from '@/components/controls/pill/pill';
import { Random } from '@/utils/random';
import { ResourceGainFrequency } from '@/enums/resource-gain-frequency';
import { ResourceTokens } from '@/components/controls/resource-tokens/resource-tokens';
import { RollLogic } from '@/logic/roll-logic';
import { RollModifierMarker } from '@/components/controls/roll-modifier-marker/roll-modifier-marker';
import { StaminaControls } from '@/components/panels/stamina-controls/stamina-controls';
import { Utils } from '@/utils/utils';
import { getMotion } from '@/utils/motion';
import { useLevelUps } from '@/hooks/use-level-ups';
import { useOptions } from '@/contexts/data-context';

import './header-panel.scss';

interface Props {
	hero: Hero;
	// A rail runs down the side of a wide window; a stack lies across the top of a narrower one
	mode: 'rail' | 'stack';
	// In a rail the vitals are a whole gauge, with its controls, unless this is set; in a stack they're always a single line
	compactVitals?: boolean;
	// Give this to have the line of vitals show only some of them: 'stamina', 'recoveries', or the ID of a heroic resource
	summaryOf?: string[];
	// With a sidebar on each side of the sheet the header is in two parts: who the hero is and their numbers on one side, and what changes during a fight (vitals, heroic resources and what earns them) on the other
	part?: 'identity' | 'vitals';
	// Give these when the vitals are a bar along the bottom of the sheet that opens a drawer: a click anywhere on them then opens or closes it
	expanded?: boolean;
	onToggle?: () => void;
	// Shown under the name: the hero's details, when the header is across the top of the sheet and there's nowhere else for them
	details?: ReactNode;
	onSelectCharacteristic: (characteristic: Characteristic) => void;
	onShowState: (state: HeroModalType) => void;
	// Leaves out what earns each resource: for a summary of the vitals that stands in for the whole of them
	noGains?: boolean;
	// Give this to make the whole gauge something to play from: Stamina, Recoveries, heroic resources and surges can then be changed where they're shown.
	// Without it they're only shown, and a click opens the drawer that changes them
	onChange?: (hero: Hero) => void;
}

interface Cell {
	key: string;
	label: string;
	// Used when the cell is too narrow for its label
	short?: string;
	value: ReactNode;
	prefix?: ReactNode;
	suffix?: ReactNode;
	title?: string;
	warning?: boolean;
	onClick?: () => void;
}

interface StatusTagsProps {
	stateName: string;
	band: string;
	conditions: Condition[];
}

// The hero's state (winded, dying) and the conditions on them, on one line: as many of the conditions as there's room to name, and a count of the rest
const StatusTags = (props: StatusTagsProps) => {
	const container = useRef<HTMLDivElement>(null);
	const measure = useRef<HTMLDivElement>(null);
	const [ limit, setLimit ] = useState<number>(props.conditions.length);
	const names = props.conditions.map(c => ConditionLogic.getName(c)).join('|');

	useLayoutEffect(() => {
		const fit = () => {
			if (!container.current || !measure.current) {
				return;
			}

			// What's measured is a copy of every tag that's never seen: the state (if any), each condition, and the count
			const gap = 3;
			const widths = Array.from(measure.current.children).map(e => (e as HTMLElement).offsetWidth);
			const stateWidth = props.stateName ? widths[0] + gap : 0;
			const conditionWidths = widths.slice(props.stateName ? 1 : 0, widths.length - 1);
			const countWidth = widths[widths.length - 1];
			const available = container.current.clientWidth - stateWidth;

			let count = conditionWidths.length;
			while (count > 0) {
				const used = conditionWidths.slice(0, count).reduce((sum, w) => sum + w + gap, 0) - gap;
				const rest = count < conditionWidths.length ? countWidth + gap : 0;
				if (used + rest <= available) {
					break;
				}
				count -= 1;
			}

			// A single condition is named even if it doesn't fit: its name is cut short, which says more than '+1' does
			setLimit((count === 0) && (conditionWidths.length === 1) ? 1 : count);
		};

		fit();
		const observer = new ResizeObserver(fit);
		if (container.current) {
			observer.observe(container.current);
		}
		return () => observer.disconnect();
	}, [ props.stateName, names ]);

	const getState = () => props.stateName ? <Tag className={`status-state ${props.band}`} variant='outlined'>{props.stateName}</Tag> : null;
	const getCondition = (c: Condition) => <Tag key={c.id} className='status-condition' color='orange' variant='outlined' title={ConditionLogic.getFullDescription(c)}>{ConditionLogic.getName(c)}</Tag>;
	const hidden = props.conditions.slice(limit);

	return (
		<div className='header-status fitted' ref={container}>
			{getState()}
			{props.conditions.slice(0, limit).map(getCondition)}
			{hidden.length > 0 ? <Tag color='orange' variant='outlined' title={hidden.map(c => ConditionLogic.getName(c)).join(', ')}>+{hidden.length}</Tag> : null}
			<div className='status-measure' ref={measure} aria-hidden={true}>
				{getState()}
				{props.conditions.map(getCondition)}
				<Tag color='orange' variant='outlined'>+{props.conditions.length}</Tag>
			</div>
		</div>
	);
};

// Who the hero is and the numbers that are needed whatever else is on screen: vitals, characteristics, resources and statistics
export const HeroHeaderPanel = (props: Props) => {
	const options = useOptions();

	// While something covers the sheet (a drawer the hero is being changed in, say), this goes on showing the hero as they were;
	// when the sheet is back in view it catches up, so that what changed is seen to change
	const held = useContext(CountingHoldContext);
	const [ shownHero, setShownHero ] = useState(props.hero);
	if (!held && (shownHero !== props.hero)) {
		setShownHero(props.hero);
	}
	const hero = held ? shownHero : props.hero;

	const showResources = () => props.onShowState(HeroModalType.Resources);
	const showVitals = () => props.onShowState(HeroModalType.Vitals);

	const staminaMax = HeroLogic.getStamina(hero);
	const staminaMin = HeroLogic.getDeadThreshold(hero);
	const stamina = Math.max(staminaMax - hero.state.staminaDamage, staminaMin);
	const staminaTemp = Math.max(hero.state.staminaTemp, 0);
	const state = HeroLogic.getCombatState(hero);
	const band = (stamina <= 0) ? 'dying' : (stamina <= HeroLogic.getWindedThreshold(hero)) ? 'winded' : 'healthy';
	const fraction = (staminaMax > staminaMin) ? (stamina - staminaMin) / (staminaMax - staminaMin) : 0;

	const recoveriesMax = HeroLogic.getRecoveries(hero);
	const recoveriesLeft = Math.max(recoveriesMax - hero.state.recoveriesUsed, 0);

	// The heroic resource (and an epic resource, for a hero who has one) changes as often as Stamina does, so it's shown with it
	const heroicResources = HeroLogic.getHeroicResources(hero);
	// In a rail with room for it, Stamina and Recoveries each have a section with a heading, and so does each of these
	const showGauge = (props.mode === 'rail') && !props.compactVitals;

	// #region Changes

	// With a way to save the hero, the gauge is where its numbers are changed as well as shown
	const live = !!props.onChange;
	const change = (fn: (copy: Hero) => void) => {
		if (props.onChange) {
			const copy = Utils.copy(props.hero);
			fn(copy);
			props.onChange(copy);
		}
	};

	const takeDamage = (value: number) => change(copy => HeroLogic.takeDamage(copy, value));
	const heal = (value: number) => change(copy => {
		copy.state.staminaDamage = Math.max(copy.state.staminaDamage - value, 0);
	});
	const addTemp = (value: number) => change(copy => {
		copy.state.staminaTemp += value;
	});
	// For when a Recovery is spent on something other than Stamina, and for putting one back
	const spendRecoveryOnly = () => change(copy => {
		copy.state.recoveriesUsed = Math.min(copy.state.recoveriesUsed + 1, HeroLogic.getRecoveries(copy));
	});
	const regainRecovery = () => change(copy => {
		copy.state.recoveriesUsed = Math.max(copy.state.recoveriesUsed - 1, 0);
	});
	const spendRecovery = () => change(copy => {
		copy.state.recoveriesUsed += 1;
		copy.state.staminaDamage = Math.max(copy.state.staminaDamage - HeroLogic.getRecoveryValue(copy), 0);
	});
	// The steppers change a value by one from what the hero has now, not from what's shown: while the sheet is catching up after being covered, what's shown can be behind
	const stepResource = (featureID: string, delta: number, min?: number) => change(copy => {
		HeroLogic.getFeatures(copy, false)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.HeroicResource)
			.filter(f => f.id === featureID)
			.forEach(f => f.data.value = (min === undefined) ? f.data.value + delta : Math.max(f.data.value + delta, min));
	});
	// As the Resources drawer does it: the gain is claimed by its position, as several can share a tag
	const gainResource = (featureID: string, gainIndex: number, value: number) => change(copy => {
		HeroLogic.getFeatures(copy, false)
			.map(f => f.feature)
			.filter(f => f.type === FeatureType.HeroicResource)
			.filter(f => f.id === featureID)
			.forEach(f => f.data.value += value);
		HeroLogic.getHeroicResources(copy)
			.filter(hr => hr.id === featureID)
			.flatMap(hr => hr.gains.filter((_, n) => n === gainIndex))
			.filter(g => g.frequency !== ResourceGainFrequency.AtWill)
			.forEach(g => g.used = true);
	});
	const stepSurges = (delta: number) => change(copy => {
		copy.state.surges = Math.max(copy.state.surges + delta, 0);
	});
	const gainSurges = (tag: string, value: number) => change(copy => {
		copy.state.surges += value;
		const gains = HeroLogic.getAllSurgeGains(copy).map(f => f.data);
		const tags = HeroLogic.getSurgeGainTags(gains, tag);
		gains
			.filter(g => tags.has(g.tag))
			.filter(g => g.frequency !== ResourceGainFrequency.AtWill)
			.forEach(g => g.used = true);
	});

	// As New Round in the Resources drawer: what can be gained once a round can be gained again
	const startRound = () => change(copy => HeroLogic.resetGains(copy, ResourceGainFrequency.OncePerRound));
	const roundGainsUsed = live && HeroLogic.getAllResourceGains(hero).some(g => g.used && (g.frequency === ResourceGainFrequency.OncePerRound));

	// As Start Encounter and End Encounter in the Resources drawer
	const startEncounter = () => change(copy => HeroLogic.startEncounter(copy));
	const endEncounter = () => change(copy => HeroLogic.endEncounter(copy));
	const heroicResourceName = heroicResources.find(hr => hr.type === 'heroic')?.name || 'Heroic Resource';

	// #endregion

	type Gain = { key: string, value: number | string, frequency: ResourceGainFrequency, trigger: string, condition?: string, description?: string, used?: boolean, onGain?: (value: number) => void };

	// Which gains have been claimed, to know which have just been given back (by a new round, say): those relight one after another
	const usedGains = [
		...heroicResources.flatMap(hr => hr.gains.map((g, n) => g.used ? `${hr.id}-${n}` : '')),
		...HeroLogic.getSurgeGains(hero).map(f => f.data.used ? `surges-${f.id}` : '')
	].filter(key => key !== '').join('|');
	const [ seenGains, setSeenGains ] = useState({ used: usedGains, relit: [] as string[] });
	if (seenGains.used !== usedGains) {
		const now = usedGains.split('|');
		setSeenGains({ used: usedGains, relit: seenGains.used.split('|').filter(key => (key !== '') && !now.includes(key)) });
	}

	// The last gain that was rolled for, so that what was rolled can be shown for a moment where the gain is
	const [ rolled, setRolled ] = useState<{ key: string, value: number } | null>(null);
	const rolledTimer = useRef<number | undefined>(undefined);

	const showRolled = (key: string, value: number) => {
		setRolled({ key: key, value: value });
		window.clearTimeout(rolledTimer.current);
		rolledTimer.current = window.setTimeout(() => setRolled(null), 2500);
	};

	// A claimed gain is seen to go to its counter, and the counter shows what it did until the gain lands
	const rootRef = useRef<HTMLDivElement>(null);
	const [ arriving, setArriving ] = useState<Record<string, number>>({});
	const findVital = (listKey: string) => Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[data-vital]') || []).find(e => e.getAttribute('data-vital') === listKey) || null;
	const makeGain = (listKey: string, gain: Gain, value: number) => {
		if (!gain.onGain) {
			return;
		}

		const section = findVital(listKey);
		const pill = Array.from(section?.querySelectorAll<HTMLElement>('[data-gain]') || []).find(e => e.getAttribute('data-gain') === gain.key) || null;
		const counter = section?.querySelector<HTMLElement>('.value-stepper .resource-value') || null;
		const before = (listKey === 'surges') ? hero.state.surges : heroicResources.find(hr => hr.id === listKey)?.value;
		const wait = sendGain(pill, counter, `${value < 0 ? '' : '+'}${value}`, value, listKey === 'surges' ? 'surge' : 'resource');
		if ((wait > 0) && (before !== undefined)) {
			setArriving(a => ({ ...a, [listKey]: (listKey in a) ? a[listKey] : before }));
			window.setTimeout(() => {
				setArriving(a => {
					const copy = { ...a };
					delete copy[listKey];
					return copy;
				});
			}, wait);
		}
		gain.onGain(value);
	};

	// What's spent is seen to leave its counter, toward the hero's abilities if they're in view
	const levels = [ hero.id, ...heroicResources.map(hr => `${hr.id}:${hr.value}`), `surges:${hero.state.surges}` ].join('|');
	const seenLevels = useRef(levels);
	useEffect(() => {
		const before = seenLevels.current.split('|');
		const now = levels.split('|');
		seenLevels.current = levels;
		if (before[0] !== now[0]) {
			return;
		}

		const was = new Map(before.slice(1).map(text => [ text.substring(0, text.lastIndexOf(':')), parseInt(text.substring(text.lastIndexOf(':') + 1)) ]));
		now.slice(1).forEach(text => {
			const key = text.substring(0, text.lastIndexOf(':'));
			const value = parseInt(text.substring(text.lastIndexOf(':') + 1));
			const old = was.get(key);
			if ((old !== undefined) && (value < old)) {
				const section = findVital(key);
				const from = section?.querySelector<HTMLElement>('.resource-tokens-end') || section?.querySelector<HTMLElement>('.value-stepper .resource-value') || null;
				sendSpent(from, document.querySelector('.abilities-grid, .abilities-list'), old - value, key === 'surges' ? 'surge' : 'resource');
			}
		});
	}, [ levels ]);

	// At a respite, Victories are turned into XP, and are seen to go to it. Until they do, both numbers stay as they were
	const [ seenXP, setSeenXP ] = useState({ id: hero.id, victories: hero.state.victories, xp: hero.state.xp });
	const [ pour, setPour ] = useState<{ id: number, amount: number, victories: number | null, xp: number | null }>({ id: 0, amount: 0, victories: null, xp: null });
	if ((seenXP.id !== hero.id) || (seenXP.victories !== hero.state.victories) || (seenXP.xp !== hero.state.xp)) {
		setSeenXP({ id: hero.id, victories: hero.state.victories, xp: hero.state.xp });
		const poured = (seenXP.id === hero.id) && (hero.state.victories === 0) && (seenXP.victories > 0) && (hero.state.xp - seenXP.xp === seenXP.victories);
		setPour(poured ? { id: pour.id + 1, amount: seenXP.victories, victories: seenXP.victories, xp: seenXP.xp } : { ...pour, victories: null, xp: null });
	}
	useEffect(() => {
		if (pour.id === 0) {
			return;
		}

		const getNumber = (key: string) => rootRef.current?.querySelector(`[data-cell="${key}"] .cell-number`) || null;
		let landing: number | undefined;
		// At full, Stamina and Recoveries come back first
		const leaving = window.setTimeout(() => {
			const wait = sendPoured(getNumber('victories'), getNumber('xp'), pour.amount);
			setPour(p => ({ ...p, victories: null }));
			landing = window.setTimeout(() => setPour(p => ({ ...p, xp: null })), wait);
		}, getMotion() === 'full' ? 800 : 0);
		return () => {
			window.clearTimeout(leaving);
			window.clearTimeout(landing);
		};
	}, [ pour.id, pour.amount ]);

	// The dice being thrown for a gain, with 3D dice on. They stay where they land until the next throw, or the next press
	const [ thrown, setThrown ] = useState<{ listKey: string, key: string, dice: DieResult[], extra: number, settled: boolean } | null>(null);
	// The hero may have changed while the dice were in the air, so the gain is made with the hero as they are when the dice land
	const onThrownSettledRef = useRef<(values: number[]) => void>(() => undefined);
	useEffect(() => {
		onThrownSettledRef.current = values => {
			if (!thrown || thrown.settled) {
				return;
			}

			const gains = (thrown.listKey === 'surges') ? getSurgeGains() : heroicResources.filter(hr => hr.id === thrown.listKey).flatMap(getResourceGains);
			const gain = gains.find(g => g.key === thrown.key);
			const value = values.reduce((sum, v) => sum + v, 0) + thrown.extra;
			setThrown({ ...thrown, settled: true });
			if (gain && gain.onGain) {
				makeGain(thrown.listKey, gain, value);
				showRolled(`${thrown.listKey}-${thrown.key}`, value);
			}
		};
	});

	// If the sheet goes while the dice are in the air, the gain is made there and then: what they'll come to was decided when they were thrown
	const thrownRef = useRef(thrown);
	useEffect(() => {
		thrownRef.current = thrown;
	});
	useEffect(() => {
		return () => {
			const last = thrownRef.current;
			if (last && !last.settled) {
				onThrownSettledRef.current(last.dice.map(d => d.value));
				window.clearTimeout(rolledTimer.current);
			}
		};
	}, []);

	// A gain is an amount ('2') or dice ('1d3'): dice are rolled here and now
	const claimGain = (listKey: string, gain: Gain) => {
		if (!gain.onGain) {
			return;
		}

		const text = `${gain.value}`;
		const dice = /^\s*(\d+)d(\d+)\s*(?:\+\s*(\d+))?\s*$/.exec(text);
		if (dice) {
			const count = parseInt(dice[1]);
			const sides = parseInt(dice[2]);
			const extra = parseInt(dice[3] || '0');
			const type = RollLogic.getDieType(sides);
			if (options.show3DDice && type && (count <= MAX_DICE_THROWN)) {
				// With 3D dice, the dice are thrown across the sheet, and the gain is made when they come to rest
				if (!thrown || thrown.settled) {
					setThrown({
						listKey: listKey,
						key: gain.key,
						dice: Array.from({ length: count }, () => ({ type: type, value: Random.die(sides) })),
						extra: extra,
						settled: false
					});
				}
			} else {
				const value = Random.dieRoll(count, sides) + extra;
				makeGain(listKey, gain, value);
				showRolled(`${listKey}-${gain.key}`, value);
			}
		} else if (/^\s*[+-]?\s*\d+\s*$/.test(text)) {
			makeGain(listKey, gain, parseInt(text));
		}
	};

	const getResourceGains = (hr: typeof heroicResources[number]): Gain[] => {
		return hr.gains.map((g, n) => ({
			key: `${n}`,
			value: g.value,
			frequency: g.frequency,
			trigger: g.trigger,
			used: g.used,
			onGain: live ? (value: number) => gainResource(hr.id, n, value) : undefined
		}));
	};

	const getSurgeGains = (): Gain[] => {
		return HeroLogic.getSurgeGains(hero).map(f => ({
			key: f.id,
			value: f.data.value,
			frequency: f.data.frequency,
			trigger: f.data.trigger,
			condition: f.data.condition,
			description: f.description,
			used: f.data.used,
			onGain: live ? (value: number) => gainSurges(f.data.tag, value) : undefined
		}));
	};

	const getGainList = (listKey: string, gains: Gain[]) => {
		return (
			<div className='gains-list'>
				{
					gains.map(g => {
						const relit = seenGains.relit.indexOf(`${listKey}-${g.key}`);
						const wasRolled = rolled && (rolled.key === `${listKey}-${g.key}`) ? rolled.value : null;
						const inTheAir = !!thrown && !thrown.settled && (thrown.listKey === listKey) && (thrown.key === g.key);
						const amount = <>+{g.value} {g.frequency !== ResourceGainFrequency.AtWill ? g.frequency : null}</>;
						return (
							<div key={g.key} className={g.used ? 'gain used' : (relit >= 0) ? 'gain relit' : 'gain'} style={relit >= 0 ? { '--gain-order': relit } as CSSProperties : undefined}>
								<div className='gain-trigger'>
									{g.trigger}
									{g.condition ? <span className='gain-condition'> {g.condition}</span> : null}
									{g.description ? <div className='gain-description'>{g.description}</div> : null}
								</div>
								{
									// Where it can be claimed, the amount is the button that claims it
									g.onGain ?
										<button
											type='button'
											className={wasRolled !== null ? 'pill gain-button rolled' : 'pill gain-button'}
											// While its dice are in the air it isn't disabled outright, as that would take the keyboard's focus from it; a press does nothing
											disabled={!!g.used && (wasRolled === null) && !inTheAir}
											aria-disabled={inTheAir || undefined}
											title={g.used ? 'Already gained' : `Gain ${g.value}`}
											data-gain={g.key}
											onClick={e => {
												e.stopPropagation();
												claimGain(listKey, g);
											}}
										>
											{wasRolled !== null ? `Rolled ${wasRolled}` : inTheAir ? 'Rolling' : amount}
										</button>
										:
										<Pill>{amount}</Pill>
								}
							</div>
						);
					})
				}
			</div>
		);
	};

	// A number with a button either side of it
	const getStepper = (name: string, value: number, onStep: (delta: number) => void, min?: number, shown: number = value) => {
		return (
			<div className='value-stepper' onClick={e => e.stopPropagation()}>
				<Button type='text' size='small' icon={<MinusOutlined />} aria-label={`1 less ${name}`} disabled={(min !== undefined) && (value <= min)} onClick={() => onStep(-1)} />
				<div className={shown < 0 ? 'resource-value warning' : 'resource-value'} aria-live='polite'><BumpingValue value={shown} /></div>
				<Button type='text' size='small' icon={<PlusOutlined />} aria-label={`1 more ${name}`} onClick={() => onStep(1)} />
			</div>
		);
	};

	const conditions = hero.state.conditions;
	const stateName = [ 'healthy', 'injured' ].includes(state) ? null : Format.capitalize(state);

	const getStatusTags = () => {
		if (!stateName && (conditions.length === 0)) {
			return null;
		}

		return <StatusTags stateName={stateName || ''} band={band} conditions={conditions} />;
	};

	// In a rail there's room for the whole gauge, with its controls
	const getGauge = () => {
		const recoveryValue = HeroLogic.getRecoveryValue(hero);

		return (
			<div className={live ? 'header-gauge live' : 'header-gauge'} onClick={live ? undefined : showVitals}>
				{thrown ? <DiceThrow dice={thrown.dice} onSettled={values => onThrownSettledRef.current(values)} /> : null}
				{
					// The state (winded, dying) is named by the gauge itself.
					// In the right-hand sidebar the conditions are set out in full just under the gauge, so they aren't named here as well
					(conditions.length > 0) && (props.part !== 'vitals') ?
						<div className='header-status'>
							{conditions.map(c => <Tag key={c.id} className='status-condition' color='orange' variant='outlined' title={ConditionLogic.getFullDescription(c)}>{ConditionLogic.getName(c)}</Tag>)}
						</div>
						: null
				}
				<HealthGauge
					stamina={{
						staminaMax: staminaMax,
						staminaDamage: hero.state.staminaDamage,
						staminaMin: staminaMin,
						state: state
					}}
					staminaTemp={{
						staminaTemp: hero.state.staminaTemp
					}}
					recoveries={{
						recoveriesMax: recoveriesMax,
						recoveriesUsed: hero.state.recoveriesUsed,
						recoveryValue: recoveryValue
					}}
					staminaControls={live ? <StaminaControls compact={true} onTakeDamage={takeDamage} onHeal={heal} onAddTemp={addTemp} /> : undefined}
					recoveriesControls={
						live ?
							<Space.Compact block={true} className='recovery-controls'>
								<Button
									className='spend-recovery'
									disabled={(hero.state.staminaDamage === 0) || (recoveriesLeft === 0)}
									onClick={spendRecovery}
								>
									Spend a Recovery
									{
										// What would actually be regained; nothing is said when that's nothing
										Math.min(recoveryValue, hero.state.staminaDamage) > 0 ?
											<span className='subtext'>+{Math.min(recoveryValue, hero.state.staminaDamage)} Stamina</span>
											: null
									}
								</Button>
								<Dropdown
									trigger={[ 'click' ]}
									placement='bottomRight'
									rootClassName='header-panel-encounter-menu'
									menu={{
										items: [
											{
												key: 'spend-only',
												disabled: recoveriesLeft === 0,
												label: (
													<div className='encounter-action'>
														Spend a Recovery
														<span className='subtext'>Without regaining Stamina</span>
													</div>
												)
											},
											{
												key: 'regain',
												disabled: hero.state.recoveriesUsed === 0,
												label: (
													<div className='encounter-action'>
														Regain a Recovery
														<span className='subtext'>+1 Recovery</span>
													</div>
												)
											}
										],
										onClick: e => {
											if (e.key === 'spend-only') {
												spendRecoveryOnly();
											} else {
												regainRecovery();
											}
										}
									}}
								>
									<Button icon={<DownOutlined />} aria-label='Recovery actions' title='Recovery actions' />
								</Dropdown>
							</Space.Compact>
							: undefined
					}
				/>
				{
					// The resource's value is in its heading, as Stamina's is; under it, what earns it
					heroicResources.map(hr => (
						<div
							key={hr.id}
							className='gauge-resource'
							data-vital={hr.id}
							title={live ? undefined : `${hr.name}: show resources`}
							onClick={
								live ?
									undefined
									:
									e => {
										e.stopPropagation();
										showResources();
									}
							}
						>
							<HeaderText
								style={{ margin: 'unset' }}
								extra={
									live ?
										<div className='token-counter'>
											<ResourceTokens kind='resource' count={arriving[hr.id] ?? hr.value} />
											{getStepper(hr.name, hr.value, delta => stepResource(hr.id, delta, hr.canBeNegative ? undefined : 0), hr.canBeNegative ? undefined : 0, arriving[hr.id])}
										</div>
										:
										<div className={hr.value < 0 ? 'resource-value warning' : 'resource-value'}><BumpingValue value={hr.value} /></div>
								}
							>
								{hr.name}
							</HeaderText>
							{hr.gains.length > 0 ? getGainList(hr.id, getResourceGains(hr)) : null}
						</div>
					))
				}
				{
					// Surges change as often as the heroic resource does, so where they can be changed they're set out the same way
					live ?
						<div className='gauge-resource' data-vital='surges'>
							<HeaderText style={{ margin: 'unset' }} extra={<div className='token-counter'><ResourceTokens kind='surge' count={arriving['surges'] ?? hero.state.surges} />{getStepper('surge', hero.state.surges, stepSurges, 0, arriving['surges'])}</div>}>
								Surges
							</HeaderText>
							{getSurgeGains().length > 0 ? getGainList('surges', getSurgeGains()) : null}
						</div>
						: null
				}
				{
					// Gains claimed here stay claimed until the round is over, so the round is ended here too; the encounter is started and ended from the menu beside it
					live ?
						<Space.Compact block={true} className='round-controls'>
							<Button className='new-round' disabled={!roundGainsUsed} onClick={startRound}>
								New Round
								<span className='subtext'>Reset per-round gains</span>
							</Button>
							<Dropdown
								trigger={[ 'click' ]}
								placement='bottomRight'
								rootClassName='header-panel-encounter-menu'
								menu={{
									items: [
										{
											key: 'start-encounter',
											label: (
												<div className='encounter-action'>
													Start Encounter
													<span className='subtext'>Victories to {heroicResourceName}</span>
												</div>
											)
										},
										{
											key: 'end-encounter',
											label: (
												<div className='encounter-action'>
													End Encounter
													<span className='subtext'>+1 Victory</span>
												</div>
											)
										}
									],
									onClick: e => {
										if (e.key === 'start-encounter') {
											startEncounter();
										} else {
											endEncounter();
										}
									}
								}}
							>
								<Button icon={<DownOutlined />} aria-label='Encounter actions' title='Encounter actions' />
							</Dropdown>
						</Space.Compact>
						: null
				}
			</div>
		);
	};

	// In a stack the vitals are one line; the controls are a tap away
	const inStrip = (key: string) => !props.summaryOf || props.summaryOf.includes(key);

	const getVitalsStrip = () => {
		// Read out in place of the cells, so it says what they show and no more
		const spoken = [
			inStrip('stamina') ? `Stamina ${stamina} of ${staminaMax}` : '',
			inStrip('recoveries') ? `Recoveries ${recoveriesLeft} of ${recoveriesMax}` : '',
			...heroicResources.filter(hr => inStrip(hr.id)).map(hr => `${hr.name} ${hr.value}`),
			props.summaryOf && props.summaryOf.includes('surges') ? `Surges ${hero.state.surges}` : ''
		].filter(text => !!text).join(', ');
		const action = props.onToggle ? (props.expanded ? 'Hide vitals, resources and conditions' : 'Show vitals, resources and conditions') : 'Show vitals';

		const strip = (
			<button
				type='button'
				className='header-vitals'
				aria-expanded={props.onToggle ? !!props.expanded : undefined}
				aria-label={spoken ? `${spoken}. ${action}` : action}
				onClick={props.onToggle || showVitals}
			>
				<div className={`vitals-track ${band}`} aria-hidden={true}>
					<div className='vitals-track-fill' style={{ width: `${100 * fraction}%` }} />
				</div>
				<div className={props.summaryOf ? 'vitals-cells arriving' : 'vitals-cells'}>
					{
						inStrip('stamina') ?
							<div className='vitals-cell'>
								<div className='cell-label'>Stamina</div>
								<div className='cell-value'>
									<CountingNumber value={stamina} /><span className='cell-suffix'>/ {staminaMax}</span>
									{staminaTemp > 0 ? <span className='cell-suffix temp'>+{staminaTemp}</span> : null}
								</div>
							</div>
							: null
					}
					{
						inStrip('recoveries') ?
							<div className='vitals-cell'>
								<div className='cell-label'>Recoveries</div>
								<div className='cell-value'>{recoveriesLeft}<span className='cell-suffix'>/ {recoveriesMax}</span></div>
							</div>
							: null
					}
					{
						heroicResources.filter(hr => inStrip(hr.id)).map(hr => (
							<div key={hr.id} className={hr.value < 0 ? 'vitals-cell resource warning' : 'vitals-cell resource'} title={hr.name}>
								<div className='cell-label'><span className='label-text'>{hr.name}</span></div>
								<div className='cell-value'><BumpingValue value={hr.value} /></div>
							</div>
						))
					}
					{
						// Surges are only in a summary that's asked for them: elsewhere they're with the hero's other numbers
						props.summaryOf && props.summaryOf.includes('surges') ?
							<div className='vitals-cell'>
								<div className='cell-label'>Surges</div>
								<div className='cell-value'><BumpingValue value={hero.state.surges} /></div>
							</div>
							: null
					}
					{getStatusTags()}
					{props.onToggle ? <span className='vitals-toggle'>{props.expanded ? <DownOutlined /> : <UpOutlined />}</span> : null}
				</div>
			</button>
		);

		return strip;
	};

	const potencyResistances = HeroLogic.getPotencyResistances(hero);

	const characteristics: Cell[] = [ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ].map(ch => {
		// What the hero has on every test with this characteristic; a modifier that applies only sometimes is listed with the roll modifiers, and when the roll is made
		const modifier = HeroLogic.getTestModifier(hero, ch);
		const resistance = potencyResistances.get(ch) || 0;
		return {
			key: ch,
			label: ch,
			short: ch.substring(0, 1),
			// An edge or bane on tests goes before the value and a bonus to resist potencies after it, so that neither takes room from the label
			prefix: modifier ? <RollModifierMarker modifier={modifier} /> : undefined,
			value: HeroLogic.getCharacteristic(hero, ch),
			suffix: resistance ? `+${resistance}` : undefined,
			title: resistance ? `${ch}: +${resistance} to resist potencies` : ch,
			onClick: () => props.onSelectCharacteristic(ch)
		};
	});

	const resources: Cell[] = [
		{ key: 'surges', label: 'Surges', value: hero.state.surges },
		{ key: 'victories', label: 'Victories', short: 'Vict', value: pour.victories ?? hero.state.victories },
		{
			key: 'xp',
			label: 'XP',
			value: pour.xp ?? hero.state.xp,
			suffix: HeroLogic.canLevelUp(hero, options) ? <ArrowUpOutlined /> : undefined,
			title: HeroLogic.canLevelUp(hero, options) ? 'XP: this hero can level up' : 'XP'
		},
		{ key: 'renown', label: 'Renown', value: HeroLogic.getRenown(hero) },
		{ key: 'wealth', label: 'Wealth', value: HeroLogic.getWealth(hero) }
	];

	const size = HeroLogic.getSize(hero);
	const speed = HeroLogic.getSpeed(hero);
	const speedModes = speed.modes.length > 0 ? FormatLogic.getSpeedModes(speed.modes).toLowerCase() : '';
	const speedModified = HeroLogic.getSpeedModified(hero);
	const saveBonus = HeroLogic.getSaveBonus(hero);

	const statistics: Cell[] = [
		{ key: 'size', label: 'Size', value: size.value, suffix: size.mod || undefined },
		{
			key: 'speed',
			label: speedModes ? `Speed (${speedModes})` : 'Speed',
			short: speedModes ? 'Spd*' : 'Speed',
			value: speed.value,
			prefix: speedModified ? <ArrowDownOutlined /> : undefined,
			title: `Speed ${speed.value} squares${speedModes ? ` (${speedModes})` : ''}${speedModified ? '; reduced' : ''}`
		},
		{ key: 'disengage', label: 'Disengage', short: 'Diseng', value: HeroLogic.getDisengage(hero), title: `Disengage ${HeroLogic.getDisengage(hero)} squares` },
		{ key: 'stability', label: 'Stability', short: 'Stab', value: HeroLogic.getStability(hero) },
		{ key: 'save', label: 'Save', value: HeroLogic.getSaveThreshold(hero), suffix: saveBonus ? `+${saveBonus}` : '+' }
	];

	// When the hero goes up a level, the numbers that are better for it are picked out in turn
	const levelUps = useLevelUps(hero);
	const numbers = [ ...characteristics, ...statistics ].map(c => ({ key: c.key, value: typeof c.value === 'number' ? c.value : 0 }));
	const [ seenNumbers, setSeenNumbers ] = useState({ levelUps: levelUps, numbers: numbers, raised: [] as string[] });
	if ((seenNumbers.levelUps !== levelUps) || numbers.some((n, i) => n.value !== seenNumbers.numbers[i].value)) {
		// A saving throw needs its number or higher, so there less is better
		const raised = numbers.filter((n, i) => n.key === 'save' ? n.value < seenNumbers.numbers[i].value : n.value > seenNumbers.numbers[i].value).map(n => n.key);
		setSeenNumbers({ levelUps: levelUps, numbers: numbers, raised: seenNumbers.levelUps !== levelUps ? raised : seenNumbers.raised });
	}
	const getRaisedMark = (order: number) => (levelUps > 0) && (order >= 0) ? <span key={`raised-${levelUps}`} className='raised-mark' style={{ '--raised-order': order } as CSSProperties} aria-hidden={true} /> : null;

	const getCell = (cell: Cell) => {
		const content = (
			<>
				<div className='cell-label'>
					<span className='label-full'>{cell.label}</span>
					<span className='label-short'>{cell.short || cell.label}</span>
				</div>
				<div className='cell-value'>
					<span className='cell-prefix'>{cell.prefix}</span>
					<span className='cell-number'>{typeof cell.value === 'number' ? <CountingNumber key={hero.id} value={cell.value} /> : cell.value}</span>
					<span className='cell-suffix'>{cell.suffix}</span>
				</div>
			</>
		);

		const className = [ 'header-cell', cell.warning ? 'warning' : '' ].filter(c => !!c).join(' ');
		const title = cell.title || cell.label;

		// A cell sets its label by its own width, so the box that's measured can't be the one that's laid out by its content
		return (
			<div key={cell.key} className='header-cell-slot' data-cell={cell.key}>
				{getRaisedMark(seenNumbers.raised.indexOf(cell.key))}
				{
					cell.onClick ?
						<button type='button' className={`${className} clickable`} title={title} onClick={cell.onClick}>{content}</button>
						:
						<div className={className} title={title}>{content}</div>
				}
			</div>
		);
	};

	// A group whose cells all lead to the same place is one button, not several
	const getGroup = (name: string, cells: Cell[], onClick?: () => void) => {
		if (onClick) {
			return (
				<button
					type='button'
					className={`header-group ${name.toLowerCase()} clickable`}
					aria-label={`${name}: ${cells.map(c => `${c.label} ${c.value}`).join(', ')}. Show ${name.toLowerCase()}`}
					style={{ '--cells': cells.length } as CSSProperties}
					onClick={onClick}
				>
					{cells.map(getCell)}
				</button>
			);
		}

		return (
			<div className={`header-group ${name.toLowerCase()}`} role='group' aria-label={name} style={{ '--cells': cells.length } as CSSProperties}>
				{cells.map(getCell)}
			</div>
		);
	};

	// What earns each heroic resource: needed throughout a fight, so it's here and not on a tab
	const getGains = () => {
		const blocks: { key: string, name: string, gains: Gain[] }[] = [
			// With the whole gauge shown, each heroic resource has a section there, and its gains are in it
			...(showGauge ? [] : heroicResources).map(hr => ({
				key: hr.id,
				name: hr.name,
				gains: getResourceGains(hr).map(g => ({ ...g, onGain: undefined }))
			})),
			// ... and so do surges, where the gauge is somewhere to play from
			...(showGauge && live ? [] : [ { key: 'surges', name: 'Surges', gains: getSurgeGains().map(g => ({ ...g, onGain: undefined })) } ])
		];

		return blocks
			.filter(block => block.gains.length > 0)
			.map(block => (
				<button key={block.key} type='button' className='header-gains' title={props.onToggle ? undefined : `${block.name}: show resources`} onClick={props.onToggle || showResources}>
					<div className='cell-label'>Gain {block.name}</div>
					{getGainList(block.key, block.gains)}
				</button>
			));
	};

	const description = [
		hero.class && hero.ancestry ? HeroLogic.getHeroDescription(hero) : null,
		hero.folder || null
	].filter(d => !!d).join(' · ');

	const identity = (
		<>
			<HeroToken hero={hero} size={props.mode === 'rail' ? 34 : 28} />
			<div className='identity-text'>
				<div className='hero-name' title={hero.name || undefined}>{hero.name || 'Unnamed Hero'}</div>
				{description ? <div key={levelUps} className={levelUps > 0 ? 'hero-identity raised' : 'hero-identity'} title={description}>{description}</div> : null}
			</div>
		</>
	);

	const showIdentity = props.part !== 'vitals';

	// Across the top, the name and the hero's details share a row. If the details don't all fit in their two lines, a long name gives up some of its width by going onto two lines itself.
	// It's measured and set here, before anything is drawn, as it depends on how wide everything turns out to be
	const topRef = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		const fit = () => {
			const identity = topRef.current?.querySelector<HTMLElement>('.header-identity');
			const name = identity?.querySelector<HTMLElement>('.hero-name');
			const chips = topRef.current?.querySelector<HTMLElement>('.hero-details-panel.strip .strip-scroll');
			if (!topRef.current || !identity || !name || !chips) {
				return;
			}

			// As it would be with the name left alone
			identity.classList.remove('narrow');
			identity.style.maxWidth = '';

			const sideBySide = getComputedStyle(topRef.current).flexDirection === 'row';
			const cutOff = chips.scrollHeight > chips.clientHeight + 1;
			const oneLine = name.offsetHeight < parseFloat(getComputedStyle(name).lineHeight) * 1.5;
			if (sideBySide && cutOff && oneLine) {
				// Room for the name on two even lines, with a little to spare as words don't split evenly
				const beside = identity.offsetWidth - name.offsetWidth;
				identity.classList.add('narrow');
				identity.style.maxWidth = `${Math.ceil(beside + Math.max(name.offsetWidth * 0.6, 120))}px`;
			}
		};

		fit();
		const observer = new ResizeObserver(fit);
		if (topRef.current) {
			observer.observe(topRef.current);
		}
		return () => observer.disconnect();
	});
	const showVitalsPart = props.part !== 'identity';

	return (
		<div className={`hero-header-panel ${props.mode}`} ref={rootRef}>
			<div className='header-top' ref={topRef}>
				{
					showIdentity ?
						<div className='header-identity'>
							{identity}
						</div>
						: null
				}
				{showIdentity ? props.details : null}
				{showVitalsPart ? (showGauge ? getGauge() : getVitalsStrip()) : null}
			</div>
			{
				showIdentity ?
					<div className='header-groups'>
						{getGroup('Characteristics', characteristics)}
						{getGroup('Resources', resources, showResources)}
						{getGroup('Statistics', statistics)}
					</div>
					: null
			}
			{
				// While the drawer is open, what earns each resource is in it
				showVitalsPart && !props.expanded && !props.noGains ?
					<div className='header-gains-row'>
						{getGains()}
					</div>
					: null
			}
		</div>
	);
};
