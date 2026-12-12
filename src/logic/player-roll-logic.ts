import { ChatEntry, ChatParticipant, ChatRoll, ChatRollRequest, RollSpec } from '@/models/player-chat';
import { Characteristic } from '@/enums/characteristic';
import { Collections } from '@/utils/collections';
import { CreatureLogic } from '@/logic/creature-logic';
import { FeatureField } from '@/enums/feature-field';
import { Hero } from '@/models/hero';
import { Random } from '@/utils/random';
import { RollLogic } from '@/logic/roll-logic';
import { RollState } from '@/enums/roll-state';
import { Utils } from '@/utils/utils';

export class PlayerRollLogic {
	/** The dice that can be rolled as plain dice */
	static readonly SIDES = [ 3, 6, 10 ];
	/** The most plain dice that can be rolled at once */
	static readonly MAX_COUNT = 10;
	/** The largest modifier a roller can add (either way) */
	static readonly MAX_MODIFIER = 20;
	/** The saving throw needed when there's no hero to say otherwise */
	static readonly DEFAULT_SAVE = 6;

	/**
	 * A roll as it is described: "Power roll + Might", "Power roll + Reason or Intuition", "Saving throw", "2d6".
	 */
	static describe = (spec: RollSpec) => {
		switch (spec.kind) {
			case 'power': {
				const characteristics = spec.characteristics ?? [];
				return characteristics.length > 0 ? `Power roll + ${characteristics.join(' or ')}` : 'Power roll';
			}
			case 'save':
				return 'Saving throw';
			case 'dice':
				return `${spec.count}d${spec.sides}`;
		}
	};

	/**
	 * Check a roll someone sent; returns a tidy copy, or null if it isn't one that can be rolled.
	 */
	static sanitize = (spec: unknown): RollSpec | null => {
		if (!spec || (typeof spec !== 'object')) {
			return null;
		}
		const s = spec as Partial<RollSpec>;
		switch (s.kind) {
			case 'power': {
				const given = Array.isArray(s.characteristics) ? s.characteristics : [];
				// In the usual order, each once
				const characteristics = Object.values(Characteristic).filter(ch => given.includes(ch));
				return { kind: 'power', characteristics: characteristics, count: 2, sides: 10 };
			}
			case 'save':
				return { kind: 'save', characteristics: [], count: 1, sides: 10 };
			case 'dice': {
				const count = Number(s.count);
				const sides = Number(s.sides);
				if (!Number.isInteger(count) || (count < 1) || (count > PlayerRollLogic.MAX_COUNT) || !PlayerRollLogic.SIDES.includes(sides)) {
					return null;
				}
				return { kind: 'dice', characteristics: [], count: count, sides: sides };
			}
		}
		return null;
	};

	/**
	 * Check a roll state someone sent; anything unknown counts as a standard roll.
	 */
	static sanitizeRollState = (rollState: unknown) => {
		return Object.values(RollState).includes(rollState as RollState) ? rollState as RollState : RollState.Standard;
	};

	/**
	 * Check a modifier someone sent; it's a whole number, within limits.
	 */
	static sanitizeModifier = (modifier: unknown) => {
		const value = Math.round(Number(modifier));
		if (!Number.isFinite(value)) {
			return 0;
		}
		return Math.max(-PlayerRollLogic.MAX_MODIFIER, Math.min(PlayerRollLogic.MAX_MODIFIER, value));
	};

	/**
	 * The characteristic a roller chose, if it's one the roll allows; otherwise the first one it allows (or none).
	 */
	static chooseCharacteristic = (spec: RollSpec, chosen: unknown): Characteristic | null => {
		if (spec.kind !== 'power') {
			return null;
		}
		const allowed = spec.characteristics ?? [];
		return allowed.includes(chosen as Characteristic) ? chosen as Characteristic : (allowed[0] ?? null);
	};

	/**
	 * Of the characteristics a roll allows, the one a hero is best at (the first, if there's no hero, or a tie).
	 */
	static getBestCharacteristic = (spec: RollSpec, values: Partial<Record<Characteristic, number>> | null) => {
		const allowed = spec.characteristics ?? [];
		if (allowed.length === 0) {
			return null;
		}
		return allowed.reduce((best, ch) => ((values?.[ch] ?? 0) > (values?.[best] ?? 0)) ? ch : best, allowed[0]);
	};

	/**
	 * The tier a power roll reaches: by its total, then moved up for a double edge or down for a double bane.
	 */
	static getTier = (total: number, rollState: RollState) => {
		let tier = total <= 11 ? 1 : (total <= 16 ? 2 : 3);
		switch (rollState) {
			case RollState.DoubleEdge:
				tier = Math.min(3, tier + 1);
				break;
			case RollState.DoubleBane:
				tier = Math.max(1, tier - 1);
				break;
		}
		return tier;
	};

