# Development Plans

### Plans

* **Connected players** (players join the director's session from their own devices, see what is shared, and act for their own hero)
  * The director's app is the authority: players never edit the session; they send requests ("move my mini to x,y", "use ability X on A and B", "end turn"), the director's app checks them, applies them with the existing logic, saves, and sends the result out
  * Keep the message format separate from the transport, so the transport can be swapped
  * Everything is hidden behind the `connectedPlayers` feature flag
  * Known limitation: there's no relay (TURN) server, so a player on mobile data, or on a network that blocks direct connections, can't connect (a phone on cellular failed; on wi-fi it worked); explained in the troubleshooting help; if this becomes a problem: a free-tier TURN provider with fixed credentials (no expiry), and / or let directors enter their own TURN server in Settings
  * Survive long sessions - test with a session left running for 2-3 hours
  * Phase 2 (players and tokens):
    * Director has a set of campaigns
      * Model contains: which built-in / homebrew sourcebooks are allowed; hero level, list of heroes (all inactive until claimed)
      * A campaign is selected when starting to host
      * The list of campaigns must be editable
    * When joining, a player can claim a hero from the party, or submit their own (submitting their own adds it to the director's campaign)
    * If a player has a hero, they can send messages as that hero (in a specific known language) to the whole group / another hero / the director; only director / heroes who know that language can see the message un-garbled.
    * Ability to send die rolls (director should be able to request a specific roll)
      * Ideally this should show animated dice on the table
    * Live hero state (stamina, resources, conditions) lives in the director's campaign, changed through requests and synced on change
    * Player-mode map gets a list of minis this player may drag; dragging one sends a move request
  * Phase 3 (abilities and turns):
    * Player screen lists the claimed hero's abilities, with costs and current resources
    * Pick targets on the map or from a list
    * Decide who rolls: the player rolls locally and sends the result, or the director's app rolls
    * Apply what can be resolved automatically (damage, conditions, resource spend); anything else goes to the director as an approve / reject prompt
    * Players can only act on their hero's turn; they can end their turn
  * Phase 4 (polish):
    * Reconnecting after a dropped connection without losing state
    * Players can ping a square on the map
    * Sync a player's own copy of their hero back to their device after the session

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
