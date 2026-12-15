import { Button, Flex, notification } from 'antd';
import { useEffect, useRef } from 'react';
import { DropboxEvents } from '@/services/dropbox/dropbox-events';
import { Utils } from '@/utils/utils';

const OFFLINE_KEY = 'dropbox-offline';

/**
 * Tells the user what's happening with their Dropbox storage:
 * - when a save finds the file has been changed elsewhere, asks whether to keep the version in this app (writing it over the
 *   other) or take the version in Dropbox (reloading the app); until they choose, saves to that file are held back
 * - when Dropbox can't be reached, that their changes are being kept in this browser; and when it can again, that they've
 *   been saved to Dropbox
 * - when something else has gone wrong, such as signing in to Dropbox
 */
export const useDropboxEvents = (notify: ReturnType<typeof notification.useNotification>[0]) => {
	const wasOffline = useRef(false);

	useEffect(() => {
		const stopConflicts = DropboxEvents.subscribeToConflicts(conflict => {
			const key = `dropbox-conflict-${conflict.path}`;

			const keepMine = () => {
				notify.destroy(key);
				conflict.keepMine()
					.then(() => {
						notify.success({
							title: 'Saved',
							description: `This version of ${conflict.label} is now the one in Dropbox.`,
							placement: 'top'
						});
					})
					.catch(err => {
						console.error(err);
						notify.error({
							title: 'Error saving to Dropbox',
							description: Utils.getErrorMessage(err),
							placement: 'top'
						});
					});
			};

			// Drops the version kept here, and reloads, which reads everything from Dropbox again
			const useTheirs = () => {
				conflict.useTheirs().finally(() => location.reload());
			};

			// Shown again (not added to) if the same file conflicts again
			notify.warning({
				key: key,
				title: `${conflict.label.charAt(0).toUpperCase()}${conflict.label.slice(1)} was changed on another device`,
				description: `Since Forge Steel loaded ${conflict.label}, it has been changed in your Dropbox - probably by Forge Steel on another device or in another tab. Your changes here haven't been saved over it. Which version do you want?`,
				duration: 0,
				placement: 'top',
				actions: (
					<Flex gap='small'>
						<Button size='small' onClick={useTheirs}>
							Use the Dropbox version
						</Button>
						<Button size='small' type='primary' onClick={keepMine}>
							Keep this version
						</Button>
					</Flex>
				)
			});
		});

		const stopStatus = DropboxEvents.subscribeToStatus(status => {
			if (status.offline) {
				wasOffline.current = true;
				notify.warning({
					key: OFFLINE_KEY,
					title: 'Working offline',
					description: 'Forge Steel can\'t reach Dropbox right now. Your changes are being kept in this browser, and will be saved to Dropbox when it can be reached again.',
					duration: 0,
					placement: 'top'
				});
				return;
			}

			notify.destroy(OFFLINE_KEY);
			if (wasOffline.current && (status.pending === 0)) {
				wasOffline.current = false;
				notify.success({
					title: 'Back online',
					description: 'Forge Steel can reach Dropbox again, and your changes have been saved there.',
					placement: 'top'
				});
			}
		});

		const stopProblems = DropboxEvents.subscribeToProblems(problem => {
			notify.error({
				title: problem.title,
				description: problem.description,
				placement: 'top'
			});
		});

		return () => {
			stopConflicts();
			stopStatus();
			stopProblems();
		};
	}, [ notify ]);
};
