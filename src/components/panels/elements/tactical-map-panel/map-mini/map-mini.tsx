import { CSSProperties, useEffect, useState } from 'react';
import { GridOffset, useGridDrag } from '@/hooks/use-grid-drag';
import { HeroInfo, HeroToken, MonsterInfo, MonsterToken } from '@/components/panels/token/token';
import { MapView, MapViewLogic } from '@/logic/map-view-logic';
import { Condition } from '@/models/condition';
import { ConditionEndType } from '@/enums/condition-type';
import { ConditionLogic } from '@/logic/condition-logic';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { FactoryLogic } from '@/logic/factory-logic';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { MapItemStyle } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';
import { MapMini } from '@/models/tactical-map';
import { Markdown } from '@/components/controls/markdown/markdown';
import { Monster } from '@/models/monster';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { Popover } from 'antd';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';

import './map-mini.scss';

interface Props {
	mini: MapMini;
	content: Hero | Monster | null;
	groupColor?: string;
	arrivesInRound?: number;
	// It's this hero's turn, or this monster's group's
	acting?: boolean;
	// The mini is new to the map since it was last drawn: it drops in
	arrived?: boolean;
	// How many squares the mini is above the floor of the level being shown
	elevation?: number;
	display: TacticalMapDisplayType;
	selectable: boolean;
	selected: boolean;
	// A connected player's own mini: they can drag it without selecting it first
	movable?: boolean;
	// While a connected player chooses an ability's targets: clicking the mini marks or unmarks it as one
	targeted?: boolean;
	onTarget?: (mini: MapMini) => void;
	style: MapItemStyle;
	squareSize: number;
	// How the map is being looked at, if it's been turned: dragging the mini follows the map, and the mini itself stays upright
	view?: MapView;
	// The path is every square the mini was dragged over, relative to where it started (just the start and end, for other moves)
	// free is whether Shift was held, so the move doesn't count towards the hero or monster's movement
	moveMini: (dx: number, dy: number, path: GridOffset[], free: boolean) => void;
	selectMini: (mini: MapMini) => void;
	// Where minis can't otherwise be selected: clicking one shows what it can see
	onShowSight?: (mini: MapMini) => void;
	// Where minis can't otherwise be selected (a connected player's map): double-clicking one opens its details
	onOpen?: (mini: MapMini) => void;
	selectHero: (hero: Hero) => void;
	selectMonster: (monster: Monster) => void;
	updateMini: (mini: MapMini) => void;
}

// How fast the hero or monster a mini stands for is (null if it doesn't stand for one)
export const getMiniSpeed = (mini: MapMini, content: Hero | Monster | null) => {
	if (!mini.content || !content) {
		return null;
	}
	return mini.content.type === 'hero' ? HeroLogic.getSpeed(content as Hero).value : MonsterLogic.getSpeed(content as Monster).value;
};

// The squares the hero or monster has moved this turn (with any being dragged over now), against their speed (null if they haven't moved)
export const getMiniMovement = (content: Hero | Monster | null, speed: number | null, extraSteps = 0) => {
	if (!content || (speed === null)) {
		return null;
	}
	const moved = (content.state.squaresMoved ?? 0) + extraSteps;
	if (moved === 0) {
		return null;
	}
	return { moved: moved, speed: speed };
};

// How much stamina the hero or monster has left, and how that's going (null for minions, whose stamina is their squad's)
export const getMiniStamina = (mini: MapMini, content: Hero | Monster | null) => {
	if (!mini.content || !content) {
		return null;
	}

	if (mini.content.type === 'hero') {
		const hero = content as Hero;
		const max = HeroLogic.getStamina(hero);
		return max > 0 ? { max: max, current: max - hero.state.staminaDamage, temp: hero.state.staminaTemp, state: HeroLogic.getCombatState(hero) } : null;
	}

	const monster = content as Monster;
	const max = MonsterLogic.getStamina(monster);
	if ((monster.role.organization === MonsterOrganizationType.Minion) || (max <= 0)) {
		return null;
	}
	return { max: max, current: max - monster.state.staminaDamage, temp: monster.state.staminaTemp, state: MonsterLogic.getCombatState(monster) };
};

// The letters on the conditions badge: the first letter of each condition (the standard ones all differ), up to three
export const getMiniConditionLetters = (conditions: Condition[]) => {
	const letters = conditions.map(c => ConditionLogic.getName(c).trim().charAt(0).toUpperCase() || '?');
	return letters.length > 3 ? `${letters.slice(0, 2).join('')}+${letters.length - 2}` : letters.join('');
};

