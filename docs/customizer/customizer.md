# Customizer

## Screen

- The player selects a common resolution or enters a width and height from 320 to 16384 pixels.
- A new resolution moves the chat back inside the screen.
- The background is a drawn scene, plain gray or a picture of the player. The picture stays in the browser and is not stored.
- `Game HUD areas` marks the approximate places of the game interface.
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
| Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y | Undo and redo. One edit is one step, up to 100 steps |

The entry box and the user list have no own position in the mod.

## Files

- `Download` and `Copy` write every key of `chatmod.ini`.
- `Open my file` reads a `chatmod.ini` up to 100 kB. Lines with an unknown key or an invalid value are listed and skipped.
- The player saves the file as `Data/configuration/chatmod.ini` in the game folder. `/reload` in the chat applies it to a running game.
- The mod stores `chatEntryHeight`, `chatEntryWidth` and `hudModList` but does not use them for drawing. The tool keeps their values and does not list them.

## Limits

The mod has no gradients, rounded corners, shadows or separate colors for message text and names. The tool must not offer them.
