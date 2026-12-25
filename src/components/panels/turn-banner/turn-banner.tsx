import { FactionType } from '@/enums/faction-type';
import { Session } from '@/models/session';
import { useState } from 'react';

import './turn-banner.scss';

interface Props {
	session: Session;
	// For a connected player: the hero they're playing, whose turn is announced as theirs
	heroID?: string | null;
}

interface Actor {
	key: string;
	text: string;
	own: boolean;
}

/**
 * Says whose turn it is, for a moment, when that changes: on the second screen, and on a connected player's own device
 * (where their own turn is announced as theirs).
 */
export const TurnBanner = (props: Props) => {
	const actor = getActor(props.session, props.heroID ?? null);
	const key = actor ? actor.key : '';

	// It shows for a turn that starts while this is on screen, not for one already underway
	const [ seen, setSeen ] = useState<{ key: string, shows: number, actor: Actor | null }>({ key: key, shows: 0, actor: null });
	if (seen.key !== key) {
		setSeen({ key: key, shows: actor ? seen.shows + 1 : seen.shows, actor: actor });
	}
	const [ finished, setFinished ] = useState(0);

	if (!seen.actor || (seen.shows === 0) || (finished === seen.shows)) {
		return null;
	}

	return (
		<div key={seen.shows} className={seen.actor.own ? 'turn-banner own' : 'turn-banner'} role='status' onAnimationEnd={() => setFinished(seen.shows)}>
			{seen.actor.text}
		</div>
	);
};

const getActor = (session: Session, heroID: string | null): Actor | null => {
	const hero = (id: string, name: string) => ({ key: id, text: id === heroID ? 'Your turn' : `${name || 'A hero'}'s turn`, own: id === heroID });

	// With a map showing: whoever is acting in the fight that's on it
	const map = session.tacticalMaps.find(tm => tm.id === session.playerViewID);
	if (map) {
		const encounterIDs = new Set(map.items.map(item => (item.type === 'mini') && item.content ? item.content.encounterID : null));
		for (const encounter of session.encounters.filter(e => encounterIDs.has(e.id))) {
			const acting = encounter.heroes.find(h => h.state.encounterState === 'current');
			if (acting) {
				return hero(acting.id, acting.name);
			}
			const group = encounter.groups.find(g => g.encounterState === 'current');
			if (group) {
				return { key: group.id, text: group.faction === FactionType.Ally ? 'The allies\' turn' : 'The monsters\' turn', own: false };
			}
		}
		return null;
	}

	// With the party showing: the hero who is acting (the monsters' turns aren't known here)
	const acting = session.party ? session.party.heroes.find(h => h.state.encounterState === 'current') : undefined;
	return acting ? hero(acting.id, acting.name) : null;
};
