/**
 * The help screenshots for connected players (src/data/help/connected.ts), which need a director and players really connected.
 * Taken by `npm run live -- --screenshots`; the rest of the help's screenshots are taken by `npm run screenshots`.
 *
 * Each one is handed a fresh session, as a check is (see checks.mjs), and a shoot function: shoot(page, name, options),
 * where the options are those of a shot in scripts/screenshots/manifest.mjs (clip, clipPadding, clipAvoid, highlight, outputWidth),
 * plus keepAnimations, to catch something mid-animation (such as a ping).
 */

import {
	CAMPAIGN,
	COMPANION_MINI,
	KETH_MINI,
	MAP,
	answerPoll,
	answerRoll,
	askForRoll,
	askPoll,
	claimHero,
	closeDialog,
	heroButton,
	longPressMap,
	offerItems,
	openTurnScreen,
	sendChat,
	shareMap,
	startHeroTurn,
	tablePanel,
	takeItem,
	useAbility,
	waitForChat,
	waitForTable
} from './session.mjs';

// The chat column, on a shorter screen so it isn't mostly empty
const chat = { clip: '.session-join-chat', outputWidth: 500, viewport: { width: 1200, height: 640 } };
// A player's table column
const table = { clip: '.session-join-table', outputWidth: 400, viewport: { width: 1400, height: 720 } };

// Closes any notices at the top of a player's page (such as "Keth has been saved to your heroes")
const closeNotices = async page => {
	for (const close of await page.locator('.ant-alert .ant-alert-close-icon').all()) {
		await close.click();
	}
};

// Drawers are cropped to their content, clear of the app's header and footer, like the hero panel shots
const drawer = { clip: '.ant-drawer-open .ant-drawer-section', clipAvoid: [ '.app-header', '.app-footer' ], outputWidth: 500 };

const openMap = async director => {
	await director.locator('.session-page-content-selector').getByText(MAP, { exact: true }).click();
	await director.locator('.tactical-map-panel .map-mini-panel').first().waitFor();
};

/**
 * Speaks as a player's hero, in a language the other player's hero doesn't know (so it's garbled for them).
 */
const speakInLanguage = async (speaker, listener, text) => {
	const languages = async page => {
		await page.locator('.player-chat-voice').click();
		const options = await page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option').allInnerTexts();
		await page.keyboard.press('Escape');
		return options.map(o => o.split(' in ')[1]).filter(Boolean);
	};
	const theirs = await languages(listener);
	const ours = await languages(speaker);
	const language = ours.find(l => !theirs.includes(l)) ?? ours[ours.length - 1];
	await speaker.locator('.player-chat-voice').click();
	await speaker.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option', { hasText: ` in ${language}` }).click();
	await sendChat(speaker, text);
};

