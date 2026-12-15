/**
 * Helpers for taking help screenshots: settling the page so repeat runs give identical pixels,
 * drawing callout boxes, cropping, and shrinking the image. Used by capture.mjs, and by the live
 * session checks (scripts/live-session), which take the shots that need connected players.
 */

// Settles the UI so repeat runs produce identical pixels. Animations are made instant rather
// than removed outright: antd fades its dropdowns and drawers in, so `animation: none` leaves
// them stuck at the start of the fade - visible to nobody, and unclickable to Playwright.
export const settleStyles = `
	*, *::before, *::after {
		transition-duration: 1ms !important;
		transition-delay: 0s !important;
		animation-duration: 1ms !important;
		animation-delay: 0s !important;
		caret-color: transparent !important;
	}
`;

/**
 * Draws the red callout box a shot uses to point at things.
 *
 * Boxes are resolved to rectangles here rather than in the page so that shots can use
 * Playwright's selector engine - `:has-text(...)` and friends - not just plain CSS.
 */
// Floating elements antd repositions after its own initial guess - once real content has been
// measured, not on a fixed schedule - so waiting on CSS animations alone isn't enough to catch it
const floatingSelector = '.ant-popover:not(.ant-popover-hidden), .ant-dropdown:not(.ant-dropdown-hidden), '
	+ '.ant-select-dropdown:not(.ant-select-dropdown-hidden), .ant-drawer-content-wrapper, .ant-modal';

/**
 * Waits for any open popover/dropdown/drawer to stop moving.
 *
 * antd measures a floating element's real content after it first mounts, then corrects its
 * position - a plain style write, not a CSS animation, so `document.getAnimations()` never sees
 * it. A popover with tall or variable-height content (a scrollable list, wrapped text) is
 * particularly prone to this: it can still be sliding into its final spot on the frame a
 * screenshot is taken, which is silent - nothing fails, the shot is just wrong on some runs.
 */
export const waitForFloatingLayoutStable = async (page, selector) => {
	// Several matching frames, not two: a popup antd hasn't aligned yet can sit still for a
	// frame or two before it jumps to its trigger
	const stableFrames = 3;
	let previous = null;
	let matches = 0;
	for (let i = 0; i < 60; i++) {
		await page.evaluate(() => new Promise(requestAnimationFrame));
		const current = await page.evaluate(sel => JSON.stringify(
			[ ...document.querySelectorAll(sel) ].map(el => {
				const r = el.getBoundingClientRect();
				// A popover or dropdown is anchored to its trigger, so one in the top-left corner
				// is where antd puts it before it has been aligned - never where it ends up.
				// (Drawers and modals can legitimately sit there, so they aren't checked.)
				const anchored = el.matches('.ant-popover, .ant-dropdown, .ant-select-dropdown');
				// (Nor are ones with no size, which aren't being shown at all.)
				if (anchored && (r.width > 0) && (Math.round(r.x) <= 0) && (Math.round(r.y) <= 0)) {
					return 'unaligned';
				}
				return [ Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height) ];
			})
		), selector);

		if (current.includes('unaligned')) {
			previous = null;
			matches = 0;
			continue;
		}

		matches = (current === previous) ? matches + 1 : 0;
		if (matches >= stableFrames - 1) {
			return;
		}
		previous = current;
	}
};

/**
 * Waits for in-flight animations to finish, then for any floating element's position to settle.
 * They're already near-instant, but "near-instant" still isn't "finished" - without this,
 * drawers and dropdowns get measured or clicked while they're a frame or two from their final
 * position.
 */
export const settle = async page => {
	// Twice, because a transition triggered by a click doesn't exist yet on the frame the
	// click returns - the first pass waits for it to start, the second for it to finish
	for (let pass = 0; pass < 2; pass++) {
		await page.evaluate(() => new Promise(requestAnimationFrame));
		await page.evaluate(async () => {
			await Promise.race([
				Promise.allSettled(document.getAnimations()
					.filter(a => a.effect?.getTiming().iterations !== Infinity)
					.map(a => a.finished)),
				new Promise(resolve => setTimeout(resolve, 1000))
			]);
		});
	}

	await waitForFloatingLayoutStable(page, floatingSelector);
};

