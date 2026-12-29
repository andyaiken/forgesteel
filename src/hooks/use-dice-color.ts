import { getClientID, usePlayerJoinContext } from '@/hooks/use-player-join';
import { useOptions } from '@/contexts/data-context';

/**
 * The colour the 3D dice are thrown in, as hex, and whether the user can choose it.
 * A player who has joined a director's session throws dice of the colour they have at the table, so there it isn't theirs to set.
 */
export const useDiceColor = () => {
	const options = useOptions();
	const connection = usePlayerJoinContext();
	const joined = !!connection?.joined;
	const player = joined ? connection.participants.find(p => p.id === getClientID()) : undefined;

	// (Until the director's app has given them a colour, a player's dice are the colour they'd otherwise be)
	return { color: player?.color || options.diceColor, canChoose: !joined };
};
