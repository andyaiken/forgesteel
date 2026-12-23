import { CSSProperties, useState } from 'react';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { Size } from '@/models/size';

// The creature is drawn as a token, in its role's colour
import '@/components/panels/token/token.scss';
import './size-footprint.scss';

interface Props {
	size: Size;
	// Colours the creature as its token is coloured
	role?: MonsterRoleType;
}

// How much of its square a size 1 creature fills
const fill: Record<string, number> = { T: 0.35, S: 0.55, M: 0.75, L: 0.95 };
const names: Record<string, string> = { T: 'Tiny', S: 'Small', M: 'Medium', L: 'Large' };

// Squares are drawn at full size up to this many across, and shrink to fit beyond it
const FULL_SIZE_LIMIT = 4;
const CELL = 18;
// Beyond this many across the squares are too small to tell apart, so no more are drawn; the caption still gives the real size
const DRAWN_LIMIT = 12;

/**
 * The squares a creature of a given size takes up on the map, with the creature drawn on them.
 * The squares grow and the creature swells as the size changes. How much they move follows the Motion option.
 */
export const SizeFootprint = (props: Props) => {
	const size = Math.max(1, Math.round(props.size.value));
	const across = Math.min(size, DRAWN_LIMIT);

	// What was drawn last time, to know which squares have just been added
	const [ seen, setSeen ] = useState({ across: across, arrivedFrom: across });
	if (seen.across !== across) {
		setSeen({ across: across, arrivedFrom: across > seen.across ? seen.across : across });
	}
	const cell = across <= FULL_SIZE_LIMIT ? CELL : (CELL * FULL_SIZE_LIMIT) / across;
	const scale = across === 1 ? (fill[props.size.mod] ?? fill.M) : 0.95;

	const caption = across === 1 ?
		`${names[props.size.mod] ?? 'Medium'}, 1 square`
		: `${size} × ${size} squares`;

	const role = (props.role ?? MonsterRoleType.NoRole).toLowerCase().replace(' ', '');

	return (
		<div className='size-footprint' title={caption}>
			<div className='footprint-area'>
				<div
					className='footprint-grid'
					style={{ '--cell': `${cell}px`, '--across': across } as CSSProperties}
				>
					{
						Array.from({ length: across * across }, (_, n) => {
							// A square's place is kept as the grid grows, so only the new squares arrive
							const row = Math.floor(n / across);
							const col = n % across;
							return (
								<div
									key={`${row}-${col}`}
									className={Math.max(row, col) >= seen.arrivedFrom ? 'footprint-cell arrived' : 'footprint-cell'}
									style={{ '--cell-order': Math.max(Math.max(row, col) - seen.arrivedFrom, 0) } as CSSProperties}
								/>
							);
						})
					}
					<div
						className={`footprint-creature token ${role}`}
						style={{ width: `${cell * across * scale}px` }}
					/>
				</div>
			</div>
			<div className='footprint-caption'>{caption}</div>
		</div>
	);
};
