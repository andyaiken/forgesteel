// Swaps upstream's hero drawers for Sync Steel's switchers (and a few panels for wrappers) in the branded build (vite.sync-steel.config.ts
// runs this as a plugin), with no upstream file changed. Every import that resolves to one of upstream's
// drawer files gets the switcher instead (src/sync-steel/panels/), except the switcher's own import of the
// original. `npm start` uses upstream's config, so it keeps upstream's drawers.
//
// Plain path logic, so it's testable here; the config supplies Vite's resolver and the file checks.

import { LIVE_PANEL_COPIES, upstreamPath } from '../panels/live-copy.ts';

export const LIVE_PANELS = LIVE_PANEL_COPIES.map(panel => ({
	upstream: upstreamPath(panel),
	switcher: `src/sync-steel/panels/${panel.folder}-modal.tsx`
}));

// Other upstream components the branded build swaps the same way, for a wrapper that imports the original
export const WRAPPED_PANELS = [
	// A hero's sourcebook choices, without the ones the GM has turned off for players
	{ upstream: 'src/components/panels/hero-sourcebooks/hero-sourcebooks-panel.tsx', switcher: 'src/sync-steel/panels/room-sourcebooks-panel.tsx' }
];

const SWAPS = [ ...LIVE_PANELS, ...WRAPPED_PANELS ];

// Whether an import's source text could resolve to a swapped file, so the plugin resolves only those
export const mightRedirect = (source: string) => SWAPS.some(swap => source.includes(swap.upstream.split('/').pop()!.replace(/\.tsx$/, '')));

const inRoot = (root: string, path: string) => `${root.replace(/\/+$/, '')}/${path}`;

// Vite ids can carry a query (?raw) and, on Windows, backslashes
const normalize = (id: string) => id.split('?')[0].replace(/\\/g, '/');

// Where an import that resolved to `resolvedId` from `importer` should go instead, if anywhere
export const redirectFor = (root: string, resolvedId: string, importer: string | undefined) => {
	const panel = SWAPS.find(p => inRoot(normalize(root), p.upstream) === normalize(resolvedId));
	if (!panel) {
		return null;
	}
	const switcher = inRoot(normalize(root), panel.switcher);
	return importer && (normalize(importer) === switcher) ? null : switcher;
};

// Every file the swap needs, relative to the root
export const livePanelFiles = () => SWAPS.flatMap(p => [ p.upstream, p.switcher ]);
