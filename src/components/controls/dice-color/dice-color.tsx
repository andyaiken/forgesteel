import { Button, ColorPicker, Space } from 'antd';
import { LabelControl } from '@/components/controls/label-control/label-control';
import { Options } from '@/models/options';
import { hasMarkings } from '@/components/panels/dice-stage/dice-markings';
import { useDiceColor } from '@/hooks/use-dice-color';

// Colours that suit every material; the first is the usual one
const PRESETS = [ '#1c1c1e', '#6b7280', '#e8e6e1', '#c4123c', '#e07b2a', '#d4a017', '#2f8f4e', '#1f9a98', '#1844d0', '#6d35c9', '#d6589a', '#5a3a22' ];

interface Props {
	value: string;
	onChange: (value: string) => void;
}

/**
 * Chooses the colour of the 3D dice. There's nothing to show a player who has joined a session: their dice are the colour they have at the table.
 */
export const DiceColor = (props: Props) => {
	const { canChoose } = useDiceColor();
	if (!canChoose) {
		return null;
	}

	return (
		<LabelControl
			label='Dice colour'
			control={
				<ColorPicker
					format='hex'
					disabledAlpha={true}
					presets={[ { label: 'Suggested', colors: PRESETS } ]}
					value={props.value}
					onChangeComplete={c => props.onChange(c.toHexString())}
				/>
			}
		/>
	);
};

interface MarkingsProps {
	style: Options['diceStyle'];
	// Null for shades of the dice's own colour
	value: string | null;
	onChange: (value: string | null) => void;
}

const MARKINGS: Partial<Record<Options['diceStyle'], string>> = {
	stone: 'Speckle colour',
	marble: 'Vein colour',
	glitter: 'Flake colour'
};

/**
 * Chooses the colour of the markings in what the dice are made of; there's nothing to show for a material that has none.
 * A player who has joined a session can choose this: the dice themselves are still the colour they have at the table.
 */
export const DiceMarkingsColor = (props: MarkingsProps) => {
	const { color } = useDiceColor();
	if (!hasMarkings(props.style)) {
		return null;
	}

	return (
		<LabelControl
			label={MARKINGS[props.style] || 'Second colour'}
			control={
				<Space>
					<ColorPicker
						format='hex'
						disabledAlpha={true}
						presets={[ { label: 'Suggested', colors: PRESETS } ]}
						showText={props.value ? false : () => 'Automatic'}
						value={props.value || color}
						onChangeComplete={c => props.onChange(c.toHexString())}
					/>
					{props.value ? <Button type='text' title='Use shades of the dice colour' onClick={() => props.onChange(null)}>Automatic</Button> : null}
				</Space>
			}
		/>
	);
};
