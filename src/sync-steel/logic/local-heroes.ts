import { Hero } from '@/models/hero';
import { HeroUpdateLogic } from '@/logic/update/hero-update-logic';
import { LocalService } from '@/services/storage/local-service';
import { Sourcebook } from '@/models/sourcebook';
import { Utils } from '@/utils/utils';
import axios from 'axios';

// Heroes saved only in this browser. Joining a room switches Forge Steel's storage to the room, so the heroes in
// the browser's own storage stop showing; they're still there, and come back on disconnect. A player can copy
// any of them into the room. The browser's copies are only read here, never changed or deleted.

export interface BringInResult {
	hero: Hero;
	// Null if the hero is now in the room
	error: string | null;
}

const statusOf = (error: unknown) => {
	// WarehouseService wraps the axios error in its own, as the cause
	const cause = (error instanceof Error) && (error.cause !== undefined) ? error.cause : error;
	return axios.isAxiosError(cause) ? cause.response?.status ?? null : null;
};

export class SyncSteelLocalHeroes {
	// Upstream's LocalService reads the browser's own storage, whatever the connection settings say
	static readDeviceHeroes = (): Promise<Hero[]> => new LocalService().getHeroes();

	// The browser's heroes that the room doesn't have, in the browser's order
	static notInRoom = (deviceHeroes: Hero[], roomHeroes: Hero[]) => {
		const inRoom = new Set(roomHeroes.map(hero => hero.id));
		return deviceHeroes.filter(hero => !inRoom.has(hero.id));
	};

	static describeError = (error: unknown) => {
		if (statusOf(error) === 403) {
			return 'A hero with the same ID is already in the room, in another player\'s seat.';
		}
		return error instanceof Error ? error.message : String(error);
	};

	// Saves a copy of each hero to the room, one at a time, brought up to date as Forge Steel does when it loads
	// heroes. A failed save doesn't stop the others.
	static bringIn = async (heroes: Hero[], sourcebooks: Sourcebook[], save: (hero: Hero) => Promise<unknown>) => {
		const results: BringInResult[] = [];
		for (const hero of heroes) {
			const copy = Utils.copy(hero);
			try {
				HeroUpdateLogic.updateHero(copy, sourcebooks);
			} catch (error) {
				console.error(`Sync Steel: couldn't bring hero [${hero.name} - ${hero.id}] up to date; saving it as it is`, error);
			}
			try {
				await save(copy);
				results.push({ hero: hero, error: null });
			} catch (error) {
				results.push({ hero: hero, error: SyncSteelLocalHeroes.describeError(error) });
			}
		}
		return results;
	};
}
