import { DEFAULT_EDIT_DAY_TIME_ZONE, localDate, nextEditDay } from '../edit-days.ts';
import { type JsonObject, hashOf, isObject } from '../json.ts';
import { gunzipSync, gzipSync } from 'node:zlib';
import { packHero, unpackHero } from './hero-packing.ts';
import type { DatabaseSync } from 'node:sqlite';
import { mergeHero } from '../merge.ts';
import { transaction } from '../db/database.ts';

export type RevisionSource = 'device' | 'import' | 'restore';

export interface HeroRow {
	room_id: string;
	id: string;
	seat_id: string;
	data: string;
	hash: string;
	rev: number;
	created_rev: number;
	updated_at: string;
	deleted_at: string | null;
}

export interface RevisionRow {
	rev: number;
	hash: string;
	source: RevisionSource;
	seat_id: string | null;
	device_id: string | null;
	sid: string | null;
	created_at: string;
	// The edit day this is the restore point for, or null if it isn't one
	restore_point_for: string | null;
}

export interface RejectedSaveRow {
	id: number;
	seat_id: string | null;
	device_id: string | null;
	reason: HistoryProblem;
	created_at: string;
}

export type HistoryProblem = 'damaged' | 'missing';

// Thrown when the history a save or restore needs can't be used: it's damaged, or it's no longer kept.
// A save that throws this has changed nothing.
export class HistoryError extends Error {
	problem: HistoryProblem;

	constructor(problem: HistoryProblem, message: string, options?: ErrorOptions) {
		super(message, options);
		this.name = 'HistoryError';
		this.problem = problem;
	}
}

// A stored revision or merge copy: the whole hero, or with a body_hash, only the part that isn't in that body
interface StoredCopy {
	data: Uint8Array;
	body_hash: string | null;
}

interface SessionWriteRow {
	rev: number;
	// Null when the session's copy is the revision itself
	data: Uint8Array | null;
	body_hash: string | null;
	// Null for copies from before migration 005
	data_hash: string | null;
}

export interface RejectedSaveInput {
	roomId: string;
	heroId: string;
	seatId: string | null;
	deviceId: string | null;
	// The hero without its _syncSteel stamp
	data: JsonObject;
	reason: HistoryProblem;
}

export interface HeroWriter {
	seatId: string | null;
	deviceId: string | null;
	sid: string | null;
	source: RevisionSource;
}

export interface SaveHeroInput {
	roomId: string;
	id: string;
	ownerSeatId: string;
	// The hero without its _syncSteel stamp
	data: JsonObject;
	stampRev: number | null;
	writer: HeroWriter;
	// Runs on the hero as it will be stored (after any merge), with the live hero before it (none for a new
	// hero). If it throws, the save changes nothing and the error reaches the caller.
	check?: (data: JsonObject, previous: JsonObject | undefined) => void;
}

export interface SaveHeroResult {
	changed: boolean;
	rev: number;
	// The live revision before this save: 0 for a new or re-created hero
	previousRev: number;
	stampRev: number | null;
	sessionRev: number | null;
	// The merge base: the later of the stamp and the session's own last write
	baseRev: number | null;
	// The stored hero differs from what the client sent, because the merge kept other devices' changes
	merged: boolean;
	// Parts both this save and another device changed; this save won them
	conflicts: string[];
	warning: string | null;
}

