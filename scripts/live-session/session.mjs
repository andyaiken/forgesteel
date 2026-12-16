/**
 * Sets up a live connected-players session to check by hand or by script: a director hosting a campaign,
 * and players joined to it, each in their own browser context (so each has its own storage, as separate devices would).
 *
 * The director's storage is seeded with the screenshot data (three heroes in a party, a session) and a campaign
 * for that party; players start with nothing. Everyone has the connected players feature flag.
 */

import { buildSeedState, writeSeedState } from '../screenshots/seed.mjs';

// The campaign the director hosts: the seeded heroes' folder
export const CAMPAIGN = {
	id: 'live-campaign',
	name: 'Live Campaign',
	party: 'Adventuring Party',
	sourcebookIDs: [ 'core', 'orden', 'beastheart', 'summoner' ],
	heroLevel: 1
};

// The seeded heroes, by name
export const HEROES = [ 'Keth', 'Lliarion', 'The Earth Cries The Skies Divide' ];

// Connecting goes through public signalling servers, so give it a while
const CONNECT_MS = 30000;

const enableFeatureFlag = async page => {
	await page.evaluate(async () => {
		const { FeatureFlags } = await import('/src/utils/feature-flags.ts');
		FeatureFlags.add(FeatureFlags.connectedPlayers.code);
	});
};

/**
 * Opens a page in a fresh browser context: a separate device, as far as the app is concerned.
 */
const openDevice = async (browser, baseUrl, label, options) => {
	// Screenshots are taken at twice the size, then shrunk, as the help's other screenshots are
	const context = await browser.newContext({ viewport: { width: 1200, height: 900 }, colorScheme: 'light', deviceScaleFactor: options.screenshots ? 2 : 1 });
	if (options.relayOnly) {
		await context.addInitScript(() => localStorage.setItem('forgesteel-relay-only', 'true'));
	}
	const page = await context.newPage();
	page.label = label;
	if (options.verbose) {
		page.on('console', message => {
			// One of the public signalling servers being down is normal; the others carry on
			if ((message.type() === 'error') && !message.text().startsWith('WebSocket connection')) {
				console.log(`  [${label}] ${message.text()}`);
			}
		});
	}
	await page.goto(baseUrl, { waitUntil: 'networkidle' });
	return page;
};

/**
 * Closes the open dialog (a drawer); its Close button only shows on narrow screens, so this uses Escape.
 */
export const closeDialog = async page => {
	await page.keyboard.press('Escape');
	await page.locator('.ant-drawer-open').waitFor({ state: 'detached', timeout: 5000 }).catch(() => null);
};

/**
 * Clicks a button by its text (a real click, which antd buttons need), within a part of the page.
 */
export const clickButton = async (scope, text) => {
	// By its text rather than its accessible name, which includes any icon's name
	await scope.locator('button', { hasText: new RegExp(`^\\s*${text}\\s*$`) }).first().click();
};

/**
 * The director: seeded, hosting the campaign. Returns the director's page and the join code.
 */
