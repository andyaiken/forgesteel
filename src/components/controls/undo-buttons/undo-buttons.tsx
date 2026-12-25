import { Button, Space } from 'antd';
import { RedoOutlined, UndoOutlined } from '@ant-design/icons';

interface Props {
	history: {
		undo: () => void;
		redo: () => void;
		canUndo: boolean;
		canRedo: boolean;
	};
}

// (On a Mac the shortcut is on the Command key)
const modifier = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl+';

export const UndoButtons = (props: Props) => {
	return (
		<Space size={0}>
			<Button type='text' icon={<UndoOutlined />} title={`Undo (${modifier}Z)`} disabled={!props.history.canUndo} onClick={props.history.undo} />
			<Button type='text' icon={<RedoOutlined />} title={`Redo (${modifier === '⌘' ? '⇧⌘' : 'Ctrl+Shift+'}Z)`} disabled={!props.history.canRedo} onClick={props.history.redo} />
		</Space>
	);
};
