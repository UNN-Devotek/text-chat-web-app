# Discord bot integration

Plan for a real service behind the [moderation demo](moderation-demo.md). Nothing here is built in this repository.
The behavior comes from the bot of [Fallout Chat Mod](https://github.com/UNN-Devotek/FCM-Fallout-Chat-Mod) (FCM), except the appeals and the
evidence of mutes. The endpoints are in [api.md](api.md).

## Parts

```mermaid
flowchart LR
  subgraph Discord
    G[Gateway events]
    R[REST API]
  end
  subgraph Service
    B[Bot] --> M[Moderation service]
    A[HTTP API] --> M
    C[Chat relay] --> F[Automatic filters] --> M
    M --> D[(Database)]
    M --> O[(Object storage)]
  end
  G --> B
  B --> R
  W[Dashboard] --> A
  P[Chat mod and overlay] <--> C
  B <--> C
```

- One bot connection serves all features. Features must not log in again.
- The bot, the API and the relay must call the same moderation service. A slash command and a button then have the same checks, audit entry and result.
- The bot token must stay in the service. The dashboard never talks to Discord.

## Setup

### Gateway intents

| Intent | Privileged | Used for |
| --- | --- | --- |
| `Guilds` | No | All features |
| `GuildMessages`, `MessageContent` | `MessageContent` | Messages from Discord to the chat, pictures in report threads |
| `GuildMessageTyping` | No | Typing display |
| `GuildVoiceStates` | No | Voice channels |
| `GuildMessageReactions` | No | Reaction roles |
| `GuildMembers` | Yes | Role changes of staff |
| `GuildScheduledEvents` | No | Scheduled events |

`Message`, `Channel` and `Reaction` partials are necessary. Without them, reactions to messages from before the last restart are lost.

### Permissions of the bot

| Permission | Used for |
| --- | --- |
| View Channels, Send Messages, Embed Links, Read Message History | All features |
| Manage Messages | Removes blocked or too long messages |
| Moderate Members | Mute as a Discord timeout |
| Kick Members, Ban Members | Kick and ban |
| Manage Roles | Reaction roles, roles of banned members, voice channels |
| Manage Channels, Move Members, Connect | Voice channels |
| Create Private Threads, Send Messages in Threads, Manage Threads | Report and appeal threads |
| Mention Everyone | Mentions of the staff roles in threads |
| Manage Events | Scheduled events |

The highest role of the bot must be above every role that it gives or removes. The bot must not have Administrator.

### Configuration

| Name | Contents | Where |
| --- | --- | --- |
| `DISCORD_TOKEN` | Bot token. Empty turns the bot off | Secret |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | Login with Discord | Secret |
| `DISCORD_SERVER_ID` | The Discord server | Environment |
| `OWNER_ROLE_ID`, `ADMIN_ROLE_ID`, `MODERATOR_ROLE_ID` | Staff roles | Environment |
| `DISCORD_EVENTS_CHANNEL_ID`, `DISCORD_BOT_COMMANDS_CHANNEL_ID` | Optional channels | Environment |
| Log channel, voice channels, channel connections, filters | Changed by staff | Database, through the API |

## Staff roles

1. A person logs in with Discord. The service reads their roles in the Discord server and maps them: owner, then admin, then moderator.
2. The service checks the role again on each request, with a cache of at most 5 minutes.
3. A role change or a member who leaves ends the staff session. A check every 5 minutes covers missed events.

A role that the client sends must never count. Linked accounts of other platforms do not give staff rights.

## Moderation actions

| Action | Chat | Discord | After the end |
| --- | --- | --- | --- |
| Kick | Closes the connection, blocks it for 5 minutes | `/moderate kick` removes the member from the server | Player reconnects |
| Mute | Rejects messages at once, connection stays | Timeout. Discord allows at most 28 days, the chat 30 | Timeout is removed |
| Temporary ban | Closes the connection, blocks login except the appeal | Removes roles and stores them, disconnects from voice | Roles return |
| Permanent ban | As above, also revokes devices and blocks the linked platform accounts | Server ban | On removal: server ban ends, roles return |
| Delete message | Removes it in all clients | Deletes the connected message | None |

- Staff accounts are protected from all actions.
- A ban and a mute need evidence. The service must check this, not only the page.
- The chat action must succeed without Discord. The API then returns the Discord problems as `warnings`, for example a role above the bot.
- A job every 5 minutes ends expired bans and mutes and reverses their Discord part.
- An action goes to every instance of the relay, so that all connections of the player close.
- Each action writes an audit entry and posts to the log channel.

## Message connection

A channel can have one connected Discord channel.

**Discord to chat:** ignore the bot itself and marked messages. Find the connected channel. Delete messages over the length limit of the chat and send
the text back to the author. Turn mentions into names. Check the shared slow mode and the filters. Then deliver and store the message.

**Chat to Discord:** remove raw mentions. Add a marker against loops. Allow only mentions that the service resolved. Send at most 4 messages each second through a queue.
Store the Discord message ID, which edits and deletions need.

Typing in a connected Discord channel appears in the chat. It is never stored.

## Automatic filters

Messages from the chat and from Discord go through the same rules, in this order: staff exemption, AI classifier, word filter, spam, other rules.

| Result | In the chat | For a message from Discord |
| --- | --- | --- |
| Block | Not delivered, sender gets a notice | Bot deletes the message and sends a direct message |
| Alert staff | Delivered | Entry in the log channel |
| Time out, mute | Mute with the message as evidence | Discord timeout |

- The classifier runs in the service. It gets only the message text, without a name or ID. The privacy policy must name the provider.
- If the classifier fails, the word lists take over.
- Test mode only writes a violation.
- Names are checked at registration and at each change, against the blocked names and the classifier.

## Slash commands

The bot registers them for the Discord server at start and changes only commands with a new definition.

| Command | For | Result |
| --- | --- | --- |
| `/moderate kick`, `mute`, `unmute`, `ban`, `unban`, `delete-message` | Staff | The moderation action. `ban` and `mute` need evidence, as text or attachment |
| `/moderate history` (new) | Staff | Bans, mutes and appeals of a player |
| `/report player`, `/report bug` | Everyone | A report |
| `/apply` | Everyone | Link to the application form |
| `/appeal` (new) | Everyone | Link to the appeal page |
| `/help` | Everyone | List of commands |
| Commands from the command editor | As configured | Same answer as in the chat |

- Player fields use autocomplete over the chat, game and Discord name.
- Answers to staff commands are visible only to the person who used them.
- The Discord permission only hides a command. The service must check the staff role each time.
- Answer within 3 seconds, or defer the answer.

## Reports

1. A report from the website, the chat or Discord gets one shared number.
2. The bot opens a private thread for it and mentions moderators. Buttons close or delete the report.
3. The bot adds pictures from the thread to the report: up to 3, at most 5 MB each, only from the Discord CDN.
4. A change of the status on the dashboard updates the thread, and the other way around.

## Appeals (new)

1. The ban notice has a link to the appeal page. The bot sends it as a direct message before a server ban, because it cannot write to the person afterwards.
2. A banned person logs in with a session that allows only the [appeal endpoints](api.md#own-cases).
3. The bot opens a private thread for each appeal in a staff channel, with the ban, a link to the dashboard and the reviewer.
4. Staff discuss in the thread. Only messages that somebody sends on the dashboard go to the player.
5. A decision is possible only on the dashboard, where the evidence and the check of the issuer are.
6. "Remove the ban" and "Shorten the ban" use the same service as the bans, so Discord roles and the server ban follow.

A permanently banned player is not in the Discord server. The appeal page must therefore work without the bot.

## Voice channels

1. A member joins the lobby. The bot creates a voice channel, moves the member and posts a panel.
2. The owner can lock, hide, rename, limit, permit, reject, kick and transfer. Another member can claim the channel after the owner leaves.
3. The bot deletes the empty channel. A check every minute and at each start covers missed events.

## Embeds and reaction roles

- The dashboard previews, stores and sends embeds. Limits: title 256, text 4096, 25 fields, 6000 characters in total.
- For reaction roles, the bot adds the reactions and stores message, reaction and role. A reaction gives the role, removing it takes the role away.
- The service offers only roles below the role of the bot.
- The service must import pictures from other sites itself, with protection against internal addresses, and store a copy.

## Optional parts of the FCM bot

These do not belong to moderation: scheduled events, giveaways, wiki and game lookups, supporter names and colors, release posts, GitHub tickets,
help card in the command channel.

## Data

| Table | Contents |
| --- | --- |
| `users`, `linked_identities` | Account and its Discord or platform IDs |
| `bans`, `mutes`, `evidence` | Cases. Evidence points to a ban or a mute |
| `banned_identities` | Blocked platform IDs of permanent bans |
| `appeals`, `appeal_entries` | Statement, messages, notes, decision |
| `reports`, `applications` | Cases from players |
| `audit_log`, `automod_violations` | Append only, with a time limit |
| `automod_rules`, `word_filters`, `blocked_names`, `settings` | Filters |
| `channels`, `commands` | Chat setup, including the connected Discord channel |
| `discord_message_links`, `case_threads` | Discord message or thread of a message, report or appeal |
| `embeds`, `reaction_role_panels`, `voice_channels` | Discord features |

## Failures

| Failure | Behavior |
| --- | --- |
| Discord is down | Chat and dashboard continue. Channel and role lists return 503 |
| Rate limit | Wait for the time that Discord returns. Do not send a create request again if its result is unknown |
| Restart | Load voice channels, reaction roles and threads from the database, then compare them with Discord |
| Two instances | Only one may hold the bot connection |

## Build order

1. Accounts, staff roles, audit log
2. Bans and mutes with evidence, kicks
3. Bot connection with moderation actions and log channel
4. Appeals
5. Filters and violations
6. Reports with threads, applications
7. Message connection and slash commands
8. Voice channels, embeds, reaction roles

## Open questions

- The chat backend of Text Chat belongs to fo76.chat. Can this service control its connections, or does that backend add the endpoints itself?
- Which login do players use? An appeal needs proof that the person owns the banned account.
- Which Discord server gets the bot, and who holds the token?
- How long are evidence, chat logs and closed appeals kept?
