import { ReactNode, useState } from 'react';
import { useChangeCount } from '@/hooks/use-change-count';

import './tab-label.scss';

interface Props {
	children: ReactNode;
	// How many things the tab holds (nothing is shown for none)
	count?: number;
	// Something on the tab has changed since it was last looked at
	marked?: boolean;
}

/**
 * A tab's label, which can say how many things are on the tab and show a dot when something on it has changed out of sight.
 */
export const TabLabel = (props: Props) => {
	const count = props.count ?? 0;
	const changes = useChangeCount(count);

	return (
		<span className='tab-label'>
			{props.children}
			{count > 0 ? <span key={changes} className={changes > 0 ? 'tab-count changed' : 'tab-count'}>{count}</span> : null}
			{props.marked ? <span className='tab-dot' role='img' aria-label='changed' title='Changed since you last looked' /> : null}
		</span>
	);
};

/**
 * Which tabs have changed out of sight.
 * @param active the tab that's showing
 * @param watched for each tab worth watching, a value that changes when what's on that tab does
 * @returns the tabs whose value has changed while another tab was showing, until they're next shown
 */
export const useTabMarks = (active: string, watched: Record<string, string | number>) => {
	const [ seen, setSeen ] = useState({ active: active, watched: watched, marked: [] as string[] });

	const keys = Object.keys(watched);
	const same = (seen.active === active)
		&& (keys.length === Object.keys(seen.watched).length)
		&& keys.every(key => seen.watched[key] === watched[key]);
	if (same) {
		return seen.marked;
	}

	// (A tab that has only just appeared counts as changed; one that's gone is forgotten)
	const marked = [
		...seen.marked.filter(key => keys.includes(key)),
		...keys.filter(key => (seen.watched[key] !== watched[key]) && !seen.marked.includes(key))
	].filter(key => key !== active);
	setSeen({ active: active, watched: watched, marked: marked });
	return marked;
};
