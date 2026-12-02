"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/auth/session";

export async function acknowledgeAlert(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const staff = await getStaff();
  const db = await createClient();
  const { error } = await db
    .from("alerts")
    .update({ acknowledged_at: new Date().toISOString(), acknowledged_by: staff.id })
    .eq("id", id)
    .is("acknowledged_at", null);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/alerts");
  return { ok: true };
}
