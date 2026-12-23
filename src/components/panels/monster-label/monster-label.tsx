import { Flex, Tag } from 'antd';
import { CountingNumber } from '@/components/controls/counting-number/counting-number';
import { Fixture } from '@/models/fixture';
import { FixtureLogic } from '@/logic/fixture-logic';
import { Monster } from '@/models/monster';
import { MonsterLogic } from '@/logic/monster-logic';
import { ReactNode } from 'react';
import { Terrain } from '@/models/terrain';
import { TerrainLogic } from '@/logic/terrain-logic';
import { useChangeCount } from '@/hooks/use-change-count';

import './monster-label.scss';

interface MonsterLabelProps {
	monster: Monster;
	extra?: ReactNode;
	// For a monster that's being edited: its level counts to a new value, and a change of role fades from one colour to the next
	live?: boolean;
}

export const MonsterLabel = (props: MonsterLabelProps) => {
	const desc = MonsterLogic.getMonsterDescription(props.monster);
	const type = props.monster.role.type.toLowerCase().replace(' ', '');

	// The level, and whatever is written after it ("Horde Brute")
	const match = /^Level (\d+)(.*)$/.exec(desc);
	const level = match ? parseInt(match[1]) : null;
	const rest = match ? match[2].trim() : desc;

	// Whether the role, or anything else written after the level, has changed while this has been on screen
	const typeChanges = useChangeCount(type);
	const restChanges = useChangeCount(rest);

	if (!desc) {
		return null;
	}

	const classNames = [ 'monster-label', type ];
	if (props.live) {
		classNames.push('live');
		if (typeChanges > 0) {
			classNames.push('role-changed');
		}
	}

	return (
		<div className={classNames.join(' ')}>
			{props.live && (typeChanges > 0) ? <div key={typeChanges} className='role-sweep' /> : null}
			<Flex orientation='vertical' gap={8}>
				<Flex gap={3}>
					{props.monster.keywords.filter(k => !!k).map((k, n) => <Tag key={n} variant='outlined'>{k}</Tag>)}
				</Flex>
				{
					props.live ?
						<div>
							{level !== null ? <>Level <CountingNumber value={level} /> </> : null}
							<span key={restChanges} className={restChanges > 0 ? 'role-text changed' : 'role-text'}>{rest}</span>
						</div>
						:
						<div>{desc}</div>
				}
			</Flex>
			{props.extra}
		</div>
	);
};

interface TerrainLabelProps {
	terrain: Terrain;
	extra?: ReactNode;
}

export const TerrainLabel = (props: TerrainLabelProps) => {
	const desc = TerrainLogic.getTerrainDescription(props.terrain);
	if (!desc) {
		return null;
	}

	const type = props.terrain.role.type.toLowerCase().replace(' ', '');
	return (
		<div className={`terrain-label ${type}`}>
			<div>{desc}</div>
			{props.extra}
		</div>
	);
};

interface FixtureLabelProps {
	fixture: Fixture;
	extra?: ReactNode;
}

export const FixtureLabel = (props: FixtureLabelProps) => {
	const desc = FixtureLogic.getFixtureDescription(props.fixture);
	if (!desc) {
		return null;
	}

	const type = props.fixture.role.type.toLowerCase().replace(' ', '');
	return (
		<div className={`fixture-label ${type}`}>
			<div>{desc}</div>
			{props.extra}
		</div>
	);
};
