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

* **Appearance** - light mode, dark mode, or follow your system; whether to show 3D dice when rolling.
* **Heroes** - XP per level, and which standard abilities are shown on hero sheets.
* **Heroes - Interactive View** - how the on-screen hero sheet is laid out: single page or tabbed, compact, skills shown in groups, feature sources, and the width of ability cards.
* **Heroes - Classic View** - what's included on the printable hero sheet: your hero's current state, power roll bonuses, class features.
* **Classic View** - page size, orientation, color scheme and text contrast for all printable sheets.
* **Monster Builder** - what counts as a "similar" monster.
* **Encounter Runner** - whether defeated combatants are shown, and how encounters start.
* **Tactical Maps** - **Measure from the selected mini**: **Off**; **Distance**, to show how many squares the square under the pointer is from the mini you've selected, in a straight line; or **Route**, to show the shortest way the mini could walk there and how long it is.
* **Encounter / Montage Difficulty** - the party to calculate difficulty for: your active heroes, or a number, level and victory count of your choosing.
* **Tactical Maps** - square size, for the director's view and the second screen.
* **Homebrewing** - clipboard buttons for copying features and abilities.
* **Connections** - Patreon and cloud storage. See [Cloud storage](#/help/cloud).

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
2. Click **Transfer Data** to move your existing local heroes and sourcebooks into the warehouse. You'll be asked what to do with anything that's already there.
3. Reload the app when prompted.

The **Data Transfer** page also lets you copy the warehouse's contents back into your browser - but be careful, as this replaces your local data completely.

If you run your own warehouse server, you can connect to it manually from the same section.

When you're connected to a warehouse, you can show where your data is coming from by switching on **Show data source** under **Appearance**.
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

It's worth doing this from time to time, as your data otherwise lives only in your browser (see [Where your data lives](#/help/your-data)). To restore a backup, import the files from the Heroes screen and the Sourcebooks panel of the Library.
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

* **Report a bug, or suggest a feature** - the issue tracker on GitHub.
* **The source code** - if you'd like to contribute.
* **Patreon** - if you'd like to support development.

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
		backup,
		clocktower,
		about
	]
};
