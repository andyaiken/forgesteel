import { HelpSection, HelpTopic } from '@/models/help';

import extensionsImage from '@/assets/help/extensions.png';
import homebrewAbilityImage from '@/assets/help/homebrew-ability.png';
import homebrewAncestryImage from '@/assets/help/homebrew-ancestry.png';
import homebrewClassImage from '@/assets/help/homebrew-class.png';
import homebrewCreateImage from '@/assets/help/homebrew-create.png';
import homebrewEditorImage from '@/assets/help/homebrew-editor.png';
import homebrewFeatureImage from '@/assets/help/homebrew-feature.png';
import homebrewItemImage from '@/assets/help/homebrew-item.png';
import homebrewMonsterGroupImage from '@/assets/help/homebrew-monster-group.png';
import homebrewSourcebookImage from '@/assets/help/homebrew-sourcebook.png';
import homebrewTerrainImage from '@/assets/help/homebrew-terrain.png';
import kitTuningImage from '@/assets/help/kit-tuning.png';
import monsterBuilderImage from '@/assets/help/monster-builder.png';

const homebrewCreate: HelpTopic = {
	id: 'homebrew-create',
	title: 'Creating homebrew',
	summary: 'Making your own content.',
	image: homebrewCreateImage,
	content: `
You can create homebrew versions of anything in the Library. Pick a category and click **Add**. You can:

* **Create** something from scratch.
* **Import** a file someone has exported for you.
* For encounters, **Paste a Share Code** someone has sent you; see [Exporting and share codes](#/help/share-codes).
* For some categories, **use a premade example**, or have the app generate something for you.

Something you create from scratch opens in the editor. Something premade or generated is just added to your list and selected, ready to use; click **Edit** to change it.

To start from something that already exists, open it and click **Homebrew**, then **Create Homebrew Version**. You get a copy that you can change as much as you like, while the original stays as it was.

Homebrew always lives in one of your own sourcebooks. If you already have one, you'll be asked **Where do you want it to live?** - pick a sourcebook, or **In a new sourcebook**. Your last selected sourcebook is remembered on this device, and its name is bold in the homebrew sourcebook toolbar. If you don't have one yet, one is created for you.

If all you want to do is add to an official class, ancestry, kit, domain or monster group, consider an [extension](#/help/extensions) instead of a copy.
`
};

const homebrewEditor: HelpTopic = {
	id: 'homebrew-editor',
	title: 'The homebrew editor',
	summary: 'Editing your own content.',
	image: homebrewEditorImage,
	content: `
Every editor works the same way: the element you're editing is on the left, and a live preview is on the right, so you can see exactly how your changes will look.

The left-hand side is split into tabs - typically the element's name and description first, then its features, abilities, statistics, and anything else particular to it. Work through them in any order.

**Features and abilities** can be anything from a line of text to a full power roll with tiered effects, keywords, distance and target. Add as many as you need.

When you're done, click **Save Changes**. **Cancel** throws away your changes.

Some editors give you extra help to keep your creations balanced. See [Kit balancing](#/help/kit-tuning) and [The monster builder](#/help/monster-builder).

If you'd like to copy and paste features and abilities between elements, switch on **Show clipboard buttons** under **Homebrewing** in [Settings](#/help/settings).
`
};

const kitTuning: HelpTopic = {
	id: 'kit-tuning',
	title: 'Kit balancing',
	summary: 'Keeping homebrew kits in line.',
	image: kitTuningImage,
	content: `
When you're creating a homebrew kit, the **Tuning** tab - beside the **Preview** on the right of the editor - checks it against the guidelines the official kits follow.

Each bonus a kit grants - stamina, speed, stability, disengage, damage and distance - is worth a certain amount of **power**, and an official kit's bonuses add up to exactly 8. The tuning panel shows your kit's total, and checks the other limits too: no more than +12 stamina, +3 speed or +3 stability, and either a disengage bonus or a stability bonus, but not both. It also shows which armor your kit's stamina bonus suggests.

That way you can make the kit you want without accidentally making the best kit in the game.
`
};

