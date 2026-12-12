# Live sessions

Checks connected players end to end: a real director and real players, on separate browser
contexts (so each has its own storage, as separate devices would), connected over the real
transport. Each check starts from a fresh session: the director seeded with the screenshot data
(three heroes in the "Adventuring Party" folder) and hosting a campaign for that folder, with
players Ann and Bob joined but not yet playing a hero.

```bash
npm run live                        # run every check (about three minutes)
npm run live -- --list              # list the checks
npm run live -- --only group-roll   # run one check (repeat --only for more)
npm run live -- --headed            # watch it happen
npm run live -- --open              # set up a director, Ann and Bob, and leave them open to try by hand
npm run live -- --verbose           # show the pages' console errors
npm run live -- --relay-only        # connect only through the relay (TURN) server set in .env.local, never directly
npm run live -- --screenshots       # take the connected players help screenshots instead (see below)
```

It uses the installed Google Chrome. On macOS, players can only connect to the director if the
browser has local network permission, which an installed Chrome usually has already; Playwright's
own Chromium asks for it the first time, and connections fail until it's granted. To use
Playwright's browser anyway, pass `--chromium` (after `npm run screenshots:setup`).

Connecting goes through public signalling servers, so this needs an internet connection, and a
check can occasionally fail because one of them is slow. Run it again before suspecting the app.

## How it fits together

- **`session.mjs`** - the steps checks are made of: starting a director, joining a player,
  claiming a hero, chatting, asking for and answering rolls, reading what each device has saved,
  and so on. Built on the screenshot scripts' seed data.
- **`checks.mjs`** - the checks.
- **`shots.mjs`** - the connected players help screenshots.
- **`run.mjs`** - the runner: starts a Vite dev server and a browser, and gives each check a fresh
  session.

## Adding a check

Add an entry to `checks.mjs`. It's given `{ director, players, code, browser, baseUrl, options }`;
`players` is keyed by name (Ann and Bob, unless the check lists its own in `players`). Anything
it opens beyond those goes in `session.extra`, to be closed afterwards. Fail with `assert`, or
by letting a step time out. When waiting for something to arrive from another device, use
`waitForChat`, `waitForStatus` or `waitUntil` rather than a fixed delay.

## Help screenshots

The help topics for connected players (`src/data/help/connected.ts`) need a director and players
really connected, so their screenshots are taken here rather than by `npm run screenshots`:

```bash
npm run live -- --screenshots                        # take them all, into src/assets/help
npm run live -- --screenshots --only connected-chat  # take one
```

Each shot in `shots.mjs` gets a fresh session, like a check, and a `shoot(page, name, options)`
function, which settles, crops and shrinks the image the same way the other help screenshots are
(the helpers are shared, in `scripts/screenshots/shoot.mjs`). Unlike those, these aren't
reproducible to the byte: the join code, the times in the chat, the dice and the map's layout
change from run to run.
