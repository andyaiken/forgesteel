/**
 * Regenerates the help screenshots in src/assets/help.
 *
 *   npm run screenshots                  regenerate everything
 *   npm run screenshots -- --list        list the shots without capturing
 *   npm run screenshots -- --only foo    capture just the named shot(s)
 *   npm run screenshots -- --out tmp     write elsewhere instead of src/assets
 *   npm run screenshots -- --headed      watch it happen
 *   npm run screenshots -- --chrome      use the installed Google Chrome, if Playwright's own
 *                                        browser hasn't been downloaded (renders slightly differently)
 *
 * The shots are declared in manifest.mjs; the app state they run against is built in seed.mjs.
 */

import { StorageKeys, buildSeedState, writeSeedState } from './seed.mjs';
import { downscale, drawHighlights, getClip, settle, settleStyles } from './shoot.mjs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { shots } from './manifest.mjs';
import path from 'node:path';
import fs from 'node:fs/promises';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const output = {
	folder: 'src/assets/help',
	// The help page displays these at up to 900px
	width: 900
};

const defaults = {
	viewport: { width: 1200, height: 900 },
	// The red callout box drawn around whatever a shot is pointing at
	highlight: { color: '#e8452c', width: 3, radius: 8, padding: 4 }
};

const parseArgs = argv => {
	const options = { only: [], out: null, list: false, headed: false, chrome: false };

	for (let i = 0; i < argv.length; i++) {
		switch (argv[i]) {
			case '--only':
				options.only.push(argv[++i]);
				break;
			case '--out':
				options.out = argv[++i];
				break;
			case '--list':
				options.list = true;
				break;
			case '--headed':
				options.headed = true;
				break;
			case '--chrome':
				options.chrome = true;
				break;
			default:
				throw new Error(`Unknown argument '${argv[i]}'`);
		}
	}

	return options;
};

const resolveRoute = (route, state) => typeof route === 'function' ? route(state) : route;

/**
 * Replaces the page's randomness with a fixed sequence.
 *
 * Some screens genuinely roll dice - the random hero generator most obviously - and would
 * otherwise produce a different image every run, so every capture would look like a change.
 * Seeding both sources makes the whole suite reproducible without special-casing shots.
 */
const deterministicRandom = () => {
	let seed = 0x2f6e2b1;
	const next = () => {
		seed ^= seed << 13;
		seed ^= seed >>> 17;
		seed ^= seed << 5;
		return (seed >>> 0) / 0x100000000;
	};

	Math.random = next;
	if (globalThis.crypto) {
		crypto.getRandomValues = array => {
			for (let i = 0; i < array.length; i++) {
				array[i] = Math.floor(next() * 256);
			}
			return array;
		};
	}
};