const monsterBuilder: HelpTopic = {
	id: 'monster-builder',
	title: 'The monster builder',
	summary: 'Building monsters, with help from the ones that already exist.',
	image: monsterBuilderImage,
	content: `
Monsters are built as part of a monster group. Open your group in the editor, then click a monster in the row of tokens at the top to edit it. Click **Group**, at the start of the row, to go back to the group itself.

The monster builder gives you lots of help on top of the usual editor:

* **Suggested Statistics** - based on your monster's level, role and organization, the app suggests values for its stamina, damage, speed and characteristics. The number on the tab is how many of your monster's statistics don't match.
* **Similar Monsters** - lists existing monsters like yours, and the range of values they use, so you can see how your monster compares. You can choose what "similar" means (level, role, organization, size) under **Monster Builder** in [Settings](#/help/settings).
* **Example Abilities** - abilities taken from similar monsters, which you can add to your monster with a click.
* **Genesplice** - the lightning button on the Similar Monsters panel mixes features from existing monsters together to create something new. Keep clicking until you see something you like.

If you give your monster a **portrait**, the **Monster** tab shows it as a paper standee, as it would look on the table. Drag it to turn it around.

The group itself has its own tabs, for its information and its malice features.
`
};

const extensions: HelpTopic = {
	id: 'extensions',
	title: 'Extensions',
	summary: 'Adding to official content without copying it.',
	image: extensionsImage,
	content: `
An **extension** adds to, or changes, an existing ancestry, class, subclass, kit, domain or monster group - without making a copy of it.

For example, if you've designed a new ability for the Tactician, an extension adds it to the Tactician's list of options. The Tactician stays as published, and there's no second Tactician cluttering up the Library.

To create one, open the element in the Library and click **Homebrew**, then **Create Extension**. For your own homebrew, and for subclasses, click **Extend** instead. An extension can:

* Add abilities, features, and options to choices that already exist.
* Replace a feature with your own version. Heroes who already had the original keep the choices they made, as long as the replacement still offers them.
* For monster groups: add monsters and malice features.

**How extensions are used**:

* **Heroes** opt in to extensions one by one, on the **Details** page of the [hero builder](#/help/hero-details). An extension only applies if its sourcebook is switched on for that hero.
* **Monster groups** are extended wherever the extension's sourcebook isn't hidden - in encounters, maps and adventures.

All the extensions you've made are listed in the **Extensions** category of the Library.
`
};

const homebrewSourcebook: HelpTopic = {
	id: 'homebrew-sourcebook',
	title: 'Your homebrew sourcebooks',
	summary: 'Naming, organising and extending your sourcebooks - including new skills and languages.',
	image: homebrewSourcebookImage,
	content: `
Everything you make lives in one of your homebrew sourcebooks. You can have as many as you like - one per campaign, one per idea, or one for everything.

To manage them, open the **View** menu in the Library and turn on the **Homebrew** toolbar. It lists your sourcebooks, with buttons to **add** a new one and to **import** one from a file. The eye icon next to a sourcebook shows or hides it in the Library, like any sourcebook.

Click one of your sourcebooks to open it. Along with everything in it, you'll see buttons to:

* **Edit** - change its name and description. You can also add your own **languages** and **skills** here. Once you've added them, they can be chosen by heroes who use the sourcebook, just like the official ones. Give each language its related languages, and each skill its skill list.
* **Export** - save the whole sourcebook as a file, to share or keep safe.
* **Update** - replace the sourcebook's contents with a newer version of the same sourcebook, from a file. Heroes that use the sourcebook pick up the new content.
* **Delete** - remove the sourcebook and everything in it. You can't undo this, so export it first if you might want it again.

To move an element from one of your sourcebooks to another, open it in the Library and use **Move**.

**Sharing with your players**: export the sourcebook and send them the file. They can import it from the **Homebrew** toolbar in the Library, or from the **Start** page of the [hero builder](#/help/hero-sourcebooks). If you change your homebrew, send them the new file, and ask them to click **Update** on their copy of the sourcebook and choose the new file. (Importing it instead would add it as a second sourcebook, and their heroes would still be using the old one.)
`
};

