import { MonsterToken, Token } from '@/components/panels/token/token';
import { ReactNode, useEffect, useRef } from 'react';
import { MonsterGroup } from '@/models/monster-group';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { getMotion } from '@/utils/motion';

import './monster-line-up.scss';

interface Props {
	monsterGroup: MonsterGroup;
	// The monster that's stepped forward, or null for the group itself
	selectedID: string | null;
	onSelect: (monsterID: string | null) => void;
}

const TOKEN_SIZE = 36;

/**
 * A monster group and its monsters as a row of tokens to choose from, with the chosen one stepped forward.
 * If there are too many for the width, the row scrolls sideways, and keeps the chosen one in view.
 */
export const MonsterLineUp = (props: Props) => {
	const rowRef = useRef<HTMLDivElement>(null);
	const seenID = useRef<string | null | undefined>(undefined);

	useEffect(() => {
		const row = rowRef.current;
		const chosen = row?.querySelector<HTMLElement>('.line-up-member.selected');
		if (row && chosen) {
			// (Only the row is scrolled: scrollIntoView could move the page as well)
			const offset = chosen.getBoundingClientRect().left - row.getBoundingClientRect().left;
			const smooth = (seenID.current !== undefined) && (getMotion() !== 'off');
			row.scrollTo({ left: row.scrollLeft + offset - ((row.clientWidth - chosen.offsetWidth) / 2), behavior: smooth ? 'smooth' : 'instant' });
		}
		seenID.current = props.selectedID;
	}, [ props.selectedID ]);

	const getMember = (id: string | null, name: string, title: string, token: ReactNode) => {
		const selected = props.selectedID === id;
		return (
			<button
				key={id ?? 'group'}
				type='button'
				className={selected ? 'line-up-member selected' : 'line-up-member'}
				aria-label={title}
				aria-current={selected ? 'true' : undefined}
				onClick={() => props.onSelect(id)}
			>
				<span className='line-up-token'>{token}</span>
				<span className='line-up-name' title={title}>{name}</span>
			</button>
		);
	};

	const groupName = props.monsterGroup.name || 'Unnamed Monster Group';

	return (
		<div className='monster-line-up' ref={rowRef} role='group' aria-label='What to edit'>
			{
				getMember(
					null,
					'Group',
					`Monster Group: ${groupName}`,
					<Token name={groupName} picture={props.monsterGroup.picture || undefined} role={MonsterRoleType.NoRole} type='monster' size={TOKEN_SIZE} />
				)
			}
			{props.monsterGroup.monsters.length > 0 ? <div className='line-up-divider' /> : null}
			{
				props.monsterGroup.monsters.map(m => {
					const name = MonsterLogic.getMonsterName(m, props.monsterGroup);
					return getMember(m.id, name, name, <MonsterToken monster={m} monsterGroup={props.monsterGroup} size={TOKEN_SIZE} />);
				})
			}
		</div>
	);
};
