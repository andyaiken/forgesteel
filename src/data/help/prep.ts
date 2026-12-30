import { HelpSection, HelpTopic } from '@/models/help';

import adventuresImage from '@/assets/help/adventures.png';
import encounterBuilderImage from '@/assets/help/encounter-builder.png';
import encounterDifficultyImage from '@/assets/help/encounter-difficulty.png';
import encounterGroupsImage from '@/assets/help/encounter-groups.png';
import encounterObjectivesImage from '@/assets/help/encounter-objectives.png';
import encounterRandomImage from '@/assets/help/encounter-random.png';
import encountersImage from '@/assets/help/encounters.png';
import mapsImage from '@/assets/help/maps.png';
import montagesImage from '@/assets/help/montages.png';
import negotiationsImage from '@/assets/help/negotiations.png';
import regionMapsImage from '@/assets/help/region-maps.png';

const encounters: HelpTopic = {
	id: 'encounters',
	title: 'Encounters',
	summary: 'Designing balanced combat encounters.',
	image: encountersImage,
	content: `
Open the **Encounters** category of the Library to see your encounters, and the examples that come with the app. The list shows each encounter's difficulty, EV, and the party it was built for.

An encounter has these tabs:

* **Overview** - its description, its **difficulty** for your party, and its objective.
* **Groups** - the monsters and terrain, group by group.
* **Stat Blocks** - full stat blocks for everything in it.
* **Treasure** - the items its monsters are carrying. This tab only appears when there are some.
* **Malice** - the malice features the monsters can use.

The difficulty is shown on a scale from trivial to extreme, along with the number of monsters, their total strength, and the victories the encounter is worth. It's calculated for the party under **Encounter / Montage Difficulty** in [Settings](#/help/settings) - either the active heroes in one of your folders, or a number, level and victory count you choose.

The **Minis** button lists the miniatures you'll need to run the encounter: how many of each monster, and their sizes.

Switch to the second view in the header to see the encounter laid out for printing.

When you're ready to play, click **Start** to add the encounter to the session. See [Running an encounter](#/help/run-encounter).

To make your own, see [Building an encounter](#/help/encounter-builder) and [Random encounters](#/help/encounter-random).
`
};

const encounterBuilder: HelpTopic = {
	id: 'encounter-builder',
	title: 'Building an encounter',
	summary: 'Adding monsters and terrain, and checking the difficulty.',
	image: encounterBuilderImage,
	content: `
The encounter builder has these tabs on the left:

* **Encounter** - name and description.
* **Monsters** - the monsters in the encounter, arranged in groups. Each group acts together, and shows its EV. Change how many of each monster there are with the **-** and **+** buttons; minions come in squads. **Adjust** lets you tweak a monster for this encounter.
* **Terrain** - terrain objects, such as traps, hazards and fieldworks.
* **Objective** - what the heroes need to do to win; see [Encounter objectives](#/help/encounter-objectives).
* **Notes** - anything you need to remember while running the encounter. Click **+** to add a note.
* **Malice** - the malice features available to the monsters in this encounter.

At the top right, the difficulty bar shows the encounter's total EV against your party's budget, from trivial through easy, standard and hard to extreme. It tells you how much more EV would take the encounter up a level, and suggests how much EV to aim for in each group. Click **Change** to choose the party it's measured against.

Below that, the **Monsters** and **Terrain** tabs list everything in the Library. Search them, sort by name, EV or level, and click **+** to add one to the encounter - or drag it onto the group you want. **Preview** shows the finished encounter.

**Muster** stands the whole encounter up on a table, as paper standees at their proper sizes, with each group on its own mat, so you can see what the heroes will be facing. Reinforcements wait off the edge of the table. Drag to turn the table, or use the left and right arrow keys.

The undo and redo buttons at the end of the left-hand tab bar step back and forward through your changes.
`
};

