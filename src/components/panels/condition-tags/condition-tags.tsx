import { Tag, Tooltip } from 'antd';
import { useState, useSyncExternalStore } from 'react';
import { Condition } from '@/models/condition';
import { ConditionLogic } from '@/logic/condition-logic';
import { Markdown } from '@/components/controls/markdown/markdown';
import { getMotion } from '@/utils/motion';
import { useHeldValue } from '@/hooks/use-held-value';

import './condition-tags.scss';

// Saves that were rolled and failed, by condition: how many times each. It isn't part of the encounter (nothing changed),
// but it's worth showing on the condition's tag, which is somewhere else from where the save was rolled
const failed: Record<string, number> = {};
let failedKey = '{}';
const listeners = new Set<() => void>();

export const FailedSaves = {
	add: (conditionID: string) => {
		failed[conditionID] = (failed[conditionID] || 0) + 1;
		failedKey = JSON.stringify(failed);
		listeners.forEach(listener => listener());
	},
	// The save was rolled again, and made
	remove: (conditionID: string) => {
		if (failed[conditionID]) {
			failed[conditionID] -= 1;
			failedKey = JSON.stringify(failed);
			listeners.forEach(listener => listener());
		}
	},
	subscribe: (listener: () => void) => {
		listeners.add(listener);
		return () => {
			listeners.delete(listener);
		};
	},
	getKey: () => failedKey
};

interface Props {
	conditions: Condition[];
}

/**
 * A creature's conditions, as tags that come and go: a new one pops in, one that's ended bursts, and one whose save was failed thuds and stays.
 * Only for changes made while it's on screen, and it waits while something covers it (see CountingHoldContext).
 */
export const ConditionTags = (props: Props) => {
	const key = useHeldValue(JSON.stringify(props.conditions));
	const failedNow = useHeldValue(useSyncExternalStore(FailedSaves.subscribe, FailedSaves.getKey));
	// The failed saves there had been when this appeared: those aren't shown
	const [ failedBefore ] = useState(failedNow);

	// What's drawn: the conditions, with those that have just arrived marked, and those that have just gone kept until they've been seen to go
	const [ drawn, setDrawn ] = useState({ key: key, tags: (JSON.parse(key) as Condition[]).map(c => ({ condition: c, state: '' })) });
	if (drawn.key !== key) {
		const now = JSON.parse(key) as Condition[];
		const leaving = getMotion() === 'off' ? [] : drawn.tags.filter(t => !now.some(c => c.id === t.condition.id));
		setDrawn({
			key: key,
			tags: [
				// Those that stay or go keep their places; a change to one that stays shows at once
				...drawn.tags.flatMap(t => {
					const current = now.find(c => c.id === t.condition.id);
					if (current) {
						return [ { condition: current, state: t.state === 'leaving' ? 'arrived' : t.state } ];
					}
					return leaving.includes(t) ? [ { condition: t.condition, state: 'leaving' } ] : [];
				}),
				...now.filter(c => !drawn.tags.some(t => t.condition.id === c.id)).map(c => ({ condition: c, state: 'arrived' }))
			]
		});
	}

	const remove = (id: string) => {
		setDrawn(d => ({ key: d.key, tags: d.tags.filter(t => (t.condition.id !== id) || (t.state !== 'leaving')) }));
	};

	const counts = JSON.parse(failedNow) as Record<string, number>;
	const countsBefore = JSON.parse(failedBefore) as Record<string, number>;

	return (
		<>
			{
				drawn.tags.map(t => {
					const text = ConditionLogic.getText(t.condition);
					const thuds = (counts[t.condition.id] || 0) - (countsBefore[t.condition.id] || 0);
					const className = [ 'condition-tag', t.state, (thuds > 0) && (t.state !== 'leaving') ? 'thud' : '' ].filter(c => !!c).join(' ');
					return (
						<Tooltip key={t.condition.id} classNames={{ root: 'condition-rules-tooltip' }} title={text && (t.state !== 'leaving') ? <Markdown text={text} /> : null}>
							<Tag
								// A failed save thuds each time
								key={thuds}
								className={className}
								variant='outlined'
								aria-hidden={t.state === 'leaving' ? true : undefined}
								onAnimationEnd={t.state === 'leaving' ? () => remove(t.condition.id) : undefined}
							>
								{ConditionLogic.getFullDescription(t.condition)}
							</Tag>
						</Tooltip>
					);
				})
			}
		</>
	);
};
