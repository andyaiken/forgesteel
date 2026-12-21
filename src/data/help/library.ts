import { HelpSection, HelpTopic } from '@/models/help';

import libraryAncestriesImage from '@/assets/help/library-ancestries.png';
import libraryClassesImage from '@/assets/help/library-classes.png';
import libraryElementImage from '@/assets/help/library-element.png';
import libraryImage from '@/assets/help/library.png';
import libraryItemsImage from '@/assets/help/library-items.png';
import libraryKitsImage from '@/assets/help/library-kits.png';
import libraryPerksImage from '@/assets/help/library-perks.png';
import libraryPrintImage from '@/assets/help/library-print.png';
import libraryTerrainImage from '@/assets/help/library-terrain.png';
import monstersImage from '@/assets/help/monsters.png';
import shareCodesImage from '@/assets/help/share-codes.png';
import sourcebooksImage from '@/assets/help/sourcebooks.png';

const library: HelpTopic = {
	id: 'library',
	title: 'Browsing the Library',
	summary: 'Every element of the game, official and homebrew.',
	image: libraryImage,
	content: `
The **Library** holds all the content in the game. The list on the left is split into three groups:

* **For Players** - ancestries, careers, classes, complications, cultures, domains, imbuements, items, kits, perks, projects, subclasses and titles.
* **For Directors** - adventures, encounters, monster groups, montages, negotiations, tactical maps, regional maps and terrain.
* **For Homebrewers** - extensions.

Each category shows how many elements it holds. Pick one to see everything in it, then click an element to see its full details. Use the search box in the header to find something by name. To give the element more room, open the **View** menu and switch off **Sidebar** to hide the lists.

Everything in the Library comes from a **sourcebook** - the official rules, third-party publishers, the community, or your own homebrew. Use the **View** menu to show the sourcebook toolbars, where you choose which ones are shown; see [Sourcebooks](#/help/sourcebooks).

The **Add** button creates something new in the current category; see [Creating homebrew](#/help/homebrew-create). The other buttons in the header depend on what you're looking at; see [Working with an element](#/help/library-element).
`
};

const libraryElement: HelpTopic = {
	id: 'library-element',
	title: 'Working with an element',
	summary: 'The buttons in the header of a Library element.',
	image: libraryElementImage,
	content: `
When you're looking at an element in the Library, the header has buttons for what you can do with it. Which ones appear depends on the element and where it came from:

* **Start** - for encounters, montages, negotiations, tactical maps and regional maps: adds it to the current session, ready to run. See [The Session screen](#/help/session).
* **Homebrew** - for official and other published content: makes a copy in one of your homebrew sourcebooks, which you can then change. For classes, ancestries, kits, domains and monster groups you can create an **extension** from here instead; see [Extensions](#/help/extensions).
* **Extend** - for your own homebrew, and for subclasses: creates an extension to it.
* **Edit** - for your own homebrew: opens it in the [editor](#/help/homebrew-editor).
* **Copy** - makes a duplicate of a homebrew element, in whichever of your sourcebooks you choose.
* **Move** - moves a homebrew element into a different sourcebook.
* **Export** - saves the element as a data file or a PDF, or copies a share code. See [Exporting and share codes](#/help/share-codes).
* **Delete** - removes a homebrew element.

Many elements also have a view selector, like the hero sheet. The second view lays the element out for printing, or as a classic stat block.
`
};

const monsters: HelpTopic = {
	id: 'monsters',
	title: 'Monsters',
	summary: 'Monster groups, individual monsters, and filters.',
	image: monstersImage,
	content: `
Monsters in **DRAW STEEL** come in groups - goblins, demons, undead and so on - each with its own malice features and shared information.

In the **Monster Groups** category of the Library, use the toggle in the list to switch between seeing **Groups** and individual **Monsters**. Monster view is useful when you're looking for "a level 3 brute" rather than "a goblin". In Monsters view, click the filter button beside the toggle to narrow the list down by keyword, role, organization, size, level and EV; use the search box in the header to find a monster by name.

Click a monster to see its full stat block.

To homebrew a monster, switch to Group view: monsters are created and edited as part of a group. See [The monster builder](#/help/monster-builder).
`
};

