# Development Plans

### Bug Reports

The Reference screen shows all languages for every sourcebook

### Plans

* Improve editors:
  * Modifier editor

* Update:
  * Vampire
  * Vessel
* Monster customization should include:
  * Monster group add-ons
  * Retainer level up choices

### Heroes

* Classic Sheet
  * Add ability to create standalone 'reference sheets' with selectable 'reference cards'
  * (possibly solved along with above) Have ability to create handout sheets with items, followers, etc without being attached to a character
  * Check hero features/abilities for certain keywords and ensure relevant reference cards get put into the character sheet?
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
  * Use encounter templates
  * Structured objectives (they are currently just notes, so they don't affect difficulty, the victory check, or victories awarded)
    * Keep the notes for the prose; add an optional `objective` reference alongside them: `objectiveID` (one of the ten built-in objectives), plus `targetSlotIDs` (designated foe / ward / thing), `duration` (Hold Them Off rounds) and `flags` (hidden, held, no guard, etc)
    * Custom objectives stay as plain notes, with no mechanics
    * Phase 1 (builder):
      * Objective picker at the top of the Encounter tab; it also adds the rules note, as the Notes menu does now
      * Difficulty bar applies the objective's step (e.g. "Standard → Easy (Defeat a Specific Foe)"), computed where possible (designated foes' share of EV, a guard worth at least ⅓ of EV), toggles otherwise
      * Rescaling and the rescale-on-start note use the adjusted difficulty
    * Phase 2 (runner):
      * Objective bar under the round counter, showing the success condition and progress ("Boss: 2 of 2 standing", "Hold for 3 rounds: round 2", "Foes left: 5 of 12")
      * The victory check follows the objective, so "Finish and award victories" appears at the right moment
      * Finish suggests victories by the objective's rules, with a tick box for each bonus condition (e.g. "No hero took damage", "Escort in under 3 rounds")
    * Phase 3 (optional): Hold Them Off works out its end-of-round reinforcement budget (EV killed that round + one hero's worth) and offers to add a group
* Tactical Maps:
  * Switch map Z level
    * Show (blurred, translucent, no pointer events) levels below / above
  * Ability to destroy tile squares / wall sections
  * Random dungeons with varied rooms (flooded, wooden, overgrown) and matching walls
* Regional Maps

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
  * Show distance between selected mini and hovered square
* Connected players (players join the director's session from their own devices, see what is shared, and act for their own hero)
  * The director's app is the authority: players never edit the session; they send requests ("move my mini to x,y", "use ability X on A and B", "end turn"), the director's app checks them, applies them with the existing logic, saves, and sends the result out
  * Keep the message format separate from the transport, so the transport can be swapped
  * Phase 0 (local, no networking):
    * Move the Player View onto a message channel (`BroadcastChannel`) instead of reloading the window after every session save
    * Add `PlayerViewLogic.redact(session, playerID)` and send only its output; it strips fogged areas, concealed walls, notes, groups not yet arrived (`arrivesInRound`), hidden monster details and negotiation secrets
    * Tests for the redaction
  * Phase 1 (remote, read-only):
    * Choose a transport: peer-to-peer WebRTC (PeerJS / Trystero) with the director's browser as host, or a small hosted relay (Cloudflare Durable Objects / PartyKit)
    * Director starts hosting and gets a join code; players open a join page and enter it
    * Late joiners and reconnects get a full snapshot, then just the changes
    * Send map images (base64 in tiles) once and cache them by ID, rather than with every update
    * Send players the homebrew sourcebooks (or just the parts) that shared monsters / abilities come from
    * Director sees who is connected and can remove a player
  * Phase 2 (players and tokens):
    * A player claims a hero from the party when joining; the director can approve or reassign
    * Decide where live hero state (stamina, resources, conditions) lives; simplest is the director's copy in the encounter, changed through requests
    * Player-mode map gets a list of minis this player may drag; dragging one sends a move request
    * Director setting: apply player moves at once, or approve each one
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

### Ideas

* Add a way to load / save data from a remote folder / OneDrive / Google Docs / iCloud
