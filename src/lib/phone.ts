import { parsePhoneNumberFromString } from "libphonenumber-js/min";

/** Normalise to E.164. Bare 10-digit numbers default to India (+91). */
export function normalizePhone(input: string): string | null {
  const raw = input.replace(/[^\d+]/g, "");
  if (!raw) return null;
  const parsed = parsePhoneNumberFromString(raw, "IN");
  if (!parsed || !parsed.isValid()) return null;
  return parsed.number;
}

/** +919847012345 -> +91 98 •••••• 45 */
export function maskPhone(e164: string): string {
  const p = parsePhoneNumberFromString(e164);
  const cc = p ? `+${p.countryCallingCode}` : e164.slice(0, 3);
  const national = p ? String(p.nationalNumber) : e164.slice(3);
  if (national.length < 6) return `${cc} ${national}`;
  return `${cc} ${national.slice(0, 2)} ${"•".repeat(national.length - 4)} ${national.slice(-2)}`;
}

export function formatPhone(e164: string): string {
  const p = parsePhoneNumberFromString(e164);
  return p ? p.formatInternational() : e164;
}