const homebrewFeature: HelpTopic = {
	id: 'homebrew-feature',
	title: 'Writing features',
	summary: 'The feature editor, and the different kinds of feature.',
	image: homebrewFeatureImage,
	content: `
Almost everything a hero or monster has is a **feature** - from a line of descriptive text to a choice of abilities. Whenever an editor has a list of features, click **Add** to make a new one, then fill it in:

* **Name** and **description** - shown on the hero sheet.
* **Feature Type** - what the feature actually does in the app. Click to choose from the list.

The simplest type is **Text**: the feature just shows its description, and the app doesn't do anything with it. That's fine for anything that only matters at the table. The other types let the app apply the feature for you. They include:

* **Bonuses** - to stamina, speed, stability, recoveries, characteristics, damage, saving throws and so on. These are added to the hero's statistics automatically.
* **Abilities** - an ability the hero (or monster) can use; see [Writing abilities](#/help/homebrew-ability). There are also features that change other abilities: their cost, damage, distance or keywords.
* **Choices** - a set of options, of which the hero chooses one or more. Options can be any other kind of feature. There are also specific choices: of a skill, a language, a kit, a domain, a perk, a title, an item, a class ability, or a feature from another ancestry.
* **Grants** - a skill, a language, a proficiency, a perk, a condition immunity, damage immunity or weakness, a movement mode, or a different size.
* **Heroic resources** - a class's heroic resource, and the ways of gaining it.
* **Companions**, **followers**, **retainers** and **summons** - creatures the hero gets to control; see [Retinue](#/help/hero-retinue).
* **Roll modifiers** - edges, banes and bonuses that apply to certain rolls; they show up in the roll panel when they might apply. See [Rolling dice](#/help/hero-rolls).
* **Toggles** and **switches** - features the player can turn on and off, or set a value for, during play. They show up as [conditional features](#/help/hero-conditional) on the hero sheet.
* **Multiple Features** - a bundle of other features, granted together.

If you're not sure which type to use, start with **Text**. Everything still works; the player just has to apply the effect themselves.

The **Preview** tab shows how the feature will look on the hero sheet.
`
};

const homebrewAbility: HelpTopic = {
	id: 'homebrew-ability',
	title: 'Writing abilities',
	summary: 'The ability editor: power rolls, keywords, distance and targets.',
	image: homebrewAbilityImage,
	content: `
The ability editor is used for every ability in the game - a hero's signature ability, a monster's strike, a kit's signature, a terrain object's effect. It has four tabs:

* **Ability** - the name, and a description (the flavour text in italics).
* **Type** - whether it's a **main action**, a **maneuver**, a **triggered action** (with its trigger), a free maneuver, and so on. This decides which tab of the hero sheet it appears on. You also set its **cost** here, in heroic resource or malice.
* **Usage** - its **keywords** (Magic, Melee, Ranged, Strike, Weapon and so on), its **distance** (melee, ranged, burst, cube, line, aura, wall, self, special) and its **target** ("one creature or object", "each enemy in the area", and so on).
* **Content** - what the ability actually does, built up from sections: a **Power Roll**, with the characteristics it uses and its three **tiers**; **Text**; **Field** sections, which have a header (such as "Effect" or "Spend") and can have a cost; and **Package** sections.

For power rolls, write the tiers the way the rulebook does ("2 + M damage; A < WEAK, prone"). On the hero sheet, the app can then work out the actual numbers from the hero's characteristics and kit.

The preview at the right shows the ability as it will appear on the hero sheet or the monster's stat block.
`
};

