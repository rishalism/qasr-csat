"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/auth/session";

const Status = z.enum(["new", "in_review", "resolved"]);

export async function setReviewStatus(reviewId: string, status: z.infer<typeof Status>, note?: string) {
  const staff = await getStaff();
  const parsed = Status.safeParse(status);
  if (!parsed.success) return { ok: false as const, error: "Invalid status" };
  const supabase = await createClient();
  const { data: current } = await supabase.from("reviews").select("status").eq("id", reviewId).maybeSingle();
  if (!current) return { ok: false as const, error: "Review not found" };
  if (current.status === status) return { ok: true as const };

  const { error } = await supabase.from("reviews").update({ status }).eq("id", reviewId);
  if (error) return { ok: false as const, error: error.message };
  await supabase.from("review_events").insert({
    review_id: reviewId,
    actor_id: staff.id,
    kind: "status_change",
    from_status: current.status,
    to_status: status,
    body: note?.trim() || null,
  });
  revalidatePath(`/admin/reviews/${reviewId}`);
  revalidatePath("/admin/reviews");
  return { ok: true as const };
}

export async function addReviewNote(reviewId: string, body: string, kind: "note" | "contacted" = "note") {
  const staff = await getStaff();
  const text = body.trim();
  if (kind === "note" && !text) return { ok: false as const, error: "Write a note first" };
  if (text.length > 2000) return { ok: false as const, error: "Note is too long" };
  const supabase = await createClient();
  const { error } = await supabase.from("review_events").insert({
    review_id: reviewId,
    actor_id: staff.id,
    kind,
    body: text || (kind === "contacted" ? "Contacted the customer." : null),
  });
  if (error) return { ok: false as const, error: error.message };
  // Contacting a customer about a new review moves it into review automatically.
  if (kind === "contacted") {
    const { data } = await supabase.from("reviews").select("status").eq("id", reviewId).maybeSingle();
    if (data?.status === "new") await setReviewStatus(reviewId, "in_review");
  }
  revalidatePath(`/admin/reviews/${reviewId}`);
  return { ok: true as const };
}
