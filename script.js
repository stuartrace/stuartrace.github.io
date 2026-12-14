import { getData } from "./swimming-county-times.js";
import { getRegionalTimes } from "./swimming-regional-times.js";
import { getResults as getResults2026 } from "./swimming-results-2026.js";
import { getResults as getResults2027 } from "./swimming-results-2027.js";
import { get2025Results } from "./swimming-2025-pbs.js";
import { get2026Results } from "./swimming-2026-pbs.js";
import { getEntries } from "./swimming-entries.js";

// Each season has its own results file. The season in use follows today's date (or ?date=), so the page rolls over
// on 1 January by itself. `previousBests` gives last season's best time per swimmer and event, as flat result rows.
// To add a season: create swimming-results-<year>.js and swimming-<previous year>-pbs.js, import them above and add a line here.
const SEASONS = {
  2026: { getResults: getResults2026, getPreviousBests: get2025Results },
  2027: { getResults: getResults2027, getPreviousBests: get2026Results },
};
const SEASON_YEARS = Object.keys(SEASONS).map(Number);

// Season years used in labels. The season is the current year, kept within the seasons we have data for.
const SEASON_YEAR = Math.min(Math.max(Number(getTodayIso().slice(0, 4)), Math.min(...SEASON_YEARS)), Math.max(...SEASON_YEARS)); // current results season
const LAST_SEASON_YEAR = SEASON_YEAR - 1; // previous season PBs shown for comparison
const TARGET_YEAR = SEASON_YEAR + 1; // the year the county qualifying times are for

// East Region long course championships, by year. Swims up to `windowEnd` count towards them, and the regional times (and
// the age groups they use) stay at that year until the championships finish (`championshipsEnd`). That lets swims from the
// first months of the year, such as the county championships, still count towards that year's regionals.
// Add the next year here once its dates are published.
const REGIONAL_CHAMPIONSHIPS = { 2027: { windowEnd: "2027-04-14", championshipsEnd: "2027-05-09" } };
const regionalChampionships = REGIONAL_CHAMPIONSHIPS[SEASON_YEAR];
const REGIONAL_TARGET_YEAR = regionalChampionships && getTodayIso() <= regionalChampionships.championshipsEnd ? SEASON_YEAR : TARGET_YEAR;

const countyTimesData = getData();
const regionalTimesData = getRegionalTimes();
const results = SEASONS[SEASON_YEAR].getResults();
const previousBests = SEASONS[SEASON_YEAR].getPreviousBests();
const meetEntries = getEntries();
const BIRTH_YEAR_OFFSET = 1999;
const SWIMMER_STORAGE_KEY = "child1-swimmer-number";
// Names of the collapsible sections (<details data-section="...">) the user has closed, stored as a JSON array
const COLLAPSED_STORAGE_KEY = "collapsed-sections";
// IDs of the swimmers the user has starred, stored as a JSON array
const FAVOURITES_STORAGE_KEY = "favourite-swimmers";
// Dropdown value for the club summary page (shown when no swimmer is selected, or with ?view=summary)
const SUMMARY_OPTION = "summary";

// Events shown on the page. Stroke order is alphabetical, matching the target tables.
const DISTANCES = ["50m", "100m", "200m", "400m", "800m", "1500m"];
// Columns shown in the county and regional target tables. 800m and 1500m are left out on purpose.
const TARGET_TABLE_DISTANCES = ["50m", "100m", "200m", "400m"];
const STROKES = ["Backstroke", "Breaststroke", "Butterfly", "Freestyle", "Individual Medley"];
const RECORD_STROKE_ORDER = ["Freestyle", "Backstroke", "Breaststroke", "Butterfly", "Individual Medley"];
const STROKE_ABBREVIATIONS = {
  Backstroke: "Back",
  Breaststroke: "Breast",
  Butterfly: "Fly",
  Freestyle: "Free",
  "Individual Medley": "IM",
};

// A time within this fraction of a qualifying time is shown as "close" (yellow).
const CLOSE_THRESHOLD = 0.03;

const swimmersSeedMap = new Map([
  ["1732229|Noah Race|14|Open/Male", ["1732229", "Noah Race", "14", "Open/Male"]],
  ["1468588|Leah Rhodes|13|Female", ["1468588", "Leah Rhodes", "13", "Female"]],
  ["1518045|Frankie Anderson|15|Female", ["1518045", "Frankie Anderson", "15", "Female"]],
  ["1503220|Ewan Wilcox|11|Open/Male", ["1503220", "Ewan Wilcox", "11", "Open/Male"]],
  ["1662020|Nathanel Ilie|11|Open/Male", ["1662020", "Nathanel Ilie", "11", "Open/Male"]],
  ["1680628|Toby Thomas|11|Open/Male", ["1680628", "Toby Thomas", "11", "Open/Male"]],
  ["1647375|Hannah Smith|10|Female", ["1647375", "Hannah Smith", "10", "Female"]],
  ["1761783|Mya Smith|13|Female", ["1761783", "Mya Smith", "13", "Female"]],
  ["1680629|Harriet Thomas|13|Female", ["1680629", "Harriet Thomas", "13", "Female"]],
  ["1742684|Ivy-Rose Clark|13|Female", ["1742684", "Ivy-Rose Clark", "13", "Female"]],
  ["1737305|Phoebe Gallagher|15|Female", ["1737305", "Phoebe Gallagher", "15", "Female"]],
  ["1576896|Emma Lindsey|15|Female", ["1576896", "Emma Lindsey", "15", "Female"]],
  ["1732278|Bernardo Silva|12|Open/Male", ["1732278", "Bernardo Silva", "12", "Open/Male"]],
  ["1786899|Violet Gallagher|14|Female", ["1786899", "Violet Gallagher", "14", "Female"]],
  ["1803614|Fareed Omotosho|11|Open/Male", ["1803614", "Fareed Omotosho", "11", "Open/Male"]],
  ["1813869|Aliona Rebello|12|Female", ["1813869", "Aliona Rebello", "12", "Female"]],
  ["1281250|Owen Young|7|Open/Male", ["1281250", "Owen Young", "7", "Open/Male"]],
  ["1822118|Samad Omotosho|15|Open/Male", ["1822118", "Samad Omotosho", "15", "Open/Male"]],
  ["1813873|Jessica Smith|15|Female", ["1813873", "Jessica Smith", "15", "Female"]],
  ["1816617|Emmy Morley|15|Female", ["1816617", "Emmy Morley", "15", "Female"]],
]);