const sourcebooks: HelpTopic = {
	id: 'sourcebooks',
	title: 'Sourcebooks',
	summary: 'Official, third-party, community and homebrew content.',
	image: sourcebooksImage,
	content: `
Every element in the Library belongs to a sourcebook. To see them, open the **View** menu at the top of the Library and turn on the sourcebook toolbars you want. There are three, and the app remembers which ones you've turned on:

* **Official** - content published by MCDM.
* **Third Party and Community** - content from other publishers (used with permission), and from the **DRAW STEEL** homebrew community.
* **Homebrew** - your own sourcebooks.

Use the eye icon next to a sourcebook to show or hide it. Hidden sourcebooks don't appear in the Library, and their monsters aren't used when generating encounters. (Hiding a sourcebook here doesn't affect your heroes; each hero has its own list. See [Choosing sourcebooks](#/help/hero-sourcebooks).)

Click a sourcebook's name to see everything in it.

The **Homebrew** toolbar also has buttons to **add** a new sourcebook to keep your homebrew in, and to **import** a sourcebook file someone has sent you. Click one of your sourcebooks to give it a name and description, or to **export** it to share. This is the way to hand your homebrew to your players: they import the file on the Start page of the hero builder. See [Your homebrew sourcebooks](#/help/homebrew-sourcebook).
`
};

const shareCodes: HelpTopic = {
	id: 'share-codes',
	title: 'Exporting and share codes',
	summary: 'Sharing an element with someone else.',
	image: shareCodesImage,
	content: `
The **Export** button on a Library element gives you several ways to get it out of the app:

* **Export as Data** saves it as a file, which someone else can import into their own Library.
* **Export As PDF** and **Export As PDF (high res)** save a printable copy of it. These are available for encounters, montages, negotiations, monsters and terrain, once you've switched to the **Classic** view.
* **Copy Share Code** - for items, monsters, titles and encounters - copies a short code to your clipboard.

Share codes are the quickest way to hand something over: paste the code into your group's chat, and whoever gets it can bring it in with an import button. A player can import an item into their hero's [inventory](#/help/hero-inventory), or a title into their [titles](#/help/hero-titles); a director can bring an encounter's share code into their Library: go to **Encounters**, click **Add**, then **Paste a Share Code**.
`
};

const libraryHeroContent: HelpTopic = {
	id: 'library-hero-content',
	title: 'Library categories for heroes',
	summary: 'What each of the "For Players" categories holds.',
	image: null,
	content: `
The **For Players** categories of the Library hold everything a hero can be built from:

* **Ancestries** - the species a hero can belong to. See [Ancestries and cultures](#/help/library-ancestries).
* **Cultures** - where a hero grew up. Grouped by type: ancestral, professional, regional and bespoke.
* **Careers** - what a hero did before adventuring, with their inciting incidents.
* **Classes** and **Subclasses** - see [Classes, subclasses and domains](#/help/library-classes).
* **Domains** - the domains a conduit (and some other heroes) draw their power from.
* **Complications** - optional backstory twists, each with a benefit and a drawback.
* **Kits** - the weapons, armor and fighting styles a hero can use. See [Kits](#/help/library-kits).
* **Perks** and **Titles** - see [Perks and titles](#/help/library-perks).
* **Items**, **Imbuements** and **Projects** - see [Items, imbuements and projects](#/help/library-items).

Many lists are split into groups to make them easier to scan: items by type, kits by type, perks by perk list, subclasses by class, titles by echelon, imbuements by level, and terrain by category.

Some things in the game live inside other things - a class's subclasses, an ancestry's typical culture, an item's crafting project. By default these aren't repeated in the Library's lists, but you can include them with the toggles at the top of the list:

* **Cultures**: **Include cultures from ancestries**.
* **Subclasses**: **Include subclasses from classes**.
* **Projects**: **Include projects from items** and **Include projects from imbuements**.
`
};

