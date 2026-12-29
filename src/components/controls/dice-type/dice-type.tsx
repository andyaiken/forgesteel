import { useEffect, useState } from 'react';
import { DicePictures } from '@/components/panels/dice-stage/dice-pictures';
import { Options } from '@/models/options';
import { Select } from 'antd';
import { StopOutlined } from '@ant-design/icons';
import { useDiceColor } from '@/hooks/use-dice-color';
import { useTheme } from '@/hooks/use-theme';

import './dice-type.scss';

type DiceStyle = Options['diceStyle'];

// Plastic is the usual one; the rest are in alphabetical order
const TYPES: { value: DiceStyle, label: string }[] = [
	{ value: 'plastic', label: 'Plastic' },
	{ value: 'gem', label: 'Gem' },
	{ value: 'glass', label: 'Glass' },
	{ value: 'glitter', label: 'Glitter' },
	{ value: 'iridescent', label: 'Iridescent' },
	{ value: 'liquid', label: 'Liquid core' },
	{ value: 'marble', label: 'Marble' },
	{ value: 'metal', label: 'Metal' },
	{ value: 'pearl', label: 'Pearl' },
	{ value: 'stone', label: 'Stone' },
	{ value: 'velvet', label: 'Velvet' }
];

// How big the pictures are drawn, in pixels on the page
const PICTURE_SIZE = 64;

interface Props {
	// Empty if the 3D dice are off
	value: DiceStyle | '';
	// The colour of the markings in dice that have them; null for shades of the dice's own colour
	markings: string | null;
	// Whether the 3D dice can be turned off here
	allowOff?: boolean;
	onChange: (value: DiceStyle | '') => void;
}

/**
 * Chooses what the 3D dice look like they're made of, from pictures of a die of each material in the colour the dice are.
 */
export const DiceType = (props: Props) => {
	const { color } = useDiceColor();
	const onDark = useTheme().theme === 'dark';
	const [ pictures, setPictures ] = useState<Partial<Record<DiceStyle, string>>>({});
	const [ failed, setFailed ] = useState<boolean>(false);

	useEffect(() => DicePictures.hold(), []);

	useEffect(() => {
		let wanted = true;
		TYPES.forEach(type => {
			DicePictures.get(type.value, color, props.markings, onDark, PICTURE_SIZE, () => wanted)
				.then(picture => {
					if (wanted && picture) {
						setPictures(current => ({ ...current, [type.value]: picture }));
					}
				})
				.catch((err: unknown) => {
					if (wanted) {
						console.error(err);
						setFailed(true);
					}
				});
		});

		return () => {
			wanted = false;
		};
	}, [ color, props.markings, onDark ]);

	const options = [ ...(props.allowOff ? [ { value: '' as const, label: 'Off' } ] : []), ...TYPES ];
	const selected = options.find(o => o.value === props.value);

	if (failed) {
		// The dice can't be drawn here, so there are no pictures of them
		return (
			<div className='dice-type'>
				<div className='dice-type-header'>
					<span className='dice-type-label'>Dice</span>
				</div>
				<Select
					style={{ width: '100%' }}
					aria-label='Dice'
					options={options}
					optionRender={o => <div className='ds-text'>{o.data.label}</div>}
					value={props.value}
					onChange={props.onChange}
				/>
			</div>
		);
	}

	return (
		<div className='dice-type'>
			<div className='dice-type-header'>
				<span className='dice-type-label'>Dice</span>
				<span className='dice-type-name'>{selected ? selected.label : ''}</span>
			</div>
			<div className='dice-type-options' role='group' aria-label='Dice'>
				{
					options.map(o => {
						const picture = o.value ? pictures[o.value] : undefined;
						return (
							<button
								key={o.value}
								type='button'
								className={o.value === props.value ? 'dice-type-option selected' : 'dice-type-option'}
								title={o.label}
								aria-label={o.label}
								aria-pressed={o.value === props.value}
								onClick={() => props.onChange(o.value)}
							>
								{
									o.value === '' ?
										<StopOutlined className='dice-type-off' />
										: picture ?
											<img src={picture} alt='' draggable={false} />
											:
											<span className='dice-type-waiting' style={{ backgroundColor: color }} />
								}
							</button>
						);
					})
				}
			</div>
		</div>
	);
};