// Last season's swimmers stay in the list, so they can be picked before their first swim of the new season
const uniqueSwimmersMap = new Map([...previousBests, ...results.events.flatMap((event) => event.results)].map((result) => [result.slice(0, 4).join("|"), result]));

const mergedSwimmersMap = new Map([...swimmersSeedMap, ...uniqueSwimmersMap]);

const uniqueSwimmers = [...mergedSwimmersMap.values()]
  .map(([id, name, yearOfBirth, category]) => ({
    ID: id,
    name,
    yearOfBirth,
    category,
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Converts a swim time string to seconds.
 *
 * @param {string} time - Time in format "MM:SS.ss" or "SS.ss".
 * @returns {number} The time converted to total seconds (NaN if there is no valid time).
 */
function getTimeAsSeconds(time) {
  if (time?.includes(":")) {
    return parseFloat(time.split(":")[0]) * 60 + parseFloat(time.split(":")[1]);
  }
  return parseFloat(time);
}

/**
 * Formats a swim time consistently with two decimals and no leading zero on the minutes,
 * e.g. "31.6" becomes "31.60" and "05:06.5" becomes "5:06.50". Unreadable values are returned as given.
 *
 * @param {string} time - Time in format "MM:SS.ss" or "SS.ss" (any padding).
 * @returns {string} The formatted time.
 */
function formatSwimTime(time) {
  const seconds = getTimeAsSeconds(time);
  if (!Number.isFinite(seconds)) {
    return time;
  }
  if (seconds < 60) {
    return seconds.toFixed(2);
  }
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${(seconds - minutes * 60).toFixed(2).padStart(5, "0")}`;
}

/**
 * Seconds by which a time is slower (positive) or faster (negative) than a target.
 *
 * @param {string} time - The swimmer's time.
 * @param {string} target - The target time. May be empty or undefined if there is no target.
 * @returns {number|null} The difference in seconds, or null if either time is missing.
 */
function secondsDifference(time, target) {
  const difference = getTimeAsSeconds(time) - getTimeAsSeconds(target);
  return Number.isFinite(difference) ? difference : null;
}

/**
 * Returns the CSS class for a delta value relative to a target time.
 * Green if under, yellow if within 3%, red otherwise.
 *
 * @param {number} delta - Difference in seconds (swimmer time minus target time).
 * @param {number} targetSeconds - The target time in seconds.
 * @returns {string} CSS class name.
 */
function deltaClass(delta, targetSeconds) {
  if (isNaN(delta) || delta > 0) {
    return delta / targetSeconds <= CLOSE_THRESHOLD ? "close-delta" : "negative-delta";
  }
  return "positive-delta";
}

/**
 * Looks up a qualifying time. Missing categories, distances, strokes or ages all give an empty string.
 *
 * @param {Object} data - Target data (county or regional).
 * @param {string} category - "Male" or "Female".
 * @param {string} distance - e.g. "50m".
 * @param {string} stroke - Full stroke name, e.g. "Freestyle".
 * @param {number} age - Age group.
 * @returns {string} The qualifying time, or "" if there isn't one.
 */
function getTarget(data, category, distance, stroke, age) {
  return data?.[category]?.[distance]?.[stroke]?.[age] || "";
}

/**
 * Splits a results event name such as "100 Individual Medley" into its distance ("100m") and stroke.
 *
 * @param {string} eventName - Event name as stored in the results.
 * @returns {{distance: string, stroke: string}} The distance with an "m" suffix and the full stroke name.
 */
function parseEventName(eventName) {
  const [distance, ...strokeParts] = eventName.split(" ");
  return { distance: `${distance}m`, stroke: strokeParts.join(" ") };
}

/**
 * Escapes text for safe use inside HTML.
 *
 * @param {string} text - The text to escape.
 * @returns {string} The escaped text.
 */
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

/**
 * Age from a two-digit year of birth, e.g. "14" in the 2026 season gives 13. This is the age at the end of the
 * target year, which is what the qualifying times use. It follows the season, so it moves up a year on 1 January
 * along with the results. Adults and unknown years (not before the season's two-digit year, e.g. "62") give
 * Infinity, so callers cap the result.
 *
 * @param {string|number} yearOfBirth - Two-digit year of birth as stored in the results.
 * @param {number} [seasonYear] - Season the age is for (the target year minus one). Defaults to the current season.
 * @returns {number} The age, or Infinity for adults.
 */
function ageFromYearOfBirth(yearOfBirth, seasonYear = SEASON_YEAR) {
  const born = Number(yearOfBirth);
  return born < seasonYear % 100 ? seasonYear - BIRTH_YEAR_OFFSET - born : Infinity;
}

/**
 * Age group used for qualifying times. Capped at 17 (shown as "17+").
 *
 * @param {string|number} yearOfBirth - Two-digit year of birth.
 * @param {number} [seasonYear] - Season the age is for. Defaults to the current season.
 * @returns {number} Age group up to 17.
 */
function getSwimmerAge(yearOfBirth, seasonYear = SEASON_YEAR) {
  return Math.min(ageFromYearOfBirth(yearOfBirth, seasonYear), 17);
}

/**
 * The Level 3+ events whose swims count towards the regional times being shown: the season before the regional
 * year, plus the regional year's own season up to the qualifying deadline (by each event's `isoDate`).
 *
 * @returns {Array<{eventName: string, date: string, isoDate: string, level: string, results: string[][]}>} The events.
 */
function getRegionalQualifyingEvents() {
  const windowEnd = REGIONAL_CHAMPIONSHIPS[REGIONAL_TARGET_YEAR]?.windowEnd ?? "9999-12-31";
  return [REGIONAL_TARGET_YEAR - 1, REGIONAL_TARGET_YEAR].flatMap((year) =>
    (SEASONS[year]?.getResults().events ?? []).filter((event) => Number(event.level) < 4 && (year < REGIONAL_TARGET_YEAR || event.isoDate <= windowEnd)),
  );
}

/**
 * Age group used for club records, where everyone 18 or over (and adults) share one group.
 *
 * @param {string|number} yearOfBirth - Two-digit year of birth.
 * @returns {number} Age group up to 18.
 */
function getRecordAgeGroup(yearOfBirth) {
  return Math.min(ageFromYearOfBirth(yearOfBirth), 18);
}

/**
 * Builds a swimmer's profile (age group, name, category) from their ID, so it never depends on
 * values left behind in localStorage by a previously selected swimmer.
 *
 * `age` is the age group for the county times, and `regionalAge` the age group for the regional times, which
 * can be a year behind while the regional championships are still to come.
 *
 * @param {string} id - The swimmer's unique ID.
 * @returns {{id: string, name: string, age: number, regionalAge: number, category: string}|null} The profile, or null if the swimmer is unknown.
 */
function getSwimmerProfile(id) {
  const swimmer = uniqueSwimmers.find((s) => s.ID === id);
  if (!swimmer) {
    return null;
  }
  return {
    id: swimmer.ID,
    name: swimmer.name,
    age: getSwimmerAge(swimmer.yearOfBirth),
    regionalAge: getSwimmerAge(swimmer.yearOfBirth, REGIONAL_TARGET_YEAR - 1),
    category: swimmer.category === "Female" ? "Female" : "Male",
  };
}

/**
 * Builds a nested map of personal best times for a swimmer across a set of events.
 *
 * @param {Array<{eventName: string, date: string, results: string[][]}>} events - Events to search through.
 * @param {string} swimmerNumber - The swimmer's unique ID to filter results by.
 * @returns {Object<string, Object<string, {time: string, eventName: string, date: string, points: string}>>} Map keyed by distance then stroke.
 */
function buildBestTimesMap(events, swimmerNumber) {
  const map = {};
  for (const event of events) {
    for (const result of event.results.filter((r) => r[0] === swimmerNumber)) {
      const { distance, stroke } = parseEventName(result[5]);
      map[distance] ??= {};
      map[distance][stroke] ??= {};
      if (!map[distance][stroke].time || getTimeAsSeconds(result[7]) < getTimeAsSeconds(map[distance][stroke].time)) {
        map[distance][stroke] = { time: result[7], eventName: event.eventName, date: event.date, points: result[8] };
      }
    }
  }
  return map;
}

/**
 * Returns today's date as YYYY-MM-DD in local time. A `?date=YYYY-MM-DD` URL parameter overrides it,
 * which is handy for previewing the meet-day box before (or after) a meet.
 *
 * @returns {string} The date as an ISO string.
 */
function getTodayIso() {
  const override = new URLSearchParams(window.location.search).get("date");
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) {
    return override;
  }
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/**
 * Formats a meet's date range, e.g. "Fri 11 - Sun 13 Dec", "Sat 12 Dec" or "Mon 30 Nov - Wed 2 Dec".
 *
 * @param {string} startIso - Start date as YYYY-MM-DD.
 * @param {string} endIso - End date as YYYY-MM-DD.
 * @returns {string} A short human readable range.
 */
function formatMeetDates(startIso, endIso) {
  const start = new Date(`${startIso}T00:00:00`);
  const end = new Date(`${endIso}T00:00:00`);
  const day = (date) => `${date.toLocaleDateString("en-GB", { weekday: "short" })} ${date.getDate()}`;
  const dayMonth = (date) => `${day(date)} ${date.toLocaleDateString("en-GB", { month: "short" })}`;
  if (startIso === endIso) {
    return dayMonth(start);
  }
  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
    return `${day(start)} - ${dayMonth(end)}`;
  }
  return `${dayMonth(start)} - ${dayMonth(end)}`;
}

// ---------------------------------------------------------------------------
// Swimmer selection
// ---------------------------------------------------------------------------

/**
 * Handles swimmer selection change from the dropdown and refreshes the UI.
 */
export function changeSwimmer() {
  selectSwimmer($("#recordedSwimmers").val());
}

/**
 * Selects a swimmer (or the club summary), remembers the choice, updates the URL and refreshes the UI.
 * Used by the dropdown and by the favourites list, so both behave the same.
 *
 * @param {string} selected - A swimmer's ID, or SUMMARY_OPTION for the club summary.
 */
function selectSwimmer(selected) {
  // Keep other parameters (such as ?date=) when switching
  const params = new URLSearchParams(window.location.search);
  params.delete("view");
  if (selected === SUMMARY_OPTION) {
    localStorage.removeItem(SWIMMER_STORAGE_KEY);
    params.delete("swimmer");
  } else if (getSwimmerProfile(selected)) {
    localStorage.setItem(SWIMMER_STORAGE_KEY, selected);
    params.set("swimmer", selected);
  } else {
    return;
  }
  try {
    const query = params.toString();
    history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  } catch (e) {
    console.warn("Could not update URL:", e);
  }

  loadData();
}

/**
 * Reads a list of strings kept in localStorage as a JSON array. Anything unreadable counts as an empty list.
 *
 * @param {string} key - The localStorage key.
 * @returns {string[]} The stored list.
 */
function readStoredList(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    return Array.isArray(stored) ? stored.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Adds a swimmer to the favourites, or removes them if they are already one.
 *
 * @param {string} id - The swimmer's unique ID.
 */
function toggleFavourite(id) {
  const favouriteIds = readStoredList(FAVOURITES_STORAGE_KEY);
  const updated = favouriteIds.includes(id) ? favouriteIds.filter((favouriteId) => favouriteId !== id) : [...favouriteIds, id];
  localStorage.setItem(FAVOURITES_STORAGE_KEY, JSON.stringify(updated));
}

/**
 * Shows the favourites list under the dropdown (hidden when there are none), and the star next to the
 * swimmer's name: hollow when they aren't a favourite and gold when they are. The star is hidden on the club summary.
 *
 * @param {{id: string, name: string}|null} profile - The selected swimmer, or null for the club summary.
 */
function renderFavourites(profile) {
  const favouriteIds = readStoredList(FAVOURITES_STORAGE_KEY);
  const favourites = uniqueSwimmers.filter((swimmer) => favouriteIds.includes(swimmer.ID));
  document.getElementById("favourites").hidden = favourites.length === 0;
  document.getElementById("favourites-list").innerHTML = favourites
    .map((swimmer) => {
      const selected = swimmer.ID === profile?.id;
      return `<button type="button" class="favourite-chip${selected ? " selected" : ""}" data-id="${escapeHtml(swimmer.ID)}"${selected ? ' aria-current="true"' : ""}>${escapeHtml(swimmer.name)}</button>`;
    })
    .join("");

  const star = document.getElementById("favourite-toggle");
  star.hidden = !profile;
  if (profile) {
    const isFavourite = favouriteIds.includes(profile.id);
    star.dataset.id = profile.id;
    star.textContent = isFavourite ? "★" : "☆";
    star.classList.toggle("is-favourite", isFavourite);
    star.setAttribute("aria-pressed", String(isFavourite));
    star.setAttribute("aria-label", `${isFavourite ? "Remove" : "Add"} ${profile.name} ${isFavourite ? "from" : "to"} favourites`);
  }
}

/**
 * Renders the swimmer's stat pills, the colour key and the link to their full profile.
 *
 * @param {number|string} age - The swimmer's county age group.
 * @param {string} id - The swimmer's unique ID.
 * @param {number} qualifiedCount - Number of events that beat the county time.
 * @param {number} numberOfEventsSwum - Number of events swum this season.
 * @param {number} totalDistanceCompleted - Total distance swum this season in metres.
 * @param {number} regionalQualifiedCount - Number of events that beat the regional time.
 */
function showSwimmerDetailsInBoxes(age, id, qualifiedCount, numberOfEventsSwum, totalDistanceCompleted, regionalQualifiedCount) {
  const displayAge = Number(age) >= 17 ? "17+" : age;
  const qualifiedPill = (count, kind, label, year) =>
    count > 0
      ? `<div class="swimmer-card-stat qualified-pill" role="group" aria-label="Qualified for ${count} ${kind} event${count !== 1 ? "s" : ""} in ${year}"><div class="swimmer-card-stat-value">${count} event${count !== 1 ? "s" : ""} qualified</div><div class="swimmer-card-stat-label">${year} ${label}</div></div>`
      : "";
  const eventsText = `${numberOfEventsSwum} event${numberOfEventsSwum !== 1 ? "s" : ""}`;
  $("#swimmerOutput").html(`
    <div class="swimmer-card">
      <div class="swimmer-card-stats">
        ${qualifiedPill(regionalQualifiedCount, "regional", "regionals", REGIONAL_TARGET_YEAR)}
        ${qualifiedPill(qualifiedCount, "county", "counties", TARGET_YEAR)}
        <div class="swimmer-card-stat"><div class="swimmer-card-stat-value">${displayAge}</div><div class="swimmer-card-stat-label">Age group</div></div>
        <div class="swimmer-card-stat"><div class="swimmer-card-stat-value">${eventsText}</div><div class="swimmer-card-stat-label">this season</div></div>
        <div class="swimmer-card-stat"><div class="swimmer-card-stat-value">${totalDistanceCompleted}m</div><div class="swimmer-card-stat-label">Total distance</div></div>
      </div>
      <div class="swimmer-card-key">
        <span class="positive-delta key-badge">Green</span> = qualified &nbsp;
        <span class="close-delta key-badge">Yellow</span> = within 3% &nbsp;
        <span class="negative-delta key-badge">Red</span> = not qualified
      </div>
      <a class="swimmer-card-id" href="https://www.swimmingresults.org/individualbest/personal_best.php?mode=A&tiref=${id}" target="_blank" rel="noopener">Full profile - ${id}</a>
    </div>
  `);
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

/**
 * Compares each of a swimmer's best times with the county and regional qualifying times for their
 * age group and category. A delta is null when there is no time to compare or no qualifying time for
 * that event; negative means the swimmer is under (has beaten) the qualifying time.
 * This is the one place the comparison is done, for both the swimmer page and the club summary.
 *
 * County times use `bestTimesMap` (this season) and the county age group. Regional times use
 * `regionalBestTimesMap` (swims that count towards the regionals, which can include last season) and the
 * regional age group. An event appears if it is in either map, so `best` or `regionalBest` can be undefined.
 *
 * @param {{category: string, age: number, regionalAge?: number}} profile - The swimmer's category and age groups.
 * @param {Object} bestTimesMap - Map from buildBestTimesMap.
 * @param {Object} [regionalBestTimesMap] - Map from buildBestTimesMap for the regionals. Defaults to `bestTimesMap`.
 * @returns {Array<{distance: string, type: string, best: (Object|undefined), regionalBest: (Object|undefined), countyTarget: string, regionalTarget: string, countyDelta: (number|null), regionalDelta: (number|null)}>}
 *   One entry per event, in distance then stroke order.
 */
function compareBestTimes(profile, bestTimesMap, regionalBestTimesMap = bestTimesMap) {
  return DISTANCES.flatMap((distance) =>
    STROKES.filter((type) => bestTimesMap[distance]?.[type] || regionalBestTimesMap[distance]?.[type]).map((type) => {
      const best = bestTimesMap[distance]?.[type];
      const regionalBest = regionalBestTimesMap[distance]?.[type];
      const countyTarget = getTarget(countyTimesData, profile.category, distance, type, profile.age);
      const regionalTarget = getTarget(regionalTimesData, profile.category, distance, type, profile.regionalAge ?? profile.age);
      return {
        distance,
        type,
        best,
        regionalBest,
        countyTarget,
        regionalTarget,
        countyDelta: best ? secondsDifference(best.time, countyTarget) : null,
        regionalDelta: regionalBest ? secondsDifference(regionalBest.time, regionalTarget) : null,
      };
    }),
  );
}

/**
 * Renders one fastest-time card: event, time, and how far it is from the qualifying time.
 * The difference is against the county time, or the regional time when there is no county time
 * (for example 800m and 1500m).
 *
 * @param {Object} comparison - One entry from compareBestTimes.
 * @param {boolean} markQualified - Whether to highlight the card when the time beats the qualifying time.
 * @returns {string} HTML for the card.
 */
function renderTimeCard(comparison, markQualified) {
  const { distance, type, best, countyTarget, regionalTarget, countyDelta } = comparison;
  const usingRegional = countyDelta === null;
  // The card shows this season's time, so compare that time (not a faster one from earlier in the regional window)
  const delta = usingRegional ? secondsDifference(best.time, regionalTarget) : countyDelta;
  const target = usingRegional ? regionalTarget : countyTarget;

  const deltaCell =
    delta === null
      ? `<div class="time-cell"></div>`
      : `<div class="time-cell ${deltaClass(delta, getTimeAsSeconds(target))}"${usingRegional ? ' title="Compared with the regional qualifying time"' : ""}>${delta.toFixed(2)}</div>`;
  const qualified = markQualified && delta !== null && delta < 0;

  return (
    `<div class='${markQualified ? `event-card ${qualified ? "qualified" : ""}` : "event-card"}'>` +
    `<div class='event-card-top-row'><div class='event-title'>${distance} ${STROKE_ABBREVIATIONS[type]}</div><div class="time-cell">${best.time}</div>${deltaCell}</div>` +
    `<div>On ${best.date} at ${best.eventName}</div>` +
    `</div>`
  );
}

/**
 * Renders all fastest-time cards for a best-times map.
 *
 * @param {Object} bestTimesMap - Map from buildBestTimesMap.
 * @param {{category: string, age: number}} profile - The swimmer's category and age group.
 * @param {boolean} markQualified - Whether to highlight cards that beat the qualifying time.
 * @returns {string[]} The card HTML strings, in distance then stroke order.
 */
function renderTimeCards(bestTimesMap, profile, markQualified) {
  return compareBestTimes(profile, bestTimesMap).map((comparison) => renderTimeCard(comparison, markQualified));
}

/**
 * Shows the selected swimmer's entries for any meet that is on today. Renders nothing when there is no
 * meet today or the swimmer isn't entered, so the box only appears on race days.
 * Each entry shows the entry time, the swimmer's season best, how much that season best needs to drop to
 * reach the county time (or the regional time when there is no county time), and whether the entry time
 * already beats the county or regional qualifying time.
 *
 * @param {{id: string, category: string, age: number, regionalAge: number}} profile - The selected swimmer.
 */
function renderMeetEntries(profile) {
  const today = getTodayIso();
  const seasonBest = buildBestTimesMap(results.events, profile.id);
  const regionalBestTimes = buildBestTimesMap(getRegionalQualifyingEvents(), profile.id);
  const html = meetEntries.meets
    .filter((meet) => meet.startDate <= today && today <= meet.endDate)
    .map((meet) => {
      const swimmer = meet.swimmers.find((s) => s.swimmerId === profile.id);
      // Meets spread over several days (e.g. county champs) give each entry a date, so only today's are shown
      const todaysEvents = (swimmer?.events ?? []).filter((entry) => !entry.date || entry.date === today);
      if (todaysEvents.length === 0) {
        return "";
      }
      const hasDates = todaysEvents.some((entry) => entry.date);
      const cards = [...todaysEvents]
        .sort((a, b) => Number(a.eventNumber) - Number(b.eventNumber))
        .map((entry) => {
          const { distance, stroke } = parseEventName(entry.event);
          const sessionPrefix = entry.session ? `S${entry.session} ` : "";
          const label = `${sessionPrefix}#${entry.eventNumber} - ${distance} ${STROKE_ABBREVIATIONS[stroke] ?? stroke}`;
          const best = seasonBest[distance]?.[stroke]?.time;
          const entrySeconds = getTimeAsSeconds(entry.entryTime ?? "");
          const regionalBest = regionalBestTimes[distance]?.[stroke]?.time;
          // How far the season best is from the county time (or the regional time when there is no county time)
          const countyTarget = getTarget(countyTimesData, profile.category, distance, stroke, profile.age);
          const gapTarget = countyTarget || getTarget(regionalTimesData, profile.category, distance, stroke, profile.regionalAge);
          const gapKind = countyTarget ? "county" : "regional";
          const gapBest = countyTarget ? best : regionalBest;
          const gap = gapTarget && gapBest ? secondsDifference(gapBest, gapTarget) : null;
          const gapBadge =
            gap === null
              ? ""
              : gap > 0
                ? `<span class="key-badge ${deltaClass(gap, getTimeAsSeconds(gapTarget))}">Drop ${gap.toFixed(2)}s for ${gapKind} time</span>`
                : `<span class="key-badge positive-delta">Under ${gapKind} time</span>`;
          // Only flag an entry that would qualify when the season best doesn't already (otherwise it just repeats the badge above)
          const entryFlags = [
            ["county", countyTimesData, profile.age, best],
            ["regional", regionalTimesData, profile.regionalAge, regionalBest],
          ]
            .filter(([, data, age, kindBest]) => {
              const target = getTarget(data, profile.category, distance, stroke, age);
              return target && entrySeconds < getTimeAsSeconds(target) && !(kindBest && getTimeAsSeconds(kindBest) < getTimeAsSeconds(target));
            })
            .map(([kind]) => `<span class="key-badge positive-delta">Entry beats ${kind} time</span>`);
          const detail = [best ? `PB: ${escapeHtml(formatSwimTime(best))}` : "No PB this year", gapBadge, ...entryFlags].filter(Boolean).join(" ");
          return `<div class="event-card meet-entry-card"><div class="event-title">${escapeHtml(label)}</div><div class="time-cell">${escapeHtml(entry.entryTime ?? "NT")}</div><div class="meet-entry-detail">${detail}</div></div>`;
        })
        .join("");
      const count = todaysEvents.length;
      const dates = hasDates ? formatMeetDates(today, today) : formatMeetDates(meet.startDate, meet.endDate);
      return `<div class="card">
        <div class="sub-title">Today's entries<br/>${escapeHtml(meet.meetName)}</div>
        <div class="meet-entries-meta">${escapeHtml(dates)}
          - ${count} event${count !== 1 ? "s" : ""} (times shown are entry times)</div>
        <div class="meet-entries-list">${cards}</div>
      </div>`;
    })
    .join("");
  document.getElementById("meet-entries").innerHTML = html;
}

