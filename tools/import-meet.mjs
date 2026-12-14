#!/usr/bin/env node
/**
 * Imports a meet's results from swimmingresults.org into swimming-results-<year>.js.
 *
 * Usage:
 *   node tools/import-meet.mjs "<meet url>" [--name "Meet name"] [--date 2026-12-06] [--level 3] [--dry-run]
 *
 * The meet URL is the "showmeetsbyclub" page, e.g.
 *   https://www.swimmingresults.org/showmeetsbyclub/index.php?targetyear=2026&masters=0&pgm=1&meetcode=89712&targetclub=FLXTSFKT
 *
 * The meet name, date and level are read from the club's list of meets. Use --name, --date or --level to override them.
 * With --dry-run nothing is written; the event is printed instead.
 * Requires Node 18+ (uses the built-in fetch).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const BASE = "https://www.swimmingresults.org/showmeetsbyclub/index.php";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];
const STROKES = ["Freestyle", "Backstroke", "Breaststroke", "Butterfly", "Individual Medley"];

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      args.dryRun = true;
    } else if (["--name", "--date", "--level"].includes(arg)) {
      args[arg.slice(2)] = argv[++i];
      if (args[arg.slice(2)] === undefined) fail(`${arg} needs a value`);
    } else if (arg.startsWith("--")) {
      fail(`Unknown option ${arg}`);
    } else {
      args.url = arg;
    }
  }
  return args;
}

function decodeEntities(text) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

/** Returns each table row as { html, cells[] } with tags stripped from the cells. */
function parseRows(html) {
  return [...html.matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)].map(([, rowHtml]) => ({
    html: rowHtml,
    cells: [...rowHtml.matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map(([, cell]) => decodeEntities(cell.replace(/<[^>]+>/g, "")).trim()),
  }));
}

async function fetchHtml(url) {
  const response = await fetch(url);
  if (!response.ok) fail(`Request failed (${response.status}) for ${url}`);
  return response.text();
}

function ordinal(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  return `${n}${{ 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th"}`;
}

