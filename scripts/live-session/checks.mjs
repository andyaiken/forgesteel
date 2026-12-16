/**
 * The live checks. Each one is handed a fresh session: { director, players: { Ann, Bob }, code, browser, baseUrl, options },
 * with every player connected but playing no hero yet. Add any extra pages it opens to session.extra, so they're closed afterwards.
 */

import {
	COMPANION,
	COMPANION_MINI,
	KETH_MINI,
	KETH_RESOURCE,
	MAP,
	answerPoll,
	answerRoll,
	askForRoll,
	askPoll,
	claimHero,
	clickButton,
	closeDialog,
	dragMini,
	editSavedHero,
	getChat,
	getSavedHeroes,
	getSavedInitiative,
	getSavedInventory,
	getSavedMiniPosition,
	getSavedTurnState,
	getStatus,
	getTable,
	heroButton,
	inHostingDialog,
	joinPlayer,
	longPressMap,
	offerItems,
	openTurnScreen,
	rollDice,
	sendChat,
	shareMap,
	startHeroTurn,
	stopHosting,
	tablePanel,
	takeItem,
	waitForChat,
	waitForTable,
	waitForStatus,
	useAbility,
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
			// With nothing shared, players see no map (the party, if there is one, or a note that nothing is shared)
			for (const player of [ Ann, Bob ]) {
				await player.locator('.session-join-content').waitFor();
				assert.equal(await player.locator('.session-join-content .tactical-map-panel').count(), 0, 'A player sees a map before one is shared');
			}
			await shareMap(director, MAP);
			for (const player of [ Ann, Bob ]) {
				await player.locator('.session-join-content .tactical-map-panel').waitFor({ timeout: 15000 });
			}
			await shareMap(director, null);
			await Ann.locator('.session-join-content .tactical-map-panel').waitFor({ state: 'detached', timeout: 15000 });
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
			await heroButton(Bob).click();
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
		description: 'A roll asked of some heroes is one card on the table, filled in as each answers; then the chat keeps it',
		run: async ({ director, players: { Ann, Bob } }) => {
			await claimHero(Ann, 'Keth');
			await claimHero(Bob, 'Lliarion');
			await closeDialog(Ann);
			await closeDialog(Bob);
			await askForRoll(director, { characteristics: [ 'Reason', 'Intuition' ], rollState: 'Edge', heroes: [ 'Keth', 'Lliarion' ] });
			await waitForTable(Ann, 'Power roll + Reason or Intuition (edge)');
			await waitForTable(Bob, 'Power roll + Reason or Intuition (edge)');
			// It's on the table, not in the chat (which only says it was asked for)
			assert.ok(!(await getChat(Ann)).some(c => c.includes('asked for a roll')), 'the request is in Ann\'s chat');

			// Ann takes Keth's best characteristic, and the edge; Bob takes Reason, and no edge
			await answerRoll(Ann);
			await answerRoll(Bob, { characteristic: 'Reason', rollState: 'Standard' });

			// Once both have rolled, it leaves the table, and the chat keeps how it went
			const card = await waitUntil(async () => (await getChat(director)).find(c => c.includes('asked for a roll')) ?? null, 'the request\'s record in the director\'s chat');
			assert.match(card, /Keth \(Ann\).*Intuition.*Edge/);
			assert.match(card, /Lliarion \(Bob\).*Reason/);
			await waitUntil(async () => (await getTable(Ann)).length === 0, 'the request to leave Ann\'s table');
			assert.equal((await getChat(Ann)).filter(c => c.includes('asked for a roll')).length, 1);
		}
	},
	{
		name: 'poll',
		description: 'A poll is one card on the table, answered once by each hero; an anonymous one shows only counts',
		run: async ({ director, players: { Ann, Bob } }) => {
			await claimHero(Ann, 'Keth');
			await claimHero(Bob, 'Lliarion');
			await closeDialog(Ann);
			await closeDialog(Bob);
			await askPoll(director, 'Left or right?', [ 'Left', 'Right', 'Back' ], { heroes: [ 'Keth', 'Lliarion' ] });
			await waitForTable(Ann, 'Left or right?');
			await waitForTable(Bob, 'Left or right?');
			await answerPoll(Ann, 'Right');
			await answerPoll(Bob, 'Back');
			const card = await waitUntil(async () => (await getChat(Ann)).find(c => c.includes('Left or right?') && c.includes('Ended')) ?? null, 'the ended poll in Ann\'s chat');
			assert.match(card, /Right \| 1 \| You/);
			assert.match(card, /Back \| 1 \| Lliarion \(Bob\)/);

			await askPoll(director, 'Comfortable?', [ 'Yes', 'No' ], { anonymous: true, heroes: [ 'Keth', 'Lliarion' ] });
			await waitForTable(Bob, 'Comfortable?');
			await answerPoll(Ann, 'No');
			await waitUntil(async () => (await getTable(Bob)).some(c => c.includes('Comfortable?') && c.includes('1 of 2 answered')), 'Bob sees one answer');
			const open = (await getTable(Bob)).find(c => c.includes('Comfortable?'));
			assert.ok(!open.includes('Keth'), 'Bob saw who answered an anonymous poll');
			await tablePanel(director).locator('.player-chat-poll', { hasText: 'Comfortable?' }).getByRole('button', { name: 'End Poll' }).click();
			const ended = await waitUntil(async () => (await getChat(Bob)).find(c => c.includes('Comfortable?') && c.includes('Ended')) ?? null, 'the anonymous poll ended');
			assert.match(ended, /No \| 1/);
			assert.ok(!ended.includes('Keth'), 'Bob saw who answered an anonymous poll');
		}
	},
	{
		name: 'offer-items',
		description: 'The director offers three healing potions; the heroes take them, and each lands in that hero\'s inventory',
		run: async ({ director, players: { Ann, Bob } }) => {
			await claimHero(Ann, 'Keth');
			await claimHero(Bob, 'Lliarion');
			await closeDialog(Ann);
			await closeDialog(Bob);
			await offerItems(director, 'In the chest', [ { name: 'Healing Potion', count: 3 } ], { heroes: [ 'Keth', 'Lliarion' ] });
			await waitForTable(Ann, 'In the chest');
			await waitForTable(Bob, 'In the chest');

			await takeItem(Ann, 'Healing Potion');
			await waitUntil(async () => (await getTable(Ann)).some(c => c.includes('2 of 3 left')), 'Ann\'s take arrives');
			await takeItem(Ann, 'Healing Potion');
			await takeItem(Bob, 'Healing Potion');
			const card = await waitUntil(async () => (await getChat(Bob)).find(c => c.includes('In the chest') && c.includes('Ended')) ?? null, 'the ended offer in Bob\'s chat');
			assert.match(card, /Taken by Keth \(Ann\) ×2, You|Taken by You, Keth \(Ann\) ×2/);

			// Taken one after the other, each potion is added to the hero as the last one left it
			const potions = async heroName => ((await getSavedInventory(director, heroName)) ?? []).filter(i => i === 'Healing Potion').length;
			await waitUntil(async () => (await potions('Keth') === 2) && (await potions('Lliarion') === 1), 'two potions for Keth and one for Lliarion');
		}
	},
	{
		name: 'hero-tokens',
		description: 'The director refreshes the party\'s hero tokens; a player spends one for 2 surges: the pool goes down, the hero gains, and everyone is told',
		run: async ({ director, players: { Ann, Bob } }) => {
			await claimHero(Ann, 'Keth');
			await closeDialog(Ann);

			// One for each of the party's three heroes
			await tablePanel(director).locator('.hero-token-pool button[title^="Refresh"]').click();
			for (const page of [ director, Ann, Bob ]) {
				await tablePanel(page).locator('.hero-token-pool-number', { hasText: /^3$/ }).waitFor({ timeout: 10000 });
				await page.locator('.player-chat-notice', { hasText: 'hero tokens were refreshed: 3 tokens' }).waitFor({ timeout: 10000 });
			}

			// Ann spends one for Keth; Bob (with no hero) can't spend
			assert.equal(await tablePanel(Bob).locator('.hero-token-pool').getByRole('button', { name: 'Spend' }).count(), 0, 'Bob can spend hero tokens');
			await tablePanel(Ann).locator('.hero-token-pool').getByRole('button', { name: 'Spend' }).click();
			await Ann.locator('.table-panel-add-menu:not(.ant-dropdown-hidden)').getByRole('menuitem', { name: 'Gain 2 surges' }).click();
			for (const page of [ director, Ann, Bob ]) {
				await tablePanel(page).locator('.hero-token-pool-number', { hasText: /^2$/ }).waitFor({ timeout: 10000 });
				await page.locator('.player-chat-notice', { hasText: 'Keth spent a hero token: 2 surges' }).waitFor({ timeout: 10000 });
			}
			const surges = () => director.evaluate(async () => {
				const lf = (await import('/node_modules/.vite/deps/localforage.js')).default;
				return ((await lf.getItem('forgesteel-heroes')) ?? []).find(h => h.name === 'Keth')?.state.surges;
			});
			await waitUntil(async () => (await surges()) === 2, 'Keth to have 2 surges');
		}
	},
	{
		name: 'table-persists',
		description: 'What\'s on the table is saved with the session: it survives a player reloading, and the director stopping and restarting hosting',
		run: async ({ director, players: { Ann } }) => {
			await claimHero(Ann, 'Keth');
			await closeDialog(Ann);
			await askForRoll(director, { heroes: [ 'Keth' ] });
			await waitForTable(Ann, 'Power roll');

			// Ann reloads: still there, waiting on her, with a count on the footer's Table button
			await Ann.reload({ waitUntil: 'networkidle' });
			await waitForStatus(Ann, 'Connected', 90000);
			await waitForTable(Ann, 'Power roll', 15000);
			await Ann.locator('.app-footer .ant-badge', { hasText: '1' }).waitFor({ timeout: 10000 });

			// The director stops hosting: still on their table, and in their saved session
			await stopHosting(director);
			await waitForTable(director, 'Power roll');
			const saved = await director.evaluate(async () => {
				const lf = (await import('/node_modules/.vite/deps/localforage.js')).default;
				return ((await lf.getItem('forgesteel-session'))?.table ?? []).length;
			});
			assert.equal(saved, 1);
		}
	},
	{
		name: 'use-ability',
		description: 'On the Table screen, a player picks an ability, clicks its targets on the shared map, and uses it: everyone sees it in chat, rolled, and can open it',
		run: async ({ director, players: { Ann, Bob } }) => {
			await shareMap(director, MAP);
			await claimHero(Ann, 'Keth');
			await closeDialog(Ann);
			await Ann.locator(`.session-join-content [data-mini-id="${COMPANION_MINI}"]`).waitFor({ timeout: 15000 });
			await useAbility(Ann, 'Brutal Slam', [ COMPANION_MINI ]);

			for (const page of [ director, Ann, Bob ]) {
				await waitForChat(page, 'used');
			}
			const card = (await getChat(Bob)).find(c => c.includes('used'));
			assert.match(card, /Keth \(Ann\) used/);
			assert.match(card, /Brutal Slam/);
			assert.match(card, /Targets: Wolf/);
			assert.match(card, /Tier [123]/);
			// With Keth's numbers worked out
			assert.match(card, /\d+ damage; push \d/);

			// Bob opens it: the whole ability, with the roll as it was made (and no dice to roll again)
			await Bob.locator('.player-chat-panel .player-chat-ability-summary').first().click();
			const modal = Bob.locator('.ant-drawer-open .ability-modal');
			await modal.waitFor();
			await modal.locator('.ability-modal-roll').waitFor();
			assert.equal(await modal.locator('.die-roll-panel').count(), 0, 'Bob can roll the ability again');
		}
	},
	{
		name: 'apply-outcome',
		description: 'When an ability hits a target, the director applies its damage; the target is hurt, and everyone sees it was applied',
		run: async ({ director, players: { Ann, Bob } }) => {
			await shareMap(director, MAP);
			await claimHero(Ann, 'Keth');
			await closeDialog(Ann);
			await Ann.locator(`.session-join-content [data-mini-id="${COMPANION_MINI}"]`).waitFor({ timeout: 15000 });
			await useAbility(Ann, 'Brutal Slam', [ COMPANION_MINI ]);

			// What it does to the Wolf, part by part, goes on the director's table; players don't see it
			await tablePanel(director).locator('.player-chat-outcome', { hasText: 'Wolf' }).waitFor({ timeout: 10000 });
			const outcome = tablePanel(director).locator('.player-chat-outcome', { hasText: 'Wolf' });
			const damagePart = outcome.locator('.player-chat-outcome-part[data-kind="auto"]', { hasText: 'damage' });
			const pushPart = outcome.locator('.player-chat-outcome-part[data-kind="manual"]', { hasText: 'push' });
			const damage = Number((await damagePart.locator('.player-chat-outcome-text').textContent()).match(/(\d+) damage/)[1]);
			await new Promise(resolve => setTimeout(resolve, 1000));
			assert.equal(await Bob.locator('.player-chat-outcome').count(), 0, 'Bob sees what the ability did');
			assert.equal(await Ann.locator('.player-chat-outcome').count(), 0, 'Ann sees what the ability did');

			// The director is told there's something to deal with
			await tablePanel(director).locator('.ant-tag', { hasText: '1 waiting' }).waitFor({ timeout: 10000 });

			// They apply the damage, then push the Wolf themselves and say so; then it leaves the table, and their chat keeps it
			await damagePart.getByRole('button', { name: 'Apply' }).click();
			await damagePart.locator('.player-chat-outcome-status', { hasText: 'Applied' }).waitFor({ timeout: 10000 });
			await pushPart.getByRole('button', { name: 'Done' }).click();
			await director.locator('.player-chat-panel .player-chat-outcomes-card').waitFor({ timeout: 10000 });
			await waitUntil(async () => (await getTable(director)).length === 0, 'the outcomes to leave the director\'s table');

			// The Wolf, in the director's saved session
			const getWolf = () => director.evaluate(async id => {
				const lf = (await import('/node_modules/.vite/deps/localforage.js')).default;
				const session = await lf.getItem('forgesteel-session');
				const wolf = session.encounters.flatMap(e => e.heroes).flatMap(h => h.state.controlledSlots).flatMap(s => s.monsters).find(m => m.id === id);
				return wolf.state.staminaDamage;
			}, COMPANION);
			await waitUntil(async () => (await getWolf()) === damage, `the Wolf to take ${damage} damage`);
		}
	},
	{
		name: 'initiative',
		description: 'The director asks for initiative from the turn screen; a player rolls it on the table, and it sets which side acts first',
		run: async ({ director, players: { Ann, Bob } }) => {
			await claimHero(Ann, 'Keth');
			await closeDialog(Ann);
			const turns = await openTurnScreen(director, 'Keth');
			await turns.getByRole('button', { name: 'Ask the players to roll' }).click();

			// Everyone sees it on the table; Bob (with no hero) rolls it
			for (const page of [ director, Ann, Bob ]) {
				await tablePanel(page).locator('.player-chat-initiative').waitFor({ timeout: 10000 });
			}
			await tablePanel(Bob).locator('.player-chat-initiative').getByRole('button', { name: 'Roll' }).click();
			// Then it leaves the table, and the chat keeps the roll
			for (const page of [ director, Ann, Bob ]) {
				await page.locator('.player-chat-panel .player-chat-initiative[data-rolled]').waitFor({ timeout: 10000 });
			}
			const card = await Ann.locator('.player-chat-panel .player-chat-initiative').textContent();
			assert.match(card, /Bob rolled/);
			const side = /heroes act first/.test(card) ? 'heroes' : 'monsters';
			assert.match(card, side === 'heroes' ? /The heroes act first/ : /The monsters act first/);

			// The encounter is set; the director's turn screen, still open, shows it
			await waitUntil(async () => (await getSavedInitiative(director, 'Keth')) === side, `the initiative to be ${side}`);
			await turns.getByText(`${side === 'heroes' ? 'Heroes' : 'Monsters'} will act first each round.`).waitFor({ timeout: 10000 });
		}
	},
	{
		name: 'end-turn',
		description: 'When the director starts a hero\'s turn, its player is told, and can end it; everyone sees the turn end',
		run: async ({ director, players: { Ann, Bob } }) => {
			await claimHero(Ann, 'Keth');
			await closeDialog(Ann);
			await startHeroTurn(director, 'Keth');

			// Ann is told it's Keth's turn; Bob isn't
			const bar = Ann.locator('.session-join-turn-bar');
			await bar.waitFor({ timeout: 15000 });
			assert.equal(await Bob.locator('.session-join-turn-bar').count(), 0, 'Bob is told it\'s his turn');

			await bar.getByRole('button', { name: 'End turn' }).click();
			await bar.waitFor({ state: 'detached', timeout: 10000 });
			for (const page of [ director, Ann, Bob ]) {
				await page.locator('.player-chat-notice', { hasText: 'Keth ended their turn' }).waitFor({ timeout: 10000 });
			}
			await waitUntil(async () => (await getSavedTurnState(director, 'Keth')) === 'finished', 'Keth\'s turn to be finished');
		}
	},
	{
		name: 'ability-cost',
		description: 'Using an ability that costs heroic resource spends it: the card says so, and the hero has less',
		run: async ({ director, players: { Ann } }) => {
			await claimHero(Ann, 'Keth');
			await closeDialog(Ann);

			// The first of Keth's abilities that costs something, and his resource before using it
			const getResource = async () => {
				await Ann.locator('.app-header').getByRole('button', { name: 'Abilities' }).click();
				const list = Ann.locator('.ant-drawer-open .player-abilities-modal');
				await list.waitFor();
				const value = Number(await list.locator('.player-abilities-resources b').first().textContent());
				const row = list.locator('.ability-pick-row[data-resource-cost]').first();
				const ability = { name: await row.locator('b').first().textContent(), cost: Number(await row.getAttribute('data-resource-cost')) };
				await closeDialog(Ann);
				return { value, ability };
			};
			const before = await getResource();
			assert.equal(before.value, KETH_RESOURCE);
			await useAbility(Ann, before.ability.name);

			for (const page of [ director, Ann ]) {
				await waitForChat(page, 'Spent');
			}
			const card = (await getChat(Ann)).find(c => c.includes('Spent'));
			assert.ok(card.toLowerCase().includes(before.ability.name.toLowerCase()), card);
			assert.match(card, new RegExp(`Spent ${before.ability.cost} \\w+ \\(${KETH_RESOURCE} → ${KETH_RESOURCE - before.ability.cost}\\)`));

			// Keth's sheet catches up
			await waitUntil(async () => (await getResource()).value === KETH_RESOURCE - before.ability.cost, 'Keth\'s resource to go down');
		}
	},
	{
		name: 'use-ability-no-map',
		description: 'With no map shared, a player can still use an ability, with no targets',
		run: async ({ director, players: { Ann } }) => {
			await claimHero(Ann, 'Keth');
			await closeDialog(Ann);
			await useAbility(Ann, 'Brutal Slam');
			await waitForChat(director, 'used');
			const card = (await getChat(director)).find(c => c.includes('used'));
			assert.match(card, /Brutal Slam/);
			assert.doesNotMatch(card, /Targets/);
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
		description: 'When hosting stops, players are logged out and told the session has ended; the director\'s hosting data is cleared',
		run: async ({ director, players: { Ann, Bob } }) => {
			await stopHosting(director);
			for (const player of [ Ann, Bob ]) {
				// Back to the join form, saying why, with nothing left of the connection in the footer
				await player.locator('.session-join-ended', { hasText: 'ended the session' }).waitFor({ timeout: 15000 });
				await player.locator('.session-join-form').getByRole('button', { name: 'Join' }).waitFor();
				assert.equal(await player.locator('.player-connection-status').count(), 0);
			}
			const keys = await director.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('forgesteel-hosting')));
			assert.deepEqual(keys, []);
		}
	},
	{
		name: 'player-reload',
		description: 'A player whose page reloads rejoins by themselves, playing the same hero; one that reopens at the start page is taken back to the table',
		run: async ({ director, players: { Ann } }) => {
			await claimHero(Ann, 'Keth');
			await closeDialog(Ann);

			await Ann.reload({ waitUntil: 'networkidle' });
			await waitForStatus(Ann, 'Connected', 90000);
			await heroButton(Ann).filter({ hasText: 'Keth' }).waitFor({ timeout: 15000 });
			assert.match(await hostingText(director), /Ann[\s\S]*Keth/);

			// As an installed app does, the app opens at its start page: the player is taken back to the table
			await Ann.evaluate(() => window.location.hash = '#/');
			await Ann.reload({ waitUntil: 'networkidle' });
			await Ann.waitForURL(/#\/session\/join\//, { timeout: 15000 });
			await waitForStatus(Ann, 'Connected', 90000);
		}
	},
	{
		name: 'reload-mid-ability',
		description: 'A player choosing an ability\'s targets when their page reloads carries on where they were, with the same targets chosen',
		run: async ({ director, players: { Ann, Bob } }) => {
			await shareMap(director, MAP);
			await claimHero(Ann, 'Keth');
			await closeDialog(Ann);
			const mini = Ann.locator(`.session-join-content [data-mini-id="${COMPANION_MINI}"]`);
			await mini.waitFor({ timeout: 15000 });

			// Pick the ability and a target, but don't use it yet
			await Ann.locator('.app-header').getByRole('button', { name: 'Abilities' }).click();
			await Ann.locator('.ant-drawer-open .player-abilities-modal .ability-pick-row', { hasText: 'Brutal Slam' }).first().click();
			await Ann.locator('.ant-drawer-mask').waitFor({ state: 'detached' }).catch(() => {});
			await mini.click();
			await Ann.locator(`.session-join-content [data-mini-id="${COMPANION_MINI}"].targeted`).waitFor();

			await Ann.reload({ waitUntil: 'networkidle' });
			await waitForStatus(Ann, 'Connected', 90000);
			const bar = Ann.locator('.ability-use-bar', { hasText: 'Brutal Slam' });
			await bar.waitFor({ timeout: 30000 });
			await bar.getByText('1 target chosen').waitFor();
			await Ann.locator(`.session-join-content [data-mini-id="${COMPANION_MINI}"].targeted`).waitFor({ timeout: 15000 });

			// And it can be used from there
			await bar.getByRole('button', { name: /^Use/ }).click();
			await waitForChat(Bob, 'used');
		}
	},
	{
		name: 'director-away',
		description: 'When the director\'s app closes, players are told they\'re away; when it opens again, everyone reconnects by themselves',
		run: async ({ director, players: { Ann, Bob } }) => {
			const context = director.context();
			const url = director.url();
			await director.close();
			for (const player of [ Ann, Bob ]) {
				await waitForStatus(player, 'closed Forge Steel', 15000);
				await player.locator('.session-join-joined .ant-alert', { hasText: 'closed Forge Steel' }).waitFor();
			}

			// The director opens the app again: hosting carries on, with the same code
			const again = await context.newPage();
			await again.goto(url, { waitUntil: 'networkidle' });
			for (const player of [ Ann, Bob ]) {
				await waitForStatus(player, 'Connected', 90000);
			}
			assert.equal(await Ann.locator('.session-join-joined .ant-alert', { hasText: 'closed Forge Steel' }).count(), 0);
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
