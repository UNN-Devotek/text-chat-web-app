# Customizer

## Screen

- The player selects a common resolution or enters a width and height from 320 to 16384 pixels.
- A new resolution moves the chat back inside the screen.
- In windows from 1024 pixels width the page does not scroll. The preview fits the window and only the settings scroll. On narrower windows the preview stays at the top.
- The background is a drawn scene, plain gray or a picture of the player. The picture stays in the browser and is not stored.
- `Game HUD` shows a drawing of the game interface: health, compass, action points, team and quests. It is on by default.
  Positions are measured in pictures of 1920 x 1080. The position on other formats is an open question. It contains no artwork of the game.
- `Close-up` enlarges the part of the screen around the chat.
- `Tab` and `Typing` select the tab and the state of the entry box. They are not part of the design.

## Editing

| Input | Effect |
| --- | --- |
| Drag the window | Moves it. It stays inside the screen |
| Drag a handle | Resizes it, from 200 units width and 30 units message height |
| Click a tab | Shows this tab |
| Arrow keys on the window | Move by 1, with Shift by 10 |
| Alt and arrow keys | Resize |
| Escape while dragging | Cancels |
| Position buttons | Place the chat with its user list at an edge, a corner or the center |
| Switch next to a channel color | Shows or hides the channel. The mod has it only for Global, Trade, Event and Whisper. The switch of Mentions turns the highlight off |
| Reset button of a setting | Returns the row to the default of the mod. It shows only while the value differs |
| Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y | Undo and redo. One edit is one step, up to 100 steps |

The entry box and the user list have no own position in the mod.

## Styles

- A style button replaces all settings, except the screen.
- `Overlay theme` applies the colors of a theme of the Text Chat Overlay: background, tabs, entry box, user list and mentions. Position, size, fonts and channel colors stay.
- The themes Text Chat, Chevrons and Shadows have gradients in the overlay. Here they use single colors from those gradients.
- `site/themes.json` holds the values. Update it if the overlay changes a theme.

## Files

- `Download` and `Copy` write every key of `chatmod.ini`.
- `Open my file` reads a `chatmod.ini` up to 100 kB. Lines with an unknown key or an invalid value are listed and skipped.
- The player saves the file as `Data/configuration/chatmod.ini` in the game folder. `/reload` in the chat applies it to a running game.
- The mod stores `chatEntryHeight`, `chatEntryWidth`, `hudModList` and `enableMentionsNoise` but does not use them. The tool keeps their values and does not list them.

## Limits

The mod has no gradients, rounded corners, shadows or separate colors for message text and names. The tool must not offer them.
