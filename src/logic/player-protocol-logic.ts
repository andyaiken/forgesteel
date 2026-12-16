/**
 * Which version of the messages between a director's app and a player's app this build speaks.
 * Both apps must speak the same one; a player whose app doesn't is turned away with a clear reason,
 * rather than half-working.
 */
export class PlayerProtocolLogic {
	/** Increase this whenever a message changes in a way the other app's build couldn't follow */
	static readonly VERSION = 12;

	/**
	 * How another app's version compares to this one.
	 * Apps from before versions were sent don't send one, and count as older.
	 */
	static compare = (theirs: number | undefined): 'same' | 'older' | 'newer' => {
		const version = theirs ?? 0;
		if (version === PlayerProtocolLogic.VERSION) {
			return 'same';
		}
		return version < PlayerProtocolLogic.VERSION ? 'older' : 'newer';
	};
}
