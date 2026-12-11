# Development Plans

### Plans

* **Connected players** (players join the director's session from their own devices, see what is shared, and act for their own hero)
  * The director's app is the authority: players never edit the session; they send requests ("move my mini to x,y", "use ability X on A and B", "end turn"), the director's app checks them, applies them with the existing logic, saves, and sends the result out
  * Keep the message format separate from the transport, so the transport can be swapped
  * Everything from phase 1 on is hidden behind the `connectedPlayers` feature flag
  * Phase 1 (remote, read-only):
    * Choose a transport: peer-to-peer WebRTC (PeerJS / Trystero) with the director's browser as host, or a small hosted relay (Cloudflare Durable Objects / PartyKit)
    * Director starts hosting and gets a join code; players open a join page and enter it
    * Late joiners and reconnects get a full snapshot, then just the changes
    * Director sees who is connected and can remove a player
    * Send map images (base64 in tiles) once and cache them by ID, rather than with every update
    * Survive long sessions (an earlier hosted attempt stopped for all players after about 45 minutes, probably a token expiring):
      * Renew any token / relay credential well before it expires; if renewal fails, reconnect rather than going quiet
      * Director and players reconnect automatically (with back-off), and players get a full snapshot afterwards
      * Keep nothing on the server that the director's app can't rebuild: on reconnect the director re-creates the room and re-sends the session
      * Heartbeats both ways, so a dead connection is noticed within seconds; show connection status to the director and to players
      * Tell the director when sends fail
      * Avoid hosts that sleep idle servers or cap connection length
      * Test with a session left running for 2-3 hours before relying on it
  * Phase 2 (players and tokens):
    * Director has campaign settings (which built-in / homebrew sourcebooks are allowed; hero level, pregen heroes)
    * A player claims a hero from the party, or submits their own, when joining
    * Decide where live hero state (stamina, resources, conditions) lives; simplest is the director's copy in the encounter, changed through requests
    * Ability to send messages as player or as hero (in a specific language) to whole group or to another player / the director
    * Ability to send die rolls (director should be able to request a roll)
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
