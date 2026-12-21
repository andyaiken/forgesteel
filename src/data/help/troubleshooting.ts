import { HelpSection, HelpTopic } from '@/models/help';
import { FeatureFlags } from '@/utils/feature-flags';

const faqMissingContent: HelpTopic = {
	id: 'faq-missing-content',
	title: 'I can\'t find something',
	summary: 'Why an ancestry, class, item or monster might not be showing.',
	image: null,
	content: `
If something you expect to see isn't there, it's almost always down to which sourcebooks are switched on. Work through these:

**In the hero builder**: each hero has its own list of sourcebooks. If a third-party class, or your director's homebrew ancestry, isn't offered, open the **Start** page of the builder (or **Options** on the hero sheet) and switch its sourcebook on. See [Choosing sourcebooks](#/help/hero-sourcebooks).

**In the Library**: turn on the sourcebook toolbars from the **View** menu, and check that the sourcebook isn't hidden. See [Sourcebooks](#/help/sourcebooks).

**Someone else's homebrew**: if your director made it, you need their sourcebook file - ask them to export it, then import it. See [Your homebrew sourcebooks](#/help/homebrew-sourcebook).

**An extension**: extensions have to be switched on for each hero, on the **Details** page of the hero builder. See [Extensions](#/help/extensions).

**A subclass, culture or project**: some elements live inside others. In the Library, switch on **Include subclasses from classes**, **Include cultures from ancestries**, or **Include projects from items** / **imbuements** to see them in the list. See [Library categories for heroes](#/help/library-hero-content).

**A search**: check the search box in the header - a forgotten search term hides everything that doesn't match.

**A hero**: check the other folders on the Heroes screen, and the search box. A hero that's missing from the party overview or from an encounter may be inactive - its name is struck through; click its eye icon to make it active again. If you made the hero on another device, or in another browser, it won't be here at all; see [Where your data lives](#/help/your-data).
`
};

const faqPlayersHeroes: HelpTopic = {
	id: 'faq-players-heroes',
	title: 'Getting your players\' heroes',
	summary: 'For directors: bringing heroes from your players\' devices into your session.',
	image: null,
	content: `
Each player's heroes are stored on their own device. For a director to add them to encounters, the heroes need to be on the director's device too:

1. Each player opens their hero and clicks **Export**, then **Export as Data**. This saves a \`.ds-hero\` file.
2. They send you the file - by email, chat or a shared drive.
3. On the Heroes screen, click **Add**, then **Import Hero Files**, and pick the files. You can import several at once.
4. Put the heroes in a folder together (on the **Details** page of the hero builder), then, in [Settings](#/help/settings), choose that folder under **Start encounters with** in the **Encounter Runner** section, and under **Calculate difficulty based on these heroes** in the **Encounter / Montage Difficulty** section.

When you start an encounter, the active heroes in that folder are added automatically.

Remember that these are copies. When a hero levels up or changes their equipment, they need to send you a new file. Importing a hero you already have adds it as a second hero, so delete the old version first.

If your players use homebrew from one of your sourcebooks, their hero files include everything the hero needs, so you don't need anything extra.
`
};

const faqEncounterHeroes: HelpTopic = {
	id: 'faq-encounter-heroes',
	title: 'Heroes in a director\'s encounter',
	summary: 'What happens to a hero\'s stamina and resources during and after an encounter.',
	image: null,
	content: `
When a director starts an encounter, the heroes in their party are added to it. Within the encounter, the director can track each hero's stamina, conditions, heroic resource and so on, just as the player would on their own hero sheet.

When the director **finishes** the encounter, each hero's state from the encounter - their stamina, recoveries, conditions and resources - is saved back to the hero on the director's device, along with any **victories**, **wealth** and **renown** awarded. Any **hero tokens** awarded go to the party's pool, on the table.

This only affects the director's copy of the hero. Players using the app on their own devices track their own heroes; the two aren't connected. Most groups pick one approach: either the director tracks everyone during combat, or each player tracks their own hero and tells the director when something changes.
`
};

const faqHomebrewChanges: HelpTopic = {
	id: 'faq-homebrew-changes',
	title: 'Changing homebrew that heroes use',
	summary: 'How heroes pick up changes to the elements they were built with.',
	image: null,
	content: `
A hero keeps its own copy of everything it's built from - its ancestry, class, kit and so on. That's why you can send a hero file to someone who doesn't have your homebrew, and it still works.

Whenever the app loads, it refreshes each hero's elements from the sourcebooks you have, so a hero picks up any changes made to them since. If a sourcebook is missing, the hero keeps the copy it already has.

So, if you change a homebrew element:

* Heroes **on your device** pick up the change the next time the app loads. Changes to extensions are applied straight away.
* Heroes **on other devices** only pick it up once the player has updated their copy of the sourcebook: they click the sourcebook on the **Homebrew** toolbar of the Library, click **Update**, and choose your new file. See [Your homebrew sourcebooks](#/help/homebrew-sourcebook).

The choices a player made - which abilities they took, which skills they picked - are kept, as long as the updated element still offers them. If you remove an option that a hero had chosen, that hero needs to choose again; the hero builder shows the step as needing attention.
`
};

