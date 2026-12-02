import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";

/**
 * All times are shown in the business timezone, regardless of where the server
 * runs (Vercel is UTC) or which browser renders, so SSR and hydration agree.
 */
export const BUSINESS_TZ = process.env.NEXT_PUBLIC_BUSINESS_TZ || "Asia/Kolkata";

export const inTz = (d: Date | string | number) => new TZDate(new Date(d).getTime(), BUSINESS_TZ);

export const nowInTz = () => TZDate.tz(BUSINESS_TZ);

/** date-fns `format`, in the business timezone. */
export const fmt = (d: Date | string | number, pattern: string) => format(inTz(d), pattern);

/** Midnight at the start of a yyyy-MM-dd calendar day in the business timezone. */
export function dayStart(isoDay: string) {
  const [y, m, d] = isoDay.split("-").map(Number);
  return new TZDate(y, m - 1, d, BUSINESS_TZ);
}

/** Same wall-clock time expressed as a UTC Date (for Excel, which has no timezones). */
export function wallClockUtc(d: Date) {
  const z = inTz(d);
  return new Date(Date.UTC(z.getFullYear(), z.getMonth(), z.getDate(), z.getHours(), z.getMinutes(), z.getSeconds()));
}