const homebrewAncestry: HelpTopic = {
	id: 'homebrew-ancestry',
	title: 'Homebrew ancestries',
	summary: 'Signature and purchased traits, ancestry points, and cherry-picking.',
	image: homebrewAncestryImage,
	content: `
The ancestry editor has four tabs on the left:

* **Ancestry** - name and description.
* **Signature Traits** - the features every member of the ancestry has.
* **Purchased Traits** - how many **ancestry points** a hero has to spend, and the traits they can buy. Give each trait a **Cost** of 1 or 2 points.
* **Culture** - the culture that's typical for the ancestry: its language, environment, organization and upbringing.

On the right, beside the **Preview**, is the **Cherry Pick** tab. It lists every signature trait, and every 1-point and 2-point purchased trait, from every other ancestry, so you can build a new ancestry out of existing parts. Search for the trait you want and click **Import** to add it to yours, as a signature trait or as a purchased trait at the same cost.

Remember that for heroes to choose your ancestry, they need to switch on its sourcebook; see [Choosing sourcebooks](#/help/hero-sourcebooks).
`
};

const homebrewClass: HelpTopic = {
	id: 'homebrew-class',
	title: 'Homebrew classes and subclasses',
	summary: 'Building a class level by level.',
	image: homebrewClassImage,
	content: `
Classes are the biggest thing you can homebrew. The class editor has these tabs:

* **Class** - name and description.
* **Details** - whether it's a standard class or a **master class**, what its subclasses are called (doctrine, aspect, college...), how many subclasses a hero chooses, and its **primary characteristics** - or several sets of them, if a hero can choose between them.
* **Levels** - the features gained at each of the ten levels. This is where the class's stamina, recoveries, heroic resource, kit choice, ability choices and perks go.
* **Abilities** - every ability the class can use. Give each one a cost (signature abilities have none), and the hero builder will offer it whenever a feature lets the hero choose an ability of that cost.
* **Subclasses** - each subclass, with its own levels and abilities.

**Subclasses on their own**: if you want to add a subclass to an existing class, you don't need to copy the class. Create it in the **Subclasses** category of the Library instead, and choose which class it belongs to (or let it be used by **any class**). Then create an [extension](#/help/extensions) to the class, or just switch on the subclass's sourcebook for your hero.

Building a class takes time; the preview on the right shows the class as it will appear in the Library, so you can check your work as you go. The best way to test it is to build a hero with it.
`
};

const homebrewBackground: HelpTopic = {
	id: 'homebrew-background',
	title: 'Cultures, careers and complications',
	summary: 'Homebrewing a hero\'s background.',
	image: null,
	content: `
These three editors are smaller than most:

* **Culture** - on the **Details** tab, choose whether it's an ancestral, professional or regional culture, its **language**, and its **environment**, **organization** and **upbringing**. Each aspect brings its own skill choice with it.
* **Career** - the **Features** tab holds what the career grants (skills, languages, a perk, renown, wealth and project points); the **Inciting Incidents** tab holds the list of incidents a hero can choose from.
* **Complication** - the **Features** tab holds its benefit and drawback. Use a **Text** feature for anything that's purely descriptive, or a bonus, a skill, or a choice to have the app apply it for the hero. See [Writing features](#/help/homebrew-feature).

The same goes for **domains**, which have a **Levels** tab for the features they grant at each level, **Default Features** that every conduit with the domain gets, and **Resource Gains** for the extra ways the domain lets a hero gain piety.

And for **titles**: the **Details** tab sets its **echelon** and **prerequisites**, and the **Options** tab holds the benefits a hero can choose between.
`
};

