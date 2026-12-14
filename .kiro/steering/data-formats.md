---
inclusion: fileMatch
fileMatchPattern: "**/swimming-*.js"
---

# Data formats and update workflows

## Results files (`swimming-results-<year>.js`)

```js
export function getResults() {
  return {
    events: [
      {
        eventName: "County Development 2026",
        date: "28th Feb", // display text only, shown on the cards
        isoDate: "2026-02-28", // the real date. Used for the regional qualifying deadline. Every event needs one
        level: "3", // string "1" to "4". Code uses Number(level)
        results: [
          ["1803614", "Fareed Omotosho", "11", "Open/Male", "Felixstowe", "50 Freestyle", "H", "29.35", "311"],
        ],
      },
    ],
  };
}
```

Each result is a **positional array of 9 strings**:

| Index | Field | Notes |
| --- | --- | --- |
| 0 | Swimmer ID (Swim England "tiref") | Primary key. Also used in the swimmingresults.org link. |
| 1 | Name | |
| 2 | Two-digit year of birth | Used for age. See "Age calculation" below. |
| 3 | Category | `"Open/Male"` or `"Female"`. |
| 4 | Club | Always `"Felixstowe"`. |
| 5 | Event | `"<distance> <Stroke>"`, e.g. `"100 Individual Medley"`. |
| 6 | Round | `"H"` or `"F"`. Both appear. Likely heat and final. Not used in logic. |
| 7 | Time | `"29.35"`, `"01:08.8"`, `"4:45.70"`, `"11:18.84"`. Mixed zero padding. |
| 8 | Points | Rudolph/FINA points as a string. It can be `""` (club champs). |

- Strokes **must** be exactly: `Freestyle`, `Backstroke`, `Breaststroke`, `Butterfly`, `Individual Medley`. Other spellings will not match targets.
- Distances 50, 100, 200, 400, 800 and 1500 are all shown. Add new distances to `DISTANCES` in `script.js` if more are ever needed.
- Swimmer identity for the dropdown is the key `ID|name|yob|category` (first 4 fields). If the same swimmer has differing name, yob or category across rows, they will appear as duplicates in the dropdown.
- Rows are normally sorted by category, then stroke, then distance, then swimmer, copied from the source export. Keep new data in the same style.
- The data appears to be exported from swimmingresults.org (Swim England). The raw columns map to these fields.
- Events are listed in chronological order. A new meet is appended as a new object at the end of `events`.

### Quirks to be aware of

- Fastest-time selection uses `getTimeAsSeconds`, so mixed padding is fine as long as the format is `SS.ss` or `M:SS.ss`.
- `"Waves Club Champs"` has level `"4"` and contains non-championship rows, for example an adult swimmer with the short ID `10111` (age 62), which looks like a placeholder rather than a real Swim England number. Every row needs a non-empty, unique ID, because the ID is the swimmer's identity.
- Club records use **all** events, including level 4, and group by derived age.

## Last season PBs (`swimming-2025-pbs.js`)

`get2025Results()` returns a **flat array** of the same 9-field rows, with no events wrapper. These are each swimmer's 2025 bests (fastest per swimmer and event, all meet levels). They are matched on ID, then split from field 5 into distance and stroke, and shown as the "2025:" value. The page also uses them for the PB (below) and to keep last season's swimmers in the dropdown.

`swimming-2026-pbs.js` (`get2026Results()`) is the same thing for 2026, used in the 2027 season. It is static: generated once from the 2026 results (fastest row per swimmer and event, all levels, sorted by swimmer ID then event name). Regenerate it only if more 2026 swims are added. Only one year of PBs is kept, so each year's file is a one-off to create when that season ends. The 2026 results file stays imported for the 2026 season and for the regional qualifying swims until the 2027 regionals finish. The `SEASONS` map at the top of `script.js` says which results file and previous-bests list each season uses. The season follows today's date (`?date=` overrides it), so the page moves to the 2027 files on 1 January.

The PB on each all-data card is the fastest of last season's best and this season's Level 3+ best. A last-season time is marked with its year, e.g. `01:40.6 (2025)`, until it is beaten. The county and regional differences use this season's time only, because only swims from 1 January count towards the next county and regional qualifying times.

## Target files

`swimming-county-times.js` (`getData()`) and `swimming-regional-times.js` (`getRegionalTimes()`) share this shape:

```js
{ Male: { "50m": { Backstroke: { 10: "48.10", 11: "48.10", ..., 17: "32.00" }, ... }, "100m": {...} }, Female: {...} }
```

