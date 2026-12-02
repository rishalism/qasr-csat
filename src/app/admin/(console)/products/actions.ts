"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth/session";

type Result = { ok: true } | { ok: false; error: string };

const ProductInput = z.object({
  name: z.string().trim().min(2, "Name is required").max(60),
  category: z.string().trim().max(40).optional(),
  emoji: z.string().trim().max(8).optional(),
  sort_order: z.coerce.number().int().min(0).max(999),
});

const MAX_BYTES = 3 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function saveProduct(id: string | null, form: FormData): Promise<Result> {
  await requireRole("super_admin");
  const parsed = ProductInput.safeParse({
    name: form.get("name"),
    category: form.get("category") || undefined,
    emoji: form.get("emoji") || undefined,
    sort_order: form.get("sort_order") || 0,
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  let image_url: string | undefined;
  const file = form.get("image");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_BYTES) return { ok: false, error: "Image must be under 3 MB" };
    if (!TYPES.includes(file.type)) return { ok: false, error: "Use a JPG, PNG or WebP image" };
    const ext = file.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${crypto.randomUUID()}.${ext}`;
    const admin = createAdminClient();
    const { error } = await admin.storage.from("product-images").upload(path, file, { contentType: file.type });
    if (error) return { ok: false, error: `Upload failed: ${error.message}` };
    image_url = admin.storage.from("product-images").getPublicUrl(path).data.publicUrl;
  }

  const supabase = await createClient();
  const row = {
    name: { en: parsed.data.name },
    category: parsed.data.category ?? null,
    emoji: parsed.data.emoji ?? null,
    sort_order: parsed.data.sort_order,
    ...(image_url ? { image_url } : {}),
  };
  const { error } = id
    ? await supabase.from("products").update(row).eq("id", id)
    : await supabase.from("products").insert(row);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/products");
  return { ok: true };
}

export async function setProductActive(id: string, active: boolean): Promise<Result> {
  await requireRole("super_admin");
  const supabase = await createClient();
  const { error } = await supabase.from("products").update({ is_active: active }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/products");
  return { ok: true };
}
