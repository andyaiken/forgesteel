import { PlayerHostContext, usePlayerHost } from '@/hooks/use-player-host';
import { PlayerJoinContext, usePlayerConnection } from '@/hooks/use-player-join';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { SecondScreenContext, SecondScreenHost, useSecondScreenHost } from '@/hooks/use-second-screen';
import { SharedFilesContext, useSharedFiles } from '@/hooks/use-shared-files';
import { Spin, notification } from 'antd';
import { ConnectionSettings } from '@/models/connection-settings';
import { DataService } from '@/services/data-service';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { FooterParams } from '@/components/panels/app-footer/app-footer';
import { RulesPage } from '@/enums/rules-page';
import { useDropboxEvents } from '@/hooks/use-dropbox-events';
import { useErrorListener } from '@/hooks/use-error-listener';
import { useHeroActions } from '@/hooks/use-hero-actions';
import { useLibraryActions } from '@/hooks/use-library-actions';
import { useLocation } from 'react-router';
import { useModals } from '@/hooks/use-modals';
import { useNavigation } from '@/hooks/use-navigation';
import { usePersistence } from '@/hooks/use-persistence';
import { useSessionActions } from '@/hooks/use-session-actions';

import { AppRoutes } from '@/components/main/app-routes';
import './main.scss';

interface Props {
	connectionSettings: ConnectionSettings;
	dataService: DataService;
}

export const Main = (props: Props) => {
	const [ notify, notifyContext ] = notification.useNotification();

	const [ errors, setErrors ] = useState<Event[]>([]);
	const [ drawer, setDrawer ] = useState<ReactNode>(null);
	const [ spinning, setSpinning ] = useState(false);

	useErrorListener(event => setErrors([ ...errors, event ]));

	// Dropbox storage: ask which version to keep when a file was changed on another device, and say when working offline
	useDropboxEvents(notify);

	// A player's connection to a director's session; it lasts while they move between pages
	const playerConnection = usePlayerConnection();

	// A player who was in a session when the app last closed (or reloaded) has rejoined it by itself;
	// if the app opened at its start page (as an installed app does), take them back to the table
	const navigation = useNavigation();
	useEffect(() => {
		if (playerConnection.restored && playerConnection.joined && (pathname === '/')) {
			navigation.goToJoin(playerConnection.joined.code);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	// When a director ends the session a player has joined, tell them, wherever in the app they are
	useEffect(() => {
		if (playerConnection.ended) {
			notify.info({ title: 'Session ended', description: playerConnection.ended, placement: 'top' });
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ playerConnection.ended ]);

	// Windows that are themselves player views (a second screen, or a joined player) don't host
	const pathname = useLocation().pathname;
	// (/session/player is the second screen's old address, which redirects)
	const isPlayerWindow = !!playerConnection.joined || [ '/session/second-screen', '/session/player', '/session/join' ].some(path => pathname.startsWith(path));
	// Files the director loads to show players; they aren't saved
	const sharedFiles = useSharedFiles();
	// The player host comes first, since it works out the party (which the second screen shows too);
	// pings and measures it hears about go on to the second screen through this
	const secondScreenRef = useRef<SecondScreenHost | null>(null);
	const playerHost = usePlayerHost(
		!isPlayerWindow,
		sharedFiles.files,
		ping => secondScreenRef.current?.sendPing(ping),
		(senderID, measure) => secondScreenRef.current?.sendMeasure(senderID, measure)
	);
	const secondScreen = useSecondScreenHost(!isPlayerWindow, sharedFiles.files, playerHost.party);
	secondScreenRef.current = secondScreen;

	// A player has sent an X-card: tell the director (not who), and keep telling them until they close it;
	// another one while it's showing just shows it again
	useEffect(() => {
		if (playerHost.xCards > 0) {
			notify.error({
				key: 'x-card',
				title: 'X-card',
				description: 'A player has tapped the X-card. Move the game on from what\'s happening now - there\'s no need to ask who, or why.',
				duration: 0,
				placement: 'top'
			});
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ playerHost.xCards ]);

	const persistence = usePersistence({
		notify,
		connectionSettings: props.connectionSettings,
		dataService: props.dataService
	});
	const { connectionSettings, dataService, persistHero, persistSession } = persistence;

	const libraryActions = useLibraryActions({
		notify,
		setDrawer,
		setSpinning,
		persistHero,
		persistHomebrewSourcebook: persistence.persistHomebrewSourcebook
	});
	const { exportLibraryElementData, copyLibraryElementCode } = libraryActions;

	const heroActions = useHeroActions({ notify, setDrawer, setSpinning, persistHero, exportLibraryElementData, copyLibraryElementCode });
	const sessionActions = useSessionActions({ notify, persistSession, claimedHeroes: playerHost.claimedHeroes });

	const modals = useModals({
		notify,
		setDrawer,
		setErrors,
		errors,
		connectionSettings,
		dataService,
		persistHero,
		persistSession,
		persistHomebrewSourcebook: persistence.persistHomebrewSourcebook,
		persistConnectionSettings: persistence.persistConnectionSettings,
		exportLibraryElementData,
		copyLibraryElementCode
	});

	const footerParams: FooterParams = {
		errorsExist: errors.length > 0,
		showReference: hero => modals.onShowReference(hero, RulesPage.Rules),
		showAbout: modals.showAbout,
		showSettings: modals.showSettings,
		showErrors: modals.showErrors,
		connectionSettings: connectionSettings
	};

	return (
		<ErrorBoundary name='main'>
			<PlayerHostContext value={playerHost}>
				<PlayerJoinContext value={playerConnection}>
					<SecondScreenContext value={secondScreen}>
						<SharedFilesContext value={sharedFiles}>
							<AppRoutes
								footerParams={footerParams}
								connectionSettings={connectionSettings}
								drawer={drawer}
								setDrawer={setDrawer}
								persistence={persistence}
								libraryActions={libraryActions}
								heroActions={heroActions}
								sessionActions={sessionActions}
								modals={modals}
							/>
						</SharedFilesContext>
					</SecondScreenContext>
				</PlayerJoinContext>
			</PlayerHostContext>
			{notifyContext}
			<Spin spinning={spinning} size='large' fullscreen={true} />
		</ErrorBoundary>
	);
};
