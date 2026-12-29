import { HelpSection, HelpTopic } from '@/models/help';

import aboutImage from '@/assets/help/about.png';
import backupImage from '@/assets/help/backup.png';
import clocktowerImage from '@/assets/help/clocktower.png';
import referenceImage from '@/assets/help/reference.png';
import settingsImage from '@/assets/help/settings.png';

const reference: HelpTopic = {
	id: 'reference',
	title: 'Rules reference',
	summary: 'Rules, conditions, skills, languages and standard abilities.',
	image: referenceImage,
	content: `
Click **Reference** at the bottom right of any screen to look something up without leaving what you're doing. It has five tabs:

* **Rules** - core rules, such as tests, power rolls, movement, and the stages of combat.
* **Conditions** - what each condition does, and how it ends.
* **Skills** - every skill, grouped by skill list.
* **Languages** - every language, with where it's spoken.
* **Abilities** - the standard abilities every hero has: main actions, maneuvers, move actions, triggers and free strikes.

If you open the reference from a hero sheet, it only shows content from that hero's sourcebooks, and picks out the skills and languages the hero has, along with any of their modifiers that apply to tests.
`
};

const settings: HelpTopic = {
	id: 'settings',
	title: 'Settings',
	summary: 'App-wide preferences.',
	image: settingsImage,
	content: `
Click **Settings** at the bottom right of any screen. Settings are grouped into sections:

* **Appearance** - how the app looks:
  * Light mode, dark mode, or follow your system.
  * **Show data source** - shows where your data is stored, at the bottom of the screen.
  * **Dice** - what the 3D dice are made of, or **Off** to roll without them. When they're on, you can also choose their colour, the colour of the markings in stone, marble and glitter, and whether they make a sound. See [Rolling dice](#/help/hero-rolls).
  * **Motion** - how much the app moves: **Off**, **Subtle** or **Full**. If your device is set to reduce motion, it's always off.
  * **Signature ability cards** - how your signature abilities stand out from the rest: **None**, **Edge**, **Gilt** or **Foil**.
* **Heroes** - XP per level.
* **Heroes - Interactive View** - the width of ability cards on the on-screen hero sheet.
* **Heroes - Classic View** - what's included on the printable hero sheet: your hero's current state, power roll bonuses, class features, and which standard abilities.
* **Classic View** - page size, orientation, color scheme and text contrast for all printable sheets.
* **Monster Builder** - what counts as a "similar" monster.
* **Encounter Runner** - whether defeated combatants are shown, and which folder's heroes encounters start with.
* **Tactical Maps** - **Measure from the selected mini**: **Off**; **Distance**, to show how many squares the square under the pointer is from the mini you've selected, in a straight line; or **Route**, to show the shortest way the mini could walk there and how long it is. **Show which squares curved floors and walls take in** draws faint dashed lines along the grid edges that curved and angled floors and walls actually use for movement and line of effect.
* **Encounter / Montage Difficulty** - the party to calculate difficulty for: the active heroes in one of your folders, or a number, level and victory count of your choosing.
* **Homebrewing** - clipboard buttons for copying features and abilities.
* **Connections** - Patreon, cloud storage and Dropbox. See [Cloud storage](#/help/cloud) and [Storing your data in Dropbox](#/help/dropbox).

The **Advanced** tab is for **feature flags**: codes that switch on experimental or supporter-only features.
`
};

const cloud: HelpTopic = {
	id: 'cloud',
	title: 'Cloud storage',
	summary: 'Keeping your data in the cloud, for Patreon supporters.',
	image: null,
	content: `
Patreon supporters can keep their heroes and homebrew in the cloud, in the **Forge Steel Warehouse**, rather than only in their browser. That means the same data on every device.

To set it up, open [Settings](#/help/settings) and expand **Connections**:

1. Click **Connect with Patreon** and sign in. If you're a supporter, the app connects to the warehouse automatically.
2. Click **Transfer Data** to open the **Data Transfer** page. Choose what should happen to anything that's already in the warehouse, then click **Merge Local data into Warehouse** to move your existing local heroes and sourcebooks there.
3. Click **Return**, which reloads the app.

The **Data Transfer** page also lets you copy the warehouse's contents back into your browser - but be careful, as this replaces your local data completely.

If you run your own warehouse server, you can connect to it manually from the same section, once you've entered the feature flag for manual warehouse connections on the **Advanced** tab.

When you're connected to a warehouse, you can show where your data is coming from by switching on **Show data source** under **Appearance**.

Not a supporter? You can keep your data in your own Dropbox instead; see [Storing your data in Dropbox](#/help/dropbox). If you're a supporter and you turn Dropbox on, your data is kept in Dropbox rather than the warehouse.
`
};

