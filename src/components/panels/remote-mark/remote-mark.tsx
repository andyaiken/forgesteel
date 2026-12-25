import { CSSProperties, useEffect, useState, useSyncExternalStore } from 'react';
import { RemoteChanges } from '@/logic/remote-changes';
import { useHeldValue } from '@/hooks/use-held-value';

import './remote-mark.scss';

interface Props {
	id: string;
}

/**
 * Says that a connected player has just changed whoever this is drawn on: the row pulses once, with a small mark in the player's colour.
 * Put it inside something with `position: relative`. Only for changes made while it's on screen, and it waits while something covers it.
 */
export const RemoteMark = (props: Props) => {
	const key = useHeldValue(useSyncExternalStore(RemoteChanges.subscribe, RemoteChanges.getKey));
	const [ before ] = useState(key);
	// Drawn afresh while a change was being shown (the row has just moved to another section): it's shown again here
	const [ carried ] = useState(() => (RemoteChanges.wasShowing(props.id) ? RemoteChanges.getShowingTime(props.id) : null));

	const change = (JSON.parse(key) as Record<string, { count: number, color: string | null } | undefined>)[props.id];
	const was = (JSON.parse(before) as Record<string, { count: number } | undefined>)[props.id];
	const count = (change?.count || 0) - (was?.count || 0);
	useEffect(() => {
		if (count > 0) {
			RemoteChanges.showing(props.id);
		}
	}, [ count, props.id ]);

	if (!change || ((count <= 0) && (carried === null))) {
		return null;
	}

	// One that's carried on from the row's last place picks up where that left off
	const style = {
		...(change.color ? { '--remote-mark': change.color } : {}),
		...((count <= 0) && (carried !== null) ? { animationDelay: `-${Math.round(carried)}ms` } : {})
	} as CSSProperties;

	return (
		<span key={count} className='remote-mark' style={style} aria-hidden={true}>
			<span className='remote-mark-dot' />
		</span>
	);
};
