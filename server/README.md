# Sync Steel server

The backend for the Sync Steel fork (report §4.3–4.5, decisions in [decisions.md](../docs/sync-steel/decisions.md)):
- a Forge Steel Warehouse-compatible API;
- rooms, seats and revocable device tokens;
- hero revisions;
- GM tools: restore, audit, export and import, and database snapshots;
- live sync (Phase 3): the three-way hero merge and the WebSocket hub at `GET /live`;
- hero summaries for the Owlbear extension (Phase 4), over the same hub.

**Stack:**
- Node 26 runs the TypeScript directly. The one build step is the **hero summary bundle**: the fork's `HeroSummaryLogic` and upstream's `HeroLogic`, bundled by `vite.sync-steel-summary.config.ts` into `server/build/hero-summary.mjs` (git-ignored), because Node can't run `src/` itself (enums, `@/` imports). `server/Dockerfile` builds it.
- [Hono](https://hono.dev) on `@hono/node-server` handles HTTP, and its WebSocket support (with [`ws`](https://github.com/websockets/ws)) the live hub.
- Storage is SQLite through the built-in `node:sqlite`, in one database file.

## Run locally

```bash
nvm use 26
npm ci --prefix server                     # Hono, plus dev types
npx vite build --config vite.sync-steel-summary.config.ts   # from the repo root: the hero summary bundle
DEV_SEED=1 npm start --prefix server       # http://localhost:8787
npm run dev --prefix server                # restarts on file changes
```

Without the summary bundle the server still runs, with a warning, but turns the Owlbear extension away (close code 4003). Rebuild it after upstream changes `HeroLogic`.

`DEV_SEED=1` creates a **Dev** room with fixed device tokens:
- `dev-token` (seat "Dev");
- `dev-gm-token` (seat "GM").

The database is `server/.data/dev.db` (git-ignored); delete the folder to start over.

To connect the fork: open the **Sync Steel** page (footer button) in `npm start`, which uses `http://localhost:8787`, and create or join a room. It writes Forge Steel's `ConnectionSettings` with this host and a device token. To use a `DEV_SEED` token instead: Settings → Advanced → Feature Flags `Treat Curve`, then Settings → Connections.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8787` | Listen port (Railway sets it) |
| `DATABASE_PATH` | `server/.data/dev.db` locally; **required** on Railway | The SQLite file, on the volume in production |
| `JWT_SECRET`, `JWT_REFRESH_SECRET`, `TOKEN_HASH_KEY` | fixed development values locally; **required** on Railway (32+ characters, all different) | Signing keys for access and refresh tokens, and the HMAC key for stored secrets. **Changing `TOKEN_HASH_KEY` invalidates every device token, join code and GM key** |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174` (the fork's and the Owlbear extension's dev servers) | Exact origins allowed to make credentialed requests. Production lists `https://syncsteel.app` too (see [railway.md](../docs/sync-steel/railway.md)) |
| `TRUST_PROXY` | off | Read the client IP from `X-Real-IP` (Railway sets it) for rate limits |
| `MAX_ROOMS` | `10` | Room creation is open, so the server holds at most this many rooms |
| `ACCESS_TOKEN_TTL_SECONDS`, `REFRESH_TOKEN_TTL_SECONDS` | 15 minutes, 90 days | Token lifetimes |
| `REVISION_KEEP_LAST`, `REVISION_DAILY_DAYS` | `100`, `90` | Each hero keeps its last N revisions, plus each day's last revision for this many days. Its 3 restore points are kept as well |
| `EDIT_DAY_TIME_ZONE` | `America/New_York` | The time zone for edit days, which decide when a hero gets a restore point and name the database copies (`src/edit-days.ts`). The server won't start if it isn't a valid time zone name |
| `SNAPSHOT_DIR`, `SNAPSHOT_KEEP`, `SNAPSHOT_KEEP_WEEKLY` | `snapshots/` next to the database, `3`, `2` | Whole-database copies: the newest 3, plus one from each of 2 earlier weeks. One is made after 6 hours without changes, or once changes have waited for 24 hours. Checks run at startup and every hour. The folder also holds the copy made before a migration (`before-migration-v<N>.db`, which isn't counted). `SNAPSHOT_KEEP=0` turns both off. If the copy before a migration fails, the server stops without migrating |
| `DEV_SEED` | off | Create the Dev room. Refused in production |
| `SUMMARY_MODULE` | `server/build/hero-summary.mjs` | The hero summary bundle. Required in production: the server won't start without it |

The server counts as **in production** when Railway's variables are present or `NODE_ENV=production`. There it refuses to start without real secrets and a `DATABASE_PATH`.

## API

**Warehouse API** (what Forge Steel's `WarehouseService` calls; shapes match the reference Warehouse):

| Endpoint | Notes |
|---|---|
| `GET /healthz` | `{ version: "1.x" }` |
| `POST /connect` | Bearer device token → `{ access_token, refresh_token }`. Each call starts a session (`sid`) |
| `POST /refresh` | Bearer refresh token → `{ access_token }` |
| `GET /me` | `{ logged_in_as, room, seat }` |
| `GET /data` | The data keys |
| `GET`/`PUT`/`DELETE /data/forgesteel-heroes[/{id}]` | The list takes `?fields=`. Players see their seat's heroes; the GM sees the room's |
| `GET`/`PUT`/`DELETE /data/forgesteel-homebrew-settings[/{id}]` | Shared by the room |
| `GET`/`PUT /data/forgesteel-session`, `/data/forgesteel-hidden-setting-ids` | Per seat |

Behaviour details:
- An expired access token gets `401 {"msg":"Token has expired"}`, which triggers Forge Steel's refresh and retry.
- PUTs return `204`, or `400` when the id doesn't match the URL.
- A player's PUT to another seat's hero gets `403`.
- A hero PUT gets `409` if it needs a merge and its base is damaged or no longer kept. The hero doesn't change and no event is sent. The server keeps what was sent in `hero_rejected_saves` (the newest 5 per hero), and the message says whether that worked. The GM can list and restore these copies (below).
- Deletes are soft.
- **Sourcebooks turned off for players** (`src/sourcebook-rules.ts`): players don't get turned-off homebrew (it's missing from the list, and `404` by id, for GET and DELETE). Their `forgesteel-hidden-setting-ids` reads with the turned-off ids added, and a PUT takes them out again unless the seat had hidden them already. A player's hero PUT gets `403` if it adds a turned-off sourcebook to `sourcebookIDs`; the check runs after the merge, and a hero that already had one keeps it. The GM isn't limited.

**Sync Steel additions to heroes:**
- **Stamped reads:** every full hero read carries `_syncSteel: { rev }`.
- **Monotonic revisions:** a hero id's revision numbers are never reused, even after a delete.
- **Echo detection:** a PUT that changes nothing keeps the revision.
- **Three-way merge** (`src/merge.ts`): a device's save merges against its base, so a stale or concurrent copy can't undo another device's change. Rules are in [decisions.md](../docs/sync-steel/decisions.md#the-three-way-merge).
  - **Base:** the copy's stamp, or this session's own last save if newer ([finding 2](../docs/sync-steel/spike-results.md#2-the-stamp-alone-is-not-a-safe-merge-base)). After a merged save, the session's base is what it sent.
  - **Logging:** each save logs its stamp, session and base revisions, and whether it was merged.
- **Revision records:** each revision stores the session id (`sid`), device, seat and source.
- **Compact history** (`src/store/hero-packing.ts`): `heroes.data` is always the whole hero. In `hero_revisions` and `hero_session_writes`, a row with a `body_hash` holds only `state` and the heroic resource values; the rest is in `hero_bodies`. A row without one holds the whole hero, as all rows did before migration 005. The rebuilt hero's hash is checked on every write and read. Restore points (rows with a `restore_point_for`) are always whole. Use the store (`getRevisionData`) rather than reading `data` directly. See [decisions.md](../docs/sync-steel/decisions.md#compact-hero-history-and-saves-rejected-instead-of-replaced-29-nov-2026).
- **Idempotent delete:** deleting a hero that's already deleted (and was visible to the caller) returns `204`, so a device can apply a delete made elsewhere through Forge Steel's own `deleteHero`.
- **Events:** each committed change emits `hero.changed` or `hero.deleted`, and a GM disconnecting a device emits `device.revoked` (`src/events.ts`). The live hub listens to them.

**Live sync** (`GET /live`, a WebSocket; `src/hub.ts`):

| Message | Notes |
|---|---|
| → `{ type: "hello", token, heroes: { [id]: rev } }` | The device token, in the first message (never the URL), and the revisions the device has. Within 10 s, or the socket closes (4000) |
| ← `{ type: "welcome", serverTime, seat, disabledSourcebooks }` | Then everything the device is missing: heroes at another revision, and `hero.deleted` for any it can no longer see. `disabledSourcebooks` is the room's turned-off list, `[{ id, name }]` |
| ← `{ type: "sourcebooks", disabledSourcebooks }` | The GM changed the turned-off sourcebooks |
| ← `{ type: "hero", hero }` | A stamped hero to apply. Changes are coalesced per hero (250 ms trailing, 1 s maximum) |
| ← `{ type: "hero.own", heroId, rev }` | This device's own save, stored as sent: only the revision |
| ← `{ type: "hero.deleted", heroId }` | |
| → `{ type: "ping" }` / ← `{ type: "pong" }` | The app checks the socket when it comes back to the foreground |

**The Owlbear extension** (Phase 4) says hello with the room's **Owlbear token** instead of a device token. It sees every hero in the room, as the GM does, but never whole heroes:

| Message | Notes |
|---|---|
| ← `{ type: "welcome", serverTime, kind: "obr", room: { name } }` | Then a summary of each hero it doesn't have at its current summary revision, `hero.deleted` for any it has that are gone, and `synced` |
| ← `{ type: "summary", summary }` | `{ heroId, rev, seatName, name, staminaMax, stamina, staminaTemp, recoveriesMax, recoveries, surges, resource: { featureId, name, value } \| null, conditions }` (`src/summary.ts`). Sent only when the summary changed, so a notes or inventory edit doesn't reach Owlbear. **`rev` is the summary's revision:** the hero revision at which the summary last changed, the same for every client (Phase 5). After a restart it starts at the hero's current revision |
| ← `{ type: "synced" }` | The catch-up is complete |
| → `{ type: "patch", heroId, baseRev, editId, values?, conditions? }` | **Phase 5:** an edit made on a linked token (`src/token-patch.ts`). `values` holds the token's new Draw Steel Tools values, any of `stamina`, `temporaryStamina`, `recoveries`, `surges` and `heroicResource`. `conditions` is `{ add: [condition], remove: [id] }`. `baseRev` is the summary revision the token shows |
| ← `{ type: "ack", editId, rev, summaryRev }` | Saved as `rev` (or unchanged at it). A summary at `summaryRev` or later follows, unless the client already has it |
| ← `{ type: "reject", editId, reason }` | `invalid`, `rate-limited`, `unknown-hero` (missing or deleted), `base-gone` (the base revision is no longer kept), or `history-damaged` (it can't be read) |

**How a patch is applied:** the hero as it was at `baseRev` gets the token's values written back with `HeroSummaryLogic.applyTokenPatch` (from the summary bundle):
- stamina becomes damage against the maximum;
- recoveries become recoveries used;
- the resource is set by feature id;
- conditions are added or removed by id.

That copy is saved with `baseRev` as its base, so the three-way merge combines it with whatever Forge Steel changed since: counters add up, and conditions merge by id. Its revision records the Owlbear device, with no session. An edit id seen in the last 2 minutes gets the same answer and isn't applied again, so two clients forwarding one edit apply it once. Patches are limited to 300 a minute per Owlbear token.

Every Owlbear client in the room shares the token, so up to 20 sockets may use it. A server without the summary bundle closes the Owlbear hello with `4003`.

- **Visibility:** the same as the Warehouse API: players get their seat's heroes; the GM gets the room's.
- **Origin:** the upgrade must come from one of `CORS_ORIGINS` (`403` otherwise).
- **Close codes:** `4001` for a bad or revoked device token (also sent at once when the GM disconnects the device), `4008` when a device opens more than 4 sockets (the oldest closes) or a room passes 60, `4029` after too many failed tokens, `1009` for a message over 1 KB after hello (16 KB from the Owlbear extension).
- **Heartbeat:** a protocol ping every 30 s; a socket that misses one is dropped.

**Rooms** (no device token needed; rate-limited per IP):

| Endpoint | Body → result |
|---|---|
| `POST /rooms` | `{ roomName, gmSeatName?, deviceLabel }` → `{ room, seat, joinCode, gmKey, deviceToken }` |
| `POST /join/lookup` | `{ code }` → `{ room: { name }, seats }` |
| `POST /join` | `{ code, seatId \| newSeatName, deviceLabel, gmKey? }` → `{ room, seat, deviceToken }`. The GM seat needs `gmKey`; `{ gmKey, deviceLabel }` alone joins the GM seat |

Join codes are 10 Crockford base32 characters shown as `XXXXX-XXXXX`. They're case-insensitive, and `O`/`I`/`L` are read as `0`/`1`/`1`.

**GM** (devices in the GM seat only):

| Endpoint | Does |
|---|---|
| `GET /gm/room` | Seats with their devices and heroes, the last export date, and the turned-off sourcebooks (`room.disabledSourcebooks`). Each hero lists the turned-off ones it already used (`disabledSourcebookIds`) |
| `POST /gm/join-code` | Rotates the join code and returns the new one. Devices that already joined stay signed in |
| `PATCH /gm/seats/{id}` | `{ name }`: renames a seat |
| `PUT /gm/sourcebooks` | `{ disabled: [{ id, name }] }`: replaces the sourcebooks turned off for players (up to 100), and returns the list. See below |
| `DELETE /gm/devices/{id}` | Revokes a device, effective at its next request |
| `GET /gm/heroes/deleted` | Lists soft-deleted heroes |
| `GET /gm/heroes/{id}/revisions[/{rev}]` | Lists a hero's kept revisions, or shows one. If one is a restore point, `restorePointFor` is the edit day it comes before; otherwise it's `null` |
| `GET /gm/heroes/{id}/rejected[/{rejectedId}]` | Lists the hero's kept rejected saves as `{ id, reason, seatId, deviceId, createdAt }`, newest first, or shows one as it was sent |
| `POST /gm/heroes/{id}/restore` | `{ rev }` restores a revision and `{ rejectedId }` restores a rejected save, each as a new revision. Send only one. `{}` brings back a deleted hero. A damaged copy gets `409`, and one that isn't kept (or belongs to another hero or room) gets `404`, here and when shown |
| `GET /gm/audit?limit=` | Joins, revocations, code rotations, deletes, restores, exports and imports |
| `GET /gm/export` | The whole room as `sync-steel-<room>-<date>.json.gz`. No device tokens or secrets |
| `POST /gm/import[?dryRun=1]` | Restores an export (gzipped or plain). Seats match by id, then name. Heroes and homebrew are upserted as new revisions. It never deletes |
| `POST /gm/owlbear` | Creates the room's Owlbear token → `{ deviceId, token }`, shown once. It's a device in the GM seat with `kind: "owlbear"` (migration 003): it's listed and disconnected like a device, the hub sends it summaries only, and `/connect` refuses it, so it can't use the Warehouse API. A new one disconnects the previous one |
| `GET /gm/snapshots`, `GET /gm/snapshots/{date}/export` | Lists the snapshots by edit day, and exports this room from one, ready for `POST /gm/import`. A snapshot from before a migration works too: the export reads a temporary, migrated copy |

**Limits:**
- request bodies: heroes 5 MB, homebrew and session data 20 MB, imports 50 MB, everything else 64 KB;
- rate limits on `/rooms`, `/join` and `/connect`, with separate limits on failed codes and tokens. Everyone at an in-person table shares one IP, so the per-IP limits allow for a whole group.

## Restoring data

| Problem | Fix |
|---|---|
| One hero was edited by mistake, or a save was rejected | Sync Steel page → **Restore a hero**. With the API, use `GET /gm/heroes/{id}/revisions` or `/rejected`, then `POST /gm/heroes/{id}/restore` |
| A hero was deleted by mistake | `GET /gm/heroes/deleted`, then `POST /gm/heroes/{id}/restore` with `{}` |
| The whole room needs rolling back | `GET /gm/snapshots/{date}/export`, then `POST /gm/import?dryRun=1`, then the same without `dryRun` |
| A migration went wrong | [Going back to before a migration](../docs/sync-steel/railway.md#going-back-to-before-a-migration). This loses every change made since |
| The volume or the Railway project is lost | Create a room, then import the latest GM export into it. Players join again with the new code and pick their seats |

`node src/tools/export-room.ts <database file> [room] [--base64]` writes a room export from any database file, such as a downloaded snapshot. Running it on Railway needs an SSH key: `railway ssh keys add`.

## Railway

The `api` service in the `sync-steel` project runs this package. Current IDs and the address are in [SETUP.md](../docs/sync-steel/SETUP.md#railway). It was set up with:

```bash
. ~/.railway/env
railway init --name sync-steel                     # links this directory
railway add --service api
railway service link api
railway volume add --mount-path /data
for name in JWT_SECRET JWT_REFRESH_SECRET TOKEN_HASH_KEY; do
	openssl rand -base64 48 | tr -d '\n' | railway variable set "$name" --stdin --service api --skip-deploys >/dev/null
done
railway variable set DATABASE_PATH=/data/sync-steel.db TRUST_PROXY=1 MAX_ROOMS=10 \
	"CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173" --service api --skip-deploys
railway environment edit --json <<'JSON'
{"services":{"<api service id>":{
	"build":{"builder":"DOCKERFILE","dockerfilePath":"server/Dockerfile","watchPatterns":["server/**","src/**","vite.sync-steel-summary.config.ts","package-lock.json"]},
	"deploy":{"healthcheckPath":"/healthz","healthcheckTimeout":120,"restartPolicyType":"ON_FAILURE","restartPolicyMaxRetries":10,"sleepApplication":false}}}}
JSON
railway domain --service api --port 8080
```

**Deploy from the repo root:** `railway up --service api --ci -m "<summary>"`. The build context is the whole repo: the Dockerfile's first stage builds the hero summary bundle from `src/`, and the image keeps only `server/` and the bundle.

**Watch paths** include `src/**` since Phase 4 (until then `server/**` only), so the summaries follow upstream's `HeroLogic`. Each daily upstream merge (09:23 UTC) therefore redeploys the api, a few seconds' restart early in the morning US time.

Each deploy restarts the service for a few seconds, so deploy outside play sessions. The service deploys the repo's `main` branch with "Wait for CI". The web app service, `fs-web`, is in [railway.md](../docs/sync-steel/railway.md).

## Develop

```bash
npm ci --prefix server
npm run typecheck --prefix server
npx vitest run server                # from the repo root; also part of `npm run check`
npx eslint server/src
```

**Layout:**

| Path | What |
|---|---|
| `src/main.ts` | Entry point: config, database, migrations, dev seed, snapshots, listen |
| `src/app.ts` | The Hono app, with logging, CORS and errors |
| `src/routes/` | Auth and Warehouse, rooms, GM |
| `src/store/` | SQL for rooms, seats and devices; heroes and their compact history; homebrew; seat data |
| `src/db/` | Opening the database, migrations, and `migrations/NNN-name.sql` |
| `src/edit-days.ts` | The edit-day rule |
| `src/room-export.ts` | Export and import |
| `src/store/activity.ts` | Tracks changes that haven't been copied yet. Call `recordChange` in the same transaction as every new kind of change |
| `src/snapshots.ts` | When to copy the database and which copies to keep, the copy before a migration, and reading older snapshots |
| `src/hub.ts` | The live hub: whole heroes for Forge Steel devices, summaries for Owlbear |
| `src/summary.ts` | Loads the hero summary bundle |
| `src/tools/` | Operator scripts |
| `src/test-support.ts` | Starts a real server on an in-memory database for tests |

**Rules for code here:**
- **TypeScript that Node's type stripping supports.** Runtime code may use only:
  - no enums, parameter properties or namespaces;
  - `import type` for types;
  - explicit `.ts` extensions on relative imports.

  `main.test.ts` starts `node src/main.ts` for real to catch violations.
- **Migrations:** add a new numbered `.sql` file to change the schema; never edit one that has shipped. A server refuses to start on a newer schema, so once a migration has deployed, don't roll the api back to a build from before it without [restoring the copy made before the migration](../docs/sync-steel/railway.md#going-back-to-before-a-migration). Fix forward if you can. Old snapshots are migrated each time they're restored, so keep migrations quick, and make sure they work on any older data.
- **Dependencies:** install with `npm install --prefix server …`, never into the root `package.json`. Avoid packages that compile on install (`ignore-scripts=true`).
