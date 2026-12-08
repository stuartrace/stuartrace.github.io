# Project structure

```
swimming.html                  Main swimming UI shell (element ids are the contract with script.js)
script.js                      All swimming logic and rendering (ES module)
swimming.css                   Swimming styles
swimming-county-times.js       Suffolk county QTs          -> getData()
swimming-regional-times.js     East Region QTs             -> getRegionalTimes()
swimming-results-2026.js       Current season meet results -> getResults()   (imported by script.js)
swimming-results-2025.js       Last season meet results    -> getResults()   (archive, not imported)
swimming-2025-pbs.js           Last season PBs, flat list  -> get2025Results() (imported by script.js)
swimming-render2025PBs.js      Orphan renderer for 2025 PBs (unused by swimming.html)
swimming-entries.js            Meet entries (race-day box)  -> getEntries()    (generated, imported by script.js)
tools/import-meet.mjs          CLI to import a meet from swimmingresults.org into the results file
tools/import-entries.mjs       CLI to turn a HY-TEK entries report into swimming-entries.js
index.html, poker.css, images/ Unrelated poker blind timer page
jquery-3.7.1.min.js            Vendored jQuery
.prettierrc.json               Prettier (printWidth 160)
```

## script.js map

| Function | Purpose |
| --- | --- |
| `swimmersSeedMap` | Hand-maintained list of swimmers who should appear in the dropdown even with no results yet. |
| `uniqueSwimmers` | Seed list merged with every swimmer found in the results, sorted by name. |
| `getSwimmerAge(yob)` / `getSwimmerProfile(id)` | Work out age group (capped at 17), name and category from a swimmer ID. The only place age is derived. |
| `changeSwimmer()` | Dropdown handler. Uses the profile, saves to `localStorage`, updates the URL, calls `loadData()`. |
| `loadData()` | Main render. Builds best-time maps, deltas, and every section of the page. |
| `buildBestTimesMap(events, id)` | Returns `{ "50m": { Freestyle: { time, eventName, date, points } } }` using the fastest time. |
| `deltaClass(delta, qt)` | Maps a delta to green, yellow (within 3%), or red CSS classes. |
| `renderCountyTargets` / `renderRegionalTargets` | Target tables (+ `...Cell` helpers). |
| `renderLevel4Times` | Level 4 cards. |
| `renderMeetEntries(id)` | Fills `#meet-entries` with the swimmer's entries for any meet on today's date (empty otherwise). Uses `getTodayIso()`, which honours a `?date=` override. |
| `render2026PBs` | Despite the name, it merges **2025** times into `allDataMap.lastYear`. |
| `renderAllData` | Combined PB, county, region and last-year cards. |
| `renderClubRecords` | Fastest time per event and age, split by gender. |
| `getTimeAsSeconds(str)` | Parses `"SS.ss"`, `"M:SS.ss"` or `"MM:SS.ss"` into seconds. |
| `saveTime` / `deleteTime` / `lookupSwimmer` / `saveData` | Manual time entry and legacy helpers. |

## Data flow

1. `getResults()` returns events. `loadData()` filters them to the selected swimmer's ID.
2. Events are split by `level`. Level below 4 goes to `swimmerMapL3Plus` and level 4 goes to `swimmerMapL4`.
3. For each distance (50, 100, 200, 400) and stroke, the fastest time is compared with `countyTimesData[category][distance][stroke][age]` and `regionalTimesData[...]`.
4. `allDataMap[distance][stroke]` collects `{ lastYear, thisYear, countyDelta, regionalDelta, points }` for `renderAllData`.
5. Only 50, 100, 200 and 400m are displayed. 800m and 1500m times exist in the data and regional QTs, but the UI ignores them.