	/**
	 * Make a roll.
	 *
	 * @param characteristic for a power roll, the characteristic the roller chose (it must be one the roll allows)
	 * @param hero the roller's hero, if they're playing one; its characteristic or save bonus is added
	 */
	static roll = (spec: RollSpec, characteristic: Characteristic | null, rollState: RollState, modifier: number, hero: Hero | null, rng: () => number = Math.random): ChatRoll => {
		const bonuses: { label: string, value: number }[] = [];
		let dice: number[] = [];
		let tier: number | null = null;
		let critical = false;
		let success: boolean | null = null;
		const state = spec.kind === 'power' ? rollState : RollState.Standard;
		const chosen = PlayerRollLogic.chooseCharacteristic(spec, characteristic);

		switch (spec.kind) {
			case 'power': {
				dice = [ Random.die(10, rng), Random.die(10, rng) ];
				if (chosen && hero) {
					bonuses.push({ label: chosen, value: CreatureLogic.getCharacteristic(hero, chosen) });
				}
				const edge = RollLogic.getBonus(state);
				if (edge !== 0) {
					bonuses.push({ label: edge > 0 ? 'Edge' : 'Bane', value: edge });
				}
				critical = Collections.sum(dice, d => d) >= 19;
				break;
			}
			case 'save':
				dice = [ Random.die(10, rng) ];
				if (hero) {
					bonuses.push({ label: 'Save', value: CreatureLogic.getField(hero, FeatureField.Save) });
				}
				break;
			case 'dice':
				for (let n = 0; n < spec.count; ++n) {
					dice.push(Random.die(spec.sides, rng));
				}
				break;
		}

		if (modifier !== 0) {
			bonuses.push({ label: 'Modifier', value: modifier });
		}

		const shown = bonuses.filter(b => b.value !== 0);
		const total = Collections.sum(dice, d => d) + Collections.sum(shown, b => b.value);
		if (spec.kind === 'power') {
			tier = PlayerRollLogic.getTier(total, state);
		}
		if (spec.kind === 'save') {
			const threshold = hero ? CreatureLogic.getSaveThreshold(hero) : PlayerRollLogic.DEFAULT_SAVE;
			success = total >= (threshold || PlayerRollLogic.DEFAULT_SAVE);
		}

		return {
			spec: spec,
			characteristic: chosen,
			rollState: state,
			dice: dice,
			bonuses: shown,
			total: total,
			tier: tier,
			critical: critical,
			success: success
		};
	};

	/**
	 * A chat entry for a roll nobody asked for, said to everyone.
	 *
	 * @param hero the name of the hero who rolled, if the roller is playing one
	 */
	static createRollEntry = (from: ChatParticipant, roll: ChatRoll, hero: string | null, now = Date.now()): ChatEntry => {
		return {
			id: Utils.guid(),
			sentAt: now,
			from: { ...from },
			to: null,
			text: '',
			hero: hero,
			language: null,
			roll: roll
		};
	};

	/**
	 * A chat entry for the director asking players for a roll, said to everyone; null if no one connected is asked.
	 *
	 * @param participants everyone connected
	 */
	static createRequestEntry = (from: ChatParticipant, spec: RollSpec, rollState: RollState, playerIDs: string[], participants: ChatParticipant[], now = Date.now()): ChatEntry | null => {
		const players = participants.filter(p => playerIDs.includes(p.id) && (p.id !== from.id));
		if (players.length === 0) {
			return null;
		}
		const request: ChatRollRequest = {
			id: Utils.guid(),
			spec: spec,
			rollState: spec.kind === 'power' ? rollState : RollState.Standard,
			players: players.map(p => ({ ...p })),
			results: []
		};
		return {
			id: Utils.guid(),
			sentAt: now,
			from: { ...from },
			to: null,
			text: '',
			hero: null,
			language: null,
			request: request
		};
	};

	/**
	 * Whether a player has answered a request for a roll.
	 */
	static hasAnswered = (request: ChatRollRequest, participantID: string) => {
		return (request.results ?? []).some(r => r.player.id === participantID);
	};

	/**
	 * The requests for a roll a participant has been asked and not yet answered, oldest first.
	 */
	static getPending = (entries: ChatEntry[], participantID: string) => {
		return entries
			.map(e => e.request)
			.filter((r): r is ChatRollRequest => !!r && r.players.some(p => p.id === participantID) && !PlayerRollLogic.hasAnswered(r, participantID));
	};

	/**
	 * The chat entry holding a request this participant has been asked and not yet answered; null if there isn't one.
	 */
	static findPendingEntry = (entries: ChatEntry[], requestID: string, participantID: string) => {
		return entries.find(e => e.request && (e.request.id === requestID) && e.request.players.some(p => p.id === participantID) && !PlayerRollLogic.hasAnswered(e.request, participantID)) ?? null;
	};

	/**
	 * The request's entry with a player's roll added to it.
	 */
	static addResult = (entry: ChatEntry, player: ChatParticipant, hero: string | null, roll: ChatRoll): ChatEntry => {
		if (!entry.request) {
			return entry;
		}
		return {
			...entry,
			request: {
				...entry.request,
				results: [ ...(entry.request.results ?? []), { player: { ...player }, hero: hero, roll: roll } ]
			}
		};
	};
}
