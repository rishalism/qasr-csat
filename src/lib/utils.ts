import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Public base URL (QR codes, emails). Falls back to Vercel's production domain. */
export const siteUrl = () =>
  (
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3100")
  ).replace(/\/$/, "");

export const feedbackUrl = (token: string) => `${siteUrl()}/r/${token}`;

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-");
}

/** "Qasr Laban Kochi" -> "Kochi". Also accepts the older "Qasar Laban" spelling still stored in some rows. */
export function shortOutletName(name: string | null | undefined) {
  if (!name) return "";
  return name.replace(/^Qasa?r Laban\s*/i, "") || name;
}
