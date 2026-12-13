/**
 * Checks connected players end to end: a real director and real players, connected over the real transport.
 *
 *   npm run live                     run every check
 *   npm run live -- --list           list the checks
 *   npm run live -- --only chat      run just the named check(s)
 *   npm run live -- --relay-only     connect only through the relay (TURN) server set in .env.local, never directly
 *   npm run live -- --headed         watch it happen
 *   npm run live -- --open           set up a director and two players (Ann and Bob), and leave them open to try by hand
 *   npm run live -- --verbose        show the pages' console errors
 *   npm run live -- --chromium       use Playwright's own browser rather than Google Chrome
 *                                    (on macOS it needs local network permission, which it asks for the first time)
 *   npm run live -- --screenshots    take the connected players help screenshots (see shots.mjs) instead of checking;
 *                                    --only picks shots by name
 *
 * Each check gets a fresh session: a seeded director hosting a campaign, and its players, each on their own device.
 * The checks themselves are in checks.mjs; the steps they're made of are in session.mjs.
 */

import { downscale, drawHighlights, getClip, settle, settleStyles } from '../screenshots/shoot.mjs';
import { checks } from './checks.mjs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
import { joinPlayer, startDirector } from './session.mjs';
import path from 'node:path';
import { shots } from './shots.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const parseArgs = argv => {
	const options = { only: [], list: false, headed: false, open: false, verbose: false, chromium: false, screenshots: false, relayOnly: false };
	for (let i = 0; i < argv.length; i++) {
		switch (argv[i]) {
			case '--relay-only':
				options.relayOnly = true;
				break;
			case '--only':
				options.only.push(argv[++i]);
				break;
			case '--list':
				options.list = true;
				break;
			case '--headed':
				options.headed = true;
				break;
			case '--open':
				options.open = true;
				options.headed = true;
				break;
			case '--verbose':
				options.verbose = true;
				break;
			case '--chromium':
				options.chromium = true;
				break;
			case '--screenshots':
				options.screenshots = true;
				break;
			default:
				throw new Error(`Unknown argument '${argv[i]}'`);
		}
	}
	return options;
};

/**
 * Sets up a session for a check: the director hosting, then each of its players joined.
 */
const setUp = async (browser, baseUrl, playerNames, options) => {
	const { page: director, code } = await startDirector(browser, baseUrl, options);
	const players = {};
	for (const name of playerNames) {
		players[name] = await joinPlayer(browser, baseUrl, code, name, options);
	}
	return { browser, baseUrl, options, code, director, players };
};

const tearDown = async session => {
	const pages = [ session.director, ...Object.values(session.players), ...(session.extra ?? []) ];
	await Promise.all(pages.map(page => page.context().close().catch(() => null)));
};

/**
 * Returns a function that takes a help screenshot of a page, as scripts/screenshots/capture.mjs does, into src/assets/help.
 */
const createShoot = helper => async (page, name, shot = {}) => {
	if (shot.viewport) {
		await page.setViewportSize(shot.viewport);
	}
	await page.waitForLoadState('networkidle');
	await page.evaluate(() => document.fonts.ready);
	if (!shot.keepAnimations) {
		await settle(page);
		await page.addStyleTag({ content: settleStyles });
		await settle(page);
	}
	if (shot.highlight) {
		await drawHighlights(page, Array.isArray(shot.highlight) ? shot.highlight : [ shot.highlight ], { color: '#e8452c', width: 3, radius: 8, padding: 4 });
	}
	const clip = shot.clip ? await getClip(page, shot) : undefined;
	const raw = await page.screenshot({ clip: clip, animations: shot.keepAnimations ? 'allow' : 'disabled' });
	const image = await downscale(helper, raw, shot.outputWidth ?? 900);
	await fs.writeFile(path.resolve(root, 'src/assets/help', `${name}.png`), image);
	console.log(`  ${name}.png (${Math.round(image.length / 1024)} KB)`);
};

const run = async () => {
	const options = parseArgs(process.argv.slice(2));
	// Screenshots are taken the same way as checks are run: each in a fresh session
	const all = options.screenshots ? shots : checks;

	if (options.list) {
		all.forEach(item => console.log(`${item.name.padEnd(18)} ${item.description ?? ''}`));
		return;
	}

	const missing = options.only.filter(name => !all.some(c => c.name === name));
	if (missing.length) {
		throw new Error(`No such ${options.screenshots ? 'shot' : 'check'}(s): ${missing.join(', ')}`);
	}
	const selected = options.only.length ? all.filter(c => options.only.includes(c.name)) : all;
	if (options.relayOnly) {
		const env = await fs.readFile(path.join(root, '.env.local'), 'utf8').catch(() => '');
		if (!/^VITE_TURN_URLS=\S/m.test(env)) {
			throw new Error('--relay-only needs a relay server: set VITE_TURN_URLS, VITE_TURN_USERNAME and VITE_TURN_CREDENTIAL in .env.local');
		}
	}

	const server = await createServer({ root: root, logLevel: 'error', server: { port: 0 } });
	await server.listen();
	const baseUrl = server.resolvedUrls.local[0];

	// Google Chrome, if it's installed: on macOS, players connecting to the director need the browser to have local network
	// permission, which an installed Chrome usually has already, and Playwright's own Chromium has to be granted
	const launch = channel => chromium.launch({
		channel: channel,
		headless: !options.headed,
		// Real addresses rather than the mDNS names Chromium hides them behind, and loopback, since everyone is on this machine
		args: [ '--allow-loopback-in-peer-connection', '--disable-features=WebRtcHideLocalIpsWithMdns' ]
	});
	const browser = await launch(options.chromium ? undefined : 'chrome')
		.catch(() => options.chromium ? Promise.reject(new Error('Playwright\'s browser isn\'t installed - run `npm run screenshots:setup` first')) : launch(undefined))
		.catch(async error => {
			await server.close();
			if (error.message.includes('Executable doesn\'t exist')) {
				throw new Error('Neither Google Chrome nor Playwright\'s browser is installed - run `npm run screenshots:setup` first');
			}
			throw error;
		});

	if (options.open) {
		const session = await setUp(browser, baseUrl, [ 'Ann', 'Bob' ], options);
		console.log(`Hosting ${session.code}: the director and two players (Ann and Bob) are open. Press Ctrl+C to finish.`);
		await new Promise(resolve => process.on('SIGINT', resolve));
		await browser.close();
		await server.close();
		return;
	}

	// A scratch page, used only for shrinking screenshots
	const shoot = options.screenshots ? createShoot(await browser.newPage()) : null;

	const failures = [];
	try {
		for (const check of selected) {
			const started = Date.now();
			let session = null;
			try {
				session = await setUp(browser, baseUrl, check.players ?? [ 'Ann', 'Bob' ], options);
				await check.run(session, shoot);
				console.log(`✓ ${check.name} (${Math.round((Date.now() - started) / 1000)}s)`);
			} catch (error) {
				console.log(`✗ ${check.name} (${Math.round((Date.now() - started) / 1000)}s)`);
				console.log(`  ${error.message.split('\n').join('\n  ')}`);
				failures.push(check.name);
			} finally {
				if (session) {
					await tearDown(session);
				}
			}
		}
	} finally {
		await browser.close();
		await server.close();
	}

	console.log(failures.length ? `\n${failures.length} of ${selected.length} failed: ${failures.join(', ')}` : `\nAll ${selected.length} passed`);
	process.exitCode = failures.length ? 1 : 0;
};

run().catch(error => {
	console.error(error.message);
	process.exitCode = 1;
});
