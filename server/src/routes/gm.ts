import { type AppEnv, type Services, createServices } from '../services.ts';
import { HttpError, fail, readObject, requireName } from '../http.ts';
import { buildRoomExport, importRoom, parseRoomExport } from '../room-export.ts';
import { disabledInUse, parseDisabledSourcebooks } from '../sourcebook-rules.ts';
import { generateDeviceToken, generateJoinCode, normalizeJoinCode } from '../secrets.ts';
import { gunzipSync, gzipSync } from 'node:zlib';
import { limitBody, stampHero } from './warehouse.ts';
import { listSnapshots, withUpgradedCopy } from '../snapshots.ts';
import { requireDevice, requireGm } from './auth.ts';
import type { Context } from 'hono';
import { HistoryError } from '../store/heroes.ts';
import { Hono } from 'hono';
import type { JsonObject } from '../json.ts';
import type { RoomExport } from '../room-export.ts';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

const MAX_IMPORT_JSON_BYTES = 200 * 1024 * 1024;

const heroName = (data: JsonObject) => {
	const name = data.name;
	return typeof name === 'string' ? name : '';
};

const fileSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'room';

const sendExport = (c: Context, payload: RoomExport, suffix: string) => {
	const file = gzipSync(JSON.stringify(payload));
	return {
		bytes: file.length,
		response: c.body(new Uint8Array(file), 200, {
			'Content-Type': 'application/gzip',
			'Content-Disposition': `attachment; filename="sync-steel-${fileSlug(payload.room.name)}-${suffix}.json.gz"`
		})
	};
};