/** "06/12/26" -> "2026-12-06" */
function toIsoDate(ddmmyy) {
  const match = (ddmmyy ?? "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (!match) fail(`Couldn't read the meet date "${ddmmyy}". Pass --date YYYY-MM-DD.`);
  const year = match[3].length === 2 ? `20${match[3]}` : match[3];
  return `${year}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
}

/** "2026-12-06" -> "6th Dec" */
function formatDate(isoDate) {
  const [, month, day] = isoDate.split("-").map(Number);
  return `${ordinal(day)} ${MONTHS[month - 1]}`;
}

/** "Teamipswich Swimming - Christmas Bonanza 2026!!!" -> "Christmas Bonanza" */
function tidyMeetName(title, year) {
  const afterPrefix = title.includes(" - ") ? title.slice(title.lastIndexOf(" - ") + 3) : title;
  return afterPrefix
    .replace(/[!\s]+$/, "")
    .replace(new RegExp(`\\s*\\b${year}$`), "")
    .trim();
}

/** "1:06.57" -> "01:06.57" so minutes are zero padded like the existing data. */
function normaliseTime(time) {
  return time.trim().replace(/^(\d):(\d{2}\.\d+)$/, "0$1:$2");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.url) fail('Please pass the meet URL, e.g. node tools/import-meet.mjs "https://www.swimmingresults.org/showmeetsbyclub/index.php?..."');

  let params;
  try {
    params = new URL(args.url).searchParams;
  } catch {
    fail("That doesn't look like a valid URL");
  }
  const year = params.get("targetyear");
  const meetCode = params.get("meetcode");
  const club = params.get("targetclub");
  const masters = params.get("masters") ?? "0";
  if (!year || !meetCode || !club) fail("The URL needs targetyear, meetcode and targetclub parameters");

  // Results rows
  const resultsHtml = await fetchHtml(`${BASE}?targetyear=${year}&masters=${masters}&pgm=1&meetcode=${meetCode}&targetclub=${club}`);
  const rows = parseRows(resultsHtml)
    .map((row) => row.cells)
    .filter((cells) => cells.length === 9 && /^\d+$/.test(cells[0]))
    .map((cells) => [...cells.slice(0, 7), normaliseTime(cells[7]), cells[8]]);
  if (rows.length === 0) fail("No results found on that page");

  // Meet name, date and level come from the club's meet list
  const listHtml = await fetchHtml(`${BASE}?targetyear=${year}&masters=${masters}&targetclub=${club}`);
  const meetRow = parseRows(listHtml).find((row) => new RegExp(`meetcode=${meetCode}(?!\\d)`).test(row.html));
  if (!meetRow && !(args.name && args.date && args.level)) {
    fail("Couldn't find this meet in the club's meet list. Pass --name, --date and --level yourself.");
  }
  const [title, , , listDate, , , listLevel] = meetRow?.cells ?? [];
  if (args.date && !/^\d{4}-\d{2}-\d{2}$/.test(args.date)) fail(`--date must look like 2026-12-06, not "${args.date}"`);
  const isoDate = args.date ?? toIsoDate(listDate);
  const event = {
    eventName: args.name ?? tidyMeetName(title, year),
    date: formatDate(isoDate),
    isoDate,
    level: String(args.level ?? listLevel),
  };

  // Sanity checks so odd rows are visible rather than silently stored
  const warnings = [];
  for (const row of rows) {
    const stroke = row[5].replace(/^\d+ /, "");
    if (!STROKES.includes(stroke)) warnings.push(`Unexpected event name: ${row[5]} (${row[1]})`);
    if (!["Female", "Open/Male"].includes(row[3])) warnings.push(`Unexpected category: ${row[3]} (${row[1]})`);
  }

  const block =
    `      {\n        eventName: ${JSON.stringify(event.eventName)},\n        date: ${JSON.stringify(event.date)},\n        isoDate: ${JSON.stringify(event.isoDate)},\n        level: ${JSON.stringify(event.level)},\n` +
    `        results: [\n${rows.map((row) => `          [${row.map((cell) => JSON.stringify(cell)).join(", ")}],`).join("\n")}\n        ],\n      },\n`;

  console.log(`${event.eventName} | ${event.date} | level ${event.level} | ${rows.length} results`);
  warnings.forEach((warning) => console.warn(`Warning: ${warning}`));

  const file = fileURLToPath(new URL(`../swimming-results-${year}.js`, import.meta.url));
  const original = readFileSync(file, "utf8");
  const eol = original.includes("\r\n") ? "\r\n" : "\n";
  const text = original.replace(/\r\n/g, "\n");

  const alreadyThere = text.includes(`eventName: ${JSON.stringify(event.eventName)}`);
  if (alreadyThere) {
    const message = `"${event.eventName}" is already in ${file}. Use --name to import it under a different name.`;
    if (args.dryRun) console.warn(`Warning: ${message}`);
    else fail(message);
  }

  const knownIds = new Set([...text.matchAll(/\["(\d+)", "([^"]+)"/g)].map((match) => match[1]));
  const newSwimmers = [...new Map(rows.filter((row) => !knownIds.has(row[0])).map((row) => [row[0], row[1]]))];
  if (newSwimmers.length > 0) {
    console.log(`New swimmers: ${newSwimmers.map(([id, name]) => `${name} (${id})`).join(", ")}`);
  }

  if (args.dryRun) {
    console.log("\n--dry-run: nothing written. Event block:\n");
    console.log(block);
    return;
  }

  const ending = /\n {4}\],\n {2}\};\n\}\s*$/;
  if (!ending.test(text)) fail(`Couldn't find the end of the events list in ${file}`);
  const updated = text.replace(ending, (end) => `\n${block.replace(/\n$/, "")}${end}`);
  writeFileSync(file, eol === "\n" ? updated : updated.replace(/\n/g, eol), "utf8");
  console.log(`Added to ${file}`);
}

main().catch((error) => fail(error.message));
