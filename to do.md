# Development Plans

### Plans

* **Connected players**
  * ~~Make sure that a player's claimed hero, and anything they were in the middle of, survive a reconnect (the player's device remembers the session it joined and rejoins after a reload, as the same hero; an app opened at its start page goes back to the table; an ability being targeted is kept for the tab; the director's side already kept claims, chat and hosting). Not kept: an open roll dialog (quick to reopen; unanswered roll requests stay in chat)~~
  * A director should also be able to share images
  * When rolling dice, show 3D animated dice on the table
    * Ideally each player would see the SAME animation, even though their tables might have different dimensions
    * Players should be able to specify colours for their dice
* Notes
  * The director's app is the authority: players never edit the session; they send requests ("move my mini to x,y", "use ability X on A and B", "end turn"), the director's app checks them, applies them with the existing logic, saves, and sends the result out
  * Keep the message format separate from the transport, so the transport can be swapped
  * Everything is hidden behind the `connectedPlayers` feature flag
  * Relay (TURN) server: ExpressTURN's free plan (1 TB a month; fixed username and password), for devices that can't connect directly (such as a phone on mobile data, which failed without it). Set in VITE_TURN_URLS / VITE_TURN_USERNAME / VITE_TURN_CREDENTIAL: locally in .env.local (git ignores it), and on the live site as FORGESTEEL_TURN_URLS / FORGESTEEL_TURN_USERNAME / FORGESTEEL_TURN_CREDENTIAL in the container (see .env.production); without them there's no relay. The credentials end up readable in the app, so anyone could use the allowance; if that happens, refresh them in the ExpressTURN dashboard. `npm run live -- --relay-only` checks connecting through the relay alone. Checked on forgesteel.net (12 Dec): a phone on mobile data joined through the relay, chatted, reconnected by itself after switching apps, and then stayed connected for 15 minutes (one 3-second blip). nginx/env.sh had been dropping a trailing '=' from settings (such as the relay password); fixed
  * Ending: Stop hosting logs every player out (back to the join form, with a notice and a notification); if the director's app closes (or reloads) while hosting, it tells players it's away (sent as the page hides), and they wait and reconnect when it's back
  * Should survive long sessions - test with a session left running for 2-3 hours
  * Chat and game items (rolls, roll requests, and later abilities) share one log, kept by the director's app for one hosting session (cleared when hosting starts or stops); it keeps the last 200 finished entries plus anything still open, such as an unanswered roll request
  * `npm run live` checks connected players end to end (see scripts/live-session/readme.md)
  * Known limitation: a page that has already been connected to a session often can't connect a second time (Trystero keeps something from the first connection; about a third of rejoins failed); so joining again reloads the page first (use-player-join). Not checked: whether a player's own automatic reconnect, which stays in the page, has the same problem

### Heroes

* Classic Sheet
  * Add user-selectable color scheme

### Library

* It should be possible to add custom keywords to abilities / custom weapon or armor types in kits
* It should be possible to create a homebrew class ability / monster individually
* Monster Builder:
  * Auto-create monsters
* Encounter Builder:
  * Encounter customization:
    * Modify monster stamina
  * When an encounter has monsters with items, this should be noted in the encounter info (monster info and running encounter notes)
  * Encounters should pull in monsters, rather than storing monster / group IDs
  * Set number of squares for per-square terrain
* Tactical Maps:
  * Switch map Z level
    * Show (blurred, translucent, no pointer events) levels below / above
  * Ability to destroy tile squares / wall sections
  * Random dungeons with varied rooms (flooded, wooden, overgrown) and matching walls
  * New random map types: building floorplan / street
* Regional Maps
* Have ability to create handout sheets with items, followers, etc

### Session

* Encounter
  * Ability to set 'used reaction' flag on heroes / monsters / minions
  * Monsters:
    * Ability to duplicate / delete monsters in a slot
    * It should be possible to pull 'quick condition' things from monsters and apply them
  * Terrain:
    * Show number of squares on terrain encounter row
    * Show 'should be N squares' for terrain
    * Ability to add new terrain objects
* Tactical map
  * Show altitude on minis
  * Minis should not be allowed to walk through walls
  * Add terrain minis / overlays
  * Show distance / route between selected mini and hovered square

### Ideas

* Add a way to load / save data from a remote folder / OneDrive / Google Docs / iCloud
