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
	onChange: (value: string | undefined) => void;
}

export const GroupColorPicker = (props: PickerProps) => {
	return (
		<div className='group-color-picker'>
			<Tooltip title='No colour'>
				<button
					type='button'
					className={props.value ? 'swatch none' : 'swatch none selected'}
					disabled={props.disabled}
					onClick={() => props.onChange(undefined)}
				/>
			</Tooltip>
			{
				EncounterGroupColors.map(c => (
					<Tooltip key={c.key} title={c.name}>
						<button
							type='button'
							className={props.value === c.key ? 'swatch selected' : 'swatch'}
							style={{ background: c.value }}
							disabled={props.disabled}
							onClick={() => props.onChange(c.key)}
						/>
					</Tooltip>
				))
			}
		</div>
	);
};
