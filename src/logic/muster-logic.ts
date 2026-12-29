import { Encounter } from '@/models/encounter';
import { FactionType } from '@/enums/faction-type';
import { Format } from '@/utils/format';
import { MonsterLogic } from '@/logic/monster-logic';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { Size } from '@/models/size';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { getEncounterGroupColor } from '@/data/encounter-group-colors';

export interface MusterMini {
	// The same mini has the same key from one change of the encounter to the next
	id: string;
	name: string;
	initials: string;
	picture: string | null;
	role: MonsterRoleType;
	size: Size;
}

export interface MusterGroup {
	id: string;
	label: string;
	color: string | null;
	reinforcements: boolean;
	minis: MusterMini[];
}

// Everything is measured in squares: x goes to the right, and z towards the viewer
export interface MusterRect {
	x: number;
	z: number;
	width: number;
	depth: number;
}

export interface MusterLayout {
	table: MusterRect | null;
	mats: (MusterRect & { group: MusterGroup })[];
	// (Where the middle of each mini goes)
	places: { mini: MusterMini, x: number, z: number }[];
}

interface Block {
	group: MusterGroup;
	width: number;
	depth: number;
	height: number;
	places: { mini: MusterMini, x: number, z: number }[];
}

// A row at the front of each group's mat, for its label
const LABEL_DEPTH = 1;
const GAP = 1;
const EDGE = 0.5;
// How far off the edge of the table the reinforcements wait
const OFF_TABLE = 1.5;
// How much of the ground's depth is seen, looking down on it at an angle
const FORESHORTENING = 0.64;

/**
 * Lays an encounter out on a table as minis, each group together on a mat of its own.
 */
export class MusterLogic {
	// The groups that will be in the fight with this many heroes, with a mini for every monster (each minion of a squad included)
	static getGroups = (encounter: Encounter, sourcebooks: Sourcebook[], heroCount: number): MusterGroup[] => {
		return encounter.groups
			.map((group, n) => {
				const minis = group.slots.flatMap(slot => {
					const monster = SourcebookLogic.getMonster(sourcebooks, slot.monsterID);
					if (!monster) {
						return [];
					}
					const monsterGroup = SourcebookLogic.getMonsterGroup(sourcebooks, slot.monsterID) || undefined;
					const name = MonsterLogic.getMonsterName(monster, monsterGroup);
					const count = (slot.count * MonsterLogic.getRoleMultiplier(monster.role.organization)) + slot.customization.minionCountAdjustment;
					return Array.from({ length: Math.max(count, 0) }, (_, index) => ({
						id: `${slot.id}-${index}`,
						name: name,
						initials: Format.getMonogram(name),
						picture: monster.picture || monsterGroup?.picture || null,
						role: monster.role.type,
						size: monster.size
					}));
				});

				const label = [ group.name || `Group ${n + 1}` ];
				if (group.faction === FactionType.Ally) {
					label.push('Allies');
				}
				if (group.arrivesInRound) {
					label.push(`Round ${group.arrivesInRound}`);
				}

				return {
					id: group.id,
					label: label.join(' · '),
					color: getEncounterGroupColor(group.color)?.value ?? null,
					reinforcements: !!group.arrivesInRound,
					minis: minis,
					included: heroCount >= (group.minHeroCount || heroCount)
				};
			})
			.filter(group => group.included && (group.minis.length > 0))
			.map(group => ({ id: group.id, label: group.label, color: group.color, reinforcements: group.reinforcements, minis: group.minis }));
	};

	// How many squares a mini stands on, each way
	static getSquares = (size: Size) => Math.max(Math.round(size.value), 1);

	// How big the mini itself is, in squares: creatures of size 1 share the same space, but they aren't all as tall
	static getScale = (size: Size) => {
		if (size.value > 1) {
			return size.value;
		}
		switch (size.mod) {
			case 'T':
				return 0.6;
			case 'S':
				return 0.8;
			case 'L':
				return 1.2;
			default:
				return 1;
		}
	};

