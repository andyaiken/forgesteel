import { CSSProperties, ReactNode } from 'react';
import { Flex, Tag } from 'antd';

import './header-text.scss';

export type HeaderTag = string | { label: string, title?: string };

interface Props {
	children: ReactNode;
	level?: number;
	strikethrough?: boolean;
	ribbon?: ReactNode;
	tags?: HeaderTag[];
	extra?: ReactNode;
	className?: string;
	style?: CSSProperties;
}

export const HeaderText = (props: Props) => {
	if (!props.children) {
		return null;
	}

	return (
		<div className={[ 'header-text-panel', `level-${props.level || 2}`, props.className ].filter(c => !!c).join(' ')} style={props.style}>
			<div className='header-text-content'>
				{props.ribbon}
				<div className={props.strikethrough ? 'header-text strikethrough' : 'header-text'}>{props.children}</div>
				{
					props.tags ?
						<Flex gap={3} wrap={true}>
							{
								props.tags.map((t, n) => (
									<Tag key={n} variant='outlined' title={(typeof t === 'string') ? undefined : t.title}>
										{(typeof t === 'string') ? t : t.label}
									</Tag>
								))
							}
						</Flex>
						: null
				}
			</div>
			{props.extra}
		</div>
	);
};
