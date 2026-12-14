#!/usr/bin/env node
/**
 * Parses a HY-TEK "Individual Meet Entries Report" into swimming-entries.js.
 *
 * Usage:
 *   node tools/import-entries.mjs <report.txt | -> [--alias "Name as in report=SwimmerID"] [--name "Meet name"] [--location "Venue"] [--dry-run] [--force]
 *
 * - Pass a text file containing the report (copied from the PDF), or "-" to read it from stdin.
 * - Swimmers are matched to IDs by name using the results files. A near match (e.g. "Ferne" for "Fearne") is used with a warning.
 *   Use --alias for anyone who can't be matched.
 * - Totals in the report footer (IEs and athletes) are checked against what was parsed. Use --force to write anyway.
 * - Re-importing the same meet (same name) replaces it, so you can re-run it when entries change.
 * - --name and --location override values from the report (handy for typos in the source).
 * Requires Node 18+. Run it inside WSL.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUTPUT = join(ROOT, "swimming-entries.js");
const MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const STROKES = { Free: "Freestyle", Back: "Backstroke", Breast: "Breaststroke", Fly: "Butterfly", IM: "Individual Medley" };

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { aliases: new Map(), dryRun: false, force: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") args.dryRun = true;
    else if (arg === "--force") args.force = true;
    else if (["--alias", "--name", "--location"].includes(arg)) {
      const value = argv[++i];
      if (value === undefined) fail(`${arg} needs a value`);
      if (arg === "--alias") {
        const [name, id] = value.split("=").map((part) => part.trim());
        if (!name || !/^\d+$/.test(id ?? "")) fail(`--alias must look like "Name=1234567", got "${value}"`);
        args.aliases.set(normaliseName(name), id);
      } else {
        args[arg.slice(2)] = value;
      }
    } else if (arg.startsWith("--")) fail(`Unknown option ${arg}`);
    else args.input = arg;
  }
  return args;
}

function normaliseName(name) {
  return name.toLowerCase().replace(/\s+/g, " ").trim();
}

function levenshtein(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = temp;
    }
  }
  return row[b.length];
}

/** "11-Dec-26" -> "2026-12-11" */
function parseShortDate(text) {
  const match = text.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{2})$/);
  const month = match && MONTHS[match[2][0].toUpperCase() + match[2].slice(1).toLowerCase()];
  if (!month) fail(`Couldn't read the date "${text}"`);
  return `20${match[3]}-${String(month).padStart(2, "0")}-${match[1].padStart(2, "0")}`;
}