const encounterRandom: HelpTopic = {
	id: 'encounter-random',
	title: 'Random encounters',
	summary: 'An encounter in a hurry.',
	image: encounterRandomImage,
	content: `
If you need an encounter right now, the app can make one for you.

In the **Encounters** category of the Library, click **Add** and expand **Generate a random encounter**. Choose **Easy**, **Standard** or **Hard** and, optionally, one or more monster keywords - "undead", "goblin", "beast" and so on - to say what sort of monsters it should use. Click **Generate**.

The new encounter is built for your party, as set under **Encounter / Montage Difficulty** in [Settings](#/help/settings). It's added to your list, ready to run; click **Edit** to change it like any other encounter.

You can also start from one of the **premade examples** in the same menu, which is added in the same way.

A new encounter with no monsters in it yet offers the same thing on the Monsters tab of the [encounter builder](#/help/encounter-builder): under **Start from a budget**, choose a difficulty and click **Generate**.
`
};

const montages: HelpTopic = {
	id: 'montages',
	title: 'Montages',
	summary: 'Designing montage tests.',
	image: montagesImage,
	content: `
A montage test is a group challenge where each hero contributes, over several rounds, to an outcome - escaping a collapsing temple, say, or putting out a fire.

Open the **Montages** category of the Library to see your montages and the examples. The montage builder has these tabs:

* **Montage** - name and description.
* **Scene** - how to set the scene for the players.
* **Sections** - the challenges the heroes can attempt, grouped into sections. For each challenge, list the characteristics, skills and abilities that can be used, and how many times it can be attempted. A section can also have optional **twists**, which the director can bring in to make things harder. Bars in each section show how many of its challenges (and, more faintly, its twists) call on each characteristic, so you can see if it leans on one too heavily, or leaves one out.
* **Outcomes** - what happens on a total success, a partial success, and a total failure.

The preview shows the montage's difficulty, and how many successes and failures it allows, worked out from the size of your party.

Switch to the second view to print it out, or click **Start** to run it. See [Running a montage](#/help/run-montage).
`
};

const negotiations: HelpTopic = {
	id: 'negotiations',
	title: 'Negotiations',
	summary: 'Designing negotiations with NPCs.',
	image: negotiationsImage,
	content: `
In a negotiation, the heroes try to persuade an NPC to give them what they want. Open the **Negotiations** category of the Library to see your negotiations and the examples.

The negotiation builder has these tabs:

* **Negotiation** - the NPC's name and description.
* **Details** - their starting **attitude**, which sets their **interest** and **patience**, their **impression** of the heroes, and the languages they speak.
* **Motivations** - the arguments that will move them.
* **Pitfalls** - the arguments that will turn them against the heroes.
* **Outcomes** - what the NPC offers at each level of interest, from "No, and..." to "Yes, and...".

Switch to the second view to print it out, or click **Start** to run it. See [Running a negotiation](#/help/run-negotiation).
`
};

