# API for the moderation dashboard

Endpoints that a real service needs, so that each screen of the [demo](moderation-demo.md) works. Nothing here is built in this repository.
The Discord side is in [discord-bot.md](discord-bot.md).

"FCM" means that [Fallout Chat Mod](https://github.com/UNN-Devotek/FCM-Fallout-Chat-Mod) has an equal endpoint, partly with another path or role.
"New" means that no such endpoint exists there.

## Conventions

- Base path `/api`, JSON, times as ISO 8601 in UTC.
- Session cookie with `HttpOnly`, `Secure` and `SameSite=Lax`. Requests that change data also need a check of the origin.
- Roles: **P** player, **M** moderator and above, **A** admin and owner, **O** owner. **B** marks access for banned players.
- Lists use `?limit=50&cursor=...` and return `{ "data": [], "nextCursor": null }`.
- Errors: `{ "type": "validation", "detail": "Enter a reason." }`.

| Status | Meaning |
| --- | --- |
| 400 | Invalid input |
| 401 | No session |
| 403 | Role is too low, or `type: "banned"` with category, reason and end |
| 404 | Not found, or the person may not know that it exists |
| 409 | Conflict: protected account, already banned, appeal closed |
| 413, 415 | File too large, or not a picture |
| 429 | Too many requests, with `Retry-After` |
| 503 | Discord is not available |

## Session

| Method and path | Role | Purpose | Source |
| --- | --- | --- | --- |
| `GET /auth/discord`, `GET /auth/discord/callback` | None | Login | FCM |
| `POST /auth/logout` | P, B | Ends the session | FCM |
| `GET /api/me` | P, B | Account, role, active ban or mute | FCM |

A banned person gets a session that allows only endpoints with **B**. FCM blocks banned people completely, so this is new.

## Users

| Method and path | Role | Purpose | Source |
| --- | --- | --- | --- |
| `GET /api/users?search=` | M | List | FCM |
| `GET /api/users/:id` | M, own | Profile | FCM |
| `GET /api/users/:id/messages` | M | Messages | FCM |
| `GET /api/users/:id/cases` | M | Bans and mutes | New |
| `POST /api/users/:id/kick` | M | `{ reason }` | FCM |
| `PUT /api/users/:id/announcement-mute` | M | `{ muted }` | FCM |
| `PUT /api/settings/announcement-mute` | A | `{ muted }` for everyone | FCM |
| `POST /api/users/:id/wipe` | A | Removes names. Owner only in FCM | FCM |
| `DELETE /api/users/:id` | A | Deletes the account. Owner only in FCM | FCM |

## Bans, mutes and evidence

| Method and path | Role | Purpose | Source |
| --- | --- | --- | --- |
| `GET /api/bans`, `GET /api/bans/:id` | M | Bans | FCM |
| `POST /api/bans` | M | New ban, multipart | FCM |
| `POST /api/bans/:id/reverse` | M | `{ reason }` | FCM |
| `GET /api/mutes`, `GET /api/mutes/:id` | M | Mutes | New |
| `POST /api/mutes` | M | New mute, multipart. FCM has no evidence for mutes | Changed |
| `POST /api/mutes/:id/reverse` | M | `{ reason }` | Changed |
| `POST /api/bans/:id/evidence`, `POST /api/mutes/:id/evidence` | M | Adds evidence | New |
| `GET /api/evidence?kind=` | M | Gallery | FCM, bans only |
| `GET /api/evidence/:id/file` | M | Picture | FCM |

Fields of a new ban or mute:

| Field | Ban | Mute | Rule |
| --- | --- | --- | --- |
| `userId` | Yes | Yes | Not a staff account |
| `category` | Yes | No | One of the fixed categories |
| `reason` | Yes | Yes | Ban up to 4000 characters, mute 500 |
| `days` | 1 to 3650, or empty for permanent | No | |
| `minutes` | No | 1 to 43200 | |
| `evidenceText` | Text or a file is necessary | Same | Up to 8000 characters |
| `evidenceFiles` | Up to 5 | Up to 5 | PNG, JPG, GIF, WebP, 10 MB each |
| `messageIds` | Optional | Optional | The service copies the messages, so that a later deletion does not remove them |
| `copyFromMuteId` | Optional | No | "Ban instead" |

```json
{
  "data": { "id": "...", "number": 1048, "until": null, "evidence": [{ "id": "...", "type": "picture", "name": "chat.png", "createdAt": "..." }] },
  "warnings": ["The role of the player is above the bot."]
}
```

Rules for evidence:

- Admins see everything. Moderators see the evidence of cases that they or the filters issued. Other evidence returns 404, and lists show only the count.
- Detect the file type from its contents, not from its name. Store pictures under a random key in private storage.
- Deliver pictures through the API with `nosniff`, without a public address.
- Evidence cannot be changed or removed. Each addition gets an audit entry.

## Appeals

All are new.

| Method and path | Role | Purpose |
| --- | --- | --- |
| `GET /api/appeals?state=&reviewer=` | M | List |
| `GET /api/appeals/:id` | M | Statement, messages, notes, ban, decision |
| `PUT /api/appeals/:id/reviewer` | M | `{ userId }` or `null` |
| `POST /api/appeals/:id/messages` | M | `{ text }`, state becomes waiting |
| `POST /api/appeals/:id/notes` | M | `{ text }`, staff only |
| `POST /api/appeals/:id/decision` | A, not the issuer | `{ outcome, reason, days, retryDays }` |

`outcome` is `accepted`, `reduced` or `denied`. `retryDays: null` makes the decision final. The decision and the change of the ban must be one transaction.

## Own cases

| Method and path | Role | Purpose | Source |
| --- | --- | --- | --- |
| `GET /api/me/ban` | P, B | Category, reason, end, whether an appeal is possible | New |
| `GET /api/me/appeals` | P, B | Own appeals without notes and staff names | New |
| `POST /api/me/appeals` | B | Statement of 30 to 2000 characters, up to 3 pictures of 5 MB | New |
| `POST /api/me/appeals/:id/messages` | B | `{ text }` | New |
| `POST /api/me/appeals/:id/withdraw` | B | Takes the appeal back | New |
| `GET /api/me/reports?type=` | P | Own reports | FCM |
| `GET /api/me/applications` | P | Own applications without staff notes | FCM |

## Reports and applications

| Method and path | Role | Purpose | Source |
| --- | --- | --- | --- |
| `POST /api/reports` | P | Type, text up to 2000 characters, players, up to 3 pictures of 5 MB | FCM |
| `GET /api/reports?type=&status=`, `GET /api/reports/:id` | M | Reports | FCM |
| `PATCH /api/reports/:id` | M | `{ status }`: open, reviewed, closed | FCM |
| `GET /api/application-form` | P | Questions | FCM |
| `PUT /api/application-form` | A | Questions | FCM |
| `POST /api/applications` | P | Answers | FCM |
| `GET /api/applications`, `GET /api/applications/:id` | M | Applications | FCM |
| `PATCH /api/applications/:id` | M | `{ status, notes }`. Admin only in FCM | FCM |

## Chat

| Method and path | Role | Purpose | Source |
| --- | --- | --- | --- |
| `GET /api/messages?channelId=&search=` | M | History and search | FCM |
| `DELETE /api/messages/:id` | M | `{ reason }` | FCM |
| `GET /api/channels` | P | Channels | FCM |
| `POST /api/channels`, `PATCH /api/channels/:id` | A | Name, color, order, parent, Discord channel, emojis, GIFs, archived | FCM |
| `DELETE /api/channels/:id` | A | Deletes messages too. Owner only in FCM | FCM |
| `GET /api/commands` | P | Commands | FCM |
| `POST /api/commands`, `PATCH /api/commands/:id`, `DELETE /api/commands/:id` | A | Command editor | FCM |

A command has `trigger`, `alias`, `type` (`message`, `private`, `relay`, `announce`, `server`), `description`, `response`, `color`, `targetChannelId`,
`allowedChannelId`, `cooldownSeconds`, `needsText`, `toDiscord` and `enabled`.

## Filters

| Method and path | Role | Purpose | Source |
| --- | --- | --- | --- |
| `GET /api/automod/rules` | M | Rules | FCM |
| `POST /api/automod/rules`, `PUT /api/automod/rules/:id`, `DELETE /api/automod/rules/:id` | A | Edit rules | FCM |
| `PATCH /api/automod/rules/:id/enabled` | M | `{ enabled }` | FCM |
| `GET /api/automod/words` | M | Word filter | FCM |
| `POST /api/automod/words`, `PATCH /api/automod/words/:id`, `DELETE /api/automod/words/:id` | A | Edit phrases, test mode | FCM |
| `POST /api/automod/words/import` | A | Text or CSV file | FCM |
| `GET /api/automod/settings`, `PATCH /api/automod/settings` | A | Spam limits, log channel, classifier with mode and limits | FCM |
| `GET /api/automod/violations?rule=&user=&from=&to=` | M | Violations | FCM |
| `GET /api/blocked-names` | M | Blocked names | FCM |
| `POST /api/blocked-names`, `PATCH /api/blocked-names/:id`, `DELETE /api/blocked-names/:id` | A | Edit blocked names | FCM |

A rule has `name`, `enabled`, `trigger` (`ai`, `keyword`, `preset`, `mentions`, `link`, `spam`), the fields of its trigger, `actions`, `timeoutSeconds`,
`exemptChannelIds` and `exemptRoleIds`. The service must run regular expressions with a time limit.

## Discord

| Method and path | Role | Purpose | Source |
| --- | --- | --- | --- |
| `GET /api/discord/channels` | M | Text channels for the menus | FCM |
| `GET /api/discord/roles` | M | Roles that the bot can give | FCM |
| `GET /api/discord/emojis` | M | Emojis of the server | FCM |
| `GET /api/discord/status` | M | Connection and missing permissions | New |
| `GET /api/discord/voice`, `PUT /api/discord/voice` | M | Voice channels | FCM |
| `GET /api/discord/embeds`, `POST`, `PUT /:id`, `DELETE /:id` | M | Templates | FCM |
| `POST /api/discord/embeds/send` | M | `{ channelId, embed, reactionRoles }` | FCM |
| `POST /api/discord/embed-pictures` | A | Imports a picture from an address | FCM |
| `GET /api/discord/role-panels`, `DELETE /api/discord/role-panels/:messageId` | M | Reaction roles | FCM |

## Audit log

| Method and path | Role | Purpose | Source |
| --- | --- | --- | --- |
| `GET /api/audit-log?action=&actor=&from=&to=` | M | Entries | FCM |
| `GET /api/audit-log/export` | A | CSV | FCM |

## Live updates

`GET /api/live` opens a WebSocket for staff.

| Event | Used by | Source |
| --- | --- | --- |
| `chat:message`, `chat:edit`, `chat:delete` | Live feed | FCM |
| `mod:report` | Notice in the live feed, menu counts | FCM |
| `mod:appeal`, `mod:case`, `mod:violation` | Menu counts and lists | New |

The chat connection of a player gets `user:kicked`, `user:banned`, `user:muted` and `user:unmuted`. All exist in FCM.

## Needed by screen

| Screen | Endpoint groups |
| --- | --- |
| Live feed | Live updates, chat, bans and mutes |
| Channels, commands | Chat, Discord channels |
| Users, profile | Users, bans and mutes |
| Reports, applications | Reports and applications |
| Bans, mutes, evidence | Bans, mutes and evidence |
| Appeals | Appeals, bans |
| Auto-moderation, violations, blocked names | Filters, Discord channels and roles |
| Voice channels, embeds | Discord |
| Audit log | Audit log |
| Ban page | Own cases |
