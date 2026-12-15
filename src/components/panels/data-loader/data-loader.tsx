import { Alert, Button, Flex, Progress, Tag } from 'antd';
import { ConnectionSettings, FSDataSource } from '@/models/connection-settings';
import { SetStateAction, useEffect, useState } from 'react';
import { CheckIcon } from '@/components/controls/check-icon/check-icon';
import { CheckLabel } from '@/components/controls/check-label/check-label';
import { ConnectionSettingsPanel } from '@/components/panels/connection-settings/connection-settings-panel';
import { DataService } from '@/services/data-service';
import { DropboxAuth } from '@/services/dropbox/dropbox-auth';
import { DropboxEvents } from '@/services/dropbox/dropbox-events';
import { Expander } from '@/components/controls/expander/expander';
import { FactoryLogic } from '@/logic/factory-logic';
import { FeatureFlags } from '@/utils/feature-flags';
import { Hero } from '@/models/hero';
import { HeroUpdateLogic } from '@/logic/update/hero-update-logic';
import { Options } from '@/models/options';
import { PatreonLogic } from '@/logic/patreon-logic';
import { PatreonService } from '@/services/patreon-service';
import { Session } from '@/models/session';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookData } from '@/data/sourcebook-data';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { StorageServiceFactory } from '@/services/storage/storage-service-factory';
import { UpdateLogic } from '@/logic/update/update-logic';
import localforage from 'localforage';
import { useIsSmall } from '@/hooks/use-is-small';

import './data-loader.scss';

export interface LoadedData {
	connectionSettings: ConnectionSettings;
	service: DataService;
	heroes: Hero[];
	homebrewSourcebooks: Sourcebook[];
	builtInSourcebooks: Sourcebook[];
	hiddenSourcebookIDs: string[];
	session: Session;
	options: Options;
};

interface Props {
	onComplete: (data: LoadedData) => void;
}

type LoadingStatus = 'pending' | 'success' | 'failure' | undefined;

