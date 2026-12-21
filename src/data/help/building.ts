import { HelpSection, HelpTopic } from '@/models/help';

import builderAncestryImage from '@/assets/help/builder-ancestry.png';
import builderCareerImage from '@/assets/help/builder-career.png';
import builderChoicesImage from '@/assets/help/builder-choices.png';
import builderClassImage from '@/assets/help/builder-class.png';
import builderComplicationImage from '@/assets/help/builder-complication.png';
import builderCultureImage from '@/assets/help/builder-culture.png';
import builderSelectionsImage from '@/assets/help/builder-selections.png';
import heroBuilderImage from '@/assets/help/hero-builder.png';
import heroCreateImage from '@/assets/help/hero-create.png';
import heroDetailsImage from '@/assets/help/hero-details.png';
import heroListImage from '@/assets/help/hero-list.png';
import heroSourcebooksImage from '@/assets/help/hero-sourcebooks.png';
import heroTutorialImage from '@/assets/help/hero-tutorial.png';

const heroList: HelpTopic = {
	id: 'hero-list',
	title: 'Your heroes',
	summary: 'Finding, organising and hiding heroes.',
	image: heroListImage,
	content: `
The **Heroes** screen lists every hero you've made. Click a hero to open their [hero sheet](#/help/hero-sheet).

**Folders**: if you've built a lot of heroes, you can group them into folders - one for each campaign, say. Set a hero's folder on the **Details** page of the [hero builder](#/help/hero-details). Each folder gets its own tab at the top of the screen, showing how many heroes it holds.

**Active heroes**: each hero has an eye icon. Click it to hide a hero you aren't playing at the moment - perhaps a retired character, or someone who's sitting this adventure out. The folder tab then shows how many of its heroes are active ("3 of 5"). Only active heroes are counted in the [party overview](#/help/party), and only active heroes in the director's party take part in encounters.

**Search**: use the search box in the header to find a hero by name.

The **Add** button lets you create, import or generate a hero; see [Creating a hero](#/help/hero-create).
`
};

const heroCreate: HelpTopic = {
	id: 'hero-create',
	title: 'Creating a hero',
	summary: 'New, random, premade, or imported.',
	image: heroCreateImage,
	content: `
Click **Add** on the Heroes screen. You have four options:

* **Create a New Hero** opens the [hero builder](#/help/hero-builder) with a blank hero.
* **Import Hero Files** loads heroes that were exported from Forge Steel (\`.ds-hero\` files). You can pick several files at once.
* **Generate a Random Hero** makes a complete hero with random choices throughout - handy for an NPC, or when someone forgets their character sheet.
* **Use a premade example** expands to show a set of ready-to-play heroes. Pick one and it's added to your list as a full hero you can play or edit.

New heroes are added to whichever folder you're currently looking at.
`
};

const heroBuilder: HelpTopic = {
	id: 'hero-builder',
	title: 'The hero builder',
	summary: 'Building a hero step by step.',
	image: heroBuilderImage,
	content: `
The hero builder takes you through making a hero in the same order as the rulebook. The tabs along the top are the steps:

* **Start** - which sourcebooks to use. See [Choosing sourcebooks](#/help/hero-sourcebooks).
* **Ancestry**, **Culture**, **Career**, **Class** and **Complication** - pick one of each from the list. Once something is picked, its features appear underneath, along with any choices you need to make (skills, languages, abilities and so on).
* **Selections** - choices that don't belong to a single step, such as skills and languages that several features grant.
* **Details** - your hero's name, portrait and folder. See [Name, portrait and folder](#/help/hero-details).

Each tab shows its state underneath its name - whether it still needs something from you, or is done - so you can see at a glance what's left to do. Complications are optional.

On each step:

* **Random** picks something for you, if you haven't picked anything yet.
* **Unselect** clears what you picked, so you can choose again.

When you're done, click **Save Changes**. **Cancel** throws away your changes.

To change a hero later, open them and click **Edit** in the header. When your hero gains a level, you don't need the builder: see [Leveling up](#/help/hero-level-up).
`
};

const heroSourcebooks: HelpTopic = {
	id: 'hero-sourcebooks',
	title: 'Choosing sourcebooks',
	summary: 'Using third-party or homebrew content for a hero.',
	image: heroSourcebooksImage,
	content: `
The **Start** page of the hero builder lists every sourcebook the app knows about. Only the content in the sourcebooks you switch on here is offered when you build the hero.

The official sourcebooks are on by default. If you want to use **third-party** content, or **homebrew** your director has given you, switch its sourcebook on here first - otherwise its ancestries, classes, kits and so on won't appear in the lists.

If your director has sent you a sourcebook file, you can import it from this page too.

You can change a hero's sourcebooks later, without opening the builder, from **Options** on the hero sheet. See [Hero options](#/help/hero-options).

The Start page also explains each step of creating a hero, if you're new to the game.
`
};

