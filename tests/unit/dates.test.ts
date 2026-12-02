import { describe, expect, it } from "vitest";
import { fmt, wallClockUtc } from "@/lib/dates";
import { parseFilters } from "@/lib/filters";

// Run with TZ=UTC (as on Vercel) to prove output does not depend on the server timezone.
describe("business timezone (Asia/Kolkata)", () => {
  it("formats instants in IST", () => {
    expect(fmt("2026-12-02T15:00:00Z", "d MMM yyyy, HH:mm")).toBe("2 Dec 2026, 20:30");
    expect(fmt("2026-12-02T19:00:00Z", "yyyy-MM-dd")).toBe("2026-12-03"); // after IST midnight
  });
  it("custom ranges start and end at IST midnight", () => {
    const f = parseFilters({ range: "custom", from: "2026-12-01", to: "2026-12-02" });
    expect(f.from.toISOString()).toBe("2026-11-30T18:30:00.000Z");
    expect(f.to.toISOString()).toBe("2026-12-02T18:29:59.999Z");
  });
  it("preset ranges also start at an IST midnight", () => {
    const f = parseFilters({ range: "7d" });
    expect(fmt(f.from, "HH:mm")).toBe("00:00");
  });
  it("writes IST wall-clock time for Excel", () => {
    expect(wallClockUtc(new Date("2026-12-02T15:00:00Z")).toISOString()).toBe("2026-12-02T20:30:00.000Z");
  });
});
