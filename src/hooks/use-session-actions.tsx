import { Button, notification } from 'antd';
import { useDirectorSourcebooks, useHeroes, useOptions, useSession } from '@/contexts/data-context';
import { AdventureLogic } from '@/logic/adventure-logic';
import { Counter } from '@/models/counter';
import { Encounter } from '@/models/encounter';
import { Hero } from '@/models/hero';
import { HeroTokenLogic } from '@/logic/hero-token-logic';
import { Montage } from '@/models/montage';
import { Negotiation } from '@/models/negotiation';
import { RegionMap } from '@/models/region-map';
import { Session } from '@/models/session';
import { SessionLogic } from '@/logic/session-logic';
import { TacticalMap } from '@/models/tactical-map';
import { TacticalMapLogic } from '@/logic/tactical-map-logic';
import { Utils } from '@/utils/utils';
import { useNavigation } from '@/hooks/use-navigation';
import { useRef } from 'react';

interface Props {
	notify: ReturnType<typeof notification.useNotification>[0];
	persistSession: (session: Session) => Promise<void>;
	/** While a campaign is hosted, the heroes players have claimed: new encounters start with them */
	claimedHeroes: Hero[];
}

export const useSessionActions = (props: Props) => {
	const { notify, persistSession, claimedHeroes } = props;
	const navigation = useNavigation();
	const options = useOptions();
	const session = useSession();
	const heroes = useHeroes();
	const sourcebooks = useDirectorSourcebooks();
	// The offer to put an encounter on the map is taken up later, by which time the session will have moved on
	const sessionRef = useRef(session);
	sessionRef.current = session;

	// Put an encounter's combatants on a map (both by ID, from the session as it is now)
	const placeEncounterOnMap = (encounterID: string, mapID: string) => {
		const current = sessionRef.current;
		const encounter = current.encounters.find(e => e.id === encounterID);
		const map = current.tacticalMaps.find(tm => tm.id === mapID);
		if (!encounter || !map) {
			return;
		}

		const placed = TacticalMapLogic.placeEncounter(map, encounter, current.encounters);
		if (placed) {
			const sessionCopy = Utils.copy(current);
			sessionCopy.tacticalMaps = sessionCopy.tacticalMaps.map(tm => tm.id === mapID ? placed : tm);
			persistSession(sessionCopy);
		}
	};

	const startEncounter = async (encounter: Encounter) => {
		const copy = SessionLogic.startEncounter(encounter, sourcebooks, heroes, options, claimedHeroes);

		const sessionCopy = Utils.copy(session);
		sessionCopy.encounters.push(copy);
		// Hero minis already on a map, put there outside any encounter, now stand for this encounter's heroes
		sessionCopy.tacticalMaps = sessionCopy.tacticalMaps.map(tm => TacticalMapLogic.linkHeroMinis(tm, copy, session.encounters) ?? tm);

		await persistSession(sessionCopy);
		await navigation.goToSession();

		// If players are being shown a map, offer to put the encounter's combatants on it
		const shownMap = sessionCopy.tacticalMaps.find(tm => tm.id === sessionCopy.playerViewID);
		if (shownMap && (TacticalMapLogic.getEncounterScatter(shownMap, copy).tokens.length > 0)) {
			const key = 'place-encounter-' + copy.id;
			notify.info({
				key: key,
				title: 'Put this encounter on the map?',
				description: `Players are being shown ${shownMap.name || 'a map'}. Its heroes and monsters can be scattered across it, ready to be moved into place.`,
				placement: 'top',
				duration: 15,
				actions: (
					<Button
						type='primary'
						onClick={() => {
							notify.destroy(key);
							placeEncounterOnMap(copy.id, shownMap.id);
						}}
					>
						Place on map
					</Button>
				)
			});
		}

		return copy.id;
	};

	const startMontage = async (montage: Montage) => {
		const copy = SessionLogic.startMontage(montage);

		const sessionCopy = Utils.copy(session);
		sessionCopy.montages.push(copy);

		await persistSession(sessionCopy);
		await navigation.goToSession();
		return copy.id;
	};

	const startNegotiation = async (negotiation: Negotiation) => {
		const copy = SessionLogic.startNegotiation(negotiation);

		const sessionCopy = Utils.copy(session);
		sessionCopy.negotiations.push(copy);

		await persistSession(sessionCopy);
		await navigation.goToSession();
		return copy.id;
	};

	const startMap = async (map: TacticalMap) => {
		const copy = SessionLogic.startMap(map);

		const sessionCopy = Utils.copy(session);
		sessionCopy.tacticalMaps.push(copy);

		await persistSession(sessionCopy);
		await navigation.goToSession();
		return copy.id;
	};

	const startRegionMap = async (map: RegionMap) => {
		const copy = SessionLogic.startRegionMap(map);

		const sessionCopy = Utils.copy(session);
		sessionCopy.regionMaps.push(copy);

		await persistSession(sessionCopy);
		await navigation.goToSession();
		return copy.id;
	};

	const startCounter = async (counter: Counter) => {
		const copy = SessionLogic.startCounter(counter);

		const sessionCopy = Utils.copy(session);
		sessionCopy.counters.push(copy);

		await persistSession(sessionCopy);
		await navigation.goToSession();
		return copy.id;
	};

	const updateEncounter = (encounter: Encounter) => {
		const copy = Utils.copy(session);

		const index = copy.encounters.findIndex(n => n.id === encounter.id);
		if (index !== -1) {
			copy.encounters[index] = encounter;
		}

		persistSession(copy);
	};

	const updateMontage = (montage: Montage) => {
		const copy = Utils.copy(session);

		const index = copy.montages.findIndex(n => n.id === montage.id);
		if (index !== -1) {
			copy.montages[index] = montage;
		}

		persistSession(copy);
	};

	const updateNegotiation = (negotiation: Negotiation) => {
		const copy = Utils.copy(session);

		const index = copy.negotiations.findIndex(n => n.id === negotiation.id);
		if (index !== -1) {
			copy.negotiations[index] = negotiation;
		}

		persistSession(copy);
	};

	// A mini's move can also change its encounter (the squares its hero or monster has moved), so both are saved together
	const updateMap = (map: TacticalMap, encounter?: Encounter) => {
		const copy = Utils.copy(session);

		const index = copy.tacticalMaps.findIndex(tm => tm.id === map.id);
		if (index !== -1) {
			copy.tacticalMaps[index] = map;
		}

		if (encounter) {
			const encounterIndex = copy.encounters.findIndex(e => e.id === encounter.id);
			if (encounterIndex !== -1) {
				copy.encounters[encounterIndex] = encounter;
			}
		}

		persistSession(copy);
	};

	const updateRegionMap = (map: RegionMap) => {
		const copy = Utils.copy(session);

		const index = copy.regionMaps.findIndex(rm => rm.id === map.id);
		if (index !== -1) {
			copy.regionMaps[index] = map;
		}

		persistSession(copy);
	};

	const updateCounter = (counter: Counter) => {
		const copy = Utils.copy(session);

		const index = copy.counters.findIndex(c => c.id === counter.id);
		if (index !== -1) {
			copy.counters[index] = counter;
		}

		persistSession(copy);
	};

	// Finish an element; finishing an encounter can earn the party hero tokens
	const finishSessionElement = (id: string, heroTokens = 0) => {
		const copy = Utils.copy(session);
		copy.heroTokens = HeroTokenLogic.sanitizeCount(copy.heroTokens + heroTokens);

		copy.encounters = copy.encounters.filter(e => e.id !== id);
		copy.montages = copy.montages.filter(m => m.id !== id);
		copy.negotiations = copy.negotiations.filter(n => n.id !== id);
		copy.tacticalMaps = copy.tacticalMaps.filter(tm => tm.id !== id);
		copy.regionMaps = copy.regionMaps.filter(rm => rm.id !== id);
		copy.counters = copy.counters.filter(c => c.id !== id);

		if (copy.playerViewID === id) {
			copy.playerViewID = null;
		}

		persistSession(copy);

		const options = AdventureLogic.getContentOptions(copy);
		return options.length > 0 ? options[0].id : null;
	};

	return {
		startEncounter,
		startMontage,
		startNegotiation,
		startMap,
		startRegionMap,
		startCounter,
		updateEncounter,
		updateMontage,
		updateNegotiation,
		updateMap,
		updateRegionMap,
		updateCounter,
		finishSessionElement
	};
};