- Lookup path: `[category][distance][stroke][age]`, where category is `Male` or `Female`, distance is `"50m"`, stroke uses the full name, and age is an integer 10 to 17.
- An empty string `""`, or a missing distance, stroke or age, means there is no target. The tables render it as `n/a`, and `getTarget()` returns `""` for all of them.
- **County**: ages 10 to 17, with 50, 100, 200 and 400m (no 800m or 1500m). Only freestyle has a 400m target. Male IM is empty, and Female IM is present. Time strings mix padding (`"1:44.50"`, `"03:54.3"`, `"07:37.3"`).
- **Regional**: ages 11 to 17, with no age 10 and no IM. It has additional `"800m"` and `"1500m"` Freestyle. Missing paths mean `n/a`, which the code handles with optional checks.
- After the 2027 regionals (from 10 May 2027), replace the regional values from the new PDF, add the next year to `REGIONAL_CHAMPIONSHIPS` in `script.js` once its dates are published, and update the PDF link in `swimming.html`.
- Female and male regional data share identical values for the youngest ages (11 and 12) in the current file, so double-check against the PDF when editing.
- Sources are the PDFs linked in `swimming.html`. County: `cc26_county_qts_2026_finalised.pdf` from suffolkswimming.org.uk. Regional: `Qualifying-Times-2026.pdf` from eastswimming.org.uk. The heading in the HTML says "for 2027" because they are used for next year's qualification.

## Age calculation

