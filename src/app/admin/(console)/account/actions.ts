"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/auth/session";

const Profile = z.object({
  full_name: z.string().trim().min(2, "Enter your name").max(80),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  notify_email: z.boolean(),
});

export async function updateMyProfile(raw: z.input<typeof Profile>): Promise<{ ok: true } | { ok: false; error: string }> {
  const me = await getStaff();
  const parsed = Profile.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const db = await createClient();
  // RLS + column grants: only these three columns of your own row are writable.
  const { error } = await db
    .from("profiles")
    .update({ full_name: parsed.data.full_name, phone: parsed.data.phone || null, notify_email: parsed.data.notify_email })
    .eq("user_id", me.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin", "layout");
  return { ok: true };
}