export const startDirector = async (browser, baseUrl, options = {}) => {
	const page = await openDevice(browser, baseUrl, 'director', options);
	const state = await buildSeedState({ evaluate: (fn, arg) => page.evaluate(fn, arg) });
	state.storage['forgesteel-session'].campaigns = [ CAMPAIGN ];
	// Keth's mini on the session's map, on its first floor tile; linked to the encounter Keth is in, so it shows his token
	const keth = state.storage['forgesteel-heroes'].find(h => h.name === 'Keth');
	const encounter = state.storage['forgesteel-session'].encounters.find(e => e.heroes.some(h => h.id === keth.id));
	const map = state.storage['forgesteel-session'].tacticalMaps[0];
	const tile = map.items.find(i => i.type === 'tile');
	map.items.push({
		id: KETH_MINI,
		type: 'mini',
		notes: '',
		position: { x: tile.position.x, y: tile.position.y, z: 0 },
		dimensions: { width: 1, height: 1, depth: 1 },
		content: { type: 'hero', encounterID: encounter ? encounter.id : '', id: keth.id }
	});
	// And a companion Keth controls in that encounter (a copy of one of its monsters), with its mini beside his
	if (encounter) {
		// Keth starts with some of his heroic resource, to pay for abilities
		const setResource = o => {
			if (o && (typeof o === 'object')) {
				if ((o.type === 'Heroic Resource') && o.data && (o.data.type === 'heroic')) {
					o.data.value = KETH_RESOURCE;
				}
				Object.values(o).forEach(setResource);
			}
		};
		setResource(encounter.heroes.find(h => h.id === keth.id));
		const monster = encounter.groups.flatMap(g => g.slots).flatMap(s => s.monsters)[0];
		const companion = { ...JSON.parse(JSON.stringify(monster)), id: COMPANION, name: 'Wolf' };
		encounter.heroes.find(h => h.id === keth.id).state.controlledSlots = [
			{ ...JSON.parse(JSON.stringify(encounter.groups[0].slots[0])), id: 'live-companion-slot', monsters: [ companion ] }
		];
		map.items.push({
			id: COMPANION_MINI,
			type: 'mini',
			notes: '',
			position: { x: tile.position.x + 1, y: tile.position.y, z: 0 },
			dimensions: { width: 1, height: 1, depth: 1 },
			content: { type: 'monster', encounterID: encounter.id, id: COMPANION }
		});
	}
	await writeSeedState(page, state.storage);
	await enableFeatureFlag(page);

	await page.goto(`${baseUrl}#/session/director`);
	await page.reload({ waitUntil: 'networkidle' });
	const code = await startHosting(page);
	return { page, code };
};

/**
 * Starts hosting from the director's page (the campaign is chosen by default); returns the join code.
 */
export const startHosting = async page => {
	await page.locator('.app-header').getByRole('button', { name: 'Hosting' }).click();
	await clickButton(page.locator('.hosting-modal'), 'Start hosting');
	const code = (await page.locator('.connected-players-code').innerText()).trim();
	await closeDialog(page);
	return code;
};

/**
 * Runs something in the director's hosting dialog, then closes it.
 */
export const inHostingDialog = async (page, action) => {
	await page.locator('.app-header').getByRole('button', { name: /Hosting/ }).click();
	const modal = page.locator('.hosting-modal');
	await modal.waitFor();
	const result = await action(modal);
	await closeDialog(page);
	return result;
};

export const stopHosting = page => inHostingDialog(page, modal => clickButton(modal, 'Stop hosting'));

// The map in the seeded session, and Keth's mini on it
export const MAP = 'The Sunken Vault';
export const KETH_MINI = 'live-mini-keth';
// How much heroic resource Keth has in the seeded encounter
export const KETH_RESOURCE = 9;
// Keth's companion in the seeded encounter, and its mini
export const COMPANION = 'live-companion';
export const COMPANION_MINI = 'live-mini-companion';

/**
 * Where a mini is in the director's saved session.
 */
export const getSavedMiniPosition = (page, miniID) => page.evaluate(async miniID => {
	const lf = (await import('/node_modules/.vite/deps/localforage.js')).default;
	const session = await lf.getItem('forgesteel-session');
	const mini = session.tacticalMaps.flatMap(tm => tm.items).find(i => i.id === miniID);
	return mini ? { x: mini.position.x, y: mini.position.y } : null;
}, miniID);

/**
 * Long-presses a map to ping it: in the middle, or (with near) a number of squares from a mini.
 */
export const longPressMap = async (page, near = null) => {
	await page.locator('.ant-drawer-mask').waitFor({ state: 'detached' });
	if (near) {
		const box = await near.mini.boundingBox();
		await page.mouse.move(box.x + ((near.dx + 0.5) * box.width), box.y + ((near.dy + 0.5) * box.height));
	} else {
		const box = await page.locator('.tactical-map-panel .grid').first().boundingBox();
		await page.mouse.move(box.x + (box.width / 2), box.y + (box.height / 2));
	}
	await page.mouse.down();
	await page.waitForTimeout(800);
	await page.mouse.up();
};

