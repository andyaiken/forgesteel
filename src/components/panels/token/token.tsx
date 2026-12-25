import { CSSProperties, ReactNode } from 'react';
import { Hero, HeroOverview } from '@/models/hero';
import { Format } from '@/utils/format';
import { HeroLogic } from '@/logic/hero-logic';
import { Monster } from '@/models/monster';
import { MonsterGroup } from '@/models/monster-group';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { Pregen } from '@/models/pregen';
import { Terrain } from '@/models/terrain';
import { TerrainLogic } from '@/logic/terrain-logic';

import './token.scss';

interface Props {
	name: string;
	picture?: string;
	role: MonsterRoleType;
	type?: string;
	isDefeated?: boolean;
	size?: number;
	onClick?: () => void;
}

export const Token = (props: Props) => {
	const size = props.size ?? 22;

	let className = `token ${props.role.toLowerCase()}`;
	if (props.onClick) {
		className += ' clickable';
	}

	let innerClassName = 'inner-token';
	if (props.type) {
		innerClassName += ` ${props.type}`;
	}
	if (props.isDefeated) {
		innerClassName += ' defeated';
	}

	return (
		<div
			className={className}
			style={{ width: `${size}px`, height: `${size}px`, padding: `${size * 0.08}px` }}
			title={props.name}
			onClick={props.onClick}
		>
			<div
				className={innerClassName}
				style={{ fontSize: `${size * 0.3}px`, letterSpacing: `-${size * 0.01}px` }}
			>
				{
					props.picture ?
						<img className='portrait' src={props.picture} title={props.name} draggable={false} />
						:
						<span className='monogram'>{Format.getMonogram(props.name)}</span>
				}
			</div>
		</div>
	);
};

interface HeroTokenProps {
	hero: Hero;
	size?: number;
	onClick?: () => void;
}

export const HeroToken = (props: HeroTokenProps) => {
	return (
		<Token
			name={props.hero.name || 'Hero'}
			picture={props.hero.picture || undefined}
			role={MonsterRoleType.NoRole}
			type='hero'
			isDefeated={props.hero.state.defeated}
			size={props.size}
			onClick={props.onClick}
		/>
	);
};

interface PregenTokenProps {
	// Only its name is used, so anything with a name will do
	pregen: Pick<Pregen, 'name'>;
	size?: number;
	onClick?: () => void;
}

export const PregenToken = (props: PregenTokenProps) => {
	return (
		<Token
			name={props.pregen.name || 'Pregen'}
			role={MonsterRoleType.NoRole}
			type='hero'
			size={props.size}
			onClick={props.onClick}
		/>
	);
};

interface HeroOverviewTokenProps {
	hero: HeroOverview;
	size?: number;
	onClick?: () => void;
}

export const HeroOverviewToken = (props: HeroOverviewTokenProps) => {
	return (
		<Token
			name={props.hero.name || 'Hero'}
			picture={props.hero.picture || undefined}
			role={MonsterRoleType.NoRole}
			type='hero'
			size={props.size}
			onClick={props.onClick}
		/>
	);
};

interface HeroInfoProps {
	hero: Hero;
	style?: CSSProperties;
}

export const HeroInfo = (props: HeroInfoProps) => {
	return (
		<div className='combatant-button-content' style={props.style}>
			<HeroToken hero={props.hero} size={30} />
			<div className='combatant-button-details'>
				<div className='combatant-name'>{props.hero.name}</div>
				<div className='combatant-info'>{HeroLogic.getHeroDescription(props.hero)}</div>
			</div>
		</div>
	);
};

interface PregenInfoProps {
	// Only its name and description are used, so anything with those will do (such as a hero a player can claim)
	pregen: Pick<Pregen, 'name' | 'description'>;
	style?: CSSProperties;
}

export const PregenInfo = (props: PregenInfoProps) => {
	return (
		<div className='combatant-button-content' style={props.style}>
			<PregenToken pregen={props.pregen} size={30} />
			<div className='combatant-button-details'>
				<div className='combatant-name'>{props.pregen.name}</div>
				<div className='combatant-info'>{props.pregen.description}</div>
			</div>
		</div>
	);
};

interface MonsterTokenProps {
	monster: Monster;
	monsterGroup?: MonsterGroup;
	size?: number;
	onClick?: () => void;
}

export const MonsterToken = (props: MonsterTokenProps) => {
	return (
		<Token
			name={MonsterLogic.getMonsterName(props.monster, props.monsterGroup)}
			picture={props.monster.picture || props.monsterGroup?.picture || undefined}
			role={props.monster.role.type}
			type='monster'
			isDefeated={props.monster.state.defeated}
			size={props.size}
			onClick={props.onClick}
		/>
	);
};

interface MonsterInfoProps {
	monster: Monster;
	style?: CSSProperties;
	// What to show under the name, if not the usual description
	description?: ReactNode;
}

export const MonsterInfo = (props: MonsterInfoProps) => {
	return (
		<div className='combatant-button-content' style={props.style}>
			<MonsterToken monster={props.monster} size={30} />
			<div className='combatant-button-details'>
				<div className='combatant-name'>{props.monster.name}</div>
				<div className='combatant-info'>{props.description ?? MonsterLogic.getMonsterDescription(props.monster)}</div>
			</div>
		</div>
	);
};

interface TerrainInfoProps {
	terrain: Terrain;
	style?: CSSProperties;
}

export const TerrainInfo = (props: TerrainInfoProps) => {
	return (
		<div className='combatant-button-content' style={props.style}>
			<div className='combatant-button-details'>
				<div className='combatant-name'>{props.terrain.name}</div>
				<div className='combatant-info'>{TerrainLogic.getTerrainDescription(props.terrain)}</div>
			</div>
		</div>
	);
};
