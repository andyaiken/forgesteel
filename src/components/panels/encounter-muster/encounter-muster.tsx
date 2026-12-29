import { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { MusterGroup, MusterLogic } from '@/logic/muster-logic';
import { useHeroes, useOptions } from '@/contexts/data-context';
import { Empty } from '@/components/controls/empty/empty';
import { Encounter } from '@/models/encounter';
import type { MusterScene } from '@/components/panels/encounter-muster/muster-scene';
import { OptionsLogic } from '@/logic/options-logic';
import { Sourcebook } from '@/models/sourcebook';

import './encounter-muster.scss';

interface Props {
	encounter: Encounter;
	sourcebooks: Sourcebook[];
}

// What's on the table, in words
const describe = (groups: MusterGroup[]) => groups.map(group => {
	const counts = new Map<string, number>();
	group.minis.forEach(m => counts.set(m.name, (counts.get(m.name) ?? 0) + 1));
	return `${group.label}: ${[ ...counts.entries() ].map(([ name, count ]) => `${count} ${name}`).join(', ')}`;
}).join('. ');

/**
 * The whole encounter stood up on a table as paper standees, each group on its own mat, at the sizes they really are.
 * Reinforcements wait off the edge of the table.
 */
export const EncounterMuster = (props: Props) => {
	const stageRef = useRef<HTMLDivElement>(null);
	const [ scene, setScene ] = useState<MusterScene | null>(null);
	const [ failed, setFailed ] = useState(false);
	const options = useOptions();
	const heroes = useHeroes();
	const heroCount = OptionsLogic.getHeroCount(OptionsLogic.forEncounter(options, props.encounter), heroes);

	const groups = useMemo(() => MusterLogic.getGroups(props.encounter, props.sourcebooks, heroCount), [ props.encounter, props.sourcebooks, heroCount ]);
	const empty = groups.length === 0;

	useEffect(() => {
		if (empty) {
			return;
		}

		let made: MusterScene | null = null;
		let gone = false;
		// (The 3D code is large, so it's fetched only when there's something to show)
		import('@/components/panels/encounter-muster/muster-scene')
			.then(module => {
				if (!gone && stageRef.current) {
					made = new module.MusterScene(stageRef.current);
					setScene(made);
				}
			})
			.catch(ex => {
				if (!gone) {
					console.error(ex);
					setFailed(true);
				}
			});

		return () => {
			gone = true;
			made?.dispose();
			setScene(null);
		};
	}, [ empty ]);

	useEffect(() => {
		scene?.show(groups).catch(ex => {
			console.error(ex);
			setFailed(true);
		});
	}, [ scene, groups ]);

	const onKeyDown = (e: KeyboardEvent) => {
		if ((e.key === 'ArrowLeft') || (e.key === 'ArrowRight')) {
			e.preventDefault();
			scene?.turnBy(e.key === 'ArrowLeft' ? -0.15 : 0.15);
		}
	};

	if (empty) {
		return <Empty text='Add some monsters to see them on the table' />;
	}
	if (failed) {
		return <Empty text='The table can’t be shown on this device' />;
	}

	return (
		<div
			ref={stageRef}
			className='encounter-muster'
			role='img'
			aria-label={`${describe(groups)}. The left and right arrow keys turn the table.`}
			tabIndex={0}
			onKeyDown={onKeyDown}
		/>
	);
};
