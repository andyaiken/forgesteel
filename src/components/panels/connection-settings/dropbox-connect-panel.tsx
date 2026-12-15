import { Alert, Button, Space, notification } from 'antd';
import { CloudOutlined, DisconnectOutlined } from '@ant-design/icons';
import { ConnectionSettings } from '@/models/connection-settings';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { DropboxAuth } from '@/services/dropbox/dropbox-auth';
import { DropboxEvents } from '@/services/dropbox/dropbox-events';
import { Utils } from '@/utils/utils';
import { useState } from 'react';

interface Props {
	connectionSettings: ConnectionSettings;
	setConnectionSettings: (settings: ConnectionSettings) => void;
}

export const DropboxConnectPanel = (props: Props) => {
	const [ notify, notifyContext ] = notification.useNotification();
	const [ connecting, setConnecting ] = useState<boolean>(false);

	if (!DropboxAuth.isAvailable()) {
		return null;
	}

	const connect = () => {
		setConnecting(true);
		// This leaves the app; Dropbox sends the user back when they're done, and the app finishes connecting as it loads
		DropboxAuth.startSignIn()
			.catch(err => {
				console.error(err);
				setConnecting(false);
				notify.error({
					title: 'Error connecting to Dropbox',
					description: Utils.getErrorMessage(err),
					placement: 'top'
				});
			});
	};

	const disconnect = () => {
		DropboxAuth.signOut()
			.then(() => {
				const copy = Utils.copy(props.connectionSettings);
				copy.useDropbox = false;
				props.setConnectionSettings(copy);
			});
	};

	if (props.connectionSettings.useDropbox) {
		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<Alert
					type='success'
					title='Your data is stored in Dropbox'
					description='Heroes and homebrew are kept in Apps / Forge Steel in your Dropbox, so you can use them on any device you sign in to Dropbox with.'
					showIcon={true}
				/>
				{
					props.connectionSettings.useManualWarehouse ?
						<Alert
							type='warning'
							title='You are connected to a Warehouse, which is used instead of Dropbox.'
							showIcon={true}
						/>
						: null
				}
				<DangerButton
					mode='block'
					label='Stop using Dropbox'
					icon={<DisconnectOutlined />}
					message={
						(DropboxEvents.getStatus().pending > 0)
							? 'Some of your changes haven\'t reached Dropbox yet, because it can\'t be reached; if you stop using it now, they\'ll be lost. Your files stay in Dropbox, but this browser goes back to the data it had before you connected.'
							: 'Your files stay in Dropbox, but this browser goes back to the data it had before you connected. To bring your Dropbox data here first, use Transfer Data.'
					}
					onConfirm={disconnect}
				/>
				{notifyContext}
			</Space>
		);
	}

	return (
		<Space orientation='vertical' style={{ width: '100%' }}>
			<Alert
				type='info'
				title='Store your data in Dropbox'
				description='Keep your heroes and homebrew in your own Dropbox instead of this browser, so you can use them on other devices and they survive clearing your browser data. Forge Steel can only see its own folder in your Dropbox.'
				showIcon={true}
			/>
			{
				props.connectionSettings.usePatreonWarehouse ?
					<Alert
						type='warning'
						title='Your data is in the Patron Warehouse'
						description='Once you connect Dropbox, Forge Steel uses it instead of the warehouse. To copy your warehouse heroes and homebrew into Dropbox, use Merge Patron Warehouse data into Dropbox on the Data Transfer page, which opens after you connect. Your warehouse data is left as it is, and you can go back to it by stopping using Dropbox.'
						showIcon={true}
					/>
					: null
			}
			<Button block={true} icon={<CloudOutlined />} loading={connecting} onClick={connect}>
				Connect Dropbox
			</Button>
			{notifyContext}
		</Space>
	);
};
