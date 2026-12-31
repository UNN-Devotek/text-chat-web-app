# AGENTS.md

## Project

Text Chat Web App is a static website with tools for the Text Chat mod of Fallout 76. The first tool is the
[customizer](docs/customizer/customizer.md), which previews and writes the settings file of the mod. The
[moderation demo](docs/moderation/moderation-demo.md) shows a dashboard with invented data.

The site is plain HTML, CSS and JavaScript. Tailwind CSS generates one stylesheet. There is no framework, no bundler, no database and
no server code.

## References

| Reference | Use |
| --- | --- |
| https://www.fo76.chat/ | Design reference and the service that players register with |
| `vendor/text-chat-overlay` | [Text Chat Overlay](https://github.com/UNN-Devotek/text-chat-overlay), a Git submodule. Source for the message format. The site does not import from it |
| `local/mod/` | Copy of the mod from `npm run mod:fetch`. Git ignores it |

The mod decides how the chat looks. [chat-rendering.md](docs/customizer/chat-rendering.md) holds the measured values.

## Documentation

Use [docs/README.md](docs/README.md) to find the owning document. Read it before editing a feature.
Update it in the same change if behavior changes.

## Branches

`dev` is the default branch. Work on a branch from `dev` and merge it through a pull request. `main` holds
the released state and receives only pull requests from `dev`. Both are protected.

## Code rules

### SOLID

- Single responsibility: one reason to change per module and function.
- Open/closed: add a setting, channel or migration as data, not by editing its callers.
- Interface segregation: pass a function only what it uses.
- Dependency inversion: settings, geometry and message code must not touch the page, the network or storage. Only the page scripts do.

### KISS

- Write the simplest code that meets the documented requirement.
- Do not add options, layers or abstractions for undocumented features.
- Prefer the browser platform, then a maintained package. The site itself must not load packages.

### Clean code

- Name things by intent. Rename instead of adding an explanatory comment.
- Keep functions short and at one level of abstraction. Return early.
- Do not duplicate logic. Do not leave dead code, commented-out code or unused dependencies.
- The header and footer are repeated in every page. A test keeps them equal.
- Handle every error and rejected promise, or let the caller do it.

### Comments

- Comment only what the code cannot show: an external constraint, a defect of the browser or the mod, a unit or a side effect.
- Do not restate code, narrate changes or add banner comments.
- State each fact once. Use JSDoc types only where a shape is not obvious from the code.

### Styles

- Use the tokens in `styles/tokens.css`. Do not write raw colors in pages, except the colors of the chat channels.
- Purple marks an action. Cyan marks the current or selected item.
- Text must have a contrast of at least 4.5:1, controls at least 3:1.

### Checks

- `npm run lint`, `npm test` and `npm run build`. Add tests for changed behavior in `tests/`.
- Check a change of a page in the browser at 1440 and 390 pixels, and with the keyboard.

## Security rules

- Treat chat text, opened files and stored designs as untrusted. Never use `innerHTML`.
- The page policy allows no inline script and no inline style. Set styles through the style object.
- Files of the player stay in the browser. Do not upload them.
- Never commit `.env`, an API key, or files or pictures of the mod or the game. Do not use the Nexus Mods key in the site, an image or CI.
- Do not add a registration form. Accounts belong to fo76.chat.

## Documentation rules

- Write technical specifications: requirements, contracts, values and states.
- Use short, direct sentences and present tense. Use `must`, `should` and `may` for requirements.
- Omit marketing language, filler, history and repetition. Link to the owning document.
- Mark unknowns as open questions. Do not present an assumption as a fact.
- Do not include local paths, machine names, user names or credentials.
- Do not use emojis.