/**
 * Renders a table of qualifying times for a swimmer's age and category, with each cell coloured by how
 * close the swimmer's best time is. Columns are the distances present in the data.
 *
 * @param {Object} options
 * @param {Object} options.data - Target data (county or regional).
 * @param {string} options.label - Lower case name used in messages, e.g. "county".
 * @param {string} options.headId - ID of the header row element.
 * @param {string} options.bodyId - ID of the table body element.
 * @param {{category: string, age: number}} options.profile - The swimmer's category and age group.
 * @param {Object} options.achieved - Map of stroke > distance for times that have been achieved.
 * @param {Object} options.bestTimes - The swimmer's best times (from buildBestTimesMap).
 */
function renderTargetsTable({ data, label, headId, bodyId, profile, achieved, bestTimes }) {
  const { category, age } = profile;
  const distances = TARGET_TABLE_DISTANCES.filter((distance) => Object.values(data).some((categoryData) => categoryData[distance]));
  document.getElementById(headId).innerHTML = ["", ...distances].map((heading) => `<th>${heading}</th>`).join("");

  const hasTimes = distances.some((distance) => STROKES.some((type) => getTarget(data, category, distance, type, age)));
  if (!hasTimes) {
    const firstAge = Math.min(
      ...Object.values(data)
        .flatMap((categoryData) => Object.values(categoryData))
        .flatMap((strokes) => Object.values(strokes))
        .flatMap((ages) => Object.keys(ages).filter((key) => ages[key]))
        .map(Number),
    );
    const title = label.charAt(0).toUpperCase() + label.slice(1);
    document.getElementById(bodyId).innerHTML =
      `<tr><td colspan="${distances.length + 1}" class="not-applicable-cell">No ${label} qualifying times for age ${age}. ${title} times start at age ${firstAge}.</td></tr>`;
    return;
  }

  const rows = STROKES.map((type) => {
    const cells = distances.map((distance) => {
      const target = getTarget(data, category, distance, type, age);
      if (!target) {
        return "<td class='not-applicable-cell'>n/a</td>";
      }
      if (achieved[type]?.[distance]) {
        return `<td class='center positive-delta'>${target}</td>`;
      }
      const targetSeconds = getTimeAsSeconds(target);
      const delta = getTimeAsSeconds(bestTimes?.[distance]?.[type]?.time) - targetSeconds;
      return `<td class='center ${deltaClass(delta, targetSeconds)}'>${target}</td>`;
    });
    return `<tr><td>${type}</td>${cells.join("")}</tr>`;
  });
  document.getElementById(bodyId).innerHTML = rows.join("");
}