const maps: HelpTopic = {
	id: 'maps',
	title: 'Tactical maps',
	summary: 'Drawing maps, using battlemaps, or generating them.',
	image: mapsImage,
	content: `
Open the **Tactical Maps** category of the Library to see your maps. To make a new one, click **Add**. You can:

* **Create** a blank map and draw it yourself.
* **Use a battlemap** - upload an image, or an animated video, and set how many squares wide and high it is. A grid is laid over it.
* **Generate a random map** - choose a kind of map: a dungeon, cavern, building, town streets, harbour, sewers, temple, graveyard, war camp, ship, mine, fortress, ruins, farmstead, wilderness (forest, snow, desert, swamp or volcanic) or starship (intact or derelict). Set its size, and you get a finished map - furnished, lit and decorated - added to your list and ready to use; click **Edit** to change it.

Maps are drawn in an illustrated style, with textured floors, walls and lighting.

In the map builder, the map has a border of empty squares round it, so you can add to it past its edges. Down the left side is a mode for each kind of thing you can add; the options for the mode you're in are in a bar above the map:

* **Map** - the map as a whole: name it, rotate it, or clear it.
* **Tiles** - floors of different kinds: flagstones, grass, water, ice, and so on. Choose **Add**, then drag across squares to make a rectangle of floor; or choose **Outline** above the map, then click corners one after another to draw a floor of any shape, finishing by clicking the first corner again. A selected floor has handles for reshaping it: drag a square handle to move a corner, or a round one to bend that side into a curve. Double-click a corner to take it away, or the round handle on a straight side to add a corner there (on a curved side, it straightens it). A shaped floor covers each square more than half inside its outline. Choose **Destroy**, then click a square of floor (or drag across several), to knock a hole in it, leaving rubble behind. Pictures, round floors and shaped floors can't be broken up.
* **Walls** - walls, doors, windows, bars and hedges. Select a wall and click its options button to set:
    * **Blocks movement** - whether connected players can move their minis through it. A curtain can be walked through; most other walls can't.
    * **Blocks line-of-sight** - whether light passes through it. Windows, bars and fences let light through; most other walls don't.
    * **Concealed door** - for doors and portcullises: your players see plain wall until you turn this off, or draw it as open.
    * **Draw as open** - for doors and portcullises: a door is drawn swung open, and a portcullis raised.
    * **Draw as broken** - for windows and stained glass: the glass is drawn smashed, with shards on the floor.

    Choosing a wall's type sets whether it blocks movement and line of sight to suit it, so change these after choosing the type. **Draw as open** and **Draw as broken** only change how the wall looks: to let players through an open door, or light through it, turn off **Blocks movement** or **Blocks line-of-sight** as well.

    To draw a wall, choose **Add** and drag from one corner of a square to another. Dragging between corners that aren't in line draws a wall at an angle; choose **Curved** above the map first to draw a curve instead (between corners that are in line, the curve bulges out from the grid line). A selected wall can be switched between straight and curved, and a curve can be turned to bend the other way, or bent further by dragging its round handle. However they're drawn, walls at an angle and curves block movement along the edges of the squares they pass through (a bulge blocks the outline of the squares more than half inside it), so the grid still works as normal. To see these edges, and which squares a curved floor takes in, as faint dashed lines, turn them on in **Settings**, under **Tactical Maps**.

    To smash through a wall, choose **Destroy**, then click it: a square's length of it is knocked out, leaving a gap strewn with rubble (or broken glass, for a window). Only straight walls can be cut.
* **Overlays** - zones such as difficult terrain, hazards and areas of effect.
* **Lights** - light sources. Choose a preset such as a torch, candle or magical light, then adjust its radius, color and flicker.
* **Furniture** - objects such as tables, chairs, barrels, rugs and pools. Click a square to place one, or drag to set its size. You can set whether it blocks movement or line of sight.
* **Stickers** - decorative details such as blood, footprints, rubble and arcane sigils. Place one anywhere on the map, then adjust its size, rotation and color.

Select an item, then drag it on the map to move it. You can also change its properties, add notes or delete it. The undo and redo buttons above the map step back and forward through your changes.

Click **Start** to add the map to the session. There you get two more modes: **Minis**, to place tokens for the heroes, monsters and terrain from your encounters, and **Fog**, to hide parts of the map from your players and reveal it as they explore. See [The second screen](#/help/second-screen).

**Looking at the map**: the buttons at the top right of the map change how you see it, not the map itself.

* **Zoom** sets how big the squares are drawn, or fits the map to the window. It's only in the map builder: everywhere else, the map is sized to fit the space it has.
* **Turn** turns the map round to face you.
* **Plan** and **3D** switch between the map seen from above and a 3D view of it, with its walls and furniture standing up, and its minis as standees.

In the 3D view, drag to move around the map, right-drag to turn it, and scroll to zoom in and out. On a touch screen, drag with one finger to move around, and use two to turn and zoom. The button at the bottom right shows the whole map again.

The 3D view is for looking at the map and selecting what's on it. You can still select an item there to change its properties, but things are added to the map from above: while you're adding, destroying or painting fog, the map is shown as a plan, and goes back to 3D when you've finished.

Each device remembers whether you last looked at a map in 3D, and opens the next one the same way. If a device can't draw the 3D view, it says so, and takes you back to the plan.
`
};

