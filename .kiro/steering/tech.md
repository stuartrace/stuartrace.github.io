# Tech and conventions

## Stack

- Plain static site with no build step, bundler, package.json, or test framework. It is served directly by GitHub Pages.
- Vanilla JavaScript ES modules plus jQuery 3.7.1 (`jquery-3.7.1.min.js`, loaded as a global `$`).
- `swimming.html` loads `script.js` with `<script type="module">`.
- Data lives in `.js` files that export a function returning a plain object or array. They are imported as ES modules.
- Handlers used in inline HTML attributes (`onChange`, `onClick`) must be attached to `window` at the bottom of `script.js`. The only one at present is `window.changeSwimmer`.
- Styling is in `swimming.css`. `poker.css` belongs to the poker page.
- URL parameters: `?swimmer=<ID>` selects a swimmer, `?view=summary` shows the club summary, and `?date=YYYY-MM-DD` previews the race-day box. They can be combined.
- The only state kept in `localStorage` is the selected swimmer, under `child1-swimmer-number` (also set from `?swimmer=<ID>`), the collapsed sections, under `collapsed-sections` (a JSON array of `data-section` names, e.g. `["level3-times"]`), and the favourite swimmers, under `favourite-swimmers` (a JSON array of swimmer IDs). Lists are read with `readStoredList()`, which treats anything unreadable as empty. Age group, name and category are derived from the ID on every render. Older keys (`child1-name`, `child1-age`, `child1-category`, `child1-event-*`) are no longer used.

## Formatting

- Prettier config is `.prettierrc.json` with `printWidth: 160`. Match this: double quotes, semicolons, trailing commas, 2-space indent.
- Use JSDoc comments on functions, as `script.js` already does.

## Running and verifying

- ES modules do not load from `file://`. Serve the folder with a static server, for example `npx serve .` or `python -m http.server`, and open `/swimming.html`.
- There is no automated build or test. After changing `script.js` or a data file, check the following:
  - The page loads with no console errors.
  - A swimmer with data renders cards and targets, and the club summary renders club records.
  - New data files have valid JS syntax. `node --check <file>` works for non-module syntax checks, and `node --input-type=module -e "import('./file.js')"` works for modules.
- To check rendering without a browser, bundle `script.js` with esbuild and load `swimming.html` in jsdom, installed in a temp folder outside the repo with pinned versions (for example `jsdom@24.1.0`, `esbuild@0.21.5`). A good regression check is to snapshot the rendered containers for every swimmer before a refactor and diff them afterwards. Delete the temp folder when done.
- The workspace is a WSL path (`\\wsl.localhost\Ubuntu-24.04\...`). Git on the Windows side may fail with "dubious ownership". Prefer running git inside WSL.

## Known quirks (do not "fix" without asking)

- `script.js` imports the results file for each season and chooses one with the `SEASONS` map, based on today's date (or `?date=`). A new season means a new results file, an import and a `SEASONS` line.
- `swimming-results-2025.js` is also not imported by `script.js`. It is archive data, and `swimming-2025-pbs.js` is the derived flat list that is used.
- All results files export a function named `getResults`, so `script.js` imports them with aliases (`getResults2026`, `getResults2027`).
- `BIRTH_YEAR_OFFSET = 1999` and the age maths are driven by the 2-digit field in position 2 of each result. See `data-formats.md`.
- The page shows 50, 100, 200, 400, 800 and 1500m (`DISTANCES` in `script.js`). Only the regional data has 800m and 1500m (freestyle) times. They are deliberately not shown as columns in the target tables (`TARGET_TABLE_DISTANCES`), but swims at those distances still appear in the cards, all-data and records, and cards compare against the regional time where there is no county time (tooltip says so).
- Shared lists and helpers live at the top of `script.js` (`DISTANCES`, `STROKES`, `STROKE_ABBREVIATIONS`, `getTarget`, `secondsDifference`, `parseEventName`). Reuse them rather than adding new copies.
- Year labels in the UI come from `SEASON_YEAR`, `LAST_SEASON_YEAR`, `TARGET_YEAR` (county) and `REGIONAL_TARGET_YEAR` (regional) in `script.js`. Do not hardcode years in strings. The regional heading uses `<span class="regional-target-year">`.
- `profile.age` is the county age group and `profile.regionalAge` the regional one, which can differ by a year while the regionals are still to come. Regional lookups must use `regionalAge` and the regional qualifying events (`getRegionalQualifyingEvents()`), not this season's results alone. The qualifying deadline is checked against each event's `isoDate`.
- `tools/import-meet.mjs` is a Node script for importing meets (see `data-formats.md`). It is not loaded by the site.
- Several `HTML` strings are built with template literals and `innerHTML`. Swimmer names come from the repo's own data files, so there is no user-supplied HTML. If you add free text input, escape it.
