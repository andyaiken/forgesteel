import { Element } from '@/models/element';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { MarkdownEditor } from '@/components/controls/markdown/markdown';
import { NameSuggestions } from '@/components/panels/name-suggestions/name-suggestions';
import { Space } from 'antd';
import { TextInput } from '@/components/controls/text-input/text-input';
import { Utils } from '@/utils/utils';
import { useState } from 'react';
import { useUndoStepped } from '@/hooks/use-undo-history';

import './name-desc-edit-panel.scss';

interface Props {
	element: Element;
	showNameGenerator?: boolean;
	// Puts the cursor in the name as soon as the panel appears
	autoFocusName?: boolean;
	onChange: (name: string, desc: string) => void;
}

export const NameDescEditPanel = (props: Props) => {
	const [ element, setElement ] = useState(Utils.copy(props.element));
	// After an undo or redo, the name and description are the ones it's given
	const stepped = useUndoStepped();
	if (stepped) {
		setElement(Utils.copy(props.element));
	}

	const setName = (value: string) => {
		const copy = Utils.copy(element);
		copy.name = value;
		setElement(copy);
		props.onChange(value, element.description);
	};

	const setDescription = (value: string) => {
		const copy = Utils.copy(element);
		copy.description = value;
		setElement(copy);
		props.onChange(element.name, value);
	};

	return (
		<div className='name-desc-edit-panel'>
			<HeaderText>Name</HeaderText>
			<Space.Compact style={{ width: '100%' }}>
				<TextInput
					status={element.name === '' ? 'warning' : ''}
					placeholder='Name'
					allowClear={true}
					autoFocus={props.autoFocusName}
					value={element.name}
					onChange={setName}
				/>
				{
					props.showNameGenerator ?
						<NameSuggestions onSelect={setName} />
						: null
				}
			</Space.Compact>
			<HeaderText>Description</HeaderText>
			<MarkdownEditor value={element.description} onChange={setDescription} />
		</div>
	);
};
