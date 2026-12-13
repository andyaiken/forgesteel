import { HeroHealthPanel, MonsterHealthPanel } from '@/components/panels/health/health-panel';
import { HeroInfo, HeroToken, MonsterInfo, MonsterToken } from '@/components/panels/token/token';
import { CSSProperties } from 'react';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { FactoryLogic } from '@/logic/factory-logic';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { MapItemStyle } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';
import { MapMini } from '@/models/tactical-map';
import { Markdown } from '@/components/controls/markdown/markdown';
import { Monster } from '@/models/monster';
import { Popover } from 'antd';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { useGridDrag } from '@/hooks/use-grid-drag';

import './map-mini.scss';

interface Props {
	mini: MapMini;
	content: Hero | Monster | null;
	groupColor?: string;
	arrivesInRound?: number;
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
	moveMini: (dx: number, dy: number) => void;
	selectMini: (mini: MapMini) => void;
	// Where minis can't otherwise be selected: clicking one shows what it can see
	onShowSight?: (mini: MapMini) => void;
	selectHero: (hero: Hero) => void;
	selectMonster: (monster: Monster) => void;
	updateMini: (mini: MapMini) => void;
}

export const MapMiniPanel = (props: Props) => {
	const drag = useGridDrag((props.selected && props.selectable) || !!props.movable, props.squareSize, props.moveMini);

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

	const getInfo = () => {
		const content = [];

		if (props.mini.content && props.content) {
			if (props.mini.content.type === 'hero') {
				content.push(
					<HeroInfo key='info' hero={props.content as Hero} />
				);

				content.push(
					<HeroHealthPanel
						key='hero-health'
						hero={props.content as Hero}
						showEncounterControls={false}
					/>
				);
			}

			if (props.mini.content.type === 'monster') {
				content.push(
					<MonsterInfo key='info' monster={props.content as Monster} />
				);

				content.push(
					<MonsterHealthPanel
						key='monster-health'
						monster={props.content as Monster}
					/>
				);
			}
		}

		if (props.arrivesInRound) {
			content.push(
				<div key='arrives' className='ds-text'>Reinforcement: arrives in round {props.arrivesInRound}. Players can't see this mini yet.</div>
			);
		}

		if (props.elevation) {
			content.push(
				<div key='elevation' className='ds-text'>{props.elevation} {props.elevation === 1 ? 'square' : 'squares'} off the ground.</div>
			);
		}

		if (props.mini.notes) {
			content.push(
				<Markdown
					key='notes'
					text={props.mini.notes}
				/>
			);
		}

		if (content.length > 0) {
			return (
				<>
					{content}
				</>
			);
		}

		return null;
	};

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

	return (
		<ErrorBoundary>
			<Popover content={getInfo()}>
				<div
					className={className}
					data-mini-id={props.mini.id}
					style={props.groupColor ? { ...props.style, ...drag.style, '--group-color': props.groupColor } as CSSProperties : { ...props.style, ...drag.style }}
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
					<div className='mini-content'>
						{getContent()}
					</div>
					{
						props.elevation ?
							<div className='mini-elevation'>{props.elevation > 0 ? '↑' : '↓'}{Math.abs(props.elevation)}</div>
							: null
					}
				</div>
			</Popover>
		</ErrorBoundary>
	);
};
