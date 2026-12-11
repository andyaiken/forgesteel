import { Alert, Space } from 'antd';
import { Empty } from '@/components/controls/empty/empty';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Modal } from '@/components/modals/modal/modal';
import { Session } from '@/models/session';
import { Toggle } from '@/components/controls/toggle/toggle';
import { Utils } from '@/utils/utils';
import { usePlayerHostContext } from '@/hooks/use-player-host';
import { useSecondScreenContext } from '@/hooks/use-second-screen';
import { useSession } from '@/contexts/data-context';
import { useState } from 'react';

import './sharing-modal.scss';

interface Props {
	updateSession: (session: Session) => void;
	onClose: () => void;
}

/**
 * Director side: choose what players see, on the second screen and on joined devices.
 */
export const SharingModal = (props: Props) => {
	const [ session, setSession ] = useState<Session>(useSession());
	const secondScreen = useSecondScreenContext();
	const playerHost = usePlayerHostContext();

	const setPlayerViewID = (value: string | null) => {
		const copy = Utils.copy(session);
		copy.playerViewID = value;
		setSession(copy);
		props.updateSession(copy);
	};

	const getShownOn = () => {
		const places: string[] = [];
		if (secondScreen.open) {
			places.push('on the second screen');
		}
		if (playerHost.code) {
			const count = playerHost.players.length;
			places.push(`to ${count} connected ${count === 1 ? 'player' : 'players'}`);
		}
		return places.join(' and ');
	};

	const isEmpty = (session.encounters.length === 0) && (session.montages.length === 0) && (session.negotiations.length === 0) && (session.tacticalMaps.length === 0) && (session.counters.length === 0);

	return (
		<Modal
			content={
				<div className='sharing-modal'>
					<Space orientation='vertical' style={{ width: '100%' }}>
						<div className='ds-text'>Whatever you share here is shown {getShownOn() || 'to your players'}.</div>
						{
							secondScreen.open ?
								<Alert
									type='info'
									showIcon={true}
									title='To share the second screen with players who aren&apos;t in the room, don&apos;t share the link - share the window (ie in Discord or on another monitor).'
								/>
								: null
						}
						{
							isEmpty ?
								<Empty text='Nothing to share' />
								:
								<HeaderText>What do you want to share?</HeaderText>
						}
						{session.encounters.map(e => <Toggle key={e.id} label={e.name} value={session.playerViewID === e.id} onChange={value => setPlayerViewID(value ? e.id : null)} />)}
						{session.montages.map(m => <Toggle key={m.id} label={m.name} value={session.playerViewID === m.id} onChange={value => setPlayerViewID(value ? m.id : null)} />)}
						{session.negotiations.map(n => <Toggle key={n.id} label={n.name} value={session.playerViewID === n.id} onChange={value => setPlayerViewID(value ? n.id : null)} />)}
						{session.tacticalMaps.map(tm => <Toggle key={tm.id} label={tm.name} value={session.playerViewID === tm.id} onChange={value => setPlayerViewID(value ? tm.id : null)} />)}
						{session.counters.map(c => <Toggle key={c.id} label={c.name} value={session.playerViewID === c.id} onChange={value => setPlayerViewID(value ? c.id : null)} />)}
					</Space>
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