export const drawHighlights = async (page, selectors, style) => {
	const rects = [];
	for (const selector of selectors) {
		const elements = await page.locator(selector).all();
		if (!elements.length) {
			throw new Error(`Highlight selector '${selector}' matched nothing`);
		}

		for (const element of elements) {
			const box = await element.boundingBox();
			if (box) {
				rects.push(box);
			}
		}
	}

	await page.evaluate(({ rects, style }) => {
		rects.forEach(rect => {
			const box = document.createElement('div');
			box.dataset.screenshotHighlight = 'true';
			Object.assign(box.style, {
				position: 'absolute',
				left: `${rect.x + window.scrollX - style.padding}px`,
				top: `${rect.y + window.scrollY - style.padding}px`,
				width: `${rect.width + (style.padding * 2)}px`,
				height: `${rect.height + (style.padding * 2)}px`,
				border: `${style.width}px solid ${style.color}`,
				borderRadius: `${style.radius}px`,
				pointerEvents: 'none',
				zIndex: '99999'
			});
			document.body.appendChild(box);
		});
	}, { rects: rects, style: style });
};

export const getClip = async (page, shot) => {
	const padding = shot.clipPadding ?? 0;
	const box = await page.locator(shot.clip).first().boundingBox();
	if (!box) {
		throw new Error(`Clip selector '${shot.clip}' matched nothing`);
	}

	const viewport = page.viewportSize();
	let top = Math.max(0, box.y - padding);
	let bottom = Math.min(viewport.height, box.y + box.height + padding);

	// Some things - the app header and footer, mainly - draw over the top of drawers and
	// modals. Pull the crop in past anything named here so it doesn't catch a slice of them.
	for (const selector of shot.clipAvoid ?? []) {
		const avoid = await page.locator(selector).first().boundingBox();
		if (!avoid) {
			continue;
		}

		const avoidBottom = avoid.y + avoid.height;
		if (avoid.y <= top && avoidBottom > top) {
			top = Math.min(avoidBottom, bottom);
		}
		if (avoidBottom >= bottom && avoid.y < bottom) {
			bottom = Math.max(avoid.y, top);
		}
	}

	const left = Math.max(0, box.x - padding);

	return {
		x: left,
		y: top,
		width: Math.min(box.width + (padding * 2), viewport.width - left),
		height: bottom - top
	};
};

/**
 * Downsamples by repeated halving, which keeps text far more readable than a
 * single big drawImage. Done in the browser to avoid pulling in an image library.
 */
export const downscale = async (page, buffer, targetWidth) => {
	const dataUrl = await page.evaluate(async ({ source, targetWidth }) => {
		const image = new Image();
		image.src = source;
		await image.decode();

		let canvas = document.createElement('canvas');
		canvas.width = image.naturalWidth;
		canvas.height = image.naturalHeight;
		canvas.getContext('2d').drawImage(image, 0, 0);

		const shrinkTo = width => {
			const next = document.createElement('canvas');
			next.width = width;
			next.height = Math.round(canvas.height * (width / canvas.width));

			const context = next.getContext('2d');
			context.imageSmoothingEnabled = true;
			context.imageSmoothingQuality = 'high';
			context.drawImage(canvas, 0, 0, next.width, next.height);

			canvas = next;
		};

		while (canvas.width / 2 >= targetWidth) {
			shrinkTo(Math.round(canvas.width / 2));
		}
		if (canvas.width > targetWidth) {
			shrinkTo(targetWidth);
		}

		return canvas.toDataURL('image/png');
	}, { source: `data:image/png;base64,${buffer.toString('base64')}`, targetWidth: targetWidth });

	return Buffer.from(dataUrl.split(',')[1], 'base64');
};