const heroDetails: HelpTopic = {
	id: 'hero-details',
	title: 'Name, portrait and folder',
	summary: 'The Details page of the hero builder.',
	image: heroDetailsImage,
	content: `
The **Details** page of the hero builder is where you give your hero their identity:

* **Name** - type a name, or click the lightning button beside the box to pick from some suggestions.
* **Portrait** - choose a picture. It's shown on the hero list, at the top of the hero sheet, and as your hero's token on tactical maps.
* **Folder** - put the hero in a folder to group them with other heroes. See [Your heroes](#/help/hero-list).
* **Tutorial Mode** - for new players; see [Hero options](#/help/hero-options).

If any of your hero's sourcebooks contain **extensions** to your hero's ancestry, class, subclass, kit or domain, they're listed here as well. Switch on the ones you want this hero to use. See [Extensions](#/help/extensions).
`
};

const builderAncestry: HelpTopic = {
	id: 'builder-ancestry',
	title: 'Choosing an ancestry',
	summary: 'Your hero\'s species, and the traits you buy with ancestry points.',
	image: builderAncestryImage,
	content: `
The **Ancestry** page of the [hero builder](#/help/hero-builder) lists every ancestry in your hero's sourcebooks - dwarf, high elf, human, orc, and so on. Each one shows its description and its traits. Use the search box in the header to narrow the list, or click **Random** to let the app pick.

Click an ancestry to choose it. Its features then appear on the left, and anything you need to decide appears on the right under **Choices**.

**Signature traits** are features every member of the ancestry has; you don't need to do anything about them.

**Purchased traits** are bought with **ancestry points**. The number of points you have is shown on the ancestry, and each trait shows its cost. Pick traits until your points are spent; the tab shows the step as incomplete until you have.

Some ancestries have extra choices. A **revenant**, for instance, chooses the ancestry they had in their former life, and some traits let you pick a damage type or a skill.

Changed your mind? Click **Unselect** to clear the ancestry and pick another. Anything you chose for it is forgotten.

Your ancestry also suggests [cultures](#/help/builder-culture): the cultures typical of your ancestry are listed first on the Culture page.
`
};

const builderCulture: HelpTopic = {
	id: 'builder-culture',
	title: 'Choosing a culture',
	summary: 'Where your hero grew up: environment, organization and upbringing.',
	image: builderCultureImage,
	content: `
A hero's culture is made of three aspects - their **environment** (nomadic, rural, secluded, urban or wilderness), their **organization** (bureaucratic or communal) and their **upbringing** (academic, creative, labor, lawless, martial or noble). Each aspect gives you a skill, and the culture gives you a language.

The **Culture** page offers cultures in three groups:

* **Your Ancestry** - the culture typical of your hero's ancestry, with its three aspects already chosen.
* **Ancestral Cultures** and **Professional Cultures** - the sample cultures from the rulebook.
* **Bespoke Cultures** - build your own. Give the culture a name, then pick an environment, an organization and an upbringing yourself.

Once you've picked a culture, its features appear, and the **Choices** panel asks you for the language and skills it grants. Skills you already know from elsewhere are shown, so you don't pick one twice.

If none of the cultures on offer is quite right - say, an elf who grew up in a city - choose **Bespoke** and pick the three aspects yourself. The button beside the name box suggests a name.

Cultures are also in the Library - switch on **Include cultures from ancestries** there to see each ancestry's typical culture alongside the others. See [Library categories for heroes](#/help/library-hero-content).
`
};

const builderCareer: HelpTopic = {
	id: 'builder-career',
	title: 'Choosing a career',
	summary: 'What your hero did before adventuring, and the incident that changed it.',
	image: builderCareerImage,
	content: `
Your hero's career is what they did before they became a hero - an agent, an artisan, a farmer, a soldier, a watch officer, and so on.

Pick a career from the **Career** page. Each career grants some combination of:

* **Skills** and **languages**.
* A **perk**.
* **Renown**, **wealth** and **project points**.

Anything you need to choose shows up under **Choices**, on the right.

Every career also has a list of **inciting incidents** - the event that set your hero on the road to adventure. Click **Choose an inciting incident** to pick one from the career's list. It's purely for your story, so pick whichever inspires you; it's shown on your hero sheet as a reminder.

You can change your career, and your inciting incident, at any time by opening the builder again.
`
};

const builderClass: HelpTopic = {
	id: 'builder-class',
	title: 'Choosing a class',
	summary: 'Class, level, characteristics, subclass and class choices.',
	image: builderClassImage,
	content: `
Your class is the biggest decision you'll make. The **Class** page lists every class in your hero's sourcebooks; click one to choose it. Once you have, the page shows the class's choices, grouped by level. Each group is marked once everything in it has been chosen.

**Class Choices** come first:

* **Level** - the level your hero is starting at. You can change it here at any time. If your hero has enough XP to gain a level, an **Advance to level** button appears.
* **Characteristics** - your class gives you a 2 in its **primary characteristics**. (A few classes let you choose which characteristics are primary first.) Then choose an **array** - the set of values for your other characteristics - and then one of the ways of arranging it. The X button beside the heading clears your characteristics so you can start again.
* **Subclass** - most classes have one: a conduit's domains, a fury's aspect, a tactician's doctrine and so on. Click the button to choose one. Its features are added to your hero automatically.

Then come the choices for **Level 1**, **Level 2** and so on, up to your hero's level. These are things like your **kit** (or for a conduit, your **domains**), your **signature ability**, the **heroic abilities** you'll use, **perks**, and any other options a class feature gives you. Click a choice to see the options, and pick from the list.

Most of the time, you don't need to come back here to level up: see [Leveling up](#/help/hero-level-up).
`
};

