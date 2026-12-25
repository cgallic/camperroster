/**
 * Roster spreadsheet import: turns last year's spreadsheet (CampMinder,
 * UltraCamp, CampBrain, Google Forms or a hand-made sheet) into the households
 * the database stores — families, parents/guardians and campers.
 *
 * Pure: no file, network or database access, so the column guessing and row
 * checks can be tested and reused by both the browser and the API route.
 *   1. parseCsv / the XLSX reader produce a grid of cells.
 *   2. guessMapping picks which column holds which detail.
 *   3. buildRows reads each line into a camper + guardians + address, with the
 *      problems that would stop it importing and the warnings that won't.
 *   4. groupHouseholds folds siblings and shared parents into one household.
 */

export type ImportFieldKey =
  | "camper_first_name"
  | "camper_last_name"
  | "camper_full_name"
  | "preferred_name"
  | "birth_date"
  | "gender"
  | "grade"
  | "guardian_first_name"
  | "guardian_last_name"
  | "guardian_full_name"
  | "guardian_email"
  | "guardian_phone"
  | "guardian2_first_name"
  | "guardian2_last_name"
  | "guardian2_full_name"
  | "guardian2_email"
  | "guardian2_phone"
  | "address_line1"
  | "address_line2"
  | "city"
  | "state"
  | "zip"
  | "allergies"
  | "medications"
  | "medical_conditions"
  | "dietary";

export type ImportField = { key: ImportFieldKey; label: string; group: "Camper" | "Parent or guardian" | "Second parent or guardian" | "Home address" | "Health" };

export const IMPORT_FIELDS: readonly ImportField[] = [
  { key: "camper_first_name", label: "Camper first name", group: "Camper" },
  { key: "camper_last_name", label: "Camper last name", group: "Camper" },
  { key: "camper_full_name", label: "Camper full name (one column)", group: "Camper" },
  { key: "preferred_name", label: "Camper nickname", group: "Camper" },
  { key: "birth_date", label: "Birth date", group: "Camper" },
  { key: "gender", label: "Gender", group: "Camper" },
  { key: "grade", label: "Grade", group: "Camper" },
  { key: "guardian_first_name", label: "Parent first name", group: "Parent or guardian" },
  { key: "guardian_last_name", label: "Parent last name", group: "Parent or guardian" },
  { key: "guardian_full_name", label: "Parent full name (one column)", group: "Parent or guardian" },
  { key: "guardian_email", label: "Parent email", group: "Parent or guardian" },
  { key: "guardian_phone", label: "Parent phone", group: "Parent or guardian" },
  { key: "guardian2_first_name", label: "Second parent first name", group: "Second parent or guardian" },
  { key: "guardian2_last_name", label: "Second parent last name", group: "Second parent or guardian" },
  { key: "guardian2_full_name", label: "Second parent full name (one column)", group: "Second parent or guardian" },
  { key: "guardian2_email", label: "Second parent email", group: "Second parent or guardian" },
  { key: "guardian2_phone", label: "Second parent phone", group: "Second parent or guardian" },
  { key: "address_line1", label: "Street address", group: "Home address" },
  { key: "address_line2", label: "Apartment or unit", group: "Home address" },
  { key: "city", label: "City", group: "Home address" },
  { key: "state", label: "State", group: "Home address" },
  { key: "zip", label: "ZIP code", group: "Home address" },
  { key: "allergies", label: "Allergies", group: "Health" },
  { key: "medications", label: "Medications", group: "Health" },
  { key: "medical_conditions", label: "Medical conditions", group: "Health" },
  { key: "dietary", label: "Dietary needs", group: "Health" },
];

const FIELD_KEYS = new Set<string>(IMPORT_FIELDS.map((f) => f.key));
export function isImportFieldKey(value: unknown): value is ImportFieldKey {
  return typeof value === "string" && FIELD_KEYS.has(value);
}

export const IMPORT_LIMITS = { maxBytes: 4 * 1024 * 1024, maxRows: 3000, householdsPerChunk: 150 } as const;

export type Cell = string | number | boolean | Date | null | undefined;