/**
 * Merges the previous season's personal bests into the all-data map for comparison display.
 *
 * @param {string} swimmerNumber - The swimmer's unique ID.
 * @param {Object} allDataMap - The current season data map to augment with last year's times.
 */
function mergeLastSeasonTimes(swimmerNumber, allDataMap) {
  for (const result of previousBests.filter((s) => s[0] === swimmerNumber)) {
    const { distance, stroke } = parseEventName(result[5]);
    if (allDataMap[distance]?.[stroke]) {
      allDataMap[distance][stroke].lastYear = result[7];
    }
  }
}

/**
 * Renders the combined data view showing PBs, county deltas, regional deltas,
 * and previous season times as event cards, one per event, with the figures in four columns
 * headed PB, C (county), R (regional) and last season's year. The PB is the fastest of the previous season's best and this
 * season's best (marked with the year when it is last season's). The county and regional differences use this
 * season's time only, as only this season's swims count towards qualifying.
 *
 * @param {Object} allDataMap - Nested map of distance > stroke > {thisYear, lastYear, countyDelta, regionalDelta, countyTarget, regionalTarget, points}.
 */
function renderAllData(allDataMap) {
  // Green when under the target, yellow when within CLOSE_THRESHOLD of it, red otherwise (the same colours as everywhere else)
  const deltaOutput = (delta, target) =>
    delta && !isNaN(delta)
      ? `<div class="event-data-output ${deltaClass(Number(delta), getTimeAsSeconds(target))}">${delta}</div>`
      : `<div class="event-data-output not-applicable">n/a</div>`;

  const rowsHtml = DISTANCES.flatMap((distance) =>
    STROKES.map((stroke) => {
      const entry = allDataMap[distance][stroke];
      if (entry.thisYear.length === 0 && entry.lastYear.length === 0) {
        return "";
      }
      // The PB is the fastest of last season's best and this season's best, so last season's time is held until it is beaten
      const heldFromLastSeason = entry.lastYear && (!entry.thisYear || getTimeAsSeconds(entry.lastYear) < getTimeAsSeconds(entry.thisYear));
      const pb = heldFromLastSeason ? entry.lastYear : entry.thisYear;
      const pbNote = heldFromLastSeason ? `<span class="event-data-note">(${LAST_SEASON_YEAR})</span>` : "";
      return `<div class="event-card">
          <div class="event-title-cell">${distance} ${STROKE_ABBREVIATIONS[stroke]}</div>
          <div class="event-data-grid">
            <div class="event-data-heading">PB</div>
            <div class="event-data-heading" title="Difference from the county time">C</div>
            <div class="event-data-heading" title="Difference from the regional time">R</div>
            <div class="event-data-heading not-applicable" title="Last season's best">${LAST_SEASON_YEAR}</div>
            <div class="event-data-output">${pb || "--"}${pbNote}</div>
            ${deltaOutput(entry.countyDelta, entry.countyTarget)}
            ${deltaOutput(entry.regionalDelta, entry.regionalTarget)}
            <div class="event-data-output not-applicable">${entry.lastYear ? entry.lastYear : "n/a"}</div>
          </div>
        </div>`;
    }),
  ).join("");

  document.getElementById("all-data-table").innerHTML = rowsHtml;
}

