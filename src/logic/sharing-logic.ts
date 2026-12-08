import { Inflate, deflateSync } from 'fflate';

import { Element } from '@/models/element';
import { Encounter } from '@/models/encounter';
import { Item } from '@/models/item';
import { ItemType } from '@/enums/item-type';
import { Monster } from '@/models/monster';
import { SharingDictionary } from '@/logic/sharing-dictionary';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { SourcebookType } from '@/enums/sourcebook-type';
import { Title } from '@/models/title';
import { UpdateLogic } from '@/logic/update/update-logic';
import { Utils } from '@/utils/utils';

/*
 * What a code can carry. Not every kind of library element is here: monster groups run to
 * thousands of characters even compressed, so they stay on file export, and a single monster
 * is only shareable because a retainer is stored on the hero rather than referenced.
 *
 * An encounter is small enough because it does not hold its monsters; each slot points at one
 * by ID. That only works if the recipient has the same sourcebooks, so the code also names
 * anything it points at in a homebrew sourcebook, to say what is missing at the other end.
 */
export type SharedElementKind = 'item' | 'title' | 'monster' | 'encounter';

const KINDS: SharedElementKind[] = [ 'item', 'title', 'monster', 'encounter' ];

/** Something an encounter points at in one of the sender's homebrew sourcebooks */
export interface SharedReference {
	id: string;
	type: 'monster' | 'terrain' | 'item';
	name: string;
	sourcebook: string;
};

export interface SharedElement {
	kind: SharedElementKind;
	item: Item | null;
	title: Title | null;
	monster: Monster | null;
	encounter: Encounter | null;
	references: SharedReference[];
};

interface SharedEncounter {
	encounter: Encounter;
	references: SharedReference[];
};

/*
 * Discord cuts a message off at 2000 characters, and it is the tightest of the chat apps a
 * code is likely to be pasted into. A code longer than this still works - decode strips
 * whitespace, so it can be sent in pieces and pasted back together - but it stops being the
 * one-paste operation the format is for, which is worth warning about.
 */
export const MAX_CHAT_CODE_LENGTH = 2000;

const PREFIX = 'FS1';
const SEPARATOR = '.';
const MAX_DECODED_BYTES = 1024 * 1024;
const MAX_INPUT_CHUNK = 4 * 1024;
const TOO_MUCH_DATA = 'That code contains far too much data.';

/**
 * Turns an item or a title into a short piece of text which can be pasted into a chat message,
 * and turns that text back into an item or a title.
 *
 * The code looks like this:
 *
 *     FS1.item.zVqxTsMwFPyViKkMkXAJUjuiTkjAAIxdEictxWmD2ODruXfPSRxwoFLVqmuc2LH93vndncMVtJAxP1J...22ik1nbuc80
 *     |   |    |                                                                                        |
 *     |   |    |                                                                                        checksum
 *     |   |    JSON, deflated against the shared dictionary, base64url encoded
 *     |   what kind of thing this is
 *     format version
 *
 * The dictionary in sharing-dictionary.ts is what keeps these short - it takes roughly a third
 * off, and more for anything close to a book item. It is also why the format version matters:
 * a code can only be read by a copy of Forge Steel holding the same dictionary.
 */
export class SharingLogic {
	/**
	 * The sourcebooks are only needed for an encounter, to name what it uses from homebrew.
	 */
	static encode = async (kind: SharedElementKind, element: Element, sourcebooks: Sourcebook[] = []): Promise<string> => {
		let copy: unknown = Utils.copy(element);

		if (kind === 'title') {
			// The recipient should choose their own feature
			(copy as Title).selectedFeatureID = '';
		}

		if (kind === 'encounter') {
			const encounter = SharingLogic.prepareEncounter(copy as Encounter);
			copy = {
				encounter: encounter,
				references: SharingLogic.getReferences(encounter, sourcebooks)
			} as SharedEncounter;
		}

		const json = JSON.stringify(copy);
		const payload = SharingLogic.toBase64Url(SharingLogic.deflate(json));

		return [ PREFIX, kind, payload, SharingLogic.getChecksum(payload) ].join(SEPARATOR);
	};

