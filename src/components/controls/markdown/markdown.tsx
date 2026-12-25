import { BlockTypeSelect, BoldItalicUnderlineToggles, CodeToggle, CreateLink, InsertTable, ListsToggle, MDXEditor, headingsPlugin, imagePlugin, linkDialogPlugin, linkPlugin, listsPlugin, quotePlugin, tablePlugin, thematicBreakPlugin, toolbarPlugin } from '@mdxeditor/editor';
import { useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { Utils } from '@/utils/utils';
import { useDebounce } from '@/hooks/use-debounce';
import { useTheme } from '@/hooks/use-theme';
import { useUndoStepped } from '@/hooks/use-undo-history';

import '@mdxeditor/editor/style.css';
import './markdown.scss';

interface MarkdownProps {
	text: string;
	className?: string;
	useSpan?: boolean;
}

export const Markdown = (props: MarkdownProps) => {
	if (!props.text) {
		return null;
	}

	return (
		<ErrorBoundary>
			{
				props.useSpan ?
					<span className={props.className} dangerouslySetInnerHTML={{ __html: Utils.markdownToHtml(props.text.trim()) }} />
					:
					<div className={props.className} dangerouslySetInnerHTML={{ __html: Utils.markdownToHtml(props.text.trim()) }} />
			}
		</ErrorBoundary>
	);
};

interface MarkdownEditorProps {
	placeholder?: string;
	value: string;
	fill?: boolean;
	onChange: (value: string) => void;
}

export const MarkdownEditor = (props: MarkdownEditorProps) => {
	// The editor only takes its text as it starts, so it's started again (with a new key) when the text is changed from outside
	const [ started, setStarted ] = useState(() => ({ key: 0, value: props.value, markdown: props.value.replaceAll('<', '\\<') }));
	const [ value, setValue ] = useState(props.value);
	// After an undo or redo, the text it's given is the text: whatever was here (even something typed a moment ago) is dropped
	const stepped = useUndoStepped();
	if (stepped && (props.value !== value)) {
		setValue(props.value);
		setStarted({ key: started.key + 1, value: props.value, markdown: props.value.replaceAll('<', '\\<') });
	}
	const debouncedValue = useDebounce(value);
	// The text as last typed, which can be a moment ahead of the state above
	const latestValue = useRef(props.value);
	const { theme } = useTheme();
	useEffect(() => {
		latestValue.current = started.value;
	}, [ started ]);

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

	const onChange = (str: string, initialMarkdownNormalize: boolean) => {
		// As it loads, the editor can tidy the markdown it was given (bullet symbols, emphasis marks, spacing).
		// Nobody made that edit, so it isn't reported
		if (initialMarkdownNormalize) {
			return;
		}

		const sanitized = str.replaceAll('\\<', '<');
		latestValue.current = sanitized;
		setValue(sanitized);
	};

	// Leaving the editor reports straight away. Whatever is clicked next (a save button, another element to edit)
	// has to see what was typed, and may take this editor off the page before the debounce settles
	const onBlur = () => {
		if (latestValue.current !== props.value) {
			props.onChange(latestValue.current);
		}
	};

	const onError = (payload: { error: string, source: string }) => {
		console.error('Error parsing markdown');
		console.error(payload.error);
		console.error(payload.source);
	};

	return (
		<MDXEditor
			key={started.key}
			// The editor's own dark palette, so its toolbar icons and pickers match the app
			className={[ 'markdown-editor', props.fill ? 'fill' : '', theme === 'dark' ? 'dark-theme' : '' ].filter(Boolean).join(' ')}
			placeholder={props.placeholder}
			plugins={[
				headingsPlugin(),
				listsPlugin(),
				quotePlugin(),
				tablePlugin(),
				thematicBreakPlugin(),
				linkPlugin(),
				linkDialogPlugin(),
				imagePlugin(),
				toolbarPlugin({
					toolbarClassName: 'markdown-editor-toolbar',
					toolbarContents: () => (
						<>
							<BlockTypeSelect />
							<BoldItalicUnderlineToggles />
							<ListsToggle />
							<CodeToggle />
							<CreateLink />
							<InsertTable />
						</>
					)
				})
			]}
			markdown={started.markdown}
			onChange={onChange}
			onBlur={onBlur}
			onError={onError}
		/>
	);
};