const libraryAncestries: HelpTopic = {
	id: 'library-ancestries',
	title: 'Ancestries and cultures',
	summary: 'Reading an ancestry in the Library.',
	image: libraryAncestriesImage,
	content: `
Open an ancestry in the Library to see it in full. It has several tabs:

* **Overview** - the ancestry's description.
* **Signature** - the trait (or traits) every member of the ancestry has.
* **Purchased** - how many **ancestry points** a hero has to spend, and the traits they can buy with them, with each one's cost.
* **Culture** - the culture that's typical for the ancestry, if it has one.

Cultures have their own category. Each culture lists its language and its three aspects - environment, organization and upbringing - and the skill each one gives.

When you build a hero, the same information is shown as you choose; see [Choosing an ancestry](#/help/builder-ancestry) and [Choosing a culture](#/help/builder-culture).
`
};

const libraryClasses: HelpTopic = {
	id: 'library-classes',
	title: 'Classes, subclasses and domains',
	summary: 'Reading a class in the Library.',
	image: libraryClassesImage,
	content: `
Classes are the largest elements in the game, so the Library splits them into tabs:

* **Overview** - the class's description and its **primary characteristics**.
* **Features** - every class feature, level by level.
* **Abilities** - every ability the class can use, grouped by cost: signature abilities first, then heroic abilities.
* **Subclasses** - the class's subclasses (a fury's aspects, a tactician's doctrines and so on), each with its own features and abilities.

Subclasses also have their own category in the Library, so you can see all of them at once. They're grouped by class. (Subclasses that are built into a class are only shown there if you switch on **Include subclasses from classes**.)

**Domains** are listed separately too, because they're shared: a conduit picks two of them, and other classes or homebrew may use them. A domain shows the features it grants at each level, and the ways it lets a hero gain their heroic resource.

To see how a class actually plays, it can be useful to make a test hero with it - or to use one of the premade heroes; see [Creating a hero](#/help/hero-create).
`
};

const libraryKits: HelpTopic = {
	id: 'library-kits',
	title: 'Kits',
	summary: 'Weapons, armor, and the bonuses they give.',
	image: libraryKitsImage,
	content: `
A **kit** is the equipment and fighting style a hero uses. Kits are grouped by type in the Library - martial kits, and the stormwight's kits, for example.

Open a kit to see:

* **Overview** - its description.
* **Stats** - the **armor** and **weapons** it uses, and the bonuses it gives: **stamina**, **speed**, **stability**, **disengage**, and **melee** and **ranged damage** and **distance**.
* **Features** - its signature ability, and any other features.

When a hero uses a kit, its bonuses are added to their statistics and abilities automatically. Some classes can't use kits, and some have their own kind instead; the hero builder only offers the kits your hero can use.

The kit's weapon and armor types matter for treasure, too: some leveled treasures can only be used with particular kinds of weapon or armor, and the hero sheet warns you if a hero's kit doesn't allow an item they're carrying.
`
};

const libraryPerks: HelpTopic = {
	id: 'library-perks',
	title: 'Perks and titles',
	summary: 'Perk lists, and the titles heroes can earn.',
	image: libraryPerksImage,
	content: `
**Perks** are small, mostly non-combat benefits. They're grouped in the Library by perk list - crafting, exploration, interpersonal, intrigue, lore and supernatural. Heroes gain perks from their career and as they level up; whenever a feature gives you a perk, it says which lists you can choose from.

**Titles** are earned through deeds in play, rather than by leveling up. They're grouped by **echelon**. Each title shows its **prerequisites** - what a hero has to do to earn it - and a set of benefits, of which a hero chooses one.

To give a title to a hero, open their [titles](#/help/hero-titles) on the hero sheet. Directors can hand out titles with a share code; see [Exporting and share codes](#/help/share-codes).
`
};