const getConditionEnds = (condition: Condition) => {
	switch (condition.ends) {
		case ConditionEndType.EndOfTurn:
			return 'EoT';
		case ConditionEndType.SaveEnds:
			return 'save ends';
		default:
			return null;
	}
};

// What a mini's popover shows: who it is, their stamina, how they're moving, their conditions, and any notes (nothing, if there's nothing to say)
export const getMiniInfo = (props: { mini: MapMini, content: Hero | Monster | null, elevation?: number, arrivesInRound?: number, movable?: boolean, movement: { moved: number, speed: number } | null }) => {
	const speed = getMiniSpeed(props.mini, props.content);
	const movement = props.movement;
	const conditions: Condition[] = props.content ? props.content.state.conditions : [];
	const getStamina = () => getMiniStamina(props.mini, props.content);

	const header = [];
	if (props.mini.content && props.content) {
		if (props.mini.content.type === 'hero') {
			header.push(<HeroInfo key='info' hero={props.content as Hero} />);
		}
		if (props.mini.content.type === 'monster') {
			header.push(<MonsterInfo key='info' monster={props.content as Monster} />);
		}
	}

	const stamina = getStamina();
	const statuses: string[] = [];
	if (props.content) {
		if (props.content.state.defeated) {
			statuses.push('Defeated');
		} else if (stamina && ![ 'healthy', 'injured' ].includes(stamina.state)) {
			statuses.push(stamina.state);
		}
		if (props.content.state.hidden) {
			statuses.push('Hidden');
		}
	}

	const stats: { label: string, value: string, className?: string }[] = [];
	if (speed !== null) {
		stats.push({ label: 'Speed', value: speed.toString() });
	}
	if (movement) {
		stats.push({ label: 'Moved', value: movement.moved.toString(), className: movement.moved > movement.speed ? 'over' : (movement.moved === movement.speed ? 'full' : undefined) });
	}
	if (props.elevation) {
		stats.push({ label: props.elevation > 0 ? 'Height' : 'Depth', value: `${props.elevation > 0 ? '↑' : '↓'}${Math.abs(props.elevation)}` });
	}

	const notes = [];
	if (props.arrivesInRound) {
		notes.push(<div key='arrives' className='mini-info-note'>Reinforcement: arrives in round {props.arrivesInRound}. Players can't see this mini yet.</div>);
	}
	if (props.mini.notes) {
		notes.push(<Markdown key='notes' className='mini-info-markdown' text={props.mini.notes} />);
	}
	if (props.movable) {
		notes.push(<div key='move-hint' className='mini-info-note dimmed'>Drag to move. Hold Shift as you let go if the move shouldn't count towards your movement (when you're pushed, say).</div>);
	}

	if ((header.length === 0) && !stamina && (stats.length === 0) && (conditions.length === 0) && (notes.length === 0)) {
		return null;
	}

	return (
		<div className='mini-info'>
			{header}
			{
				stamina || (statuses.length > 0) ?
					<div className='mini-info-stamina'>
						{
							stamina ?
								<>
									<div className='mini-info-stamina-row'>
										<span className='mini-info-label'>Stamina</span>
										<span className='mini-info-stamina-value'>
											{stamina.current}<span className='mini-info-stamina-max'> / {stamina.max}</span>
											{stamina.temp > 0 ? <span className='mini-info-stamina-temp'> +{stamina.temp} temp</span> : null}
										</span>
									</div>
									<div className={`mini-info-bar ${stamina.state}`}>
										<div style={{ width: `${Math.max(0, Math.min(100, (stamina.current / stamina.max) * 100))}%` }} />
									</div>
								</>
								: null
						}
						{
							statuses.length > 0 ?
								<div className='mini-info-statuses'>
									{statuses.map(st => <span key={st} className={`mini-info-status ${st.toLowerCase()}`}>{st}</span>)}
								</div>
								: null
						}
					</div>
					: null
			}
			{
				stats.length > 0 ?
					<div className='mini-info-stats'>
						{
							stats.map(stat => (
								<div key={stat.label} className={stat.className ? `mini-info-stat ${stat.className}` : 'mini-info-stat'}>
									<div className='mini-info-stat-value'>{stat.value}</div>
									<div className='mini-info-label'>{stat.label}</div>
								</div>
							))
						}
					</div>
					: null
			}
			{
				conditions.length > 0 ?
					<div className='mini-info-conditions'>
						{
							conditions.map(c => {
								const ends = getConditionEnds(c);
								return (
									<span key={c.id} className='mini-info-condition'>
										{ConditionLogic.getName(c)}
										{ends ? <span className='mini-info-condition-ends'>{ends}</span> : null}
									</span>
								);
							})
						}
					</div>
					: null
			}
			{
				notes.length > 0 ?
					<div className='mini-info-notes'>{notes}</div>
					: null
			}
		</div>
	);
};

