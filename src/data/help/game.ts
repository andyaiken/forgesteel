import { HelpSection, HelpTopic } from '@/models/help';

import countersImage from '@/assets/help/counters.png';
import runCombatantImage from '@/assets/help/run-combatant.png';
import runEncounterImage from '@/assets/help/run-encounter.png';
import runMaliceImage from '@/assets/help/run-malice.png';
import runMapImage from '@/assets/help/run-map.png';
import runMinionsImage from '@/assets/help/run-minions.png';
import runMinisImage from '@/assets/help/run-minis.png';
import runMontageImage from '@/assets/help/run-montage.png';
import runNegotiationImage from '@/assets/help/run-negotiation.png';
import runSidebarImage from '@/assets/help/run-sidebar.png';
import runTerrainImage from '@/assets/help/run-terrain.png';
import runTurnsImage from '@/assets/help/run-turns.png';
import secondScreenImage from '@/assets/help/second-screen.png';
import sessionImage from '@/assets/help/session.png';

const session: HelpTopic = {
	id: 'session',
	title: 'The Session screen',
	summary: 'Running your game.',
	image: sessionImage,
	content: `
The **Session** screen is where a director runs a game. It can hold any number of encounters, montages, negotiations, maps and counters at once; they're listed in a strip along the top, so you can switch between them.

To add something to the session, click **Start** in the header. Choose what kind of thing to start, then pick one of yours, or one of the examples. (You can also click **Start** on an element in the Library.)

When you're done with something, select it and click **Finish**. Finishing an encounter lets you hand out rewards; see [Running an encounter](#/help/run-encounter).

The session is saved as you go, so you can close the app and pick up where you left off.

To show your players what's going on, use the **Open Second Screen** button, then choose what they see with **Sharing**. See [The second screen](#/help/second-screen).
`
};

const runEncounter: HelpTopic = {
	id: 'run-encounter',
	title: 'Running an encounter',
	summary: 'Initiative, turns, stamina, conditions and malice.',
	image: runEncounterImage,
	content: `
When you start an encounter, the heroes in your party are added to it automatically, along with the monsters and terrain from the encounter. If your party isn't the size or level the encounter was built for, a notice tells you how that changes the difficulty, and offers to **rescale** the encounter to keep it as intended.

**Turns and rounds**: the big button at the top leads you through the encounter. First you set who has **initiative**; then you go back and forth, starting and ending turns for heroes and monster groups. The **Round** counter goes up as each round begins, and your **Malice** goes up automatically with it. So do the heroes' resources: when the first round begins, each hero's heroic resource is set to their victories, and as each round begins, the gains they can claim once a round are freed up again. Combatants are listed under **Acting Now**, **Ready To Act** and so on, so you can see who's still to go.

**Combatants**: each group of monsters, and each hero, has a row showing stamina, characteristics and key statistics. Click a combatant to see its full stat block, and to change its stamina and conditions, or mark it as defeated. Minions are grouped into squads, with shared stamina, and you can give a squad a captain. Use **Add hero(es)** and **Add a monster** to bring in anyone else.

**Reinforcements**: groups that arrive later in the fight wait in their own section, and join at the start of the round you set.

The **Terrain** tab lists the encounter's terrain objects. **Minis** lists the miniatures you need. **Show Sidebar** opens a sidebar with your **Malice** options, **Reminders** - a cheat sheet of triggered actions and other things you might otherwise forget - and **Notes**.

Everything you do can be undone and redone, with the buttons at the top right or with Ctrl+Z and Ctrl+Shift+Z.

**Objective**: if the encounter has one of the built-in objectives, a bar under the round counter shows what the heroes have to do and how it's going - "Designated foes: 1 of 2 standing", "Round 2 of 3", "Foes left: 5 of 12". The encounter counts as won or lost by the objective's rules, so a Defeat a Specific Foe encounter is won when the designated foes are down, whoever else is still standing. For the parts the app can't see - getting the thing off the map, the ward reaching safety - click **Mark achieved**; **Mark failed** ends any objective in failure. Hover over the ⓘ next to the objective's name for its success and failure conditions. Hold Them Off and Complete the Action have a counter for the creatures that got through, or the heroes' failures. In a Hold Them Off encounter the bar also works out the reinforcements due at the end of each round - the EV of the enemies killed plus one hero's worth, with anything unspent carried over - and offers to add a group of them, made from the kinds of enemy already in the fight, to join next round.

**Finishing**: when one side has won, the turn button is replaced by a message saying so, with a button to finish the encounter (**Finish and award victories** if the heroes won); you can also click **Finish** at the top at any time. The **Encounter Rewards** panel shows how many victories the encounter was worth by its objective and difficulty, with a tick box for any bonus condition that would make it worth 2 (such as the ward arriving in fewer than 3 rounds), and lets you award victories, wealth and renown to the heroes, and hero tokens to the party (they're added to the party's tokens on the table), before it closes.

You can choose whether defeated combatants are shown, and how encounters begin, under **Encounter Runner** in [Settings](#/help/settings).
`
};