	/**
	 * Arranges the groups to fill a view of the given shape (its width over its height), with the tallest at the back.
	 * The reinforcements stand to the right, off the edge of the table.
	 */
	static getLayout = (groups: MusterGroup[], aspect: number): MusterLayout => {
		const present = groups.filter(g => !g.reinforcements).map(MusterLogic.getBlock);
		const waiting = groups.filter(g => g.reinforcements).map(MusterLogic.getBlock);

		const layout: MusterLayout = { table: null, mats: [], places: [] };
		const add = (packed: { block: Block, x: number, z: number }[], x: number, z: number) => {
			packed.forEach(p => {
				layout.mats.push({ group: p.block.group, x: x + p.x, z: z + p.z, width: p.block.width, depth: p.block.depth });
				p.block.places.forEach(place => layout.places.push({ mini: place.mini, x: x + p.x + place.x, z: z + p.z + place.z }));
			});
		};

		// Of all the ways to pack them, the best is the one that can be seen from closest
		const mains = present.length > 0 ? MusterLogic.getPackings(present) : [ null ];
		const sides = waiting.length > 0 ? MusterLogic.getPackings(waiting) : [ null ];
		let best = { span: Infinity, main: mains[0], side: sides[0] };
		mains.forEach(main => sides.forEach(side => {
			const width = (main ? main.width + (2 * EDGE) : 0) + (main && side ? OFF_TABLE : 0) + (side?.width ?? 0);
			const depth = Math.max(main?.depth ?? 0, side?.depth ?? 0);
			const height = Math.max(main?.height ?? 0, side?.height ?? 0);
			const span = Math.max(width / aspect, (depth * FORESHORTENING) + height);
			if (span < best.span) {
				best = { span: span, main: main, side: side };
			}
		}));

		if (best.main) {
			layout.table = { x: 0, z: 0, width: best.main.width + (2 * EDGE), depth: best.main.depth + (2 * EDGE) };
			add(best.main.packed, EDGE, EDGE);
		}
		if (best.side) {
			add(best.side.packed, layout.table ? layout.table.width + OFF_TABLE : 0, EDGE);
		}

		return layout;
	};

	// Stands a group's minis in rows, the biggest at the back
	private static getBlock = (group: MusterGroup): Block => {
		const squares = (mini: MusterMini) => MusterLogic.getSquares(mini.size);
		const minis = [ ...group.minis ].sort((a, b) => MusterLogic.getScale(b.size) - MusterLogic.getScale(a.size));
		const area = minis.reduce((sum, m) => sum + (squares(m) ** 2), 0);
		const target = Math.max(Math.ceil(Math.sqrt(area * 1.6)), squares(minis[0]), 2);

		const rows: { minis: MusterMini[], width: number, depth: number }[] = [];
		minis.forEach(mini => {
			const row = rows[rows.length - 1];
			if (row && (row.width + squares(mini) <= target)) {
				row.minis.push(mini);
				row.width += squares(mini);
			} else {
				rows.push({ minis: [ mini ], width: squares(mini), depth: squares(mini) });
			}
		});

		const width = Math.max(...rows.map(r => r.width), 2);
		const places: Block['places'] = [];
		let z = 0;
		rows.forEach(row => {
			// (Whole squares, so that everyone stands on the grid)
			let x = Math.floor((width - row.width) / 2);
			row.minis.forEach(mini => {
				// Smaller ones in the same row stand at the front of it
				places.push({ mini: mini, x: x + (squares(mini) / 2), z: z + row.depth - (squares(mini) / 2) });
				x += squares(mini);
			});
			z += row.depth;
		});

		return { group: group, width: width, depth: z + LABEL_DEPTH, height: MusterLogic.getScale(minis[0].size), places: places };
	};

	// Every way of putting the blocks in rows, in order, from the narrowest to the widest
	private static getPackings = (blocks: Block[]) => {
		const narrowest = Math.max(...blocks.map(b => b.width));
		const widest = blocks.reduce((sum, b) => sum + b.width + GAP, -GAP);
		return Array.from({ length: widest - narrowest + 1 }, (_, n) => MusterLogic.pack(blocks, narrowest + n));
	};

	private static pack = (blocks: Block[], maxWidth: number) => {
		const rows: { blocks: Block[], width: number }[] = [];
		blocks.forEach(block => {
			const row = rows[rows.length - 1];
			if (row && (row.width + GAP + block.width <= maxWidth)) {
				row.blocks.push(block);
				row.width += GAP + block.width;
			} else {
				rows.push({ blocks: [ block ], width: block.width });
			}
		});

		// The tallest go at the back, or they'd hide the rest
		const getHeight = (row: { blocks: Block[] }) => Math.max(...row.blocks.map(b => b.height));
		rows.sort((a, b) => getHeight(b) - getHeight(a));

		const width = Math.max(...rows.map(r => r.width));
		const packed: { block: Block, x: number, z: number }[] = [];
		let z = 0;
		rows.forEach((row, n) => {
			if (n > 0) {
				// Enough room behind the taller ones that they don't hide the labels of the row behind them
				z += Math.max(Math.ceil((getHeight(row) * 0.7) - 0.1), GAP);
			}
			const depth = Math.max(...row.blocks.map(b => b.depth));
			let x = Math.floor((width - row.width) / 2);
			row.blocks.forEach(block => {
				packed.push({ block: block, x: x, z: z + depth - block.depth });
				x += block.width + GAP;
			});
			z += depth;
		});

		return { packed: packed, width: width, depth: z, height: getHeight(rows[0]) };
	};
};