/**
 * Renders club record tables grouped by gender, showing the fastest time
 * for each age/stroke/distance combination across all events. Only shown on the club summary.
 */
function renderClubRecords() {
  const genders = [
    { label: "Male", filter: (cat) => cat !== "Female" },
    { label: "Female", filter: (cat) => cat === "Female" },
  ];

  const allResults = results.events.flatMap((event) => event.results);
  const sortedAges = [...new Set(allResults.map((result) => getRecordAgeGroup(result[2])))].sort((a, b) => a - b);

  let html = "";

  for (const gender of genders) {
    const records = {};

    for (const result of allResults.filter((r) => gender.filter(r[3]))) {
      const age = getRecordAgeGroup(result[2]);
      const key = result[5];
      records[key] ??= {};
      if (!records[key][age] || getTimeAsSeconds(result[7]) < getTimeAsSeconds(records[key][age].time)) {
        records[key][age] = { time: result[7], name: result[1] };
      }
    }

    html += `<div class="card"><div class="sub-title">${gender.label} Records ${SEASON_YEAR}</div><div class="club-records-container">`;

    for (const age of sortedAges) {
      const rows = [];
      for (const distance of DISTANCES) {
        for (const stroke of RECORD_STROKE_ORDER) {
          const distanceNumber = distance.replace("m", "");
          const record = records[`${distanceNumber} ${stroke}`]?.[age];
          if (!record) continue;
          rows.push(`<tr><td>${distanceNumber} ${STROKE_ABBREVIATIONS[stroke]}</td><td>${record.name} (${record.time})</td></tr>`);
        }
      }
      if (rows.length === 0) continue;

      html += `<table class="club-records-table">`;
      html += `<thead><tr><th colspan="2">Age ${age}</th></tr>`;
      html += `<tr><th>Event</th><th>Record</th></tr></thead>`;
      html += `<tbody>${rows.join("")}</tbody></table>`;
    }

    html += `</div></div>`;
  }

  document.getElementById("club-records").innerHTML = html;
}

