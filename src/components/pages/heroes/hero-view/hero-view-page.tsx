import { Alert, Button, Divider } from 'antd';
import { AppFooter, FooterParams } from '@/components/panels/app-footer/app-footer';
import { CloseOutlined, CopyOutlined, DeleteOutlined, EditOutlined, UploadOutlined } from '@ant-design/icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Ability } from '@/models/ability';
import { Ancestry } from '@/models/ancestry';
import { AppHeader } from '@/components/panels/app-header/app-header';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { Career } from '@/models/career';
import { Characteristic } from '@/enums/characteristic';
import { Complication } from '@/models/complication';
import { Culture } from '@/models/culture';
import { Domain } from '@/models/domain';
import { EncounterSlot } from '@/models/encounter';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { Feature } from '@/models/feature';
import { Fixture } from '@/models/fixture';
import { Follower } from '@/models/follower';
import { HERO_SAVE_DEBOUNCE_MS } from '@/hooks/use-persistence';
import { Hero } from '@/models/hero';
import { HeroClass } from '@/models/class';
import { HeroModalType } from '@/enums/hero-modal-type';
import { HeroPanel } from '@/components/panels/hero/hero-panel';
import { HeroSheetPage } from '@/components/pages/heroes/hero-sheet/hero-sheet-page';
import { Kit } from '@/models/kit';
import { Monster } from '@/models/monster';
import { NamePanel } from '@/components/panels/hero/name/name-panel';
import { RecentLogic } from '@/logic/recent-logic';
import { RulesPage } from '@/enums/rules-page';
import { Sourcebook } from '@/models/sourcebook';
import { StandardAbilitiesPage } from '@/components/pages/heroes/hero-sheet/standard-abilities-page';
import { SummoningInfo } from '@/models/summon';
import { Title } from '@/models/title';
import { ViewSelector } from '@/components/panels/view-selector/view-selector';
import { useHeroes } from '@/contexts/data-context';
import { useIsSmall } from '@/hooks/use-is-small';
import { useNavigation } from '@/hooks/use-navigation';
import { useParams } from 'react-router';
import { useTitle } from '@/hooks/use-title';

import './hero-view-page.scss';

interface Props {
	sourcebooks: Sourcebook[];
	params: FooterParams;
	exportHeroData: (hero: Hero) => void;
	exportHeroImage: (hero: Hero) => void;
	exportHeroPdf: (hero: Hero, resolution: 'standard' | 'high') => void;
	exportStandardAbilities: () => void;
	copyHero: (hero: Hero) => void;
	deleteHero: (hero: Hero) => void;
	showAncestry: (ancestry: Ancestry) => void;
	showCulture: (culture: Culture) => void;
	showCareer: (career: Career) => void;
	showClass: (heroClass: HeroClass) => void;
	showComplication: (complication: Complication) => void;
	showDomain: (domain: Domain) => void;
	showKit: (kit: Kit) => void;
	showTitle: (title: Title) => void;
	showMonster: (hero: Hero, monster: Monster, summon?: SummoningInfo) => void;
	showFollower: (hero: Hero, follower: Follower) => void;
	showFixture: (fixture: Fixture) => void;
	showCharacteristic: (characteristic: Characteristic, hero: Hero) => void;
	showFeature: (feature: Feature, hero: Hero) => void;
	showAbility: (ability: Ability, hero: Hero) => void;
	showHeroState: (hero: Hero, type: HeroModalType) => void;
	showHeroReference: (hero: Hero, page: RulesPage) => void;
	updateHero: (hero: Hero) => void;
	setNotes: (hero: Hero, value: string) => void;
	onAddSquad: (hero: Hero, monster: Monster, count: number) => void;
	onRemoveSquad: (hero: Hero, slotID: string) => void;
	onAddMonsterToSquad: (hero: Hero, slotID: string) => void;
	onRemoveMonsterFromSquad: (hero: Hero, slotID: string, monsterID: string) => void;
	onSelectControlledMonster: (hero: Hero, monster: Monster) => void;
	onSelectControlledSquad: (hero: Hero, slot: EncounterSlot) => void;
	onSetControlledMonsterDefeated: (hero: Hero, monster: Monster, value: boolean) => void;
	onSetControlledMonsterHidden: (hero: Hero, monster: Monster, value: boolean) => void;
}

// How long a change waits to be saved
const SAVE_DELAY = HERO_SAVE_DEBOUNCE_MS;