const libraryItems: HelpTopic = {
	id: 'library-items',
	title: 'Items, imbuements and projects',
	summary: 'Treasure, crafting, and downtime projects.',
	image: libraryItemsImage,
	content: `
**Items** are grouped by type: consumables, trinkets, leveled treasures, artifacts, and the mundane items heroes can make. Open an item to see:

* **Overview** - its description. Its type and keywords are shown beside its name.
* **Features** - what it does and, for a leveled treasure, what it gains at each level.
* **Imbuements** - for an item that can be imbued, the imbuements it has.
* **Crafting** - the **project** for making it: the item prerequisites, the source you need to read, the characteristics that can be used, and the project goal.

**Imbuements** are enhancements that can be added to armor, weapons or implements by crafting. They're grouped by level, and each says what it can be applied to.

**Projects** are things heroes can work on during a respite: crafting, research, and so on. Each shows its prerequisites, its source, the characteristics that can be used for project rolls, and its goal. Crafting projects for items and imbuements are kept with the items and imbuements themselves; to see them in the Projects list, switch on **Include projects from items** or **Include projects from imbuements**.

To give an item to a hero, add it to their [inventory](#/help/hero-inventory); to start a project, use their [projects](#/help/hero-projects).
`
};

const libraryTerrain: HelpTopic = {
	id: 'library-terrain',
	title: 'Terrain',
	summary: 'Traps, hazards, fieldworks and other dynamic terrain.',
	image: libraryTerrainImage,
	content: `
**Dynamic terrain** objects are things in an encounter that do something - a pit trap, a pillar that can be toppled, a ballista, an altar, a magical hazard. Each has its own stat block, and an **EV** (encounter value) so it can be counted towards the difficulty of an encounter, like a monster.

In the Library, terrain is grouped by category: environmental hazards, fieldworks, mechanisms, power fixtures, siege engines and supernatural objects. Open a terrain object to see its **level**, **role**, **size** (in squares), **stamina**, any **immunities** and **weaknesses**, and what it does. Some terrain can be **customized** with upgrades that raise or lower its EV.

To use terrain in a fight, add it to an encounter in the [encounter builder](#/help/encounter-builder). When you run the encounter, its terrain is listed on the **Terrain** tab, where you can track its stamina, choose its upgrades, and see its abilities. See [Terrain in an encounter](#/help/run-terrain).

Like monsters, you can switch terrain to the **Classic** view to see a printable stat block, and export it as a PDF.
`
};

const libraryPrint: HelpTopic = {
	id: 'library-print',
	title: 'Printing Library elements',
	summary: 'Printable cards and stat blocks.',
	image: libraryPrintImage,
	content: `
Most Library elements have a view selector at the top right. Use it to switch from the normal view to one designed for paper:

* For **player-facing** elements - ancestries, classes, kits, items, titles and so on - and for **adventures**, choose **Print**. This opens a page laid out for printing. Use your browser's **Print** command (Ctrl+P, or Cmd+P on a Mac) to print it, or to save it as a PDF.
* For **encounters**, **montages**, **negotiations**, **monster groups** and **terrain**, choose **Classic**. This shows the element as it would appear in a printed book. From there, **Export** can save it as a PDF.

To get back to the Library from the print page, use your browser's **Back** button.
`
};

export const librarySection: HelpSection = {
	id: 'library',
	title: 'Library',
	topics: [
		library,
		libraryElement,
		libraryHeroContent,
		libraryAncestries,
		libraryClasses,
		libraryKits,
		libraryPerks,
		libraryItems,
		libraryTerrain,
		monsters,
		sourcebooks,
		shareCodes,
		libraryPrint
	]
};
