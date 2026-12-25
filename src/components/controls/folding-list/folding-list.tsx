import { Children, ReactElement, ReactNode, isValidElement, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getMotion } from '@/utils/motion';

import './folding-list.scss';

interface Props {
	// The rows, each with a key that stays with it
	children: ReactNode;
}

interface LeavingRow {
	key: string;
	// A picture of the row as it was (its HTML), not the row itself: a row that's gone mustn't go on running
	html: string;
	index: number;
}

/**
 * A list, one row under another, whose rows unfold as they're added, fold away as they're removed, and slide when they change places.
 * Nothing moves for the rows it first appears with, or with the Motion option off.
 * It's for a list in an area that scrolls (where a view transition would draw the moving rows over everything else).
 */
export const FoldingList = (props: Props) => {
	const rows = Children.toArray(props.children).filter(isValidElement);
	const keys = rows.map(row => `${row.key}`);
	// Each row as it's drawn on the page, so that one that's gone can still be shown, as a picture, while it folds away
	const drawn = useRef(new Map<string, HTMLDivElement>());
	const [ seenKeys, setSeenKeys ] = useState(keys);
	const [ arriving, setArriving ] = useState<string[]>([]);
	const [ leaving, setLeaving ] = useState<LeavingRow[]>([]);
	const [ slideFrom, setSlideFrom ] = useState<Map<string, number> | null>(null);

	if (keys.join('|') !== seenKeys.join('|')) {
		setSeenKeys(keys);
		// The same rows in a different order: where each one is now, for it to slide from
		const reordered = (getMotion() !== 'off') && ([ ...keys ].sort().join('|') === [ ...seenKeys ].sort().join('|'));
		setSlideFrom(reordered ? new Map([ ...drawn.current ].map(([ key, element ]) => [ key, element.getBoundingClientRect().top ])) : null);
		if (getMotion() !== 'off') {
			const added = keys.filter(key => !seenKeys.includes(key));
			const removed = seenKeys
				.map((key, index) => ({ key: key, html: drawn.current.get(key)?.innerHTML ?? '', index: index }))
				.filter(x => !keys.includes(x.key) && !!x.html);
			setArriving([ ...arriving.filter(key => keys.includes(key)), ...added ]);
			setLeaving([ ...leaving.filter(x => !keys.includes(x.key)), ...removed ]);
		}
	}

	// Once they've had time to fold, the rows that left are dropped, and the ones that arrived are rows like any other
	useEffect(() => {
		if ((arriving.length === 0) && (leaving.length === 0)) {
			return;
		}
		const timer = setTimeout(() => {
			setArriving([]);
			setLeaving([]);
		}, 240);
		return () => clearTimeout(timer);
	}, [ arriving, leaving ]);

	// When the same rows come in a different order, each slides to its new place from where it was
	// (which is read above, as the new order is first seen: the rows are still where they were then, whatever has opened or closed since)
	useLayoutEffect(() => {
		if (!slideFrom) {
			return;
		}
		drawn.current.forEach((element, key) => {
			const from = slideFrom.get(key);
			const moved = from === undefined ? 0 : from - element.getBoundingClientRect().top;
			if (moved !== 0) {
				element.animate([ { transform: `translateY(${moved}px)` }, { transform: 'none' } ], { duration: 200, easing: 'ease-out' });
			}
		});
	}, [ slideFrom ]);

	// The rows that are leaving go back where they were
	const shown: { key: string, row?: ReactElement, html?: string, state: string }[] = rows.map((row, n) => ({ key: keys[n], row: row, state: arriving.includes(keys[n]) ? 'arriving' : '' }));
	[ ...leaving ]
		.filter(x => !keys.includes(x.key))
		.sort((a, b) => a.index - b.index)
		.forEach(x => shown.splice(Math.min(x.index, shown.length), 0, { key: x.key, html: x.html, state: 'leaving' }));

	if (shown.length === 0) {
		return null;
	}

	const setDrawn = (key: string, element: HTMLDivElement | null) => {
		if (element) {
			drawn.current.set(key, element);
		} else {
			drawn.current.delete(key);
		}
	};

	return (
		<div className='folding-list'>
			{
				shown.map(x => (
					<div key={x.key} className={`folding-row ${x.state}`} inert={x.state === 'leaving'} aria-hidden={x.state === 'leaving' ? true : undefined}>
						{
							x.row ?
								<div key='row' className='folding-row-content' ref={element => setDrawn(x.key, element)}>{x.row}</div>
								: <div key='picture' className='folding-row-content' dangerouslySetInnerHTML={{ __html: x.html ?? '' }} />
						}
					</div>
				))
			}
		</div>
	);
};
