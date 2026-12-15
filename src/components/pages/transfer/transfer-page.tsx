import { Alert, Button, Flex, Popconfirm, Segmented, Space, Spin, Tabs, notification } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { Collections } from '@/utils/collections';
import { ConnectionSettings } from '@/models/connection-settings';
import { DataService } from '@/services/data-service';
import { Empty } from '@/components/controls/empty/empty';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { Expander } from '@/components/controls/expander/expander';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroMergeLogic } from '@/logic/merge/hero-merge-logic';
import { HeroOverviewPanel } from '@/components/panels/hero-overview/hero-overview-panel';
import { LabelControl } from '@/components/controls/label-control/label-control';
import { LocalService } from '@/services/storage/local-service';
import { MergeDuplicateBehavior } from '@/enums/merge-duplicate-behavior';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookMergeLogic } from '@/logic/merge/sourcebook-merge-logic';
import { SourcebookPanel } from '@/components/panels/elements/sourcebook-panel/sourcebook-panel';
import { StorageServiceFactory } from '@/services/storage/storage-service-factory';
import { Utils } from '@/utils/utils';
import { WarehouseService } from '@/services/storage/warehouse-service';
import { useNavigation } from '@/hooks/use-navigation';

import './transfer-page.scss';

interface Props {
	connectionSettings: ConnectionSettings;
};

