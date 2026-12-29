import { HelpSection, HelpTopic } from '@/models/help';

import gettingAroundImage from '@/assets/help/getting-around.png';
import welcomeImage from '@/assets/help/welcome.png';

const welcome: HelpTopic = {
	id: 'welcome',
	title: 'Welcome to Forge Steel',
	summary: 'What the app is for, and where to begin.',
	image: welcomeImage,
	content: `
**FORGE STEEL** is a companion app for **DRAW STEEL**. It's useful whichever side of the table you're on:

* **Players** build heroes step by step, then use them at the table - tracking stamina, resources and conditions, rolling dice, and managing equipment and projects.
* **Directors** prepare encounters, montages, negotiations, tactical and regional maps, and whole adventures, and then run them during the session.
* **Content creators** browse every official element of the game, and build their own homebrew - from a single item to an entire class.

Where to start depends on your role:

* **Players**: go to **Heroes** in the footer and create a hero; see [Creating a hero](#/help/hero-create). If you'd rather start playing straight away, pick a premade hero instead.
* **Directors**: go to the **Library** and build an encounter; see [Building an encounter](#/help/encounter-builder). When it's time to play, start it on the **Session** screen; see [The Session screen](#/help/session).
* **Content creators**: browse the official content in the **Library**, then make your own; see [Creating homebrew](#/help/homebrew-create).

Once you've used the app for a while, the top of the welcome screen shows what you've looked at **recently** - the last ten heroes and Library elements you opened on this device. Click one to go straight back to it.

The **...** button at the top right of the welcome screen links to every part of the app, including a couple of things you won't find anywhere else: the [Backup](#/help/backup) page and the [Clocktower](#/help/clocktower) script.
`
};

const gettingAround: HelpTopic = {
	id: 'getting-around',
	title: 'Getting around',
	summary: 'The navigation bar, the header, and the buttons at the bottom right.',
	image: gettingAroundImage,
	content: `
The app is split into three main sections, and you can switch between them with the navigation bar at the bottom left of every screen:

* **Heroes** - your player characters. See [Your heroes](#/help/hero-list).
* **Library** - all the game content, official and homebrew. See [Browsing the Library](#/help/library).
* **Session** - the director's screen for running a game. See [The Session screen](#/help/session).

The shield at the far left takes you back to the welcome screen, and **Help**, at the end of the bar, opens this guide on the topic for the screen you were looking at.

At the bottom right of every screen are:

* **Roll** - roll some dice, whatever you're doing; see [Rolling dice](#/help/hero-rolls). It's only there when 3D dice are switched on in [Settings](#/help/settings).
* **Reference** - rules, conditions, skills, languages and standard abilities. See [Rules reference](#/help/reference).
* **Settings** - app-wide preferences. See [Settings](#/help/settings).
* **About** - version information, and where to report bugs. See [About and feedback](#/help/about).
* **Patreon** - opens the app's Patreon page, if you'd like to support development.

On a phone, all of these except **Roll** are under a **...** button.

The header at the top of each screen holds the buttons for whatever you're looking at - editing, exporting, deleting and so on. On a phone, these buttons show their icons only; hover over or long-press one to see what it does.
`
};

const data: HelpTopic = {
	id: 'your-data',
	title: 'Where your data lives',
	summary: 'Your heroes and homebrew are saved in this browser.',
	image: null,
	content: `
Everything you create - heroes, homebrew sourcebooks, the current session and your settings - is saved automatically in your browser's local storage. There's no account to create, and nothing is sent anywhere, unless you choose to keep your data in Dropbox or the cloud.

That has a couple of consequences worth knowing about:

* Your data is tied to **this browser on this device**. If you open the app on your phone, you won't see the heroes you made on your laptop.
* If you clear your browser's site data, your heroes and homebrew go with it.

To keep your work safe, or to move it to another device, you can:

* Export a hero or a sourcebook as a data file, and import it elsewhere. See [Exporting and sharing a hero](#/help/hero-export) and [Sourcebooks](#/help/sourcebooks).
* Download everything at once from the [Backup](#/help/backup) page.
* Keep your data in your own Dropbox. See [Storing your data in Dropbox](#/help/dropbox).
* If you're a Patreon supporter, keep your data in the cloud. See [Cloud storage](#/help/cloud).

You can also install the app on your device from your browser's menu ("Install app" or "Add to Home Screen"). It then opens in its own window and works offline.
`
};

