import { PatchOperation } from '@/models/player-message';
import { Utils } from '@/utils/utils';

// Strings that start like this and are at least this long are sent separately, once, rather than inside every update
const ASSET_PREFIX = 'data:';
const ASSET_MIN_LENGTH = 1024;
// What an asset is replaced with, followed by its ID
const ASSET_REFERENCE = 'forgesteel-asset:';

type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject => {
	return (typeof value === 'object') && (value !== null) && !Array.isArray(value);
};

const isAsset = (value: string) => value.startsWith(ASSET_PREFIX) && (value.length >= ASSET_MIN_LENGTH);

/**
 * Keeps players in step with the director with as little data as possible:
 * large embedded files (such as map images) are sent once and referred to by ID,
 * and after the first full copy, only the changes are sent.
 */
export class PlayerSyncLogic {
	/**
	 * The ID for an asset; the same content always gets the same ID.
	 */
	static getAssetID = (data: string) => {
		return `${Utils.hashCode(data).toString(36)}-${data.length.toString(36)}`;
	};

	/**
	 * Replaces every large data URL in a value with a short reference.
	 *
	 * @returns a copy of the value, with the references in place, and the assets it refers to, by ID
	 */
	static extractAssets = <T>(value: T): { value: T, assets: Record<string, string> } => {
		const assets: Record<string, string> = {};

		const walk = (item: unknown): unknown => {
			if (typeof item === 'string') {
				if (isAsset(item)) {
					const id = PlayerSyncLogic.getAssetID(item);
					assets[id] = item;
					return `${ASSET_REFERENCE}${id}`;
				}
				return item;
			}
			if (Array.isArray(item)) {
				return item.map(walk);
			}
			if (isObject(item)) {
				const copy: JsonObject = {};
				Object.entries(item).forEach(([ key, child ]) => copy[key] = walk(child));
				return copy;
			}
			return item;
		};

		return { value: walk(value) as T, assets: assets };
	};

	/**
	 * Puts the assets back in a value that came from extractAssets.
	 *
	 * @param getAsset looks up an asset's content by ID
	 * @returns a copy of the value with the assets in place, and the IDs of any that getAsset didn't have
	 */
	static restoreAssets = <T>(value: T, getAsset: (id: string) => string | undefined): { value: T, missing: string[] } => {
		const missing = new Set<string>();

		const walk = (item: unknown): unknown => {
			if (typeof item === 'string') {
				if (item.startsWith(ASSET_REFERENCE)) {
					const id = item.substring(ASSET_REFERENCE.length);
					const data = getAsset(id);
					if (data === undefined) {
						missing.add(id);
					}
					return data ?? '';
				}
				return item;
			}
			if (Array.isArray(item)) {
				return item.map(walk);
			}
			if (isObject(item)) {
				const copy: JsonObject = {};
				Object.entries(item).forEach(([ key, child ]) => copy[key] = walk(child));
				return copy;
			}
			return item;
		};

		return { value: walk(value) as T, missing: [ ...missing ] };
	};

	/**
	 * The changes that turn one JSON value into another.
	 *
	 * Objects are compared key by key. Arrays of the same length are compared item by item;
	 * an array that has changed length is replaced whole.
	 */
	static diff = (before: unknown, after: unknown): PatchOperation[] => {
		const operations: PatchOperation[] = [];

		const walk = (a: unknown, b: unknown, path: (string | number)[]) => {
			if (a === b) {
				return;
			}

			if (Array.isArray(a) && Array.isArray(b)) {
				if (a.length !== b.length) {
					operations.push({ path: path, value: b });
					return;
				}
				b.forEach((item, n) => walk(a[n], item, [ ...path, n ]));
				return;
			}

			if (isObject(a) && isObject(b)) {
				Object.keys(a).forEach(key => {
					if ((a[key] !== undefined) && (b[key] === undefined)) {
						operations.push({ path: [ ...path, key ], remove: true });
					}
				});
				Object.keys(b).forEach(key => {
					if (b[key] === undefined) {
						return;
					}
					if (a[key] === undefined) {
						operations.push({ path: [ ...path, key ], value: b[key] });
					} else {
						walk(a[key], b[key], [ ...path, key ]);
					}
				});
				return;
			}

			operations.push({ path: path, value: b });
		};

		walk(before, after, []);
		return operations;
	};

	/**
	 * Applies changes from diff to a value.
	 *
	 * @returns a changed copy; the value passed in is left alone
	 */
	static applyPatch = <T>(value: T, operations: PatchOperation[]): T => {
		let root: unknown = Utils.copy(value);

		operations.forEach(operation => {
			if (operation.path.length === 0) {
				root = Utils.copy(operation.value);
				return;
			}

			let parent: unknown = root;
			operation.path.slice(0, -1).forEach(step => {
				parent = (parent as Record<string | number, unknown>)[step];
			});
			if ((typeof parent !== 'object') || (parent === null)) {
				throw new Error(`Can't apply a change at ${operation.path.join('.')}`);
			}

			const key = operation.path[operation.path.length - 1];
			const container = parent as Record<string | number, unknown>;
			if (operation.remove) {
				delete container[key];
			} else {
				container[key] = Utils.copy(operation.value);
			}
		});

		return root as T;
	};
}
