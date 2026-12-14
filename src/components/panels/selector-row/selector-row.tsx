import { ReactNode, useEffect, useRef } from 'react';
import { Flex } from 'antd';

import './selector-row.scss';

interface Props {
	content: ReactNode;
	info?: ReactNode;
	selected: boolean;
	// Flashed once and scrolled to, so it stands out (when coming back to it from its editor, say)
	flash?: boolean;
	onSelect: () => void;
}

export const SelectorRow = (props: Props) => {
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (props.flash) {
			// In the middle of the list, so there's no mistaking it for one at its edge
			ref.current?.scrollIntoView({ block: 'center' });
		}
	}, [ props.flash ]);

	const classNames = [ 'selector-row' ];
	if (props.selected) {
		classNames.push('selected');
	}
	if (props.flash) {
		classNames.push('flash');
	}

	return (
		<div ref={ref} className={classNames.join(' ')} onClick={() => props.onSelect()}>
			<Flex align='center' justify='space-between' gap={5}>
				<div className='content'>{props.content}</div>
				{props.info ? <div className='info'>{props.info}</div> : null}
			</Flex>
		</div>
	);
};
