# Chat rendering

Values of Text Chat 7.1.0. The preview must follow them.

## Stage

The mod draws on a stage of 1920 x 1080 units. The values in `chatmod.ini` are stage units. The game scales the stage by
`min(width / 1920, height / 1080)` and centers it. On other formats than 16:9 the visible area is larger than the stage, so its left or top edge is negative.

## Layout

Positions are relative to the chat location. W is `chatBoxWidth`, H is `chatBoxHeight`.

| Part | x | y | Width | Height |
| --- | --- | --- | --- | --- |
| Tab n, from 0 to 5 | n W / 6 | 0 | W / 6 | 30 |
| Messages | 0 | 30 | W | H |
| Channel indicator | 0 | 30 + H | 30 | 24 |
| Entry text | 30 | 30 + H | W - 84 | 24 |
| Entry background | 0 | 30 + H | W | 24 |
| User list | W | 0, without tabs 30 | 0.8333 `userListWidth` | `userListHeight` + 24 |

- Without tabs the space above the messages stays empty.
- The user list shows on the Server tab, or on every tab if tabs are off.
- `defaultToGlobalChat` switches `showGlobal` on.
- The label of a hidden Global tab is dimmed, the label of a hidden Trade tab only after the player opens the entry box.
- The entry box shows only while the player types.
- `chatBackgroundColor` also colors the user list. `chatBoxTabTextColor` also colors its text.
- The view shows whole lines and ends at the newest message.

## Message line

`time [channel]flair name: text`

- The line has the color of the channel. `msgColor` of the relay replaces it.
- `enableNameColors` shows the name and flair colors that the relay sends. Old messages show no name color.
- Time is `#707070` and two units smaller than the text.
- A sent whisper shows `To` and the receiver as the name.
- An emoji code must stand between spaces. Its size is `fontSize` + `emojiScale`.
- Line height is `fontSize` times ascent plus descent of the font, plus 2.

The preview uses standard emojis and one star for all donor icons, because the pictures and the font of the mod are not free to share.
It uses an installed Arial, Arial Narrow, Calibri, Comic Sans, Georgia, Times New Roman or Verdana, or else a free substitute. Line breaks can differ from the game.

## File format

- `bridgeMode` stands before the first section.
- Names of sections and keys are case-sensitive. Comments start with `;` or `#` and need their own line.
- Colors have three or six hexadecimal digits, with or without `#`. The tool writes six digits without `#`.
- Booleans are `true` or `false`. Whole numbers have no decimal point.
- Of a repeated section the mod uses only the last copy.
- With one invalid value the mod uses the defaults for the whole file.

`schema.js` lists all keys with their defaults.

## Open questions

- Position and scale on screens that are not 16:9, and negative positions.
- Whether the fonts other than the standard font apply to messages.
- Font of the user list and color of the channel letter.
- Effect of `-1` as the time until the chat hides. The help text of the mod says that it never hides.