const runMontage: HelpTopic = {
	id: 'run-montage',
	title: 'Running a montage',
	summary: 'Tracking successes and failures.',
	image: runMontageImage,
	content: `
When you run a montage, you see its difficulty, the heroes' **successes** and **failures** against its limits, and the current **outcome**: in progress, total success, partial success, or total failure.

Each challenge is listed with the characteristics, skills and abilities that can be used for it. As the heroes make their tests, click the tick or the cross beside the challenge they attempted to record a success or a failure; the reset button clears it. You can bring in each section's **twists** at any time.

Like encounters, everything can be undone and redone.
`
};

const runNegotiation: HelpTopic = {
	id: 'run-negotiation',
	title: 'Running a negotiation',
	summary: 'Tracking interest and patience.',
	image: runNegotiationImage,
	content: `
When you run a negotiation, you track the NPC's **interest** and **patience** as the heroes make their arguments.

The NPC's **motivations** and **pitfalls** are listed, so you can see at a glance which arguments will work. When the heroes make an argument, record whether it appealed to a motivation, triggered a pitfall, or did neither, and whether they were caught in a lie; the app adjusts interest and patience for you.

The current outcome - what the NPC will offer at their current level of interest - is always shown.
`
};

const counters: HelpTopic = {
	id: 'counters',
	title: 'Counters',
	summary: 'Tracking time, alert levels, or anything else.',
	image: countersImage,
	content: `
A **counter** is a simple number you can count up or down. Use one to track time until the ritual completes, how alert the guards are, how many reinforcements are on the way - anything that needs tracking.

To create a counter, click **Start** on the Session screen, choose **Counter**, set its starting value, and click **Create counter**. Then use the **-** and **+** buttons to change its value as the session goes on.

Counters are for you: they aren't shown to your players.
`
};

const secondScreen: HelpTopic = {
	id: 'second-screen',
	title: 'The second screen',
	summary: 'Showing your players what\'s going on.',
	image: secondScreenImage,
	content: `
The **second screen** is a separate window that shows your players only what you want them to see. It's ideal for a monitor or TV at the table, or for sharing over Discord or another video call.

On the Session screen, click **Open Second Screen**; it opens in a new window. Then click **Sharing** and choose which tactical map or [regional map](#/help/region-maps) to share. (The **Sharing** button appears once a second screen is open. Until you share something, a warning above what's in progress says that nothing is being shared.) Encounters, montages, negotiations and counters stay on your screen.

You can share a file instead - an image (a handout, say, or a picture of a scene) or a short PDF, of up to 5 MB. In **Sharing**, click **Load an image or PDF** and choose a file; it's shown straight away, and you can switch between the files you've loaded, or back to a map. Only one map or file is shown at a time. Files aren't saved with your session: they're gone when you close or reload the app, so load them again when you need them.

**When nothing is shared**, the second screen shows your party: the active heroes in your party's folder. To choose the folder, open **Sharing** and pick it under **When Nothing Is Shared**; this is the same setting as **Start encounters with** under **Encounter Runner** in [Settings](#/help/settings), so it also decides who your encounters start with. With no folder chosen, it shows every active hero. To leave someone out (a hero who's sitting this session out, say), hide them with the eye icon on the Heroes screen. While you're [hosting a campaign](#/help/connected-hosting), the party is the heroes your players are playing instead.

To share it with players who aren't in the room, don't send them the link - it only works on your device. Share the window itself, on another monitor or using screen sharing in Discord or your video call.

What your players see is the map, with everything under the fog of war hidden. Clear the fog as the heroes explore.

The second screen updates as you make changes, and you can switch to another map at any time.
`
};

