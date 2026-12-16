import { Button, Checkbox, Segmented, Select } from 'antd';
import { RollKind, RollSpec } from '@/models/player-chat';
import { TableHero, TableItem } from '@/models/table';
import { Characteristic } from '@/enums/characteristic';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Modal } from '@/components/modals/modal/modal';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { RollState } from '@/enums/roll-state';
import { useState } from 'react';

import './player-roll-modal.scss';

interface Props {
	/** The request on the table being answered, if any: it says what to roll */
	request?: TableItem | null;
	/** The roller's hero's characteristics, if they're playing one, so a power roll can add one */
	characteristics?: Partial<Record<Characteristic, number>> | null;
	/** The heroes who can be asked for a roll (the party); only the director can ask */
	heroes?: TableHero[];
	onRoll?: (spec: RollSpec, characteristic: Characteristic | null, rollState: RollState, modifier: number, itemID: string | null) => void;
	onRequest?: (spec: RollSpec, rollState: RollState, heroIDs: string[]) => void;
	/** Whether to start on rolling, or (for the director) asking heroes for a roll */
	mode?: 'roll' | 'ask';
	onClose: () => void;
}

const NO_CHARACTERISTIC = '';

// The edges and banes a power roll can have, as choices
export const ROLL_STATES = [
	{ value: RollState.DoubleBane, label: '2 Banes' },
	{ value: RollState.Bane, label: 'Bane' },
	{ value: RollState.Standard, label: 'Standard' },
	{ value: RollState.Edge, label: 'Edge' },
	{ value: RollState.DoubleEdge, label: '2 Edges' }
];

/**
 * Make a roll, which everyone sees in the chat; the director can instead ask players for one.
 */