export const TransferPage = (props: Props) => {
	const [ notify, notifyContext ] = notification.useNotification();

	const [ mergeBehavior, setMergeBehavior ] = useState<MergeDuplicateBehavior>(MergeDuplicateBehavior.Skip);
	const [ copyLocalOpen, setCopyLocalOpen ] = useState<boolean>(false);
	const [ merging, setMerging ] = useState<boolean>(false);

	// Dropbox has its own merge controls (below); everything else on the page is as it is for the Warehouse
	const usingDropbox = props.connectionSettings.useDropbox && !props.connectionSettings.useManualWarehouse;
	const remoteName = usingDropbox ? 'Dropbox' : 'the Warehouse';

	const [ localHeroes, setLocalHeroes ] = useState<Hero[]>([]);
	const [ localHomebrewSourcebooks, setLocalHomebrewSourcebooks ] = useState<Sourcebook[]>([]);

	const [ remoteHeroes, setRemoteHeroes ] = useState<Hero[]>([]);
	const [ remoteHomebrewSourcebooks, setRemoteHomebrewSourcebooks ] = useState<Sourcebook[]>([]);

	const [ loadingRemoteHeroes, setLoadingRemoteHeroes ] = useState<boolean>(false);
	const [ loadingRemoteHomebrew, setLoadingRemoteHomebrew ] = useState<boolean>(false);

	const localDs = useMemo(() => {
		const ds = new DataService(new LocalService());
		ds.initialize().catch(err => {
			notify.error({
				title: 'Error initializing local storage',
				description: Utils.getErrorMessage(err),
				placement: 'top'
			});
		});
		return ds;
		// Built once - notify is only used to report a failure, and rebuilding the service on a
		// notification config change would reconnect storage for no reason
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	const warehouseDs = useMemo(() => {
		const storage = StorageServiceFactory.fromConnectionSettings(props.connectionSettings);
		const ds = new DataService(storage);
		ds.initialize().catch(err => {
			notify.error({
				title: usingDropbox ? 'Error connecting to Dropbox' : 'Error connecting to Warehouse',
				description: Utils.getErrorMessage(err),
				placement: 'top'
			});
		});
		return ds;
		// Rebuilt only when the connection settings change - see above
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ props.connectionSettings ]);

	const mergeToWarehouse = async () => {
		const mergedHeroes = HeroMergeLogic.merge(localHeroes, remoteHeroes, mergeBehavior);
		for await (const hero of mergedHeroes) {
			await warehouseDs.saveHero(hero);
		}
		setRemoteHeroes(mergedHeroes);

		const mergedSourcebooks = SourcebookMergeLogic.merge(localHomebrewSourcebooks, remoteHomebrewSourcebooks, mergeBehavior);
		for await (const sourcebook of mergedSourcebooks) {
			await warehouseDs.saveSourcebook(sourcebook);
		}
		setRemoteHomebrewSourcebooks(mergedSourcebooks);
	};

	const copyToLocal = async () => {
		const heroesCopy = Utils.copy(remoteHeroes);
		for await (const hero of heroesCopy) {
			await localDs.saveHero(hero);
		}
		setLocalHeroes(heroesCopy);

		const homebrewCopy = Utils.copy(remoteHomebrewSourcebooks);
		for await (const sourcebook of homebrewCopy) {
			await localDs.saveSourcebook(sourcebook);
		}
		setLocalHomebrewSourcebooks(homebrewCopy);
	};

	// #region Dropbox merging
	// Merges in either direction, writing only what the merge adds or overwrites; nothing is deleted

	// The items a merge from source into target writes: those only in the source, and if duplicates are replaced, those in both
	const getItemsToWrite = <T extends { id: string }>(source: T[], target: T[]) => {
		return source.filter(item => (mergeBehavior === MergeDuplicateBehavior.Replace) || !target.some(t => t.id === item.id));
	};

	const reportMerge = (heroCount: number, sourcebookCount: number, destination: string) => {
		notify.success({
			title: 'Merged',
			description: `Copied ${heroCount} ${heroCount === 1 ? 'hero' : 'heroes'} and ${sourcebookCount} ${sourcebookCount === 1 ? 'sourcebook' : 'sourcebooks'} to ${destination}.`,
			placement: 'top'
		});
	};

	const mergeLocalIntoDropbox = async () => {
		setMerging(true);
		try {
			const heroes = getItemsToWrite(localHeroes, remoteHeroes);
			for (const hero of heroes) {
				await warehouseDs.saveHero(hero);
			}
			setRemoteHeroes(HeroMergeLogic.merge(localHeroes, remoteHeroes, mergeBehavior));

			const sourcebooks = getItemsToWrite(localHomebrewSourcebooks, remoteHomebrewSourcebooks);
			for (const sourcebook of sourcebooks) {
				await warehouseDs.saveSourcebook(sourcebook);
			}
			setRemoteHomebrewSourcebooks(SourcebookMergeLogic.merge(localHomebrewSourcebooks, remoteHomebrewSourcebooks, mergeBehavior));

			reportMerge(heroes.length, sourcebooks.length, 'Dropbox');
		} catch (err) {
			console.error(err);
			notify.error({ title: 'Error merging into Dropbox', description: Utils.getErrorMessage(err), placement: 'top' });
		} finally {
			setMerging(false);
		}
	};

	const mergeDropboxIntoLocal = async () => {
		setMerging(true);
		try {
			const heroes = getItemsToWrite(remoteHeroes, localHeroes);
			for (const hero of heroes) {
				await localDs.saveHero(hero);
			}
			setLocalHeroes(HeroMergeLogic.merge(remoteHeroes, localHeroes, mergeBehavior));

			const sourcebooks = getItemsToWrite(remoteHomebrewSourcebooks, localHomebrewSourcebooks);
			for (const sourcebook of sourcebooks) {
				await localDs.saveSourcebook(sourcebook);
			}
			setLocalHomebrewSourcebooks(SourcebookMergeLogic.merge(remoteHomebrewSourcebooks, localHomebrewSourcebooks, mergeBehavior));

			reportMerge(heroes.length, sourcebooks.length, 'this browser');
		} catch (err) {
			console.error(err);
			notify.error({ title: 'Error merging into local storage', description: Utils.getErrorMessage(err), placement: 'top' });
		} finally {
			setMerging(false);
		}
	};

	// Patrons' data was in the Patron Warehouse before they connected Dropbox; this copies it across, only reading the warehouse
	const mergePatronWarehouseIntoDropbox = async () => {
		setMerging(true);
		try {
			const patronSettings = Utils.copy(props.connectionSettings);
			patronSettings.useDropbox = false;
			const patronDs = new DataService(new WarehouseService(patronSettings));
			await patronDs.initialize();

			const patronHeroes = (await Promise.all((await patronDs.getHeroes()).map(h => patronDs.getHero(h.id)))).filter(h => !!h);
			const heroes = getItemsToWrite(patronHeroes, remoteHeroes);
			for (const hero of heroes) {
				await warehouseDs.saveHero(hero);
			}
			setRemoteHeroes(HeroMergeLogic.merge(patronHeroes, remoteHeroes, mergeBehavior));

			const patronSourcebooks = (await patronDs.getHomebrew()) ?? [];
			const sourcebooks = getItemsToWrite(patronSourcebooks, remoteHomebrewSourcebooks);
			for (const sourcebook of sourcebooks) {
				await warehouseDs.saveSourcebook(sourcebook);
			}
			setRemoteHomebrewSourcebooks(SourcebookMergeLogic.merge(patronSourcebooks, remoteHomebrewSourcebooks, mergeBehavior));

			reportMerge(heroes.length, sourcebooks.length, 'Dropbox');
		} catch (err) {
			console.error(err);
			notify.error({ title: 'Error merging the Patron Warehouse into Dropbox', description: Utils.getErrorMessage(err), placement: 'top' });
		} finally {
			setMerging(false);
		}
	};

	const getDropboxMergeSection = () => {
		return (
			<>
				<HeaderText level={4}>Merge</HeaderText>
				<p>
					Merging copies items from one place to the other. Items that are only in one place are copied across;
					nothing is deleted.
				</p>
				<LabelControl
					label='When the same item (by id) is in both places:'
					control={
						<Segmented<MergeDuplicateBehavior>
							value={mergeBehavior}
							onChange={setMergeBehavior}
							options={[
								{ value: MergeDuplicateBehavior.Skip, label: 'Leave it as it is' },
								{ value: MergeDuplicateBehavior.Replace, label: 'Overwrite it' }
							]}
						/>
					}
				/>
				<Flex gap='small' wrap={true}>
					<Button type='primary' loading={merging} onClick={mergeLocalIntoDropbox}>
						Merge Local data into Dropbox
					</Button>
					<Button type='primary' loading={merging} onClick={mergeDropboxIntoLocal}>
						Merge Dropbox data into Local
					</Button>
					{
						props.connectionSettings.usePatreonWarehouse ?
							<Button type='primary' loading={merging} onClick={mergePatronWarehouseIntoDropbox}>
								Merge Patron Warehouse data into Dropbox
							</Button>
							: null
					}
				</Flex>
			</>
		);
	};
	// #endregion

	const initializeData = () => {
		localDs.getHeroes()
			.then(heroes => {
				if (heroes !== null) {
					setLocalHeroes(heroes);
				}
			});

		localDs.getHomebrew()
			.then(sourcebooks => {
				if (sourcebooks !== null) {
					setLocalHomebrewSourcebooks(sourcebooks);
				}
			});

		setLoadingRemoteHeroes(true);
		warehouseDs.getHeroes()
			.then(heroPartials => {
				const getHeroPromises = heroPartials.map(p => warehouseDs.getHero(p.id));
				Promise.all(getHeroPromises)
					.then(results => results.filter(h => !!h))
					.then(setRemoteHeroes)
					.then(() => setLoadingRemoteHeroes(false));
			});

		setLoadingRemoteHomebrew(true);
		warehouseDs.getHomebrew()
			.then(sourcebooks => {
				if (sourcebooks !== null) {
					setRemoteHomebrewSourcebooks(sourcebooks);
				}
				setLoadingRemoteHomebrew(false);
			});
	};

	useEffect(
		initializeData,
		[ localDs, props.connectionSettings, warehouseDs ]
	);

	const usingRemoteWarehouse = () => {
		return props.connectionSettings.useManualWarehouse || props.connectionSettings.usePatreonWarehouse || props.connectionSettings.useDropbox;
	};

	const getHeroSection = (heroes: Hero[]) => {
		const folders = Collections.distinct(heroes.map(h => h.folder).sort(), f => f);
		if (folders.length === 0) {
			folders.push('');
		}

		const getHeroes = (folder: string) => {
			return heroes
				.filter(h => h.folder === folder);
		};

		const getHeroesSection = (list: Hero[]) => {
			if (list.length === 0) {
				return (
					<Empty />
				);
			}

			return (
				<div className='hero-section'>
					{
						list.map(hero => (
							<HeroOverviewPanel
								key={`local-hero-${hero.id}`}
								hero={HeroLogic.createOverview(hero)}
							/>
						))
					}
				</div>
			);
		};

		return (
			<div className='hero-list-page-content'>
				<Tabs
					items={folders.map(f => ({
						key: f,
						label: (
							<div className='section-header'>
								<div className='section-title'>{f || 'Heroes'}</div>
								<div className='section-count'>{getHeroes(f).length}</div>
							</div>
						),
						children: getHeroesSection(getHeroes(f))
					}))}
				/>
			</div>
		);
	};

	const getCopyLocalButton = () => {
		const localDataMissingInWarehouse = HeroMergeLogic.missingData(localHeroes, remoteHeroes)
			|| SourcebookMergeLogic.missingData(localHomebrewSourcebooks, remoteHomebrewSourcebooks);

		const confirm = () => {
			setCopyLocalOpen(false);
			copyToLocal();
		};

		const cancel = () => {
			setCopyLocalOpen(false);
		};

		const handleOpenChange = (newOpen: boolean) => {
			if (!newOpen) {
				setCopyLocalOpen(newOpen);
				return;
			}

			if (localDataMissingInWarehouse) {
				setCopyLocalOpen(newOpen);
			} else {
				confirm();
			}
		};

		return (
			<Popconfirm
				title='Copy warehouse data to local'
				description='It looks like there might be local data that is not present in the warehouse. If so, this action will DELETE that data. Are you sure you want to proceed?'
				open={copyLocalOpen}
				onOpenChange={handleOpenChange}
				onConfirm={confirm}
				onCancel={cancel}
				okText='Yes'
				cancelText='No'
			>
				<Button>
					Copy Warehouse data to Local
				</Button>
			</Popconfirm>
		);
	};

	const getTransferContent = () => {
		if (!usingRemoteWarehouse()) {
			return (
				<Alert
					title='Not connected to warehouse'
					type='info'
					description='You are not currently setup to use the Warehouse - nothing to do!'
					showIcon={true}
				/>
			);
		} else {
			return (
				<Space orientation='vertical' style={{ width: '100%' }}>
					{
						usingDropbox ?
							getDropboxMergeSection()
							:
							<>
								<HeaderText level={4}>Move Local data into the Warehouse</HeaderText>
								<LabelControl
									label='What to do when there is a duplicate item (by id) in the warehouse?'
									control={
										<Segmented<MergeDuplicateBehavior>
											value={mergeBehavior}
											onChange={setMergeBehavior}
											options={[ MergeDuplicateBehavior.Replace, MergeDuplicateBehavior.Skip ]}
										/>
									}
								/>
								<Button
									type='primary'
									onClick={() => mergeToWarehouse()}
								>
									Merge Local data into Warehouse
								</Button>

								<HeaderText level={4}>Copy Warehouse data to Local storage</HeaderText>
								<Alert
									type='warning'
									title='This replaces the local content completely!'
								/>
								{getCopyLocalButton()}
							</>
					}

					<HeaderText level={2}>Content Overview</HeaderText>

					<HeaderText level={3}>Local Storage</HeaderText>

					<Expander title={`Heroes (${localHeroes.length})`}>
						{getHeroSection(localHeroes)}
					</Expander>

					<Expander title={`Sourcebooks (${localHomebrewSourcebooks.length})`}>
						<div className='sourcebook-section'>
							{
								localHomebrewSourcebooks.map(sb => (
									<SourcebookPanel key={`local-sb-${sb.id}`} sourcebook={sb} sourcebooks={[]} />
								))
							}
						</div>
					</Expander>

					<HeaderText level={3}>{usingDropbox ? 'Dropbox' : 'Warehouse'} Storage</HeaderText>

					<Spin spinning={loadingRemoteHeroes}>
						<Expander title={`Heroes (${remoteHeroes.length})`}>
							{getHeroSection(remoteHeroes)}
						</Expander>
					</Spin>

					<Spin spinning={loadingRemoteHomebrew}>
						<Expander title={`Sourcebooks (${remoteHomebrewSourcebooks.length})`}>
							<Flex wrap={true} gap='20px'>
								{
									remoteHomebrewSourcebooks.map(sb => (
										<SourcebookPanel key={`remote-sb-${sb.id}`} sourcebook={sb} sourcebooks={[]} />
									))
								}
							</Flex>
						</Expander>
					</Spin>
				</Space>
			);
		}
	};

	const nav = useNavigation();
	const navHome = () => {
		nav.goToWelcome();
		location.reload();
	};

	return (
		<ErrorBoundary>
			<div className='transfer-page'>
				<div className='transfer-page-content'>
					<HeaderText level={1}>Data Transfer</HeaderText>
					<p>
						By default, Forge Steel uses your local browser storage to store your data.
						This means that you didn't have to register or sign up anywhere, and all of your data stays local to you.
						But it also means that you can't access your data across browsers, and a browser reset could wipe all your data.
					</p>
					<p>
						However, once you have connected with {remoteName}, you have access to persistent, remote storage
						that you can use to keep data and access it across devices, and which won't get wiped if your browser cache clears.
					</p>
					<p>
						Use this page to transfer data between the browser storage (Local), and {remoteName}.
					</p>
					<h4>Some important notes:</h4>
					<p>
						This tool does <strong>NOT</strong> compare the contents of <em>ANY</em> piece of data.
						It only checks the internal ID for determining if a chunk of data is 'the same'.
						This means that copying or merging data could result in some data loss. Use at your own risk!
					</p>
					{
						usingRemoteWarehouse() ?
							<>
								<p>
									Once you are done, you will need to reload the app to see the updated data.
								</p>
								<Button type='primary' onClick={navHome}>Return</Button>
							</>
							: null
					}
					{getTransferContent()}
				</div>
				{notifyContext}
			</div>
		</ErrorBoundary>
	);
};
