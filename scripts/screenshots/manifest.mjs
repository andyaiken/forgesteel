/**
 * The help screenshots to capture, one entry per file in src/assets/help.
 *
 * Each shot is named after the help topic it illustrates (see src/data/help). Help shots are
 * mostly the whole screen, so a reader can see where a feature lives, rather than a tight crop.
 *
 * Each shot supports:
 *   name          output filename, without the .png extension - the topic's ID
 *   route         hash route to open, or a function of the seeded state
 *   viewport      CSS pixel size the app is laid out at (default 1200x900)
 *   outputWidth   width of the saved image (default 900, the most the help page shows)
 *   localStorage  { key: value } to put in localStorage before the app boots, or a function of
 *                 the seeded state; values that aren't strings are JSON-encoded
 *   options       { key: value } to override in the seeded Options, for screens laid out by them
 *   prepare       async (page, settle) => {} - clicks, hovers, whatever gets the UI into shape
 *   highlight     selector(s) to draw the red callout box around
 *   clip          selector to crop to (default: the whole viewport)
 *   clipPadding   pixels of breathing room around the clip selector (default 0)
 *   clipAvoid     selectors that draw over the clip, and should be trimmed out of it
 *
 * Selectors go through Playwright's engine, so `:has-text(...)` works as well as plain CSS.
 *
 * Adding a shot: copy an entry, point it at a route, and run
 *   npm run screenshots -- --only <name>
 * to iterate on it without regenerating everything else.
 */

// The hero screen's side panels (Resources, Vitals, Inventory, ...) open in a drawer from a
// horizontal menu. The drawer covers the item that opened it, so there's nothing useful to
// call out - these shots crop to the drawer instead.
const heroPanelButton = name => `.hero-toolbar-panel .ant-menu-item:has-text("${name}")`;
const openHeroPanel = name => async page => page.locator(heroPanelButton(name)).click();
const heroPanelDrawer = '.ant-drawer-section';
// The app header and footer sit above the drawer, so crops have to dodge them
const appChrome = [ '.app-header', '.app-footer' ];
// Shorter than the default so the drawer shots don't trail off into empty panel
const heroPanelViewport = { width: 1200, height: 720 };

// The session screen keeps everything that's been started in one segmented strip
const selectSessionItem = name => async page => page.locator('.session-page-content-selector').getByText(name, { exact: true }).click();

// Maps open zoomed to fit, which in a screenshot-sized window is too small for the floor
// textures to be drawn (they need 16px squares), so zoom in with the + button in Map mode's Zoom popover
const zoomMapIn = steps => async (page, settle) => {
	await page.locator('.top-toolbar .ant-segmented-item', { hasText: /^Map$/ }).first().click();
	await settle();
	const zoomButton = page.locator('.top-toolbar').getByRole('button', { name: 'Zoom' });
	await zoomButton.click();
	await settle();
	const zoomIn = page.locator('.ant-popover:not(.ant-popover-hidden) .number-spin .spin-buttons').last().locator('.spin-button');
	for (let n = 0; n < steps; n++) {
		await zoomIn.click();
	}
	// Close the popover, so it isn't in the shot
	await zoomButton.click();
	await settle();
};

// Library element pages and the hero sheet share an icon-only view selector in the header,
// where the second option is always the printable Classic view
const viewSelector = '.app-header .ant-segmented';
const switchToClassic = async page => page.locator(`${viewSelector} .ant-segmented-item`).nth(1).click();

// Editors put the thing being edited on the left and a live preview on the right, with the
// section under construction picked from the left-hand tab strip
const editorTab = name => async page => page.locator('.ant-tabs-tab', { hasText: name }).first().click();

const footerButton = name => `.app-footer button:has-text("${name}")`;
const clickFooter = name => async page => page.locator(footerButton(name)).click();

// The hero's tool row is an antd Menu: whatever doesn't fit collapses into a '...' submenu at
// the end, so the item is clicked directly when it's showing, and through the submenu otherwise
const openHeroOverflow = name => async (page, settle) => {
	const item = page.locator(heroPanelButton(name));
	if (await item.isVisible()) {
		await item.click();
		return;
	}
	await page.locator('.hero-toolbar-panel .ant-menu-submenu:has(.anticon-ellipsis)').hover();
	await settle();
	await page.locator('.ant-menu-submenu-popup .ant-menu-item', { hasText: name }).click();
	// The submenu stays open for as long as the pointer is over it, and would be in the picture on top of the drawer
	await moveMouseAway(page);
	await page.locator('.ant-menu-submenu-popup:not(.ant-menu-submenu-hidden)').waitFor({ state: 'hidden' });
};