/**
 * Works out the club-wide totals for the summary page. Every swimmer with at least one logged result
 * counts (including adults, who use the 17+ times). Qualifying uses each swimmer's fastest Level 3+ time
 * against the county and regional times for their age group, exactly as on their own page (county from this
 * season, regional from the regional qualifying window), so these totals equal the sum of every swimmer's pills. "Close" means within 3% of the time but not yet under it.
 *
 * @returns {{swimmers: number, female: number, male: number, meets: number, swims: number,
 *   county: {qualified: {events: number, swimmerIds: Set<string>}, close: {events: number, swimmerIds: Set<string>}},
 *   regional: {qualified: {events: number, swimmerIds: Set<string>}, close: {events: number, swimmerIds: Set<string>}}}}
 */
function buildClubSummary() {
  const loggedIds = [...new Set(results.events.flatMap((event) => event.results.map((result) => result[0])))];
  const level3PlusEvents = results.events.filter((event) => Number(event.level) < 4);
  // Regional qualifying also counts swims from earlier in the window, so those swimmers are checked too
  const regionalEvents = getRegionalQualifyingEvents();
  const checkedIds = [...new Set([...loggedIds, ...regionalEvents.flatMap((event) => event.results.map((result) => result[0]))])];
  const newTally = () => ({ events: 0, swimmerIds: new Set() });
  const summary = {
    swimmers: 0,
    female: 0,
    male: 0,
    meets: results.events.length,
    swims: results.events.reduce((total, event) => total + event.results.length, 0),
    county: { qualified: newTally(), close: newTally() },
    regional: { qualified: newTally(), close: newTally() },
  };

  for (const id of checkedIds) {
    const profile = getSwimmerProfile(id);
    if (!profile) continue;
    if (loggedIds.includes(id)) {
      summary.swimmers += 1;
      summary[profile.category === "Female" ? "female" : "male"] += 1;
    }

    for (const comparison of compareBestTimes(profile, buildBestTimesMap(level3PlusEvents, id), buildBestTimesMap(regionalEvents, id))) {
      for (const kind of ["county", "regional"]) {
        const delta = comparison[`${kind}Delta`];
        if (delta === null) continue;
        let status = null;
        if (delta < 0) {
          status = "qualified";
        } else if (deltaClass(delta, getTimeAsSeconds(comparison[`${kind}Target`])) === "close-delta") {
          status = "close";
        }
        if (status) {
          summary[kind][status].events += 1;
          summary[kind][status].swimmerIds.add(id);
        }
      }
    }
  }
  return summary;
}

