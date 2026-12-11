export class ReconnectLogic {
	/**
	 * How long to wait before the next try, after a number of failed tries in a row:
	 * the base delay, doubling with each failure, up to a maximum.
	 *
	 * The delay is spread by up to a fifth either way, so that when something drops everyone at once
	 * (such as the director's tab reloading), players don't all retry at the same moment.
	 *
	 * @param failures how many tries in a row have failed (0 for the first)
	 * @param random a number from 0 to 1; Math.random by default
	 */
	static getDelay = (failures: number, baseMS: number, maxMS: number, random = Math.random()) => {
		const delay = Math.min(baseMS * Math.pow(2, Math.max(0, failures)), maxMS);
		const spread = 0.8 + (random * 0.4);
		return Math.round(delay * spread);
	};
}
