import { Button, Checkbox, Drawer, Input } from 'antd';
import { CloseOutlined, PlusOutlined } from '@ant-design/icons';
import { ChatParticipant } from '@/models/player-chat';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Item } from '@/models/item';
import { ItemSelectModal } from '@/components/modals/select/item-select/item-select-modal';
import { ItemType } from '@/enums/item-type';
import { Modal } from '@/components/modals/modal/modal';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { PlayerItemLogic } from '@/logic/player-item-logic';
import { Sourcebook } from '@/models/sourcebook';
import { Utils } from '@/utils/utils';
import { useState } from 'react';

import './player-item-offer-modal.scss';

interface Props {
	/** The players who can be offered items */
	players: ChatParticipant[];
	sourcebooks: Sourcebook[];
	onOffer: (note: string, lots: { item: Item, count: number }[], playerIDs: string[]) => void;
	onClose: () => void;
}

/**
 * The director offers some items to players, such as treasure the party has found; everyone sees the offer in the chat,
 * and the players decide between them who takes what.
 */
export const PlayerItemOfferModal = (props: Props) => {
	const [ note, setNote ] = useState('');
	const [ lots, setLots ] = useState<{ key: string, item: Item, count: number }[]>([]);
	const [ choosing, setChoosing ] = useState(false);
	// Everyone playing a hero, unless the director picks
	const [ picked, setPicked ] = useState<string[] | null>(null);

	// Only a player playing a hero has an inventory to put an item in
	const players = props.players.filter(p => !!p.heroName);
	const playerIDs = (picked ?? players.map(p => p.id)).filter(id => players.some(p => p.id === id));

	const addItem = (item: Item) => {
		setChoosing(false);
		// The same item again is one more of it
		const existing = lots.find(l => l.item.id === item.id);
		if (existing) {
			setLots(lots.map(l => l === existing ? { ...l, count: Math.min(PlayerItemLogic.MAX_COUNT, l.count + 1) } : l));
		} else {
			setLots([ ...lots, { key: Utils.guid(), item: item, count: 1 } ]);
		}
	};

	return (
		<Modal
			content={
				<div className='player-item-offer-modal'>
					<HeaderText level={1}>Offer Items</HeaderText>
					<Input
						placeholder='Note (such as where they were found)'
						value={note}
						maxLength={PlayerItemLogic.MAX_NOTE_LENGTH}
						allowClear={true}
						onChange={e => setNote(e.target.value)}
					/>
					<HeaderText>Items</HeaderText>
					{
						lots.map(lot => (
							<div key={lot.key} className='player-item-offer-lot'>
								<div className='player-item-offer-lot-name'>
									<div>{lot.item.name}</div>
									<div className='ds-text dimmed-text'>{lot.item.type}</div>
								</div>
								<NumberSpin
									value={lot.count}
									min={1}
									max={PlayerItemLogic.MAX_COUNT}
									onChange={value => setLots(lots.map(l => l.key === lot.key ? { ...l, count: value } : l))}
								/>
								<Button
									icon={<CloseOutlined />}
									title='Remove this item'
									onClick={() => setLots(lots.filter(l => l.key !== lot.key))}
								/>
							</div>
						))
					}
					<Button
						icon={<PlusOutlined />}
						disabled={lots.length >= PlayerItemLogic.MAX_LOTS}
						onClick={() => setChoosing(true)}
					>
						Add an Item
					</Button>
					<HeaderText>Who</HeaderText>
					{
						players.length === 0 ?
							<div className='ds-text dimmed-text'>No connected players are playing a hero.</div>
							:
							<Checkbox.Group
								className='player-item-offer-players'
								value={playerIDs}
								options={players.map(p => ({ value: p.id, label: `${p.heroName} (${p.name})` }))}
								onChange={values => setPicked(values)}
							/>
					}
					<Button
						type='primary'
						block={true}
						disabled={(lots.length === 0) || (playerIDs.length === 0)}
						onClick={() => {
							props.onOffer(note, lots.map(l => ({ item: l.item, count: l.count })), playerIDs);
							props.onClose();
						}}
					>
						Offer
					</Button>
					<Drawer open={choosing} onClose={() => setChoosing(false)} closeIcon={null} size={500} destroyOnHidden={true}>
						<ItemSelectModal
							types={Object.values(ItemType)}
							sourcebooks={props.sourcebooks}
							onSelect={addItem}
							onClose={() => setChoosing(false)}
						/>
					</Drawer>
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
