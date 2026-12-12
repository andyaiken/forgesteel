/**
 * The live checks. Each one is handed a fresh session: { director, players: { Ann, Bob }, code, browser, baseUrl, options },
 * with every player connected but playing no hero yet. Add any extra pages it opens to session.extra, so they're closed afterwards.
 */

import {
	COMPANION_MINI,
	KETH_MINI,
	MAP,
	answerRoll,
	askForRoll,
	claimHero,
	clickButton,
	dragMini,
	editSavedHero,
	getChat,
	getSavedHeroes,
	getSavedMiniPosition,
	getStatus,
	inHostingDialog,
	joinPlayer,
	longPressMap,
	rollDice,
	sendChat,
	shareMap,
	stopHosting,
	waitForChat,
	waitForStatus,
	waitUntil
} from './session.mjs';
import assert from 'node:assert/strict';

const hostingText = page => inHostingDialog(page, modal => modal.innerText());

export const checks = [
	{
		name: 'join',
		description: 'Players join, and the director sees them',
		run: async ({ director }) => {
			const text = await hostingText(director);
			assert.match(text, /Ann/);
			assert.match(text, /Bob/);
		}
	},
	{
		name: 'share-map',
		description: 'A map the director shares is shown to every player; stopping shows nothing',
		run: async ({ director, players: { Ann, Bob } }) => {
			for (const player of [ Ann, Bob ]) {
				await player.locator('.session-join-content', { hasText: 'not currently sharing a map' }).waitFor();
			}
			await shareMap(director, MAP);
			for (const player of [ Ann, Bob ]) {
				await player.locator('.session-join-content .tactical-map-panel').waitFor({ timeout: 15000 });
			}
			await shareMap(director, null);
			await Ann.locator('.session-join-content', { hasText: 'not currently sharing a map' }).waitFor({ timeout: 15000 });
		}
	},
	{
		name: 'move-mini',
		description: 'A player can drag their own hero\'s mini on the shared map; everyone sees it move; other players can\'t move it',
		run: async ({ director, players: { Ann, Bob } }) => {
			await shareMap(director, MAP);
			await claimHero(Ann, 'Keth');
			const start = await getSavedMiniPosition(director, KETH_MINI);

			// The director has the map open too
			await director.locator('.session-page-content-selector').getByText(MAP, { exact: true }).click();
			const directorsMini = director.locator(`.tactical-map-panel [data-mini-id="${KETH_MINI}"]`);
			await directorsMini.waitFor();
			const directorsBefore = await directorsMini.evaluate(e => e.style.left);

			// Bob isn't playing Keth, so it isn't his to move
			const bobsMini = Bob.locator(`.session-join-content [data-mini-id="${KETH_MINI}"]`);
			await bobsMini.waitFor({ timeout: 15000 });
			if (await Bob.locator('.map-mini-panel.movable').count() > 0) {
				throw new Error('Bob can move a mini that isn\'t his');
			}

			const annsMini = Ann.locator(`.session-join-content .map-mini-panel.movable[data-mini-id="${KETH_MINI}"]`);
			await annsMini.waitFor({ timeout: 15000 });
			await dragMini(Ann, annsMini, 2, 1);
			await waitUntil(async () => {
				const now = await getSavedMiniPosition(director, KETH_MINI);
				return (now.x === start.x + 2) && (now.y === start.y + 1);
			}, 'the director\'s map to have Keth two squares right and one down');

			// Everyone sees the new position: Bob's copy of the mini moves too
			const annLeft = await annsMini.evaluate(e => e.style.left);
			await waitUntil(async () => (await bobsMini.evaluate(e => e.style.left)) === annLeft, 'Bob\'s map to match Ann\'s');

			// The director's open map takes the move in, without being reopened
			await waitUntil(async () => (await directorsMini.evaluate(e => e.style.left)) !== directorsBefore, 'the director\'s open map to show Keth moved');
		}
	},
	{
		name: 'move-companion',
		description: 'A player can drag the mini of a companion their hero controls in the encounter; other players can\'t',
		run: async ({ director, players: { Ann, Bob } }) => {
			await shareMap(director, MAP);
			await claimHero(Ann, 'Keth');
			await claimHero(Bob, 'Lliarion');
			const start = await getSavedMiniPosition(director, COMPANION_MINI);

			// Ann can move Keth and his companion; Bob can move neither
			await waitUntil(async () => (await Ann.locator('.session-join-content .map-mini-panel.movable').count()) === 2, 'Ann to be able to move Keth and his companion');
			assert.equal(await Bob.locator('.map-mini-panel.movable').count(), 0, 'Bob can move a mini that isn\'t his');

			const companion = Ann.locator(`.session-join-content [data-mini-id="${COMPANION_MINI}"]`);
			await dragMini(Ann, companion, 1, 2);
			await waitUntil(async () => {
				const now = await getSavedMiniPosition(director, COMPANION_MINI);
				return (now.x === start.x + 1) && (now.y === start.y + 2);
			}, 'the director\'s map to have the companion moved');
		}
	},
	{
		name: 'ping',
		description: 'A long press on the shared map pings it for everyone, labelled with the hero; it fades after a few seconds',
		run: async ({ director, players: { Ann, Bob } }) => {
			await shareMap(director, MAP);
			await claimHero(Ann, 'Keth');
			await director.locator('.session-page-content-selector').getByText(MAP, { exact: true }).click();
			await Ann.locator('.session-join-content .tactical-map-panel').waitFor({ timeout: 15000 });

			// A quick click isn't a ping
			const grid = Ann.locator('.tactical-map-panel .grid');
			await grid.click({ position: { x: 20, y: 20 } });
			await Ann.waitForTimeout(1000);
			if (await Bob.locator('.map-ping').count() > 0) {
				throw new Error('A click sent a ping');
			}

			await longPressMap(Ann);
			for (const page of [ Ann, Bob, director ]) {
				await page.locator('.map-ping', { hasText: 'Keth' }).waitFor({ timeout: 10000 });
			}
			await Bob.locator('.map-ping').waitFor({ state: 'detached', timeout: 10000 });
		}
	},
	{
		name: 'claim',
		description: 'A claimed hero is saved to the player\'s device, and is the only active one',
		run: async ({ director, players: { Ann, Bob } }) => {
			await claimHero(Ann, 'Keth');
			await Ann.locator('.ant-alert', { hasText: 'Keth has been saved to your heroes.' }).waitFor();
			assert.deepEqual((await getSavedHeroes(Ann)).map(h => h.name), [ 'Keth' ]);

			await waitUntil(async () => {
				const heroes = await getSavedHeroes(director);
				return heroes.every(h => h.isActive === (h.name === 'Keth'));
			}, 'only Keth to be active');

			// Bob sees that Ann has Keth
			await Bob.locator('.app-header button:has(.anticon-user)').click();
			await Bob.locator('.choose-hero-row', { hasText: 'Played by Ann' }).waitFor();
		}
	},
	{
		name: 'switch-hero',
		description: 'Switching to another hero moves which one is active',
		run: async ({ director, players: { Ann } }) => {
			await claimHero(Ann, 'Keth');
			await claimHero(Ann, 'Lliarion');
			await waitUntil(async () => {
				const heroes = await getSavedHeroes(director);
				return heroes.every(h => h.isActive === (h.name === 'Lliarion'));
			}, 'only Lliarion to be active');
		}
	},
	{
		name: 'chat',
		description: 'Messages reach everyone, or only who they\'re for',
		run: async ({ director, players: { Ann, Bob } }) => {
			await sendChat(director, 'Hello, everyone');
			await waitForChat(Ann, 'Hello, everyone');
			await waitForChat(Bob, 'Hello, everyone');

			await sendChat(director, 'Psst, Ann', 'Ann');
			await waitForChat(Ann, 'Psst, Ann');

			await sendChat(Ann, 'Psst, Bob', 'Bob');
			await waitForChat(Bob, 'Psst, Bob');

			// Give anything misdirected time to arrive
			await new Promise(resolve => setTimeout(resolve, 2000));
			assert.ok(!(await getChat(Bob)).includes('Psst, Ann'), 'Bob saw a message for Ann');
			assert.ok(!(await getChat(director)).includes('Psst, Bob'), 'The director saw a message between players');
		}
	},
	{
		name: 'group-roll',
		description: 'A roll asked of the group is one card, filled in as each player answers',
		run: async ({ director, players: { Ann, Bob } }) => {
			await claimHero(Ann, 'Keth');
			await askForRoll(director, { characteristics: [ 'Reason', 'Intuition' ], rollState: 'Edge' });
			await waitForChat(Ann, 'Power roll + Reason or Intuition (edge)');
			await waitForChat(Bob, 'Power roll + Reason or Intuition (edge)');

			// Ann takes Keth's best characteristic, and the edge; Bob (with no hero) takes Reason, and no edge
			await answerRoll(Ann);
			await answerRoll(Bob, { characteristic: 'Reason', rollState: 'Standard' });

			const card = await waitUntil(async () => {
				const cards = (await getChat(director)).filter(c => c.includes('asked for a roll'));
				return (cards.length === 1) && !cards[0].includes('Waiting') ? cards[0] : null;
			}, 'both answers on the director\'s card');
			assert.match(card, /Keth \(Ann\).*Intuition.*Edge/);
			assert.match(card, /Bob.*\+ Reason/);
			assert.equal((await getChat(Ann)).filter(c => c.includes('asked for a roll')).length, 1);
		}
	},
	{
		name: 'player-roll',
		description: 'A roll nobody asked for reaches everyone',
		run: async ({ director, players: { Ann, Bob } }) => {
			await rollDice(Bob);
			await waitForChat(director, 'Bob rolled');
			await waitForChat(Ann, 'Bob rolled');
		}
	},
	{
		name: 'hero-sync',
		description: 'A change to the player\'s own copy of their hero reaches the director, and nothing bounces back',
		run: async ({ director, players: { Ann } }) => {
			await claimHero(Ann, 'Keth');
			await Ann.locator('.ant-alert', { hasText: 'Keth has been saved to your heroes.' }).waitFor();
			// Let the app finish saving before changing what it saved, as an edit in another tab would come later
			await new Promise(resolve => setTimeout(resolve, 2000));
			await editSavedHero(Ann, 'Keth', { name: 'Keth the Bold' });
			await waitUntil(async () => (await getSavedHeroes(Ann))[0]?.name === 'Keth the Bold', 'Ann\'s change to stick', 3000);
			await waitUntil(async () => (await getSavedHeroes(director)).some(h => h.name === 'Keth the Bold'), 'the director to have the change');

			await new Promise(resolve => setTimeout(resolve, 5000));
			assert.equal(await Ann.locator('.ant-alert', { hasText: 'was changed on your director\'s device and on yours' }).count(), 0, 'Ann was warned of a conflict');
			assert.equal((await getSavedHeroes(Ann))[0].name, 'Keth the Bold');
		}
	},
	{
		name: 'remove',
		description: 'A removed player is told, and can\'t come back',
		run: async ({ director, players: { Bob } }) => {
			await inHostingDialog(director, async modal => {
				await modal.locator('.connected-player', { hasText: 'Bob' }).getByRole('button', { name: 'Remove' }).click();
			});
			await waitForStatus(Bob, 'removed you');

			await clickButton(Bob.locator('.app-header'), 'Back');
			await clickButton(Bob.locator('.session-join-form'), 'Join');
			await waitForStatus(Bob, 'removed you');
			assert.doesNotMatch(await hostingText(director), /Bob/);
		}
	},
	{
		name: 'director-reload',
		description: 'Hosting resumes when the director\'s tab reloads, and players reconnect by themselves',
		players: [ 'Ann' ],
		run: async ({ director, players: { Ann } }) => {
			await claimHero(Ann, 'Keth');
			await sendChat(director, 'Before the reload');
			await waitForChat(Ann, 'Before the reload');

			// The reloaded director knows no players until they say hello again, so seeing Ann means she has reconnected
			await director.reload({ waitUntil: 'networkidle' });
			await waitUntil(async () => /Ann[\s\S]*Playing Keth/.test(await hostingText(director)), 'Ann to reconnect, still playing Keth', 90000);
			await waitForStatus(Ann, 'Connected');
			await waitForChat(director, 'Before the reload');
		}
	},
	{
		name: 'stop-hosting',
		description: 'Players are told when hosting stops, and the director\'s hosting data is cleared',
		run: async ({ director, players: { Ann, Bob } }) => {
			await stopHosting(director);
			await waitForStatus(Ann, 'stopped hosting');
			await waitForStatus(Bob, 'stopped hosting');
			const keys = await director.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('forgesteel-hosting')));
			assert.deepEqual(keys, []);
		}
	},
	{
		name: 'version-mismatch',
		description: 'A player on another version is turned away, and told whose app to refresh',
		players: [],
		run: async session => {
			// Join as normal, but with the player's app claiming to be older
			const page = await joinPlayer(session.browser, session.baseUrl, session.code, 'Old', {
				...session.options,
				beforeJoin: p => p.evaluate(async () => {
					(await import('/src/logic/player-protocol-logic.ts')).PlayerProtocolLogic.VERSION = 0;
				}),
				expect: 'older than your director'
			});
			session.extra = [ page ];
			assert.match(await getStatus(page), /Refresh this page/);
		}
	}
];
