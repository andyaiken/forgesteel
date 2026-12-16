import { HelpSection, HelpTopic } from '@/models/help';

import heroAbilitiesImage from '@/assets/help/hero-abilities.png';
import heroClassicImage from '@/assets/help/hero-classic.png';
import heroCustomizeImage from '@/assets/help/hero-customize.png';
import heroExportImage from '@/assets/help/hero-export.png';
import heroFeaturesImage from '@/assets/help/hero-features.png';
import heroFollowersImage from '@/assets/help/hero-followers.png';
import heroInventoryImage from '@/assets/help/hero-inventory.png';
import heroMobileImage from '@/assets/help/hero-mobile.png';
import heroNotesImage from '@/assets/help/hero-notes.png';
import heroOptionsImage from '@/assets/help/hero-options.png';
import heroProjectsImage from '@/assets/help/hero-projects.png';
import heroResourcesImage from '@/assets/help/hero-resources.png';
import heroRespiteImage from '@/assets/help/hero-respite.png';
import heroRetinueImage from '@/assets/help/hero-retinue.png';
import heroRollsImage from '@/assets/help/hero-rolls.png';
import heroSheetImage from '@/assets/help/hero-sheet.png';
import heroTitlesImage from '@/assets/help/hero-titles.png';
import heroVitalsImage from '@/assets/help/hero-vitals.png';
import partyImage from '@/assets/help/party.png';

const heroSheet: HelpTopic = {
	id: 'hero-sheet',
	title: 'The hero sheet',
	summary: 'Playing your hero on screen.',
	image: heroSheetImage,
	content: `
Click a hero on the Heroes screen to open their hero sheet. This is the **Interactive View**, designed for using at the table on a laptop, tablet or phone.

Along the top is a set of tabs:

* **Hero** - your characteristics, resources, statistics and vitals, followed by your choices: ancestry, culture, career, class, kit and so on. Click a characteristic to make a test with it; see [Rolling dice](#/help/hero-rolls).
* **Features** - every feature your hero has.
* A tab for each type of ability you have - **Mains**, **Maneuvers**, **Triggers**, **Others** and **Free Strikes**. Click an ability to see it in full, and to roll its power roll.
* **Retinue** - if your hero has companions, retainers or summons. See [Retinue](#/help/hero-retinue).

On the other tabs, a narrow rail on the left keeps your characteristics and statistics in view.

On the right are your **conditions**, a **stamina** gauge, and your **heroic resource**, with the ways you can gain it. Click them to manage them; see [Stamina and conditions](#/help/hero-vitals) and [Heroic resources, XP and wealth](#/help/hero-resources).

Next to your hero's name is a menu of tools for playing your hero: **Resources**, **Vitals**, **Inventory**, **Projects**, **Titles**, **Notes**, **Take a Respite**, **Customize** and **Hero Options**. If there isn't room for them all, the rest are under a **...** at the end of the menu. Each has its own topic in this guide.

If you'd rather see everything at once, switch on **Single page** under **Heroes - Interactive View** in [Settings](#/help/settings). **Compact** shrinks the sheet down, combining all your abilities into one tab.

The buttons in the header let you edit, copy, export or delete the hero, and switch to the [Classic View](#/help/hero-classic).
`
};

const heroRolls: HelpTopic = {
	id: 'hero-rolls',
	title: 'Rolling dice',
	summary: 'Tests and power rolls, made for you.',
	image: heroRollsImage,
	content: `
If you're playing online, or you've forgotten your dice, Forge Steel can roll for you.

**Tests**: click one of your characteristics on the hero sheet. Your characteristic is added for you; add any other modifier, choose whether you have an edge or a bane (or a double edge or double bane), and click **Roll 2d10**. The chart button beside the edges and banes shows your chances of rolling each tier.

The panel also warns you about any conditions that affect the roll, and lists any of your hero's modifiers that might apply, so you don't forget them. Expand **Rules** for a reminder of what each tier means at each difficulty.

**Saving throws**: switch to the **Saving Throw** tab to roll a save.

**Power rolls**: open an ability and roll its power roll from there. The ability shows your chances of each tier before you roll.

If you'd like to see the dice tumble, switch on **Show 3D dice when rolling** under **Appearance** in [Settings](#/help/settings).
`
};