- Field 2 of a result (e.g. `"14"`) is a two-digit year of birth. The entries report confirms it: swimmers' ages at the 2026 age-up date equal 2026 minus the birth year.
- The app's age is one higher than their age during 2026 (for example year of birth `"17"` gives age 10, while the report says 9). That fits the targets being "for 2027", so it is age at the end of the target year. Do not "correct" it.
- `getSwimmerAge()` does `age = currentYear - 1999 - yob`, capped at 17. If the yob is not less than the current two-digit year (for example adults with `"62"`), age is 17.
- `loadData()` calls `getSwimmerProfile(id)` on every render, so age, name and category always come from the swimmer ID. Only the ID itself is kept in `localStorage`, so there are no stale values (for example from a `?swimmer=` link).
- The age is derived from the **season year** (`SEASON_YEAR`, which follows today's date), not the meet date. On 1 January every swimmer's age group moves up a year, which is intended: swims from 1 January count towards the following year's county and regional times, which use the age at the end of that year. Be careful when changing the year or the offset.
- Club records use `getRecordAgeGroup()`, which gives the same age as targets but groups everyone 18 and over (and adults) into one "Age 18" group. This replaced an older string-comparison check and gave identical results.

## Common workflows

### Add a new meet's results
1. Prefer the import script (below) for meets on swimmingresults.org. To add one by hand, append a new event object to `events` in the current year's results file, with `eventName`, `date` and `level` as strings.
2. Paste rows in the 9-field format. Check stroke names and the `Open/Male` or `Female` category.
3. If a swimmer is new, they appear automatically. Optionally add them to `swimmersSeedMap` in `script.js` so they show before their first result.
4. Format with Prettier (print width 160) and reload `swimming.html`.

### Start a new season (e.g. 2028)
`swimming-results-2027.js` already exists and is empty, ready for swims from 1 January 2027. Keep its `events: [` and `],` on separate lines, as `tools/import-meet.mjs` needs that (Prettier would collapse an empty list, so don't format it before the first import). For the next season:
1. Create `swimming-results-2028.js` the same way (an empty `events` array).
2. Create `swimming-2027-pbs.js` (`get2027Results()`) from the 2027 results in the same way as `swimming-2026-pbs.js`.
3. Import both in `script.js` and add a line to `SEASONS`.
3. Replace the county and regional target values from the new PDFs, and update the PDF links in `swimming.html`. The year labels all come from the `SEASON_YEAR`, `LAST_SEASON_YEAR` and `TARGET_YEAR` constants at the top of `script.js`, which follow the season (the "for 2027" headings use `<span class="target-year">`).
4. Revisit `BIRTH_YEAR_OFFSET`.

### Update targets
Edit values in place. Keep the string format and the `""` convention for events with no target. Do not reorder or rename strokes.

### Import a meet from swimmingresults.org (given a meet URL)

The user may paste a URL like `https://www.swimmingresults.org/showmeetsbyclub/index.php?targetyear=2026&masters=0&pgm=1&meetcode=89712&targetclub=FLXTSFKT`. Use the repo's import script rather than asking the user to paste results:

```
node tools/import-meet.mjs "<meet url>" [--name "Meet name"] [--date 2026-12-06] [--level 3] [--dry-run]
```

What the script does (`tools/import-meet.mjs`, Node 18+, built-in `fetch`, no dependencies):
- Fetches the results page and parses the 9-cell table rows.
- Reads the meet name, date (`dd/mm/yy`, stored as `isoDate: "2026-12-06"` with the display text `date: "6th Dec"`; September is `"Sept"`) and level from the club's meet list, because the meet page shows none of them. `--date` takes an ISO date.
- Tidies the name (drops the "Club - " prefix, trailing `!` and a trailing year), so use `--name` if you want something different.
- Zero-pads minutes (`1:06.57` becomes `01:06.57`).
- Appends the event to `swimming-results-<targetyear>.js`, keeping the file's line endings. It refuses if an event with the same name already exists.
- Prints any new swimmers and warns about unexpected stroke or category values.

Workflow: run with `--dry-run` first if unsure, then run for real, then tell the user which new swimmers appeared. New swimmers need no other change because they join the dropdown automatically.

Run it **inside WSL** (`wsl -d Ubuntu-24.04 -- bash -lc "cd ~/dev/stuartrace.github.io && node tools/import-meet.mjs ..."`). Node on the Windows side fails with `UNABLE_TO_GET_ISSUER_CERT_LOCALLY` because of the Defender network-inspection certificate. When running multi-line shell scripts through WSL, redirect output to a log file and read it back, as piped output is sometimes cut short.

After importing, check the file still loads: copy it to a temp `.mjs`, import it with node, and check the event count, the new event's row count and one sample row. Importing straight from the `\\wsl.localhost` path fails with `ERR_INVALID_FILE_URL_PATH`.

Notes: the meet code in the URL is the site's internal id, and the ER/LR/SE code shown in the list is the licence number. The pages are public and read-only. Do not send any repo data to the site.

## Meet entries (`swimming-entries.js`)

Drives the "Today's entries" box on race days. It has the same shape as the other data files: `getEntries()` returns an object. It is generated by `tools/import-entries.mjs` from the HY-TEK "Individual Meet Entries Report", so avoid hand-editing it.

```js
export function getEntries() {
  return {
    meets: [
      {
        id: "no-frills-open-meet-2026", // slug of the meet name. Re-importing the same name replaces the meet
        meetName: "No Frills Open Meet 2026",
        location: "Mid Suffolk Leisure Centre",
        startDate: "2026-12-11", // ISO dates. The box shows when startDate <= today <= endDate
        endDate: "2026-12-13",
        ageUpDate: "2026-12-13",
        course: "SC", // or "LC"
        swimmers: [
          {
            swimmerId: "1786909", // matches the ID in the results files
            name: "Sofia Briscan", // as written in the report
            events: [{ eventNumber: "205", ageGroupCode: "E", ageGroup: "13-13", event: "100 Backstroke", entryTime: "2:10.00" }],
          },
        ],
      },
    ],
  };
}
```

- `event` uses the same names as the results files (`"100 Backstroke"`, `"200 Individual Medley"`, and so on). The report's short names are expanded: Free, Back, Breast, Fly and IM.
- `entryTime` is `null` for "NT" (no time). The UI shows "NT". The trailing `S` or `L` in the report (course) is dropped, and `course` is stored once per meet.
- HY-TEK entries carry no session or day, only the event number, so the box lists events in event-number order.
- Multi-weekend meets (the Suffolk County Championships 2027, `suffolk-county-championships-2027`) were generated by a one-off script from the order of events PDF, not from a HY-TEK report. Each entry also has `session` and `date` (ISO), and the box only shows entries whose `date` is today (entries with no `date` always show). `eventNumber` there is the running position in the PDF's order of events (heats only, no finals, skins, teams, 800m or 1500m), not an official event number. `entryTime` is the swimmer's best level 1-3 time in the 2026 results, and a swimmer is entered where that beats the county time for their age at 31 Dec 2027. Regenerate if results change before entries close.
- Old meets can stay in the file. They only show on their own dates.

### Import entries for a meet

The user pastes the report text. Save it to a temp file (or pipe it with `-`), then run **inside WSL**:

```
node tools/import-entries.mjs <report.txt | -> [--alias "Name as in report=SwimmerID"] [--name "Meet name"] [--location "Venue"] [--dry-run] [--force]
```

- Run with `--dry-run` first. It prints the meet, the counts and any warnings without writing.
- Swimmers are matched to IDs by name from the results files and the seed list in `script.js`. Close spellings (for example "Ferne" for "Fearne") are matched with a warning. An unmatched swimmer stops the import and needs `--alias "Name=ID"`.
- The report footer's totals (female IEs, male IEs, total IEs, athletes) are compared with what was parsed. A mismatch stops the import unless `--force` is used. If it happens, check the pasted text for missing lines.
- The ages in brackets in the report are "age on the day" of the meet, so they can differ from the year-of-birth ages used everywhere else on the site. They are ignored: not stored, and no warning is raised. Age groups always come from the year of birth in the results.
- Organiser typos in names (for example "Ferne" for "Fearne" Hands) are matched by similar name with a warning, which is expected.
- Source typos can be overridden with `--name` and `--location` (the first report said "Leisre" for "Leisure").
- Re-running for the same meet name replaces it, so use the same command when entries change.
- After importing, tell the user about any warnings, then delete the temp report file.

### Previewing the box

The box only shows between a meet's start and end dates. Add `?date=YYYY-MM-DD` to the URL to preview it, for example `swimming.html?swimmer=1786909&date=2026-12-12`.

To test rendering without a browser, bundle `script.js` with esbuild and load `swimming.html` in jsdom. Install them in a temp folder outside the repo, with pinned versions, and delete it afterwards.
