import { Button, Tag } from 'antd';
import { TableLogic, TableViewer } from '@/logic/table-logic';
import { useEffect, useState } from 'react';
import { Expander } from '@/components/controls/expander/expander';
import { ItemPanel } from '@/components/panels/elements/item-panel/item-panel';
import { PanelMode } from '@/enums/panel-mode';
import { PlayerItemLogic } from '@/logic/player-item-logic';
import { SessionCardHeader } from '@/components/panels/session-cards/session-card/session-card';
import { Sourcebook } from '@/models/sourcebook';
import { TableItem } from '@/models/table';

import './offer-card.scss';

interface Props {
	item: TableItem;
	viewer: TableViewer;
	/** When it was put on the table (or, as a record, when it left) */
	sentAt: number;
	sourcebooks: Sourcebook[];
	disabled?: boolean;
	/** Take one of a lot (by ID) for your hero; without this, whoever is looking can't (such as the director) */
	onTake?: (lotID: string) => void;
	/** End the offer; only the director can */
	onRemove?: () => void;
}

// If the director doesn't answer a take this soon, the player can try again
const TAKE_TIMEOUT = 5000;

/**
 * The director offering items to heroes: each item, how many are left, and who has taken them.
 */
export const OfferCard = (props: Props) => {
	const offer = props.item.offer!;
	const viewer = props.viewer;
	const heroID = viewer.director ? null : viewer.heroID;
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

	// Who took a lot, with how many each, such as "Keth (Ann) ×2, You"
	const getTakers = (lotID: string) => {
		const counts = new Map<string, { name: string, count: number }>();
		offer.takes
			.filter(t => t.lotID === lotID)
			.forEach(t => {
				const key = t.actor.heroID ?? t.actor.playerName;
				const existing = counts.get(key);
				if (existing) {
					existing.count += 1;
				} else {
					counts.set(key, { name: TableLogic.getActorName(t.actor, viewer), count: 1 });
				}
			});
		return [ ...counts.values() ].map(c => c.count > 1 ? `${c.name} ×${c.count}` : c.name);
	};

	return (
		<div className='player-chat-card player-chat-offer' data-item-id={props.item.id} data-closed={offer.closed || undefined}>
			<SessionCardHeader
				label={<><b>{TableLogic.getActorName(props.item.from, viewer)}</b> offered items</>}
				sentAt={props.sentAt}
				tags={offer.closed ? <Tag color='green'>Ended</Tag> : null}
			/>
			{offer.note ? <div className='player-chat-card-title'>{offer.note}</div> : null}
			{
				offer.lots.map(lot => {
					const remaining = PlayerItemLogic.getRemaining(offer, lot.id);
					const takers = getTakers(lot.id);
					const canTake = !!props.onTake && PlayerItemLogic.canTake(props.item, heroID, lot.id);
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
							{
								heroID && props.item.heroes.some(h => h.id === heroID)
									? 'Anything you take goes into your hero\'s inventory'
									: `For ${props.item.heroes.map(h => TableLogic.getHeroName(h, viewer)).join(', ')}`
							}
						</span>
						{props.onRemove ? <Button size='small' onClick={props.onRemove}>End Offer</Button> : null}
					</div>
			}
		</div>
	);
};