const heroResources: HelpTopic = {
	id: 'hero-resources',
	title: 'Heroic resources, XP and wealth',
	summary: 'The Resources panel.',
	image: heroResourcesImage,
	content: `
Click **Resources** beside your hero's name to manage everything your hero gains and spends over the course of play:

* **Your heroic resource** (focus, wrath, insight, and so on). Each way your class gains it is listed, along with how often you can claim it - per turn, per round, per encounter. Click one to gain the resource; it dims once it's used, until it refreshes.
* **Surges**, and what **hero tokens** can be spent on. Hero tokens belong to the party: in a session they're on the table, where any hero can spend them.
* **Victories** and **XP**. When you have enough XP to level up, a **Level Up** button appears; see [Leveling up](#/help/hero-level-up).
* **Wealth** and **renown**, and the followers - artisans, sages and retainers - that renown lets you take on.

At the top of the panel are buttons to **Start Encounter**, start a **New Round**, and **End Encounter**. These do the bookkeeping for you:

* **Start Encounter** sets your heroic resource to your starting value (equal to your victories).
* **New Round** makes every once-per-round way of gaining resources available again.
* **End Encounter** clears your heroic resource and surges, and adds a victory.
`
};

const heroVitals: HelpTopic = {
	id: 'hero-vitals',
	title: 'Stamina and conditions',
	summary: 'Taking damage, healing, and conditions.',
	image: heroVitalsImage,
	content: `
Click **Vitals** beside your hero's name (or click the stamina or conditions on the hero sheet) to keep track of your hero's health:

* **Stamina** - enter an amount and click **Take Damage** or **Regain Stamina**. You can also **Add Temporary Stamina**. Your stamina is shown as a bar, which changes colour as you become winded and then dying.
* **Recoveries** - click **Spend a Recovery** to regain stamina equal to your recovery value.
* **Conditions** - add conditions such as bleeding, dazed or grabbed, and say when each one ends (at the end of your turn, with a save, at the end of the encounter, and so on). Remove a condition when it ends.
* **State** - whether your hero is hidden, and whether they've been defeated.

Stamina, recoveries and conditions are reset when you [take a respite](#/help/hero-respite).

If your director is running the encounter in Forge Steel, they can see and change these values from the [encounter runner](#/help/run-encounter) too.
`
};

const heroLevelUp: HelpTopic = {
	id: 'hero-level-up',
	title: 'Leveling up',
	summary: 'Gaining a level, and the choices that come with it.',
	image: null,
	content: `
Once your hero has enough XP for their next level, a **Level Up** button appears in the [Resources](#/help/hero-resources) panel.

Clicking it shows everything your hero gains at the new level. Features you get automatically are listed under **Other Features**; anything you need to decide - a new ability, a perk, a subclass feature - is under **Choices**. Make your choices and click **Accept Changes**.

You don't have to use the button: you can also change your hero's level from the **Class** page of the [hero builder](#/help/hero-builder).

By default a hero needs 16 XP per level. If your table uses a different value, change **XP per level** in [Settings](#/help/settings).
`
};

const heroInventory: HelpTopic = {
	id: 'hero-inventory',
	title: 'Inventory and items',
	summary: 'Equipment, treasure, and imbued items.',
	image: heroInventoryImage,
	content: `
Click **Inventory** beside your hero's name to manage your hero's equipment.

* Click **+** to add an item from any of your hero's sourcebooks - consumables, trinkets, leveled treasures, artifacts and so on.
* Use the arrows to reorder items, and the delete button to remove them.
* Leveled items show which level they're at. You can only use three leveled items at a time, and the app reminds you if you have more.

Below the list is space for notes about your hero's equipment - coins, mundane gear, anything you want to keep track of that isn't an item in the game.

**Imbued items**: if your hero has crafted an imbued weapon, armor or implement, this is where to set it up. Pick the imbuements you've added, and their effects are applied to your hero.

**Share codes**: if your director or another player sends you an item as a share code, click the import button and paste it in. See [Exporting and share codes](#/help/share-codes).
`
};

