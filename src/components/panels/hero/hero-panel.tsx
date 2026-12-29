import { Segmented, Select, Tabs } from 'antd';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AbilitiesPanel } from '@/components/panels/hero/abilities/abilities-panel';
import { Ability } from '@/models/ability';
import { AbilityData } from '@/data/ability-data';
import { AbilityUsage } from '@/enums/ability-usage';
import { Ancestry } from '@/models/ancestry';
import { Career } from '@/models/career';
import { Characteristic } from '@/enums/characteristic';
import { Complication } from '@/models/complication';
import { Culture } from '@/models/culture';
import { DetailsPanel } from '@/components/panels/hero/details/details-panel';
import { Domain } from '@/models/domain';
import { EncounterSlot } from '@/models/encounter';
import { Feature } from '@/models/feature';
import { FeaturesPanel } from '@/components/panels/hero/features/features-panel';
import { Fixture } from '@/models/fixture';
import { Follower } from '@/models/follower';
import { Hero } from '@/models/hero';
import { HeroClass } from '@/models/class';
import { HeroHeaderPanel } from '@/components/panels/hero/header/header-panel';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroModalType } from '@/enums/hero-modal-type';
import { HeroSheetStore } from '@/components/panels/hero/hero-sheet-store';
import { Kit } from '@/models/kit';
import { Monster } from '@/models/monster';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { RetinuePanel } from '@/components/panels/hero/retinue/retinue-panel';
import { RulesPage } from '@/enums/rules-page';
import { SheetFormatter } from '@/logic/classic-sheet/sheet-formatter';
import { SidebarPanel } from '@/components/panels/hero/sidebar/sidebar-panel';
import { Sourcebook } from '@/models/sourcebook';
import { SummoningInfo } from '@/models/summon';
import { Title } from '@/models/title';
import { ToolbarPanel } from '@/components/panels/hero/toolbar/toolbar-panel';
import { useHeldValue } from '@/hooks/use-held-value';
import { useIsDocked } from '@/hooks/use-is-docked';
import { useLevelUps } from '@/hooks/use-level-ups';
import { useMediaQuery } from '@/hooks/use-media-query';

import './hero-panel.scss';

interface Props {
	hero: Hero;
	sourcebooks: Sourcebook[];
	onSelectAncestry: (ancestry: Ancestry) => void;
	onSelectCulture: (culture: Culture) => void;
	onSelectCareer: (career: Career) => void;
	onSelectClass: (heroClass: HeroClass) => void;
	onSelectComplication: (complication: Complication) => void;
	onSelectDomain: (domain: Domain) => void;
	onSelectKit: (kit: Kit) => void;
	onSelectTitle: (title: Title) => void;
	onSelectMonster: (hero: Hero, monster: Monster, summon?: SummoningInfo) => void;
	onSelectFollower: (hero: Hero, follower: Follower) => void;
	onSelectFixture: (fixture: Fixture) => void;
	onSelectCharacteristic: (characteristic: Characteristic) => void;
	onSelectFeature: (feature: Feature) => void;
	onSelectAbility: (ability: Ability) => void;
	onShowState: (type: HeroModalType) => void;
	onShowReference: (page: RulesPage) => void;
	// Saves the hero, when something about them is changed here on the sheet (their Stamina, a resource, a condition)
	onChange: (hero: Hero) => void;
	onAddSquad: (hero: Hero, monster: Monster, count: number) => void;
	onRemoveSquad: (hero: Hero, slotID: string) => void;
	onAddMonsterToSquad: (hero: Hero, slotID: string) => void;
	onRemoveMonsterFromSquad: (hero: Hero, slotID: string, monsterID: string) => void;
	onSelectControlledMonster: (hero: Hero, monster: Monster) => void;
	onSelectControlledSquad: (hero: Hero, slot: EncounterSlot) => void;
	onSetControlledMonsterDefeated: (hero: Hero, monster: Monster, value: boolean) => void;
	onSetControlledMonsterHidden: (hero: Hero, monster: Monster, value: boolean) => void;
}