// Room management for devices in the GM seat. Phase 2's Sync Steel page in the fork is their UI.
export const gmRoutes = (s: Services) => {
	const app = new Hono<AppEnv>();
	app.use('/gm/*', requireDevice(s), requireGm);

	const findHero = (roomId: string, heroId: string) => {
		const row = s.heroes.get(roomId, heroId);
		if (!row) {
			throw fail(404, 'Not found');
		}
		return row;
	};

	const readHistory = (what: string, read: () => JsonObject | undefined) => {
		let data: JsonObject | undefined;
		try {
			data = read();
		} catch (error) {
			if (!(error instanceof HistoryError)) {
				throw error;
			}
			s.log(`  error: ${error.message}`);
			throw fail(409, `That ${what} is damaged, so it can't be shown or restored. Choose another one.`);
		}
		if (!data) {
			throw fail(404, `That ${what} is no longer kept`);
		}
		return data;
	};

	// Both only find this room's and this hero's own copies
	const readRevision = (roomId: string, heroId: string, rev: unknown) => {
		return readHistory('revision', () => Number.isInteger(rev) ? s.heroes.getRevisionData(roomId, heroId, rev as number) : undefined);
	};

	const readRejected = (roomId: string, heroId: string, rejectedId: unknown) => {
		return readHistory('rejected save', () => Number.isInteger(rejectedId) ? s.heroes.getRejectedData(roomId, heroId, rejectedId as number) : undefined);
	};

	app.get('/gm/room', c => {
		const principal = c.get('principal');
		const room = s.rooms.getRoom(principal.roomId);
		if (!room) {
			throw fail(404, 'Not found');
		}
		const devices = s.rooms.listDevices(room.id);
		const disabled = s.rooms.getDisabledSourcebooks(room.id);
		const heroes = s.heroes.list(room.id, null).map(row => ({ row: row, data: JSON.parse(row.data) as JsonObject }));
		return c.json({
			room: {
				id: room.id,
				name: room.name,
				createdAt: room.created_at,
				codeRotatedAt: room.code_rotated_at,
				lastExportAt: room.last_export_at,
				disabledSourcebooks: disabled
			},
			seats: s.rooms.listSeats(room.id).map(seat => ({
				id: seat.id,
				name: seat.name,
				isGm: seat.is_gm === 1,
				createdAt: seat.created_at,
				devices: devices.filter(device => device.seat_id === seat.id).map(device => ({
					id: device.id,
					label: device.label,
					kind: device.kind,
					createdAt: device.created_at,
					lastUsedAt: device.last_used_at,
					revokedAt: device.revoked_at,
					current: device.id === principal.deviceId
				})),
				heroes: heroes.filter(hero => hero.row.seat_id === seat.id).map(hero => ({
					id: hero.row.id,
					name: heroName(hero.data),
					rev: hero.row.rev,
					updatedAt: hero.row.updated_at,
					// Turned-off sourcebooks it already used, which it keeps
					disabledSourcebookIds: disabledInUse(disabled, hero.data).map(book => book.id)
				}))
			}))
		});
	});

	// Sourcebooks turned off for players (sourcebook-rules.ts). The list replaces the old one.
	app.put('/gm/sourcebooks', limitBody(s.bodyLimits.small), async c => {
		const principal = c.get('principal');
		const body = await readObject(c);
		const disabled = parseDisabledSourcebooks(body.disabled);
		if (!disabled) {
			throw fail(400, 'disabled must be a list of up to 100 sourcebooks, each with an id and a name');
		}
		if (s.rooms.setDisabledSourcebooks(principal.roomId, disabled)) {
			s.rooms.audit({ roomId: principal.roomId, seatId: principal.seatId, deviceId: principal.deviceId, action: 'sourcebooks.changed', detail: { disabled: disabled.map(book => book.name || book.id) } });
			s.events.emit({ type: 'room.sourcebooks', roomId: principal.roomId, disabled: disabled });
		}
		return c.json({ disabled: disabled });
	});

	// The code is stored only as a hash, so the GM sees it when the room is created and each time it's rotated.
	// Rotating doesn't sign out devices that already joined.
	app.post('/gm/join-code', c => {
		const principal = c.get('principal');
		const joinCode = generateJoinCode();
		s.rooms.setJoinCodeHash(principal.roomId, s.hashSecret('join-code', normalizeJoinCode(joinCode) as string));
		s.rooms.audit({ roomId: principal.roomId, seatId: principal.seatId, deviceId: principal.deviceId, action: 'room.code-rotated' });
		return c.json({ joinCode: joinCode });
	});

	// The Owlbear extension's token (Phase 4). The Sync Steel page shows it once, in a connection string the GM
	// pastes into the extension. A room has at most one: a new one disconnects the old.
	app.post('/gm/owlbear', c => {
		const principal = c.get('principal');
		s.rooms.listDevices(principal.roomId)
			.filter(device => (device.kind === 'owlbear') && !device.revoked_at)
			.forEach(device => {
				if (s.rooms.revokeDevice(device.id)) {
					s.events.emit({ type: 'device.revoked', roomId: principal.roomId, deviceId: device.id });
				}
			});
		const token = generateDeviceToken();
		const deviceId = randomUUID();
		s.rooms.createDevice({ id: deviceId, seatId: principal.seatId, tokenHash: s.hashSecret('device', token), label: 'Owlbear', kind: 'owlbear' });
		s.rooms.audit({ roomId: principal.roomId, seatId: principal.seatId, deviceId: principal.deviceId, action: 'owlbear.connected', detail: { deviceId: deviceId } });
		return c.json({ deviceId: deviceId, token: token }, 201);
	});

	app.patch('/gm/seats/:seatId', limitBody(s.bodyLimits.small), async c => {
		const principal = c.get('principal');
		const seat = s.rooms.getSeat(c.req.param('seatId'));
		if (!seat || (seat.room_id !== principal.roomId)) {
			throw fail(404, 'Not found');
		}
		const name = requireName((await readObject(c)).name, 'name');
		const clash = s.rooms.findSeatByName(principal.roomId, name);
		if (clash && (clash.id !== seat.id)) {
			throw fail(409, 'Another seat already has that name');
		}
		s.rooms.renameSeat(seat.id, name);
		s.rooms.audit({ roomId: principal.roomId, seatId: principal.seatId, deviceId: principal.deviceId, action: 'seat.renamed', detail: { seatId: seat.id, from: seat.name, to: name } });
		return c.json({ id: seat.id, name: name, isGm: seat.is_gm === 1 });
	});

	app.delete('/gm/devices/:deviceId', c => {
		const principal = c.get('principal');
		const device = s.rooms.getDevice(c.req.param('deviceId'));
		const seat = device ? s.rooms.getSeat(device.seat_id) : undefined;
		if (!device || !seat || (seat.room_id !== principal.roomId)) {
			throw fail(404, 'Not found');
		}
		if (s.rooms.revokeDevice(device.id)) {
			s.rooms.audit({ roomId: principal.roomId, seatId: principal.seatId, deviceId: principal.deviceId, action: 'device.revoked', detail: { deviceId: device.id, label: device.label, seat: seat.name } });
			s.events.emit({ type: 'device.revoked', roomId: principal.roomId, deviceId: device.id });
		}
		return c.body(null, 204);
	});

	app.get('/gm/heroes/deleted', c => {
		const rows = s.heroes.listDeleted(c.get('principal').roomId);
		return c.json({ data: rows.map(row => ({ id: row.id, name: heroName(JSON.parse(row.data) as JsonObject), seatId: row.seat_id, rev: row.rev, deletedAt: row.deleted_at })) });
	});

	app.get('/gm/heroes/:heroId/revisions', c => {
		const principal = c.get('principal');
		const row = findHero(principal.roomId, c.req.param('heroId'));
		const revisions = s.heroes.listRevisions(principal.roomId, row.id).map(revision => ({
			rev: revision.rev,
			source: revision.source,
			seatId: revision.seat_id,
			deviceId: revision.device_id,
			createdAt: revision.created_at,
			current: revision.rev === row.rev,
			restorePointFor: revision.restore_point_for
		}));
		return c.json({ data: revisions });
	});

	app.get('/gm/heroes/:heroId/revisions/:rev', c => {
		const principal = c.get('principal');
		const rev = Number(c.req.param('rev'));
		return c.json({ data: stampHero(readRevision(principal.roomId, c.req.param('heroId'), rev), rev) });
	});

	// Saves the server couldn't merge, newest first, as they were sent (routes/warehouse.ts)
	app.get('/gm/heroes/:heroId/rejected', c => {
		const principal = c.get('principal');
		const row = findHero(principal.roomId, c.req.param('heroId'));
		const rejected = s.heroes.listRejected(principal.roomId, row.id).map(save => ({
			id: save.id,
			reason: save.reason,
			seatId: save.seat_id,
			deviceId: save.device_id,
			createdAt: save.created_at
		}));
		return c.json({ data: rejected });
	});

	app.get('/gm/heroes/:heroId/rejected/:rejectedId', c => {
		const principal = c.get('principal');
		return c.json({ data: readRejected(principal.roomId, c.req.param('heroId'), Number(c.req.param('rejectedId'))) });
	});

	// Restores a kept revision or a rejected save, or with neither, brings back a deleted hero as it was. Any of
	// them is a new revision.
	app.post('/gm/heroes/:heroId/restore', limitBody(s.bodyLimits.small), async c => {
		const principal = c.get('principal');
		const row = findHero(principal.roomId, c.req.param('heroId'));
		const body = (c.req.header('content-length') ?? '0') === '0' ? {} : await readObject(c);
		let data: JsonObject;
		let from: JsonObject;
		if ((body.rev !== undefined) && (body.rejectedId !== undefined)) {
			throw fail(400, 'Choose a revision or a rejected save to restore, not both');
		} else if (body.rev !== undefined) {
			data = readRevision(principal.roomId, row.id, body.rev);
			from = { fromRev: body.rev };
		} else if (body.rejectedId !== undefined) {
			data = readRejected(principal.roomId, row.id, body.rejectedId);
			from = { fromRejectedId: body.rejectedId };
		} else {
			if (row.deleted_at === null) {
				throw fail(400, 'Say which revision or rejected save to restore');
			}
			data = JSON.parse(row.data) as JsonObject;
			from = { fromRev: row.rev };
		}

		const result = s.heroes.save({
			roomId: principal.roomId,
			id: row.id,
			ownerSeatId: row.seat_id,
			data: data,
			stampRev: null,
			writer: { seatId: principal.seatId, deviceId: principal.deviceId, sid: null, source: 'restore' }
		});
		s.rooms.audit({ roomId: principal.roomId, seatId: principal.seatId, deviceId: principal.deviceId, action: 'hero.restored', detail: { heroId: row.id, name: data.name, ...from, rev: result.rev } });
		if (result.changed) {
			s.events.emit({ type: 'hero.changed', roomId: principal.roomId, heroId: row.id, seatId: row.seat_id, rev: result.rev, sid: null, deviceId: null, merged: false, source: 'restore' });
		}
		return c.json({ rev: result.rev, changed: result.changed });
	});

	app.get('/gm/audit', c => {
		const limit = Math.min(Math.max(Number(c.req.query('limit') ?? 100) || 100, 1), 1000);
		const rows = s.rooms.listAudit(c.get('principal').roomId, limit);
		return c.json({
			data: rows.map(row => ({ id: row.id, at: row.at, seatId: row.seat_id, deviceId: row.device_id, action: row.action, detail: row.detail === null ? null : JSON.parse(row.detail) as unknown }))
		});
	});

	app.get('/gm/export', c => {
		const principal = c.get('principal');
		const payload = buildRoomExport(s, principal.roomId);
		const { bytes, response } = sendExport(c, payload, payload.exportedAt.slice(0, 10));
		s.rooms.markExported(principal.roomId);
		s.rooms.audit({ roomId: principal.roomId, seatId: principal.seatId, deviceId: principal.deviceId, action: 'room.exported', detail: { heroes: payload.heroes.length, bytes: bytes } });
		return response;
	});

	// The server's copies of the database, by edit day. Exporting this room from one gives a file the import below restores.
	app.get('/gm/snapshots', c => {
		const dates = s.snapshotDir ? listSnapshots(s.snapshotDir).map(name => name.slice('sync-steel-'.length, -'.db'.length)) : [];
		return c.json({ data: dates.reverse().map(date => ({ date: date })) });
	});

	app.get('/gm/snapshots/:date/export', c => {
		const principal = c.get('principal');
		const date = c.req.param('date');
		const name = `sync-steel-${date}.db`;
		if (!s.snapshotDir || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !listSnapshots(s.snapshotDir).includes(name)) {
			throw fail(404, 'There\'s no snapshot for that date');
		}

		const payload = withUpgradedCopy(join(s.snapshotDir, name), db => {
			const snapshot = createServices({ db: db, secrets: s.secrets, now: s.now });
			if (!snapshot.rooms.getRoom(principal.roomId)) {
				throw fail(404, 'This room isn\'t in that snapshot');
			}
			return buildRoomExport(snapshot, principal.roomId);
		});
		s.rooms.audit({ roomId: principal.roomId, seatId: principal.seatId, deviceId: principal.deviceId, action: 'room.snapshot-exported', detail: { date: date } });
		return sendExport(c, payload, `${date}-snapshot`).response;
	});

	// Accepts the export file as downloaded (gzipped) or plain JSON. ?dryRun=1 reports what would change.
	app.post('/gm/import', limitBody(s.bodyLimits.import), async c => {
		const principal = c.get('principal');
		const bytes = Buffer.from(await c.req.arrayBuffer());
		let text: string;
		try {
			const isGzip = (bytes[0] === 0x1f) && (bytes[1] === 0x8b);
			text = (isGzip ? gunzipSync(bytes, { maxOutputLength: MAX_IMPORT_JSON_BYTES }) : bytes).toString('utf8');
		} catch {
			throw fail(400, 'The file couldn\'t be decompressed, or it\'s too large');
		}
		let value: unknown;
		try {
			value = JSON.parse(text);
		} catch {
			throw fail(400, 'Invalid JSON');
		}

		const dryRun = [ '1', 'true' ].includes(c.req.query('dryRun') ?? '');
		const summary = importRoom(s, principal, parseRoomExport(value), dryRun);
		s.log(`  room import${dryRun ? ' (dry run)' : ''}: ${JSON.stringify(summary)}`);
		return c.json({ dryRun: dryRun, summary: summary });
	});

	app.all('/gm/*', () => {
		throw new HttpError(404, { message: 'Not found' });
	});

	return app;
};
