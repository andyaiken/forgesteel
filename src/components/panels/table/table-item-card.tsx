import { InitiativeCard } from '@/components/panels/session-cards/initiative-card/initiative-card';
import { OfferCard } from '@/components/panels/session-cards/offer-card/offer-card';
import { OutcomesCard } from '@/components/panels/session-cards/outcomes-card/outcomes-card';
import { PollCard } from '@/components/panels/session-cards/poll-card/poll-card';
import { RollRequestCard } from '@/components/panels/session-cards/roll-request-card/roll-request-card';
import { Sourcebook } from '@/models/sourcebook';
import { TableItem } from '@/models/table';
import { TableViewer } from '@/logic/table-logic';

interface Props {
	item: TableItem;
	viewer: TableViewer;
	/** When it was put on the table (or, as a record, when it left) */
	sentAt: number;
	/** True for its record in the log, once it has left the table: nothing can be done with it */
	record?: boolean;
	sourcebooks: Sourcebook[];
	disabled?: boolean;
	onRoll?: () => void;
	onRollInitiative?: () => void;
	onVote?: (option: number) => void;
	onTake?: (lotID: string) => void;
	onResolveOutcome?: (miniID: string | null, part: number | null, accept: boolean) => void;
	onRemove?: () => void;
}

/**
 * Something on the table (or its record in the log), as the card for what it is.
 */
export const TableItemCard = (props: Props) => {
	const item = props.item;
	const live = !props.record;

	if (item.request) {
		return (
			<RollRequestCard
				item={item}
				viewer={props.viewer}
				sentAt={props.sentAt}
				record={props.record}
				disabled={props.disabled}
				onRoll={live ? props.onRoll : undefined}
				onRemove={live ? props.onRemove : undefined}
			/>
		);
	}
	if (item.initiative) {
		return (
			<InitiativeCard
				item={item}
				viewer={props.viewer}
				sentAt={props.sentAt}
				disabled={props.disabled}
				onRoll={live ? props.onRollInitiative : undefined}
				onRemove={live ? props.onRemove : undefined}
			/>
		);
	}
	if (item.poll) {
		return (
			<PollCard
				item={item}
				viewer={props.viewer}
				sentAt={props.sentAt}
				disabled={props.disabled}
				onVote={live ? props.onVote : undefined}
				onRemove={live ? props.onRemove : undefined}
			/>
		);
	}
	if (item.offer) {
		return (
			<OfferCard
				item={item}
				viewer={props.viewer}
				sentAt={props.sentAt}
				sourcebooks={props.sourcebooks}
				disabled={props.disabled}
				onTake={live ? props.onTake : undefined}
				onRemove={live ? props.onRemove : undefined}
			/>
		);
	}
	if (item.outcomes) {
		return (
			<OutcomesCard
				item={item}
				sentAt={props.sentAt}
				onResolve={live ? props.onResolveOutcome : undefined}
				onRemove={live ? props.onRemove : undefined}
			/>
		);
	}
	return null;
};