const heroProjects: HelpTopic = {
	id: 'hero-projects',
	title: 'Downtime projects',
	summary: 'Crafting, research, and other projects.',
	image: heroProjectsImage,
	content: `
Click **Projects** beside your hero's name to keep track of your hero's downtime projects - crafting an item, discovering lore, learning a language and so on.

Add a project from the list, or make up your own. For each project you can mark off its prerequisites and project source, note which follower (if any) is helping, and record the project points you've earned so far.

Any modifiers your hero has for project rolls are listed under **Project Roll Modifiers**.
`
};

const heroTitles: HelpTopic = {
	id: 'hero-titles',
	title: 'Titles',
	summary: 'Earning and tracking titles.',
	image: heroTitlesImage,
	content: `
Click **Titles** beside your hero's name to see the titles your hero has earned, and add new ones.

When you add a title, you'll be asked which of its benefits you've chosen. Use the arrows to put your titles in whatever order you like.

The **Checklist** lists every title available to your hero, along with its prerequisites, so you can see what you might be working towards.
`
};

const heroNotes: HelpTopic = {
	id: 'hero-notes',
	title: 'Notes',
	summary: 'Somewhere to write things down.',
	image: heroNotesImage,
	content: `
Click **Notes** beside your hero's name to keep notes for your hero - NPCs you've met, clues, debts, grudges, anything you want to remember.

Notes support formatting: headings, bold and italic text, lists and tables.
`
};

const heroConditional: HelpTopic = {
	id: 'hero-conditional',
	title: 'Conditional features',
	summary: 'Bonuses that only apply some of the time.',
	image: null,
	content: `
Some features only apply in certain circumstances - while you're wielding a particular weapon, while a stance is active, and so on. Some kits also let you choose which of their damage bonuses to use.

If your hero has any of these, a **Conditional Features** option appears in the menu beside their name. Use it to switch each one on or off as the situation changes, and the hero sheet updates to match.
`
};

const heroRespite: HelpTopic = {
	id: 'hero-respite',
	title: 'Taking a respite',
	summary: 'Resetting your hero after a rest.',
	image: heroRespiteImage,
	content: `
When your hero takes a respite, click **Take a Respite** beside their name. This:

* Restores all your stamina and recoveries, and removes temporary stamina.
* Removes all conditions.
* Turns your victories into XP.
* Resets your surges and heroic resource to zero.
* Clears your hero's hidden and defeated states.

During a respite your hero can also take one **respite action** - make a project roll, change their kit (or prayer, enchantment, and so on), or attract followers. The panel reminds you of these, and lists any of your hero's own features that can be changed during a respite, so you can make those changes there and then.
`
};

const heroCustomize: HelpTopic = {
	id: 'hero-customize',
	title: 'Customizing your hero',
	summary: 'Adding anything the rules don\'t cover.',
	image: heroCustomizeImage,
	content: `
Need to give your hero something that isn't strictly by the book - a boon from your director, an extra skill, a bonus to a characteristic? Click **Customize** beside your hero's name, then the **+** button. You can add:

* **Abilities** - a class ability your class doesn't normally offer you, or a custom ability you write yourself.
* **Bonuses** - characteristic bonuses, stat bonuses (stamina, speed, stability and so on), condition immunities, damage immunities and weaknesses, potency resistance, and roll modifiers.
* **Game content** - an extra ancestry feature, complication, kit or perk.
* **NPCs** - artisans, sages, retainers, and companions or mounts.
* **Skills** - gain a skill, or lose one.
* **Miscellaneous** - languages, movement modes, weapon and armor proficiencies, and size.

Each customization is listed in the panel, where you can open it to change it, or delete it.

You can also change the name and details of any of your hero's existing abilities: open the ability and use the customize option to make it your own.
`
};

