import { AppFooter, FooterParams } from '@/components/panels/app-footer/app-footer';
import { AppHeader } from '@/components/panels/app-header/app-header';
import { CounterRunPanel } from '@/components/panels/run/counter-run/counter-run-panel';
import { Empty } from '@/components/controls/empty/empty';
import { EncounterRunPanel } from '@/components/panels/run/encounter-run/encounter-run-panel';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { MontageRunPanel } from '@/components/panels/run/montage-run/montage-run-panel';
import { NegotiationRunPanel } from '@/components/panels/run/negotiation-run/negotiation-run-panel';
import { PanelMode } from '@/enums/panel-mode';
import { Sourcebook } from '@/models/sourcebook';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { TacticalMapPanel } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';
import { usePlayerLinkClient } from '@/hooks/use-player-link';
import { useSession } from '@/contexts/data-context';

import './session-player-page.scss';

interface Props {
	sourcebooks: Sourcebook[];
	params: FooterParams;
}

export const SessionPlayerPage = (props: Props) => {
	// Start from the saved session, then follow what the director's app sends
	const savedSession = useSession();
	const session = usePlayerLinkClient() ?? savedSession;

	const getContent = () => {
		const encounter = session.encounters.find(e => e.id === session.playerViewID);
		if (encounter) {
			return (
				<EncounterRunPanel
					encounter={encounter}
					sourcebooks={props.sourcebooks}
					onChange={() => null}
				/>
			);
		}

		const montage = session.montages.find(m => m.id === session.playerViewID);
		if (montage) {
			return (
				<MontageRunPanel
					montage={montage}
					onChange={() => null}
				/>
			);
		}

		const negotiation = session.negotiations.find(n => n.id === session.playerViewID);
		if (negotiation) {
			return (
				<NegotiationRunPanel
					negotiation={negotiation}
					onChange={() => null}
				/>
			);
		}

		const map = session.tacticalMaps.find(tm => tm.id === session.playerViewID);
		if (map) {
			return (
				<TacticalMapPanel
					key={JSON.stringify(map)}
					map={map}
					display={TacticalMapDisplayType.Player}
					encounters={session.encounters}
					sourcebooks={props.sourcebooks}
					mode={PanelMode.Full}
				/>
			);
		}

		const counter = session.counters.find(c => c.id === session.playerViewID);
		if (counter) {
			return (
				<CounterRunPanel
					counter={counter}
					onChange={() => null}
				/>
			);
		}

		return <Empty text='Your director is not currently sharing anything with you.' />;
	};

	return (
		<ErrorBoundary>
			<div className='session-player-page'>
				<AppHeader subheader='Forge Steel' />
				<ErrorBoundary>
					<div className='session-player-page-content'>
						{getContent()}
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
