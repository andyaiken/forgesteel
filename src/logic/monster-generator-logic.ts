import { Characteristic } from '@/enums/characteristic';
import { Collections } from '@/utils/collections';
import { FactoryLogic } from '@/logic/factory-logic';
import { Feature } from '@/models/feature';
import { FeatureLogic } from '@/logic/feature-logic';
import { Monster } from '@/models/monster';
import { MonsterFeatureCategory } from '@/enums/monster-feature-category';
import { MonsterGroup } from '@/models/monster-group';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { Utils } from '@/utils/utils';

export interface MonsterSource {
	monster: Monster;
	group: MonsterGroup;
}

export interface MonsterGenerateRequest {
	level: number;
	organization: MonsterOrganizationType;
	role: MonsterRoleType;
}

export interface MonsterGenerateResult {
	monster: Monster;
	/** The monsters it was generated from */
	sources: MonsterSource[];
	/** What the sources have in common with the request, such as 'level 3 platoon harriers' */
	match: string;
	/** Whether some sources were of a different level, organization or role, so damage and potencies were rescaled */
	rescaled: boolean;
}

interface SourceFilter {
	level: boolean;
	organization: boolean;
	role: boolean;
}

// The fewest monsters it takes to have a distribution to draw from
const MIN_SOURCES = 2;

const CHARACTERISTICS = [ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ];
const CHARACTERISTIC_LETTERS: Record<string, Characteristic> = {
	M: Characteristic.Might,
	A: Characteristic.Agility,
	R: Characteristic.Reason,
	I: Characteristic.Intuition,
	P: Characteristic.Presence
};

// Plain text under these keys is data, not rules text, so it's never renamed
const SKIPPED_KEYS = [ 'id', 'type', 'keywords', 'usage', 'cost', 'characteristic' ];

/**
 * Generates a new monster for a monster group, from the published monsters most like the one asked for.
 */
export class MonsterGeneratorLogic {
	/**
	 * Generates a monster of the given level, organization and role for the group.
	 * Stats the rules fix (EV, Stamina, free strike) come from the suggested stats; the rest (characteristics, size, speed, features)
	 * are drawn from similar monsters, whose features are renamed for the new monster and rescaled if they came from a different kind of monster.
	 * Returns null if there are no monsters to generate from.
	 */
	static generate = (group: MonsterGroup, request: MonsterGenerateRequest, candidates: MonsterSource[], rng: () => number = Math.random): MonsterGenerateResult | null => {
		const found = MonsterGeneratorLogic.findSources(request, candidates.filter(c => c.group.id !== group.id));
		if (!found) {
			return null;
		}

		const { sources, filter } = found;

		const groupNames = MonsterGeneratorLogic.getGroupNames(group.name);
		const roleName = request.role === MonsterRoleType.NoRole ? request.organization : request.role;
		const name = `${groupNames.singular} ${roleName}`.trim();

		const monster = FactoryLogic.createMonster({
			id: Utils.guid(),
			name: name,
			level: request.level,
			role: FactoryLogic.createMonsterRole(request.organization, request.role),
			keywords: MonsterGeneratorLogic.getKeywords(group),
			encounterValue: 0,
			size: Utils.copy(Collections.draw(sources, rng).monster.size),
			speed: Utils.copy(Collections.draw(sources, rng).monster.speed),
			stamina: Collections.draw(sources, rng).monster.stamina,
			stability: Collections.draw(sources, rng).monster.stability,
			freeStrikeDamage: Collections.draw(sources, rng).monster.freeStrikeDamage,
			characteristics: FactoryLogic.createCharacteristics(
				...(CHARACTERISTICS.map(ch => MonsterLogic.getCharacteristic(Collections.draw(sources, rng).monster, ch)) as [ number, number, number, number, number ])
			),
			features: []
		});

		// The rules fix these, so they come from the suggested stats rather than the sources
		const stats = MonsterLogic.getSuggestedStats(monster);
		monster.encounterValue = stats.ev;
		if (stats.stamina > 0) {
			monster.stamina = stats.stamina;
		}
		monster.freeStrikeDamage = stats.freeStrikeDamage;
		MonsterGeneratorLogic.setHighestCharacteristic(monster, stats.highestCharacteristic);

		if (request.organization === MonsterOrganizationType.Minion) {
			const bonuses = sources.map(s => s.monster.withCaptain).filter(b => !!b);
			monster.withCaptain = bonuses.length > 0 ? Utils.copy(Collections.draw(bonuses, rng)) : null;
		}

		const categories = [
			MonsterFeatureCategory.Text,
			MonsterFeatureCategory.DamageMod,
			MonsterFeatureCategory.Signature,
			MonsterFeatureCategory.Action,
			MonsterFeatureCategory.Maneuver,
			MonsterFeatureCategory.Trigger,
			MonsterFeatureCategory.Villain,
			MonsterFeatureCategory.Other
		];
		categories.forEach(category => {
			const pool = sources.flatMap(s => s.monster.features
				.filter(f => FeatureLogic.getFeatureCategory(f) === category)
				.map(f => ({ feature: f, source: s })));
			let count = Math.round(pool.length / sources.length);
			if ((category === MonsterFeatureCategory.Signature) && (pool.length > 0)) {
				count = Math.max(count, 1);
			}

			const names: string[] = [];
			Collections.shuffle([ ...pool ], rng)
				.filter(item => {
					// Don't take two features of the same name (two monsters can share a trait)
					const key = item.feature.name.toLowerCase();
					if (names.includes(key)) {
						return false;
					}
					names.push(key);
					return true;
				})
				.slice(0, count)
				.forEach(item => monster.features.push(MonsterGeneratorLogic.adaptFeature(item.feature, item.source, monster, groupNames)));
		});

		return {
			monster: monster,
			sources: sources,
			match: MonsterGeneratorLogic.describeFilter(request, filter),
			rescaled: sources.some(s => (s.monster.level !== request.level) || (s.monster.role.organization !== request.organization) || (s.monster.role.type !== request.role))
		};
	};