const regionMaps: HelpTopic = {
	id: 'region-maps',
	title: 'Regional maps',
	summary: 'Pinning places of interest on a map of the wider world.',
	image: regionMapsImage,
	content: `
A regional map is a picture of a wider area - a kingdom, a stretch of wilderness, a city - with places of interest pinned on it. There's no grid: it's for finding the way, not for fights (use a [tactical map](#/help/maps) for those).

Open the **Regional Maps** category of the Library to see your regional maps. To make one, click **Add**, then **Create**, and choose a picture: a map from a published setting, one you've drawn, or one from a map-making tool. Large pictures are shrunk a little when they're loaded, to keep what's saved a sensible size.

In the regional map builder:

* **Drag** the map to move around it, and use the mouse wheel (or pinch, on a touch screen) to zoom in and out. **Fit** shows the whole map.
* Choose **Add place**, then click on the map, to pin a place of interest there. Its details open alongside: give it a name, choose what kind of place it is (a village, city, castle, dungeon, cave, ruin, temple, landmark, camp, danger, treasure, or something else), change its color, and add notes.
* Drag a place's pin to move it. Click a pin to see or change its details, or to remove it.
* **Find a place** picks a place by name and moves the map to it.
* Turn off **Shown to players** to hide a place from your players until the heroes find it. Hidden places are drawn faintly, with a dashed outline.
* Click **Link to...** to link a place to what happens there: a plot point from one of your adventures, an encounter, a montage, a negotiation or a tactical map. A place can have as many links as you like. Clicking a place then lists them: click the info button to read a plot point (and move on to the points inside it or linked from it) or to see an encounter, montage or negotiation; click the start button to start it in the session. Your players never see links.

Click **Start** to add the regional map to the session. You can still add, move and change places there, and reveal hidden places as the heroes discover them. Starting something a place links to adds it to the session alongside the map. To show the map to your players, share it from the **Sharing** button on the Session screen; they see the map, and the places you haven't hidden, but they can't change anything. While a regional map is shared, you and your players can press and hold anywhere on it to ping that spot, just as on a tactical map. See [The second screen](#/help/second-screen).
`
};