const heroOptions: HelpTopic = {
	id: 'hero-options',
	title: 'Hero options',
	summary: 'Tutorial mode, and changing a hero\'s sourcebooks.',
	image: heroOptionsImage,
	content: `
**Hero Options** (under the **...** beside your hero's name) holds settings that apply to this hero alone:

* **Tutorial Mode** - for new players. A hero in tutorial mode gains their abilities in stages, rather than all at once, so there's less to learn in the first few sessions. Each stage says what's held back; move on to the next when you're ready.
* **Sourcebooks** - which sourcebooks this hero can use. This is the same list as on the Start page of the [hero builder](#/help/hero-sourcebooks), and you can change it here without rebuilding your hero.
`
};

const heroRetinue: HelpTopic = {
	id: 'hero-retinue',
	title: 'Retinue',
	summary: 'Companions, retainers, summons and followers.',
	image: heroRetinueImage,
	content: `
If your hero has a companion, a mount, a retainer, followers, or can summon creatures, a **Retinue** tab appears on the hero sheet.

It shows the stat block for each of them. If your hero can summon, you can add creatures to a squad as you summon them, track their stamina, and mark them as defeated or remove them as the encounter goes on. If you have a set number of minions that should be active, the app reminds you if the count is off.

On the right-hand side of the hero sheet you can switch between **You** and **Retinue**, to see the vitals for your hero or for the creature you're controlling.
`
};

const heroClassic: HelpTopic = {
	id: 'hero-classic',
	title: 'Classic view and printing',
	summary: 'A printable character sheet.',
	image: heroClassicImage,
	content: `
The selector in the header of the hero sheet switches between three views:

* **Interactive View** - the on-screen hero sheet.
* **Classic View** - a traditional, printable character sheet laid out in pages.
* **Standard Abilities** - a reference sheet of the actions every hero can take.

The Classic View is the one to use if you're playing with pen and paper. From here, **Export** saves the sheet as a PDF, in standard or high resolution. In the Standard Abilities view, **Export** saves the reference sheet as a PDF.

You can control how the classic sheet looks under **Heroes - Classic View** and **Classic View** in [Settings](#/help/settings): page size and orientation, color or black and white, whether to include your hero's current stamina and conditions, which class features to show, and so on.
`
};

const heroExport: HelpTopic = {
	id: 'hero-export',
	title: 'Exporting and sharing a hero',
	summary: 'Copying, exporting, and deleting heroes.',
	image: heroExportImage,
	content: `
The buttons in the header of the hero sheet are:

* **Edit** - opens the [hero builder](#/help/hero-builder).
* **Copy** - makes a duplicate of the hero, which you can then change. Useful for trying out a different build.
* **Export** - **Export as Data** saves the hero as a \`.ds-hero\` file, which you can keep as a backup, or send to someone else to import. To export a PDF, switch to the [Classic View](#/help/hero-classic) first.
* **Delete** - removes the hero. You'll be asked to confirm, and it can't be undone, so export the hero first if you might want them back.
* **Close** - returns to the hero list.
`
};

const party: HelpTopic = {
	id: 'party',
	title: 'Party overview',
	summary: 'All your heroes side by side.',
	image: partyImage,
	content: `
If a folder has two or more active heroes, the **Party** button on the Heroes screen shows them side by side: their characteristics, stamina, recoveries, heroic resources, skills, languages and equipment.

This is useful for directors, too - it's an easy way to see what the party can do, and which skills they're missing.

Hidden heroes are left out; see [Your heroes](#/help/hero-list).
`
};

