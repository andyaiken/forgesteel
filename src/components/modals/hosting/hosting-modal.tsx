import { ConnectedPlayersPanel } from '@/components/panels/connected-players/connected-players-panel';
import { Modal } from '@/components/modals/modal/modal';

import './hosting-modal.scss';

interface Props {
	onClose: () => void;
}

/**
 * Director side: host the session for players on their own devices.
 */
export const HostingModal = (props: Props) => {
	return (
		<Modal
			content={
				<div className='hosting-modal'>
					<ConnectedPlayersPanel />
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