/**
 * Drags a mini on a player's map by a number of squares.
 */
export const dragMini = async (page, mini, dx, dy) => {
	// Wait for any drawer to finish closing over the map, and for the map to finish fitting itself to the screen
	await page.locator('.ant-drawer-mask').waitFor({ state: 'detached' });
	let box = null;
	await waitUntil(async () => {
		const previous = box;
		box = await mini.boundingBox();
		return previous && box && (JSON.stringify(previous) === JSON.stringify(box));
	}, 'the mini to stay still');
	const x = box.x + (box.width / 2);
	const y = box.y + (box.height / 2);
	// A small creature's mini is drawn smaller than its square, so the square's size comes from its layout instead
	const square = await mini.evaluate(e => parseFloat(e.style.width));
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + (dx * square / 2), y + (dy * square / 2), { steps: 4 });
	await page.mouse.move(x + (dx * square), y + (dy * square), { steps: 4 });
	await page.mouse.up();
};

/**
 * The director shares a tactical map (or, with null, stops sharing).
 */
export const shareMap = async (page, mapName) => {
	await page.locator('.app-header').getByRole('button', { name: 'Sharing' }).click();
	const modal = page.locator('.sharing-modal');
	await modal.waitFor();
	if (mapName) {
		await modal.getByText(mapName, { exact: true }).locator('..').locator('.ant-switch').click();
	} else {
		for (const on of await modal.locator('.ant-switch-checked').all()) {
			await on.click();
		}
	}
	await closeDialog(page);
};

/**
 * A player: a fresh device that joins with the code, under this name, and waits until it's connected.
 * Options: beforeJoin(page), run just before joining; expect, the status to wait for instead of 'Connected'.
 */
export const joinPlayer = async (browser, baseUrl, code, name, options = {}) => {
	const page = await openDevice(browser, baseUrl, name, options);
	await enableFeatureFlag(page);
	await page.evaluate(n => localStorage.setItem('forgesteel-player-name', n), name);
	await page.goto(`${baseUrl}#/session/join/${code}`);
	await page.reload({ waitUntil: 'networkidle' });
	if (options.beforeJoin) {
		await options.beforeJoin(page);
	}
	await clickButton(page.locator('.session-join-form'), 'Join');
	await waitForStatus(page, options.expect ?? 'Connected');
	return page;
};

/**
 * The player's connection status, as the footer shows it.
 */
export const getStatus = page => page.locator('.player-connection-status').innerText();

export const waitForStatus = async (page, text, timeout = CONNECT_MS) => {
	await page.locator('.player-connection-status', { hasText: text }).waitFor({ timeout: timeout });
};

/**
 * A player claims one of the campaign's heroes, and waits until they're playing it.
 */
/**
 * The player's hero button in the header (labelled with the hero being played, or 'Choose a hero').
 * Its icon is the player's colour once they have one, and a person until then.
 */
export const heroButton = page => page.locator('.app-header button:has(.anticon-user, .group-color-dot)');

export const claimHero = async (page, heroName) => {
	await heroButton(page).click();
	// The chooser closes itself once the claim is made
	await page.locator('.choose-hero-row', { hasText: heroName }).first().getByRole('button', { name: 'Play' }).click();
	await page.locator('.app-footer').getByRole('button', { name: heroName }).waitFor({ timeout: CONNECT_MS });
};

/**
 * The chat panel: the director's page or a player's.
 */
const chatPanel = page => page.locator('.player-chat-panel').first();

/**
 * Sends a chat message, to everyone or to one recipient (by the name shown in the "To" list).
 */
export const sendChat = async (page, text, to = null) => {
	const panel = chatPanel(page);
	if (to) {
		await panel.locator('.player-chat-to').click();
		await page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option', { hasText: `To ${to}` }).click();
	}
	await panel.getByPlaceholder('Message').fill(text);
	await panel.getByPlaceholder('Message').press('Enter');
};

/**
 * The chat as this page shows it: each message's text, and each roll or request card's text.
 */