// ---------------------------------------------------------------------------
// CSV

/** RFC 4180 CSV (or tab-separated) into rows of strings. Handles quotes, "" escapes, CRLF and a BOM. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const delimiter = (firstLine.match(/\t/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? "\t" : (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false;
      } else cell += ch;
      continue;
    }
    if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) { row.push(cell); rows.push(row); }
  return rows;
}

// ---------------------------------------------------------------------------
// Header row and column guessing

export function cellText(value: Cell): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
  return String(value).replace(/\s+/g, " ").trim();
}

function isBlankRow(row: readonly Cell[]): boolean {
  return row.every((c) => cellText(c) === "");
}

/**
 * Index of the header row: the first of the opening rows that names at least
 * two known details. Exports often start with a title line or a blank row.
 */
export function findHeaderRow(grid: readonly (readonly Cell[])[]): number {
  for (let i = 0; i < Math.min(grid.length, 10); i += 1) {
    const guessed = Object.values(guessMapping(grid[i].map(cellText))).filter(Boolean).length;
    if (guessed >= 2) return i;
  }
  return grid.findIndex((row) => !isBlankRow(row));
}

function words(header: string): string[] {
  return header
    .toLowerCase()
    .replace(/e-mail/g, "email")
    .replace(/([a-z])([0-9])/g, "$1 $2")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

const GUARDIAN_WORDS = ["parent", "guardian", "mother", "mom", "father", "dad", "household", "primary", "contact", "adult", "p1", "p2"];
const SECOND_WORDS = ["second", "secondary", "2", "two", "other", "father", "dad", "partner", "p2", "alternate"];
const CAMPER_WORDS = ["camper", "child", "children", "student", "participant", "kid", "youth", "attendee", "player", "scout"];

type Kind = "first" | "last" | "full" | "email" | "phone" | "preferred" | "birth" | "gender" | "grade" | "address1" | "address2" | "city" | "state" | "zip" | "allergies" | "medications" | "conditions" | "dietary";

function kindOf(w: string[], joined: string): Kind | null {
  const has = (...xs: string[]) => xs.some((x) => w.includes(x));
  if (has("email")) return "email";
  if (has("phone", "cell", "mobile", "tel", "telephone")) return "phone";
  if (has("dob", "birthday", "birthdate") || (has("birth") && !has("place", "city", "country"))) return "birth";
  if (has("gender", "sex")) return "gender";
  if (has("grade")) return "grade";
  if (has("allergy", "allergies", "allergic")) return "allergies";
  if (has("medication", "medications", "meds", "medicine", "medicines", "prescriptions")) return "medications";
  if (has("diet", "dietary", "food")) return "dietary";
  if (has("medical", "condition", "conditions", "health")) return "conditions";
  if (has("zip", "zipcode", "postal", "postcode")) return "zip";
  if (has("state", "province")) return "state";
  if (has("city", "town")) return "city";
  if (has("apt", "apartment", "unit", "suite") || /address (line )?2|street 2/.test(joined)) return "address2";
  if (has("address", "street")) return "address1";
  if (has("nickname", "preferred") || joined.includes("goes by")) return "preferred";
  if (has("first", "fname", "given", "firstname")) return "first";
  if (has("last", "lname", "surname", "lastname") || joined.includes("family name")) return "last";
  if (has("name")) return "full";
  return null;
}

/**
 * Guesses which detail each column holds from its header text, e.g.
 * "Child's First Name" -> camper_first_name, "Mother Email" -> guardian_email,
 * "Parent 2 Cell" -> guardian2_phone. Each detail is given to one column only
 * (the first that fits); columns it can't place, or emergency contacts and
 * doctors, map to "" and are left out.
 */
export function guessMapping(headers: readonly string[]): Record<number, ImportFieldKey | ""> {
  const mapping: Record<number, ImportFieldKey | ""> = {};
  const taken = new Set<ImportFieldKey>();
  headers.forEach((header, index) => {
    mapping[index] = "";
    const w = words(header);
    const joined = w.join(" ");
    if (w.length === 0) return;
    if (w.some((x) => ["emergency", "doctor", "physician", "pediatrician", "dentist", "insurance", "pickup", "pick", "school", "church", "shirt", "employer", "work"].includes(x))) return;
    const kind = kindOf(w, joined);
    if (!kind) return;
    const isSecond = w.some((x) => SECOND_WORDS.includes(x)) && (w.some((x) => GUARDIAN_WORDS.includes(x)) || ["email", "phone"].includes(kind));
    const isGuardian = w.some((x) => GUARDIAN_WORDS.includes(x)) && !w.some((x) => CAMPER_WORDS.includes(x));
    const g = isSecond ? "guardian2" : "guardian";
    let field: ImportFieldKey | null = null;
    switch (kind) {
      case "email": field = `${g}_email` as ImportFieldKey; break;
      case "phone": field = `${g}_phone` as ImportFieldKey; break;
      case "first": field = isGuardian || isSecond ? (`${g}_first_name` as ImportFieldKey) : "camper_first_name"; break;
      case "last": field = isGuardian || isSecond ? (`${g}_last_name` as ImportFieldKey) : "camper_last_name"; break;
      case "full": field = isGuardian || isSecond ? (`${g}_full_name` as ImportFieldKey) : "camper_full_name"; break;
      case "preferred": field = isGuardian ? null : "preferred_name"; break;
      case "birth": field = isGuardian ? null : "birth_date"; break;
      case "gender": field = isGuardian ? null : "gender"; break;
      case "grade": field = "grade"; break;
      case "address1": field = "address_line1"; break;
      case "address2": field = "address_line2"; break;
      case "city": field = "city"; break;
      case "state": field = "state"; break;
      case "zip": field = "zip"; break;
      case "allergies": field = "allergies"; break;
      case "medications": field = "medications"; break;
      case "conditions": field = "medical_conditions"; break;
      case "dietary": field = "dietary"; break;
    }
    if (field && !taken.has(field)) {
      mapping[index] = field;
      taken.add(field);
    }
  });
  return mapping;
}

// ---------------------------------------------------------------------------
// Value parsing

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function isoDate(y: number, m: number, d: number): string | null {
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date.toISOString().slice(0, 10);
}

/**
 * A birth date in any of the shapes spreadsheets hold: a real date cell, an
 * Excel serial number, 2014-05-03, 5/3/2014, 5/3/14, May 3, 2014 or 3 May 2014.
 * Slashed dates read month first (US). Returns YYYY-MM-DD or null.
 */
export function parseDate(value: Cell, today = new Date()): string | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : isoDate(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate());
  }
  if (typeof value === "number" && value > 1000 && value < 80000) {
    const ms = Math.round((value - 25569) * 86400000);
    const d = new Date(ms);
    return isoDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  const s = cellText(value).toLowerCase();
  if (!s) return null;
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  if (m) return isoDate(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})\b/.exec(s);
  if (m) {
    let y = +m[3];
    if (m[3].length === 2) y += y <= today.getUTCFullYear() % 100 ? 2000 : 1900;
    return isoDate(y, +m[1], +m[2]);
  }
  m = /^([a-z]{3})[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})$/.exec(s);
  if (m && MONTHS.includes(m[1])) return isoDate(+m[3], MONTHS.indexOf(m[1]) + 1, +m[2]);
  m = /^(\d{1,2}) ([a-z]{3})[a-z]*\.?,? (\d{4})$/.exec(s);
  if (m && MONTHS.includes(m[2])) return isoDate(+m[3], MONTHS.indexOf(m[2]) + 1, +m[1]);
  if (/^\d{5}(\.\d+)?$/.test(s)) return parseDate(Number(s), today);
  return null;
}