const adventures: HelpTopic = {
	id: 'adventures',
	title: 'Adventures',
	summary: 'Bundling everything together.',
	image: adventuresImage,
	content: `
An adventure brings together everything you need for a scenario: an introduction and hooks for the heroes, a **plot** made of plot points, and the encounters, montages, negotiations and maps that go with each one.

Open the **Adventures** category of the Library to see your adventures. The plot can be shown in two ways:

* **Map** - a flowchart of the plot points, with arrows showing where each one leads, and the points where the plot starts and ends marked. A plot point can hold plot points of its own: it shows how many, and clicking that number (or double-clicking the plot point) opens them.
* **Outline** - every plot point in one list, with the ones inside each indented beneath it.

Either way, each plot point shows what it holds - an icon for each kind of content, and the victories to be won there. **Find in adventure** looks through the plot points' names, their text, and the names of whatever is attached to them. The Library's own search looks inside adventures in the same way.

Click a plot point to read it. When you're running the adventure, you can start any of its elements straight from there.

To read the whole adventure from start to finish, choose **Print** in the view selector at the top right. This sets it out as one document: the introduction, then every plot point in turn, numbered, with the ones inside each straight after it. Under each plot point, **Leads to** says where it goes next; click one to jump to it. Use your browser's **Print** command to print it, or to save it as a PDF (see [Printing Library elements](#/help/library-print)).

**In the editor**, the plot is on one side and whatever you've selected is edited on the other. With nothing selected, that's the adventure itself: its name and description, its **Party** (the heroes it's designed for) and its **Sections** (the introduction and hooks).

To add plot points:

* Type a name in the box under the plot and press Enter. The new plot point follows on from the selected one, and is selected in its turn - so you can type one name after another to lay out a chain. Paste a list of names to add them all at once.
* On the map, the selected plot point has a **+** on its bottom edge. Click it to add a plot point after that one, or drag it onto another plot point to link the two.
* Double-click an empty part of the map to add a plot point that isn't linked to anything. Plot points with no links are set out under the map as **Not connected**.

Getting around the map, and what it tells you:

* Select a linked plot point and every route through it is picked out: the plot points that lead to it and those it leads on to. Everything else is dimmed.
* Under the title, the totals count the plot points and victories. When it matters which way the heroes go, they also say how many victories one route can earn, from the fewest to the most.
* If anything looks like it needs seeing to - a plot point with no name, one that isn't linked to the rest, or something attached that can't be found - the totals say how many **things to check** there are. Click it for the list, and click one to go to it.
* The buttons in the corner zoom the map in and out; click the percentage to go back to full size, or the last button to fit the whole map in. You can also zoom by pinching a trackpad, or with the mouse wheel while holding Ctrl (Cmd on a Mac). Drag an empty part of the map to move around it.
* Inside a plot point, the plot points that hold it are listed above its name; click one to go back up.

To rearrange them, switch to the outline and drag a plot point by its handle: drop it between two others to move it, or onto another to put it inside. The buttons on the selected plot point do the same, a step at a time. Links only run between plot points that sit alongside each other, so moving a plot point into or out of another removes its links. You're told when that happens, and can undo the move.

A selected plot point has four tabs:

* **Plot Point** - name and description.
* **Content** - what happens there, in order. The buttons at the bottom add text, read-aloud text, a note for the director, a power roll or a picture, or attach an encounter, montage, negotiation, map or anything else from the Library. For an encounter, montage, negotiation or map you can make a **New** one instead: the adventure is saved, and the new one opens to be built, already attached to the plot point and named after it. When you save it (or cancel), you come back to the adventure where you left it. Anything attached from your homebrew has an **Edit** button that works the same way: the adventure is saved, the element's own editor opens, and you come back here afterwards. Each piece can be moved up and down, or to another plot point.
* **Links** - where the plot point leads. Give a link a label ("If the heroes are caught") and it's shown on the map.
* **Preview** - the plot point as it will read.

Beside the tabs, **Add Point After** adds the next plot point, and the buttons next to it duplicate or delete this one.
`
};

const encounterDifficulty: HelpTopic = {
	id: 'encounter-difficulty',
	title: 'Encounter difficulty and EV',
	summary: 'How the app works out how hard a fight will be.',
	image: encounterDifficultyImage,
	content: `
Every monster and terrain object has an **encounter value** (EV). Add up the EV of everything in an encounter and you get its **strength**. (Minions are counted in squads: a minion's EV is for a group of four.)

The app compares the encounter's strength against a **budget** for your party. Each hero is worth **4 + 2 x their level** EV - so a 1st-level hero is worth 6, and a 5th-level hero is worth 14. Every two victories the party has earned counts as one extra hero. Then:

* **Trivial** - less than the worth of all the heroes but one.
* **Easy** - less than the worth of the whole party.
* **Standard** - up to the party's worth plus one more hero.
* **Hard** - up to the party's worth plus three more heroes.
* **Extreme** - anything above that.

For example, four 1st-level heroes are worth 24 EV, so an encounter of 24 to 30 EV is standard for them.

The difficulty bar in the [encounter builder](#/help/encounter-builder) shows where your encounter falls, and how much more EV would move it up a step; hover over a band to see its EV range. An encounter's **objective** can change its difficulty as well; see [Encounter objectives](#/help/encounter-objectives).

**Which party?** Difficulty is worked out for the party under **Encounter / Montage Difficulty** in [Settings](#/help/settings). You can use the heroes in one of your folders, or just give a number of heroes, their level and their victories - useful when you're preparing for a group whose heroes aren't in the app. A hero with a retainer counts as an extra hero.

When you start an encounter in the session and the party there doesn't match, the app tells you, and can **rescale** the encounter for you; see [Running an encounter](#/help/run-encounter).
`
};

