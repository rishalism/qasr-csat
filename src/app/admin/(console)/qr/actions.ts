"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/session";

type Result = { ok: true } | { ok: false; error: string };

const NewQr = z.object({
  outletId: z.string().uuid(),
  placement: z.enum(["table", "counter", "takeaway", "delivery", "other"]),
  label: z.string().trim().max(60).optional(),
});

function touch(outletId?: string) {
  revalidatePath("/admin/qr");
  if (outletId) revalidatePath(`/admin/outlets/${outletId}`);
}

export async function createQr(raw: z.input<typeof NewQr>): Promise<Result> {
  await requireRole("super_admin");
  const parsed = NewQr.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Pick an outlet and a placement" };
  const supabase = await createClient();
  const { error } = await supabase.from("qr_codes").insert({
    outlet_id: parsed.data.outletId,
    placement: parsed.data.placement,
    label: parsed.data.label || null,
  });
  if (error) return { ok: false, error: error.message };
  touch(parsed.data.outletId);
  return { ok: true };
}

export async function setQrActive(id: string, active: boolean): Promise<Result> {
  await requireRole("super_admin");
  const supabase = await createClient();
  const { data, error } = await supabase.from("qr_codes").update({ is_active: active }).eq("id", id).select("outlet_id").single();
  if (error) return { ok: false, error: error.message };
  touch(data.outlet_id);
  return { ok: true };
}

/** Retire a code (e.g. printed copy leaked or damaged) and issue a fresh token for the same spot. */
export async function regenerateQr(id: string): Promise<Result> {
  await requireRole("super_admin");
  const supabase = await createClient();
  const { data: old } = await supabase.from("qr_codes").select("outlet_id, placement, label").eq("id", id).maybeSingle();
  if (!old) return { ok: false, error: "QR code not found" };
  const { error: e1 } = await supabase.from("qr_codes").update({ is_active: false }).eq("id", id);
  if (e1) return { ok: false, error: e1.message };
  const { error: e2 } = await supabase.from("qr_codes").insert({ outlet_id: old.outlet_id, placement: old.placement, label: old.label });
  if (e2) return { ok: false, error: e2.message };
  touch(old.outlet_id);
  return { ok: true };
}
