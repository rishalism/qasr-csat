"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/auth/session";

type Result = { ok: true } | { ok: false; error: string };

const AddInput = z.object({
  /** null = every outlet */
  outletId: z.string().uuid().nullable(),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
});

/**
 * Add an address to an alert list. RLS enforces the same rules; these checks give clear
 * errors: the all-outlets list is super admin only, an outlet list needs access to it.
 */
export async function addAlertRecipient(raw: z.input<typeof AddInput>): Promise<Result> {
  const me = await getStaff();
  const parsed = AddInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { outletId, email } = parsed.data;

  if (outletId === null && me.role !== "super_admin") return { ok: false, error: "Only a super admin can change the all-outlets list." };
  if (outletId && me.outletIds && !me.outletIds.includes(outletId)) return { ok: false, error: "You cannot change alerts for this outlet." };

  const db = await createClient();
  const { error } = await db.from("alert_recipients").insert({ outlet_id: outletId, email, created_by: me.id });
  if (error) {
    if (error.code === "23505") return { ok: false, error: `${email} is already on this list.` };
    return { ok: false, error: error.message };
  }
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function removeAlertRecipient(id: string): Promise<Result> {
  await getStaff();
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Unknown address" };
  const db = await createClient();
  // RLS silently filters rows the caller may not change, so check something was removed.
  const { data, error } = await db.from("alert_recipients").delete().eq("id", id).select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "You cannot remove this address." };
  revalidatePath("/admin/settings");
  return { ok: true };
}
