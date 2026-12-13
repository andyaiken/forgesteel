import { EncounterGroupColors, getEncounterGroupColor } from '@/data/encounter-group-colors';
import { Tooltip } from 'antd';

import './group-color.scss';

interface DotProps {
	color: string | undefined;
}

export const GroupColorDot = (props: DotProps) => {
	const color = getEncounterGroupColor(props.color);
	if (!color) {
		return null;
	}

	return <span className='group-color-dot' title={color.name} style={{ background: color.value }} />;
};

interface PickerProps {
	value: string | undefined;
	disabled?: boolean;
	// Whether there's a swatch for no colour (by default, there is)
	allowNone?: boolean;
	// Colours that can't be chosen (by key), with why, for their tooltips
	unavailable?: Record<string, string>;
	onChange: (value: string | undefined) => void;
}

export const GroupColorPicker = (props: PickerProps) => {
	return (
		<div className='group-color-picker'>
			{
				props.allowNone === false ?
					null :
					<Tooltip title='No colour'>
						<button
							type='button'
							className={props.value ? 'swatch none' : 'swatch none selected'}
							disabled={props.disabled}
							onClick={() => props.onChange(undefined)}
						/>
					</Tooltip>
			}
			{
				EncounterGroupColors.map(c => {
					const why = props.unavailable?.[c.key];
					return (
						<Tooltip key={c.key} title={why ? `${c.name} (${why})` : c.name}>
							<button
								type='button'
								className={props.value === c.key ? 'swatch selected' : 'swatch'}
								style={{ background: c.value }}
								disabled={props.disabled || !!why}
								onClick={() => props.onChange(c.key)}
							/>
						</Tooltip>
					);
				})
			}
		</div>
	);
};
