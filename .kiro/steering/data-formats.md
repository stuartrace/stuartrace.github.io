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
        date: "28th Feb", // free-text, not parsed. Formats vary ("17th Jan", "01/02/2025", "July 2026")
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
- Distances include 50, 100, 200, 400, 800, 1500, but the UI only renders up to 400.
- Swimmer identity for the dropdown is the key `ID|name|yob|category` (first 4 fields). If the same swimmer has differing name, yob or category across rows, they will appear as duplicates in the dropdown.
- Rows are normally sorted by category, then stroke, then distance, then swimmer, copied from the source export. Keep new data in the same style.
- The data appears to be exported from swimmingresults.org (Swim England). The raw columns map to these fields.
- Events are listed in chronological order. A new meet is appended as a new object at the end of `events`.

### Quirks to be aware of

- Fastest-time selection uses `getTimeAsSeconds`, so mixed padding is fine as long as the format is `SS.ss` or `M:SS.ss`.
- `"Waves Club Champs"` has level `"4"` and contains non-championship rows, for example an adult swimmer with the short ID `10111` (age 62), which looks like a placeholder rather than a real Swim England number. Every row needs a non-empty, unique ID, because the ID is the swimmer's identity.
- Club records use **all** events, including level 4, and group by derived age.

## Last season PBs (`swimming-2025-pbs.js`)

`get2025Results()` returns a **flat array** of the same 9-field rows, with no events wrapper. These are each swimmer's 2025 bests. They are matched on ID, then split from field 5 into distance and stroke, and shown as the "2025:" value.

## Target files

`swimming-county-times.js` (`getData()`) and `swimming-regional-times.js` (`getRegionalTimes()`) share this shape:

```js
{ Male: { "50m": { Backstroke: { 10: "48.10", 11: "48.10", ..., 17: "32.00" }, ... }, "100m": {...} }, Female: {...} }
```

- Lookup path: `[category][distance][stroke][age]`, where category is `Male` or `Female`, distance is `"50m"`, stroke uses the full name, and age is an integer 10 to 17.
- An empty string `""` means there is no target. The county table renders it as `n/a`.
- **County**: ages 10 to 17, with 50, 100, 200 and 400m. Only freestyle has a 400m target. Male IM is empty, and Female IM is present. Time strings mix padding (`"1:44.50"`, `"03:54.3"`, `"07:37.3"`).
- **Regional**: ages 11 to 17, with no age 10 and no IM. It has additional `"800m"` and `"1500m"` Freestyle. Missing paths mean `n/a`, which the code handles with optional checks.
- Female and male regional data share identical values for the youngest ages (11 and 12) in the current file, so double-check against the PDF when editing.
- Sources are the PDFs linked in `swimming.html`. County: `cc26_county_qts_2026_finalised.pdf` from suffolkswimming.org.uk. Regional: `Qualifying-Times-2026.pdf` from eastswimming.org.uk. The heading in the HTML says "for 2027" because they are used for next year's qualification.

## Age calculation

- Field 2 of a result (e.g. `"14"`) is treated as a two-digit year of birth.
- `getSwimmerAge()` does `age = currentYear - 1999 - yob`, capped at 17. If the yob is not less than the current two-digit year (for example adults with `"62"`), age is 17.
- `loadData()` calls `getSwimmerProfile(id)` on every render and rewrites age, name and category in `localStorage` from the swimmer ID. This stops stale values (for example from a `?swimmer=` link) giving the wrong age group.
- The age is derived from the **current date**, not the meet date. Running the page in a new calendar year changes every swimmer's age group, and therefore the targets they are compared against. Be careful when changing the year or the offset.
- The age maths in `renderClubRecords` has a precedence bug: `Number(result[2] < ...)` compares a string to a string and then casts the boolean. Do not rely on it, and ask before changing it.

## Common workflows

### Add a new meet's results
1. Prefer the import script (below) for meets on swimmingresults.org. To add one by hand, append a new event object to `events` in the current year's results file, with `eventName`, `date` and `level` as strings.
2. Paste rows in the 9-field format. Check stroke names and the `Open/Male` or `Female` category.
3. If a swimmer is new, they appear automatically. Optionally add them to `swimmersSeedMap` in `script.js` so they show before their first result.
4. Format with Prettier (print width 160) and reload `swimming.html`.

### Start a new season (e.g. 2027)
1. Copy the current results file to `swimming-results-2027.js` with an empty `events` array.
2. Build the previous-season PBs list (best time per swimmer per event) into a flat array. Update `swimming-2025-pbs.js` or create a new file, and update the imports in `script.js`.
3. Replace the county and regional target values from the new PDFs, and update the PDF links in `swimming.html`. The year labels all come from the `SEASON_YEAR`, `LAST_SEASON_YEAR` and `TARGET_YEAR` constants at the top of `script.js` (the "for 2027" headings use `<span class="target-year">`).
4. Revisit `BIRTH_YEAR_OFFSET`.

### Update targets
Edit values in place. Keep the string format and the `""` convention for events with no target. Do not reorder or rename strokes.

### Import a meet from swimmingresults.org (given a meet URL)

The user may paste a URL like `https://www.swimmingresults.org/showmeetsbyclub/index.php?targetyear=2026&masters=0&pgm=1&meetcode=89712&targetclub=FLXTSFKT`. Use the repo's import script rather than asking the user to paste results:

```
node tools/import-meet.mjs "<meet url>" [--name "Meet name"] [--date "6th Dec"] [--level 3] [--dry-run]
```

What the script does (`tools/import-meet.mjs`, Node 18+, built-in `fetch`, no dependencies):
- Fetches the results page and parses the 9-cell table rows.
- Reads the meet name, date (`dd/mm/yy`, turned into `"6th Dec"`; September is `"Sept"`) and level from the club's meet list, because the meet page shows none of them.
- Tidies the name (drops the "Club - " prefix, trailing `!` and a trailing year), so use `--name` if you want something different.
- Zero-pads minutes (`1:06.57` becomes `01:06.57`).
- Appends the event to `swimming-results-<targetyear>.js`, keeping the file's line endings. It refuses if an event with the same name already exists.
- Prints any new swimmers and warns about unexpected stroke or category values.

Workflow: run with `--dry-run` first if unsure, then run for real, then tell the user which new swimmers appeared. New swimmers need no other change because they join the dropdown automatically.

Run it **inside WSL** (`wsl -d Ubuntu-24.04 -- bash -lc "cd ~/dev/stuartrace.github.io && node tools/import-meet.mjs ..."`). Node on the Windows side fails with `UNABLE_TO_GET_ISSUER_CERT_LOCALLY` because of the Defender network-inspection certificate. When running multi-line shell scripts through WSL, redirect output to a log file and read it back, as piped output is sometimes cut short.

After importing, check the file still loads: copy it to a temp `.mjs`, import it with node, and check the event count, the new event's row count and one sample row. Importing straight from the `\\wsl.localhost` path fails with `ERR_INVALID_FILE_URL_PATH`.

Notes: the meet code in the URL is the site's internal id, and the ER/LR/SE code shown in the list is the licence number. The pages are public and read-only. Do not send any repo data to the site.