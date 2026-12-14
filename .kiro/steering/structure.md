# Project structure

```
swimming.html                  Main swimming UI shell (element ids are the contract with script.js)
script.js                      All swimming logic and rendering (ES module)
swimming.css                   Swimming styles
swimming-county-times.js       Suffolk county QTs          -> getData()
swimming-regional-times.js     East Region QTs             -> getRegionalTimes()
swimming-results-2026.js       2026 season meet results    -> getResults()   (imported by script.js)
swimming-results-2027.js       2027 season meet results    -> getResults()   (imported by script.js, empty until 1 Jan 2027)
swimming-results-2025.js       Last season meet results    -> getResults()   (archive, not imported)
swimming-2025-pbs.js           2025 PBs, flat list         -> get2025Results() (imported by script.js, last season in 2026)
swimming-2026-pbs.js           2026 PBs, flat list         -> get2026Results() (imported by script.js, last season in 2027)
swimming-entries.js            Meet entries (race-day box)  -> getEntries()    (generated, imported by script.js)
tools/import-meet.mjs          CLI to import a meet from swimmingresults.org into the results file
tools/import-entries.mjs       CLI to turn a HY-TEK entries report into swimming-entries.js
index.html, poker.css, images/ Unrelated poker blind timer page
jquery-3.7.1.min.js            Vendored jQuery
.prettierrc.json               Prettier (printWidth 160)
```

## script.js map

Constants at the top: `DISTANCES`, `STROKES`, `RECORD_STROKE_ORDER`, `STROKE_ABBREVIATIONS`, `CLOSE_THRESHOLD`, the `SEASONS` map (results file and previous-season PBs file per year), and the year constants `SEASON_YEAR` (follows today's date), `LAST_SEASON_YEAR`, `TARGET_YEAR`, and `REGIONAL_CHAMPIONSHIPS` / `REGIONAL_TARGET_YEAR` (regionals stay a year behind until the championships finish).

| Function | Purpose |
| --- | --- |
| `swimmersSeedMap` | Hand-maintained list of swimmers who should appear in the dropdown even with no results yet. |
| `uniqueSwimmers` | Seed list merged with every swimmer found in the results, sorted by name. |
| `getTimeAsSeconds`, `formatSwimTime`, `secondsDifference`, `deltaClass` | Time parsing, consistent display (`31.6` -> `31.60`, `05:06.5` -> `5:06.50`), difference against a target (null if either is missing), and the green/yellow/red class. |
| `getTarget(data, category, distance, stroke, age)` | Safe lookup of a county or regional time. Returns `""` when there isn't one. |
| `parseEventName("100 Individual Medley")` | Returns `{ distance: "100m", stroke: "Individual Medley" }`. |
| `ageFromYearOfBirth`, `getSwimmerAge`, `getRecordAgeGroup` | The only places age is derived. Age group is capped at 17 for targets and 18 for club records. |
| `getSwimmerProfile(id)` | Age group, name and category from a swimmer ID. |
| `changeSwimmer()` | Dropdown handler. Saves the ID (or clears it for "Club summary"), updates the URL (keeping other params such as `?date=`, dropping `?view=`), calls `loadData()`. |
| `loadData()` | Main render. Decides between the swimmer page and the club summary (summary when no known swimmer is selected or `?view=summary`), then builds best-time maps, deltas, and every section of the page. |
| `compareBestTimes(profile, bestTimesMap)` | The one place a swimmer's best times are compared with the county and regional times. Used by the swimmer page and by the summary. |
| `buildClubSummary()` / `renderClubSummary()` | Club-wide totals (qualified and close times, swimmers, meets, swims) and the summary view. Hides `#swimmer-sections`. |
| `buildBestTimesMap(events, id)` | Returns `{ "50m": { Freestyle: { time, eventName, date, points } } }` using the fastest time. |
| `renderTimeCard` / `renderTimeCards` | Fastest-time cards for Level 3+ and Level 4. The delta is against the county time, or the regional time when there is no county time. |
| `renderTargetsTable(options)` | One function for both the county and regional target tables. Columns are `TARGET_TABLE_DISTANCES` (50 to 400m), limited to distances present in the data. |
| `renderMeetEntries(profile)` | Fills `#meet-entries` with the swimmer's entries for any meet on today's date (empty otherwise). Each entry shows "PB:" (best this season), the drop needed to reach the county time (regional if none), and "Under ..." or "Entry beats ..." badges (no duplicates). Uses `getTodayIso()`, which honours a `?date=` override. |
| `mergeLastSeasonTimes` | Merges the previous season's times into `allDataMap.lastYear`. |
| `renderAllData` | One full-width card per event: stroke title, then four columns headed PB, C (county), R (regional) and last season's year. C and R use the usual green/yellow/red (`deltaClass`, so yellow is within `CLOSE_THRESHOLD`). |
| `renderClubRecords()` | Fastest time per event and age, split by gender. Only rendered on the club summary. |

At the top of `swimming.html` the "Swimmer" card holds the favourites list (`#favourites-list`, hidden when empty) and, under it, the dropdown. Clicking a favourite calls `selectSwimmer(id)`, the same function the dropdown uses (`changeSwimmer()` just passes it the dropdown value). The star at the start of the name line (`#favourite-toggle`) adds or removes the swimmer, via `toggleFavourite()` and `renderFavourites()`, and is hidden on the club summary. The card below it has the name (`#swimmer-name`, or "Club summary" on the summary) and the stats, key and profile link (`#swimmerOutput`). `swimming.html` wraps the swimmer-only cards (fastest times, targets, all data, events entered) in `#swimmer-sections`, which is hidden on the summary. Five swimmer-page cards are collapsible: Fastest Level 3+ times (`level3-times`), Fastest Level 4 times (`level4-times`), Targets (`targets`, one toggle for both the county and regional tables, which sit in a `.multi-table-holder` inside it), All data (`all-data`) and Events entered (`events-entered`). Each title is a `<summary>` in a `<details open>`, so the toggling itself needs no JavaScript. Each `<details>` has a `data-section` name, and `script.js` stores the collapsed names in `localStorage` (`collapsed-sections`) and restores them on load, so the state stays across swimmers and visits. To make another card collapsible, use the same markup with a new `data-section`. `#meet-entries` and `#club-records` sit outside it. `#club-records` is filled on the summary and emptied on a swimmer's page.

## Data flow

1. `getResults()` returns events. `loadData()` filters them to the selected swimmer's ID.
2. Events are split by `level`. Level below 4 goes to `swimmerMapL3Plus` and level 4 goes to `swimmerMapL4`.
3. For each distance and stroke, the fastest time is compared with `getTarget(countyTimesData, ...)` and `getTarget(regionalTimesData, ...)`.
4. `allDataMap[distance][stroke]` collects `{ lastYear, thisYear, countyDelta, regionalDelta, points }` for `renderAllData`.
5. Events with no target (for example county 800m) show as "n/a" or fall back to the regional time. Nothing should print `undefined` or `NaN`.