const runTurns: HelpTopic = {
	id: 'run-turns',
	title: 'Initiative, turns and rounds',
	summary: 'Stepping through an encounter, side by side.',
	image: runTurnsImage,
	content: `
The big button at the top of a running encounter always tells you what to do next, and clicking it opens a panel to do it.

1. **Initiative** - when the encounter begins, choose **which side will act first each round**: the **Heroes** or the **Monsters**. If you'd like the app to decide, click **Initiative: Roll 1d10**.
2. **Start a turn** - choose who acts next. (After you set initiative, the panel goes straight on to this step.) On the heroes' side, pick a hero (or an ally); on the monsters' side, pick a monster group. In **DRAW STEEL** the sides take turns, so the app offers you whichever side is due.
3. **End the turn** - when they've finished, click the button again. The panel lists any **conditions** on the creatures that have just acted, so you can remove the ones that end at the end of the turn - and roll a **save** for any that are "save ends".
4. **Next Round** - once everyone has acted, click **Next Round**, then choose who starts the new round. Everyone is ready to act again, reinforcements due this round arrive, you gain **malice**, and the heroes can claim their once-a-round heroic resource and surge gains again. (When the first round starts, each hero's heroic resource is also set to their victories, and every gain is freed up.) If you want to move on before everyone has acted, click **End Round** (*Skip the remaining turns this round*) instead.

The **Round** counter in the header shows which round you're in. Changing it yourself works the same way: moving on a round frees up the heroes' once-a-round gains, and going from the start of the encounter to round 1 sets their heroic resource to their victories. Moving on a round also frees up everyone's triggered action. When a hero or monster uses a triggered action through the app - a player using one of their hero's abilities, or you using one from the map - a **Reaction used** tag shows on their row until the next round starts. Free triggered actions don't count. If someone whose reaction is already used goes to use another triggered action, they're warned, but can still use it. For one taken at the table, open the **...** menu on their row and switch on **Reaction used** yourself. (Minions each have their own, on their own rows.) Going back a round only changes the number. Under **Combatants**, everyone is sorted into **Acting Now**, **Ready To Act**, **Finished** and **Defeated**, so you can see at a glance who's still to go.

You don't have to use the turn button at all - if you'd rather track turns yourself, you can set each hero's or group's state (**Ready To Act**, **Acting Now** or **Finished**) from the **...** menu on their row.
`
};

const runCombatant: HelpTopic = {
	id: 'run-combatant',
	title: 'Monsters in combat',
	summary: 'Stamina, conditions and stat blocks for each monster.',
	image: runCombatantImage,
	content: `
Each monster in a running encounter has its own row under **Combatants**, showing its stamina, its conditions, and its key statistics. Click the monster to open its panel, which has three tabs:

* **Vitals** - enter an amount, then click **Take Damage**, **Regain Stamina** or **Add Temp Stamina**; the monster's **conditions** are here too. Its state can be set to **Active** or **Defeated**, and it can be **Hidden** - useful for a monster the heroes haven't spotted yet. You can also rename it ("Goblin with the eyepatch").
* **Stat Block** - the monster's full stat block, so you can see its abilities while it acts. Click an ability to see it, and roll its power roll there. If the monster has a mini on a map in the session, the ability also has **Use on the map**: you're taken to the map to choose its targets, as a player would - see [Using a map in play](#/help/run-map).
* **Malice** - the malice features available to the monster; see [Malice](#/help/run-malice).

The monster's damage **immunities** and **weaknesses** are shown beside its stamina, so you remember to apply them.

Defeated monsters drop to the bottom of the list. If you'd rather not see them at all, switch off **Show defeated combatants** under **Encounter Runner** in [Settings](#/help/settings).

Heroes have their own rows, too. Click a hero to open their panel, which has three tabs:

* **Vitals** - their stamina, temporary stamina, recoveries and conditions, and whether they're hidden or defeated.
* **Resources** - their heroic resource (with the gains they can claim) and surges. (Hero tokens are the party's; they're on the table in the session's sidebar.) Their heroic resource is set when the encounter's first round starts, and their once-a-round gains are freed up each round, so you don't need to do these yourself.
* **Abilities** - their abilities, grouped by type (Main Actions, Maneuvers, Triggered Actions and so on). Click one to see it; if the hero has a mini on a map in the session, it also has **Use on the map**, so you can play a hero whose player isn't there.
`
};

