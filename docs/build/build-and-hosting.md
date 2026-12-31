# Build and hosting

## Local

`docker compose up --watch` runs `scripts/dev.js`. It serves `site/`, runs Tailwind CSS in watch mode and reloads open pages after a change.
Compose copies changed files into the container. A change of `package-lock.json` rebuilds the image.

## Production

`compose.prod.yaml` builds an nginx image with the finished site. The container listens on port 8080 and publishes no port.
The reverse proxy of the host must forward the domain to it. The site needs no environment variables, secrets or volumes.
The site runs at https://fo76.dev-land.site. A merge into `dev` deploys it.

## Caching

| Files | Browser | Cloudflare |
| --- | --- | --- |
| Pages, scripts, styles, themes | Asks the server each time | 5 minutes |
| Folders `fonts/`, `scenes/` | 30 days | 30 days |

- Cloudflare does not cache pages by default. Add a cache rule for the host with `Eligible for cache` and the TTL of the origin.
- Set `Browser Cache TTL` to `Respect Existing Headers`.
- File names have no version. Purge the cache after a release, or the edge can deliver old and new files together for up to 5 minutes.
- Rename a font or scene file if its contents change.
- Keep features off that add scripts to pages. The security policy blocks inline scripts.

## Checks

The jobs `Lint, test and build` and `Production image` in `.github/workflows/ci.yml` must pass before a merge into `dev` or `main`.
