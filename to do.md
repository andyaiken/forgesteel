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
  * Add / move minis using drag-and-drop
  * Switch map Z level
    * Show (blurred, translucent, no pointer events) levels below / above
  * Ability to destroy tile squares / wall sections
  * Illustrated maps:
    * Flickering torches (cache the floor / wall layer first, so only lighting is redrawn each frame)
    * Light presets: torch, candle, brazier, magical (blue), sickly (green)
    * Random dungeons with varied rooms (flooded, wooden, overgrown) and matching walls
    * Optional floor details: puddles, rubble, moss, sigils - as stickers?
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

### Ideas

* Add a way to load / save data from a remote folder / OneDrive / Google Docs / iCloud
* Add guides for specific features
  * Heroes / hero state / PDF export
  * Monster building / genesplice
  * Encounter building / running
  * Map making / adding minis
