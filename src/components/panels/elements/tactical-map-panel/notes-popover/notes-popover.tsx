import { Markdown } from '@/components/controls/markdown/markdown';
import { Popover } from 'antd';
import { ReactElement } from 'react';

interface Props {
	notes: string | undefined;
	children: ReactElement;
}

/**
 * A map item's notes, shown when it's hovered over. An item with no notes gets no popover at all:
 * a map can have thousands of items, and a popover on each of them makes the map slow to draw (and to zoom).
 */
export const NotesPopover = (props: Props) => {
	if (!props.notes) {
		return props.children;
	}

	return (
		<Popover content={<Markdown text={props.notes} />}>
			{props.children}
		</Popover>
	);
};