/**
 * Renders the club summary page, shown when no swimmer is selected (or with `?view=summary`), and hides the
 * swimmer-only sections.
 */
function renderClubSummary() {
  const summary = buildClubSummary();
  const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

  // One pill: "33 times" over "8 swimmers - county". Highlighted (gold for qualified, yellow for close) when above zero.
  const tallyPill = (tally, kind, status) => {
    const highlight = tally.events > 0 ? (status === "qualified" ? " qualified-pill" : " close-pill") : "";
    const value = plural(tally.events, "time");
    const label = `${plural(tally.swimmerIds.size, "swimmer")} - ${kind} ${kind === "regional" ? REGIONAL_TARGET_YEAR : TARGET_YEAR}`;
    const aria = status === "qualified" ? `Qualified for ${plural(tally.events, `${kind} time`)} by ${plural(tally.swimmerIds.size, "swimmer")}` : `${plural(tally.events, `${kind} time`)} within 3% by ${plural(tally.swimmerIds.size, "swimmer")}`;
    return `<div class="swimmer-card-stat${highlight}" role="group" aria-label="${aria}"><div class="swimmer-card-stat-value">${value}</div><div class="swimmer-card-stat-label">${label}</div></div>`;
  };
  const plainPill = (value, label) =>
    `<div class="swimmer-card-stat"><div class="swimmer-card-stat-value">${value}</div><div class="swimmer-card-stat-label">${label}</div></div>`;

  $("#swimmerOutput").html(`
    <div class="swimmer-card">
      <div class="summary-group-title">Qualified</div>
      <div class="swimmer-card-stats">
        ${tallyPill(summary.regional.qualified, "regional", "qualified")}
        ${tallyPill(summary.county.qualified, "county", "qualified")}
      </div>
      <div class="summary-group-title">Close (within 3%, not yet under the time)</div>
      <div class="swimmer-card-stats">
        ${tallyPill(summary.regional.close, "regional", "close")}
        ${tallyPill(summary.county.close, "county", "close")}
      </div>
      <div class="summary-group-title">Club, ${SEASON_YEAR} season</div>
      <div class="swimmer-card-stats">
        ${plainPill(summary.swimmers, `swimmers (${summary.female} female, ${summary.male} male)`)}
        ${plainPill(summary.meets, "meets")}
        ${plainPill(summary.swims, "swims logged")}
      </div>
      <div class="swimmer-card-key">
        Each time counts once per event, using the swimmer's fastest Level 3+ time against the qualifying times for their age group (adults use 17+): county ${TARGET_YEAR} from ${SEASON_YEAR} swims, regional ${REGIONAL_TARGET_YEAR} from swims in the regional qualifying period.
        Choose a swimmer above to see their times.
      </div>
    </div>
  `);
  $("#swimmer-sections").hide();
  document.getElementById("swimmer-name").textContent = "Club summary";
  document.getElementById("meet-entries").innerHTML = "";
  renderClubRecords();
}

/**
 * Main render function. Works out the selected swimmer's profile, computes personal bests and
 * county/regional deltas, and renders all UI sections.
 */