const homebrewItem: HelpTopic = {
	id: 'homebrew-item',
	title: 'Items, imbuements and projects',
	summary: 'Homebrewing treasure and crafting.',
	image: homebrewItemImage,
	content: `
The **item** editor has these tabs:

* **Item** - name and description.
* **Details** - the **item type** (consumable, trinket, leveled treasure, artifact and so on), its **keywords**, and its **effect** - the text that's shown when someone looks at it.
* **Levels** - for leveled treasure, what the item does at 1st, 5th and 9th level. Each level can have features of its own; for instance, a bonus to stamina that the app adds to the hero who carries it. Use **Add a Level** to add one.
* **Crafting** - the **project** for making it: its item prerequisites, the source a crafter needs to read, which characteristics can be used, and its goal.

**Imbuements** work in a similar way: choose the **item type** they apply to, their **level**, and the **feature** they add.

**Projects** that aren't about making an item - research, training, building a stronghold - have their own editor. Set the **source**, **characteristics**, **item prerequisites** and **goal**.

Hand a homebrew item to a player by copying its share code; see [Exporting and share codes](#/help/share-codes).
`
};

const homebrewMonsterGroup: HelpTopic = {
	id: 'homebrew-monster-group',
	title: 'Homebrew monster groups',
	summary: 'Information, malice, monsters and customization.',
	image: homebrewMonsterGroupImage,
	content: `
A monster group holds everything about a set of related monsters. Along the top of its editor is a row of tokens: the **Group** itself, then each of its monsters. Click one to edit it. The group has five tabs:

* **Monster Group** - the group's name, description and portrait.
* **Information** - the background sections for the group: lore, combat tactics, what the monsters want, and so on.
* **Malice** - the group's **malice features**: abilities the director can spend malice on when these monsters are in a fight.
* **Monsters** - the monsters themselves. Edit one in the [monster builder](#/help/monster-builder), or add a new one.
* **Customization** - optional **add-ons** that a director can apply to the group's monsters to make variants, each with its own EV cost.

To get a head start on a new monster, click **+** on the Monsters tab and choose **Generate a monster**. Pick a level, organization and role, and a monster is generated for the group from the published monsters most like it: its EV, Stamina and free strike follow the rules for that level, and its characteristics, movement and features are drawn from those monsters, with their names swapped for the new monster's. If there aren't enough monsters exactly like it, it widens the search (to the same level and organization, say) and adjusts the damage and potencies of what it borrows. Read the result through and adjust it before you use it.

When you're editing a monster, its own tabs cover its **type** (level, role, organization - including minion, retainer or villain - and keywords), its **stats** (size, speed, stability, stamina, free strike), its **characteristics**, and its **features** and abilities.

Monsters you create can be used in encounters straight away; see [The encounter builder](#/help/encounter-builder).
`
};

const homebrewTerrain: HelpTopic = {
	id: 'homebrew-terrain',
	title: 'Homebrew terrain',
	summary: 'Traps, hazards and other dynamic terrain.',
	image: homebrewTerrainImage,
	content: `
The terrain editor has these tabs:

* **Terrain** - name and description.
* **Stats** - its **category**, **level**, **role**, **encounter value**, **stamina** (a base amount, plus any extra per square), and **size** - either a standard size, or a custom one such as "3 x 3 squares".
* **Damage** - its **immunities** and **weaknesses**.
* **Sections** - what it does, as a list of sections. Each section can hold text and abilities.
* **Customization** - optional upgrades that change what the terrain does, each with an EV **cost** that's added to the terrain's EV when it's chosen.

Once saved, your terrain can be added to encounters like any other; see [Terrain](#/help/library-terrain).
`
};

export const homebrewSection: HelpSection = {
	id: 'homebrew',
	title: 'Homebrew',
	topics: [
		homebrewCreate,
		homebrewSourcebook,
		homebrewEditor,
		homebrewFeature,
		homebrewAbility,
		homebrewAncestry,
		homebrewBackground,
		homebrewClass,
		homebrewItem,
		kitTuning,
		homebrewMonsterGroup,
		monsterBuilder,
		homebrewTerrain,
		extensions
	]
};