	/**
	 * Finds the monsters to generate from: those of the same level, organization and role if there are enough,
	 * otherwise loosening the match a step at a time.
	 */
	static findSources = (request: MonsterGenerateRequest, candidates: MonsterSource[]) => {
		// Minions, leaders and solos are built so differently that they only ever draw on their own kind
		const strictOrganization = [ MonsterOrganizationType.Minion, MonsterOrganizationType.Leader, MonsterOrganizationType.Solo ].includes(request.organization);

		const filters: SourceFilter[] = [
			{ level: true, organization: true, role: true },
			{ level: true, organization: true, role: false },
			...(strictOrganization ? [] : [ { level: true, organization: false, role: true } ]),
			{ level: false, organization: true, role: true },
			{ level: false, organization: true, role: false }
		];

		for (const filter of filters) {
			const sources = candidates.filter(c => MonsterGeneratorLogic.matches(c.monster, request, filter));
			if (sources.length >= MIN_SOURCES) {
				return { sources: sources, filter: filter };
			}
		}

		return null;
	};

	private static matches = (monster: Monster, request: MonsterGenerateRequest, filter: SourceFilter) => {
		if (filter.level && (monster.level !== request.level)) {
			return false;
		}
		if (filter.organization && (monster.role.organization !== request.organization)) {
			return false;
		}
		if (filter.role && (monster.role.type !== request.role)) {
			return false;
		}
		// Even a loose match keeps to monsters that are built like normal monsters
		const normal = [ MonsterOrganizationType.Minion, MonsterOrganizationType.Horde, MonsterOrganizationType.Platoon, MonsterOrganizationType.Elite, MonsterOrganizationType.Leader, MonsterOrganizationType.Solo ];
		return normal.includes(monster.role.organization);
	};

	private static describeFilter = (request: MonsterGenerateRequest, filter: SourceFilter) => {
		const parts: string[] = [];
		if (filter.level) {
			parts.push(`level ${request.level}`);
		}
		if (filter.organization) {
			parts.push(request.organization.toLowerCase());
		}
		parts.push(filter.role ? MonsterGeneratorLogic.pluralize(request.role.toLowerCase()) : 'monsters');
		return parts.join(' ');
	};

	/**
	 * The keywords most of the group's monsters share; a new group has none to go on.
	 */
	private static getKeywords = (group: MonsterGroup) => {
		if (group.monsters.length === 0) {
			return [];
		}

		const keywords = Collections.distinct(group.monsters.flatMap(m => m.keywords), k => k);
		return keywords
			.filter(k => group.monsters.filter(m => m.keywords.includes(k)).length * 2 >= group.monsters.length)
			.sort();
	};

