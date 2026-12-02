import { describe, expect, it } from "vitest";
import { neutralizeFormula, toCsv, type Column } from "@/lib/export/table";

type R = { name: string; n: number | null; ok: boolean; at?: Date };
const cols: Column<R>[] = [
  { key: "name", header: "Name", value: (r) => r.name },
  { key: "n", header: "Count", value: (r) => r.n },
  { key: "ok", header: "Consent", value: (r) => r.ok },
];

describe("csv export", () => {
  it("starts with a UTF-8 BOM and uses CRLF", () => {
    const out = toCsv(cols, [{ name: "Fathima", n: 3, ok: true }]);
    expect(out.startsWith("﻿")).toBe(true);
    expect(out).toBe("﻿Name,Count,Consent\r\nFathima,3,Yes\r\n");
  });
  it("quotes commas, quotes and newlines", () => {
    const out = toCsv(cols, [{ name: 'Kunafa, "extra" crispy\nyes', n: null, ok: false }]);
    expect(out).toContain('"Kunafa, ""extra"" crispy\nyes",,No');
  });
  it("neutralises spreadsheet formulas typed by customers", () => {
    expect(neutralizeFormula("=HYPERLINK(\"http://x\")")).toBe("'=HYPERLINK(\"http://x\")");
    expect(neutralizeFormula("+91 98470")).toBe("'+91 98470");
    expect(neutralizeFormula("@cmd")).toBe("'@cmd");
    expect(neutralizeFormula("Milk cake")).toBe("Milk cake");
    expect(toCsv(cols, [{ name: "=1+1", n: 1, ok: true }])).toContain("'=1+1");
  });
  it("keeps Malayalam and Arabic text intact", () => {
    expect(toCsv(cols, [{ name: "ഫാത്തിമ لبن", n: 1, ok: true }])).toContain("ഫാത്തിമ لبن");
  });
});