	static decode = async (code: string): Promise<SharedElement> => {
		const parts = code.replace(/\s/g, '').split(SEPARATOR);

		if (!parts[0].startsWith('FS')) {
			throw new Error('That does not look like a Forge Steel code.');
		}

		if (parts.length !== 4) {
			throw new Error('That code is incomplete or garbled; make sure you copied all of it.');
		}

		const [ prefix, kind, payload, checksum ] = parts;

		if (prefix !== PREFIX) {
			throw new Error('That code was made with a newer version of Forge Steel.');
		}

		if (!KINDS.includes(kind as SharedElementKind)) {
			throw new Error(`Forge Steel cannot import a ${kind} code here.`);
		}

		if (checksum !== SharingLogic.getChecksum(payload)) {
			throw new Error('That code is incomplete or garbled; make sure you copied all of it.');
		}

		let element: unknown;
		try {
			element = JSON.parse(SharingLogic.inflate(SharingLogic.fromBase64Url(payload)));
		} catch (ex) {
			const tooMuch = (ex instanceof Error) && (ex.message === TOO_MUCH_DATA);
			throw new Error(tooMuch ? TOO_MUCH_DATA : 'That code is damaged and cannot be read.', { cause: ex });
		}

		switch (kind as SharedElementKind) {
			case 'item':
				return SharingLogic.readItem(element as Item);
			case 'title':
				return SharingLogic.readTitle(element as Title);
			case 'monster':
				return SharingLogic.readMonster(element as Monster);
			case 'encounter':
				return SharingLogic.readEncounter(element as SharedEncounter);
		}
	};

	static getKind = (code: string): SharedElementKind | null => {
		const kind = code.replace(/\s/g, '').split(SEPARATOR)[1];
		return KINDS.includes(kind as SharedElementKind) ? kind as SharedElementKind : null;
	};

	/**
	 * Lists what a shared encounter points at that these sourcebooks do not have. Anything the
	 * sender named is listed by name; anything else is counted, since all we have is its ID.
	 */
	static getMissingContent = (encounter: Encounter, references: SharedReference[], sourcebooks: Sourcebook[]) => {
		const monsterIDs = new Set(SourcebookLogic.getMonsterGroups(sourcebooks).flatMap(mg => mg.monsters).map(m => m.id));
		const terrainIDs = new Set(SourcebookLogic.getTerrains(sourcebooks).map(t => t.id));
		const itemIDs = new Set(SourcebookLogic.getItems(sourcebooks).map(i => i.id));

		const wanted: { id: string, type: SharedReference['type'] }[] = [];
		encounter.groups.flatMap(g => g.slots).forEach(slot => {
			wanted.push({ id: slot.monsterID, type: 'monster' });
			slot.customization.itemIDs.forEach(id => wanted.push({ id: id, type: 'item' }));
		});
		encounter.terrain.forEach(slot => wanted.push({ id: slot.terrainID, type: 'terrain' }));

		const missing: SharedReference[] = [];
		wanted
			.filter(w => {
				switch (w.type) {
					case 'monster':
						return !monsterIDs.has(w.id);
					case 'terrain':
						return !terrainIDs.has(w.id);
					case 'item':
						return !itemIDs.has(w.id);
				}
			})
			.forEach(w => {
				if (!missing.some(m => m.id === w.id)) {
					missing.push(references.find(r => r.id === w.id) || { id: w.id, type: w.type, name: '', sourcebook: '' });
				}
			});

		return missing;
	};

	// #region Reading

	private static readItem = (item: Item): SharedElement => {
		if (!item || (typeof item !== 'object') || (typeof item.name !== 'string') || !Object.values(ItemType).includes(item.type)) {
			throw new Error('That code does not contain an item.');
		}

		UpdateLogic.updateItem(item);

		return { kind: 'item', item: item, title: null, monster: null, encounter: null, references: [] };
	};

	private static readTitle = (title: Title): SharedElement => {
		if (!title || (typeof title !== 'object') || (typeof title.name !== 'string') || (typeof title.echelon !== 'number')) {
			throw new Error('That code does not contain a title.');
		}

		UpdateLogic.updateTitle(title);

		return { kind: 'title', item: null, title: title, monster: null, encounter: null, references: [] };
	};

	private static readMonster = (monster: Monster): SharedElement => {
		if (!monster || (typeof monster !== 'object') || (typeof monster.name !== 'string') || !monster.role || (typeof monster.level !== 'number')) {
			throw new Error('That code does not contain a monster.');
		}

		UpdateLogic.updateMonster(monster);

		return { kind: 'monster', item: null, title: null, monster: monster, encounter: null, references: [] };
	};

	private static readEncounter = (shared: SharedEncounter): SharedElement => {
		const encounter = shared ? shared.encounter : null;
		if (!encounter || (typeof encounter !== 'object') || (typeof encounter.name !== 'string') || !Array.isArray(encounter.groups) || !Array.isArray(encounter.terrain)) {
			throw new Error('That code does not contain an encounter.');
		}

		UpdateLogic.updateEncounter(encounter);

		const references = Array.isArray(shared.references)
			? shared.references.filter(r => r && (typeof r.id === 'string') && (typeof r.name === 'string'))
			: [];

		return { kind: 'encounter', item: null, title: null, monster: null, encounter: encounter, references: references };
	};