// The Library's Add button opens a popover of collapsed sections - premade examples, random
// generators - one of which has to be expanded before it shows anything
const openAddSection = title => async (page, settle) => {
	await page.getByRole('button', { name: 'Add' }).click();
	await settle();
	await page.locator('.ant-collapse-header', { hasText: title }).click();
};

const heroView = state => `/hero/view/${state.heroes.troubadour.id}`;
const heroEdit = page => state => `/hero/edit/${state.heroes.troubadour.id}/${page}`;
const heroFolder = state => `/hero/${encodeURIComponent(state.party)}`;

// Panels that open in a drawer are cropped to the drawer, and shown at its own width - the
// rest of the screen is dimmed behind it, and only makes the panel harder to read
const drawer = { viewport: heroPanelViewport, clip: heroPanelDrawer, clipAvoid: appChrome, outputWidth: 500 };

// Popovers and view selectors have tooltips that would otherwise be caught in the shot
const moveMouseAway = async page => page.mouse.move(0, 0);

const clickTab = name => async page => page.locator('.ant-segmented-item, .ant-tabs-tab', { hasText: name }).first().click();

const clickHeader = name => async page => page.locator('.app-header').getByRole('button', { name: name }).click();

// The monster builder opens on the group, so the monster has to be picked from the dropdown
// before its own tabs appear
const pickMonster = async (page, settle) => {
	await page.locator('.ant-select').first().click();
	await settle();
	await page.locator('.ant-select-item-option').nth(1).click();
	await settle();
};

