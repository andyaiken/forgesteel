import { HelpSection, HelpTopic } from '@/models/help';
import { FeatureFlags } from '@/utils/feature-flags';

import connectedCampaignsImage from '@/assets/help/connected-campaigns.png';
import connectedChatImage from '@/assets/help/connected-chat.png';
import connectedHostingImage from '@/assets/help/connected-hosting.png';
import connectedJoiningImage from '@/assets/help/connected-joining.png';
import connectedMapImage from '@/assets/help/connected-map.png';
import connectedPlayersImage from '@/assets/help/connected-players.png';
import connectedRollsImage from '@/assets/help/connected-rolls.png';

// Connected players is still being developed, so every topic here is only shown to users with its feature flag.
// Their screenshots need players really connected, so they're taken by `npm run live -- --screenshots` (see scripts/live-session/shots.mjs)

const connectedPlayers: HelpTopic = {
	id: 'connected-players',
	title: 'Connected players',
	summary: 'Players join your session from their own devices.',
	image: connectedPlayersImage,
	featureFlag: FeatureFlags.connectedPlayers.code,
	content: `
*Connected players is still being developed.*

With **connected players**, each player joins your session from their own phone, tablet or computer. Once they've joined, they can:

* Play a hero from your campaign's party, or bring one of their own; see [Joining a session](#/help/connected-joining).
* Chat with you and with each other, in or out of character; see [Chat](#/help/connected-chat).
* Make rolls, and answer the rolls you ask for; see [Rolls](#/help/connected-rolls).
* See the map you're sharing, move their own hero's mini, and ping squares; see [The shared map](#/help/connected-map).

Your app is in charge throughout. Players' devices send requests ("move my mini here", "roll this for me"); your app checks each one, makes every roll, saves the result, and tells everyone what happened.

**Getting started**:

1. Set up a campaign: which folder of heroes is the party, the heroes' level, and which sourcebooks they can use. See [Campaigns](#/help/connected-campaigns).
2. On the Session screen, click **Hosting**, choose the campaign, and click **Start hosting**. See [Hosting a session](#/help/connected-hosting).
3. Send your players the join link.
4. Start a map, and share it with **Sharing**.

Each device connects directly to yours, so it works best when everyone is on wi-fi. If someone can't connect, see [A player can't connect](#/help/faq-connected-players).

Connected players and the [second screen](#/help/second-screen) show the same map, so you can use both: a TV for the people in the room, and their own devices for everyone.
`
};

const connectedCampaigns: HelpTopic = {
	id: 'connected-campaigns',
	title: 'Campaigns',
	summary: 'The party, the heroes\' level, and the sourcebooks players can use.',
	image: connectedCampaignsImage,
	featureFlag: FeatureFlags.connectedPlayers.code,
	content: `
*Connected players is still being developed.*

A **campaign** says which heroes your players can play, and which heroes they can bring. To set one up, click **Campaigns** on the Session screen, then click **+**.

* **Party** - a folder of your heroes. These are the heroes players can choose to play. A campaign's party can be empty, if your players are bringing their own heroes.
* **Hero Level** - the level heroes in this campaign are. A player can only bring a hero of this level.
* **Sourcebooks** - the sourcebooks heroes can use. A player can only bring a hero built from these.

While you're hosting a campaign, a hero in its party is **active** exactly when a player is playing it, so the heroes in play are the ones that are active. A hero a player brings is added to the party folder. See [Joining a session](#/help/connected-joining).
`
};

const connectedHosting: HelpTopic = {
	id: 'connected-hosting',
	title: 'Hosting a session',
	summary: 'Letting players join, keeping track of them, and stopping.',
	image: connectedHostingImage,
	featureFlag: FeatureFlags.connectedPlayers.code,
	content: `
*Connected players is still being developed.*

To let players join, click **Hosting** on the Session screen, choose a [campaign](#/help/connected-campaigns) (or **None**, if players won't be playing heroes), and click **Start hosting**.

You get a short **code**. Click **Copy join link** and send the link to your players; or they can go to the app's join page and type in the code. Players need the connected players feature flag switched on too.

The **Hosting** dialog lists everyone who has joined, which hero each of them is playing, and the heroes nobody has chosen yet. A player whose device has gone quiet shows as **Not responding**; they usually come back by themselves.

* **Remove** - disconnects a player and frees their hero. They can't rejoin; the next time you start hosting there's a new code, which anyone can use.
* **Stop hosting** - disconnects everyone. The chat is cleared, and each player's device tells them the session has ended.

If you reload the page or your device loses its connection, hosting carries on with the same code, and players reconnect by themselves, still playing the same heroes, with the chat as it was.

**What players see**: only the map you choose with **Sharing**. Nothing else from your session is sent to their devices. See [The shared map](#/help/connected-map).

**Heroes during an encounter**: if a player's hero is in an encounter you're running, they play the encounter's copy, so the stamina, conditions and so on you change in the encounter reach their device, and their changes reach the encounter.
`
};

