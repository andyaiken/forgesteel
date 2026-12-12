import { HeroSheetValue } from '@/enums/hero-sheet-value';
import { PanelWidth } from '@/enums/panel-width';
import { SheetPageSize } from '@/enums/sheet-page-size';

export interface Options {
	// App
	cookieConsent: boolean;
	showDataSource: boolean;
	show3DDice: boolean;
	// Hero
	shownStandardAbilities: string[];
	xpPerLevel: number;
	// Hero: Modern Sheet
	singlePage: boolean;
	showSkillsInGroups: boolean;
	compactView: boolean;
	abilityWidth: PanelWidth;
	// Hero: Classic Sheet
	includePlayState: boolean;
	hiddenHeroSheetValues: HeroSheetValue[];
	classicSheetPageSize: SheetPageSize;
	colorSheet: boolean;
	colorScheme: 'community' | 'classic';
	showPowerRollCalculation: boolean;
	sheetTextColor: 'light' | 'default' | 'dark';
	featuresInclude: 'minimal' | 'no-basic' | 'all';
	pageOrientation: 'portrait' | 'landscape';
	debugClassicSheet: boolean;
	// Monster Builder
	similarLevel: boolean;
	similarRole: boolean;
	similarOrganization: boolean;
	similarSize: boolean;
	// Encounter
	party: string;
	// Encounter: Running
	showDefeatedCombatants: boolean;
	// Encounter / Montage Difficulty
	heroParty: string;
	heroCount: number;
	heroLevel: number;
	heroVictories: number;
	// Library
	showLibrarySidebar: boolean;
	showOfficialSourcebooksToolbar: boolean;
	showThirdPartySourcebooksToolbar: boolean;
	showHomebrewSourcebooksToolbar: boolean;
	// Homebrewing
	showClipboardOptions: boolean;
}