const runMinions: HelpTopic = {
	id: 'run-minions',
	title: 'Minion squads',
	summary: 'Shared stamina, and captains.',
	image: runMinionsImage,
	content: `
Minions fight in **squads**. In a running encounter, each squad has a single panel - click the squad's **Minions** row to open it:

* **Stamina** - the squad shares one stamina pool: the total of all its minions' stamina. When the squad takes damage, enter it here. As the pool goes down, the app works out how many minions should still be standing - one falls for each full minion's worth of stamina lost - so you know how many to take off the table.
* **Conditions** - conditions that apply to the whole squad.
* **Captain** - choose a monster to lead the squad (the button reads **No captain** until you do). The squad gains the benefit given in the minions' **With Captain** entry. A captain who is defeated or removed stops being captain.

Individual minions have their own rows too: click the arrow beside the squad to show them, and mark each as defeated from its **...** menu as it falls. If the whole squad is defeated, every minion in it is marked as defeated too.
`
};

const runMalice: HelpTopic = {
	id: 'run-malice',
	title: 'Malice',
	summary: 'The director\'s resource, tracked for you.',
	image: runMaliceImage,
	content: `
**Malice** is the director's heroic resource. The app tracks it in the header of a running encounter.

At the start of each round, you gain malice equal to the number of heroes who are still in the fight, plus the number of the round. At the start of the encounter you also gain malice equal to the heroes' average number of victories. You can change the total yourself with the **-** and **+** buttons at any time - to pay for a malice feature, for instance.

Malice is spent at the start of a monster group's turn. While a group is acting, the sidebar (**Show Sidebar**) gains two extra tabs:

* **Active Monsters** - the stat blocks of the monsters that are taking their turn.
* **Malice** - the malice features those monsters can use: the **basic** features every monster has, and their own group's features. Each shows its cost; click **Use** to spend the malice.

Each monster's own panel also has a **Malice** tab; see [Monsters in combat](#/help/run-combatant).

You can hide malice features you don't intend to use, so the list stays short; choose which in the [encounter builder](#/help/encounter-builder), on the **Malice** tab.
`
};

const runTerrain: HelpTopic = {
	id: 'run-terrain',
	title: 'Terrain in an encounter',
	summary: 'Tracking traps, hazards and fieldworks.',
	image: runTerrainImage,
	content: `
The **Terrain** tab of a running encounter lists every terrain object in it. Click one to open it:

* **Damage** - like a monster, a terrain object can take damage, and is destroyed when its stamina runs out.
* **Squares** - for terrain whose stamina is counted per square (a wall, say), how many squares of it there are.
* **Customization** - the upgrades the terrain has, so you know which apply.

You can also **duplicate** a terrain object - another pillar - or remove it.

Terrain that has a **trigger** is also listed on the **Reminders** tab of the sidebar, so you don't forget that the pressure plate goes off when someone steps on it. See [The encounter sidebar](#/help/run-sidebar).
`
};

const runSidebar: HelpTopic = {
	id: 'run-sidebar',
	title: 'The encounter sidebar',
	summary: 'Malice, reminders and notes while you run a fight.',
	image: runSidebarImage,
	content: `
A running encounter has a sidebar of extra information beside the combatants; on a narrower screen, click **Show Sidebar** to open it. It has these tabs:

* **Active Monsters** and **Malice** - while a monster group is taking its turn, its stat blocks and what you can spend malice on; see [Malice](#/help/run-malice).
* **Reminders** - the encounter's difficulty for your party, then every triggered action that the monsters in the fight can use, and every terrain trigger. Triggered actions are the easiest thing to forget in the heat of combat; glance at this list whenever a hero does something.
* **Notes** - the encounter's description and notes, written when you built it, and any notes you add during play with **Add a Note**.

On a phone, the sidebar opens over the encounter; tap outside it to go back. On a wide screen it's shown to begin with; use **Hide Sidebar** and **Show Sidebar** to switch it.
`
};

const runMinis: HelpTopic = {
	id: 'run-minis',
	title: 'Minis checklist',
	summary: 'Which miniatures you need for an encounter.',
	image: runMinisImage,
	content: `
If you play with miniatures, getting them all out before the session saves a lot of time. Click **Minis** on an encounter (in the Library, or while you're running it) to see a **Mini Checklist**: every creature in the encounter, how many of them there are, their **size**, and the **weapons** they use - useful if you're choosing which mini stands in for which monster.

If you're playing on a tactical map in the app, you don't need physical minis; see [Using a map in play](#/help/run-map).
`
};

