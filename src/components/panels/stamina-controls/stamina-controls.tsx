import { Button, InputNumber } from 'antd';
import { MinusOutlined, PlusOutlined } from '@ant-design/icons';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { useState } from 'react';

import './stamina-controls.scss';

interface Props {
	// One line, for where there's little room (the hero sheet's sidebar): the amount, then a short button for each thing that can be done with it
	compact?: boolean;
	onTakeDamage: (value: number) => void;
	onHeal: (value: number) => void;
	// Leave out for a creature that can't have temporary Stamina (a minion squad)
	onAddTemp?: (value: number) => void;
}

// An amount, and the things that can be done to a creature's Stamina with it
export const StaminaControls = (props: Props) => {
	const [ amount, setAmount ] = useState<number>(0);

	const apply = (fn: (value: number) => void) => {
		fn(amount);
		setAmount(0);
	};

	const getButton = (label: string, effect: string, fn: (value: number) => void, title?: string) => {
		return (
			<Button className='tall-button' title={title} disabled={amount === 0} onClick={() => apply(fn)}>
				<div>
					<div>{label}</div>
					{amount > 0 ? <div className='subtext'>{effect}</div> : null}
				</div>
			</Button>
		);
	};

	if (props.compact) {
		return (
			<div className='stamina-controls compact'>
				<div className='amount'>
					<Button type='text' size='small' icon={<MinusOutlined />} aria-label='1 less' disabled={amount === 0} onClick={() => setAmount(Math.max(amount - 1, 0))} />
					<InputNumber
						controls={false}
						min={0}
						placeholder='0'
						aria-label='Amount of Stamina'
						value={amount === 0 ? null : amount}
						onChange={value => setAmount(Math.round(value || 0))}
						onFocus={e => e.target.select()}
						// Damage is what's wanted most often, so it's what Enter does
						onPressEnter={() => amount > 0 ? apply(props.onTakeDamage) : undefined}
					/>
					<Button type='text' size='small' icon={<PlusOutlined />} aria-label='1 more' onClick={() => setAmount(amount + 1)} />
				</div>
				<Button className='damage' disabled={amount === 0} title={amount > 0 ? `Take ${amount} damage` : 'Take damage'} onClick={() => apply(props.onTakeDamage)}>Damage</Button>
				<Button disabled={amount === 0} title={amount > 0 ? `Regain ${amount} Stamina` : 'Regain Stamina'} onClick={() => apply(props.onHeal)}>Heal</Button>
				{props.onAddTemp ? <Button disabled={amount === 0} title={amount > 0 ? `Add ${amount} temporary Stamina` : 'Add temporary Stamina'} onClick={() => apply(props.onAddTemp!)}>Temp</Button> : null}
			</div>
		);
	}

	return (
		<div className='stamina-controls'>
			<NumberSpin
				min={0}
				steps={[ 1, 10 ]}
				value={amount}
				onChange={setAmount}
			>
				<InputNumber
					className='spin-middle'
					style={{ width: '100%' }}
					controls={false}
					min={0}
					value={amount}
					onChange={value => setAmount(Math.round(value || 0))}
					onFocus={e => e.target.select()}
				/>
			</NumberSpin>
			<div className='button-row'>
				{getButton('Take Damage', `−${amount} Stamina`, props.onTakeDamage)}
				{getButton('Regain Stamina', `+${amount} Stamina`, props.onHeal)}
				{props.onAddTemp ? getButton('Add Temp Stamina', `+${amount} temp Stamina`, props.onAddTemp) : null}
			</div>
		</div>
	);
};