/** "13/12/2026" -> "2026-12-13" */
function parseSlashDate(text) {
  const match = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) fail(`Couldn't read the date "${text}"`);
  return `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// ---------------------------------------------------------------- report parsing

const MEET_LINE = /^(.+?)\s+(\d{1,2}-[A-Za-z]{3}-\d{2})(?:\s+to\s+(\d{1,2}-[A-Za-z]{3}-\d{2}))?\s+\[Ageup:\s*(\d{1,2}\/\d{1,2}\/\d{4})\]\s+(SC|LC)\s+Meters/i;
const ENTRY_LINE = /^#\s*(\d+)([A-Z]*)\s+(Women|Men|Girls|Boys|Mixed|Open)\s+(.+?)\s+(\d+)\s+(Free|Back|Breast|Fly|IM)\s+(NT|[\d:.]+)([SLY]?)$/i;
const SWIMMER_LINE = /^(.+?)\s+\((\d+)\)(?:\s+[A-Z0-9]+)?$/;

function parseReport(text) {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.replace(/\f/g, "").trim())
    .filter(Boolean);

  const report = { meet: null, location: null, club: null, swimmers: [], totals: {}, unrecognised: [] };
  let current = null;
  let afterAthletes = false;

  for (const line of lines) {
    let match;
    if (/^Individual Meet Entries Report$/i.test(line) || /^TEAM MANAGER/i.test(line) || /^(WOMEN|MEN|MIXED|GIRLS|BOYS)$/i.test(line)) continue;

    if ((match = line.match(MEET_LINE))) {
      const meet = {
        meetName: match[1].trim(),
        startDate: parseShortDate(match[2]),
        endDate: parseShortDate(match[3] ?? match[2]),
        ageUpDate: parseSlashDate(match[4]),
        course: match[5].toUpperCase(),
      };
      if (report.meet && JSON.stringify(report.meet) !== JSON.stringify(meet)) fail("The meet details change part-way through the report");
      report.meet = meet;
    } else if ((match = line.match(/^Location:\s*(.+)$/i))) {
      report.location = match[1].trim();
    } else if ((match = line.match(/^(.+?)\s+\[([A-Z0-9]+)\]$/))) {
      report.club = { name: match[1].trim(), code: match[2] };
    } else if ((match = line.match(/^Female IE's:\s*(\d+)/i))) report.totals.female = Number(match[1]);
    else if ((match = line.match(/^Male IE's:\s*(\d+)/i))) report.totals.male = Number(match[1]);
    else if ((match = line.match(/^Total IE's:\s*(\d+)/i))) report.totals.entries = Number(match[1]);
    else if ((match = line.match(/^Total Athletes:\s*(\d+)?/i))) {
      if (match[1]) report.totals.athletes = Number(match[1]);
      else afterAthletes = true;
    } else if (afterAthletes && report.totals.athletes === undefined && /^\d+$/.test(line)) {
      report.totals.athletes = Number(line);
    } else if ((match = line.match(ENTRY_LINE))) {
      if (!current) fail(`Entry before any swimmer: "${line}"`);
      const [, number, code, group, ageGroup, distance, stroke, time, courseCode] = match;
      const strokeName = Object.keys(STROKES).find((key) => key.toLowerCase() === stroke.toLowerCase());
      current.events.push({
        eventNumber: number,
        ageGroupCode: code.toUpperCase(),
        ageGroup: ageGroup.trim(),
        event: `${distance} ${STROKES[strokeName]}`,
        entryTime: /^NT$/i.test(time) ? null : time,
        _group: group.toLowerCase(),
        _course: courseCode.toUpperCase(),
      });
    } else if ((match = line.match(SWIMMER_LINE))) {
      // The age in brackets is "age on the day" and isn't stored. The site works out age groups from year of birth.
      current = { name: match[1].trim(), events: [] };
      report.swimmers.push(current);
    } else {
      report.unrecognised.push(line);
    }
  }
  return report;
}

// ---------------------------------------------------------------- matching swimmers to IDs

/** Scans the results files (and the seed list in script.js) for name -> ID and year of birth. */
function loadKnownSwimmers() {
  const files = readdirSync(ROOT).filter((file) => /^swimming-(results-\d{4}|\d{4}-pbs)\.js$/.test(file) || file === "script.js");
  const known = new Map(); // normalised name -> { name, ids: Map(id -> count) }
  for (const file of files) {
    const text = readFileSync(join(ROOT, file), "utf8");
    for (const [, id, name] of text.matchAll(/\["(\d{5,})", "([^"]+)", "\d{1,2}", "(?:Female|Open\/Male)"/g)) {
      const key = normaliseName(name);
      const entry = known.get(key) ?? { name, ids: new Map() };
      entry.ids.set(id, (entry.ids.get(id) ?? 0) + 1);
      known.set(key, entry);
    }
  }
  return known;
}

function pickId(entry) {
  return [...entry.ids.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

function resolveSwimmer(name, known, aliases, warnings) {
  const key = normaliseName(name);
  if (aliases.has(key)) return { id: aliases.get(key) };

  const exact = known.get(key);
  if (exact) {
    if (exact.ids.size > 1) warnings.push(`${name} has more than one ID in the data (${[...exact.ids.keys()].join(", ")}). Using the most common one.`);
    return { id: pickId(exact) };
  }

  // Near match on first name with the same surname (e.g. "Ferne Hands" vs "Fearne Hands")
  const parts = key.split(" ");
  const surname = parts.at(-1);
  const first = parts.slice(0, -1).join(" ");
  const near = [...known.entries()].filter(([otherKey]) => {
    const otherParts = otherKey.split(" ");
    return otherParts.at(-1) === surname && levenshtein(first, otherParts.slice(0, -1).join(" ")) <= 2;
  });
  if (near.length === 1) {
    const [, entry] = near[0];
    warnings.push(`Matched "${name}" to "${entry.name}" (${pickId(entry)}) by similar name. Check this is right, or pass --alias.`);
    return { id: pickId(entry) };
  }
  return null;
}

// ---------------------------------------------------------------- output

const q = (value) => JSON.stringify(value);

function renderMeet(meet) {
  const lines = [
    "      {",
    `        id: ${q(meet.id)},`,
    `        meetName: ${q(meet.meetName)},`,
    `        location: ${q(meet.location)},`,
    `        startDate: ${q(meet.startDate)},`,
    `        endDate: ${q(meet.endDate)},`,
    `        ageUpDate: ${q(meet.ageUpDate)},`,
    `        course: ${q(meet.course)},`,
    "        swimmers: [",
  ];
  for (const swimmer of meet.swimmers) {
    lines.push("          {", `            swimmerId: ${q(swimmer.swimmerId)},`, `            name: ${q(swimmer.name)},`, "            events: [");
    for (const event of swimmer.events) {
      lines.push(
        `              { eventNumber: ${q(event.eventNumber)}, ageGroupCode: ${q(event.ageGroupCode)}, ageGroup: ${q(event.ageGroup)}, event: ${q(event.event)}, entryTime: ${q(event.entryTime)} },`,
      );
    }
    lines.push("            ],", "          },");
  }
  lines.push("        ],", "      },");
  return lines.join("\n");
}

function renderFile(meets) {
  return `export function getEntries() {\n  return {\n    meets: [\n${meets.map(renderMeet).join("\n")}\n    ],\n  };\n}\n`;
}

async function loadExistingMeets() {
  if (!existsSync(OUTPUT)) return [];
  // Import the file's text as an ES module via a data URL. A plain import() would treat the .js file as CommonJS here.
  const source = Buffer.from(readFileSync(OUTPUT, "utf8")).toString("base64");
  const module = await import(`data:text/javascript;base64,${source}`);
  return module.getEntries().meets;
}

// ---------------------------------------------------------------- main

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.input) fail('Please pass the report text file (or "-" for stdin), e.g. node tools/import-entries.mjs entries.txt');
  const text = args.input === "-" ? readFileSync(0, "utf8") : readFileSync(args.input, "utf8");

  const report = parseReport(text);
  if (!report.meet) fail("Couldn't find the meet line (name, dates, [Ageup: ...], SC/LC Meters) in the report");
  if (report.swimmers.length === 0) fail("No swimmers found in the report");

  const warnings = [];
  const errors = [];
  report.unrecognised.forEach((line) => warnings.push(`Ignored line: "${line}"`));

  // Check the parsed numbers against the report's own footer
  const allEvents = report.swimmers.flatMap((swimmer) => swimmer.events);
  const counted = {
    female: allEvents.filter((event) => ["women", "girls"].includes(event._group)).length,
    male: allEvents.filter((event) => ["men", "boys"].includes(event._group)).length,
    entries: allEvents.length,
    athletes: report.swimmers.length,
  };
  for (const [key, label] of [["female", "Female IEs"], ["male", "Male IEs"], ["entries", "Total IEs"], ["athletes", "Total athletes"]]) {
    if (report.totals[key] === undefined) warnings.push(`The report has no "${label}" total to check against`);
    else if (report.totals[key] !== counted[key]) errors.push(`${label}: report says ${report.totals[key]} but I parsed ${counted[key]}`);
  }
  if (report.swimmers.some((swimmer) => swimmer.events.length === 0)) warnings.push("Some swimmers have no events");

  // Match swimmers to IDs
  const known = loadKnownSwimmers();
  const swimmers = [];
  for (const swimmer of report.swimmers) {
    const match = resolveSwimmer(swimmer.name, known, args.aliases, warnings);
    if (!match) {
      errors.push(`No swimmer ID found for "${swimmer.name}". Add --alias "${swimmer.name}=<ID>"`);
      continue;
    }
    swimmers.push({
      swimmerId: match.id,
      name: swimmer.name,
      events: swimmer.events.map(({ eventNumber, ageGroupCode, ageGroup, event, entryTime }) => ({ eventNumber, ageGroupCode, ageGroup, event, entryTime })),
    });
  }

  const meetName = args.name ?? report.meet.meetName;
  const meet = {
    id: slugify(meetName),
    meetName,
    location: args.location ?? report.location ?? "",
    startDate: report.meet.startDate,
    endDate: report.meet.endDate,
    ageUpDate: report.meet.ageUpDate,
    course: report.meet.course,
    swimmers,
  };

  console.log(`${meet.meetName} | ${meet.startDate} to ${meet.endDate} | ${meet.course} | ${meet.location}`);
  console.log(`${counted.athletes} swimmers, ${counted.entries} entries (${counted.female} female, ${counted.male} male)`);
  warnings.forEach((warning) => console.warn(`Warning: ${warning}`));
  errors.forEach((error) => console.error(`Error: ${error}`));
  if (errors.length > 0 && !(args.force && errors.every((error) => !error.startsWith("No swimmer ID")))) {
    fail(errors.some((error) => error.startsWith("No swimmer ID")) ? "Fix the missing swimmer IDs above" : "Totals don't match. Check the pasted report, or use --force to write anyway");
  }

  const existing = await loadExistingMeets();
  const replacing = existing.some((other) => other.id === meet.id);
  const meets = replacing ? existing.map((other) => (other.id === meet.id ? meet : other)) : [...existing, meet];
  console.log(replacing ? `Replacing the existing "${meet.meetName}"` : `Adding "${meet.meetName}"`);

  if (args.dryRun) {
    console.log("\n--dry-run: nothing written.");
    return;
  }
  writeFileSync(OUTPUT, renderFile(meets), "utf8");
  console.log(`Wrote ${OUTPUT}`);
}

main().catch((error) => fail(error.stack ?? error.message));
