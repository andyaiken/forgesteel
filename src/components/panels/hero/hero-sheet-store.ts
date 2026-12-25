import { FeatureType } from '@/enums/feature-type';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { Utils } from '@/utils/utils';
import { useSyncExternalStore } from 'react';

// How long a cost stays paid: it can be taken back until then, after which it's ready to be paid again
const PAID_TIME = 8000;

// For a moment after a paid cost goes back to being unpaid, a press on it does nothing: the press was meant to take the payment back, and would pay again
const SETTLE_TIME = 700;

interface Sheet {
	hero: Hero;
	onChange: (hero: Hero) => void;
}

type Paid = Record<string, number>;

/**
 * The hero sheet that's on screen, for what's opened from it (an ability's card, say) but is drawn somewhere else in the app:
 * it has the hero as they are now, not as they were when it was opened, and changes them the way the sheet itself does.
 * It also has what has just been paid for each ability, so that an ability's card still has it if it's closed and opened again.
 */
class Store {
	private sheet: Sheet | null = null;
	private paid = new Map<string, Paid>();
	private timers = new Map<string, number>();
	private holds = new Map<string, number>();
	private settling = new Set<string>();
	private listeners = new Set<() => void>();
	private version = 0;

	subscribe = (listener: () => void) => {
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	};

	getVersion = () => this.version;

	private changed = () => {
		this.version += 1;
		this.listeners.forEach(listener => listener());
	};

	// The sheet says who it's showing, each time that changes
	setSheet = (hero: Hero, onChange: (hero: Hero) => void) => {
		const same = !!this.sheet && (this.sheet.hero === hero);
		this.sheet = { hero: hero, onChange: onChange };
		if (!same) {
			this.changed();
		}
	};

	/**
	 * The sheet says when it changes the hero itself (not through here): if that takes away what was paid from (a reset at the end of an encounter, say),
	 * what was paid can't be taken back, as there'd then be more than there should be.
	 */
	changedBySheet = (before: Hero, after: Hero) => {
		const value = (h: Hero) => HeroLogic.getHeroicResources(h).find(r => r.type === 'heroic')?.value ?? 0;
		const surges = after.state.surges < before.state.surges;
		const resource = value(after) < value(before);
		if (surges) {
			this.forget(after.id, true);
		}
		if (resource) {
			this.forget(after.id, false);
		}
		if (surges || resource) {
			this.changed();
		}
	};

	// Forgets what a hero has paid from their surges, or from their heroic resource
	private forget = (heroID: string, surges: boolean) => {
		Array.from(this.paid.keys())
			.filter(id => id.startsWith(`${heroID} `))
			.forEach(id => {
				const kept = Object.fromEntries(Object.entries(this.paid.get(id) || {}).filter(([ key ]) => key.startsWith('surge-') !== surges));
				if (Object.keys(kept).length > 0) {
					this.paid.set(id, kept);
				} else {
					this.paid.delete(id);
					window.clearTimeout(this.timers.get(id));
				}
			});
	};

	clearSheet = (heroID: string) => {
		if (this.sheet && (this.sheet.hero.id === heroID)) {
			this.sheet = null;
			this.changed();
		}
	};

	getSheet = (heroID: string | undefined) => (this.sheet && (this.sheet.hero.id === heroID)) ? this.sheet : null;

	getPaid = (heroID: string, abilityID: string): Paid => this.paid.get(`${heroID} ${abilityID}`) || {};

	isSettling = (heroID: string, abilityID: string) => this.settling.has(`${heroID} ${abilityID}`);

	/**
	 * Pays one of an ability's costs from the hero's heroic resource (or their surges) once more (times is 1), or takes one payment back (-1).
	 * Does nothing unless the hero's sheet is the one on screen.
	 */
	pay = (heroID: string, abilityID: string, key: string, amount: number, times: 1 | -1, from: 'resource' | 'surges' = 'resource') => {
		const sheet = this.getSheet(heroID);
		const id = `${heroID} ${abilityID}`;
		if (!sheet || this.settling.has(id)) {
			return false;
		}

		const resource = HeroLogic.getHeroicResources(sheet.hero).find(r => r.type === 'heroic');
		const before = this.getPaid(heroID, abilityID)[key] || 0;
		if ((times < 0) && (before <= 0)) {
			return false;
		}
		// No more than three surges go on damage, and potency is raised once
		if ((times > 0) && (((key === 'surge-damage') && (before >= 3)) || ((key === 'surge-potency') && (before >= 1)))) {
			return false;
		}
		if ((from === 'resource') ? !resource : ((times > 0) && (sheet.hero.state.surges < amount))) {
			return false;
		}

		const copy = Utils.copy(sheet.hero);
		if (from === 'surges') {
			copy.state.surges = Math.max(copy.state.surges - (amount * times), 0);
		} else {
			HeroLogic.getFeatures(copy, false)
				.map(f => f.feature)
				.forEach(f => {
					if ((f.type === FeatureType.HeroicResource) && resource && (f.id === resource.id)) {
						f.data.value -= amount * times;
					}
				});
		}
		// The next press may come before the sheet has been drawn again
		this.sheet = { hero: copy, onChange: sheet.onChange };
		sheet.onChange(copy);

		this.paid.set(id, { ...this.getPaid(heroID, abilityID), [key]: before + times });
		this.restart(id);
		this.changed();
		return true;
	};

	/**
	 * While an ability's card is open, what has been paid for it stays paid. Returns what to call when the card closes.
	 */
	hold = (heroID: string, abilityID: string) => {
		const id = `${heroID} ${abilityID}`;
		this.holds.set(id, (this.holds.get(id) || 0) + 1);
		window.clearTimeout(this.timers.get(id));
		return () => {
			this.holds.set(id, Math.max((this.holds.get(id) || 0) - 1, 0));
			this.restart(id);
		};
	};

	private restart = (id: string) => {
		window.clearTimeout(this.timers.get(id));
		if (!this.paid.has(id) || ((this.holds.get(id) || 0) > 0)) {
			return;
		}

		this.timers.set(id, window.setTimeout(() => {
			this.paid.delete(id);
			this.settling.add(id);
			this.changed();
			window.setTimeout(() => {
				this.settling.delete(id);
				this.changed();
			}, SETTLE_TIME);
		}, PAID_TIME));
	};
}

export const HeroSheetStore = new Store();

/**
 * Redraws the component whenever the hero sheet on screen, or what has been paid from it, changes.
 */
export const useHeroSheetStore = () => {
	useSyncExternalStore(HeroSheetStore.subscribe, HeroSheetStore.getVersion);
	return HeroSheetStore;
};
