import { CSSProperties, useEffect, useState, useSyncExternalStore } from 'react';
import { RemoteChanges, RemoteMarks } from '@/logic/remote-changes';
import { ChangeLogic } from '@/logic/change-logic';
import { useHeldValue } from '@/hooks/use-held-value';

import './remote-mark.scss';

interface Props {
	id: string;
}

/**
 * Says that whoever this is drawn on has just been changed by a connected player, or by an undo or redo: the row pulses once,
 * with a small mark (in the player's colour, if it was a player), and a few words at its end say what changed.
 * Put it inside something with `position: relative`. Only for changes made while it's on screen, and it waits while something covers it.
 */
export const RemoteMark = (props: Props) => {
	const key = useHeldValue(useSyncExternalStore(RemoteChanges.subscribe, RemoteChanges.getKey));
	const mark = (JSON.parse(key) as RemoteMarks)[props.id];
	const count = mark?.count || 0;
	// Drawn afresh while a change was being shown (the row has just moved to another section): it's shown again here
	const [ carried ] = useState(() => RemoteChanges.getShowing(props.id));

	// The changes shown are those after `from`. One that comes while the last is still showing joins it; otherwise it starts again
	const [ seen, setSeen ] = useState({ count: count, from: carried ? carried.from : count, changes: 0, at: carried ? RemoteChanges.getTime() - carried.time : 0 });
	if (seen.count !== count) {
		const showing = (seen.at > 0) && RemoteChanges.isShowing(seen.at);
		setSeen({ count: count, from: showing ? seen.from : seen.count, changes: seen.changes + 1, at: RemoteChanges.getTime() });
	}
	useEffect(() => {
		if (seen.changes > 0) {
			RemoteChanges.showing(props.id, seen.from);
		}
	}, [ seen, props.id ]);

	if (!mark || ((seen.changes === 0) && (carried === null))) {
		return null;
	}

	const style = {
		...(mark.color ? { '--remote-mark': mark.color } : {}),
		// One that's carried on from the row's last place picks up where that left off
		'--remote-mark-delay': (seen.changes === 0) && (carried !== null) ? `-${Math.round(carried.time)}ms` : '0ms'
	} as CSSProperties;
	const text = ChangeLogic.describe(RemoteChanges.getChanges(props.id, seen.from, count)).join(' · ');

	return (
		<span key={seen.changes} className={`remote-mark ${mark.cause}`} style={style}>
			<span className='remote-mark-edge' aria-hidden={true}>
				<span className='remote-mark-dot' />
			</span>
			{text ? <span className='remote-mark-text'>{text}</span> : null}
		</span>
	);
};