export const getChat = async page => {
	return chatPanel(page).locator('.player-chat-entry-text, .player-chat-card').evaluateAll(elements => elements.map(e => e.innerText.replace(/\s*\n\s*/g, ' | ')));
};

export const waitForChat = async (page, text, timeout = 10000) => {
	await chatPanel(page).locator('.player-chat-entry-text, .player-chat-card', { hasText: text }).first().waitFor({ timeout: timeout });
};

/**
 * The table panel: the director's (in the sidebar) or a player's (beside the map, while anything is on it).
 */
export const tablePanel = page => page.locator('.table-panel').first();

/**
 * The cards on the table, as this page shows them.
 */
export const getTable = async page => {
	return page.locator('.table-panel .player-chat-card').evaluateAll(elements => elements.map(e => e.innerText.replace(/\s*\n\s*/g, ' | ')));
};

export const waitForTable = async (page, text, timeout = 10000) => {
	await tablePanel(page).locator('.player-chat-card', { hasText: text }).first().waitFor({ timeout: timeout });
};

/**
 * The button beside the chat's send button to make a roll.
 */
const openChatRoll = async page => {
	await chatPanel(page).getByRole('button', { name: 'Roll', exact: true }).last().click();
};

/**
 * The director puts something on the table, from the menu beside its header.
 */
const openTableAction = async (page, item) => {
	await tablePanel(page).locator('.table-panel-add').click();
	await page.locator('.table-panel-add-menu:not(.ant-dropdown-hidden)').getByRole('menuitem', { name: item, exact: true }).click();
};

/**
 * Opens the roll dialog from the chat panel (or, to ask for one, from the table).
 */
const openRoll = async (page, item = null) => {
	if (item) {
		await openTableAction(page, item);
	} else {
		await openChatRoll(page);
	}
	const modal = page.locator('.ant-drawer-open .player-roll-modal');
	await modal.waitFor();
	return modal;
};

// Choose which heroes (by name) something on the table is for; all the party, without a list
const pickHeroes = async (modal, selector, heroes) => {
	if (!heroes) {
		return;
	}
	const labels = modal.locator(`${selector} label`);
	for (const label of await labels.all()) {
		const checked = await label.locator('input').isChecked();
		const text = await label.innerText();
		const wanted = heroes.some(h => text.trim() === h);
		if (checked !== wanted) {
			await label.click();
		}
	}
};

/**
 * The director asks heroes (by name; all the party, without a list) for a power roll, with these characteristics and edges or banes.
 */
export const askForRoll = async (page, { characteristics = [], rollState = 'Standard', heroes = null } = {}) => {
	const modal = await openRoll(page, 'Ask for a Roll');
	for (const ch of characteristics) {
		await modal.locator('.player-roll-characteristics').getByText(ch, { exact: true }).click();
	}
	await modal.locator('.ant-segmented-item', { hasText: new RegExp(`^${rollState}$`) }).click();
	await pickHeroes(modal, '.player-roll-players', heroes);
	await modal.getByRole('button', { name: /^Ask for/ }).click();
};

/**
 * A player answers the director's request for a roll, from its card on the table;
 * optionally choosing a characteristic (when there's a choice) and changing the edges or banes.
 */
export const answerRoll = async (page, { characteristic = null, rollState = null } = {}) => {
	await tablePanel(page).locator('.player-chat-card').getByRole('button', { name: 'Roll', exact: true }).first().click();
	const modal = page.locator('.ant-drawer-open .player-roll-modal');
	await modal.waitFor();
	if (characteristic) {
		await modal.locator('.ant-segmented-item', { hasText: new RegExp(`^${characteristic}`) }).click();
	}
	if (rollState) {
		await modal.locator('.ant-segmented-item', { hasText: new RegExp(`^${rollState}$`) }).click();
	}
	await modal.getByRole('button', { name: /^Roll/ }).click();
};

/**
 * The director asks heroes (by name; all the party, without a list) a question, with these answers to choose from.
 */