/** "M", "Male", "Boy" -> male; "F", "Female", "Girl" -> female; anything else -> "". Cabins match on these. */
export function parseGender(value: Cell): "male" | "female" | "" {
  const s = cellText(value).toLowerCase();
  if (["m", "male", "boy", "b", "man", "masculine"].includes(s)) return "male";
  if (["f", "female", "girl", "g", "woman", "feminine"].includes(s)) return "female";
  return "";
}

/** "5", "5th", "5th grade", "Rising 5th", "Grade 5" -> 5; "K", "Kindergarten", "Pre-K" -> 0. */
export function parseGrade(value: Cell): number | null {
  const s = cellText(value).toLowerCase();
  if (!s) return null;
  if (/^(k|kg|kinder|kindergarten|pre-?k|prek|tk)\b/.test(s)) return 0;
  const m = /(\d{1,2})/.exec(s);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 0 && n <= 12 ? n : null;
}

/**
 * The grade a child is in this school year, from their birth date: children
 * who are 5 on September 1 are in kindergarten. A fallback for sheets with no
 * grade column; the import flags every camper whose grade was worked out this way.
 */
export function estimateGrade(birthDate: string, today = new Date()): number {
  const schoolYearStart = today.getUTCMonth() >= 6 ? today.getUTCFullYear() : today.getUTCFullYear() - 1;
  const [y, m, d] = birthDate.split("-").map(Number);
  let age = schoolYearStart - y;
  if (m > 9 || (m === 9 && d > 1)) age -= 1;
  return Math.min(12, Math.max(0, age - 5));
}

