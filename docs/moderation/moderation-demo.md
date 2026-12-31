# Moderation demo

`/moderation/` shows a moderation dashboard with invented accounts and data. It has no login, no server and no
connection to a real chat. The screens and rules come from [Fallout Chat Mod](https://github.com/UNN-Devotek/FCM-Fallout-Chat-Mod).
The appeals and the evidence of mutes are new.
A real version needs the [API](api.md) and the [Discord bot](discord-bot.md).

## Demo behavior

- `/ban-appeals/` shows only the side of the player. It shares the data with `/moderation/` in the same browser tab, but has its own account.
- "View as" switches between the accounts. It replaces the login.
- Changes stay in `sessionStorage` until the browser tab closes. "Reset demo" restores the invented data.
- Picked pictures are not uploaded. They disappear after a reload.
- The live feed adds a prepared message every four seconds while it is open. The automatic filters check it.
- Nothing reaches Discord.

All names, messages and cases must stay invented. The page has `noindex`.

## Screens

| Group | Screens |
| --- | --- |
| Chat | Live feed, channels, commands |
| Players | Users, profile, player reports, bug reports, applications |
| Bans and mutes | Bans, new ban, ban details, mutes, mute details, appeals, evidence |
| Filters | Auto-moderation (rules, word filter, spam, settings), violations, blocked names |
| Discord | Voice channels, embeds |
| System | Audit log |
| Player | Profile, own reports, own applications, ban page with appeal |

## Permissions

| Action | Moderator | Admin, owner |
| --- | --- | --- |
| Mute, kick, ban, remove a ban or mute, reports, applications | Yes | Yes |
| Turn a filter rule on or off, voice channels, embeds | Yes | Yes |
| Edit rules, word filter, spam limits, log channel, channels, commands | No | Yes |
| See and add evidence | Own bans and mutes, and those of the filters | All |
| Ask a player, add notes to an appeal | Yes | Yes |
| Decide an appeal | No | Yes, if another person issued the ban |
| Wipe or delete an account, blocked names, mute announcements for everyone | No | Yes |

Staff accounts cannot be muted, kicked or banned.

## Evidence

- A ban and a mute need a reason and at least one chat log or picture.
- "Mute" and "Ban" in the live feed put the message into the chat log.
- A mute from an automatic filter has the blocked message as evidence.
- "Ban instead" on a mute copies its evidence to the ban.
- Staff can add evidence later. Nobody can remove it.
- Bans and mutes keep their record and evidence after they end.

## Appeals

A banned player sees only the ban page. An appeal belongs to one ban.

| State | Meaning | Next |
| --- | --- | --- |
| Open | Staff must act | Waiting, or a decision |
| Waiting | Staff asked a question | Open after the answer, or a decision |
| Accepted | The ban is removed | None |
| Reduced | The ban ends earlier | New appeal after the wait |
| Denied | The ban stays | New appeal after the wait, or never |
| Withdrawn | The player took it back | New appeal at once |
| Closed | The ban ended in another way | None |

- A player can have one open appeal for a ban.
- A statement has 30 to 2000 characters and up to three pictures.
- A decision needs an explanation, which the player sees.
- Players see messages from "Moderation team", without the name of the staff member. They never see staff notes.

## Modules

`site/moderation/scripts/`:

| Module | Responsibility | Uses the page |
| --- | --- | --- |
| `rules.js` | Permissions, states of bans and appeals | No |
| `actions.js` | Every change of the data, with its checks and audit entry | No |
| `automod.js` | Checks a message against the filters | No |
| `seed.js` | Invented data | No |
| `store.js` | Data of the browser tab | Storage |
| `dom.js`, `parts.js`, `evidence.js`, `pictures.js`, `markdown.js` | Elements that the screens share | Yes |
| `screens/` | One function for each screen | Yes |
| `session.js` | Account menu, messages, running an action | Yes |
| `main.js` | Dashboard: navigation and drawing | Yes |
| `appealPage.js` | Page of the player at `/ban-appeals/` | Yes |

To add a screen, write its function and add one entry to `PAGES` or `DETAILS` in `main.js`.
To change the invented data in a way that old data cannot follow, raise `VERSION` in `seed.js`.