export const askPoll = async (page, question, options, { anonymous = false, heroes = null } = {}) => {
	await openTableAction(page, 'Ask a Question');
	const modal = page.locator('.ant-drawer-open .player-poll-modal');
	await modal.waitFor();
	await modal.getByPlaceholder('Question').fill(question);
	for (let n = 0; n < options.length; n++) {
		if (n >= 2) {
			await modal.getByRole('button', { name: 'Add an Answer' }).click();
		}
		await modal.getByPlaceholder(`Answer ${n + 1}`).fill(options[n]);
	}
	if (anonymous) {
		await modal.getByText(/^Anonymous/).click();
	}
	await pickHeroes(modal, '.player-poll-players', heroes);
	await modal.getByRole('button', { name: 'Ask', exact: true }).click();
};

/**
 * A player chooses one of a poll's answers, on its card on the table.
 */
export const answerPoll = async (page, option) => {
	await tablePanel(page).locator('.player-chat-poll-option', { hasText: option }).getByRole('button', { name: 'Choose' }).click();
};

/**
 * The director offers items (each { name, count }, found by searching the item list) to heroes (by name; all the party, without a list), with a note.
 */
export const offerItems = async (page, note, items, { heroes = null } = {}) => {
	await openTableAction(page, 'Offer Items');
	const modal = page.locator('.ant-drawer-open .player-item-offer-modal');
	await modal.waitFor();
	await modal.getByPlaceholder(/^Note/).fill(note);
	for (const { name, count } of items) {
		await modal.getByRole('button', { name: 'Add an Item' }).click();
		const picker = page.locator('.ant-drawer-open .item-select-modal');
		await picker.waitFor();
		const search = page.locator('.ant-drawer-open').last().getByPlaceholder('Search');
		await search.fill(name);
		// The search applies once the box loses focus
		await search.press('Tab');
		const row = picker.locator('.ant-collapse-item', { hasText: name }).first();
		await waitUntil(async () => (await picker.locator('.ant-collapse-item').count()) <= 5, 'the item list to be searched');
		await row.locator('button[title="Select"]').click();
		await picker.waitFor({ state: 'detached' });
		const lot = modal.locator('.player-item-offer-lot', { hasText: name });
		for (let n = 1; n < count; n++) {
			await lot.locator('.number-spin .spin-button').last().click();
		}
	}
	await pickHeroes(modal, '.player-item-offer-players', heroes);
	await modal.getByRole('button', { name: 'Offer', exact: true }).click();
};

/**
 * A player takes one of an item (by name) from an offer on the table.
 */
export const takeItem = async (page, name) => {
	const button = tablePanel(page).locator('.player-chat-offer .ant-collapse-item', { hasText: name }).first().getByRole('button', { name: 'Take', exact: true });
	// While a take is on its way the button is disabled, so this waits for the last one to land
	await button.click();
};

/**
 * The names of the items in a hero's inventory, as this device has saved them.
 */
export const getSavedInventory = (page, heroName) => page.evaluate(async name => {
	const lf = (await import('/node_modules/.vite/deps/localforage.js')).default;
	const heroes = (await lf.getItem('forgesteel-heroes')) ?? [];
	return heroes.find(h => h.name === name)?.state.inventory.map(i => i.name) ?? null;
}, heroName);

/**
 * Makes a roll nobody asked for: plain dice.
 */
export const rollDice = async page => {
	const modal = await openRoll(page);
	await modal.locator('.ant-segmented-item', { hasText: /^Dice$/ }).click();
	await modal.getByRole('button', { name: /^Roll/ }).click();
};

/**
 * The heroes this device has saved (name, and whether each is active).
 */
/**
 * On the Table screen, a player picks one of their hero's abilities (by name), clicks these minis (by ID) as its targets, and uses it.
 */