export const shots = [
	{
		name: 'connected-players',
		run: async ({ director, players: { Ann, Bob } }, shoot) => {
			await shareMap(director, MAP);
			await claimHero(Ann, 'Keth');
			await claimHero(Bob, 'Lliarion');
			await openMap(director);
			await sendChat(director, 'The door groans open. Something moves in the dark.');
			await waitForChat(Ann, 'groans');
			await sendChat(Ann, 'Keth goes first.');
			await waitForChat(director, 'Keth goes first');
			await shoot(director, 'connected-players');
		}
	},
	{
		name: 'connected-campaigns',
		players: [],
		run: async ({ director }, shoot) => {
			await director.locator('.app-header').getByRole('button', { name: 'Campaigns' }).click();
			await director.locator('.ant-drawer-open').getByText(CAMPAIGN.name).first().click();
			await director.locator('.ant-drawer-open').getByText('Hero Level').first().waitFor();
			await shoot(director, 'connected-campaigns', drawer);
		}
	},
	{
		name: 'connected-hosting',
		run: async ({ director, players: { Ann, Bob } }, shoot) => {
			await claimHero(Ann, 'Keth');
			await claimHero(Bob, 'Lliarion');
			await director.locator('.app-header').getByRole('button', { name: /Hosting/ }).click();
			await director.locator('.hosting-modal').getByText('Playing Lliarion').waitFor();
			await shoot(director, 'connected-hosting', drawer);
		}
	},
	{
		name: 'connected-joining',
		run: async ({ players: { Ann, Bob } }, shoot) => {
			await claimHero(Bob, 'Lliarion');
			await claimHero(Ann, 'Keth');
			await heroButton(Ann).click();
			await Ann.locator('.ant-drawer-open').getByText('Played by Bob').waitFor();
			await shoot(Ann, 'connected-joining', drawer);
		}
	},
	{
		name: 'connected-chat',
		run: async ({ director, players: { Ann, Bob } }, shoot) => {
			await claimHero(Ann, 'Keth');
			await claimHero(Bob, 'Lliarion');
			await sendChat(director, 'You reach a fork in the tunnel.');
			await waitForChat(Bob, 'fork');
			await sendChat(Bob, 'Left looks drier.');
			await waitForChat(Ann, 'drier');
			await sendChat(Ann, 'Trust me on this one', 'Bob');
			await waitForChat(Bob, 'Trust me');
			// Bob's hero doesn't know the language, so he sees gibberish: wait for the fourth message, whatever it says
			await speakInLanguage(Ann, Bob, 'I smell goblins down the left.');
			await Bob.locator('.player-chat-entry-text').nth(3).waitFor({ timeout: 10000 });
			await shoot(Bob, 'connected-chat', chat);
		}
	},
	{
		name: 'connected-table',
		run: async ({ director, players: { Ann, Bob } }, shoot) => {
			await claimHero(Ann, 'Keth');
			await claimHero(Bob, 'Lliarion');
			await closeDialog(Ann);
			await closeDialog(Bob);
			// The party's hero tokens, a poll Ann has answered, and an offer Ann has taken from
			await tablePanel(director).locator('.hero-token-pool button[title^="Refresh"]').click();
			await offerItems(director, 'In the chest', [ { name: 'Healing Potion', count: 3 } ], { heroes: [ 'Keth', 'Lliarion' ] });
			await askPoll(director, 'Which way do you go?', [ 'Left', 'Right' ], { heroes: [ 'Keth', 'Lliarion' ] });
			await waitForTable(Ann, 'Which way');
			await answerPoll(Ann, 'Left');
			await waitForTable(Ann, 'In the chest');
			await takeItem(Ann, 'Healing Potion');
			await waitForTable(Bob, 'Keth');
			await tablePanel(Bob).locator('.hero-token-pool-number', { hasText: /^3$/ }).waitFor({ timeout: 10000 });
			await Bob.waitForTimeout(1000);
			await closeNotices(Bob);
			await shoot(Bob, 'connected-table', table);
		}
	},
	{
		name: 'connected-rolls',
		run: async ({ director, players: { Ann, Bob } }, shoot) => {
			await claimHero(Ann, 'Keth');
			await claimHero(Bob, 'Lliarion');
			await askForRoll(director, { characteristics: [ 'Agility', 'Intuition' ], rollState: 'Edge', heroes: [ 'Keth', 'Lliarion' ] });
			await waitForTable(Ann, 'Power roll');
			await answerRoll(Ann);
			// Ann has rolled; the request waits on Bob
			await Bob.locator('.table-panel .player-chat-card .player-chat-roll-result').first().waitFor({ timeout: 15000 });
			await closeNotices(Bob);
			await shoot(Bob, 'connected-rolls', { ...table, viewport: { width: 1400, height: 480 } });
		}
	},
	{
		name: 'connected-abilities',
		run: async ({ director, players: { Ann, Bob } }, shoot) => {
			await shareMap(director, MAP);
			await claimHero(Ann, 'Keth');
			await claimHero(Bob, 'Lliarion');
			await closeDialog(Ann);
			await Ann.locator(`.session-join-content [data-mini-id="${COMPANION_MINI}"]`).waitFor({ timeout: 15000 });
			await useAbility(Ann, 'Brutal Slam', [ COMPANION_MINI ]);
			await Bob.locator('.player-chat-panel .player-chat-ability').first().waitFor({ timeout: 15000 });
			await closeNotices(Bob);
			await shoot(Bob, 'connected-abilities', chat);
		}
	},
	{
		name: 'connected-initiative',
		run: async ({ director, players: { Ann, Bob } }, shoot) => {
			await claimHero(Ann, 'Keth');
			await claimHero(Bob, 'Lliarion');
			await closeDialog(Ann);
			const turns = await openTurnScreen(director, 'Keth');
			await turns.getByRole('button', { name: 'Ask the players to roll' }).click();
			await Ann.locator('.table-panel .player-chat-initiative').getByRole('button', { name: 'Roll' }).click();
			await Bob.locator('.player-chat-panel .player-chat-initiative[data-rolled]').waitFor({ timeout: 15000 });
			await closeNotices(Bob);
			await shoot(Bob, 'connected-initiative', chat);
		}
	},
	{
		name: 'connected-turns',
		run: async ({ director, players: { Ann } }, shoot) => {
			await shareMap(director, MAP);
			await claimHero(Ann, 'Keth');
			await closeDialog(Ann);
			await startHeroTurn(director, 'Keth');
			await Ann.locator('.session-join-turn-bar').waitFor({ timeout: 15000 });
			await Ann.locator('.session-join-content .map-mini-panel').first().waitFor({ timeout: 15000 });
			await closeNotices(Ann);
			await shoot(Ann, 'connected-turns', { clip: '.session-join-main', outputWidth: 700, viewport: { width: 1200, height: 640 } });
		}
	},
	{
		name: 'connected-outcomes',
		run: async ({ director, players: { Ann } }, shoot) => {
			await shareMap(director, MAP);
			await claimHero(Ann, 'Keth');
			await closeDialog(Ann);
			await Ann.locator(`.session-join-content [data-mini-id="${COMPANION_MINI}"]`).waitFor({ timeout: 15000 });
			await useAbility(Ann, 'Brutal Slam', [ COMPANION_MINI ]);
			await director.locator('.table-panel .player-chat-outcome button').first().waitFor({ timeout: 15000 });
			// The director's table, above the chat
			await shoot(director, 'connected-outcomes', { clip: '.session-director-page-chat', outputWidth: 500, viewport: { width: 1400, height: 820 } });
		}
	},
	{
		name: 'connected-map',
		run: async ({ director, players: { Ann, Bob } }, shoot) => {
			await shareMap(director, MAP);
			await claimHero(Ann, 'Keth');
			await claimHero(Bob, 'Lliarion');
			await Ann.locator('.session-join-content .map-mini-panel.movable').first().waitFor({ timeout: 15000 });
			await closeDialog(Ann);
			await closeNotices(Ann);
			// Bob points at a square near Keth
			const kethOnBobsMap = Bob.locator(`.session-join-content [data-mini-id="${KETH_MINI}"]`);
			await kethOnBobsMap.waitFor();
			await Bob.waitForTimeout(1000);
			await longPressMap(Bob, { mini: kethOnBobsMap, dx: 2, dy: 1 });
			await Ann.locator('.map-ping').waitFor({ timeout: 10000 });
			// Partway through the first pulse, so the ring and its label both show
			await Ann.waitForTimeout(400);
			await shoot(Ann, 'connected-map', { keepAnimations: true });
		}
	}
];
