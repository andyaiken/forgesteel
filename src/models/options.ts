import { PanelWidth } from '@/enums/panel-width';
import { SheetPageSize } from '@/enums/sheet-page-size';

export interface Options {
	// App
	showDataSource: boolean;
	show3DDice: boolean;
	// What the 3D dice look like they're made of
	diceStyle: 'plastic' | 'metal' | 'stone' | 'marble' | 'gem' | 'glass' | 'pearl' | 'glitter' | 'iridescent' | 'velvet' | 'liquid';
	// The colour of the 3D dice, whatever they're made of, as hex
	diceColor: string;
	// The colour of the markings in dice that have them (marble's veins, say), as hex; null for shades of the dice's own colour
	diceMarkingsColor: string | null;
	// Whether the 3D dice can be heard
	diceSound: boolean;
	// How a signature ability's card is picked out from the rest
	signatureDisplay: 'none' | 'gold edge' | 'gilt' | 'foil';
	// How much moves when something changes: nothing, just what shows where things went, or that plus the flourishes
	motion: 'off' | 'subtle' | 'full';
	// Hero
	shownStandardAbilities: string[];
	xpPerLevel: number;
	// Hero: Modern Sheet
	abilityWidth: PanelWidth;
	// Hero: Classic Sheet
	includePlayState: boolean;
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
	// Tactical Maps: what to show between the selected mini and the square under the pointer
	mapDistance: 'none' | 'distance' | 'route';
	// Tactical Maps: faint dashed lines marking which squares a curved or slanted floor or wall takes in, for movement and line of effect
	mapGridHints: boolean;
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