const encounterGroups: HelpTopic = {
	id: 'encounter-groups',
	title: 'Monster groups in an encounter',
	summary: 'Groups, squads, allies and reinforcements.',
	image: encounterGroupsImage,
	content: `
In an encounter, monsters are arranged into **groups**. A group takes its turn together - in **DRAW STEEL**, the director activates a group of monsters at a time - so it's worth putting monsters that will fight together in the same group.

In the [encounter builder](#/help/encounter-builder), each group shows its total EV. Add a monster to a group by dragging it there, or by clicking **+**. The buttons on a group duplicate it, move it up or down, or delete it, and a monster's **...** menu moves or copies it to another group. You can do the same while you're running the encounter.

**Minions** come in **squads**. When you add a minion, you get a squad of them; use **-** and **+** to change how many squads there are. To change the number of minions in a squad, click **Adjust** and open **Minion Count**. While you're running the encounter, a squad shares a single stamina pool, and can be given a **captain** - another monster, who gives the squad the benefit listed in the minions' **With Captain** entry.

Click a group's **Edit Group** button (or open the group while you're running the encounter) to give it:

* A **name** and a **colour** - the colour is used to ring the group's tokens on a tactical map, so you can tell your goblins apart.
* A **faction** - enemy, or **ally**. Allies fight on the heroes' side, and take their turns during the heroes' part of the round.
* A round it **arrives in** - so it waits in **Reinforcements** until then. Click **Bring in now** to bring it in early.
`
};

const encounterObjectives: HelpTopic = {
	id: 'encounter-objectives',
	title: 'Encounter objectives',
	summary: 'What the heroes need to do to win.',
	image: encounterObjectivesImage,
	content: `
Not every fight is "defeat all the enemies". An encounter's **objective** says what the heroes need to do to win, when the encounter ends, and how many victories it's worth.

On the **Objective** tab of the [encounter builder](#/help/encounter-builder), choose one of the objectives from the rulebook:

* **Diminish Numbers** - the usual fight. Choose when it ends: when all the enemies are defeated, or sooner - at half strength, when only minions are left, or when the heroes outnumber their foes.
* **Defeat a Specific Foe** - take down a leader or champion.
* **Get the Thing!** and **Destroy the Thing!**
* **Save Another** and **Escort**.
* **Hold Them Off** and **Assault the Defenses**.
* **Stop the Action** and **Complete the Action**.

The tab shows the objective's **success condition** and how it **modifies the encounter's difficulty**.

Depending on the objective, you can say which creatures it's about (the designated foes, the thing's guard, the ward, the allies to save), how many rounds it lasts, and details such as whether the thing is hidden or held, or the ward is delicate. The difficulty bar applies the objective's change - for example **Standard → Easy** when the designated foes are a third or less of the EV; hover over it to see why. Rescaling the encounter for a different party keeps it at the adjusted difficulty.

When you run the encounter, the objective decides when it's won or lost, and how many victories it's worth; see [Running an encounter](#/help/run-encounter).

For an objective of your own, choose **Custom** and describe it in a note; it won't change the encounter's difficulty.
`
};

export const prepSection: HelpSection = {
	id: 'prep',
	title: 'Directors: Prep Time',
	topics: [
		encounters,
		encounterBuilder,
		encounterDifficulty,
		encounterGroups,
		encounterObjectives,
		encounterRandom,
		montages,
		negotiations,
		maps,
		regionMaps,
		adventures
	]
};
