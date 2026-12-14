import { CSSProperties, ReactNode, useEffect, useState } from 'react';
import { Input } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { useDebounce } from '@/hooks/use-debounce';

interface Props {
	value: string;
	disabled?: boolean;
	placeholder?: string;
	status?: '' | 'error' | 'warning' | 'success' | 'validating'
	allowClear?: boolean;
	// Puts the cursor in the field as soon as it appears
	autoFocus?: boolean;
	suffix?: ReactNode;
	style?: CSSProperties;
	onChange: (value: string) => void;
}

export const TextInput = (props: Props) => {
	const [ value, setValue ] = useState(props.value);
	const debouncedValue = useDebounce(value);

	useEffect(
		() => setValue(props.value),
		[ props.value ]
	);

	// Only report upwards when the debounced value settles - depending on the callback too would
	// re-notify the parent every time it re-renders with a fresh inline handler.
	// Skip it when the value is what the parent already has (as it is on mount), or the parent
	// would see an edit nobody made
	useEffect(
		() => {
			if (debouncedValue !== props.value) {
				props.onChange(debouncedValue);
			}
		},
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[ debouncedValue ]
	);

	// Leaving the field reports straight away. Whatever is clicked next (a save button, another element to edit)
	// has to see what was typed, and may take this field off the page before the debounce settles
	const reportNow = () => {
		if (value !== props.value) {
			props.onChange(value);
		}
	};

	return (
		<Input
			value={value}
			disabled={props.disabled}
			placeholder={props.placeholder}
			status={props.status}
			allowClear={props.allowClear}
			autoFocus={props.autoFocus}
			suffix={props.suffix}
			style={props.style}
			onChange={e => setValue(e.target.value)}
			onBlur={reportNow}
		/>
	);
};

interface SearchBoxProps {
	searchTerm: string;
	disabled?: boolean;
	style?: CSSProperties;
	setSearchTerm: (value: string) => void;
}

export const SearchBox = (props: SearchBoxProps) => {
	return (
		<TextInput
			placeholder='Search'
			allowClear={true}
			value={props.searchTerm}
			disabled={props.disabled}
			suffix={<SearchOutlined />}
			style={props.style}
			onChange={props.setSearchTerm}
		/>
	);
};
