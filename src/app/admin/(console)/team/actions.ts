"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth/session";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const Role = z.enum(["super_admin", "manager", "outlet_manager"]);
const NewStaff = z.object({
  full_name: z.string().trim().min(2, "Enter their name").max(80),
  email: z.email("Enter a valid email").max(120),
  role: Role,
  outletIds: z.array(z.string().uuid()).max(50),
});

/** Readable temporary password, e.g. "qasar-7hk2-m9pd-x4tw". Shown once to the admin. */
function tempPassword() {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(12);
  const chars = [...bytes].map((b) => alphabet[b % alphabet.length]);
  return `qasar-${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars.slice(8, 12).join("")}`;
}

const touch = () => {
  revalidatePath("/admin/team");
  revalidatePath("/admin/outlets", "layout");
};

export async function createStaff(raw: z.input<typeof NewStaff>): Promise<Result<{ password: string }>> {
  await requireRole("super_admin");
  const parsed = NewStaff.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  if (v.role === "outlet_manager" && v.outletIds.length === 0) return { ok: false, error: "Pick at least one outlet for an outlet manager" };

  const db = createAdminClient();
  const password = tempPassword();
  const { data, error } = await db.auth.admin.createUser({
    email: v.email.toLowerCase(),
    password,
    email_confirm: true,
    user_metadata: { full_name: v.full_name },
  });
  if (error || !data.user) {
    return { ok: false, error: error?.message.includes("already") ? "Someone with this email already has an account" : (error?.message ?? "Could not create the account") };
  }
  const uid = data.user.id;
  const { error: pErr } = await db.from("profiles").insert({ user_id: uid, full_name: v.full_name, email: v.email.toLowerCase(), role: v.role });
  if (pErr) {
    await db.auth.admin.deleteUser(uid);
    return { ok: false, error: pErr.message };
  }
  if (v.role === "outlet_manager") {
    await db.from("outlet_managers").insert(v.outletIds.map((outlet_id) => ({ user_id: uid, outlet_id })));
  }
  touch();
  return { ok: true, password };
}

const Update = z.object({ role: Role, outletIds: z.array(z.string().uuid()).max(50), notify_email: z.boolean() });

export async function updateStaff(userId: string, raw: z.input<typeof Update>): Promise<Result> {
  const me = await requireRole("super_admin");
  const v = Update.parse(raw);
  const db = createAdminClient();
  if (v.role !== "super_admin") {
    const { count } = await db.from("profiles").select("user_id", { count: "exact", head: true }).eq("role", "super_admin").neq("user_id", userId);
    if (!count) return { ok: false, error: "There must always be at least one Super Admin" };
  }
  if (userId === me.id && v.role !== "super_admin") return { ok: false, error: "You cannot remove your own Super Admin access" };
  if (v.role === "outlet_manager" && v.outletIds.length === 0) return { ok: false, error: "Pick at least one outlet" };

  const { error } = await db.from("profiles").update({ role: v.role, notify_email: v.notify_email }).eq("user_id", userId);
  if (error) return { ok: false, error: error.message };
  await db.from("outlet_managers").delete().eq("user_id", userId);
  if (v.role === "outlet_manager") {
    await db.from("outlet_managers").insert(v.outletIds.map((outlet_id) => ({ user_id: userId, outlet_id })));
  }
  touch();
  return { ok: true };
}

export async function resetStaffPassword(userId: string): Promise<Result<{ password: string }>> {
  await requireRole("super_admin");
  const password = tempPassword();
  const { error } = await createAdminClient().auth.admin.updateUserById(userId, { password });
  if (error) return { ok: false, error: error.message };
  return { ok: true, password };
}

/** Lost phone: remove someone's authenticator app so they can set up a new one at next sign-in. */
export async function resetStaffMfa(userId: string): Promise<Result> {
  const me = await requireRole("super_admin");
  if (!z.string().uuid().safeParse(userId).success) return { ok: false, error: "Unknown staff member" };
  if (userId === me.id) return { ok: false, error: "Ask another Super Admin to reset your own 2FA." };
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId });
  if (error) return { ok: false, error: error.message };
  for (const f of data?.factors ?? []) {
    const { error: delErr } = await admin.auth.admin.mfa.deleteFactor({ userId, id: f.id });
    if (delErr) return { ok: false, error: delErr.message };
  }
  touch();
  return { ok: true };
}

export async function removeStaff(userId: string): Promise<Result> {
  const me = await requireRole("super_admin");
  if (userId === me.id) return { ok: false, error: "You cannot remove yourself" };
  const db = createAdminClient();
  const { data: target } = await db.from("profiles").select("role").eq("user_id", userId).maybeSingle();
  if (target?.role === "super_admin") {
    const { count } = await db.from("profiles").select("user_id", { count: "exact", head: true }).eq("role", "super_admin");
    if ((count ?? 0) <= 1) return { ok: false, error: "There must always be at least one Super Admin" };
  }
  // Keep the auth user (their notes and history stay attributed), but block sign-in and console access.
  const { error: banErr } = await db.auth.admin.updateUserById(userId, { ban_duration: "876000h" });
  if (banErr) return { ok: false, error: banErr.message };
  await db.from("profiles").delete().eq("user_id", userId);
  touch();
  return { ok: true };
}
