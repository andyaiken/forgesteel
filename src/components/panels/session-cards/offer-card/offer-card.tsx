import { Button, Tag } from 'antd';
import { ChatEntry, ChatItemOffer } from '@/models/player-chat';
import { useEffect, useState } from 'react';
import { Expander } from '@/components/controls/expander/expander';
import { ItemPanel } from '@/components/panels/elements/item-panel/item-panel';
import { PanelMode } from '@/enums/panel-mode';
import { PlayerChatLogic } from '@/logic/player-chat-logic';
import { PlayerItemLogic } from '@/logic/player-item-logic';
import { SessionCardHeader } from '@/components/panels/session-cards/session-card/session-card';
import { Sourcebook } from '@/models/sourcebook';

import './offer-card.scss';

interface Props {
	entry: ChatEntry;
	offer: ChatItemOffer;
	/** The participant ID of whoever is looking */
	selfID: string;
	sourcebooks: Sourcebook[];
	disabled?: boolean;
	/** Take one of a lot (by ID) for your hero; without this, whoever is looking can't (such as the director, or a player with no hero) */
	onTake?: (lotID: string) => void;
	/** End the offer; only the director can */
	onClose?: () => void;
}

// If the director doesn't answer a take this soon, the player can try again
const TAKE_TIMEOUT = 5000;

/**
 * The director offering items to players, in the session chat: each item, how many are left, and who has taken them.
 */
export const OfferCard = (props: Props) => {
	const offer = props.offer;
	// While a take is on its way, no more until the director's answer arrives (when the number taken changes),
	// so the hero isn't changed twice from the same starting point
	const [ waitingAt, setWaitingAt ] = useState<number | null>(null);
	const waiting = (waitingAt !== null) && (offer.takes.length === waitingAt);

	useEffect(() => {
		if (waitingAt === null) {
			return;
		}
		const timer = setTimeout(() => setWaitingAt(null), TAKE_TIMEOUT);
		return () => clearTimeout(timer);
	}, [ waitingAt ]);

	const take = (lotID: string) => {
		setWaitingAt(offer.takes.length);
		props.onTake!(lotID);
	};

	// Who took a lot, with how many each, such as "Keth (Ann) ×2, you"
	const getTakers = (lotID: string) => {
		const counts = new Map<string, { name: string, count: number }>();
		offer.takes
			.filter(t => t.lotID === lotID)
			.forEach(t => {
				const existing = counts.get(t.player.id);
				if (existing) {
					existing.count += 1;
				} else {
					counts.set(t.player.id, { name: PlayerChatLogic.getName(t.player, props.selfID), count: 1 });
				}
			});
		return [ ...counts.values() ].map(c => c.count > 1 ? `${c.name} ×${c.count}` : c.name);
	};

	return (
		<div className='player-chat-card player-chat-offer' data-closed={offer.closed || undefined}>
			<SessionCardHeader
				label={<><b>{PlayerChatLogic.getSpeaker(props.entry, props.selfID)}</b> offered items</>}
				sentAt={props.entry.sentAt}
				tags={offer.closed ? <Tag color='green'>Ended</Tag> : null}
			/>
			{props.entry.text ? <div className='player-chat-card-title'>{props.entry.text}</div> : null}
			{
				offer.lots.map(lot => {
					const remaining = PlayerItemLogic.getRemaining(offer, lot.id);
					const takers = getTakers(lot.id);
					const canTake = !!props.onTake && PlayerItemLogic.canTake(offer, props.selfID, lot.id);
					return (
						<div key={lot.id} className='player-chat-offer-lot'>
							<Expander
								title={lot.item.name}
								tags={[ lot.count === 1 ? (remaining === 1 ? 'Available' : 'Taken') : `${remaining} of ${lot.count} left` ]}
								extra={
									canTake ?
										[
											<Button
												key='take'
												size='small'
												type='primary'
												disabled={props.disabled || waiting}
												onClick={e => { e.stopPropagation(); take(lot.id); }}
											>
												Take
											</Button>
										]
										: undefined
								}
							>
								<ItemPanel item={lot.item} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />
							</Expander>
							{takers.length > 0 ? <div className='ds-text dimmed-text player-chat-offer-takers'>Taken by {takers.join(', ')}</div> : null}
						</div>
					);
				})
			}
			{
				offer.closed ?
					null
					:
					<div className='player-chat-card-row'>
						<span className='ds-text dimmed-text'>
							{props.onTake ? 'Anything you take goes into your hero\'s inventory' : `For ${offer.players.map(p => PlayerChatLogic.getName(p, props.selfID)).join(', ')}`}
						</span>
						{props.onClose ? <Button size='small' onClick={props.onClose}>End Offer</Button> : null}
					</div>
			}
		</div>
	);
};