const faqConnectedPlayers: HelpTopic = {
	id: 'faq-connected-players',
	title: 'A player can\'t connect',
	summary: 'Why a player\'s device might not be able to join your session, and what to do.',
	image: null,
	featureFlag: FeatureFlags.connectedPlayers.code,
	content: `
*Connected players is still being developed.*

When players join your session from their own devices, each device connects directly to yours wherever it can. Most home and office wi-fi networks allow this, but some networks don't:

* **Mobile data**: most mobile networks block direct connections between devices.
* **Some other networks**: networks at schools, workplaces, hotels and cafés, and a few home internet providers, can block them too.

On those networks, the device connects through a **relay server** instead, which passes everything between the two devices. That usually works, but occasionally it can't: the relay can't be reached from that network, or it has used up its monthly allowance.

When a device can't connect either way, it shows a warning saying it **couldn't connect** to the director's device.

**What to do**:

* Connect the device to wi-fi instead of mobile data.
* If it's already on wi-fi, try a different network - a phone's hotspot doesn't usually help, as it uses mobile data.
* If nothing works, share the [second screen](#/help/second-screen) with that player over screen sharing instead.
`
};

const faqLostData: HelpTopic = {
	id: 'faq-lost-data',
	title: 'Keeping your data safe',
	summary: 'Backups, and what to do if your heroes have gone.',
	image: null,
	content: `
Because your data is stored in your browser, a few things can make it disappear: clearing your browsing data, using a private / incognito window, using a different browser, or some phones deleting site data for sites you haven't visited for a while.

**Before anything goes wrong**:

* Visit the [Backup](#/help/backup) page from time to time and download your heroes and sourcebooks. It only takes a moment.
* Export heroes you care about, and homebrew sourcebooks you've put work into.
* Keep your data in [Dropbox](#/help/dropbox), or if you're a Patreon supporter, use [cloud storage](#/help/cloud), which keeps your data on the server.

**If your data has gone**:

* Check you're using the same browser, on the same device, and not a private window.
* If you have a backup, import the hero files on the Heroes screen, and the sourcebook files from the **Homebrew** toolbar in the Library.
* If you used Dropbox or cloud storage, check that you're still connected under **Connections** in [Settings](#/help/settings). If you used Dropbox, your heroes and sourcebooks are also files in **Apps / Forge Steel** in your Dropbox, which you can import by hand.

Unfortunately, if there's no backup and no Dropbox or cloud copy, there's no way to get the data back - nothing is stored anywhere else.
`
};

const faqErrors: HelpTopic = {
	id: 'faq-errors',
	title: 'When something goes wrong',
	summary: 'Errors, reporting bugs, and getting the latest version.',
	image: null,
	content: `
**The error button**: if something goes wrong behind the scenes, a red warning button appears at the bottom right of the screen. Click it to see what happened: the **type** of error, where it happened, and any data that might help. If you report the problem, include this - it makes it much easier to fix.

**Part of the screen shows an error**: Forge Steel tries to keep a problem contained, so if one panel fails, the rest of the app still works. Try going back and opening it again.

**Reporting a bug**: click **About** at the bottom right of the screen, then follow the link for reporting a bug or suggesting a feature. Say what you were doing, what you expected, and what happened instead. If it's to do with a particular hero or piece of homebrew, attaching the exported file helps a lot. See [About and feedback](#/help/about).

**Getting the latest version**: the app updates itself. If you've heard about a new feature and can't see it, close the app (or every tab it's open in) and open it again. The version number is shown in the **About** panel.

**Something looks wrong on a printed sheet**: check the page size and orientation under **Classic View** in [Settings](#/help/settings), and your browser's print settings (margins, and "background graphics" for colour sheets).
`
};

export const troubleshootingSection: HelpSection = {
	id: 'troubleshooting',
	title: 'Questions and Troubleshooting',
	topics: [
		faqMissingContent,
		faqPlayersHeroes,
		faqEncounterHeroes,
		faqHomebrewChanges,
		faqConnectedPlayers,
		faqLostData,
		faqErrors
	]
};