export const PlayerRollModal = (props: Props) => {
	const item = props.request ?? null;
	const request = item?.request ?? null;
	const values = props.characteristics ?? null;
	const canAsk = !!props.onRequest && !request;
	// Without a way to roll, the dialog can only ask
	const canRoll = !!props.onRoll;
	const players = props.heroes ?? [];
	const [ mode, setMode ] = useState<'roll' | 'ask'>(canRoll ? (props.mode ?? 'roll') : 'ask');
	const [ kind, setKind ] = useState<RollKind>('power');
	// Rolling for yourself: the characteristic to add (only with a hero)
	const [ ownCharacteristic, setOwnCharacteristic ] = useState<string>(NO_CHARACTERISTIC);
	// Asking for a roll: the characteristics the player may choose from
	const [ askCharacteristics, setAskCharacteristics ] = useState<Characteristic[]>([]);
	// Answering a request: which of its characteristics to add (the hero's best, to start with)
	const [ answerCharacteristic, setAnswerCharacteristic ] = useState<Characteristic | null>(request ? PlayerRollLogic.getBestCharacteristic(request.spec, values) : null);
	const [ count, setCount ] = useState(1);
	const [ sides, setSides ] = useState(6);
	// Answering a request: the edges or banes the director gave, which the player can change
	const [ rollState, setRollState ] = useState<RollState>(request ? request.rollState : RollState.Standard);
	const [ modifier, setModifier ] = useState(0);
	// Everyone, unless the director picks
	const [ picked, setPicked ] = useState<string[] | null>(null);

	const asking = canAsk && (mode === 'ask');
	const getCharacteristics = (): Characteristic[] => {
		if (kind !== 'power') {
			return [];
		}
		if (asking) {
			return askCharacteristics;
		}
		return values && ownCharacteristic ? [ ownCharacteristic as Characteristic ] : [];
	};
	const spec: RollSpec = request
		? request.spec
		: {
			kind: kind,
			characteristics: getCharacteristics(),
			count: kind === 'dice' ? count : (kind === 'power' ? 2 : 1),
			sides: kind === 'dice' ? sides : 10
		};
	const characteristic = request ? answerCharacteristic : (spec.characteristics[0] ?? null);
	const description = PlayerRollLogic.describe(spec);
	const playerIDs = (picked ?? players.map(p => p.id)).filter(id => players.some(p => p.id === id));

	const getCharacteristicLabel = (ch: Characteristic) => {
		const value = values ? values[ch] : undefined;
		return value === undefined ? ch : `${ch} (${value >= 0 ? '+' : ''}${value})`;
	};

	return (
		<Modal
			toolbar={
				canAsk && canRoll ?
					<div style={{ width: '100%', textAlign: 'center' }}>
						<Segmented
							options={[ { value: 'roll', label: 'Roll' }, { value: 'ask', label: 'Ask Heroes' } ]}
							value={mode}
							onChange={setMode}
						/>
					</div>
					: null
			}
			content={
				<div className='player-roll-modal'>
					<HeaderText level={1}>{asking ? 'Ask for a Roll' : (request ? description : 'Roll')}</HeaderText>
					{request ? <div className='ds-text'>The director has asked you for this roll.</div> : null}
					{
						request ?
							(
								request.spec.characteristics.length > 1 ?
									<Segmented
										block={true}
										options={request.spec.characteristics.map(ch => ({ value: ch, label: getCharacteristicLabel(ch) }))}
										value={answerCharacteristic ?? request.spec.characteristics[0]}
										onChange={setAnswerCharacteristic}
									/>
									: null
							)
							:
							<>
								<Segmented
									block={true}
									options={[ { value: 'power', label: 'Power Roll' }, { value: 'save', label: 'Saving Throw' }, { value: 'dice', label: 'Dice' } ]}
									value={kind}
									onChange={setKind}
								/>
								{
									(kind === 'power') && asking ?
										<div>
											<div className='ds-text dimmed-text'>Each player adds one of these (if any):</div>
											<Checkbox.Group
												className='player-roll-characteristics'
												value={askCharacteristics}
												options={Object.values(Characteristic).map(ch => ({ value: ch, label: ch }))}
												onChange={values => setAskCharacteristics(values)}
											/>
										</div>
										: null
								}
								{
									(kind === 'power') && !asking && values ?
										<Select
											value={ownCharacteristic}
											options={[
												{ value: NO_CHARACTERISTIC, label: 'No characteristic' },
												...Object.values(Characteristic).map(ch => ({ value: ch, label: `+ ${getCharacteristicLabel(ch)}` }))
											]}
											optionRender={option => <div className='ds-text'>{option.data.label}</div>}
											onChange={setOwnCharacteristic}
										/>
										: null
								}
								{
									kind === 'dice' ?
										<div className='player-roll-dice'>
											<NumberSpin label='Dice' value={count} min={1} max={PlayerRollLogic.MAX_COUNT} onChange={setCount} />
											<Segmented
												options={PlayerRollLogic.SIDES.map(s => ({ value: s, label: `d${s}` }))}
												value={sides}
												onChange={setSides}
											/>
										</div>
										: null
								}
							</>
					}
					{
						spec.kind === 'power' ?
							<Segmented
								block={true}
								options={ROLL_STATES}
								value={rollState}
								onChange={setRollState}
							/>
							: null
					}
					{
						asking ?
							<>
								<HeaderText>Who</HeaderText>
								{
									players.length === 0 ?
										<div className='ds-text dimmed-text'>The party has no heroes.</div>
										:
										<Checkbox.Group
											className='player-roll-players'
											value={playerIDs}
											options={players.map(p => ({ value: p.id, label: p.name }))}
											onChange={values => setPicked(values)}
										/>
								}
								<Button
									type='primary'
									block={true}
									disabled={playerIDs.length === 0}
									onClick={() => {
										props.onRequest!(spec, rollState, playerIDs);
										props.onClose();
									}}
								>
									Ask for {description}
								</Button>
							</>
							:
							<>
								<NumberSpin label='Modifier' value={modifier} min={-PlayerRollLogic.MAX_MODIFIER} max={PlayerRollLogic.MAX_MODIFIER} onChange={setModifier} />
								{values && ((spec.kind === 'save') || characteristic) ? <div className='ds-text dimmed-text'>Your hero's {spec.kind === 'save' ? 'save bonus' : characteristic} is added for you.</div> : null}
								<Button
									type='primary'
									block={true}
									onClick={() => {
										props.onRoll!(spec, characteristic, rollState, modifier, item ? item.id : null);
										props.onClose();
									}}
								>
									Roll {request && characteristic && (request.spec.characteristics.length > 1) ? `Power roll + ${characteristic}` : description}
								</Button>
							</>
					}
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