export const HeroViewPage = (props: Props) => {
	const isSmall = useIsSmall();
	const navigation = useNavigation();
	const { heroID } = useParams<{ heroID: string }>();
	const [ view, setView ] = useState<string>('modern');
	const heroes = useHeroes();
	const savedHero = useMemo(
		() => heroes.find(h => h.id === heroID),
		[ heroID, heroes ]
	);

	// What's changed on this page shows at once: saving is put off for a moment (so that a run of changes is saved once), and the saved hero only comes back after that.
	// So the page shows its own copy, which gives way to the saved hero when that changes - and everything opened from here starts from that copy
	const [ changedHero, setChangedHero ] = useState<Hero | undefined>(savedHero);
	const changedAt = useRef<number>(0);
	useEffect(() => {
		// A save that was already on its way when something else was changed here is out of date: the newer change's own save follows it
		const outOfDate = (Date.now() - changedAt.current) < SAVE_DELAY;
		setChangedHero(current => outOfDate && current && (current.id === savedHero?.id) ? current : savedHero);
	}, [ savedHero ]);
	const updateHero = (changed: Hero) => {
		changedAt.current = Date.now();
		setChangedHero(changed);
		props.updateHero(changed);
	};
	const hero = savedHero && changedHero && (changedHero.id === savedHero.id) ? changedHero : savedHero;
	useTitle(hero?.name || 'Unnamed Hero');

	// Remembered for the welcome page's recently viewed list
	const recentID = hero?.id;
	useEffect(() => {
		if (recentID) {
			RecentLogic.add({ type: 'hero', id: recentID });
		}
	}, [ recentID ]);

	if (!hero) {
		return (
			<div className='hero-view-page'>
				<AppHeader subheader='Hero' />
				<ErrorBoundary>
					<div className={isSmall ? 'hero-view-page-content compact' : 'hero-view-page-content'}>
						<Alert
							type='warning'
							showIcon={true}
							title='This hero could not be found. It may have been deleted, or the link points to a hero that only exists on another device.'
						/>
					</div>
				</ErrorBoundary>
				<AppFooter
					page='heroes'
					hero={null}
					params={props.params}
				/>
			</div>
		);
	}

	const getContent = () => {
		switch (view) {
			case 'modern':
				return (
					<HeroPanel
						hero={hero}
						sourcebooks={props.sourcebooks}
						onSelectAncestry={props.showAncestry}
						onSelectCulture={props.showCulture}
						onSelectCareer={props.showCareer}
						onSelectClass={props.showClass}
						onSelectComplication={props.showComplication}
						onSelectDomain={props.showDomain}
						onSelectKit={props.showKit}
						onSelectTitle={props.showTitle}
						onSelectMonster={props.showMonster}
						onSelectFollower={props.showFollower}
						onSelectFixture={props.showFixture}
						onSelectCharacteristic={characteristic => props.showCharacteristic(characteristic, hero)}
						onSelectFeature={feature => props.showFeature(feature, hero)}
						onSelectAbility={ability => props.showAbility(ability, hero)}
						onShowState={page => props.showHeroState(hero, page)}
						onShowReference={page => props.showHeroReference(hero, page)}
						onChange={updateHero}
						onAddSquad={props.onAddSquad}
						onRemoveSquad={props.onRemoveSquad}
						onAddMonsterToSquad={props.onAddMonsterToSquad}
						onRemoveMonsterFromSquad={props.onRemoveMonsterFromSquad}
						onSelectControlledMonster={props.onSelectControlledMonster}
						onSelectControlledSquad={props.onSelectControlledSquad}
						onSetControlledMonsterDefeated={props.onSetControlledMonsterDefeated}
						onSetControlledMonsterHidden={props.onSetControlledMonsterHidden}
					/>
				);
			case 'classic':
				return (
					<>
						<div className='classic-name'>
							<NamePanel hero={hero} onShowState={page => props.showHeroState(hero, page)} />
						</div>
						<HeroSheetPage
							hero={hero}
							sourcebooks={props.sourcebooks}
						/>
					</>
				);
			case 'abilities':
				return (
					<StandardAbilitiesPage hero={hero} />
				);
		}
	};

	return (
		<ErrorBoundary>
			<div className='hero-view-page'>
				<AppHeader subheader='Hero'>
					<ButtonGroup
						buttons={[
							{ type: 'button', label: isSmall ? undefined : 'Edit', tooltip: 'Edit', icon: <EditOutlined />, onClick: () => navigation.goToHeroEdit(heroID!, 'details') },
							{ type: 'button', label: isSmall ? undefined : 'Copy', tooltip: 'Copy', icon: <CopyOutlined />, onClick: () => props.copyHero(hero) },
							{
								type: 'dropdown',
								label: isSmall ? undefined : 'Export',
								tooltip: 'Export',
								icon: <UploadOutlined />,
								popover: (
									<div style={{ width: '325px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
										{
											![ 'classic', 'abilities' ].includes(view) ?
												<Alert
													type='info'
													showIcon={true}
													title='If you want to export your hero as a PDF, switch to Classic view.'
													action={<Button onClick={() => setView('classic')}>Classic</Button>}
												/>
												: null
										}
										{
											view === 'classic' ?
												<>
													<Button onClick={() => props.exportHeroPdf(hero, 'standard')}>Export as PDF</Button>
													<Button onClick={() => props.exportHeroPdf(hero, 'high')}>Export as PDF (high res)</Button>
												</>
												: null
										}
										{
											view === 'abilities' ?
												<Button onClick={() => props.exportStandardAbilities()}>Export as PDF</Button>
												: null
										}
										<Divider />
										<Button onClick={() => props.exportHeroData(hero)}>Export as Data</Button>
									</div>
								)
							},
							{ type: 'danger', label: isSmall ? undefined : 'Delete', icon: <DeleteOutlined />, onClick: () => props.deleteHero(hero) },
							{ type: 'control', control: <ViewSelector value={view} mode='hero' onChange={setView} /> },
							{ type: 'button', label: isSmall ? undefined : 'Close', tooltip: 'Close', icon: <CloseOutlined />, onClick: () => navigation.goToHeroList(hero.folder) }
						]}
					/>
				</AppHeader>
				<ErrorBoundary>
					<div className={isSmall ? 'hero-view-page-content compact' : 'hero-view-page-content'}>
						{getContent()}
					</div>
				</ErrorBoundary>
				<AppFooter
					page='heroes'
					hero={hero}
					params={props.params}
				/>
			</div>
		</ErrorBoundary>
	);
};
