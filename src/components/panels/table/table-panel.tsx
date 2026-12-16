import { Button, Drawer, Dropdown, Tag } from 'antd';
import { TableHero, TableItem } from '@/models/table';
import { TableLogic, TableViewer } from '@/logic/table-logic';
import { Characteristic } from '@/enums/characteristic';
import { Empty } from '@/components/controls/empty/empty';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { HeroTokenPool } from '@/components/panels/table/hero-token-pool';
import { HeroTokenSpend } from '@/logic/hero-token-logic';
import { Item } from '@/models/item';
import { PlayerItemOfferModal } from '@/components/modals/player-item-offer/player-item-offer-modal';
import { PlayerPollModal } from '@/components/modals/player-poll/player-poll-modal';
import { PlayerRollModal } from '@/components/modals/player-roll/player-roll-modal';
import { PlusOutlined } from '@ant-design/icons';
import { RollSpec } from '@/models/player-chat';
import { RollState } from '@/enums/roll-state';
import { Sourcebook } from '@/models/sourcebook';
import { TableItemCard } from '@/components/panels/table/table-item-card';
import { useState } from 'react';

import './table-panel.scss';

interface Props {
	/** What whoever is looking can see of the table */
	items: TableItem[];
	viewer: TableViewer;
	sourcebooks: Sourcebook[];
	disabled?: boolean;
	/** The party, who can be asked for things; only the director asks */
	heroes?: TableHero[];
	/** The player's hero's characteristics, so a roll they're asked for can add one */
	characteristics?: Partial<Record<Characteristic, number>> | null;
	/** Answer a request for a roll (by table item) */
	onRoll?: (spec: RollSpec, characteristic: Characteristic | null, rollState: RollState, modifier: number, itemID: string | null) => void;
	onRollInitiative?: (itemID: string) => void;
	onVote?: (itemID: string, option: number) => void;
	onTake?: (itemID: string, lotID: string) => void;
	onResolveOutcome?: (itemID: string, miniID: string | null, part: number | null, accept: boolean) => void;
	/** Take something off the table; only the director can */
	onRemove?: (itemID: string) => void;
	/** Put things on the table; only the director can */
	onRequestRoll?: (spec: RollSpec, rollState: RollState, heroIDs: string[]) => void;
	onRequestPoll?: (question: string, options: string[], anonymous: boolean, heroIDs: string[]) => void;
	onOfferItems?: (note: string, lots: { item: Item, count: number }[], heroIDs: string[]) => void;
	/** The party's hero tokens; without this, they aren't shown */
	heroTokens?: number;
	/** Who can spend them from here: a player's own hero, or (for the director) the party */
	tokenHeroes?: TableHero[];
	onSpendHeroTokens?: (heroID: string, spend: HeroTokenSpend) => void;
	/** Set how many there are; only the director can */
	onSetHeroTokens?: (count: number, refreshed: boolean) => void;
}

type Adding = 'roll' | 'poll' | 'offer';

/**
 * The table: what's in play until it's dealt with, waiting on whoever's looking first.
 * The director can put things on it, and take anything off it.
 */
export const TablePanel = (props: Props) => {
	// The request being answered, if any
	const [ answering, setAnswering ] = useState<TableItem | null>(null);
	// What the director is putting on the table, if anything
	const [ adding, setAdding ] = useState<Adding | null>(null);

	const items = TableLogic.sort(props.items, props.viewer);
	const waiting = TableLogic.getWaitingCount(props.items, props.viewer);
	const heroes = props.heroes ?? [];

	const actions: { key: Adding, label: string }[] = [];
	if (props.onRequestRoll) {
		actions.push({ key: 'roll', label: 'Ask for a Roll' });
	}
	if (props.onRequestPoll) {
		actions.push({ key: 'poll', label: 'Ask a Question' });
	}
	if (props.onOfferItems) {
		actions.push({ key: 'offer', label: 'Offer Items' });
	}

	return (
		<div className='table-panel'>
			<HeaderText
				extra={
					<span className='table-panel-header-extra'>
						{waiting > 0 ? <Tag color='gold'>{waiting} waiting</Tag> : null}
						{
							actions.length > 0 ?
								<Dropdown
									menu={{ items: actions.map(a => ({ key: a.key, label: a.label })), onClick: e => setAdding(e.key as Adding) }}
									trigger={[ 'click' ]}
									placement='bottomRight'
									rootClassName='table-panel-add-menu'
									disabled={props.disabled}
								>
									<Button className='table-panel-add' size='small' icon={<PlusOutlined />} title='Ask for a roll, ask a question, or offer items' />
								</Dropdown>
								: null
						}
					</span>
				}
			>
				Table
			</HeaderText>
			{
				props.heroTokens !== undefined ?
					<HeroTokenPool
						count={props.heroTokens}
						heroes={props.tokenHeroes ?? []}
						disabled={props.disabled}
						onSpend={props.onSpendHeroTokens}
						onSet={props.onSetHeroTokens}
						partySize={props.onSetHeroTokens ? heroes.length : undefined}
					/>
					: null
			}
			<div className='table-panel-items'>
				{
					items.length === 0 ?
						<Empty text='Nothing on the table' />
						:
						items.map(item => (
							<div key={item.id} className='table-panel-item' data-waiting={TableLogic.isWaitingOn(item, props.viewer) || undefined}>
								<TableItemCard
									item={item}
									viewer={props.viewer}
									sentAt={item.createdAt}
									sourcebooks={props.sourcebooks}
									disabled={props.disabled}
									onRoll={props.onRoll ? () => setAnswering(item) : undefined}
									onRollInitiative={props.onRollInitiative ? () => props.onRollInitiative!(item.id) : undefined}
									onVote={props.onVote ? option => props.onVote!(item.id, option) : undefined}
									onTake={props.onTake ? lotID => props.onTake!(item.id, lotID) : undefined}
									onResolveOutcome={props.onResolveOutcome ? (miniID, part, accept) => props.onResolveOutcome!(item.id, miniID, part, accept) : undefined}
									onRemove={props.onRemove ? () => props.onRemove!(item.id) : undefined}
								/>
							</div>
						))
				}
			</div>
			<Drawer open={!!answering} onClose={() => setAnswering(null)} closeIcon={null} size={500} destroyOnHidden={true}>
				{
					answering && props.onRoll ?
						<PlayerRollModal
							request={answering}
							characteristics={props.characteristics}
							onRoll={props.onRoll}
							onClose={() => setAnswering(null)}
						/>
						: null
				}
			</Drawer>
			<Drawer open={!!adding} onClose={() => setAdding(null)} closeIcon={null} size={500} destroyOnHidden={true}>
				{
					(adding === 'roll') && props.onRequestRoll ?
						<PlayerRollModal heroes={heroes} onRequest={props.onRequestRoll} mode='ask' onClose={() => setAdding(null)} />
						: null
				}
				{
					(adding === 'poll') && props.onRequestPoll ?
						<PlayerPollModal heroes={heroes} onAsk={props.onRequestPoll} onClose={() => setAdding(null)} />
						: null
				}
				{
					(adding === 'offer') && props.onOfferItems ?
						<PlayerItemOfferModal heroes={heroes} sourcebooks={props.sourcebooks} onOffer={props.onOfferItems} onClose={() => setAdding(null)} />
						: null
				}
			</Drawer>
		</div>
	);
};