export const useAbility = async (page, abilityName, targetMiniIDs = []) => {
	await page.locator('.app-header').getByRole('button', { name: 'Abilities' }).click();
	const list = page.locator('.ant-drawer-open .player-abilities-modal');
	await list.waitFor();
	await list.locator('.ability-pick-row', { hasText: abilityName }).first().click();
	const bar = page.locator('.ability-use-bar');
	await bar.waitFor();
	// Wait for the list to close, so it doesn't catch the clicks meant for the map
	await page.locator('.ant-drawer-mask').waitFor({ state: 'detached' }).catch(() => {});
	for (const id of targetMiniIDs) {
		const mini = page.locator(`.session-join-content [data-mini-id="${id}"]`);
		await mini.click();
		await page.locator(`.session-join-content [data-mini-id="${id}"].targeted`).waitFor();
	}
	await bar.getByRole('button', { name: /^Use/ }).click();
	await bar.waitFor({ state: 'detached' });
};

export const getSavedHeroes = async page => {
	return page.evaluate(async () => {
		const lf = (await import('/node_modules/.vite/deps/localforage.js')).default;
		const heroes = (await lf.getItem('forgesteel-heroes')) ?? [];
		return heroes.map(h => ({ id: h.id, name: h.name, isActive: h.isActive, folder: h.folder }));
	});
};

/**
 * Changes a hero saved on this device, as if it had been edited in another tab, then lets the page notice.
 */
export const editSavedHero = async (page, heroName, change) => {
	await page.evaluate(async ({ heroName, change }) => {
		const lf = (await import('/node_modules/.vite/deps/localforage.js')).default;
		const heroes = await lf.getItem('forgesteel-heroes');
		Object.assign(heroes.find(h => h.name === heroName), change);
		await lf.setItem('forgesteel-heroes', heroes);
		window.dispatchEvent(new Event('focus'));
	}, { heroName, change });
};

/**
 * Waits until a condition holds, checking every half second.
 */
export const waitUntil = async (check, description, timeout = 15000) => {
	const end = Date.now() + timeout;
	let last = null;
	while (Date.now() < end) {
		try {
			last = await check();
			if (last) {
				return last;
			}
		} catch (error) {
			last = error.message;
		}
		await new Promise(resolve => setTimeout(resolve, 500));
	}
	throw new Error(`Timed out waiting for ${description}${last ? ` (last: ${JSON.stringify(last)})` : ''}`);
};

/**
 * The director opens the turn screen of the encounter a hero is in; returns it.
 */
export const openTurnScreen = async (director, heroName) => {
	const encounterName = await director.evaluate(async name => {
		const lf = (await import('/node_modules/.vite/deps/localforage.js')).default;
		const session = await lf.getItem('forgesteel-session');
		return session.encounters.find(e => e.heroes.some(h => h.name === name)).name;
	}, heroName);
	await director.locator('.session-page-content-selector').getByText(encounterName, { exact: true }).click();
	await director.locator('.initiative-button').click();
	const turns = director.locator('.ant-drawer-open');
	await turns.waitFor();
	return turns;
};

/**
 * The initiative set for the encounter a hero is in, in the director's saved session.
 */
export const getSavedInitiative = (director, heroName) => director.evaluate(async name => {
	const lf = (await import('/node_modules/.vite/deps/localforage.js')).default;
	const session = await lf.getItem('forgesteel-session');
	return session.encounters.find(e => e.heroes.some(h => h.name === name)).initiative ?? null;
}, heroName);

/**
 * The director starts a hero's turn in the encounter they're in, from the encounter's turn screen (heroes going first, if no one's chosen yet).
 */
export const startHeroTurn = async (director, heroName) => {
	const turns = await openTurnScreen(director, heroName);
	const heroesFirst = turns.getByRole('button', { name: 'Heroes', exact: true });
	if (await heroesFirst.isVisible()) {
		await heroesFirst.click();
	}
	await turns.locator('.selectable-panel', { hasText: heroName }).first().click();
	await turns.waitFor({ state: 'detached' }).catch(() => {});
};

/**
 * How a hero stands in the encounter they're in, in the director's saved session: 'ready', 'current' or 'finished'.
 */
export const getSavedTurnState = (director, heroName) => director.evaluate(async name => {
	const lf = (await import('/node_modules/.vite/deps/localforage.js')).default;
	const session = await lf.getItem('forgesteel-session');
	return session.encounters.flatMap(e => e.heroes).find(h => h.name === name).state.encounterState;
}, heroName);
