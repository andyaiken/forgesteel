import { AppFooter, FooterParams } from '@/components/panels/app-footer/app-footer';
import { Button, Divider, Space, Tabs, Upload } from 'antd';
import { DownloadOutlined, PlusOutlined, TeamOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { Hero, HeroOverview } from '@/models/hero';
import { useHeroes, useHiddenSourcebookIDs, useOptions } from '@/contexts/data-context';
import { useMemo, useState } from 'react';
import { AppHeader } from '@/components/panels/app-header/app-header';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { Collections } from '@/utils/collections';
import { Empty } from '@/components/controls/empty/empty';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { Expander } from '@/components/controls/expander/expander';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroOverviewPanel } from '@/components/panels/hero-overview/hero-overview-panel';
import { PregenData } from '@/data/pregen-data';
import { PregenInfo } from '@/components/panels/token/token';
import { PregenLogic } from '@/logic/pregen-logic';
import { SearchBox } from '@/components/controls/text-input/text-input';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { Sourcebook } from '@/models/sourcebook';
import { Utils } from '@/utils/utils';
import { useIsSmall } from '@/hooks/use-is-small';
import { useNavigation } from '@/hooks/use-navigation';
import { useParams } from 'react-router';
import { useTitle } from '@/hooks/use-title';

import './hero-list-page.scss';

interface Props {
	sourcebooks: Sourcebook[];
	params: FooterParams;
	addHero: (folder: string) => void;
	importHero: (hero: Hero, folder: string) => void;
	importHeroes: (heroes: Hero[], folder: string) => void;
	showParty: (folder: string) => void;
	onActiveChanged: (hero: Hero) => void;
}

export const HeroListPage = (props: Props) => {
	const isSmall = useIsSmall();
	const navigation = useNavigation();
	const { folder } = useParams<{ folder: string }>();
	const [ previousTab, setPreviousTab ] = useState<string | undefined>(folder);
	const [ currentTab, setCurrentTab ] = useState<string>(folder ?? '');
	const [ searchTerm, setSearchTerm ] = useState<string>('');
	useTitle('Heroes');
	const options = useOptions();
	const fullHeroes = useHeroes();
	const hiddenSourcebookIDs = useHiddenSourcebookIDs();
	const heroes = useMemo(() => {
		return fullHeroes.map(HeroLogic.createOverview);
	}, [ fullHeroes ]);

	if (folder !== previousTab) {
		setCurrentTab(folder ?? '');
		setPreviousTab(folder);
	}

	const folders = Collections.distinct(heroes.map(h => h.folder).sort(), f => f);
	if (folders.length === 0) {
		folders.push('');
	}

	// No folder in the URL (as from the footer's Heroes button) means the unfiled heroes - but when
	// every hero is in a folder there's no such tab, so show the first folder rather than nothing
	const activeTab = folders.includes(currentTab) ? currentTab : folders[0];

	const getHeroes = (folder: string) => {
		return heroes
			.filter(h => h.folder === folder)
			.filter(h => Utils.textMatches([
				h.name,
				h.ancestry || '',
				h.background || '',
				h.class || '',
				h.complication || ''
			], searchTerm));
	};

	const getHeroesSection = (list: HeroOverview[]) => {
		if (list.length === 0) {
			return (
				<Empty />
			);
		}

		return (
			<div className='hero-section-row'>
				{
					list.map(hero => {
						const fullHero = fullHeroes.find(h => h.id === hero.id);

						return (
							<SelectablePanel
								key={hero.id}
								watermark={hero.picture || undefined}
								onSelect={() => navigation.goToHeroView(hero.id)}
							>
								<HeroOverviewPanel
									hero={hero}
									hideFolder={true}
									visibility={
										fullHero ?
											{
												visible: hero.isActive,
												onSetVisibility: visible => {
													const copy = Utils.copy(fullHero);
													copy.isActive = visible;
													props.onActiveChanged(copy);
												}
											}
											: undefined
									}
								/>
							</SelectablePanel>
						);
					})
				}
			</div>
		);
	};

	return (
		<ErrorBoundary>
			<div className='hero-list-page'>
				<AppHeader subheader='Heroes'>
					<ButtonGroup
						buttons={[
							{ type: 'control', control: <SearchBox searchTerm={searchTerm} setSearchTerm={setSearchTerm} /> },
							{
								type: 'dropdown',
								label: isSmall ? undefined : 'Add',
								tooltip: 'Add',
								icon: <PlusOutlined />,
								primary: true,
								popover: (
									<Space orientation='vertical' style={{ width: '300px' }}>
										<Button type='primary' block={true} icon={<PlusOutlined />} onClick={() => props.addHero(activeTab)}>
											Create a New Hero
										</Button>
										<Divider />
										<Upload
											style={{ width: '100%' }}
											accept='.drawsteel-hero,.ds-hero'
											multiple={true}
											showUploadList={false}
											beforeUpload={(file, fileList) => {
												// This is called once for each file chosen, each time with all of them;
												// they're imported together, the first time round
												if (file.uid === fileList[0].uid) {
													Promise.all(fileList.map(f => f.text()))
														.then(texts => {
															const heroes = texts.map(json => JSON.parse(json) as Hero);
															props.importHeroes(heroes, activeTab);
														});
												}
												return false;
											}}
										>
											<Button block={true} icon={<DownloadOutlined />}>
												Import Hero Files
											</Button>
										</Upload>
										<Button block={true} icon={<ThunderboltOutlined />} onClick={() => props.importHero(HeroLogic.createRandomHero(props.sourcebooks.filter(sb => !hiddenSourcebookIDs.includes(sb.id))), activeTab)}>
											Generate a Random Hero
										</Button>
										<Expander title='Use a premade example'>
											<Space orientation='vertical' style={{ width: '100%', maxHeight: '220px', overflowY: 'auto' }}>
												{
													PregenData.getPregens().map(p => (
														<Button
															key={p.id}
															className='container-button'
															block={true}
															onClick={() => {
																const hero = PregenLogic.pregenToHero(p, props.sourcebooks, options);
																props.importHero(hero, activeTab);
															}}
														>
															<PregenInfo pregen={p} />
														</Button>
													))
												}
											</Space>
										</Expander>
									</Space>
								)
							},
							{
								type: 'button',
								label: isSmall ? undefined : 'Party',
								tooltip: 'Party',
								icon: <TeamOutlined />,
								disabled: getHeroes(activeTab).filter(h => h.isActive).length < 2,
								onClick: () => props.showParty(activeTab)
							}
						]}
					/>
				</AppHeader>
				<ErrorBoundary>
					<div className='hero-list-page-content'>
						<Tabs
							activeKey={activeTab}
							items={folders.map(f => ({
								key: f,
								label: (
									<div className='section-header'>
										<div className='section-title'>
											{f || 'Heroes'}
										</div>
										<div className='section-count'>
											{
												getHeroes(f).every(h => h.isActive) ?
													`${getHeroes(f).length}`
													:
													`${getHeroes(f).filter(h => h.isActive).length} of ${getHeroes(f).length}`
											}
										</div>
									</div>
								),
								children: getHeroesSection(getHeroes(f))
							}))}
							onChange={navigation.goToHeroList}
						/>
					</div>
				</ErrorBoundary>
				<AppFooter
					page='heroes'
					hero={null}
					params={props.params}
				/>
			</div>
		</ErrorBoundary>
	);
};