export const MapMiniPanel = (props: Props) => {
	const view = props.view;
	const drag = useGridDrag((props.selected && props.selectable) || !!props.movable, props.squareSize, props.moveMini, view ? moved => MapViewLogic.toMap(view, moved) : undefined);

	const getSize = () => {
		let size = FactoryLogic.createSize(1, 'M');

		// The hero or monster may not be found (a player isn't sent heroes who aren't in an encounter), so the mini keeps the default size
		if (props.mini.content && props.content) {
			if (props.mini.content.type === 'hero') {
				size = HeroLogic.getSize(props.content as Hero);
			}

			if (props.mini.content.type === 'monster') {
				size = (props.content as Monster).size;
			}
		}

		return size;
	};

	// The squares the hero or monster has moved this turn (with the ones being dragged over now), against their speed (null if they haven't moved)
	const dragSteps = drag.path.length - 1;
	// While Shift is held the squares dragged over are drawn, but not counted
	const countedSteps = drag.free ? 0 : dragSteps;
	const speed = getMiniSpeed(props.mini, props.content);
	const movement = props.display === TacticalMapDisplayType.Thumbnail ? null : getMiniMovement(props.content, speed, countedSteps);

	const conditions: Condition[] = props.content ? props.content.state.conditions : [];

	const getContent = () => {
		if (props.mini.content && props.content) {
			const size = parseInt(props.style.width);

			if (props.mini.content.type === 'hero') {
				return (
					<HeroToken hero={props.content as Hero} size={size} />
				);
			}

			if (props.mini.content.type === 'monster') {
				return (
					<MonsterToken monster={props.content as Monster} size={size} />
				);
			}
		}

		return null;
	};

	const getStamina = () => getMiniStamina(props.mini, props.content);

	// What's just happened to it, to be shown as it happens: Stamina lost lifts off it, and one that arrives drops in
	const staminaNow = getStamina();
	const now = {
		stamina: staminaNow ? staminaNow.current : null,
		max: staminaNow ? staminaNow.max : null,
		defeated: !!props.content && props.content.state.defeated,
		pending: !!props.arrivesInRound
	};
	const [ seen, setSeen ] = useState({ ...now, hits: 0, loss: 0, dropped: !!props.arrived });
	if (!Object.is(seen.stamina, now.stamina) || !Object.is(seen.max, now.max) || (seen.defeated !== now.defeated) || (seen.pending !== now.pending)) {
		const loss = (seen.stamina !== null) && (now.stamina !== null) && (seen.max === now.max) ? seen.stamina - now.stamina : 0;
		setSeen({
			...now,
			hits: loss > 0 ? seen.hits + 1 : seen.hits,
			loss: loss > 0 ? loss : seen.loss,
			dropped: seen.dropped || (seen.pending && !now.pending)
		});
	}
	const lively = props.display !== TacticalMapDisplayType.Thumbnail;

	// When a drag is let go the mini is already where it was dropped: for a moment it mustn't glide, or it would slide there from where it started
	const dragging = drag.path.length > 1;
	const [ settle, setSettle ] = useState({ dragging: dragging, settling: false });
	if (settle.dragging !== dragging) {
		setSettle({ dragging: dragging, settling: !dragging });
	}
	useEffect(() => {
		if (!settle.settling) {
			return;
		}
		const timer = setTimeout(() => setSettle(s => ({ ...s, settling: false })), 80);
		return () => clearTimeout(timer);
	}, [ settle.settling ]);

	const getInfo = () => getMiniInfo({ mini: props.mini, content: props.content, elevation: props.elevation, arrivesInRound: props.arrivesInRound, movable: props.movable, movement: movement });

	const getConditionLetters = () => getMiniConditionLetters(conditions);

	// Don't show hidden minis
	const hideMinis = [ TacticalMapDisplayType.Player, TacticalMapDisplayType.Thumbnail ];
	if (hideMinis.includes(props.display) && props.content && props.content.state.hidden) {
		return null;
	}

	const size = getSize();

	let className = `map-mini-panel ${props.display} size-${size.mod.toLowerCase()}`;
	if (props.selectable) {
		className += ' selectable';
	}
	if (props.selected) {
		className += ' selected';
	}
	if (props.movable) {
		className += ' movable';
	}
	if (props.onShowSight) {
		className += ' sight';
	}
	if (props.onTarget) {
		className += ' targetable';
	}
	if (props.targeted) {
		className += ' targeted';
	}
	if (props.content && props.content.state.hidden) {
		className += ' hidden';
	}
	if (props.arrivesInRound) {
		className += ' pending';
	}
	if (props.groupColor) {
		className += ' colored';
	}
	if (props.elevation) {
		className += ' elevated';
	}
	if (settle.settling) {
		className += ' settling';
	}
	if (lively) {
		if (props.acting && !now.defeated) {
			className += ' acting';
		}
		if (now.defeated) {
			className += ' defeated';
		}
		if (seen.dropped) {
			className += ' dropped';
		}
	}

	// The badges (how far it's moved, top left; its conditions, top right; how high it is, bottom right) are sized for the squares: a bit under half of one, within limits.
	// On a map zoomed out so far that their numbers couldn't be read, they're just dots (the mini's popover still gives the numbers)
	const badgeDots = props.squareSize < 20;
	const badgeSize = badgeDots ? Math.round(Math.max(4, props.squareSize * 0.35)) : Math.round(Math.max(11, Math.min(18, props.squareSize * 0.4)));

	return (
		<ErrorBoundary>
			<Popover content={getInfo()}>
				<div
					className={className}
					data-mini-id={props.mini.id}
					style={{ ...props.style, ...drag.style, '--badge-size': `${badgeSize}px`, ...(props.groupColor ? { '--group-color': props.groupColor } : {}) } as CSSProperties}
					{...drag.handlers}
					onClick={e => {
						if (props.onTarget) {
							e.stopPropagation();
							props.onTarget(props.mini);
							return;
						}
						if (props.selectable) {
							e.stopPropagation();
							props.selectMini(props.mini);
							return;
						}
						if (props.onShowSight) {
							e.stopPropagation();
							props.onShowSight(props.mini);
						}
					}}
					onDoubleClick={e => {
						if (props.onOpen) {
							e.stopPropagation();
							props.onOpen(props.mini);
							return;
						}
						if (props.selectable) {
							e.stopPropagation();
							if (props.display === TacticalMapDisplayType.DirectorEdit) {
								if (props.content && props.mini.content) {
									if (props.mini.content.type === 'hero') {
										props.selectHero(props.content as Hero);
									}
									if (props.mini.content.type === 'monster') {
										props.selectMonster(props.content as Monster);
									}
								}
							}
						}
					}}
				>
					{
						// The squares dragged over so far: drawn inside the mini, which has moved to the end of the path, so they're offset back from it
						dragSteps > 0 ?
							drag.path.slice(0, -1).map((p, n) => {
								const end = drag.path[drag.path.length - 1];
								return (
									<div
										key={n}
										className={drag.free ? 'mini-path-step free' : 'mini-path-step'}
										style={{ left: `${(p.x - end.x) * 100}%`, top: `${(p.y - end.y) * 100}%` }}
									>
										{n > 0 ? <span className='map-upright-text'>{n}</span> : null}
									</div>
								);
							})
							: null
					}
					<div className='mini-upright'>
						{lively && props.acting && !now.defeated ? <div className='mini-ring' /> : null}
						<div className='mini-content'>
							{getContent()}
						</div>
						{lively && (seen.hits > 0) ? <div key={seen.hits} className='mini-damage'>−{seen.loss}</div> : null}
						{
							movement ?
								<div className={(movement.moved > movement.speed ? 'mini-moved over' : (movement.moved === movement.speed ? 'mini-moved full' : 'mini-moved')) + (badgeDots ? ' dot' : '')}>
									{badgeDots ? null : `${movement.moved}/${movement.speed}`}
								</div>
								: null
						}
						{
							conditions.length > 0 ?
								<div className={badgeDots ? 'mini-conditions dot' : 'mini-conditions'}>
									{badgeDots ? null : getConditionLetters()}
								</div>
								: null
						}
						{
							props.elevation ?
								<div className={badgeDots ? 'mini-elevation dot' : 'mini-elevation'}>
									{badgeDots ? null : `${props.elevation > 0 ? '↑' : '↓'}${Math.abs(props.elevation)}`}
								</div>
								: null
						}
					</div>
				</div>
			</Popover>
		</ErrorBoundary>
	);
};