const runMap: HelpTopic = {
	id: 'run-map',
	title: 'Using a map in play',
	summary: 'Tokens, fog of war, and showing the map to your players.',
	image: runMapImage,
	content: `
When you **Start** a tactical map, it's added to the Session screen alongside your encounters, with two extra modes down its left side.

**Minis**: put tokens on the map. The panel lists the heroes and monsters from the encounters in your session that aren't on the map yet, ringed in their group's colour - including the companions, retainers and summons the heroes control. Click a token, then click the map to place it - or click **Scatter** to drop them all on the map at once. Then switch to **Select** to drag them where you want them. Monsters that are still waiting as reinforcements are shown faded, and your players can't see them until they arrive.

**Fog**: hide the parts of the map the heroes haven't seen. Click **Fill Fog** to cover the whole map, then click and drag across an area to reveal it as the heroes explore; drag across a clear area to cover it again. **Clear Fog** removes it all. You can always see through the fog; your players can't.

The usual editing modes - **Map**, **Tiles**, **Walls**, **Overlays** and **Lights** - are still there, so you can change the map on the fly: smash a wall or a floor with **Destroy**, open a door, flood a room, or put out the lights. See [Tactical maps](#/help/maps).

**Minis in play**: hover over a mini to see the creature's stamina, conditions, speed and how far it's moved. Small badges on its corners show the squares it's moved this turn (top left), its conditions (top right) and its height above the floor (bottom right). Select a mini, and its toolbar has buttons to move it a square at a time, and to change its **Height** and the squares it has **Moved**.

**Movement**: as you drag a mini, the squares it passes over are drawn, and counted towards its movement for the turn - the count starts again at the start of its turn. Hold **Shift** as you let go (or as you click a move button) for a move that doesn't count, such as a push.

**Distance and routes**: under **Tactical Maps** in [Settings](#/help/settings), set **Measure from the selected mini** to **Distance** or **Route**. Then select a mini, and hover over any square.

* **Distance** shows how far away the square is, in squares, in a straight line from the mini's nearest square. A diagonal counts as one square, and so does each square of the mini's height above the floor. It doesn't go round walls or other obstacles.
* **Route** draws the shortest way the mini could walk there, and says how long it is. It goes round walls that block movement, and stays on the floor, just as a player's mini has to. If the mini can't get there at all, the square says **No route**.

Press **Esc** to hide it, until you click a mini again.

On the map you're sharing, while you're hosting players or have a second screen open, what you measure is shown to everyone too, in your colour and labelled **Director**; and you see what players measure, in theirs. Nobody sees a measure from a mini they can't see.

**Using abilities**: double-click a mini (or select it and click its ⓘ button) to open its panel. For a monster, click an ability on its **Stat Block**; for a hero, on their **Abilities** tab. Then click **Use on the map**. A bar appears under the map: click minis to choose the targets, choose any edges or banes, and click **Use and roll**. What it does to its targets goes on the **Table**, in a sidebar beside the session, where you apply its damage and conditions to them; if you're hosting connected players, the chat shows the ability too. See [Applying ability results](#/help/connected-outcomes).

**3D**: click **3D** at the top right of the map to see it as a 3D scene, with its walls standing up and the minis as standees; **Plan** goes back to the map from above. Drag to move around, right-drag to turn, and scroll to zoom. Everything above works there too: in **Minis** mode, drag a standee to move it; hover over one to see how its creature is doing, and double-click it to open its panel; measure from the selected mini; and click standees to choose an ability's targets. Fog covers what it covers on the plan. Placing new minis and painting fog are done from above, so the map is shown as a plan while you do. See [Tactical maps](#/help/maps).

To show the map to your players, use the [second screen](#/help/second-screen). Each screen sizes the map to fit the space it has, and has its own **Turn**, **Plan** and **3D** buttons, so it can show the map in 3D whichever way you're looking at it.
`
};

export const gameSection: HelpSection = {
	id: 'game',
	title: 'Directors: Game Time',
	topics: [
		session,
		runEncounter,
		runTurns,
		runCombatant,
		runMinions,
		runMalice,
		runTerrain,
		runSidebar,
		runMinis,
		runMontage,
		runNegotiation,
		counters,
		runMap,
		secondScreen
	]
};