export const shots = [
	// #region Getting Started

	{
		name: 'welcome',
		route: '/',
		// The recently viewed list only shows once something's been opened
		localStorage: state => ({
			'forgesteel-recent': [
				{ type: 'hero', id: state.heroes.troubadour.id },
				{ type: 'element', kind: 'kit', id: state.homebrew.kit },
				{ type: 'element', kind: 'ancestry', id: 'ancestry-dwarf' },
				{ type: 'element', kind: 'class', id: 'class-fury' }
			]
		})
	},
	{
		name: 'getting-around',
		route: heroFolder,
		highlight: [ '.navigation-buttons-panel', '.app-footer > .ant-space' ]
	},

	// #endregion

	// #region Building a Hero

	{
		name: 'builder-ancestry',
		route: heroEdit('ancestry')
	},
	{
		name: 'builder-culture',
		route: heroEdit('culture')
	},
	{
		name: 'builder-career',
		route: heroEdit('career')
	},
	{
		name: 'builder-class',
		route: heroEdit('class'),
		// The choices are folded away by level; open the first group, which runs well down the page
		viewport: { width: 1200, height: 1300 },
		prepare: async page => page.getByText('Class Choices', { exact: true }).click()
	},
	{
		name: 'builder-complication',
		route: heroEdit('complication')
	},
	{
		name: 'builder-selections',
		route: heroEdit('selections')
	},
	{
		name: 'builder-choices',
		route: heroEdit('selections'),
		// Advanced shows each skill and language feature as its own choice
		prepare: async page => page.locator('.ant-switch').last().click()
	},
	{
		name: 'hero-tutorial',
		...drawer,
		route: heroView,
		prepare: async (page, settle) => {
			await openHeroOverflow('Options')(page, settle);
			await settle();
			await page.locator('.hero-tutorial-panel .ant-switch').click();
		}
	},

	// #endregion

	// #region Playing a Hero

	{
		name: 'hero-list',
		route: heroFolder
	},
	{
		name: 'hero-create',
		route: heroFolder,
		prepare: clickHeader('Add')
	},
	{
		name: 'hero-builder',
		route: heroEdit('class')
	},
	{
		name: 'hero-sourcebooks',
		route: heroEdit('start')
	},
	{
		name: 'hero-details',
		route: heroEdit('details')
	},
	{
		name: 'hero-sheet',
		route: heroView,
		// The whole sheet, which needs a very wide window (1670px or more): who the hero is down the left, what's happening to them down the right.
		// Any narrower and the left-hand side becomes a header, which is what 'hero-abilities' shows
		viewport: { width: 1700, height: 1100 }
	},
	{
		name: 'hero-rolls',
		...drawer,
		route: heroView,
		// Each characteristic beside the hero's name is a button that opens its roll
		prepare: async page => page.locator('.hero-header-panel .header-group.characteristics button', { hasText: 'Might' }).first().click()
	},
	{
		name: 'hero-resources',
		...drawer,
		route: heroView,
		prepare: openHeroPanel('Resources')
	},
	{
		name: 'hero-vitals',
		...drawer,
		route: heroView,
		prepare: openHeroPanel('Vitals')
	},
	{
		name: 'hero-inventory',
		...drawer,
		route: heroView,
		prepare: openHeroPanel('Inventory')
	},
	{
		name: 'hero-projects',
		...drawer,
		route: heroView,
		prepare: openHeroPanel('Projects')
	},
	{
		name: 'hero-titles',
		...drawer,
		route: heroView,
		prepare: openHeroOverflow('Titles')
	},
	{
		name: 'hero-notes',
		...drawer,
		route: heroView,
		prepare: openHeroOverflow('Notes')
	},
	{
		name: 'hero-respite',
		...drawer,
		route: heroView,
		prepare: openHeroOverflow('Respite')
	},
	{
		name: 'hero-customize',
		...drawer,
		// The menu opens in a second drawer, on top of the first
		clip: '.ant-drawer-content-wrapper >> nth=-1',
		viewport: { width: 1200, height: 1000 },
		route: heroView,
		// The list of customizations is short; the menu of things to add is the useful part
		prepare: async (page, settle) => {
			await openHeroOverflow('Customize')(page, settle);
			await settle();
			await page.locator('.ant-drawer .header-text-panel button').first().click();
		}
	},
	{
		name: 'hero-options',
		...drawer,
		route: heroView,
		prepare: openHeroOverflow('Options')
	},
	{
		name: 'hero-retinue',
		route: heroView,
		// 'Retinue' is also a tab in the sidebar, so this is the one beside Abilities and Features
		prepare: async page => page.locator('.center-top .ant-tabs-tab:has-text("Retinue")').first().click()
	},
	{
		name: 'hero-classic',
		route: heroView,
		// The classic sheet is a fixed-width page, and needs the room
		viewport: { width: 1500, height: 1000 },
		prepare: async (page, settle) => {
			await switchToClassic(page);
			await settle();
			await moveMouseAway(page);
		},
		highlight: viewSelector
	},
	{
		name: 'hero-export',
		route: heroView,
		prepare: async (page, settle) => {
			await clickHeader('Export')(page);
			await settle();
			await moveMouseAway(page);
		}
	},
	{
		name: 'hero-features',
		route: heroView,
		prepare: async page => page.locator('.ant-tabs-tab:has-text("Features")').first().click()
	},
	{
		name: 'hero-abilities',
		route: heroView,
		prepare: async page => page.locator('.ant-tabs-tab:has-text("Abilities")').first().click()
	},
	{
		name: 'hero-followers',
		...drawer,
		route: heroView,
		prepare: async (page, settle) => {
			await openHeroPanel('Resources')(page);
			await settle();
			await page.locator('.ant-drawer button', { hasText: 'Add an artisan' }).scrollIntoViewIfNeeded();
		}
	},
	{
		name: 'hero-mobile',
		route: heroView,
		viewport: { width: 390, height: 844 },
		outputWidth: 390
	},
	{
		name: 'party',
		...drawer,
		route: heroFolder,
		prepare: clickHeader('Party')
	},

	// #endregion

	// #region Library

	{
		name: 'library',
		route: '/library/class/class-tactician'
	},
	{
		name: 'library-element',
		// A homebrew element, so the header has the full set of buttons
		route: state => `/library/kit/${state.homebrew.kit}`,
		highlight: '.app-header .right-section'
	},
	{
		name: 'monsters',
		route: '/library/monster-group',
		prepare: async (page, settle) => {
			await page.locator('.ant-segmented-item', { hasText: /^Monsters$/ }).first().click();
			await settle();
			await page.getByText('Angulotl Cleaver', { exact: true }).first().click();
		}
	},
	{
		name: 'sourcebooks',
		route: '/library/ancestry',
		options: {
			showOfficialSourcebooksToolbar: true,
			showThirdPartySourcebooksToolbar: true,
			showHomebrewSourcebooksToolbar: true
		},
		highlight: '.sourcebook-toolbar'
	},
	{
		name: 'share-codes',
		route: '/library/item/item-color-cloak-blue',
		prepare: clickHeader('Export'),
		highlight: 'button:has-text("Copy Share Code")'
	},

	{
		name: 'library-ancestries',
		route: '/library/ancestry/ancestry-dwarf',
		prepare: clickTab('Purchased')
	},
	{
		name: 'library-classes',
		route: '/library/class/class-fury',
		prepare: clickTab('Abilities')
	},
	{
		name: 'library-kits',
		route: '/library/kit/kit-mountain',
		prepare: clickTab('Stats')
	},
	{
		name: 'library-perks',
		route: '/library/title/title-ancient-loremaster'
	},
	{
		name: 'library-items',
		route: '/library/item/item-authoritys-end',
		prepare: clickTab('Crafting')
	},
	{
		name: 'library-terrain',
		route: '/library/terrain/terrain-angry-beehive'
	},
	{
		name: 'library-print',
		route: '/library/print/kit/core/kit-mountain'
	},

	// #endregion

	// #region Homebrew

	{
		name: 'homebrew-create',
		route: '/library/item/item-color-cloak-blue',
		prepare: clickHeader('Homebrew')
	},
	{
		name: 'homebrew-editor',
		route: state => `/library/edit/kit/${state.homebrew.id}/${state.homebrew.kit}`,
		prepare: editorTab('Damage')
	},
	{
		name: 'kit-tuning',
		route: state => `/library/edit/kit/${state.homebrew.id}/${state.homebrew.kit}`,
		prepare: editorTab('Tuning')
	},
	{
		name: 'monster-builder',
		route: state => `/library/edit/monster-group/${state.homebrew.id}/${state.homebrew.monsterGroup}/${state.homebrew.monster}`,
		prepare: async (page, settle) => {
			await pickMonster(page, settle);
			await editorTab('Stats')(page);
			await page.locator('.ant-tabs-tab', { hasText: 'Similar Monsters' }).click();
		}
	},
	{
		name: 'homebrew-sourcebook',
		...drawer,
		route: '/library/ancestry',
		options: {
			showHomebrewSourcebooksToolbar: true
		},
		prepare: async page => page.locator('.sourcebook-toolbar-sourcebook', { hasText: 'My Homebrew' }).click()
	},
	{
		name: 'homebrew-feature',
		route: state => `/library/edit/ancestry/${state.homebrew.id}/${state.homebrew.ancestry}`,
		prepare: async (page, settle) => {
			await editorTab('Signature Traits')(page);
			await settle();
			await page.locator('.ancestry-edit-panel .ant-collapse-header').first().click();
		}
	},
	{
		name: 'homebrew-ability',
		route: state => `/library/edit/kit/${state.homebrew.id}/${state.homebrew.kit}`,
		prepare: async (page, settle) => {
			await editorTab('Features')(page);
			await settle();
			await page.locator('.kit-edit-panel .ant-collapse-header').first().click();
			await settle();
			// The feature's Details tab holds the ability editor itself
			await page.locator('.kit-edit-panel .ant-tabs-tab', { hasText: 'Details' }).last().click();
			await settle();
			await page.locator('.kit-edit-panel .ant-collapse-header').last().click();
		}
	},
	{
		name: 'homebrew-ancestry',
		route: state => `/library/edit/ancestry/${state.homebrew.id}/${state.homebrew.ancestry}`,
		prepare: async (page, settle) => {
			await editorTab('Purchased Traits')(page);
			await settle();
			await editorTab('Cherry Pick')(page);
		}
	},
	{
		name: 'homebrew-class',
		route: state => `/library/edit/class/${state.homebrew.id}/${state.homebrew.class}`,
		prepare: editorTab('Details')
	},
	{
		name: 'homebrew-item',
		route: state => `/library/edit/item/${state.homebrew.id}/${state.homebrew.item}`,
		prepare: editorTab('Levels')
	},
	{
		name: 'homebrew-monster-group',
		route: state => `/library/edit/monster-group/${state.homebrew.id}/${state.homebrew.monsterGroup}`,
		prepare: editorTab('Malice')
	},
	{
		name: 'homebrew-terrain',
		route: state => `/library/edit/terrain/${state.homebrew.id}/${state.homebrew.terrain}`,
		prepare: editorTab('Stats')
	},
	{
		name: 'extensions',
		route: '/library/class/class-tactician',
		prepare: clickHeader('Homebrew'),
		highlight: 'button:has-text("Create Extension")'
	},

	// #endregion

	// #region Directors: Prep Time

	{
		name: 'encounters',
		route: state => `/library/encounter/${state.homebrew.encounter}`
	},
	{
		name: 'encounter-builder',
		route: state => `/library/edit/encounter/${state.homebrew.id}/${state.homebrew.encounter}`,
		prepare: editorTab('Monsters')
	},
	{
		name: 'encounter-difficulty',
		route: state => `/library/edit/encounter/${state.homebrew.id}/${state.homebrew.encounter}`,
		prepare: editorTab('Monsters'),
		highlight: '.encounter-difficulty-bar'
	},
	{
		name: 'encounter-groups',
		route: '/session/director',
		prepare: selectSessionItem('Goblin Ambush'),
		highlight: '.encounter-group >> nth=0'
	},
	{
		name: 'encounter-objectives',
		route: state => `/library/edit/encounter/${state.homebrew.id}/${state.homebrew.encounter}`,
		prepare: async (page, settle) => {
			await editorTab('Objective')(page);
			await settle();
			// Make the goblin underboss the designated foe, which makes the encounter a step easier
			const panel = page.locator('.encounter-objective-edit-panel');
			await panel.locator('.ant-select').first().click();
			await settle();
			await page.locator('.ant-select-dropdown:visible .ant-select-item-option', { hasText: 'Defeat a Specific Foe' }).click();
			await settle();
			await panel.locator('.ant-select').nth(1).click();
			await settle();
			await page.locator('.ant-select-dropdown:visible .ant-select-item-option', { hasText: 'Goblin Underboss' }).click();
			await settle();
			await page.keyboard.press('Escape');
			await settle();
			await moveMouseAway(page);
		},
		highlight: '.encounter-objective-edit-panel'
	},
	{
		name: 'encounter-random',
		route: '/library/encounter',
		prepare: openAddSection('Generate a random encounter')
	},
	{
		name: 'montages',
		route: state => `/library/edit/montage/${state.homebrew.id}/${state.homebrew.montage}`,
		prepare: editorTab('Sections')
	},
	{
		name: 'negotiations',
		route: state => `/library/edit/negotiation/${state.homebrew.id}/${state.homebrew.negotiation}`,
		prepare: editorTab('Motivations')
	},
	{
		name: 'maps',
		route: state => `/library/edit/tactical-map/${state.homebrew.id}/${state.homebrew.map}`,
		prepare: async (page, settle) => {
			await zoomMapIn(2)(page, settle);
			await moveMouseAway(page);
		}
	},
	{
		// A place selected, so its details (and links) show alongside the map
		name: 'region-maps',
		route: state => `/library/edit/region-map/${state.homebrew.id}/${state.homebrew.regionMap}`,
		prepare: async (page, settle) => {
			await page.locator('.region-map-pin', { hasText: 'Harrowgate' }).locator('.region-map-pin-marker').click();
			await settle();
			await moveMouseAway(page);
		}
	},
	{
		name: 'adventures',
		route: state => `/library/adventure/${state.homebrew.adventure}`
	},

	// #endregion

	// #region Directors: Game Time

	{
		name: 'session',
		route: '/session/director',
		prepare: async (page, settle) => {
			await selectSessionItem('Goblin Ambush')(page);
			await settle();
			await clickHeader('Start')(page);
		}
	},
	{
		name: 'run-encounter',
		route: '/session/director',
		prepare: selectSessionItem('Goblin Ambush')
	},
	{
		name: 'run-montage',
		route: '/session/director',
		prepare: selectSessionItem('Fight Fire')
	},
	{
		name: 'run-negotiation',
		route: '/session/director',
		prepare: selectSessionItem('Bandit Chief')
	},
	{
		name: 'run-turns',
		route: '/session/director',
		prepare: async (page, settle) => {
			await selectSessionItem('Goblin Ambush')(page);
			await settle();
			await page.getByText('Click here to set initiative').first().click();
		}
	},
	{
		name: 'run-combatant',
		route: '/session/director',
		prepare: async (page, settle) => {
			await selectSessionItem('Goblin Ambush')(page);
			await settle();
			await page.locator('.combatant-name', { hasText: 'Goblin Assassin 1' }).first().click();
		}
	},
	{
		name: 'run-minions',
		route: '/session/director',
		prepare: async (page, settle) => {
			await selectSessionItem('Goblin Ambush')(page);
			await settle();
			await page.locator('.encounter-group', { hasText: 'Minions' }).first().locator('.stamina-column').first().click();
		}
	},
	{
		name: 'run-malice',
		route: '/session/director',
		prepare: async (page, settle) => {
			await selectSessionItem('Goblin Ambush')(page);
			await settle();
			// The Malice tab only appears while a monster group is taking its turn
			await page.getByText('Click here to set initiative').first().click();
			await settle();
			await page.locator('.ant-drawer, .ant-modal').getByRole('button', { name: 'Monsters' }).click();
			await settle();
			// Choosing initiative leaves the panel open, ready to pick who goes first
			await page.locator('.ant-drawer, .ant-modal').getByText('Group 1', { exact: true }).first().click();
			await settle();
			if (await page.locator('.ant-drawer-mask').isVisible()) {
				await page.keyboard.press('Escape');
				await settle();
			}
			await page.getByRole('button', { name: 'Show Sidebar' }).click();
			await settle();
			await page.locator('.ant-tabs-tab', { hasText: 'Malice' }).last().click();
		}
	},
	{
		name: 'run-terrain',
		route: '/session/director',
		prepare: async (page, settle) => {
			await selectSessionItem('Goblin Ambush')(page);
			await settle();
			await page.locator('.ant-tabs-tab', { hasText: 'Terrain' }).first().click();
		}
	},
	{
		name: 'run-sidebar',
		route: '/session/director',
		prepare: async (page, settle) => {
			await selectSessionItem('Goblin Ambush')(page);
			await settle();
			await page.getByRole('button', { name: 'Show Sidebar' }).click();
			await settle();
			await page.locator('.ant-tabs-tab', { hasText: 'Reminders' }).last().click();
		}
	},
	{
		name: 'run-minis',
		route: '/session/director',
		prepare: async (page, settle) => {
			await selectSessionItem('Goblin Ambush')(page);
			await settle();
			await page.getByRole('button', { name: 'Minis' }).first().click();
		}
	},
	{
		name: 'counters',
		route: '/session/director',
		prepare: selectSessionItem('Reinforcements')
	},
	{
		name: 'run-map',
		route: '/session/director',
		prepare: async (page, settle) => {
			await selectSessionItem('The Sunken Vault')(page);
			await settle();
			await zoomMapIn(2)(page, settle);
			await page.locator('.ant-segmented-item', { hasText: /^Minis$/ }).first().click();
			await settle();
			await page.locator('.ant-segmented-item', { hasText: /^Add$/ }).first().click();
			await settle();
			await page.getByRole('button', { name: 'Scatter' }).click();
		}
	},
	{
		name: 'second-screen',
		...drawer,
		route: '/session/director',
		prepare: async (page, settle) => {
			await selectSessionItem('Goblin Ambush')(page);
			await settle();
			// What's shared is shown on a second screen, so open one alongside
			const secondScreen = await page.context().newPage();
			await secondScreen.goto(page.url().replace(/#.*$/, '#/session/second-screen'));
			// With one open and nothing shared, the Sharing button is in a warning that says so
			await page.locator('.session-page-content-selector .ant-alert').getByRole('button', { name: 'Sharing' }).click();
		}
	},

	// #endregion

	// #region Tools and Settings

	{
		name: 'reference',
		...drawer,
		route: heroView,
		prepare: async (page, settle) => {
			await clickFooter('Reference')(page);
			await settle();
			await page.locator('.ant-segmented-item', { hasText: 'Conditions' }).click();
		}
	},
	{
		name: 'settings',
		...drawer,
		route: heroView,
		prepare: async (page, settle) => {
			await clickFooter('Settings')(page);
			await settle();
			await page.locator('.ant-collapse-header', { hasText: 'Appearance' }).click();
		}
	},
	{
		name: 'backup',
		route: '/backup'
	},
	{
		name: 'clocktower',
		route: '/clocktower'
	},
	{
		name: 'about',
		...drawer,
		route: heroView,
		prepare: clickFooter('About')
	}

	// #endregion
];
