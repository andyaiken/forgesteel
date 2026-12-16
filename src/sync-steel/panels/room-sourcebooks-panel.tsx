import { ComponentProps } from 'react';
import { RoomSourcebooksLogic } from '@/sync-steel/logic/room-sourcebooks';
import { HeroSourcebooksPanel as UpstreamHeroSourcebooksPanel } from '@/components/panels/hero-sourcebooks/hero-sourcebooks-panel';
import { useSyncSteelSourcebooks } from '@/sync-steel/live/sync-steel-provider';

// A hero's sourcebook choices, without the ones the GM has turned off for players (logic/room-sourcebooks.ts).
// The branded build uses this in place of upstream's panel (build/live-panels.ts), so upstream's file is
// unchanged. A sourcebook the hero already uses stays, so the player can turn it off.

export const HeroSourcebooksPanel = (props: ComponentProps<typeof UpstreamHeroSourcebooksPanel>) => {
	const rules = useSyncSteelSourcebooks();
	const hidden = RoomSourcebooksLogic.hiddenFrom(props.sourcebooks, props.sourcebookIDs, rules);

	return (
		<>
			<UpstreamHeroSourcebooksPanel {...props} sourcebooks={RoomSourcebooksLogic.choicesFor(props.sourcebooks, props.sourcebookIDs, rules)} />
			{
				hidden.length > 0 ?
					<div className='ds-text dimmed-text'>
						Your GM has turned off {hidden.map(sb => sb.name || 'Unnamed Sourcebook').join(', ')} for this room.
					</div>
					: null
			}
		</>
	);
};
