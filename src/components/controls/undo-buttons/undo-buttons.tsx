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

export const UndoButtons = (props: Props) => {
	return (
		<Space size={0}>
			<Button type='text' icon={<UndoOutlined />} title='Undo (Ctrl+Z)' disabled={!props.history.canUndo} onClick={props.history.undo} />
			<Button type='text' icon={<RedoOutlined />} title='Redo (Ctrl+Shift+Z)' disabled={!props.history.canRedo} onClick={props.history.redo} />
		</Space>
	);
};
