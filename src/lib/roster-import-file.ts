import ExcelJS from "exceljs";
import { parseCsv, type Cell } from "./roster-import.ts";

/**
 * Reads an uploaded roster file into a grid of cells for the import page.
 * CSV/TSV go through parseCsv; .xlsx through ExcelJS, one sheet at a time.
 * Dates come back as YYYY-MM-DD strings and numbers stay numbers, so the
 * browser can still tell an Excel ZIP (7054) from text ("07054").
 */
export type RosterFileGrid = { sheets: string[]; sheet: number; grid: Cell[][] };

const MAX_COLUMNS = 80;

function plainCell(value: ExcelJS.CellValue): Cell {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "object") {
    const v = value as unknown as Record<string, unknown>;
    if (Array.isArray(v.richText)) return (v.richText as { text: string }[]).map((r) => r.text).join("");
    if ("result" in v) return plainCell(v.result as ExcelJS.CellValue);
    if (typeof v.text === "string") return v.text;
    if (v.text && typeof v.text === "object") return plainCell(v.text as ExcelJS.CellValue);
    if ("error" in v) return null;
  }
  return String(value);
}

export async function readRosterFile(name: string, bytes: ArrayBuffer, sheetIndex = 0, maxRows = 3001): Promise<RosterFileGrid> {
  const lower = name.toLowerCase();
  if (lower.endsWith(".xls")) {
    throw new Error("Old .xls files can't be read. In Excel choose File > Save As > Excel Workbook (.xlsx) or CSV, then upload that.");
  }
  if (lower.endsWith(".xlsx") || lower.endsWith(".xlsm")) {
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(bytes);
    } catch {
      throw new Error("This file couldn't be opened as an Excel workbook. Try saving it again as .xlsx or CSV.");
    }
    const sheets = workbook.worksheets.filter((ws) => ws.state !== "hidden" && ws.state !== "veryHidden");
    if (sheets.length === 0) throw new Error("This workbook has no sheets.");
    const sheet = Math.min(Math.max(0, sheetIndex), sheets.length - 1);
    const ws = sheets[sheet];
    const grid: Cell[][] = [];
    const columns = Math.min(ws.columnCount, MAX_COLUMNS);
    ws.eachRow({ includeEmpty: true }, (row, rowNumber) => {
      if (rowNumber > maxRows) return;
      const cells: Cell[] = [];
      for (let c = 1; c <= columns; c += 1) cells.push(plainCell(row.getCell(c).value));
      grid[rowNumber - 1] = cells;
    });
    for (let i = 0; i < grid.length; i += 1) grid[i] ??= [];
    return { sheets: sheets.map((s) => s.name), sheet, grid };
  }
  const text = new TextDecoder("utf-8").decode(bytes);
  if (text.includes("\u0000")) throw new Error("This doesn't look like a CSV or Excel file.");
  return { sheets: [], sheet: 0, grid: parseCsv(text).slice(0, maxRows).map((r) => r.slice(0, MAX_COLUMNS)) };
}
