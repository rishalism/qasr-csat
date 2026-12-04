import { createHmac } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";

export const PASSWORD = "qasar-demo-2026";

/**
 * Password sign-in, then the authenticator-app step when the account needs one
 * (Super Admins and Managers always do).
 */
export async function login(page: Page, email: string) {
  await page.goto("/admin/login");
  await page.fill("#email", email);
  await page.fill("#password", PASSWORD);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !u.pathname.includes("/login"));
  const mfa = page.locator("#mfa-code");
  await Promise.race([mfa.waitFor(), page.getByRole("navigation", { name: "Main" }).first().waitFor()]);
  if (await mfa.isVisible()) await passMfa(page, email);
}

// --- Two-factor helpers -----------------------------------------------------------------

/** RFC 6238 TOTP (SHA-1, 30 s, 6 digits), the same codes an authenticator app shows. */
export function totp(base32Secret: string, at = Date.now()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of base32Secret.replace(/=+$/, "").toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const h = createHmac("sha1", key).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

const SECRETS_FILE = join(tmpdir(), "qasr-laban-e2e-totp.json");
const readSecrets = (): Record<string, string> => (existsSync(SECRETS_FILE) ? JSON.parse(readFileSync(SECRETS_FILE, "utf8")) : {});
const saveSecret = (email: string, secret: string) => writeFileSync(SECRETS_FILE, JSON.stringify({ ...readSecrets(), [email]: secret }));

/** Local test database only: remove a user's authenticator factors via the admin API. */
export async function resetMfa(email: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Load .env.local before running e2e tests (needs the local Supabase service key).");
  if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("resetMfa only runs against a local Supabase.");
  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  const users = (await (await fetch(`${url}/auth/v1/admin/users?per_page=200`, { headers })).json()).users as { id: string; email: string }[];
  const user = users.find((u) => u.email === email);
  if (!user) return;
  const factors = (await (await fetch(`${url}/auth/v1/admin/users/${user.id}/factors`, { headers })).json()) as { id: string }[];
  for (const f of factors) await fetch(`${url}/auth/v1/admin/users/${user.id}/factors/${f.id}`, { method: "DELETE", headers });
}

export async function passMfa(page: Page, email: string): Promise<void> {
  const input = page.locator("#mfa-code");
  await expect(input).toBeEnabled({ timeout: 15_000 });
  const setupKey = page.getByLabel("Setup key", { exact: true });
  let secret: string | undefined;
  if (await setupKey.isVisible()) {
    secret = (await setupKey.textContent())!.replace(/\s/g, "");
    saveSecret(email, secret);
  } else {
    secret = readSecrets()[email];
    if (!secret) {
      // Enrolled in an earlier run whose key we no longer have: start over.
      await resetMfa(email);
      await page.reload();
      return passMfa(page, email);
    }
  }
  await input.fill(totp(secret)); // the form submits itself at 6 digits
  await page.waitForURL((u) => !u.pathname.startsWith("/admin/mfa"), { timeout: 15_000 });
}

export const uniqueName = (prefix: string) => `${prefix} ${Date.now().toString(36).slice(-5)}`;
export const randomPhone = () => `9${Math.floor(100000000 + Math.random() * 899999999)}`;

/** Click the primary forward button in the flow (avoids the Next.js dev-tools button). */
export async function next(page: Page) {
  await page.getByRole("button", { name: "Next", exact: true }).click();
}

export async function expectStep(page: Page, heading: string | RegExp) {
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
}

/** Local test database only: a PostgREST call with the service key (bypasses RLS). */
export async function localRest<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Load .env.local before running e2e tests (needs the local Supabase service key).");
  if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("localRest only runs against a local Supabase.");
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation", ...init.headers },
  });
  if (!res.ok) throw new Error(`${init.method ?? "GET"} ${path}: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}