export const HeroPanel = (props: Props) => {
	const hero = props.hero;
	// A light crosses the sheet when the hero goes up a level, once nothing is covering it
	const levelUps = useLevelUps(useHeldValue(hero));
	const [ levelUpsLit, setLevelUpsLit ] = useState<number>(0);
	// What the sheet itself changes: the store is told, as it may make what's been paid impossible to take back
	const changeHero = (changed: Hero) => {
		HeroSheetStore.changedBySheet(hero, changed);
		props.onChange(changed);
	};

	// What's opened from the sheet but drawn elsewhere (an ability's card) gets the hero as they are now from here, and changes them as the sheet does
	useEffect(() => {
		HeroSheetStore.setSheet(hero, props.onChange);
	});
	const heroID = hero.id;
	useEffect(() => {
		return () => HeroSheetStore.clearSheet(heroID);
	}, [ heroID ]);

	// What changes during a fight (vitals, resources, conditions) is a sidebar on the right if there's room beside the tabs;
	// otherwise it's a bar along the bottom that opens a drawer
	const isDocked = useIsDocked();
	// Who the hero is (name, numbers, details) is a sidebar on the left if there's room for that too; otherwise it's a header across the top, and the details are a tab
	// 1670px is where three columns of abilities (at their usual width) still fit between two rails: any narrower and the left rail would cost a column
	const isWide = useMediaQuery('(min-width: 1670px)') && isDocked;
	const [ showDrawer, setShowDrawer ] = useState<boolean>(false);
	const showNowDrawer = !isDocked && showDrawer;

	// The sheet can be dragged down by its handle: far enough or fast enough and it's put away, otherwise it springs back.
	// While it's dragged it follows the pointer directly, with no transition, and what's behind it shows through more the further it goes
	const sheetRef = useRef<HTMLDivElement>(null);
	const backdropRef = useRef<HTMLDivElement>(null);
	const sheetDrag = useRef<{ startY: number, lastY: number, lastTime: number, speed: number, moved: boolean } | null>(null);

	const setSheetOffset = (offset: number | null) => {
		const sheet = sheetRef.current;
		const backdrop = backdropRef.current;
		if (!sheet || !backdrop) {
			return;
		}

		if (offset === null) {
			sheet.style.transform = '';
			sheet.style.transition = '';
			backdrop.style.opacity = '';
			backdrop.style.transition = '';
		} else {
			sheet.style.transform = `translateY(${offset}px)`;
			sheet.style.transition = 'none';
			backdrop.style.opacity = `${Math.max(1 - (offset / Math.max(sheet.offsetHeight, 1)), 0)}`;
			backdrop.style.transition = 'none';
		}
	};

	const onSheetDragStart = (e: React.PointerEvent<HTMLButtonElement>) => {
		e.currentTarget.setPointerCapture(e.pointerId);
		sheetDrag.current = { startY: e.clientY, lastY: e.clientY, lastTime: e.timeStamp, speed: 0, moved: false };
	};

	const onSheetDragMove = (e: React.PointerEvent<HTMLButtonElement>) => {
		const drag = sheetDrag.current;
		if (!drag) {
			return;
		}

		const offset = Math.max(e.clientY - drag.startY, 0);
		if (offset > 5) {
			drag.moved = true;
		}
		if (e.timeStamp > drag.lastTime) {
			drag.speed = (e.clientY - drag.lastY) / (e.timeStamp - drag.lastTime);
		}
		drag.lastY = e.clientY;
		drag.lastTime = e.timeStamp;

		if (drag.moved) {
			setSheetOffset(offset);
		}
	};

	const onSheetDragEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
		const drag = sheetDrag.current;
		if (!drag) {
			return;
		}

		const offset = Math.max(e.clientY - drag.startY, 0);
		const height = sheetRef.current ? sheetRef.current.offsetHeight : 0;
		// The sheet goes on from where it was let go, to closed or back to open, as its styles say
		setSheetOffset(null);
		if (drag.moved && ((offset > Math.min(height / 4, 140)) || (drag.speed > 0.5))) {
			setShowDrawer(false);
		}
	};

	// A tap on the handle closes the sheet; the end of a drag isn't a tap
	const onSheetHandleClick = () => {
		const moved = sheetDrag.current ? sheetDrag.current.moved : false;
		sheetDrag.current = null;
		if (!moved) {
			setShowDrawer(false);
		}
	};

	// Escape puts the sheet away, as it would a dialog
	useEffect(() => {
		if (!showNowDrawer) {
			return;
		}

		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				setShowDrawer(false);
			}
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [ showNowDrawer ]);
	// In the sidebar on the right the vitals scroll away with everything under them. As each one's number goes out of sight (Stamina, then Recoveries, then each heroic resource), it joins a one-line summary at the top
	const vitalsRef = useRef<HTMLDivElement>(null);
	const railRef = useRef<HTMLDivElement | null>(null);
	const summaryRef = useRef<HTMLDivElement>(null);
	const [ vitalsGone, setVitalsGone ] = useState<string[]>([]);
	const vitalsCollapsed = vitalsGone.length > 0;
	// The sidebar is only there while there's room for it, and what has gone out of sight is only worked out when it's scrolled.
	// So when one goes, what had gone out of sight in it is forgotten: the next starts at its top, with all of the vitals showing
	const setRailElement = useCallback((element: HTMLDivElement | null) => {
		railRef.current = element;
		setVitalsGone(gone => gone.length > 0 ? [] : gone);
	}, []);
	const onScrollRail = () => {
		if (railRef.current && vitalsRef.current) {
			// A number is out of sight once the heading it's in has gone off the top, or under the summary if that's there.
			// Whether the summary is there depends on the first of them (Stamina) alone, which is judged against the top: otherwise the summary would hide Stamina, and so keep itself there
			const top = railRef.current.getBoundingClientRect().top;
			const summaryHeight = summaryRef.current?.offsetHeight ?? 0;
			// Stamina and Recoveries are the gauge's two headings, in that order; each heroic resource is marked with its own ID
			const headings: { key: string, element: Element | null | undefined }[] = [
				...[ ...vitalsRef.current.querySelectorAll('.health-gauge .gauge-summary') ].slice(0, 2).map((element, n) => ({ key: n === 0 ? 'stamina' : 'recoveries', element: element })),
				...[ ...vitalsRef.current.querySelectorAll<HTMLElement>('.gauge-resource[data-vital]') ].map(element => ({ key: element.dataset.vital as string, element: element.firstElementChild }))
			];
			const isGone = (element: Element | null | undefined, covered: number) => !!element && (element.getBoundingClientRect().bottom <= top + covered);
			const firstGone = (headings.length > 0) && isGone(headings[0].element, 0);
			const gone = headings
				.filter((h, n) => n === 0 ? firstGone : isGone(h.element, firstGone ? summaryHeight : 0))
				.map(h => h.key);
			if (gone.join() !== vitalsGone.join()) {
				setVitalsGone(gone);
			}
		}
	};

	// The row of ability filters is used only where it fits: that depends on how many filters there are and how wide the tab is, not on the window
	const filterObserver = useRef<ResizeObserver | null>(null);
	const [ filterWidth, setFilterWidth ] = useState<number>(0);
	const setFilterElement = useCallback((element: HTMLDivElement | null) => {
		filterObserver.current?.disconnect();
		filterObserver.current = null;
		if (element) {
			setFilterWidth(element.clientWidth);
			filterObserver.current = new ResizeObserver(entries => setFilterWidth(entries[0].contentRect.width));
			filterObserver.current.observe(element);
		}
	}, []);

	const [ tab, setTab ] = useState<string>('Abilities');
	const [ abilityFilter, setAbilityFilter ] = useState<string>('Usable Now');

	// With no room for a sidebar, the sheet is one page that scrolls: who the hero is goes up out of the way, and the tabs stay at the top.
	// When what's under the tabs changes (another tab, another filter), it's shown from its start, not from however far down the last lot had been scrolled
	const bodyRef = useRef<HTMLDivElement>(null);
	const columnRef = useRef<HTMLDivElement>(null);
	const showFromStart = () => {
		const body = bodyRef.current;
		const column = columnRef.current;
		if (body && column && !isDocked) {
			const above = body.getBoundingClientRect().top - column.getBoundingClientRect().top;
			if (above > 0) {
				body.scrollTop -= above;
			}
		}
	};
	const changeTab = (value: string) => {
		setTab(value);
		showFromStart();
	};
	const changeAbilityFilter = (value: string) => {
		setAbilityFilter(value);
		showFromStart();
	};

	const getTabs = () => {
		const tabs: string[] = [ 'Abilities', 'Features' ];
		const retinue = HeroLogic.getCompanions(hero).length + HeroLogic.getFollowers(hero).length + HeroLogic.getRetainers(hero).length + HeroLogic.getSummons(hero).length + HeroLogic.getFixtures(hero).length;
		if (retinue > 0) {
			tabs.push('Retinue');
		}

		return tabs;
	};

	const getAbilitiesContent = () => {
		type AbilityInfo = { ability: Ability, source: string, level: number | undefined };

		// The hero's own abilities; the standard abilities (which every hero has) are kept apart
		const abilities: AbilityInfo[] = HeroLogic.getAbilities(hero, props.sourcebooks, []);
		const standard: AbilityInfo[] = HeroLogic.getAbilities(hero, props.sourcebooks, AbilityData.standardAbilities.map(a => a.id)).filter(a => a.source === 'Standard');
		const freeStrikes: AbilityInfo[] = [
			{ ability: HeroLogic.applyAbilityCustomization(hero, AbilityData.freeStrikeMelee), source: 'Standard', level: undefined },
			{ ability: HeroLogic.applyAbilityCustomization(hero, AbilityData.freeStrikeRanged), source: 'Standard', level: undefined }
		];

		const groups: { filter: string, abilities: AbilityInfo[] }[] = [
			{ filter: 'Main', abilities: abilities.filter(a => a.ability.type.usage === AbilityUsage.MainAction) },
			{ filter: 'Maneuver', abilities: abilities.filter(a => a.ability.type.usage === AbilityUsage.Maneuver) },
			{ filter: 'Move', abilities: abilities.filter(a => a.ability.type.usage === AbilityUsage.Move) },
			{ filter: 'Triggered', abilities: abilities.filter(a => a.ability.type.usage === AbilityUsage.Trigger) },
			{ filter: 'Other', abilities: abilities.filter(a => (a.ability.type.usage === AbilityUsage.Other) || (a.ability.type.usage === AbilityUsage.NoAction)) }
		];

		const filters = [
			'Usable Now',
			...groups.filter(g => g.abilities.length > 0).map(g => g.filter),
			'Free Strikes',
			'Standard'
		];
		// A filter for a type the hero has no abilities of (any more) isn't offered
		const filter = filters.includes(abilityFilter) ? abilityFilter : 'Usable Now';

		const getAbilities = () => {
			const own = groups.flatMap(g => g.abilities);

			switch (filter) {
				case 'Usable Now':
					// These already have the hero's customizations
					return own.filter(a => PlayerRollLogic.canAffordAbility(a.ability, hero, true));
				case 'Free Strikes':
					return [ ...freeStrikes, ...abilities.filter(a => a.ability.type.freeStrike) ];
				case 'Standard':
					return standard;
			}

			return groups.filter(g => g.filter === filter).flatMap(g => g.abilities);
		};

		return (
			<>
				<div className='ability-filter' ref={setFilterElement}>
					{
						// Each filter in the row is as wide as its own label needs (and no wider than that until they all fit), which comes to about this much
						filterWidth < filters.reduce((sum, f) => sum + (f.length * 7.6) + 26, 0) ?
							<Select
								style={{ width: '100%' }}
								options={filters.map(f => ({ value: f, label: f }))}
								optionRender={o => <div className='ds-text'>{o.label}</div>}
								value={filter}
								onChange={changeAbilityFilter}
							/>
							:
							<Segmented
								name='abilityfilter'
								block={true}
								options={filters.map(f => ({ value: f, label: f }))}
								value={filter}
								onChange={changeAbilityFilter}
							/>
					}
				</div>
				<AbilitiesPanel
					abilities={getAbilities()}
					hero={hero}
					listKey={filter}
					onSelectAbility={props.onSelectAbility}
				/>
			</>
		);
	};

	// Who the hero is: the choices made in building them, and what those add up to
	const getDetails = (mode: 'list' | 'strip') => {
		return (
			<DetailsPanel
				hero={hero}
				sourcebooks={props.sourcebooks}
				mode={mode}
				onSelectAncestry={props.onSelectAncestry}
				onSelectCulture={props.onSelectCulture}
				onSelectCareer={props.onSelectCareer}
				onSelectClass={props.onSelectClass}
				onSelectComplication={props.onSelectComplication}
				onSelectDomain={props.onSelectDomain}
				onSelectKit={props.onSelectKit}
				onSelectTitle={props.onSelectTitle}
				onShowState={props.onShowState}
				onShowReference={props.onShowReference}
			/>
		);
	};

	const getContent = (tab: string) => {
		switch (tab) {
			case 'Features':
				return (
					<FeaturesPanel
						hero={hero}
						sourcebooks={props.sourcebooks}
						onSelectFeature={props.onSelectFeature}
					/>
				);
			case 'Abilities':
				return getAbilitiesContent();
			case 'Retinue':
				return (
					<RetinuePanel
						hero={hero}
						sourcebooks={props.sourcebooks}
						onSelectMonster={props.onSelectMonster}
						onSelectFollower={props.onSelectFollower}
						onSelectFixture={props.onSelectFixture}
					/>
				);
		}

		return null;
	};

	const getSidebar = () => {
		return (
			<SidebarPanel
				hero={hero}
				sourcebooks={props.sourcebooks}
				onChange={changeHero}
				onShowState={props.onShowState}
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
	};

	const getIdentity = (mode: 'rail' | 'stack') => {
		return (
			<HeroHeaderPanel
				hero={hero}
				mode={mode}
				part='identity'
				details={mode === 'stack' ? getDetails('strip') : undefined}
				onSelectCharacteristic={props.onSelectCharacteristic}
				onShowState={props.onShowState}
			/>
		);
	};

	// The whole of the vitals (in the sidebar on the right, or the sheet that stands in for it), or a line of them: the bar along the bottom that opens that sheet, or the summary at the top of the sidebar once the whole has scrolled away
	const getVitals = (form: 'sidebar' | 'summary' | 'bar' | 'drawer') => {
		const getToggle = () => {
			switch (form) {
				case 'bar':
					return () => setShowDrawer(!showNowDrawer);
				case 'summary':
					// Back to the whole of them
					return () => railRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
			}

			return undefined;
		};

		return (
			<HeroHeaderPanel
				hero={hero}
				mode={form === 'bar' ? 'stack' : 'rail'}
				part='vitals'
				compactVitals={form === 'summary'}
				summaryOf={form === 'summary' ? vitalsGone : undefined}
				// The bar is one line, so that the sheet above it has the screen: what earns each resource is on the sheet it opens
				noGains={(form === 'summary') || (form === 'bar')}
				onChange={(form === 'sidebar') || (form === 'drawer') ? changeHero : undefined}
				expanded={form === 'bar' ? showNowDrawer : undefined}
				onToggle={getToggle()}
				onSelectCharacteristic={props.onSelectCharacteristic}
				onShowState={props.onShowState}
			/>
		);
	};

	// A tab that's no longer there (the window was widened, or the retinue was lost) gives way to the first
	const tabs = getTabs();
	const currentTab = tabs.includes(tab) ? tab : tabs[0];

	return (
		<div className='hero-panel' id={SheetFormatter.getPageId('hero', hero.id)}>
			{levelUps > levelUpsLit ? <div key={levelUps} className='level-up-light' aria-hidden={true} onAnimationEnd={() => setLevelUpsLit(levelUps)} /> : null}
			<div className='hero-main'>
				{/* Beside a sidebar, each part of the sheet scrolls for itself; with none, the whole of it is one page */}
				<div className={isDocked ? 'hero-body' : 'hero-body one-page'} ref={bodyRef}>
					{!isWide ? getIdentity('stack') : null}
					<div className='hero-columns'>
						{
						// The name and numbers stay put; the details under them scroll
							isWide ?
								<div className='hero-rail'>
									{getIdentity('rail')}
									<div className='rail-scroll'>
										{getDetails('list')}
									</div>
								</div>
								: null
						}
						<div className='hero-center-column' ref={columnRef}>
							<div className='center-top'>
								<Tabs
									items={tabs.map(tab => ({ key: tab, label: tab }))}
									activeKey={currentTab}
									onChange={changeTab}
								/>
								<ToolbarPanel hero={hero} onShowState={props.onShowState} />
							</div>
							<div className='center-content'>
								{getContent(currentTab)}
							</div>
						</div>
						{
						// Vitals, resources and what's going on now scroll together; a summary of the vitals stays at the top once they've gone
							isDocked ?
								<div className='hero-rail'>
									<div className='rail-scroll' ref={setRailElement} onScroll={onScrollRail}>
										<div className={vitalsCollapsed ? 'rail-summary shown' : 'rail-summary'} aria-hidden={!vitalsCollapsed}>
											<div className='rail-summary-content' ref={summaryRef}>
												{getVitals('summary')}
											</div>
										</div>
										<div className='rail-vitals' ref={vitalsRef}>
											{getVitals('sidebar')}
										</div>
										{getSidebar()}
									</div>
								</div>
								: null
						}
					</div>
				</div>
				{
					// With no room for that sidebar, the same things are in a drawer that comes up over the tabs from the bar below
					// It's always there, so that it can slide in and out; while it's away nothing in it can be seen, reached or read out
					!isDocked ?
						<div className={showNowDrawer ? 'hero-drawer open' : 'hero-drawer'} aria-hidden={!showNowDrawer}>
							<div className='hero-drawer-backdrop' ref={backdropRef} onClick={() => setShowDrawer(false)} />
							<div className='hero-drawer-sheet' ref={sheetRef} role='dialog' aria-label='Vitals, resources and conditions'>
								<button
									type='button'
									className='hero-drawer-handle'
									aria-label='Close'
									title='Close'
									onPointerDown={onSheetDragStart}
									onPointerMove={onSheetDragMove}
									onPointerUp={onSheetDragEnd}
									onPointerCancel={() => {
										setSheetOffset(null);
										sheetDrag.current = null;
									}}
									onClick={onSheetHandleClick}
								/>
								<div className='hero-drawer-content'>
									{getVitals('drawer')}
									{getSidebar()}
								</div>
							</div>
						</div>
						: null
				}
			</div>
			{!isDocked ? <div className='hero-bar'>{getVitals('bar')}</div> : null}
		</div>
	);
};
