import { Button, Popover, Space } from 'antd';
import { DownOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { DiceThrow } from '@/components/panels/dice-stage/dice-throw';
import { DieResult } from '@/models/die-result';
import { DieType } from '@/enums/die-type';
import { Random } from '@/utils/random';
import { useState } from 'react';

const rolls: { label: string, die: DieType, sides: number, count: number }[] = [
	{ label: '2d10', die: DieType.D10, sides: 10, count: 2 },
	{ label: '1d10', die: DieType.D10, sides: 10, count: 1 },
	{ label: '1d3', die: DieType.D3, sides: 3, count: 1 },
	{ label: '1d6', die: DieType.D6, sides: 6, count: 1 }
];

interface Props {
	compact: boolean;
}

/**
 * Bare dice, from anywhere in the app: the menu throws them and closes, and the dice themselves are the result.
 * (So the footer only shows it with the 3D dice option on: there's nowhere else here to show what was rolled.)
 */
export const RollMenu = (props: Props) => {
	const [ open, setOpen ] = useState<boolean>(false);
	const [ dice, setDice ] = useState<DieResult[] | null>(null);

	const roll = (die: DieType, sides: number, count: number) => {
		setDice(Array.from({ length: count }, () => ({ type: die, value: Random.die(sides) })));
		setOpen(false);
	};

	return (
		<>
			<Popover
				trigger='click'
				open={open}
				onOpenChange={setOpen}
				content={
					<Space>
						{rolls.map(r => <Button key={r.label} data-for-dice={true} onClick={() => roll(r.die, r.sides, r.count)}>{r.label}</Button>)}
					</Space>
				}
			>
				<Button type='text' icon={<ThunderboltOutlined />} title='Roll'>
					{props.compact ? null : 'Roll'}
					{props.compact ? null : <DownOutlined />}
				</Button>
			</Popover>
			{dice ? <DiceThrow dice={dice} onSettled={() => undefined} /> : null}
		</>
	);
};
