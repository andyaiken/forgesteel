import { CSSProperties, ReactNode } from 'react';
import { Collapse, Flex, Tag } from 'antd';

import './expander.scss';

interface Props {
	id?: string;
	className?: string;
	title: ReactNode;
	tags?: string[];
	children: ReactNode;
	expandedByDefault?: boolean;
	extra?: ReactNode[];
	style?: CSSProperties
}

export const Expander = (props: Props) => {
	return (
		<div id={props.id} className={props.className} style={props.style} onClick={e => e.stopPropagation()}>
			<Collapse
				items={[
					{
						key: '1',
						label: props.tags ?
							<Flex align='center' gap={5}>
								{props.title}
								{props.tags.map((t, n) => <Tag key={n} variant='outlined'>{t}</Tag>)}
							</Flex>
							: props.title,
						children: props.children,
						extra: props.extra ?
							<>{props.extra}</>
							: null
					}
				]}
				defaultActiveKey={props.expandedByDefault ? '1' : undefined}
				expandIconPlacement='end'
			/>
		</div>
	);
};
