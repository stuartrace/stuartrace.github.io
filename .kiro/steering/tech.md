# Tech and conventions

## Stack

- Plain static site with no build step, bundler, package.json, or test framework. It is served directly by GitHub Pages.
- Vanilla JavaScript ES modules plus jQuery 3.7.1 (`jquery-3.7.1.min.js`, loaded as a global `$`).
- `swimming.html` loads `script.js` with `<script type="module">`.
- Data lives in `.js` files that export a function returning a plain object or array. They are imported as ES modules.
- Handlers used in inline HTML attributes (`onChange`, `onClick`) must be attached to `window` at the bottom of `script.js`. Examples are `window.saveTime` and `window.changeSwimmer`.
- Styling is in `swimming.css`. `poker.css` belongs to the poker page.
- State is held in `localStorage` with keys prefixed `child1-`: `child1-swimmer-number`, `child1-name`, `child1-age`, `child1-category`, and `child1-event-<Type>-<Distance>` for manual times.

## Formatting

- Prettier config is `.prettierrc.json` with `printWidth: 160`. Match this: double quotes, semicolons, trailing commas, 2-space indent.
- Use JSDoc comments on functions, as `script.js` already does.

## Running and verifying

- ES modules do not load from `file://`. Serve the folder with a static server, for example `npx serve .` or `python -m http.server`, and open `/swimming.html`.
- There is no automated build or test. After changing `script.js` or a data file, check the following:
  - The page loads with no console errors.
  - A swimmer with data renders cards, targets and club records.
  - New data files have valid JS syntax. `node --check <file>` works for non-module syntax checks, and `node --input-type=module -e "import('./file.js')"` works for modules.
- The workspace is a WSL path (`\\wsl.localhost\Ubuntu-24.04\...`). Git on the Windows side may fail with "dubious ownership". Prefer running git inside WSL.

## Known quirks (do not "fix" without asking)

- `script.js` hard-imports `swimming-results-2026.js` and `swimming-2025-pbs.js`. Changing the season means editing those imports.
- `swimming-render2025PBs.js` is an orphan module. Nothing in `swimming.html` references it, and it targets an element id (`2025-personal-bests-table`) that does not exist in the current HTML.
- `swimming-results-2025.js` is also not imported by `script.js`. It is archive data, and `swimming-2025-pbs.js` is the derived flat list that is used.
- Both results files export a function named `getResults`. Only one can be imported under that name at a time.
- `BIRTH_YEAR_OFFSET = 1999` and the age maths are driven by the 2-digit field in position 2 of each result. See `data-formats.md`.
- Year labels in the UI come from `SEASON_YEAR`, `LAST_SEASON_YEAR` and `TARGET_YEAR` in `script.js`. Do not hardcode years in strings.
- `tools/import-meet.mjs` is a Node script for importing meets (see `data-formats.md`). It is not loaded by the site.
- Several `HTML` strings are built with template literals and `innerHTML`. Swimmer names come from the repo's own data files, so there is no user-supplied HTML. If you add free text input, escape it.
