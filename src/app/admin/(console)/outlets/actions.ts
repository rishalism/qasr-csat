"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/session";
import { slugify } from "@/lib/utils";
import { parsePlaceId } from "@/lib/google";

const OutletInput = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  city: z.string().trim().min(2, "City is required").max(60),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  /** Place ID or a Google link containing one; blank turns the Google prompt off. */
  googlePlaceId: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const id = parsePlaceId(v);
      if (!id) {
        ctx.addIssue({ code: "custom", message: "That does not look like a Google Place ID. Paste the ID itself, e.g. ChIJ…" });
        return z.NEVER;
      }
      return id;
    }),
  googlePositiveOnly: z.boolean().optional(),
});
export type OutletInput = z.input<typeof OutletInput>;
type Result = { ok: true; id?: string } | { ok: false; error: string };

export async function saveOutlet(id: string | null, raw: OutletInput): Promise<Result> {
  await requireRole("super_admin");
  const parsed = OutletInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const supabase = await createClient();
  const row = {
    name: v.name,
    city: v.city,
    address: v.address || null,
    phone: v.phone || null,
    google_place_id: v.googlePlaceId,
    google_positive_only: v.googlePositiveOnly ?? false,
  };

  if (id) {
    const { error } = await supabase.from("outlets").update(row).eq("id", id);
    if (error) return { ok: false, error: error.message };
  } else {
    let slug = slugify(v.city || v.name);
    const { data: clash } = await supabase.from("outlets").select("id").eq("slug", slug).maybeSingle();
    if (clash) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
    const { data, error } = await supabase.from("outlets").insert({ ...row, slug }).select("id").single();
    if (error) return { ok: false, error: error.message };
    id = data.id;
  }
  revalidatePath("/admin/outlets");
  revalidatePath(`/admin/outlets/${id}`);
  revalidatePath("/admin/qr");
  return { ok: true, id: id! };
}

export async function setOutletActive(id: string, active: boolean): Promise<Result> {
  await requireRole("super_admin");
  const supabase = await createClient();
  const { error } = await supabase.from("outlets").update({ is_active: active }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/outlets");
  revalidatePath(`/admin/outlets/${id}`);
  return { ok: true };
}

export async function setOutletManagers(outletId: string, userIds: string[]): Promise<Result> {
  await requireRole("super_admin");
  const supabase = await createClient();
  const ids = z.array(z.string().uuid()).max(50).parse(userIds);
  const { error: delErr } = await supabase.from("outlet_managers").delete().eq("outlet_id", outletId);
  if (delErr) return { ok: false, error: delErr.message };
  if (ids.length) {
    const { error } = await supabase.from("outlet_managers").insert(ids.map((user_id) => ({ user_id, outlet_id: outletId })));
    if (error) return { ok: false, error: error.message };
  }
  revalidatePath(`/admin/outlets/${outletId}`);
  revalidatePath("/admin/outlets");
  return { ok: true };
}