export const DataLoader = (props: Props) => {
	const [ connectionSettingsState, setConnectionSettingsState ] = useState<LoadingStatus>(undefined);
	const [ heroesState, setHeroesState ] = useState<LoadingStatus>(undefined);
	const [ heroesProgress, setHeroesProgress ] = useState<number>(0);
	const [ sourcebookState, setSourcebookState ] = useState<LoadingStatus>(undefined);
	const [ optionsState, setOptionsState ] = useState<LoadingStatus>(undefined);
	const [ sessionState, setSessionState ] = useState<LoadingStatus>(undefined);
	const [ hiddenSourcebookIDsState, setHiddenSourcebookIDsState ] = useState<LoadingStatus>(undefined);
	const [ overallLoadState, setOverallLoadState ] = useState<LoadingStatus>('pending');
	const [ connectionSettings, setConnectionSettings ] = useState<ConnectionSettings | null>(null);
	const [ dataSource, setDataSource ] = useState<FSDataSource>(undefined);
	const [ error, setError ] = useState<string | null>(null);
	const isSmall = useIsSmall();

	async function initializeConnectionSettings() {
		let settings = await localforage.getItem<ConnectionSettings>('forgesteel-connection-settings');
		if (!settings) {
			settings = FactoryLogic.createConnectionSettings();
		}
		UpdateLogic.updateConnectionSettings(settings);

		// If the user has just come back from signing in to Dropbox, finish that and start using it
		if (DropboxAuth.isAvailable()) {
			try {
				const result = await DropboxAuth.completeSignIn();
				if (result === 'success') {
					settings.useDropbox = true;
					await localforage.setItem<ConnectionSettings>('forgesteel-connection-settings', settings);
					// Open the transfer page, so the user can copy what they have in this browser to Dropbox
					window.history.replaceState(null, '', `${window.location.pathname}#/transfer`);
				}
			} catch (error) {
				// Carry on as before; the user can try connecting again from Settings
				console.error('Error signing in to Dropbox', error);
				DropboxEvents.reportProblem({
					title: 'Couldn\'t connect to Dropbox',
					description: `Signing in to Dropbox didn't work, so Forge Steel is using the same storage as before. You can try again under Connections in Settings. (${(error instanceof Error) ? error.message : String(error)})`
				});
			}
		}
		if (settings.useDropbox && !DropboxAuth.isAvailable()) {
			// This copy of the app isn't set up for Dropbox, so it can only use local storage
			settings.useDropbox = false;
		}

		let source: FSDataSource = undefined;

		// check patreon status
		if (settings.patreonConnected) {
			const patreonSvc = new PatreonService();
			try {
				const patreonSession = await patreonSvc.getPatreonSession();
				settings.patreonConnections = patreonSession.connections;
				if (PatreonLogic.hasWarehouseAccess(patreonSession) && !settings.useManualWarehouse && !settings.useDropbox) {
					settings.usePatreonWarehouse = true;
					source = 'Patron';
				} else {
					settings.usePatreonWarehouse = false;
				}
			} catch (error) {
				console.error('Error getting Patreon status, continuing with local instance', error);
				settings.patreonConnected = false;
				settings.usePatreonWarehouse = false;
			}
		}

		if (settings.useManualWarehouse) {
			source = 'Warehouse';
		} else if (settings.useDropbox) {
			source = 'Dropbox';
		}
		if (!source) {
			source = 'Local';
		}
		// Don't show the tag for the oauth-redirect page
		const url = window.location.toString();
		if (!url.match(/oauth-redirect/)) {
			setDataSource(source);
		}
		settings.dataSource = source;

		return settings;
	};

	async function getDataService(settings: ConnectionSettings) {
		const storageSvc = StorageServiceFactory.fromConnectionSettings(settings);
		const service = new DataService(storageSvc);
		await service.initialize();
		return service;
	};

	const persistConnectionSettings = (connectionSettings: ConnectionSettings) => {
		return localforage
			.setItem<ConnectionSettings>('forgesteel-connection-settings', connectionSettings)
			.then(
				setConnectionSettings,
				err => {
					console.error(err);
				}
			).then(loadData);// reload data
	};

	const stopUsingDropbox = async () => {
		// Forgets the Dropbox sign-in and the copy of the Dropbox files kept here, as stopping from Settings does
		await DropboxAuth.signOut();
		if (connectionSettings) {
			await localforage.setItem<ConnectionSettings>('forgesteel-connection-settings', { ...connectionSettings, useDropbox: false });
		}
		location.reload();
	};

	async function updateLoadingStatus<T>(getterPromise: Promise<T>, setStateFunc: (value: SetStateAction<LoadingStatus>) => void): Promise<T> {
		return getterPromise
			.then(result => {
				setStateFunc('success');
				return result;
			})
			.catch(reason => {
				setStateFunc('failure');
				throw reason;
			});
	};

	async function getHeroUpdateProgress(getterPromise: Promise<Hero | null>, progressPercent: number): Promise<Hero | null> {
		return getterPromise
			.then(hero => {
				setHeroesProgress(heroesProgress => heroesProgress + progressPercent);
				return hero;
			})
			.catch(reason => {
				console.error('Error getting hero', reason);
				return null;
			});
	};

	async function getHeroes(dataService: DataService, source: FSDataSource): Promise<Hero[]> {
		// Only do multi-stage loading for non-local storage
		if (source === 'Local') {
			return dataService.getHeroes().finally(() => setHeroesProgress(100));
		}

		const heroPartials = await dataService.getHeroes();
		const incrementPct = 100.0 / heroPartials.length;

		const getHeroPromises = heroPartials.map(p => {
			return getHeroUpdateProgress(dataService.getHero(p.id), incrementPct);
		});

		return Promise.all(getHeroPromises)
			.then(results => results.filter(h => !!h));
	};

	const loadData = () => {
		setError(null);
		setOverallLoadState('pending');
		setConnectionSettingsState('pending');

		setSourcebookState(undefined);
		setHeroesState(undefined);
		setSessionState(undefined);
		setOptionsState(undefined);
		setHiddenSourcebookIDsState(undefined);

		initializeConnectionSettings().then(settings => {
			setConnectionSettings(settings);
			getDataService(settings).then(dataService => {
				setConnectionSettingsState('success');

				setSourcebookState('pending');
				setHeroesState('pending');
				setSessionState('pending');
				setOptionsState('pending');
				setHiddenSourcebookIDsState('pending');

				const promises = [
					updateLoadingStatus(
						Promise.all([ SourcebookData.loadAll(), dataService.getHomebrew() ]),
						setSourcebookState
					),
					updateLoadingStatus(getHeroes(dataService, settings.dataSource), setHeroesState),
					updateLoadingStatus(dataService.getHiddenSourcebookIDs(), setHiddenSourcebookIDsState),
					updateLoadingStatus(dataService.getSession(), setSessionState),
					updateLoadingStatus(dataService.getOptions(), setOptionsState)
				];

				Promise.all(promises).then(results => {
					const [ builtInSourcebooks, sourcebooks ] = results[0] as [ Sourcebook[], Sourcebook[] ];
					sourcebooks.forEach(sourcebook => {
						try {
							UpdateLogic.updateSourcebook(sourcebook);
						} catch (error) {
							console.error(`Error while updating sourcebook [${sourcebook.name} - ${sourcebook.id}]`, error);
						}
					});

					const allSourcebooks = SourcebookLogic.getSourcebooks(builtInSourcebooks, sourcebooks);

					const heroes = results[1] as Hero[];
					heroes.forEach(hero => {
						try {
							HeroUpdateLogic.updateHero(hero, allSourcebooks);
						} catch (error) {
							console.error(`Error while updating hero [${hero.name} - ${hero.id}]`, error);
						}
					});

					const hiddenSourcebookIDs = results[2] as string[];

					const session = results[3] as Session;
					UpdateLogic.updateSession(session);
					// Heroes in encounters are copies of heroes in the hero list, so they're brought up to date the same way;
					// otherwise the two copies differ, and keeping them in step (while hosting) writes each over the other
					session.encounters.flatMap(encounter => encounter.heroes).forEach(hero => {
						try {
							HeroUpdateLogic.updateHero(hero, allSourcebooks);
						} catch (error) {
							console.error(`Error while updating hero [${hero.name} - ${hero.id}] in an encounter`, error);
						}
					});

					const options = results[4] as Options;
					UpdateLogic.updateOptions(options);
					if (isSmall) {
						options.compactView = true;
					}

					setOverallLoadState('success');

					props.onComplete({
						connectionSettings: settings,
						service: dataService,
						heroes: heroes,
						homebrewSourcebooks: sourcebooks,
						builtInSourcebooks: builtInSourcebooks,
						hiddenSourcebookIDs: hiddenSourcebookIDs,
						session: session,
						options: options
					});
				}).catch(reason => {
					console.error(reason);
					setError(reason.message);
					setOverallLoadState('failure');
				});
			}).catch(reason => {
				console.error(reason);
				setError(reason.message);
				setOverallLoadState('failure');
			});
		}).catch(reason => {
			console.error(reason);
			setError(reason.message);
			setOverallLoadState('failure');
		});
	};

	useEffect(
		loadData,
		// dependencies here needs to be an empty array so that it only runs once
		// otherwise, it runs several times as things change.
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[]
	);

	return (
		<div className='data-loader'>
			<div className='data-loader-container'>
				<div className='overall-state'>
					<CheckIcon state={overallLoadState} />
				</div>
				<Flex vertical={true}>
					<Flex className='load-states' vertical={true}>
						<Progress percent={heroesProgress} size='small' showInfo={false} />
						<CheckLabel state={connectionSettingsState}>
							Connection Settings
							{
								dataSource ?
									<Tag variant='outlined'>{dataSource}</Tag>
									: null
							}
						</CheckLabel>
						<CheckLabel state={sourcebookState}>Sourcebooks</CheckLabel>
						<CheckLabel state={heroesState}>Heroes</CheckLabel>
						<CheckLabel state={sessionState}>Session</CheckLabel>
						<CheckLabel state={optionsState}>Options</CheckLabel>
						<CheckLabel state={hiddenSourcebookIDsState}>Manifold</CheckLabel>
					</Flex>
					{
						error ?
							<Alert
								type='error'
								showIcon={true}
								title='Data load error'
								description={error}
								style={{ width: '350px' }}
							/>
							: null
					}
					{
						error && connectionSettings?.useDropbox && !connectionSettings.useManualWarehouse ?
							<Flex gap='small' vertical={true}>
								<Alert
									type='info'
									showIcon={true}
									title='Your data is stored in Dropbox, which couldn&apos;t be reached.'
									description='If you have disconnected Forge Steel in your Dropbox account, sign in again. If you stop using Dropbox, your files there are left as they are, but any changes that haven&apos;t reached it yet are lost.'
								/>
								<Button block={true} type='primary' onClick={() => location.reload()}>
									Retry
								</Button>
								<Button block={true} onClick={DropboxAuth.startSignIn}>
									Sign in to Dropbox again
								</Button>
								<Button block={true} onClick={stopUsingDropbox}>
									Stop using Dropbox
								</Button>
							</Flex>
							: null
					}
					{
						error && connectionSettings?.useManualWarehouse && FeatureFlags.hasFlag(FeatureFlags.warehouse.code) ?
							<Flex gap='small' justify='space-between' vertical={true}>
								<Alert
									type='info'
									showIcon={true}
									title='Update Warehouse settings below, if necessary.'
								/>
								<Button
									block={true}
									type='primary'
									onClick={() => location.reload()}
								>
									Retry
								</Button>
								<Expander title='Forge Steel Warehouse Settings'>
									<ConnectionSettingsPanel
										connectionSettings={connectionSettings}
										setConnectionSettings={persistConnectionSettings}
									/>
								</Expander>
							</Flex>
							: null
					}
				</Flex>
			</div>
		</div>
	);
};