	// #endregion

	// #region Encounters

	/**
	 * Strips an encounter back to its design: the monster and terrain copies are made again when
	 * it is started, and anything left over from running it means nothing to someone else.
	 */
	private static prepareEncounter = (encounter: Encounter) => {
		encounter.groups.forEach(g => {
			g.encounterState = 'ready';
			g.slots.forEach(s => {
				s.monsters = [];
				s.state = {
					staminaDamage: 0,
					staminaTemp: 0,
					recoveriesUsed: 0,
					conditions: [],
					reactionUsed: false,
					hidden: false,
					defeated: false,
					captainID: undefined
				};
			});
		});
		encounter.terrain.forEach(t => t.terrain = []);
		encounter.heroes = [];
		if (encounter.party) {
			// A folder of heroes is the sender's own; the numbers still say who it was built for
			delete encounter.party.heroFolder;
		}
		encounter.initiative = undefined;
		encounter.round = 0;
		encounter.malice = 0;
		encounter.additionalTurnsTaken = [];
		encounter.hiddenMaliceFeatures = [];

		return encounter;
	};

	private static getReferences = (encounter: Encounter, sourcebooks: Sourcebook[]) => {
		const references: SharedReference[] = [];
		const add = (reference: SharedReference) => {
			if (!references.some(r => r.id === reference.id)) {
				references.push(reference);
			}
		};

		sourcebooks
			.filter(sb => sb.type === SourcebookType.Homebrew)
			.forEach(sb => {
				const monsters = sb.monsterGroups.flatMap(mg => mg.monsters);

				encounter.groups.flatMap(g => g.slots).forEach(slot => {
					const monster = monsters.find(m => m.id === slot.monsterID);
					if (monster) {
						add({ id: monster.id, type: 'monster', name: monster.name, sourcebook: sb.name });
					}
					slot.customization.itemIDs.forEach(id => {
						const item = sb.items.find(i => i.id === id);
						if (item) {
							add({ id: item.id, type: 'item', name: item.name, sourcebook: sb.name });
						}
					});
				});

				encounter.terrain.forEach(slot => {
					const terrain = sb.terrain.find(t => t.id === slot.terrainID);
					if (terrain) {
						add({ id: terrain.id, type: 'terrain', name: terrain.name, sourcebook: sb.name });
					}
				});
			});

		return references;
	};

	// #endregion

	// #region Plumbing

	private static getChecksum = (payload: string) => {
		return Utils.hashCode(payload).toString(36);
	};

	private static deflate = (text: string) => {
		return deflateSync(new TextEncoder().encode(text), { level: 9, dictionary: SharingDictionary });
	};

	private static inflate = (bytes: Uint8Array) => {
		const chunks: Uint8Array[] = [];
		let length = 0;

		const stream = new Inflate({ dictionary: SharingDictionary });
		stream.ondata = chunk => {
			length += chunk.length;
			if (length > MAX_DECODED_BYTES) {
				throw new Error(TOO_MUCH_DATA);
			}

			chunks.push(chunk);
		};

		// Fed in slices rather than all at once, so that a code which claims to hold a gigabyte
		// trips the limit above after a few kilobytes instead of after the allocation.
		for (let n = 0; n < bytes.length; n += MAX_INPUT_CHUNK) {
			const end = Math.min(n + MAX_INPUT_CHUNK, bytes.length);
			stream.push(bytes.subarray(n, end), end === bytes.length);
		}

		const data = new Uint8Array(length);
		let offset = 0;
		chunks.forEach(chunk => {
			data.set(chunk, offset);
			offset += chunk.length;
		});

		return new TextDecoder().decode(data);
	};

	private static toBase64Url = (bytes: Uint8Array) => {
		let binary = '';
		bytes.forEach(b => binary += String.fromCharCode(b));

		return btoa(binary)
			.replace(/\+/g, '-')
			.replace(/\//g, '_')
			.replace(/=+$/, '');
	};

	private static fromBase64Url = (text: string) => {
		const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
		const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
		const binary = atob(padded);

		const bytes = new Uint8Array(binary.length);
		for (let n = 0; n < binary.length; ++n) {
			bytes[n] = binary.charCodeAt(n);
		}

		return bytes;
	};

	// #endregion
};