const dropbox: HelpTopic = {
	id: 'dropbox',
	title: 'Storing your data in Dropbox',
	summary: 'Keeping your heroes and homebrew in your own Dropbox, to use them on any device.',
	image: null,
	content: `
You can keep your heroes, homebrew sourcebooks and session in your own Dropbox, rather than only in your browser. That means the same data on every device you use Forge Steel on, and it isn't lost if you clear your browser's data. It's free, and it's off unless you turn it on.

To set it up, open [Settings](#/help/settings) and expand **Connections**:

1. Click **Connect Dropbox**, sign in to Dropbox, and click **Allow**.
2. You're brought back to the **Data Transfer** page. Click **Merge Local data into Dropbox** to copy across the heroes and sourcebooks already in this browser. If you're a Patreon supporter whose data is in the [warehouse](#/help/cloud), click **Merge Patron Warehouse data into Dropbox** as well; the warehouse is left as it is.
3. Click **Return**.

Do the same on each of your other devices, to bring in anything that's only on that device. Merging copies across anything that's only in one place, and never deletes anything. You choose what happens to an item that's in both places: leave it as it is, or overwrite it.

If you don't see **Connect Dropbox**, this copy of Forge Steel isn't set up to use Dropbox.

**Where the files are**

Forge Steel can only see its own folder in your Dropbox, **Apps / Forge Steel**. Each hero and each homebrew sourcebook is a file there, in the same format as an exported one, so you can also import them by hand, or keep a copy somewhere else.

**Working offline**

Forge Steel keeps a copy of your Dropbox files in your browser. If it can't reach Dropbox - you've lost your signal, say - it carries on with that copy, and shows **Working offline**. Your changes are kept in the browser, and saved to Dropbox when it can be reached again.

**Changes on two devices**

If you change a hero on one device, and then change it on another that loaded it before the first change was saved, Forge Steel won't save over the first change. Instead, it asks which version you want:

* **Keep this version** - save the version on this device over the one in Dropbox.
* **Use the Dropbox version** - drop the changes on this device, and reload with the version in Dropbox.

**Stopping**

To stop using Dropbox, click **Stop using Dropbox** under **Connections**. Your files stay in Dropbox, but this browser goes back to the data it had before you connected - so to keep what's in Dropbox, use **Merge Dropbox data into Local** on the **Data Transfer** page first.

You can also remove Forge Steel's access from your Dropbox account settings. The next time Forge Steel loads, it will ask you to sign in to Dropbox again, or stop using it.
`
};

const backup: HelpTopic = {
	id: 'backup',
	title: 'Backup',
	summary: 'Downloading all your heroes and homebrew.',
	image: backupImage,
	content: `
The **Backup** page lists every hero and homebrew sourcebook you've made. Click one to download it as a data file.

You can reach it from the **...** menu at the top right of the welcome screen.

It's worth doing this from time to time, as your data otherwise lives only in your browser (see [Where your data lives](#/help/your-data)). To restore a backup, import the hero files on the Heroes screen (**Add**, then **Import Hero Files**), and the sourcebook files with **Import** on the **Homebrew** toolbar of the Library.
`
};

const clocktower: HelpTopic = {
	id: 'clocktower',
	title: 'Clocktower',
	summary: 'A Draw Steel themed script for Blood on the Clocktower.',
	image: clocktowerImage,
	content: `
Something a little different: the **Clocktower** page holds a **DRAW STEEL**-themed script for the social deduction game *Blood on the Clocktower*, with characters drawn from Draw Steel's classes, ancestries and monsters.

There are two scripts - **Standard**, and **Teensy** for smaller groups. Each shows how many characters it has of each type, then three tabs:

* **Characters** - every character, with its ability. Click one to read in detail how it works.
* **Night Order** - the order characters wake during the night.
* **Jinxes** - special rules for characters that interact with each other.

Click **Copy** to copy the script to your clipboard, ready to import into the Blood on the Clocktower app. If the script has any problems, a warning button appears beside it.

You can reach this page from the **...** menu at the top right of the welcome screen.
`
};

const about: HelpTopic = {
	id: 'about',
	title: 'About and feedback',
	summary: 'Reporting bugs, suggesting features, and supporting the app.',
	image: aboutImage,
	content: `
Click **About** at the bottom right of any screen to see which version of the app you're using, and links to:

* The issue tracker on GitHub - to report a bug, or suggest a feature.
* The source code - if you'd like to contribute.
* Patreon, or buying the author a coffee - if you'd like to support development.

You can also find people talking about Forge Steel on the MCDM **DRAW STEEL** Discord.

If something goes wrong inside the app, a warning button appears at the bottom right of the screen. Click it to see the details - and please include them if you report the problem.

**FORGE STEEL** is an independent product published under the **DRAW STEEL** Creator License, and is not affiliated with MCDM Productions, LLC.
`
};

export const toolsSection: HelpSection = {
	id: 'tools',
	title: 'Tools and Settings',
	topics: [
		reference,
		settings,
		cloud,
		dropbox,
		backup,
		clocktower,
		about
	]
};
