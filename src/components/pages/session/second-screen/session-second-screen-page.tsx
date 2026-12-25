import { AppFooter, FooterParams } from '@/components/panels/app-footer/app-footer';
import { AppHeader } from '@/components/panels/app-header/app-header';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { PlayerViewContent } from '@/components/panels/player-view-content/player-view-content';
import { Sourcebook } from '@/models/sourcebook';
import { TurnBanner } from '@/components/panels/turn-banner/turn-banner';
import { useSecondScreenClient } from '@/hooks/use-second-screen';
import { useSession } from '@/contexts/data-context';

import './session-second-screen-page.scss';

interface Props {
	sourcebooks: Sourcebook[];
	params: FooterParams;
}

export const SessionSecondScreenPage = (props: Props) => {
	// Start from the saved session, then follow what the director's app sends
	const savedSession = useSession();
	const client = useSecondScreenClient();
	const session = client.session ?? savedSession;

	return (
		<ErrorBoundary>
			<div className='session-second-screen-page'>
				<AppHeader subheader='Forge Steel' />
				<ErrorBoundary>
					<div className='session-second-screen-page-content'>
						<PlayerViewContent session={session} sourcebooks={props.sourcebooks} pings={client.pings} measures={client.measures} />
						<TurnBanner session={session} />
					</div>
				</ErrorBoundary>
				<AppFooter
					page='player-view'
					hero={null}
					params={props.params}
				/>
			</div>
		</ErrorBoundary>
	);
};
