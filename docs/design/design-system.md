# Design system

Reference: https://www.fo76.chat/, which uses Pico CSS with its purple theme. The tokens are in `styles/tokens.css`.

| Kept | Changed | Dropped |
| --- | --- | --- |
| Dark page `#13171f` | Cyan of the current item is brighter, with dark text on it | Purple small headings |
| Purple actions `#9236a4` | Link purple is lighter | Button bar as navigation |
| Cyan for the current item | Surfaces have clearer steps, control borders are visible | Emoji icons |
| 4 pixel corners | Text sizes do not grow with the window, except the page title | Narrow center column |

## Rules

- `primary` marks an action, `active` the current or selected item, `link` a text link.
- `line` is only decorative. Controls use `control` as border.
- Site text uses Overpass, code Overpass Mono. Both are hosted with the site.
- The logo comes from the Text Chat Overlay repository. Do not change its colors.

## Contrast

| Text | canvas | surface | raised |
| --- | --- | --- | --- |
| ink | 14.5 | 13.2 | 11.2 |
| copy | 11.3 | 10.2 | 8.7 |
| muted | 7.2 | 6.5 | 5.5 |
| link | 8.0 | 7.3 | 6.1 |
| active | 8.7 | 7.9 | 6.7 |

White on `primary` has 6.4, on `primary-hover` 5.0.
