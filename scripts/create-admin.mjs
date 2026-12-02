#!/usr/bin/env node
/**
 * Create (or promote) a Super Admin in any Supabase project.
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/create-admin.mjs you@example.com "Your Name"
 * Prints a one-time temporary password for new accounts. Change it under Account after signing in.
 */
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const [email, ...nameParts] = process.argv.slice(2);
const fullName = nameParts.join(" ") || "Super Admin";
const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!email || !url || !key) {
  console.error("Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/create-admin.mjs <email> [full name]");
  process.exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const alphabet = "abcdefghjkmnpqrstuvwxyz23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const password = [...randomBytes(20)].map((b) => alphabet[b % alphabet.length]).join("");

let userId;
const { data: created, error } = await db.auth.admin.createUser({
  email: email.toLowerCase(),
  password,
  email_confirm: true,
  user_metadata: { full_name: fullName },
});
if (error) {
  if (!/already/i.test(error.message)) throw error;
  const { data: list } = await db.auth.admin.listUsers({ perPage: 1000 });
  userId = list.users.find((u) => u.email === email.toLowerCase())?.id;
  if (!userId) throw error;
  console.log(`Account exists, promoting ${email} to Super Admin (password unchanged).`);
} else {
  userId = created.user.id;
}

const { error: pErr } = await db
  .from("profiles")
  .upsert({ user_id: userId, full_name: fullName, email: email.toLowerCase(), role: "super_admin" }, { onConflict: "user_id" });
if (pErr) throw pErr;

if (!error) {
  console.log(`\nSuper Admin created\n  email:    ${email.toLowerCase()}\n  password: ${password}\n\nShown once. Sign in at /admin/login and change it under Account.`);
}
