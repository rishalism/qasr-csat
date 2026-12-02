import { endOfDay, startOfDay, subDays } from "date-fns";
import { dayStart, nowInTz } from "@/lib/dates";

export const RANGE_PRESETS = [
  { key: "7d", label: "Last 7 days", days: 7 },
  { key: "30d", label: "Last 30 days", days: 30 },
  { key: "90d", label: "Last 90 days", days: 90 },
] as const;

export type RangeKey = (typeof RANGE_PRESETS)[number]["key"] | "custom";

export interface Filters {
  outlet: string | null;
  range: RangeKey;
  from: Date;
  to: Date;
}

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const isoDay = /^\d{4}-\d{2}-\d{2}$/;
/** Plain Date (UTC ISO strings) for the same instant. */
const plain = (d: Date) => new Date(d.getTime());

export function parseFilters(sp: SP, defaultRange: RangeKey = "30d"): Filters {
  const outlet = one(sp.outlet) || null;
  const rawRange = one(sp.range) as RangeKey | undefined;
  const fromStr = one(sp.from);
  const toStr = one(sp.to);
  // Day boundaries are business-timezone midnights (TZDate keeps date-fns math in that zone).
  const now = nowInTz();
  if (rawRange === "custom" && fromStr && toStr && isoDay.test(fromStr) && isoDay.test(toStr)) {
    const from = dayStart(fromStr);
    const to = endOfDay(dayStart(toStr));
    if (from <= to) return { outlet, range: "custom", from: plain(from), to: plain(to) };
  }
  const preset = RANGE_PRESETS.find((p) => p.key === rawRange) ?? RANGE_PRESETS.find((p) => p.key === defaultRange)!;
  return { outlet, range: preset.key, from: plain(startOfDay(subDays(now, preset.days - 1))), to: plain(endOfDay(now)) };
}

/** Outlet ids the query should be restricted to, or null for "all I can see". */
export function outletScope(filters: Filters): string[] | null {
  return filters.outlet ? [filters.outlet] : null;
}
