import { FightLogic, FightMoment } from '@/logic/fight-logic';
import { Session, SharedFight } from '@/models/session';
import { FactionType } from '@/enums/faction-type';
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
	// Whether it goes without an announcement
	quiet: boolean;
}

// What's being announced. The number tells one announcement from the next
interface Announcement {
	number: number;
	type: 'turn' | FightMoment['type'];
	text: string;
	own: boolean;
}

/**
 * Says whose turn it is, for a moment, when that changes: on the second screen, and on a connected player's own device
 * (where their own turn is announced as theirs). It announces a fight's big moments too: which side acts first, and who has won.
 */
export const TurnBanner = (props: Props) => {
	const actor = getActor(props.session, props.heroID ?? null);
	const turn = actor ? actor.key : '';
	const fights = props.session.fights ?? [];
	const key = JSON.stringify([ turn, fights ]);

	// It shows for something that happens while this is on screen, not for what was already so
	const [ seen, setSeen ] = useState<{ key: string, turn: string, fights: SharedFight[], shows: number, announcement: Announcement | null }>({ key: key, turn: turn, fights: fights, shows: 0, announcement: null });
	const [ finished, setFinished ] = useState(0);
	if (seen.key !== key) {
		const moment = FightLogic.getMoment(seen.fights, fights);
		// Who has won isn't cut short by a turn
		const ending = !!seen.announcement && [ 'victory', 'defeat' ].includes(seen.announcement.type) && (finished !== seen.announcement.number);
		let announcement = seen.announcement;
		if (moment) {
			announcement = { number: seen.shows + 1, type: moment.type, text: moment.text, own: false };
		} else if ((seen.turn !== turn) && !ending) {
			if (actor && !actor.quiet) {
				announcement = { number: seen.shows + 1, type: 'turn', text: actor.text, own: actor.own };
			} else if (announcement && (announcement.type === 'turn')) {
				// That turn's over
				announcement = null;
			}
		}
		setSeen({ key: key, turn: turn, fights: fights, shows: Math.max(announcement?.number ?? 0, seen.shows), announcement: announcement });
	}

	const announcement = seen.announcement;
	if (!announcement || (finished === announcement.number)) {
		return null;
	}

	return (
		<div key={announcement.number} className={`turn-banner ${announcement.type} ${announcement.own ? 'own' : ''}`} role='status' onAnimationEnd={() => setFinished(announcement.number)}>
			{announcement.text}
		</div>
	);
};

const getActor = (session: Session, heroID: string | null): Actor | null => {
	const getHero = (id: string, name: string) => ({ key: id, text: id === heroID ? 'Your turn' : `${name || 'A hero'}'s turn`, own: id === heroID, quiet: false });
	const getGroup = (id: string, side: 'monsters' | 'allies', again: boolean, stepped: boolean) => ({
		key: again ? `${id} again` : id,
		text: `The ${side}' turn${again ? ' again' : ''}`,
		own: false,
		// An undo or a redo doesn't announce a second turn
		quiet: again && stepped
	});

	// With a map showing: whoever is acting in the fight that's on it
	const map = session.tacticalMaps.find(tm => tm.id === session.playerViewID);
	if (map) {
		const encounterIDs = new Set(map.items.map(item => (item.type === 'mini') && item.content ? item.content.encounterID : null));
		for (const encounter of session.encounters.filter(e => encounterIDs.has(e.id))) {
			const acting = encounter.heroes.find(h => h.state.encounterState === 'current');
			if (acting) {
				return getHero(acting.id, acting.name);
			}
			const group = encounter.groups.find(g => g.encounterState === 'current');
			if (group) {
				const fight = session.fights?.find(f => f.id === encounter.id);
				return getGroup(group.id, group.faction === FactionType.Ally ? 'allies' : 'monsters', !!fight?.acting?.again, !!fight?.stepped);
			}
		}
		return null;
	}

	// With the party showing: whoever is acting in the fight they're in. (The heroes here come from the director's hero list, which may not know)
	if (!session.party) {
		return null;
	}
	const fight = session.fights?.find(f => f.acting);
	if (fight?.acting) {
		const { id, side, name, again } = fight.acting;
		return side === 'hero' ? getHero(id, name) : getGroup(id, side, again, fight.stepped);
	}
	const acting = session.party.heroes.find(h => h.state.encounterState === 'current');
	return acting ? getHero(acting.id, acting.name) : null;
};