const capture = async (page, baseUrl, state, shot, helper) => {
	await page.setViewportSize(shot.viewport ?? defaults.viewport);

	// Reset storage between shots so one shot's clicking around can't leak into the next
	const seededStorage = typeof shot.localStorage === 'function' ? shot.localStorage(state) : (shot.localStorage ?? {});
	await page.evaluate(entries => {
		localStorage.clear();
		sessionStorage.clear();
		Object.entries(entries).forEach(([ key, value ]) => localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)));
	}, seededStorage);
	// Some screens are laid out by options (which toolbars show, and so on), so a shot can override them
	const storage = shot.options ?
		{ ...state.storage, [StorageKeys.Options]: { ...state.storage[StorageKeys.Options], ...shot.options } }
		: state.storage;
	await writeSeedState(page, storage);

	// goto only changes the hash, which won't re-boot the app; the reload makes it read the seeded data
	await page.goto(`${baseUrl}#${resolveRoute(shot.route, state)}`);
	await page.reload({ waitUntil: 'networkidle' });

	// Pages are lazy-loaded, and show a placeholder until their code arrives - which can be
	// after the network has gone quiet, on the first visit to a page. Every page but Backup
	// has the app header, so wait for that (or Backup's content) to know the page is in.
	await page.locator('.app-header, .backup-page-content, .library-print-page').first().waitFor();
	await page.evaluate(() => document.fonts.ready);
	await settle(page);

	if (shot.prepare) {
		// The settle helper is handed over so multi-step shots can wait between their own
		// clicks, not just at the end
		await shot.prepare(page, () => settle(page));
		await page.waitForLoadState('networkidle');
		await settle(page);
	}

	// Applied after prepare, not before: antd keeps realigning a popover for as long as
	// anything inside it is animating, and shrinking every animation to 1ms turns that into a
	// permanent jitter that Playwright never sees as stable, so nothing in a popover can be
	// clicked. By now everything is open and settled, and this just pins it down for the shot.
	await page.addStyleTag({ content: settleStyles });
	await settle(page);

	if (shot.highlight) {
		const selectors = Array.isArray(shot.highlight) ? shot.highlight : [ shot.highlight ];
		await drawHighlights(page, selectors, defaults.highlight);
	}

	const clip = shot.clip ? await getClip(page, shot) : undefined;
	const raw = await page.screenshot({ clip: clip, animations: 'disabled' });

	return downscale(helper, raw, shot.outputWidth);
};

const run = async () => {
	const options = parseArgs(process.argv.slice(2));
	const out = options.out ?? output.folder;
	const all = shots.map(shot => ({ ...shot, outputWidth: shot.outputWidth ?? output.width }));

	if (options.only.length) {
		const missing = options.only.filter(name => !all.some(s => s.name === name));
		if (missing.length) {
			throw new Error(`No such shot(s): ${missing.join(', ')}`);
		}
	}

	if (options.list) {
		all.forEach(shot => console.log(shot.name));
		return;
	}

	const selected = options.only.length ? all.filter(s => options.only.includes(s.name)) : all;

	await fs.mkdir(path.resolve(root, out), { recursive: true });

	const server = await createServer({ root: root, server: { port: 0 } });
	await server.listen();
	const baseUrl = server.resolvedUrls.local[0];

	const browser = await chromium.launch({ headless: !options.headed, channel: options.chrome ? 'chrome' : undefined })
		.catch(async error => {
			await server.close();
			if (!options.chrome && error.message.includes('Executable doesn\'t exist')) {
				throw new Error('Playwright\'s browser isn\'t installed - run `npm run screenshots:setup` first (or pass --chrome to use Google Chrome)');
			}
			throw error;
		});
	const context = await browser.newContext({
		viewport: defaults.viewport,
		deviceScaleFactor: 2,
		reducedMotion: 'reduce',
		colorScheme: 'light'
	});
	await context.addInitScript(deterministicRandom);

	const page = await context.newPage();
	// A scratch page used only for downsampling captured images
	const helper = await browser.newPage();

	const failures = [];

	try {
		await page.goto(baseUrl, { waitUntil: 'networkidle' });
		const state = await buildSeedState(page);

		for (const shot of selected) {
			const label = shot.name;
			try {
				const image = await capture(page, baseUrl, state, shot, helper);
				await fs.writeFile(path.resolve(root, out, `${shot.name}.png`), image);
				// Printed whole rather than as a running prefix, since the dev server
				// forwards the page's console into the middle of this
				console.log(`${label} ... ${Math.round(image.length / 1024)} KB`);
			} catch (error) {
				console.log(`${label} ... FAILED`);
				console.error(`  ${error.message}`);
				failures.push(label);
			}
		}
	} finally {
		await browser.close();
		await server.close();
	}

	console.log(`\n${selected.length - failures.length}/${selected.length} written`);
	if (failures.length) {
		console.log(`Failed: ${failures.join(', ')}`);
		process.exitCode = 1;
	}
};

run().catch(error => {
	console.error(error);
	process.exit(1);
});