	/**
	 * Sets the monster's highest characteristic to the suggested value, keeping the others no higher than it.
	 */
	private static setHighestCharacteristic = (monster: Monster, highest: number) => {
		const max = Math.max(...monster.characteristics.map(ch => ch.value));
		monster.characteristics.forEach(ch => {
			if (ch.value === max) {
				ch.value = highest;
			} else {
				ch.value = Math.min(ch.value, highest);
			}
		});
	};

	///////////////////////////////////////////////////////////////////////////

	/**
	 * Copies a feature from a source monster for the new monster: with new IDs, the source's names swapped for the new monster's,
	 * and its power rolls' damage, bonus and potencies set for the new monster.
	 */
	static adaptFeature = (feature: Feature, source: MonsterSource, target: Monster, targetGroupNames: { singular: string, plural: string }): Feature => {
		const copy = Utils.copy(feature);

		const sourceStats = MonsterLogic.getSuggestedStats(source.monster);
		const targetStats = MonsterLogic.getSuggestedStats(target);
		const sourceHighest = Math.max(...source.monster.characteristics.map(ch => ch.value));
		const targetHighest = Math.max(...target.characteristics.map(ch => ch.value));

		const ratios = [
			MonsterGeneratorLogic.getRatio(sourceStats.damage.tier1, targetStats.damage.tier1),
			MonsterGeneratorLogic.getRatio(sourceStats.damage.tier2, targetStats.damage.tier2),
			MonsterGeneratorLogic.getRatio(sourceStats.damage.tier3, targetStats.damage.tier3)
		];

		const rename = MonsterGeneratorLogic.getRenamer(source, target, targetGroupNames);

		const visit = (value: unknown): unknown => {
			if (Array.isArray(value)) {
				return value.map(visit);
			}

			if (value && (typeof value === 'object')) {
				const obj = value as Record<string, unknown>;
				const isPowerRoll = [ 'tier1', 'tier2', 'tier3' ].every(k => typeof obj[k] === 'string');

				Object.keys(obj).forEach(key => {
					if (key === 'id') {
						obj[key] = Utils.guid();
						return;
					}
					// Only plain values are skipped: an ability's type holds its trigger text, which is renamed
					const isPlain = (typeof obj[key] === 'string') || (Array.isArray(obj[key]) && (obj[key] as unknown[]).every(x => typeof x === 'string'));
					if (SKIPPED_KEYS.includes(key) && isPlain) {
						return;
					}

					let v = visit(obj[key]);
					if (isPowerRoll && (typeof v === 'string') && [ 'tier1', 'tier2', 'tier3' ].includes(key)) {
						const ratio = ratios[[ 'tier1', 'tier2', 'tier3' ].indexOf(key)];
						v = MonsterGeneratorLogic.shiftPotencies(MonsterGeneratorLogic.scaleDamage(v, ratio), targetHighest - sourceHighest);
					}
					obj[key] = v;
				});

				// A monster's power rolls add their highest characteristic
				if (isPowerRoll && (typeof obj.bonus === 'number') && (obj.bonus === sourceHighest)) {
					obj.bonus = targetHighest;
				}

				return obj;
			}

			if (typeof value === 'string') {
				return rename(value);
			}

			return value;
		};

		return visit(copy) as Feature;
	};

	private static getRatio = (from: number, to: number) => {
		return (from > 0) && (to > 0) ? to / from : 1;
	};

	/**
	 * Scales each 'N damage' (or 'N fire damage', and so on) in power roll tier text.
	 */
	static scaleDamage = (text: string, ratio: number) => {
		if (ratio === 1) {
			return text;
		}

		return text.replace(/\b(\d+)(\s+[a-z]+)?(\s+damage)\b/gi, (_match, n: string, type: string | undefined, damage: string) => {
			const value = Math.max(1, Math.round(parseInt(n, 10) * ratio));
			return `${value}${type || ''}${damage}`;
		});
	};

	/**
	 * Shifts each potency ('M < 2', 'A<1') by the given amount, not going below 0.
	 */
	static shiftPotencies = (text: string, delta: number) => {
		if (delta === 0) {
			return text;
		}

		return text.replace(/\b([MARIP])(\s*)<(\s*)(-?\d+)/g, (_match, letter: string, before: string, after: string, n: string) => {
			if (!CHARACTERISTIC_LETTERS[letter]) {
				return _match;
			}
			const value = Math.max(0, parseInt(n, 10) + delta);
			return `${letter}${before}<${after}${value}`;
		});
	};