const builderComplication: HelpTopic = {
	id: 'builder-complication',
	title: 'Choosing a complication',
	summary: 'An optional twist in your hero\'s background.',
	image: builderComplicationImage,
	content: `
A **complication** is an optional part of your hero's backstory - something strange that happened to them, with both a **benefit** and a **drawback**. You don't have to take one; leave the **Complication** page empty, and the step is still treated as complete.

If you'd like one, pick it from the list, or click **Random** and see what fate has in store. Some complications have their own choices (a skill, a language, an item); they appear under **Choices**.

Some complications take a bit of explaining at the table; you can always find the full text on the hero sheet, alongside your ancestry, culture and career.
`
};

const builderSelections: HelpTopic = {
	id: 'builder-selections',
	title: 'Skills and languages',
	summary: 'The Selections page: every skill and language choice in one place.',
	image: builderSelectionsImage,
	content: `
Lots of different features give you skills and languages - your culture, your career, your class, perhaps your complication. Rather than hunting for each choice, use the **Selections** page of the hero builder to make them all in one place.

The page has two lists, **Skills** and **Languages**, grouped the way the rulebook groups them (crafting, exploration, interpersonal, intrigue and lore skills, for example). The heading shows how many you've chosen out of how many you can choose, and shows a tick once you're done.

* Click a skill or language to choose it. The app works out which of your features it counts towards.
* Click it again to give it back.
* Skills and languages you already know from elsewhere are shown as chosen, and can't be removed here.
* Anything you're not allowed to choose - because none of your remaining choices allow it - is dimmed.

Hover over a skill to see what it covers.

If you'd rather make each choice separately, switch on **Advanced** at the bottom of the page. You'll then see every skill and language feature individually, with the options it allows.
`
};

const builderChoices: HelpTopic = {
	id: 'builder-choices',
	title: 'Making choices',
	summary: 'How feature choices work in the builder, and what happens when you change your mind.',
	image: builderChoicesImage,
	content: `
Lots of features ask you to choose something: a skill, a language, an ability, a kit, a perk, a damage type, an item, a title and so on. Wherever you are in the hero builder, these work the same way:

* A choice you haven't made yet is highlighted as a **warning**, and the tab it's on shows that it still needs your attention.
* Click the choice to see the options. For some (like abilities or kits), each option is shown in full, so you can compare them; for others (like skills), it's a simple list.
* If a feature lets you choose more than one thing, it tells you how many you have left.
* To change a choice, click the X beside it and choose again.

Some features give a different benefit depending on a choice, or let you choose a feature from another list entirely - for instance, a **perk** lets you choose any perk from the lists it allows, and some ancestry traits let you take a trait from a different ancestry.

**Changing your mind**: if you **Unselect** your ancestry, culture, career, class or complication, everything you chose for it is cleared too. Nothing is saved until you click **Save Changes**, so if you change something by mistake, **Cancel** puts your hero back as they were.

**Seeing the numbers**: the lightning button beside an ability (**Auto-calculate damage, potency, etc**) shows it with your hero's characteristics and kit bonuses already worked in, so you can see what it would really do.
`
};

const heroTutorial: HelpTopic = {
	id: 'hero-tutorial',
	title: 'Tutorial mode',
	summary: 'Learning your hero\'s abilities a little at a time.',
	image: heroTutorialImage,
	content: `
A first-level **DRAW STEEL** hero has a lot of options. If you're new to the game, it can help to start with a few, and add the rest as you get used to them. That's what **Tutorial Mode** is for.

Switch it on from the **Details** page of the hero builder, or from [Hero options](#/help/hero-options) on the hero sheet. Then pick a stage:

* **Stage 1** - no triggered actions, no abilities that cost your heroic resource, no disengage bonus from your kit, and no perks. Just your signature abilities, and the basics.
* **Stage 2** - abilities that cost up to 3 of your heroic resource, and triggered actions, are added. Still no perks.
* **Stage 3** - everything except perks.

Move up a stage whenever you're ready - after the first combat, say, or the first session. Turn Tutorial Mode off to get your hero's full set of options.

Tutorial mode doesn't change your hero; it only hides what you haven't unlocked yet, so you can switch it off at any time.
`
};

export const buildingSection: HelpSection = {
	id: 'building',
	title: 'Building a Hero',
	topics: [
		heroList,
		heroCreate,
		heroBuilder,
		heroSourcebooks,
		builderAncestry,
		builderCulture,
		builderCareer,
		builderClass,
		builderComplication,
		builderSelections,
		builderChoices,
		heroDetails,
		heroTutorial
	]
};