const heroAbilities: HelpTopic = {
	id: 'hero-abilities',
	title: 'Using abilities',
	summary: 'Ability cards, power rolls, and customizing an ability.',
	image: heroAbilitiesImage,
	content: `
Your hero's abilities are on the hero sheet, one tab for each type: **Mains**, **Maneuvers**, **Triggers**, **Others** and **Free Strikes**. Each is shown as a card, with its keywords, distance, target, cost and power roll.

The numbers are worked out for you. Where an ability says "2 + M damage", the card shows the actual damage for your hero, with your characteristic and your kit's damage bonus already added.

Click an ability to open it. There are two tabs:

* **Ability Card** - the full ability, and a **Power Roll** panel. Your characteristic is already included; add any other modifiers, choose an edge or bane, and roll. Before you roll, the panel shows your chances of getting each tier.
* **Customize** - change how this ability appears for your hero. Rename it, change its description (perhaps to describe what your hero's version looks like), and add **notes**. Under **Modifiers**, you can adjust its cost, damage or distance - if a feature or item changes it in a way the app doesn't know about. Where an ability can use more than one characteristic, choose which one your hero uses.

Customizing only affects this hero. To change an ability for everyone, make a homebrew version; see [Writing abilities](#/help/homebrew-ability).

To change how wide ability cards are, use **Ability card width** under **Heroes - Interactive View** in [Settings](#/help/settings).
`
};

const heroFeatures: HelpTopic = {
	id: 'hero-features',
	title: 'Your hero\'s features',
	summary: 'The Features tab: everything your hero can do, and where it comes from.',
	image: heroFeaturesImage,
	content: `
The **Features** tab of the hero sheet lists everything your hero has from their ancestry, culture, career, class, subclass, kit, complication, titles and items - the rules text you'd otherwise have to look up.

Features that the app applies for you (bonuses to stamina, extra skills and so on) are still listed, so you can see where your numbers come from.

If you'd like to see which part of your hero each feature came from, switch on **Show feature / ability sources** under **Heroes - Interactive View** in [Settings](#/help/settings).

The **Hero** tab also lists your ancestry, culture, career, class, kit and so on. Click any of them to see it in full.
`
};

const heroFollowers: HelpTopic = {
	id: 'hero-followers',
	title: 'Followers',
	summary: 'Artisans, sages and retainers.',
	image: heroFollowersImage,
	content: `
As your hero's **renown** grows, they attract **followers** - one for every 3 renown. When you can take on another, the **Resources** panel says so under **Renown**, with buttons to add one:

* **Add an artisan** - someone who can help with crafting projects.
* **Add a sage** - someone who can help with research projects.
* **Add a retainer** - a follower who fights alongside you, with their own stat block.

Each follower has a name, characteristics, skills and languages; click one to customize it. Followers appear on the [Retinue](#/help/hero-retinue) tab of the hero sheet.

When you work on a [project](#/help/hero-projects), you can choose a follower to work on it for you.
`
};

const heroMobile: HelpTopic = {
	id: 'hero-mobile',
	title: 'Playing on a phone or tablet',
	summary: 'The hero sheet on a small screen.',
	image: heroMobileImage,
	content: `
Forge Steel works on phones and tablets as well as on a computer, and the hero sheet is designed to be used at the table on a small screen.

On a phone:

* The buttons in the header show only their icons. Long-press one to see what it does.
* The tools beside your hero's name (Resources, Vitals and so on) are collected under the **...** button, as many as there's room for.
* The sheet's tabs (Hero, Features, Mains and so on) are replaced by a drop-down list at the top of the sheet.
* Panels - like the roll panel or the vitals panel - fill the screen.

If you play from your phone, consider [installing the app](#/help/install-app), so it opens in its own window without the browser's toolbars, and works without a signal.

Remember that your heroes are stored on the device you made them on. To use a hero on your phone that you built on your computer, export it and import it on your phone; see [Exporting and sharing a hero](#/help/hero-export). Or keep your heroes in Dropbox, and they'll be on every device; see [Storing your data in Dropbox](#/help/dropbox).
`
};

export const heroesSection: HelpSection = {
	id: 'heroes',
	title: 'Playing a Hero',
	topics: [
		heroSheet,
		heroFeatures,
		heroAbilities,
		heroRolls,
		heroResources,
		heroVitals,
		heroLevelUp,
		heroInventory,
		heroProjects,
		heroTitles,
		heroNotes,
		heroConditional,
		heroRespite,
		heroCustomize,
		heroOptions,
		heroRetinue,
		heroFollowers,
		heroClassic,
		heroExport,
		heroMobile,
		party
	]
};