	///////////////////////////////////////////////////////////////////////////

	/**
	 * The singular and plural forms of a group name: 'Orcs' gives 'Orc' and 'Orcs', 'Elves' gives 'Elf' and 'Elves'.
	 */
	static getGroupNames = (groupName: string) => {
		const name = groupName.trim();
		const singular = MonsterGeneratorLogic.singularize(name);
		const plural = singular === name ? MonsterGeneratorLogic.pluralize(name) : name;
		return { singular: singular, plural: plural };
	};

	private static singularize = (word: string) => {
		if (/ves$/i.test(word)) {
			return word.replace(/ves$/i, 'f');
		}
		if (/[^aeiou]ies$/i.test(word)) {
			return word.replace(/ies$/i, 'y');
		}
		if (/(s|x|ch|sh)es$/i.test(word)) {
			return word.replace(/es$/i, '');
		}
		if (/[^s]s$/i.test(word)) {
			return word.replace(/s$/i, '');
		}
		return word;
	};

	private static pluralize = (word: string) => {
		if (/[^aeiou]y$/i.test(word)) {
			return word.replace(/y$/i, 'ies');
		}
		if (/(s|x|ch|sh)$/i.test(word)) {
			return `${word}es`;
		}
		return `${word}s`;
	};

	/**
	 * Gives a function that swaps the source monster's names in a piece of text for the new monster's:
	 * its full name, the part of its name that isn't the group's ('the bloodrunner'), and its group's name.
	 * Names in bold are other monsters (summons, mostly) and are left alone.
	 */
	static getRenamer = (source: MonsterSource, target: Monster, targetGroupNames: { singular: string, plural: string }) => {
		const sourceGroup = MonsterGeneratorLogic.getGroupNames(source.group.name);
		const groupWords = [ sourceGroup.singular, sourceGroup.plural ].flatMap(n => n.toLowerCase().split(/\s+/));

		const sourceOwn = source.monster.name.split(/\s+/).filter(w => !groupWords.includes(w.toLowerCase())).join(' ');
		const targetOwn = target.name.split(/\s+/).filter(w => !targetGroupNames.singular.toLowerCase().split(/\s+/).includes(w.toLowerCase())).join(' ') || target.name;

		// Where two of these are the same word ('Haunt' is both a full name and the monster's own name), the first wins,
		// so the monster's own name comes first: rules text says 'the haunt', which should become 'the harrier'
		const pairs: { from: string, to: string }[] = [];
		if (sourceOwn) {
			pairs.push({ from: sourceOwn, to: targetOwn });
			// A monster with a two-word name is often called by the last word alone
			const lastWord = sourceOwn.split(' ').pop()!;
			if ((lastWord !== sourceOwn) && (lastWord.length > 3)) {
				pairs.push({ from: lastWord, to: targetOwn });
			}
		}
		pairs.push(
			{ from: source.monster.name, to: target.name },
			{ from: sourceGroup.plural, to: targetGroupNames.plural },
			{ from: sourceGroup.singular, to: targetGroupNames.singular }
		);

		const usable = Collections.distinct(pairs.filter(p => p.from.length > 1), p => p.from.toLowerCase())
			.sort((a, b) => b.from.length - a.from.length);
		if (usable.length === 0) {
			return (text: string) => text;
		}

		const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		const regex = new RegExp(`\\b(${usable.map(p => escape(p.from)).join('|')})\\b`, 'gi');

		const matchCase = (found: string, replacement: string) => {
			if ((found.length > 1) && (found === found.toUpperCase())) {
				return replacement.toUpperCase();
			}
			if (found[0] === found[0].toUpperCase()) {
				return replacement[0].toUpperCase() + replacement.slice(1);
			}
			return replacement.toLowerCase();
		};

		const renamePart = (part: string) => part.replace(regex, found => {
			const pair = usable.find(p => p.from.toLowerCase() === found.toLowerCase());
			return pair ? matchCase(found, pair.to) : found;
		});

		return (text: string) => text
			.split(/(\*\*[^*]+\*\*)/)
			.map(part => part.startsWith('**') ? part : renamePart(part))
			.join('');
	};
}
