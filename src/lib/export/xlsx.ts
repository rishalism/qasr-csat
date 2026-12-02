import "server-only";
import ExcelJS from "exceljs";
import type { Column } from "./table";
import { wallClockUtc } from "@/lib/dates";

export async function toXlsx<T>(
  sheet: string,
  columns: Column<T>[],
  rows: T[],
  meta?: { title?: string; subtitle?: string },
): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Qasar Laban Feedback";
  wb.created = new Date();
  const ws = wb.addWorksheet(sheet.slice(0, 31), { views: [{ state: "frozen", ySplit: meta?.title ? 3 : 1 }] });

  let headerRow = 1;
  if (meta?.title) {
    ws.addRow([meta.title]).font = { bold: true, size: 14, color: { argb: "FF0F1B33" } };
    ws.addRow([meta.subtitle ?? ""]).font = { size: 10, color: { argb: "FF5D6A85" } };
    headerRow = 3;
  }

  ws.columns = columns.map((c) => ({ key: c.key, width: c.width ?? Math.max(12, Math.min(48, c.header.length + 4)) }));
  const header = ws.getRow(headerRow);
  columns.forEach((c, i) => {
    const cell = header.getCell(i + 1);
    cell.value = c.header;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1A4BD1" } };
    cell.alignment = { vertical: "middle" };
  });
  header.height = 20;

  for (const r of rows) {
    ws.addRow(
      columns.map((c) => {
        const v = c.value(r);
        // exceljs writes strings as shared-string cells, never formulas, so no prefix is needed here.
        if (typeof v === "boolean") return v ? "Yes" : "No";
        if (v instanceof Date) return wallClockUtc(v); // Excel has no timezones: write business wall-clock time
        return v ?? null;
      }),
    );
  }
  columns.forEach((c, i) => {
    if (c.numFmt) ws.getColumn(i + 1).numFmt = c.numFmt;
  });
  if (rows.length) {
    ws.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: headerRow, column: columns.length } };
  }

  const buf = await wb.xlsx.writeBuffer();
  return new Uint8Array(buf as ArrayBuffer);
}
