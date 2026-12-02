/** Column-driven tabular export shared by CSV, XLSX and report previews. */
import { fmt } from "@/lib/dates";

export type Cell = string | number | boolean | Date | null | undefined;

export interface Column<T> {
  key: string;
  header: string;
  value: (row: T) => Cell;
  /** Excel number format, e.g. "0.00" or "dd mmm yyyy hh:mm" */
  numFmt?: string;
  width?: number;
}

/**
 * Spreadsheet formula injection guard: customer-typed text starting with
 * = + - @ (or tab/CR) would execute as a formula in Excel/Sheets.
 */
export function neutralizeFormula(s: string): string {
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

function csvCell(v: Cell): string {
  if (v === null || v === undefined) return "";
  let s: string;
  if (v instanceof Date) s = fmt(v, "yyyy-MM-dd HH:mm");
  else if (typeof v === "number") s = Number.isFinite(v) ? String(v) : "";
  else if (typeof v === "boolean") s = v ? "Yes" : "No";
  else s = neutralizeFormula(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** RFC 4180 CSV with a UTF-8 BOM so Excel shows Malayalam/Arabic names correctly. */
export function toCsv<T>(columns: Column<T>[], rows: T[]): string {
  const lines = [columns.map((c) => csvCell(c.header)).join(",")];
  for (const r of rows) lines.push(columns.map((c) => csvCell(c.value(r))).join(","));
  return "﻿" + lines.join("\r\n") + "\r\n";
}
