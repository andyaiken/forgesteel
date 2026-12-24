import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Ability } from '@/models/ability';
import { AbilityLogic } from '@/logic/ability-logic';
import { AbilityPanel } from '@/components/panels/elements/ability-panel/ability-panel';
import { Hero } from '@/models/hero';
import { PanelMode } from '@/enums/panel-mode';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { getMotion } from '@/utils/motion';
import { useIsSmall } from '@/hooks/use-is-small';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useMotion } from '@/hooks/use-motion';
import { useOptions } from '@/contexts/data-context';

import './abilities-panel.scss';

interface Props {
	abilities: { ability: Ability, source: string, level: number | undefined }[];
	hero: Hero;
	// Which list this is (the filter it's showing, say). An ability that joins the list while it's still the same list arrives with a little motion; a different list is just shown
	listKey?: string;
	onSelectAbility: (ability: Ability) => void;
}

// How long a card takes to leave, which is how long the others wait before closing up
const LEAVE_TIME = 170;

export const AbilitiesPanel = (props: Props) => {
	const isSmall = useIsSmall();
	const options = useOptions();
	// On a phone (either way up) a card fills the screen, so the abilities are a list: each opens as a card
	const useRows = useMediaQuery('(max-width: 600px), (max-height: 500px)');

	// Which abilities are listed. The list shows a copy of this that catches up: first any card that's going (one that can no longer
	// be afforded, say) leaves, then the list changes, the cards that are still there slide to their new places and any new card arrives.
	// The cards are moved where they are, in the list, so that whatever the list is scrolled under still covers them.
	// A different list (another filter) is just shown.
	const motion = useMotion(options.motion);
	const ids = props.abilities.map(a => a.ability.id).join(' ');
	const [ shown, setShown ] = useState({ listKey: props.listKey, ids: ids, leaving: [] as string[], arrived: [] as string[] });
	if (shown.listKey !== props.listKey) {
		setShown({ listKey: props.listKey, ids: ids, leaving: [], arrived: [] });
	}
	const catchingUp = (motion !== 'off') && (shown.listKey === props.listKey) && (shown.ids !== ids);
	const settled = useRef(props.abilities);
	useEffect(() => {
		if (!catchingUp) {
			settled.current = props.abilities;
		}
	});
	const listRef = useRef<HTMLDivElement>(null);
	// Where each card was, just before the list changed
	const placed = useRef(new Map<string, DOMRect>());
	useEffect(() => {
		if (shown.ids === ids) {
			return;
		}
		const before = shown.ids.split(' ').filter(id => !!id);
		const after = ids.split(' ').filter(id => !!id);
		const leaving = catchingUp ? before.filter(id => !after.includes(id)) : [];
		const change = () => {
			placed.current = new Map();
			if (catchingUp && listRef.current) {
				[ ...listRef.current.children ].forEach((card, n) => placed.current.set(before[n], card.getBoundingClientRect()));
			}
			setShown(s => ({ ...s, ids: ids, leaving: [], arrived: catchingUp ? after.filter(id => !before.includes(id)) : [] }));
		};
		let timer = setTimeout(() => {
			if (leaving.length === 0) {
				change();
			} else {
				setShown(s => ({ ...s, leaving: leaving }));
				timer = setTimeout(change, LEAVE_TIME);
			}
		}, 0);
		return () => clearTimeout(timer);
	}, [ ids, shown.ids, catchingUp ]);
	useLayoutEffect(() => {
		const before = placed.current;
		placed.current = new Map();
		if ((before.size === 0) || !listRef.current || (getMotion() !== 'full')) {
			return;
		}
		const now = shown.ids.split(' ').filter(id => !!id);
		[ ...listRef.current.children ].forEach((card, n) => {
			const from = before.get(now[n]);
			if (!from) {
				return;
			}
			const to = card.getBoundingClientRect();
			const x = from.left - to.left;
			const y = from.top - to.top;
			if ((Math.abs(x) > 0.5) || (Math.abs(y) > 0.5)) {
				card.animate([ { transform: `translate(${x}px, ${y}px)` }, { transform: 'none' } ], { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
			}
		});
	}, [ shown.ids ]);

	const abilities = catchingUp ? settled.current : props.abilities;
	const getMark = (id: string) => shown.leaving.includes(id) ? ' leaving' : (shown.arrived.includes(id) ? ' arrived' : '');

	if (abilities.length === 0) {
		return null;
	}

	if (useRows) {
		return (
			<div className='abilities-section'>
				<div className='abilities-list' ref={listRef}>
					{
						abilities.map(a => (
							<button key={a.ability.id} type='button' className={`ability-row${getMark(a.ability.id)}`} onClick={() => props.onSelectAbility(a.ability)}>
								<AbilityPanel ability={a.ability} hero={props.hero} layout='row' />
							</button>
						))
					}
				</div>
			</div>
		);
	}

	return (
		<div className='abilities-section'>
			<div className={`abilities-grid ${options.abilityWidth.toLowerCase().replace(' ', '-')}`} ref={listRef}>
				{
					abilities.map(a => (
						<SelectablePanel key={a.ability.id} className={getMark(a.ability.id).trim() || undefined} style={isSmall ? undefined : { gridColumn: `span ${AbilityLogic.getPanelWidth(a.ability)}` }} onSelect={() => props.onSelectAbility(a.ability)}>
							<AbilityPanel
								ability={a.ability}
								hero={props.hero}
								mode={PanelMode.Full}
								warnings='brief'
								tags={[ a.level ? `${a.source} (level ${a.level})` : a.source ]}
							/>
						</SelectablePanel>
					))
				}
			</div>
		</div>
	);
};
