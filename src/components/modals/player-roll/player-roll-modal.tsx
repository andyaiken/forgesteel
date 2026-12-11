import { Button, Checkbox, Segmented } from 'antd';
import { ChatParticipant, ChatRollRequest, RollKind, RollSpec } from '@/models/player-chat';
import { Characteristic } from '@/enums/characteristic';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Modal } from '@/components/modals/modal/modal';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { RollState } from '@/enums/roll-state';
import { useState } from 'react';

import './player-roll-modal.scss';

interface Props {
	/** The request being answered, if any: it says what to roll */
	request?: ChatRollRequest | null;
	/** Whether the roller is playing a hero, so a power roll can add one of its characteristics */
	hasHero: boolean;
	/** The players who can be asked for a roll; only the director can ask */
	players?: ChatParticipant[];
	onRoll: (spec: RollSpec, rollState: RollState, modifier: number, requestID: string | null) => void;
	onRequest?: (spec: RollSpec, playerIDs: string[]) => void;
	onClose: () => void;
}

/**
 * Make a roll, which everyone sees in the chat; the director can instead ask players for one.
 */
export const PlayerRollModal = (props: Props) => {
	const canAsk = !!props.onRequest && !props.request;
	const players = props.players ?? [];
	const [ mode, setMode ] = useState<'roll' | 'ask'>('roll');
	const [ kind, setKind ] = useState<RollKind>('power');
	const [ characteristic, setCharacteristic ] = useState<Characteristic>(Characteristic.Might);
	const [ count, setCount ] = useState(1);
	const [ sides, setSides ] = useState(6);
	const [ rollState, setRollState ] = useState<RollState>(RollState.Standard);
	const [ modifier, setModifier ] = useState(0);
	// Everyone, unless the director picks
	const [ picked, setPicked ] = useState<string[] | null>(null);

	const asking = canAsk && (mode === 'ask');
	const spec: RollSpec = props.request
		? props.request.spec
		: {
			kind: kind,
			characteristic: (kind === 'power') && (asking || props.hasHero) && characteristic ? characteristic as Characteristic : null,
			count: kind === 'dice' ? count : (kind === 'power' ? 2 : 1),
			sides: kind === 'dice' ? sides : 10
		};
	const description = PlayerRollLogic.describe(spec);
	const playerIDs = (picked ?? players.map(p => p.id)).filter(id => players.some(p => p.id === id));

	const getName = (p: ChatParticipant) => p.heroName ? `${p.heroName} (${p.name})` : p.name;

	return (
		<Modal
			toolbar={
				canAsk ?
					<div style={{ width: '100%', textAlign: 'center' }}>
						<Segmented
							options={[ { value: 'roll', label: 'Roll' }, { value: 'ask', label: 'Ask Players' } ]}
							value={mode}
							onChange={setMode}
						/>
					</div>
					: null
			}
			content={
				<div className='player-roll-modal'>
					<HeaderText level={1}>{asking ? 'Ask for a Roll' : (props.request ? description : 'Roll')}</HeaderText>
					{props.request ? <div className='ds-text'>The director has asked you for this roll.</div> : null}
					{
						props.request ?
							null
							:
							<>
								<Segmented
									block={true}
									options={[ { value: 'power', label: 'Power Roll' }, { value: 'save', label: 'Saving Throw' }, { value: 'dice', label: 'Dice' } ]}
									value={kind}
									onChange={setKind}
								/>
								{
									(kind === 'power') && (asking || props.hasHero) ?
										<Segmented
											block={true}
											value={characteristic}
											options={[
												...Object.values(Characteristic).map(ch => ({ value: ch, label: `${ch}` }))
											]}
											onChange={setCharacteristic}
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
						asking ?
							<>
								<HeaderText>Who</HeaderText>
								{
									players.length === 0 ?
										<div className='ds-text dimmed-text'>No players are connected.</div>
										:
										<Checkbox.Group
											className='player-roll-players'
											value={playerIDs}
											options={players.map(p => ({ value: p.id, label: getName(p) }))}
											onChange={values => setPicked(values)}
										/>
								}
								<Button
									type='primary'
									block={true}
									disabled={playerIDs.length === 0}
									onClick={() => {
										props.onRequest!(spec, playerIDs);
										props.onClose();
									}}
								>
									Ask for {description}
								</Button>
							</>
							:
							<>
								{
									spec.kind === 'power' ?
										<Segmented
											block={true}
											options={[
												{ value: RollState.DoubleBane, label: '2 Banes' },
												{ value: RollState.Bane, label: 'Bane' },
												{ value: RollState.Standard, label: 'Standard' },
												{ value: RollState.Edge, label: 'Edge' },
												{ value: RollState.DoubleEdge, label: '2 Edges' }
											]}
											value={rollState}
											onChange={setRollState}
										/>
										: null
								}
								<NumberSpin label='Modifier' value={modifier} min={-PlayerRollLogic.MAX_MODIFIER} max={PlayerRollLogic.MAX_MODIFIER} onChange={setModifier} />
								{props.hasHero && ((spec.kind === 'save') || spec.characteristic) ? <div className='ds-text dimmed-text'>Your hero's {spec.kind === 'save' ? 'save bonus' : spec.characteristic} is added for you.</div> : null}
								<Button
									type='primary'
									block={true}
									onClick={() => {
										props.onRoll(spec, rollState, modifier, props.request ? props.request.id : null);
										props.onClose();
									}}
								>
									Roll {description}
								</Button>
							</>
					}
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
