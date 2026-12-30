<img src="site/logo.svg" width="320" alt="Text Chat">

# Text Chat Web App

Tools for the [Text Chat mod](https://www.nexusmods.com/fallout76/mods/151) of Fallout 76. The customizer shows the chat window on a
screen of any size. Players move, resize and color it, then download the finished `chatmod.ini`.

Design reference: [www.fo76.chat](https://www.fo76.chat/)

Unofficial fan project. Not affiliated with, endorsed or sponsored by Bethesda Softworks or ZeniMax Media. Fallout is a trademark of ZeniMax Media Inc.

## Run

```sh
git clone --recurse-submodules https://github.com/UNN-Devotek/text-chat-web-app.git
cd text-chat-web-app
docker compose up --watch
```

Open http://localhost:8076. The page reloads when a file changes. `WEB_PORT` changes the port.

| Task | Command |
| --- | --- |
| Migrate the style presets | `docker compose run --rm --build migrate` |
| Production image | `docker compose -f compose.prod.yaml up --build` |
| Checks, with Node.js 24 | `npm ci`, then `npm run lint`, `npm test`, `npm run build` |
| Download the mod for research | Copy `.env.example` to `.env`, add the key of a Premium account, `npm run mod:fetch` |

## Documentation

See the [documentation index](docs/README.md). [AGENTS.md](AGENTS.md) holds the rules for every contributor, [CONTRIBUTING.md](CONTRIBUTING.md) the steps of a pull request.

## License

[MIT](LICENSE). The fonts in `site/fonts` have their own licenses, which are in the same folder.