const glossary: HelpTopic = {
	id: 'glossary',
	title: 'Words used in the app',
	summary: 'Sourcebooks, elements, extensions, sessions and other terms.',
	image: null,
	content: `
Most of the words in Forge Steel come from **DRAW STEEL** itself. A few are the app's own:

* **Element** - any single thing in the Library: an ancestry, a class, an item, a monster group, an encounter, and so on.
* **Sourcebook** - a collection of elements. The official rules are in sourcebooks, and so is your homebrew. See [Sourcebooks](#/help/sourcebooks).
* **Homebrew** - elements you've made (or imported) yourself. They live in your own sourcebooks, and only you can change them. See [Creating homebrew](#/help/homebrew-create).
* **Extension** - a piece of homebrew that adds to an existing element, rather than replacing it. See [Extensions](#/help/extensions).
* **Share code** - a short code that holds a single element, for passing it to someone else. See [Exporting and share codes](#/help/share-codes).
* **Folder** - a group of heroes, usually one per campaign. See [Your heroes](#/help/hero-list).
* **Party** - a group of heroes playing together, usually the active heroes in one folder. See [Party overview](#/help/party).
* **Session** - the encounters, montages, negotiations, maps and counters a director is currently running. See [The Session screen](#/help/session).
* **Second screen** - a separate window showing players what the director chooses to share. See [The second screen](#/help/second-screen).
* **Interactive view** and **Classic view** - the two ways of looking at a hero: on screen, or as a printable character sheet. See [The hero sheet](#/help/hero-sheet) and [Classic view and printing](#/help/hero-classic).
* **EV** - encounter value: how much a monster or terrain object contributes to an encounter's difficulty. See [Encounter difficulty and EV](#/help/encounter-difficulty).
* **Feature flag** - a code that switches on an experimental or supporter-only feature. See [Settings](#/help/settings).
`
};

const installApp: HelpTopic = {
	id: 'install-app',
	title: 'Installing the app',
	summary: 'Using Forge Steel like an app, and offline.',
	image: null,
	content: `
Forge Steel runs in your web browser, but you can also **install** it, so it behaves like an ordinary app:

* It gets an icon on your home screen, desktop or dock.
* It opens in its own window, without the browser's address bar and tabs - giving you more room on a phone.
* It works **offline**, once it's been installed. That's handy if the signal at your game venue is patchy.

How to install it depends on your browser:

* **Chrome** or **Edge** on a computer - click the install icon at the right of the address bar, or choose **Install** from the browser's menu.
* **Chrome** on Android - open the menu and choose **Add to Home screen** or **Install app**.
* **Safari** on an iPhone or iPad - tap the **Share** button, then **Add to Home Screen**.
* **Safari** on a Mac - choose **File**, then **Add to Dock**.

The installed app keeps itself up to date: when a new version is available, it's downloaded in the background and used the next time you open the app.

An installed app uses the same storage as the website, in the same browser. On some devices, though (iPhones in particular), the installed app has its own storage - so heroes you made in Safari won't appear in the installed app. Use export and import, or the [Backup](#/help/backup) page, to move them across. See [Where your data lives](#/help/your-data).
`
};

const shortcuts: HelpTopic = {
	id: 'shortcuts',
	title: 'Shortcuts and tips',
	summary: 'Undo, redo, search and other time-savers.',
	image: null,
	content: `
**Undo and redo**: the encounter builder, the tactical map builder, and everything you run in a session (encounters, montages, negotiations and counters) keep a history of your changes. Use the undo and redo buttons, or the keyboard:

* **Ctrl+Z** (or **Cmd+Z** on a Mac) to undo.
* **Ctrl+Shift+Z** or **Ctrl+Y** (or **Cmd+Shift+Z**) to redo.

The keyboard shortcuts don't apply while you're typing in a text box, or while a dialog is open.

**Search**: most lists have a search box in the header, which matches any part of a name. In this guide, the search matches the text of every topic; type several words to find topics that contain all of them.

**Random choices**: the lightning button beside a name box suggests a random name; **Random** in the hero builder makes a choice for you.

**Hover for help**: icons with a small **i** explain what a setting does. Hover over (or on a touch screen, tap) a button with only an icon to see what it does.

**Quick links**: the welcome screen lists the heroes and Library elements you looked at most recently, so you can get straight back to them. See [Welcome to Forge Steel](#/help/welcome).

**Help for this screen**: the **Help** button in the navigation bar opens this guide at the topic for the screen you were on.
`
};

export const gettingStartedSection: HelpSection = {
	id: 'getting-started',
	title: 'Getting Started',
	topics: [
		welcome,
		gettingAround,
		data,
		installApp,
		shortcuts,
		glossary
	]
};