export interface Retention {
	// Always keep this many of each hero's latest revisions
	keepLast: number;
	// Beyond those, keep each day's last revision for this many days
	dailyDays: number;
	// Forget a session's last write after this long; its refresh token has expired by then
	sessionDays: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Each hero keeps this many of its latest rejected saves
export const REJECTED_SAVES_KEPT = 5;

// Each hero keeps a restore point from before each of this many edit days
export const RESTORE_POINTS_KEPT = 3;

// Keeps the latest revisions, each day's last one within the daily window, and restore points. The subquery runs for each
// older revision, so it relies on the hero_revisions_day index (migration 004).
export const PRUNE_REVISIONS_SQL = `
	DELETE FROM hero_revisions AS r
	WHERE r.room_id = :room AND r.hero_id = :hero AND r.rev <= :latest - :keepLast
	AND r.restore_point_for IS NULL
	AND NOT (
		r.created_at >= :cutoff
		AND r.rev = (
			SELECT MAX(d.rev) FROM hero_revisions AS d
			WHERE d.room_id = r.room_id AND d.hero_id = r.hero_id AND substr(d.created_at, 1, 10) = substr(r.created_at, 1, 10)
		)
	)`;

// Runs on every save too. Each lookup relies on its table's body index (migration 005).
export const PRUNE_BODIES_SQL = `
	DELETE FROM hero_bodies AS b
	WHERE b.room_id = :room AND b.hero_id = :hero
	AND NOT EXISTS (
		SELECT 1 FROM hero_revisions AS r
		WHERE r.room_id = b.room_id AND r.hero_id = b.hero_id AND r.body_hash = b.hash
	)
	AND NOT EXISTS (
		SELECT 1 FROM hero_session_writes AS w
		WHERE w.room_id = b.room_id AND w.hero_id = b.hero_id AND w.body_hash = b.hash
	)`;

const zip = (value: unknown) => gzipSync(JSON.stringify(value));

const unzip = (data: Uint8Array) => JSON.parse(gunzipSync(data).toString('utf8')) as unknown;

const describeError = (error: unknown) => error instanceof Error ? error.message : String(error);

export const createHeroStore = (
	db: DatabaseSync,
	now: () => number,
	retention: Retention,
	// Called in the same transaction as each change (store/activity.ts)
	recordChange: () => void,
	log: (line: string) => void = () => undefined,
	timeZone = DEFAULT_EDIT_DAY_TIME_ZONE
) => {
	const iso = (ms: number) => new Date(ms).toISOString();

	const sql = {
		get: db.prepare('SELECT * FROM heroes WHERE room_id = ? AND id = ?'),
		listRoom: db.prepare('SELECT * FROM heroes WHERE room_id = ? AND deleted_at IS NULL ORDER BY rowid'),
		listSeat: db.prepare('SELECT * FROM heroes WHERE room_id = ? AND seat_id = ? AND deleted_at IS NULL ORDER BY rowid'),
		listDeleted: db.prepare('SELECT * FROM heroes WHERE room_id = ? AND deleted_at IS NOT NULL ORDER BY deleted_at DESC'),
		listAll: db.prepare('SELECT * FROM heroes WHERE room_id = ? ORDER BY rowid'),
		upsert: db.prepare(`
			INSERT INTO heroes (room_id, id, seat_id, data, hash, rev, created_rev, updated_at, deleted_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)
			ON CONFLICT (room_id, id) DO UPDATE SET
				seat_id = excluded.seat_id, data = excluded.data, hash = excluded.hash, rev = excluded.rev,
				created_rev = excluded.created_rev, updated_at = excluded.updated_at, deleted_at = NULL`),
		softDelete: db.prepare('UPDATE heroes SET deleted_at = ?, updated_at = ? WHERE room_id = ? AND id = ? AND deleted_at IS NULL'),
		insertRevision: db.prepare(`
			INSERT INTO hero_revisions (room_id, hero_id, rev, data, hash, source, seat_id, device_id, sid, created_at, body_hash, edit_day)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
		getEditDay: db.prepare('SELECT hash, created_at, edit_day FROM hero_revisions WHERE room_id = ? AND hero_id = ? AND rev = ?'),
		setRestorePoint: db.prepare('UPDATE hero_revisions SET data = ?, body_hash = ?, restore_point_for = ? WHERE room_id = ? AND hero_id = ? AND rev = ?'),
		clearRestorePoint: db.prepare('UPDATE hero_revisions SET restore_point_for = NULL WHERE room_id = ? AND hero_id = ? AND rev = ?'),
		listOldRestorePoints: db.prepare(`
			SELECT rev, hash, data, body_hash FROM hero_revisions WHERE room_id = ? AND hero_id = ? AND restore_point_for IS NOT NULL
			ORDER BY rev DESC LIMIT -1 OFFSET ${RESTORE_POINTS_KEPT}`),
		listRevisions: db.prepare('SELECT rev, hash, source, seat_id, device_id, sid, created_at, restore_point_for FROM hero_revisions WHERE room_id = ? AND hero_id = ? ORDER BY rev DESC'),
		getRevision: db.prepare('SELECT data, hash, body_hash FROM hero_revisions WHERE room_id = ? AND hero_id = ? AND rev = ?'),
		pruneRevisions: db.prepare(PRUNE_REVISIONS_SQL),
		getBody: db.prepare('SELECT data FROM hero_bodies WHERE room_id = ? AND hero_id = ? AND hash = ?'),
		insertBody: db.prepare('INSERT INTO hero_bodies (room_id, hero_id, hash, data) VALUES (?, ?, ?, ?)'),
		pruneBodies: db.prepare(PRUNE_BODIES_SQL),
		getSessionWrite: db.prepare('SELECT rev, data, body_hash, data_hash FROM hero_session_writes WHERE room_id = ? AND hero_id = ? AND sid = ?'),
		putSessionWrite: db.prepare(`
			INSERT INTO hero_session_writes (room_id, hero_id, sid, rev, data, updated_at, body_hash, data_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT (room_id, hero_id, sid) DO UPDATE SET
				rev = excluded.rev, data = excluded.data, updated_at = excluded.updated_at,
				body_hash = excluded.body_hash, data_hash = excluded.data_hash`),
		pruneSessionWrites: db.prepare('DELETE FROM hero_session_writes WHERE room_id = ? AND hero_id = ? AND updated_at < ?'),
		clearSessionWrites: db.prepare('DELETE FROM hero_session_writes WHERE room_id = ? AND hero_id = ?'),
		listRejected: db.prepare('SELECT id, seat_id, device_id, reason, created_at FROM hero_rejected_saves WHERE room_id = ? AND hero_id = ? ORDER BY id DESC'),
		getRejected: db.prepare('SELECT data, hash FROM hero_rejected_saves WHERE room_id = ? AND hero_id = ? AND id = ?'),
		newestRejected: db.prepare('SELECT hash FROM hero_rejected_saves WHERE room_id = ? AND hero_id = ? ORDER BY id DESC LIMIT 1'),
		insertRejected: db.prepare(`
			INSERT INTO hero_rejected_saves (room_id, hero_id, seat_id, device_id, reason, hash, created_at, data)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?)`),
		pruneRejected: db.prepare(`
			DELETE FROM hero_rejected_saves WHERE room_id = :room AND hero_id = :hero AND id NOT IN (
				SELECT id FROM hero_rejected_saves WHERE room_id = :room AND hero_id = :hero ORDER BY id DESC LIMIT ${REJECTED_SAVES_KEPT}
			)`)
	};

	const get = (roomId: string, id: string) => sql.get.get(roomId, id) as HeroRow | undefined;

	const describeBase = (live: HeroRow | undefined, existing: HeroRow | undefined, baseRev: number | null) => {
		if (!live && existing) {
			return 're-creates a deleted hero';
		}
		if (!live) {
			return null;
		}
		if (baseRev === null) {
			return 'no base for an update';
		}
		if (baseRev < live.created_rev) {
			return `base predates this hero's re-creation at rev ${live.created_rev}`;
		}
		if (baseRev < live.rev) {
			return `stale base (current was rev ${live.rev})`;
		}
		return null;
	};

	const getBody = (roomId: string, heroId: string, hash: string) => {
		return (sql.getBody.get(roomId, heroId, hash) as { data: Uint8Array } | undefined)?.data;
	};

	// A copy of the hero to store as a revision or merge copy, after storing its body if that's new. The copy is
	// rebuilt from exactly what will be stored, and stored whole instead if that doesn't give the same hero.
	// Only packing is allowed to fail here: a database error must still undo the save.
	const storeCopy = (roomId: string, heroId: string, hero: JsonObject, hash: string): StoredCopy => {
		let packed: { body: JsonObject, data: Uint8Array, bodyHash: string } | undefined;
		let problem = '';
		try {
			const { body, part } = packHero(hero);
			packed = { body: body, data: zip(part), bodyHash: hashOf(body) };
		} catch (error) {
			problem = describeError(error);
		}
		if (packed) {
			const stored = getBody(roomId, heroId, packed.bodyHash);
			let bodyData = stored;
			let matches = false;
			try {
				bodyData ??= zip(packed.body);
				matches = hashOf(unpackHero(unzip(bodyData), unzip(packed.data))) === hash;
				problem = 'the rebuilt hero is different';
			} catch (error) {
				problem = describeError(error);
			}
			if (matches && bodyData) {
				if (!stored) {
					sql.insertBody.run(roomId, heroId, packed.bodyHash, bodyData);
				}
				return { data: packed.data, body_hash: packed.bodyHash };
			}
		}
		log(`  WARNING: stored a whole copy of hero ${heroId}, because a compact one couldn't be used: ${problem}`);
		return { data: zip(hero), body_hash: null };
	};

	// Damaged history is never treated as missing, or used
	const readCopy = (roomId: string, heroId: string, copy: StoredCopy, hash: string | null, label: string): JsonObject => {
		const bodyData = copy.body_hash === null ? null : getBody(roomId, heroId, copy.body_hash);
		let problem = 'its hash is different';
		let cause: unknown;
		try {
			if (bodyData === undefined) {
				throw new Error('its body is missing');
			}
			const hero = bodyData === null ? unzip(copy.data) : unpackHero(unzip(bodyData), unzip(copy.data));
			if (!isObject(hero)) {
				throw new Error('it isn\'t a hero');
			}
			if ((hash === null) || (hashOf(hero) === hash)) {
				return hero;
			}
		} catch (error) {
			problem = describeError(error);
			cause = error;
		}
		throw new HistoryError('damaged', `${label} of hero ${heroId} is damaged: ${problem}`, { cause: cause });
	};

	// Undefined if the revision isn't kept. Throws a HistoryError if it's damaged.
	const getRevisionData = (roomId: string, heroId: string, rev: number) => {
		const row = sql.getRevision.get(roomId, heroId, rev) as (StoredCopy & { hash: string }) | undefined;
		return row ? readCopy(roomId, heroId, row, row.hash, `rev ${rev}`) : undefined;
	};

	// Undefined if it isn't one of this hero's rejected saves. Throws a HistoryError if it's damaged.
	const getRejectedData = (roomId: string, heroId: string, rejectedId: number) => {
		const row = sql.getRejected.get(roomId, heroId, rejectedId) as { data: Uint8Array, hash: string } | undefined;
		return row ? readCopy(roomId, heroId, { data: row.data, body_hash: null }, row.hash, `rejected save ${rejectedId}`) : undefined;
	};

	// Restore points past the limit become ordinary revisions, which may be kept for months, so they're made
	// compact again. A damaged one is left as it is: it can't be compacted, and shouldn't stop a save.
	const releaseRestorePoints = (roomId: string, heroId: string) => {
		const old = sql.listOldRestorePoints.all(roomId, heroId) as unknown as (StoredCopy & { rev: number, hash: string })[];
		old.forEach(row => {
			let hero: JsonObject;
			try {
				hero = readCopy(roomId, heroId, row, row.hash, `restore point rev ${row.rev}`);
			} catch (error) {
				if (!(error instanceof HistoryError)) {
					throw error;
				}
				log(`  WARNING: ${error.message}, so it wasn't made compact`);
				sql.clearRestorePoint.run(roomId, heroId, row.rev);
				return;
			}
			const copy = storeCopy(roomId, heroId, hero, row.hash);
			sql.setRestorePoint.run(copy.data, copy.body_hash, null, roomId, heroId, row.rev);
		});
	};

	// The edit day of a change to this hero. If it's a new one, the hero as it was becomes a restore point, stored
	// whole from the main hero. A device's save can't go ahead unless that matches the revision. A restore or
	// import still can, without a restore point: it may be what fixes the damage.
	const startEditDay = (existing: HeroRow | undefined, source: RevisionSource, nowMs: number) => {
		const latest = existing ? sql.getEditDay.get(existing.room_id, existing.id, existing.rev) as { hash: string, created_at: string, edit_day: string | null } | undefined : undefined;
		if (!existing || !latest) {
			return nextEditDay(null, nowMs, timeZone);
		}
		const lastChangeAt = Date.parse(latest.created_at);
		const previousDay = latest.edit_day ?? localDate(lastChangeAt, timeZone);
		const editDay = nextEditDay({ day: previousDay, lastChangeAt: lastChangeAt }, nowMs, timeZone);
		if (editDay === previousDay) {
			return editDay;
		}

		let matches = false;
		let cause: unknown;
		try {
			matches = hashOf(JSON.parse(existing.data)) === latest.hash;
		} catch (error) {
			cause = error;
		}
		if (matches) {
			sql.setRestorePoint.run(gzipSync(existing.data), null, editDay, existing.room_id, existing.id, existing.rev);
			releaseRestorePoints(existing.room_id, existing.id);
			return editDay;
		}
		const problem = `hero ${existing.id} doesn't match its rev ${existing.rev}`;
		if (source === 'device') {
			throw new HistoryError('damaged', problem, { cause: cause });
		}
		log(`  WARNING: ${problem}, so there's no restore point from before ${editDay}`);
		return editDay;
	};

	// A device's save is merged three ways against its base (report §4.4, merge.ts). Imports and restores
	// replace the hero. So does a device save that names no base, or one from before the hero was re-created;
	// both are logged as warnings. If the base it needs is damaged or no longer kept, the save throws a
	// HistoryError instead, because replacing the hero could undo another device's changes.
	//
	// The base is what the saving copy started from. Forge Steel ignores the response to a save, so a copy
	// carries the stamp it was loaded with; if this session has saved since, its copy starts from that save
	// instead (spike finding 2). When that save was merged, the session's copy is what it sent, not the
	// merged revision, so the server keeps what it sent as its base.
	const save = (input: SaveHeroInput): SaveHeroResult => transaction(db, () => {
		const nowMs = now();
		const timestamp = iso(nowMs);
		const { roomId, id, writer } = input;
		const existing = get(roomId, id);
		const live = (existing && (existing.deleted_at === null)) ? existing : undefined;
		const sessionRow = writer.sid ? sql.getSessionWrite.get(roomId, id, writer.sid) as SessionWriteRow | undefined : undefined;
		const sessionRev = sessionRow ? sessionRow.rev : null;
		const fromSession = (sessionRow !== undefined) && ((input.stampRev === null) || (sessionRow.rev > input.stampRev));
		const baseRev = fromSession ? sessionRev : input.stampRev;
		const bases = { stampRev: input.stampRev, sessionRev: sessionRev, baseRev: baseRev };

		let data = input.data;
		let conflicts: string[] = [];
		let warning = writer.source === 'device' ? describeBase(live, existing, baseRev) : null;
		const sent = fromSession && sessionRow.data ? { data: sessionRow.data, body_hash: sessionRow.body_hash } : null;
		const needsMerge = (writer.source === 'device') && live && (baseRev !== null) && (baseRev >= live.created_rev) && ((baseRev < live.rev) || (sent !== null));
		if (needsMerge) {
			const base = sent && sessionRow
				? readCopy(roomId, id, sent, sessionRow.data_hash, `the merge copy for rev ${sessionRow.rev}`)
				: getRevisionData(roomId, id, baseRev);
			if (!base) {
				throw new HistoryError('missing', `base rev ${baseRev} of hero ${id} is no longer kept (current is rev ${live.rev})`);
			}
			const result = mergeHero(base, JSON.parse(live.data) as JsonObject, input.data);
			data = result.merged;
			conflicts = result.conflicts;
			warning = null;
		}
		input.check?.(data, live ? JSON.parse(live.data) as JsonObject : undefined);
		const sentHash = hashOf(input.data);
		const hash = data === input.data ? sentHash : hashOf(data);
		const merged = hash !== sentHash;

		// Unchanged, such as a device re-saving a hero it was just sent. This doesn't count as the session's
		// write: the session's other copies may be older, and must still merge against what they were based on.
		if (live && (live.hash === hash)) {
			return { changed: false, rev: live.rev, previousRev: live.rev, ...bases, merged: merged, conflicts: conflicts, warning: null };
		}

		const editDay = startEditDay(existing, writer.source, nowMs);
		const rev = (existing ? existing.rev : 0) + 1;
		const createdRev = live ? live.created_rev : rev;
		sql.upsert.run(roomId, id, input.ownerSeatId, JSON.stringify(data), hash, rev, createdRev, timestamp);
		const copy = storeCopy(roomId, id, data, hash);
		sql.insertRevision.run(roomId, id, rev, copy.data, hash, writer.source, writer.seatId, writer.deviceId, writer.sid, timestamp, copy.body_hash, editDay);
		// After a merge, the session's copy is what it sent (an open drawer keeps saving from it), not this revision
		if (writer.sid) {
			const sentCopy = merged ? storeCopy(roomId, id, input.data, sentHash) : null;
			sql.putSessionWrite.run(roomId, id, writer.sid, rev, sentCopy?.data ?? null, timestamp, sentCopy?.body_hash ?? null, sentCopy ? sentHash : null);
		}

		sql.pruneRevisions.run({
			room: roomId,
			hero: id,
			latest: rev,
			keepLast: retention.keepLast,
			cutoff: iso(nowMs - (retention.dailyDays * DAY_MS))
		});
		sql.pruneSessionWrites.run(roomId, id, iso(nowMs - (retention.sessionDays * DAY_MS)));
		sql.pruneBodies.run({ room: roomId, hero: id });
		recordChange();

		return { changed: true, rev: rev, previousRev: live ? live.rev : 0, ...bases, merged: merged, conflicts: conflicts, warning: warning };
	});

	// Keeps a save that threw a HistoryError, so the GM can recover it. Call it after the save has been undone.
	// Sending the same hero again keeps only one copy.
	const keepRejected = (input: RejectedSaveInput) => transaction(db, () => {
		const { roomId, heroId } = input;
		const hash = hashOf(input.data);
		const newest = sql.newestRejected.get(roomId, heroId) as { hash: string } | undefined;
		if (newest?.hash === hash) {
			return;
		}
		sql.insertRejected.run(roomId, heroId, input.seatId, input.deviceId, input.reason, hash, iso(now()), zip(input.data));
		sql.pruneRejected.run({ room: roomId, hero: heroId });
		recordChange();
	});

	return {
		get: get,
		// Live heroes only; a null seat lists the whole room
		list: (roomId: string, seatId: string | null) => {
			return (seatId === null ? sql.listRoom.all(roomId) : sql.listSeat.all(roomId, seatId)) as unknown as HeroRow[];
		},
		listDeleted: (roomId: string) => sql.listDeleted.all(roomId) as unknown as HeroRow[],
		listAll: (roomId: string) => sql.listAll.all(roomId) as unknown as HeroRow[],
		save: save,
		keepRejected: keepRejected,
		// Soft delete: the row keeps its revision number, so re-creating the hero continues from it
		softDelete: (roomId: string, id: string) => transaction(db, () => {
			const timestamp = iso(now());
			const deleted = sql.softDelete.run(timestamp, timestamp, roomId, id).changes > 0;
			if (deleted) {
				sql.clearSessionWrites.run(roomId, id);
				sql.pruneBodies.run({ room: roomId, hero: id });
				recordChange();
			}
			return deleted;
		}),
		listRevisions: (roomId: string, heroId: string) => sql.listRevisions.all(roomId, heroId) as unknown as RevisionRow[],
		getRevisionData: getRevisionData,
		listRejected: (roomId: string, heroId: string) => sql.listRejected.all(roomId, heroId) as unknown as RejectedSaveRow[],
		getRejectedData: getRejectedData
	};
};

export type HeroStore = ReturnType<typeof createHeroStore>;
