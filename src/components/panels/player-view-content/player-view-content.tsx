import { CounterRunPanel } from '@/components/panels/run/counter-run/counter-run-panel';
import { Empty } from '@/components/controls/empty/empty';
import { EncounterRunPanel } from '@/components/panels/run/encounter-run/encounter-run-panel';
import { MontageRunPanel } from '@/components/panels/run/montage-run/montage-run-panel';
import { NegotiationRunPanel } from '@/components/panels/run/negotiation-run/negotiation-run-panel';
import { PanelMode } from '@/enums/panel-mode';
import { Session } from '@/models/session';
import { Sourcebook } from '@/models/sourcebook';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { TacticalMapPanel } from '@/components/panels/elements/tactical-map-panel/tactical-map-panel';

interface Props {
	session: Session;
	sourcebooks: Sourcebook[];
}

/**
 * What players see: whichever encounter, montage, negotiation, map or counter the director is sharing, read-only.
 */
export const PlayerViewContent = (props: Props) => {
	// The run panels keep their own copy of what they show, so each one is keyed by its content: when that changes, it starts again with the new version
	const session = props.session;

	const encounter = session.encounters.find(e => e.id === session.playerViewID);
	if (encounter) {
		return (
			<EncounterRunPanel
				key={JSON.stringify(encounter)}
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
				key={JSON.stringify(montage)}
				montage={montage}
				onChange={() => null}
			/>
		);
	}

	const negotiation = session.negotiations.find(n => n.id === session.playerViewID);
	if (negotiation) {
		return (
			<NegotiationRunPanel
				key={JSON.stringify(negotiation)}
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
				key={JSON.stringify(counter)}
				counter={counter}
				onChange={() => null}
			/>
		);
	}

	return <Empty text='Your director is not currently sharing anything with you.' />;
};
