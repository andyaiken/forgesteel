# Development Plans

### Plans

* **Connected players**
  * Phase 4 (abilities and turns):
    * Players pick abilities from their hero panel (the footer's hero button, next to Table), not a separate list: when connected, the ability modal gets a Use button that sends the ability to the director's app, which posts it in chat as an ability card; its power roll goes through the session roll, so everyone sees it
    * Pick targets from the ability modal, on the map or from a list
    * Apply what can be resolved automatically (damage, conditions, resource spend); anything else goes to the director as an approve / reject prompt
    * When it's their turn, players can move, use abilities, end their turn
    * When it's not their turn, players can use triggers (it may be simpler to just allow them to do anything)
    * The director can post abilities in chat too
  * Phase 5 (polish):
    * A player's claimed hero, and anything they were in the middle of, survive a reconnect (snapshots, chat history and resuming hosting already do)
    * A director should be able to share tactical maps / images / markdown files
    * When rolling dice, show 3D animated dice on the table
      * Ideally each player would see the SAME animation
      * Players should be able to specify colours for their dice
* Notes
  * The director's app is the authority: players never edit the session; they send requests ("move my mini to x,y", "use ability X on A and B", "end turn"), the director's app checks them, applies them with the existing logic, saves, and sends the result out
  * Keep the message format separate from the transport, so the transport can be swapped
  * Everything is hidden behind the `connectedPlayers` feature flag
  * Known limitation: there's no relay (TURN) server, so a player on mobile data, or on a network that blocks direct connections, can't connect (a phone on cellular failed; on wi-fi it worked); explained in the troubleshooting help; if this becomes a problem: a free-tier TURN provider with fixed credentials (no expiry), and / or let directors enter their own TURN server in Settings
  * Should survive long sessions - test with a session left running for 2-3 hours
  * Chat and game items (rolls, roll requests, and later abilities) share one log, kept by the director's app for one hosting session (cleared when hosting starts or stops); it keeps the last 200 finished entries plus anything still open, such as an unanswered roll request
  * `npm run live` checks connected players end to end (see scripts/live-session/readme.md)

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
