import { HelpSection, HelpTopic } from '@/models/help';
import { FeatureFlags } from '@/utils/feature-flags';

import connectedAbilitiesImage from '@/assets/help/connected-abilities.png';
import connectedCampaignsImage from '@/assets/help/connected-campaigns.png';
import connectedChatImage from '@/assets/help/connected-chat.png';
import connectedHostingImage from '@/assets/help/connected-hosting.png';
import connectedInitiativeImage from '@/assets/help/connected-initiative.png';
import connectedJoiningImage from '@/assets/help/connected-joining.png';
import connectedMapImage from '@/assets/help/connected-map.png';
import connectedOutcomesImage from '@/assets/help/connected-outcomes.png';
import connectedPlayersImage from '@/assets/help/connected-players.png';
import connectedRollsImage from '@/assets/help/connected-rolls.png';
import connectedTableImage from '@/assets/help/connected-table.png';
import connectedTurnsImage from '@/assets/help/connected-turns.png';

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
* Answer the rolls and questions you put on the table, and take items you offer; see [The table](#/help/connected-table).
* Make rolls, and answer the rolls you ask for; see [Rolls](#/help/connected-rolls).
* See the map you're sharing, move their own hero's mini, and ping squares; see [The shared map](#/help/connected-map).
* Use their hero's abilities, choosing targets on the map; see [Using abilities](#/help/connected-abilities). You apply the results; see [Applying ability results](#/help/connected-outcomes).
* Roll initiative, and end their hero's turn; see [Rolling initiative](#/help/connected-initiative) and [Taking turns](#/help/connected-turns).

Your app is in charge throughout. Players' devices send requests ("move my mini here", "roll this for me", "use this ability on these targets", "end my turn"); your app checks each one, makes every roll, saves the result, and tells everyone what happened.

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

To let players join, click **Hosting** on the Session screen, choose a [campaign](#/help/connected-campaigns), and click **Start hosting**. You need a campaign to host: its party are the heroes your players play, and what you put on [the table](#/help/connected-table) is for them.

You get a short **code**. Click **Copy join link** and send the link to your players; or they can go to the app's join page and type in the code. Players need the connected players feature flag switched on too.

The **Hosting** dialog lists everyone who has joined, which hero each of them is playing, and the heroes nobody has chosen yet. A player whose device has gone quiet shows as **Not responding**; they usually come back by themselves.

* **Remove** - disconnects a player and frees their hero. They can't rejoin; the next time you start hosting there's a new code, which anyone can use.
* **Stop hosting** - ends the session. Each player is logged out and told the session has ended, and the chat is cleared. What's on [the table](#/help/connected-table) stays, as it's part of your session; it's there when you host again.

If you close the app, players are told you're away, and wait for you. When you open it again - or if you just reload the page, or your device loses its connection - hosting carries on with the same code, and players reconnect by themselves, still playing the same heroes, with the chat as it was.

**What players see**: only the map or file (an image or PDF) you choose with **Sharing**. Nothing else from your session is sent to their devices. See [The shared map](#/help/connected-map).

**Heroes during an encounter**: if a player's hero is in an encounter you're running, they play the encounter's copy, so the stamina, conditions and so on you change in the encounter reach their device, and their changes reach the encounter.

**X-cards**: a player can send you an X-card from their device, asking for the game to move on from what's happening now. A notice appears at the top of your screen, and stays until you close it. It doesn't say who sent it, and nobody else is told, so you can steer the game elsewhere without anyone having to explain.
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

To join your director's session, open the join link they sent you. (Or go to the join page, and enter the code they give you.) Enter your name, and click **Join**. As you join, the director's app gives you a colour of your own - whichever free colour is easiest to tell apart from everyone else's - and your pings and measures are shown in it, and your [3D dice](#/help/hero-rolls) are made in it. If you drop out and come back, you keep your colour. Your colour is the dot on your hero button at the top. To change it, click that button, and choose another under **Your Colour**; colours other players have are greyed out. Your director sees each player's colour beside their name.

You see the map your director is sharing, if any, what's on [the table](#/help/connected-table), and the chat: this is the **Table** screen. On a phone, the table is a bar above the map; tap **Open** on it to see what's there. Once you've joined, the bar at the bottom of the app has **Table**, to come back here (with a count of anything on the table waiting on your hero), and (once you're playing one) your hero, to see their sheet. To leave, click **Leave**.

At the table you can use your hero's abilities, with **Abilities** at the top (see [Using abilities](#/help/connected-abilities)), and when it's your hero's turn you're told, and can end it (see [Taking turns](#/help/connected-turns)).

**Your hero in play**: double-click your hero's mini on the map to open their panel. **Vitals** has their stamina, recoveries and conditions, and **Resources** their heroic resource and surges - change them here as you play (spend a recovery, gain a surge), and the changes reach your director. **Abilities** lists their abilities. Double-click the mini of a creature your hero controls - a companion or retainer, say - for its vitals and abilities.

**Choosing a hero**: click **Choose a hero** at the top of the page (once you're playing one, this button shows its name).

* Under **From the Director** are the heroes in your director's party. Click **Play** to play one, or **Give up** to stop playing it. A hero someone else is playing says who.
* Under **Your Heroes** are your own heroes. Click **Bring** to add one to the party and play it. It has to be the campaign's level, and only use the campaign's sourcebooks; if it doesn't, it says why. The hero you're playing is listed here too (it's saved to your heroes), with **Update**, which sends the director your copy straight away - though your changes are usually sent by themselves (see below).

**Your hero stays in step**: the hero you're playing is saved to your own heroes, and kept in step both ways while you're connected. Change it on your device (spend a recovery, say), and the change reaches your director; when your director changes it (damage in an encounter, say), the change reaches your copy. If you both changed it at the same time, your director's version is kept, and you're told.

**Safety**: if you'd like the game to move on from what's happening - for any reason - click **Safety** at the top of the page, then **Send an X-card**. Your director is told that a player sent it, but not who, and nobody else is told. You don't need to explain.

**If your page reloads**, or your phone closes it while you're in another app, you rejoin by yourself when you open it again, playing the same hero. If you were choosing an ability's targets, you carry on where you were. To stop rejoining, click **Leave**.

**If your director closes their app**, you're told they're away. Wait, and you'll reconnect by yourself when they're back. When they end the session, you're logged out and told; to join their next session, use the code they give you then.

If you can't connect at all, see [A player can't connect](#/help/faq-connected-players).
`
};

const connectedChat: HelpTopic = {
	id: 'connected-chat',
	title: 'Chat',
	summary: 'Talking to everyone, privately, or in character.',
	image: connectedChatImage,
	featureFlag: FeatureFlags.connectedPlayers.code,
	content: `
*Connected players is still being developed.*

While you're [hosting](#/help/connected-hosting), the chat shows alongside the Session screen; players see it alongside the map.

* **To everyone** or **To** someone in particular - a message to one person is only seen by them and by whoever sent it, and has a padlock beside it. The director doesn't see messages between players.
* **As yourself** or **As** your hero, in a language they know - for players who are playing a hero. A message in a language shows as gibberish to anyone whose hero doesn't know it. (The director understands every language.)

Messages show as speech bubbles - yours on the right - with a run of messages from the same person grouped together. Game items appear in the chat too, as boxed cards: rolls (see [Rolls](#/help/connected-rolls)), abilities that have been used (see [Using abilities](#/help/connected-abilities)), and things that happen, such as a hero ending their turn. The chat is a record: when something is put on [the table](#/help/connected-table) it says so, and when it's finished with - everyone has rolled, a poll has ended, the items have been taken - the chat keeps how it turned out.

The chat lasts as long as you're hosting. It's cleared when you stop, and it keeps the last 200 messages.
`
};

const connectedTable: HelpTopic = {
	id: 'connected-table',
	title: 'The table',
	summary: 'Things in play until they\'re dealt with: requests for rolls, polls, item offers, initiative, and the party\'s hero tokens.',
	image: connectedTableImage,
	featureFlag: FeatureFlags.connectedPlayers.code,
	content: `
*Connected players is still being developed.*

**The table** holds what's in play until it's dealt with. The director sees it in a sidebar on the Session screen, above the chat; the sidebar shows while you're hosting, and whenever anything is on the table. Players see it beside the map on the **Table** screen, whenever anything (hero tokens included) is on it. On a phone it's a bar above the map, saying what's on the table and how much is waiting on you; tap **Open** to see it.

* **Requests for a roll** - see [Rolls](#/help/connected-rolls).
* **Initiative** - see [Rolling initiative](#/help/connected-initiative).
* **Polls** and **item offers** - see below.
* **Ability results** for the director to apply - only the director sees these; see [Applying ability results](#/help/connected-outcomes).
* **Hero tokens** - the party's, at the top; see below.

Everyone sees everything on the table (except ability results), with anything waiting on them first and outlined. Things are for heroes, not for players' devices: if a player rejoins on another device, or someone else picks up their hero, what's waiting is still there for that hero. The table is saved with your session, so it's still there if you reload, or stop hosting and start again.

When something is put on the table, the chat says so; when it's finished with, it leaves the table, and the chat keeps how it turned out. The director can take anything off the table early (**Remove**, **End Poll**, **End Offer**, **Stop Waiting**).

**Polls** (directors): click **+** beside **Table**, then **Ask a Question**, to ask the party a question, such as which way they go or when to play next. Write the question and between two and eight answers, and choose which heroes to ask. The player playing each hero chooses one answer, once, by clicking it on the poll's card. Everyone sees how many chose each answer, and who, as the answers come in. Tick **Anonymous** to show only how many chose each answer, never who; players then see the results once the poll ends. A poll ends when every hero you asked has answered, or when you click **End Poll**.

**Hero tokens** belong to the party, not to one hero, and sit at the top of the table. Any hero can spend them: click **Spend**, and choose what for - 2 surges, succeeding on a saving throw you failed, rerolling a test, or (for 2 tokens) regaining stamina equal to your recovery value. They're taken from the party's tokens straight away, the surges or stamina go to the hero, and the chat says who spent what. The director can spend them for any hero (**Spend** lists the party), change how many there are with **-** and **+**, and (while hosting) click **Refresh** at the start of a game session to set them to one for each hero in the campaign's party. Hero tokens awarded for an encounter are added to them.

**Offering items** (directors): click **+** beside **Table**, then **Offer Items**, to hand out treasure, such as three healing potions found in a chest. Add each item and how many of it there are, write a note if you like, and choose which heroes can take them. Players decide between them who gets what: each clicks **Take** on an item's card to take one, and it goes straight into their hero's inventory, ready to use. Everyone sees how many are left and who has taken what. An offer ends when everything has been taken, or when you click **End Offer**.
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

**Asking for a roll** (directors): click **+** beside **Table**, then **Ask for a Roll**. Choose the roll, the characteristics heroes can add (each player picks one, if you allow more than one), any edges or banes, and which heroes in the party to ask.

The request goes on [the table](#/help/connected-table) as a single card, with a line for each hero you asked. The player playing each hero clicks **Roll** on their line; the edges or banes you set are chosen for them, but they can change them, and their best characteristic of the ones you allowed is picked for them. As each player rolls, their result fills in on everyone's card. Once everyone has rolled (or you click **Stop Waiting**), it leaves the table, and the chat keeps the results.
`
};

const connectedAbilities: HelpTopic = {
	id: 'connected-abilities',
	title: 'Using abilities',
	summary: 'Players use their hero\'s abilities (or their creatures\'), and everyone sees the result.',
	image: connectedAbilitiesImage,
	featureFlag: FeatureFlags.connectedPlayers.code,
	content: `
*Connected players is still being developed.*

A player uses their hero's abilities from the **Table** screen. Click **Abilities** at the top to see the hero's abilities, grouped by type (Main Actions, Maneuvers, Triggered Actions and so on), with their heroic resource and surges. Click one to use it.

**Creatures the hero controls**: a hero's companion, retainers and summons can act too. When the hero controls any, the top of the abilities list lets the player choose who's acting; clicking one of their minis on the map does the same. The **Abilities** button then shows who's acting (*Abilities · Wolf*). A creature's abilities cost nothing, and its power rolls use its own characteristics.

A bar appears under the map, showing the ability and who it can target. If you're sharing a map, the player clicks minis on it to choose the ability's targets - each one gets a red ring; click it again to take it off. (While they're choosing, they can't drag their own minis, so a click can't move one by mistake.) They choose any edges or banes, then click **Use and roll** - or **Cancel**. With no map shared, there are no targets to choose, but they can still use the ability.

The director's app makes the power roll, adding the hero's best characteristic of those the ability allows (or the one they've chosen for it under **Customize** on their sheet), so nobody can fiddle the dice.

Everyone sees it in the chat: who used which ability, its targets, how it rolled, and what it does at the tier it reached, with the hero's numbers worked out as on their sheet. Click it to see the whole ability, with that tier picked out. (In the whole ability, players see their own hero's numbers; for other heroes, it shows the ability as written.)

If the ability costs heroic resource, the director's app takes it from the hero (with any changes from the hero's features or their customization of it, as their sheet shows), and the chat says what was spent. If the hero doesn't have enough, nothing is spent, and the chat says that instead (the ability is still used, so the director can decide what happens).

If the ability had targets, the director decides what happens to them; see [Applying ability results](#/help/connected-outcomes).

The director can use abilities in the same way, for any monster or hero with a mini on the map - so they can stand in for a player who isn't there. See [Using a map in play](#/help/run-map).
`
};

const connectedTurns: HelpTopic = {
	id: 'connected-turns',
	title: 'Taking turns',
	summary: 'Players see when it\'s their hero\'s turn, and end it themselves.',
	image: connectedTurnsImage,
	featureFlag: FeatureFlags.connectedPlayers.code,
	content: `
*Connected players is still being developed.*

When the director starts a hero's turn in an encounter (from the encounter's turn order, as usual), the player playing that hero sees **It's your turn** on the **Table** screen.

Players can move their minis and use abilities at any time - not just on their turn - so they can use triggered actions, and the director can let them act when it suits. When they've finished, they click **End turn**: the director's app ends the hero's turn, and everyone sees *Keth ended their turn* in the chat.

Who goes next is still up to the director: in the encounter, click the turn button and choose, as usual. To have the players roll to see which side acts first, see [Rolling initiative](#/help/connected-initiative).
`
};

const connectedInitiative: HelpTopic = {
	id: 'connected-initiative',
	title: 'Rolling initiative',
	summary: 'The director asks for initiative, and any player can roll it.',
	image: connectedInitiativeImage,
	featureFlag: FeatureFlags.connectedPlayers.code,
	content: `
*Connected players is still being developed.*

At the start of an encounter, open its turn screen (the turn button in the encounter). While players are connected, under the choice of **Monsters** or **Heroes** there's **Ask the players to roll**.

That puts an initiative card on [the table](#/help/connected-table). Anyone - any player, or the director - can click **Roll**: the director's app rolls a d10, and the first roll counts. On 6 or more the heroes act first; otherwise the monsters do. The card shows who rolled and what, and the encounter is set to match (the turn screen updates if it's open), ready for the director to choose who starts the first round. The card then leaves the table, and the chat keeps the roll.
`
};

const connectedOutcomes: HelpTopic = {
	id: 'connected-outcomes',
	title: 'Applying ability results',
	summary: 'The director applies an ability\'s damage and conditions to its targets.',
	image: connectedOutcomesImage,
	featureFlag: FeatureFlags.connectedPlayers.code,
	content: `
*Connected players is still being developed.*

When a player uses an ability on targets they chose on the map, the director's app works out what it does to each one, and puts it on the director's [table](#/help/connected-table), a line for each part of the ability's effect (players don't see this card; they see the ability in the chat):

* **Damage**, after the target's damage immunity and weakness. (If the hero chooses the damage type, only immunity and weakness to all damage count.)
* **Conditions**, such as grabbed or slowed (save ends). A potency is checked against the target's characteristic: if it's high enough, the target resists, and the line says so. A target that's immune to the condition doesn't get it.
* Anything else the ability says, such as **push 2**, which the director does themselves.

Nothing happens until the director says so. On each line, the director clicks:

* **Apply**, for damage and conditions: the app applies them to the target, in the encounter it's in. Damage comes off temporary stamina first; minions share their squad's stamina and conditions.
* **Done**, for anything else, once they've done it (moved the mini, say).
* **Skip**, to leave that part out.

With more than one line waiting, **Apply all** applies all the damage and conditions at once (the lines the director does themselves still wait for **Done**), and **Skip all** skips everything that's left.

Until it's all dealt with, the card shows how many lines are still to do, and stays on the table. Once everything's applied, done or skipped, it leaves the table, and the director's chat keeps what was done. **Remove** takes it off the table, leaving what's left undone.

This works when you aren't hosting too: when you use an ability on a map yourself, its results go on your table in the same way.

Only plain damage and conditions are worked out. Dice in damage, conditions with conditions of their own (such as *if the target is already slowed*), and anything else are left as lines for the director.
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

To show players a map, start it on the Session screen, click **Sharing**, and switch the map on. (You can share an image or PDF instead - see [The second screen](#/help/second-screen).) Players see it as the [second screen](#/help/second-screen) does: everything under the fog of war is hidden, and so are hidden minis and reinforcements that haven't arrived yet. As you change the map, their view changes with it. Each player can turn the map to face them with **Turn**, or switch between **Plan** and **3D** to see it as a 3D scene with the minis as standees; that only changes how they see it, on their own device.

**Moving minis**: a player can drag the mini of the hero they're playing, and the minis of anything their hero controls in the encounter - their companion, retainers and summons. These have an outline on their map. Their device asks your app to move one; your app checks it's theirs and moves it, and everyone sees it move. Players can't move anything else.

The squares a mini is dragged over count towards its movement for the turn, and show on a badge on the mini; the count starts again at the start of its turn. If the move shouldn't count - they've been pushed, say - the player holds **Shift** as they let go. Hovering over a mini shows its stamina, conditions, speed and how far it's moved; double-clicking one of their own opens its vitals, resources and abilities.

**Distance and routes**: a player who sets **Measure from the selected mini** under **Tactical Maps** in [Settings](#/help/settings) can click a mini, then hover over any square to see how many squares away it is: in a straight line with **Distance** (diagonals count as one), or with **Route**, along the shortest way the mini could walk there, drawn on the map. **Esc** hides it, until they click a mini again. Everyone else - the director, the other players and the second screen - sees it too, as it changes, in that player's colour and labelled with their hero's name. Routes are shown exactly as the player sees them. Nobody sees a measure from a mini they can't see.

A player's mini has to stay on the map's floor, and can't go through a wall that blocks movement - a closed door, or a window or bars, included - but it can go through one that doesn't, such as a curtain. You can change whether any wall blocks movement in the map builder. You aren't limited: you can put any mini anywhere, through walls or off the map.

A hero's companion joins an encounter with them, under their control. Retainers and summons are under the hero's control once you add them to the hero in the running encounter.

**Pinging**: to point at a square, press and hold it for half a second. A ring pulses on that square for a few seconds, on everyone's map and on the second screen, labelled with who sent it - the hero's name, or the player's - in their colour (the director's are slate grey). A quick click or tap doesn't ping, and players can ping at most once a second.

You can ping your own map too, while it's the map you're sharing (though not while you're adding things to it, or painting fog). Your pings are labelled **Director**.

Regional maps can be pinged the same way, anywhere on the picture rather than on a square. See [Regional maps](#/help/region-maps).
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
		connectedTable,
		connectedRolls,
		connectedAbilities,
		connectedOutcomes,
		connectedInitiative,
		connectedTurns,
		connectedMap
	]
};