export function loadData() {
  $("#recordedSwimmers").empty();
  $("#recordedSwimmers").append(
    $("<option>", {
      value: SUMMARY_OPTION,
      text: "Club summary",
    }),
  );
  $.each(uniqueSwimmers, function (i, swimmer) {
    $("#recordedSwimmers").append(
      $("<option>", {
        value: swimmer.ID,
        text: swimmer.name,
      }),
    );
  });

  // The summary shows when no (known) swimmer is selected, or when the URL asks for it with ?view=summary.
  // Age, name and category always come from the swimmer ID, so nothing stale in localStorage
  // (e.g. when arriving via a ?swimmer= link) can give the wrong age group or targets.
  const forceSummary = new URLSearchParams(window.location.search).get("view") === "summary";
  const swimmerNumber = forceSummary ? null : localStorage.getItem(SWIMMER_STORAGE_KEY);
  const profile = getSwimmerProfile(swimmerNumber);
  $("#recordedSwimmers").val(profile ? profile.id : SUMMARY_OPTION);
  renderFavourites(profile);
  if (!profile) {
    renderClubSummary();
    return;
  }
  $("#swimmer-sections").show();
  document.getElementById("swimmer-name").textContent = profile.name;
  document.getElementById("club-records").innerHTML = "";
  const { age } = profile;

  renderMeetEntries(profile);

  const swimmersEvents = results.events.filter((event) => event.results.some((result) => result[0] === swimmerNumber));
  document.getElementById("events-entered-cards").innerHTML = swimmersEvents
    .map((swimmersEvent) => `<div class="event-card">${swimmersEvent.eventName} - ${swimmersEvent.date}</div>`)
    .join("");

  const swimmerMapL3Plus = buildBestTimesMap(
    results.events.filter((e) => Number(e.level) < 4),
    swimmerNumber,
  );
  const swimmerMapL4 = buildBestTimesMap(
    results.events.filter((e) => Number(e.level) === 4),
    swimmerNumber,
  );

  const allDataMap = Object.fromEntries(
    DISTANCES.map((d) => [d, Object.fromEntries(STROKES.map((t) => [t, { lastYear: "", thisYear: "", countyDelta: "", regionalDelta: "", countyTarget: "", regionalTarget: "" }]))]),
  );

  const countyTimesAchieved = {};
  const regionalTimesAchieved = {};
  let numberOfEventsSwum = 0;
  let totalDistanceCompleted = 0;

  // The regionals count swims from a wider window than this season (see getRegionalQualifyingEvents)
  const swimmerMapRegional = buildBestTimesMap(getRegionalQualifyingEvents(), swimmerNumber);
  const comparisons = compareBestTimes(profile, swimmerMapL3Plus, swimmerMapRegional);
  const thisSeasonComparisons = comparisons.filter((comparison) => comparison.best);
  for (const { distance, type, best, countyTarget, regionalTarget, countyDelta, regionalDelta } of comparisons) {
    const entry = allDataMap[distance][type];
    entry.countyTarget = countyTarget;
    entry.regionalTarget = regionalTarget;
    if (best) {
      numberOfEventsSwum += 1;
      totalDistanceCompleted += parseInt(distance);
      entry.thisYear = best.time;
      entry.points = best.points;
    }

    if (countyDelta !== null) {
      entry.countyDelta = countyDelta.toFixed(2);
      if (countyDelta < 0) {
        (countyTimesAchieved[type] ??= {})[distance] = true;
      }
    }

    if (regionalDelta !== null) {
      entry.regionalDelta = regionalDelta.toFixed(2);
      if (regionalDelta < 0) {
        (regionalTimesAchieved[type] ??= {})[distance] = true;
      }
    }
  }

  const recordedTimesCards = thisSeasonComparisons.map((comparison) => renderTimeCard(comparison, true));
  document.getElementById("recorded-times-cards").innerHTML = recordedTimesCards.length > 0 ? recordedTimesCards.join("") : "No swims found";

  const countAchieved = (achieved) => Object.values(achieved).reduce((sum, distances) => sum + Object.keys(distances).length, 0);
  const l4EventsSwum = Object.values(swimmerMapL4).reduce((sum, types) => sum + Object.keys(types).length, 0);
  const l4DistanceCompleted = Object.entries(swimmerMapL4).reduce((sum, [dist, types]) => sum + Object.keys(types).length * parseInt(dist), 0);
  showSwimmerDetailsInBoxes(
    age,
    swimmerNumber,
    countAchieved(countyTimesAchieved),
    numberOfEventsSwum + l4EventsSwum,
    totalDistanceCompleted + l4DistanceCompleted,
    countAchieved(regionalTimesAchieved),
  );

  const hasLevel4Times = Object.keys(swimmerMapL4).length !== 0;
  $("#recorded-l4-times-cards-holder").toggle(hasLevel4Times);
  document.getElementById("recorded-l4-times-cards").innerHTML = hasLevel4Times ? renderTimeCards(swimmerMapL4, profile, false).join("") : "No swims found";

  mergeLastSeasonTimes(swimmerNumber, allDataMap);
  renderTargetsTable({
    data: countyTimesData,
    label: "county",
    headId: "county-targets-head",
    bodyId: "county-targets-table",
    profile,
    achieved: countyTimesAchieved,
    bestTimes: swimmerMapL3Plus,
  });
  renderTargetsTable({
    data: regionalTimesData,
    label: "regional",
    headId: "regional-targets-head",
    bodyId: "regional-targets-table",
    profile: { ...profile, age: profile.regionalAge },
    achieved: regionalTimesAchieved,
    bestTimes: swimmerMapRegional,
  });
  renderAllData(allDataMap);
}

document.querySelectorAll(".target-year").forEach((el) => {
  el.textContent = TARGET_YEAR;
});
document.querySelectorAll(".regional-target-year").forEach((el) => {
  el.textContent = REGIONAL_TARGET_YEAR;
});

// Collapsible sections start as the user left them, and remember each change
document.querySelectorAll("details[data-section]").forEach((details) => {
  const section = details.dataset.section;
  details.open = !readStoredList(COLLAPSED_STORAGE_KEY).includes(section);
  details.addEventListener("toggle", () => {
    const collapsed = readStoredList(COLLAPSED_STORAGE_KEY).filter((name) => name !== section);
    if (!details.open) {
      collapsed.push(section);
    }
    localStorage.setItem(COLLAPSED_STORAGE_KEY, JSON.stringify(collapsed));
  });
});

// A ?swimmer=<ID> link selects that swimmer, unless the link asks for the summary with ?view=summary
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get("swimmer") && urlParams.get("view") !== "summary") {
  localStorage.setItem(SWIMMER_STORAGE_KEY, urlParams.get("swimmer"));
}
// The star next to the name adds or removes the swimmer as a favourite. A favourite in the list selects that swimmer.
document.getElementById("favourite-toggle").addEventListener("click", (event) => {
  const id = event.currentTarget.dataset.id;
  toggleFavourite(id);
  renderFavourites(getSwimmerProfile(id));
});
document.getElementById("favourites-list").addEventListener("click", (event) => {
  const chip = event.target.closest("[data-id]");
  if (chip) {
    selectSwimmer(chip.dataset.id);
  }
});

window.changeSwimmer = changeSwimmer;
loadData();
