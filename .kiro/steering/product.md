# Product overview

This repo is a GitHub Pages site (`stuartrace.github.io`). It contains two unrelated pages:

- `swimming.html` is the main app. It is a swimming times tracker for **Felixstowe Waves** swimming club.
- `index.html` is a separate "Pokerboard" blind timer (`poker.css`, `images/poker-*`, `images/monterey`). It is unrelated to swimming. Leave it alone unless asked.

## What the swimming tracker does

- The user picks a swimmer from a dropdown. The choice is stored in `localStorage` and in the `?swimmer=<ID>` URL param.
- The first dropdown entry is "Club summary". It is also shown by default when no swimmer has been chosen, and `?view=summary` forces it even if a swimmer is remembered. It shows, for the whole club: times that qualified for county and regional (as "33 times, 8 swimmers"), the same for times "close" (within 3%, not yet under), and totals for swimmers, meets and swims logged. All swimmers with a logged result count, including adults (who use the 17+ times). The totals equal the sum of every swimmer's own pills. The swimmer-only sections are hidden on this view, and the club records show below it (only here).
- On the day of a meet (between its start and end dates), a "Today's entries" box appears under the Swimmer box. It lists the selected swimmer's entered events, one card per event, with the entry time, the swimmer's "PB:" (their fastest time this season in the results data, not an all-time PB), how much that PB must drop to reach the county time (e.g. "Drop 1.12s for county time", coloured with the usual green/yellow/red, or the regional time when there is no county time), and an "Under county time" badge (green) when the PB is already under it. An "Entry beats county/regional time" badge appears only when the entry time would qualify but the PB does not yet. It is hidden on other days and for swimmers who aren't entered. Data comes from `swimming-entries.js`.
- It shows that swimmer's fastest times this season, split into Level 3+ and Level 4 meets.
- It compares each time with the **Suffolk county qualifying times (QTs)** and the **East Region qualifying times**, for the swimmer's age and gender.
- It shows green/yellow/red status against targets, a count of events qualified, events swum and total distance.
- It shows last season's (2025) times beside this season's.
- The club summary shows club records by age and gender, built from all the logged results. They are not shown on a swimmer's own page.
- Events covered are 50, 100, 200, 400, 800 and 1500m. 800m and 1500m only have regional qualifying times, and they are not shown as columns in the target tables.
- The old manual "Enter a time" and "Personal bests" sections were removed. All times now come from the club results data.

## Domain terms

- **Counties**: Suffolk County Championships. Qualifying times come from `suffolkswimming.org.uk`.
- **Regionals**: East Region Championships. Qualifying times come from `eastswimming.org.uk`.
- **Regional year runs behind the county year.** The long course regionals are in April to May (2027: 16 April to 9 May, qualifying swims up to 14 April 2027), so the regional times and age groups stay at that year until the championships finish. Swims from the previous season, and from the new season up to the deadline (including the county championships), count towards them. From 1 January county comparisons move to the next year's times (and only count new-season swims), while regional ones stay on 2027 until 10 May 2027. The dates live in `REGIONAL_CHAMPIONSHIPS` in `script.js`. Level 4 swims never count.
- **QT**: qualifying time. A swimmer qualifies when their time is **lower** than the QT (negative delta).
- **Meet level**: 1 to 4. Level 1 and 2 are championship style meets. Level 3 is open or development meets. Level 4 is novice meets and club champs. Level 3 and above (`level < 4`) counts toward the "Fastest Level 3+ times" and county/regional comparisons. Level 4 times are shown separately.
- **Age group**: 10 to 17, capped at 17 (shown as "17+"). Regional times start at age 11.
- **Category**: results use `"Open/Male"` or `"Female"`. Target tables use `Male` or `Female`. Anything not `"Female"` maps to `Male`.
- **Season**: the targets in the UI are labelled "for 2027", and results are logged per calendar year in `swimming-results-<year>.js`.

## Colour key

- Green (`positive-delta`): qualified, so the time is under the QT.
- Yellow (`close-delta`): within 3% of the QT. It is yellow rather than amber so it stays distinct from the darker gold pills with white text.
- Red (`negative-delta`): not qualified.

The status colours are bold: green, yellow `#ffc107` and dark red `#940000`, with white text except dark text on yellow. A pastel version was tried and rejected. They are CSS variables in `swimming.css` (`--positive-bg`/`-text`/`-border`, `--close-bg`/`-text`, `--negative-bg`/`-text`). Change them there, not in the individual rules.