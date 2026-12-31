# Moderation demo

`/moderation/` shows a moderation dashboard with invented accounts and data. It has no login, no server and no
connection to a real chat. The screens and rules come from [Fallout Chat Mod](https://github.com/UNN-Devotek/FCM-Fallout-Chat-Mod).
The appeals are new.

## Demo behavior

- "View as" switches between the accounts. It replaces the login.
- Changes stay in `sessionStorage` until the browser tab closes. "Reset demo" restores the invented data.
- Picked pictures are not uploaded. They disappear after a reload.
- The live feed adds a prepared message every four seconds while it is open. The automatic filters check it.
- The ratings of the AI classifier are prepared with the messages.
- Nothing reaches Discord.

All names, messages and cases must stay invented. The page has `noindex`.

## Screens

| Group | Screens |
| --- | --- |
| Chat | Live feed, channels, commands |
| Players | Users, profile, player reports, bug reports, applications |
| Bans | Bans, new ban, ban details, appeals, evidence |
| Filters | Auto-moderation (rules, word filter, spam, settings), violations, blocked names |
| Discord | Voice channels, embeds |
| System | Audit log |
| Player | Profile, own reports, own applications, ban page with appeal |

## Permissions

| Action | Moderator | Admin, owner |
| --- | --- | --- |
| Mute, kick, ban, remove a ban, reports, filters | Yes | Yes |
| See evidence | Own bans | All |
| Ask a player, add notes to an appeal | Yes | Yes |
| Decide an appeal | No | Yes, if another person issued the ban |
| Wipe or delete an account, blocked names, mute announcements for everyone | No | Yes |

Staff accounts cannot be muted, kicked or banned. A ban needs a reason and at least one piece of evidence.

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

`site/scripts/moderation/`:

| Module | Responsibility | Uses the page |
| --- | --- | --- |
| `rules.js` | Permissions, states of bans and appeals | No |
| `actions.js` | Every change of the data, with its checks and audit entry | No |
| `automod.js` | Checks a message against the filters | No |
| `seed.js` | Invented data | No |
| `store.js` | Data of the browser tab | Storage |
| `dom.js`, `parts.js`, `pictures.js`, `markdown.js` | Elements that the screens share | Yes |
| `screens/` | One function for each screen | Yes |
| `main.js` | Navigation, account, drawing | Yes |

To add a screen, write its function and add one entry to `PAGES` or `DETAILS` in `main.js`.
To change the invented data in a way that old data cannot follow, raise `VERSION` in `seed.js`.