const connectedJoining: HelpTopic = {
	id: 'connected-joining',
	title: 'Joining a session',
	summary: 'For players: joining, choosing a hero, and keeping it in step.',
	image: connectedJoiningImage,
	featureFlag: FeatureFlags.connectedPlayers.code,
	content: `
*Connected players is still being developed.*

To join your director's session, open the join link they sent you. (Or go to the join page, and enter the code they give you.) Enter your name, and click **Join**.

You see the map your director is sharing, if any, and the chat. To leave, click **Leave**.

**Choosing a hero**: click **Choose a hero** at the top of the page (once you're playing one, this button shows its name).

* Under **From the Director** are the heroes in your director's party. Click **Play** to play one, or **Give up** to stop playing it. A hero someone else is playing says who.
* Under **Your Heroes** are your own heroes. Click **Bring** to add one to the party and play it. It has to be the campaign's level, and only use the campaign's sourcebooks; if it doesn't, it says why. The hero you're playing is listed here too (it's saved to your heroes), with **Update**, which sends the director your copy straight away - though your changes are usually sent by themselves (see below).

**Your hero stays in step**: the hero you're playing is saved to your own heroes, and kept in step both ways while you're connected. Change it on your device (spend a recovery, say), and the change reaches your director; when your director changes it (damage in an encounter, say), the change reaches your copy. If you both changed it at the same time, your director's version is kept, and you're told.

If you can't connect at all, see [A player can't connect](#/help/faq-connected-players).
`
};

const connectedChat: HelpTopic = {
	id: 'connected-chat',
	title: 'Chat',
	summary: 'Talking to the table, privately, or in character.',
	image: connectedChatImage,
	featureFlag: FeatureFlags.connectedPlayers.code,
	content: `
*Connected players is still being developed.*

While you're [hosting](#/help/connected-hosting), the chat shows alongside the Session screen; players see it alongside the map.

* **To everyone** or **To** someone in particular - a message to one person is only seen by them and by whoever sent it. The director doesn't see messages between players.
* **As yourself** or **As** your hero, in a language they know - for players who are playing a hero. A message in a language shows as gibberish to anyone whose hero doesn't know it. (The director understands every language.)

Rolls appear in the chat too; see [Rolls](#/help/connected-rolls).

The chat lasts as long as you're hosting. It's cleared when you stop, and it keeps the last 200 messages - though a roll someone hasn't answered yet is never dropped.
`
};

const connectedRolls: HelpTopic = {
	id: 'connected-rolls',
	title: 'Rolls',
	summary: 'Rolling, and asking players for a roll.',
	image: connectedRollsImage,
	featureFlag: FeatureFlags.connectedPlayers.code,
	content: `
*Connected players is still being developed.*

Click **Roll** beside the chat to make a roll everyone can see: a **Power Roll**, a **Saving Throw**, or any **Dice**. Choose an edge or bane, and a modifier if there is one; a player playing a hero can also add one of their characteristics. The director's app makes every roll, so nobody can fiddle the dice.

**Asking for a roll** (directors): click **Roll**, then **Ask Players**. Choose the roll, the characteristics players can add (each player picks one, if you allow more than one), any edges or banes, and which players to ask.

The request appears in the chat as a single card, with a line for each player you asked. Each player clicks **Roll** on their line; the edges or banes you set are chosen for them, but they can change them, and their best characteristic of the ones you allowed is picked for them. As each player rolls, their result fills in on everyone's card.
`
};

const connectedMap: HelpTopic = {
	id: 'connected-map',
	title: 'The shared map',
	summary: 'What players see, moving minis, and pinging squares.',
	image: connectedMapImage,
	featureFlag: FeatureFlags.connectedPlayers.code,
	content: `
*Connected players is still being developed.*

To show players a map, start it on the Session screen, click **Sharing**, and switch the map on. Only maps can be shared. Players see it as the [second screen](#/help/second-screen) does: everything under the fog of war is hidden, and so are hidden minis and reinforcements that haven't arrived yet. As you change the map, their view changes with it.

**Moving minis**: a player can drag the mini of the hero they're playing, and the minis of anything their hero controls in the encounter - their companion, retainers and summons. These have an outline on their map. Their device asks your app to move one; your app checks it's theirs and moves it, and everyone sees it move. Players can't move anything else.

A hero's companion joins an encounter with them, under their control. Retainers and summons are under the hero's control once you add them to the hero in the running encounter.

**Pinging**: to point at a square, press and hold it for half a second. A ring pulses on that square for a few seconds, on everyone's map and on the second screen, labelled with who sent it - the hero's name, or the player's - in a colour of their own. A quick click or tap doesn't ping, and players can ping at most once a second.

You can ping your own map too, while it's the map you're sharing (though not while you're adding things to it, or painting fog). Your pings are labelled **Director**.
`
};

export const connectedSection: HelpSection = {
	id: 'connected',
	title: 'Connected Players',
	topics: [
		connectedPlayers,
		connectedCampaigns,
		connectedHosting,
		connectedJoining,
		connectedChat,
		connectedRolls,
		connectedMap
	]
};