export function parseEmail(value: Cell): string {
  const s = cellText(value).toLowerCase().replace(/^mailto:/, "");
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : "";
}

/** ZIP codes stored as numbers lose their leading zero (07054 -> 7054); put it back. */
export function parseZip(value: Cell): string {
  const s = cellText(value);
  if (typeof value === "number" && /^\d{3,4}$/.test(s)) return s.padStart(5, "0");
  return s;
}

function cleanName(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** "Lee, Ava" -> Ava / Lee; "Ava Marie Lee" -> Ava Marie / Lee; "Ava" -> Ava / "". */
export function splitFullName(value: Cell): { first: string; last: string } {
  const s = cleanName(cellText(value));
  if (!s) return { first: "", last: "" };
  if (s.includes(",")) {
    const [last, first] = s.split(",", 2).map(cleanName);
    return { first, last };
  }
  const parts = s.split(" ");
  if (parts.length === 1) return { first: s, last: "" };
  return { first: parts.slice(0, -1).join(" "), last: parts[parts.length - 1] };
}

// ---------------------------------------------------------------------------
// Rows

export type ImportGuardian = { first_name: string; last_name: string; email: string; phone: string };
export type ImportAddress = { address_line1: string; address_line2: string; city: string; state: string; zip: string };
export type ImportHealth = { allergies: string; medications: string; medical_conditions: string; dietary: string };
export type ImportCamper = { first_name: string; last_name: string; preferred_name: string; birth_date: string; gender: string; grade: number };

export type ImportRow = {
  /** Spreadsheet row number as the director sees it (1-based, header included). */
  line: number;
  camper: ImportCamper;
  guardians: ImportGuardian[];
  address: ImportAddress;
  health: ImportHealth;
  /** Reasons this row will not import. */
  problems: string[];
  /** Imports, but worth a look. */
  warnings: string[];
};

export type ImportHousehold = {
  lines: number[];
  guardians: ImportGuardian[];
  address: ImportAddress;
  campers: (ImportCamper & { health: ImportHealth; line: number })[];
};

function pick(row: readonly Cell[], mapping: Record<number, ImportFieldKey | "">, key: ImportFieldKey): Cell {
  for (const [index, field] of Object.entries(mapping)) {
    if (field === key) return row[Number(index)];
  }
  return undefined;
}

function guardianFrom(row: readonly Cell[], mapping: Record<number, ImportFieldKey | "">, prefix: "guardian" | "guardian2"): ImportGuardian {
  const full = splitFullName(pick(row, mapping, `${prefix}_full_name` as ImportFieldKey));
  return {
    first_name: cleanName(cellText(pick(row, mapping, `${prefix}_first_name` as ImportFieldKey))) || full.first,
    last_name: cleanName(cellText(pick(row, mapping, `${prefix}_last_name` as ImportFieldKey))) || full.last,
    email: parseEmail(pick(row, mapping, `${prefix}_email` as ImportFieldKey)),
    phone: cellText(pick(row, mapping, `${prefix}_phone` as ImportFieldKey)),
  };
}

function hasGuardian(g: ImportGuardian): boolean {
  return Boolean(g.email || g.first_name || g.last_name);
}

export function camperKey(c: Pick<ImportCamper, "first_name" | "last_name" | "birth_date">): string {
  return `${c.first_name.toLowerCase()}|${c.last_name.toLowerCase()}|${c.birth_date}`;
}

/** What the mapping still needs before rows can be read at all. */
export function missingRequiredFields(mapping: Record<number, ImportFieldKey | "">): string[] {
  const used = new Set(Object.values(mapping));
  const missing: string[] = [];
  if (!used.has("camper_full_name") && !(used.has("camper_first_name") && used.has("camper_last_name"))) missing.push("camper name");
  if (!used.has("birth_date")) missing.push("birth date");
  if (!used.has("gender")) missing.push("gender");
  if (![...used].some((f) => typeof f === "string" && f.startsWith("guardian_"))) missing.push("a parent name or email");
  return missing;
}

/**
 * Reads every data row (those after the header) into an ImportRow. Blank rows
 * are skipped. Rows missing what a camper record needs carry `problems` and
 * won't import; the rest do.
 */
export function buildRows(grid: readonly (readonly Cell[])[], headerRow: number, mapping: Record<number, ImportFieldKey | "">, today = new Date()): ImportRow[] {
  const rows: ImportRow[] = [];
  const seen = new Map<string, number>();
  for (let i = headerRow + 1; i < grid.length; i += 1) {
    const raw = grid[i];
    if (!raw || isBlankRow(raw)) continue;
    const problems: string[] = [];
    const warnings: string[] = [];

    const full = splitFullName(pick(raw, mapping, "camper_full_name"));
    const g1 = guardianFrom(raw, mapping, "guardian");
    const g2 = guardianFrom(raw, mapping, "guardian2");
    const first = cleanName(cellText(pick(raw, mapping, "camper_first_name"))) || full.first;
    const last = cleanName(cellText(pick(raw, mapping, "camper_last_name"))) || full.last || g1.last_name;

    const birthCell = pick(raw, mapping, "birth_date");
    const birth = parseDate(birthCell, today);
    const gender = parseGender(pick(raw, mapping, "gender"));
    const gradeCell = pick(raw, mapping, "grade");
    let grade = parseGrade(gradeCell);

    if (!first) problems.push("No camper first name");
    if (!last) problems.push("No camper last name");
    if (!birth) problems.push(cellText(birthCell) ? `Birth date "${cellText(birthCell)}" isn't a date` : "No birth date");
    else if (birth > today.toISOString().slice(0, 10) || Number(birth.slice(0, 4)) < today.getUTCFullYear() - 30) problems.push(`Birth date ${birth} looks wrong`);
    if (!gender) problems.push(cellText(pick(raw, mapping, "gender")) ? `Gender "${cellText(pick(raw, mapping, "gender"))}" isn't male or female` : "No gender");
    if (!hasGuardian(g1) && !hasGuardian(g2)) problems.push("No parent name or email");

    if (grade === null) {
      if (birth && problems.length === 0) {
        grade = estimateGrade(birth, today);
        warnings.push(cellText(gradeCell) ? `Grade "${cellText(gradeCell)}" unclear; set to ${grade} from birth date` : `No grade; set to ${grade} from birth date`);
      } else grade = 0;
    }
    const email1 = cellText(pick(raw, mapping, "guardian_email"));
    if (email1 && !g1.email) warnings.push(`Parent email "${email1}" isn't valid and was left off`);
    const email2 = cellText(pick(raw, mapping, "guardian2_email"));
    if (email2 && !g2.email) warnings.push(`Second parent email "${email2}" isn't valid and was left off`);
    if (hasGuardian(g1) && !g1.email && !g1.phone) warnings.push("Parent has no email or phone");

    const camper: ImportCamper = {
      first_name: first,
      last_name: last,
      preferred_name: cleanName(cellText(pick(raw, mapping, "preferred_name"))),
      birth_date: birth ?? "",
      gender,
      grade,
    };

    if (problems.length === 0) {
      const key = camperKey(camper);
      const earlier = seen.get(key);
      if (earlier) problems.push(`Same camper as row ${earlier}`);
      else seen.set(key, i + 1);
    }

    const guardians = [g1, g2].filter(hasGuardian);
    if (guardians.length === 2 && guardians[0].email && guardians[0].email === guardians[1].email) guardians.pop();
    for (const g of guardians) if (!g.last_name) g.last_name = last;

    rows.push({
      line: i + 1,
      camper,
      guardians,
      address: {
        address_line1: cellText(pick(raw, mapping, "address_line1")),
        address_line2: cellText(pick(raw, mapping, "address_line2")),
        city: cellText(pick(raw, mapping, "city")),
        state: cellText(pick(raw, mapping, "state")),
        zip: parseZip(pick(raw, mapping, "zip")),
      },
      health: {
        allergies: cellText(pick(raw, mapping, "allergies")),
        medications: cellText(pick(raw, mapping, "medications")),
        medical_conditions: cellText(pick(raw, mapping, "medical_conditions")),
        dietary: cellText(pick(raw, mapping, "dietary")),
      },
      problems,
      warnings,
    });
  }
  return rows;
}

const NONE_ANSWERS = /^(none|no|n\/a|na|nka|nkda|-|nothing|not applicable)\.?$/i;
/** "None", "N/A", "NKA" mean nothing to record. */
export function meaningful(value: string): string {
  return NONE_ANSWERS.test(value.trim()) ? "" : value.trim();
}

function householdKey(row: ImportRow): string {
  const email = row.guardians.find((g) => g.email)?.email;
  if (email) return `e:${email}`;
  const g = row.guardians[0];
  const phone = row.guardians.find((x) => x.phone)?.phone.replace(/\D/g, "");
  if (g && phone) return `p:${g.last_name.toLowerCase()}|${phone}`;
  if (g && row.address.address_line1) return `a:${g.first_name.toLowerCase()}|${g.last_name.toLowerCase()}|${row.address.address_line1.toLowerCase()}`;
  return `r:${row.line}`;
}

/**
 * Groups importable rows into households: siblings listed on separate rows
 * with the same parent email (or same parent name and phone) become one
 * family with one set of parents.
 */
export function groupHouseholds(rows: readonly ImportRow[]): ImportHousehold[] {
  const byKey = new Map<string, ImportHousehold>();
  for (const row of rows) {
    if (row.problems.length > 0) continue;
    const key = householdKey(row);
    let h = byKey.get(key);
    if (!h) {
      h = { lines: [], guardians: [], address: { ...row.address }, campers: [] };
      byKey.set(key, h);
    }
    h.lines.push(row.line);
    for (const g of row.guardians) {
      const same = h.guardians.find((x) => (g.email && x.email === g.email) || (!g.email && x.first_name.toLowerCase() === g.first_name.toLowerCase() && x.last_name.toLowerCase() === g.last_name.toLowerCase()));
      if (!same) h.guardians.push({ ...g });
      else {
        same.phone ||= g.phone;
        same.email ||= g.email;
      }
    }
    for (const k of Object.keys(h.address) as (keyof ImportAddress)[]) h.address[k] ||= row.address[k];
    h.campers.push({
      ...row.camper,
      line: row.line,
      health: {
        allergies: meaningful(row.health.allergies),
        medications: meaningful(row.health.medications),
        medical_conditions: meaningful(row.health.medical_conditions),
        dietary: meaningful(row.health.dietary),
      },
    });
  }
  return [...byKey.values()];
}

// ---------------------------------------------------------------------------
// Server-side check of what the browser sends

const MAX = { name: 100, email: 254, phone: 40, address: 200, health: 2000 };

function str(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const s = value.trim();
  return s.length <= max ? s : null;
}

/**
 * Re-checks households posted to the import API. The browser built them with
 * groupHouseholds, but the server trusts nothing: every field is a bounded
 * string, every camper has a name, real birth date, gender and grade.
 * Returns the cleaned households or an error message.
 */
export function validateHouseholds(input: unknown, today = new Date()): { households: ImportHousehold[]; error?: never } | { households?: never; error: string } {
  if (!Array.isArray(input) || input.length === 0) return { error: "No households to import." };
  if (input.length > IMPORT_LIMITS.householdsPerChunk) return { error: `Send at most ${IMPORT_LIMITS.householdsPerChunk} households at a time.` };
  const out: ImportHousehold[] = [];
  const todayIso = today.toISOString().slice(0, 10);
  for (const [index, h] of input.entries()) {
    const at = `Household ${index + 1}`;
    if (!h || typeof h !== "object") return { error: `${at} is not valid.` };
    const raw = h as Record<string, unknown>;
    if (!Array.isArray(raw.guardians) || raw.guardians.length < 1 || raw.guardians.length > 4) return { error: `${at} needs 1 to 4 parents.` };
    if (!Array.isArray(raw.campers) || raw.campers.length < 1 || raw.campers.length > 15) return { error: `${at} needs 1 to 15 campers.` };
    const guardians: ImportGuardian[] = [];
    for (const g of raw.guardians as Record<string, unknown>[]) {
      const first = str(g?.first_name, MAX.name), last = str(g?.last_name, MAX.name), email = str(g?.email, MAX.email), phone = str(g?.phone, MAX.phone);
      if (first === null || last === null || email === null || phone === null) return { error: `${at} has a parent field that isn't valid.` };
      if (email && !parseEmail(email)) return { error: `${at} has an email that isn't valid.` };
      if (!first && !last && !email) return { error: `${at} has a parent with no name or email.` };
      guardians.push({ first_name: first, last_name: last, email: email.toLowerCase(), phone });
    }
    const a = (raw.address ?? {}) as Record<string, unknown>;
    const address: ImportAddress = { address_line1: "", address_line2: "", city: "", state: "", zip: "" };
    for (const k of Object.keys(address) as (keyof ImportAddress)[]) {
      const v = a[k] === undefined ? "" : str(a[k], MAX.address);
      if (v === null) return { error: `${at} has an address that isn't valid.` };
      address[k] = v;
    }
    const campers: ImportHousehold["campers"] = [];
    for (const c of raw.campers as Record<string, unknown>[]) {
      const first = str(c?.first_name, MAX.name), last = str(c?.last_name, MAX.name), preferred = c?.preferred_name === undefined ? "" : str(c?.preferred_name, MAX.name);
      const birth = typeof c?.birth_date === "string" ? parseDate(c.birth_date, today) : null;
      const gender = c?.gender === "male" || c?.gender === "female" ? c.gender : null;
      const grade = typeof c?.grade === "number" && Number.isInteger(c.grade) && c.grade >= 0 && c.grade <= 12 ? c.grade : null;
      if (!first || !last || preferred === null) return { error: `${at} has a camper without a name.` };
      if (!birth || birth > todayIso) return { error: `${at} has a camper without a real birth date.` };
      if (!gender || grade === null) return { error: `${at} has a camper without a gender or grade.` };
      const hRaw = (c.health ?? {}) as Record<string, unknown>;
      const health: ImportHealth = { allergies: "", medications: "", medical_conditions: "", dietary: "" };
      for (const k of Object.keys(health) as (keyof ImportHealth)[]) {
        const v = hRaw[k] === undefined ? "" : str(hRaw[k], MAX.health);
        if (v === null) return { error: `${at} has health notes that are too long.` };
        health[k] = v;
      }
      campers.push({ first_name: first, last_name: last, preferred_name: preferred, birth_date: birth, gender, grade, health, line: typeof c.line === "number" ? c.line : 0 });
    }
    out.push({ lines: Array.isArray(raw.lines) ? raw.lines.filter((n): n is number => typeof n === "number").slice(0, 15) : [], guardians, address, campers });
  }
  return { households: out };
}

export function chunkHouseholds<T>(households: readonly T[], size: number = IMPORT_LIMITS.householdsPerChunk): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < households.length; i += size) chunks.push(households.slice(i, i + size));
  return chunks;
}
