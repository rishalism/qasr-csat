import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { maskPhone } from "@/lib/phone";
import { siteUrl } from "@/lib/utils";
import { PLACEMENT_LABEL } from "@/lib/types";
import { escapeHtml, sendEmail } from "./email";

/**
 * Everyone who should hear about a low rating at this outlet, de-duplicated by address:
 * staff with email alerts on (assigned outlet managers + all managers/super admins), plus
 * the addresses added in Settings for all outlets and for this outlet.
 */
export async function alertRecipientsFor(outletId: string): Promise<{ email: string; name?: string }[]> {
  const db = createAdminClient();
  const [{ data: assigned }, { data: leads }, { data: extra }] = await Promise.all([
    db.from("outlet_managers").select("user_id").eq("outlet_id", outletId),
    db.from("profiles").select("user_id").in("role", ["super_admin", "manager"]),
    db.from("alert_recipients").select("email").or(`outlet_id.is.null,outlet_id.eq.${outletId}`),
  ]);
  const ids = [...new Set([...(assigned ?? []), ...(leads ?? [])].map((r) => r.user_id))];
  const { data: staff } = ids.length
    ? await db.from("profiles").select("full_name, email").in("user_id", ids).eq("notify_email", true).not("email", "is", null)
    : { data: [] };

  const byEmail = new Map<string, { email: string; name?: string }>();
  for (const s of staff ?? []) byEmail.set(s.email!.toLowerCase(), { email: s.email!, name: s.full_name });
  for (const r of extra ?? []) if (!byEmail.has(r.email.toLowerCase())) byEmail.set(r.email.toLowerCase(), { email: r.email });
  return [...byEmail.values()];
}

/**
 * Email the alert recipients for the review's outlet about a 1-2 star review.
 * The phone number is masked: the full number lives behind the console login.
 */
export async function notifyLowRating(reviewId: string) {
  const db = createAdminClient();
  const { data: review } = await db
    .from("reviews")
    .select("id, rating, comment, placement, created_at, outlet_id, outlets(name), customers(name, phone_e164)")
    .eq("id", reviewId)
    .maybeSingle();
  if (!review || review.rating > 2) return;

  const to = await alertRecipientsFor(review.outlet_id);

  const outlet = review.outlets?.name ?? "an outlet";
  const customer = review.customers?.name ?? "A customer";
  const link = `${siteUrl()}/admin/reviews/${review.id}`;
  const stars = "★".repeat(review.rating) + "☆".repeat(5 - review.rating);
  const placement = PLACEMENT_LABEL[review.placement];
  const phone = review.customers ? maskPhone(review.customers.phone_e164) : "";
  const subject = `${review.rating}★ review at ${outlet}: please follow up`;
  const text = [
    `${customer} left a ${review.rating}-star review at ${outlet} (${placement}).`,
    review.comment ? `\n"${review.comment}"\n` : "",
    `Customer: ${customer}, ${phone}`,
    `Open the review to call them, add notes and resolve it: ${link}`,
  ].join("\n");
  const html = `
  <div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:520px;margin:0 auto;color:#0f1b33">
    <div style="background:#000ade;color:#fff;padding:16px 20px;border-radius:12px 12px 0 0;font-weight:700;font-size:16px">Qasr Laban</div>
    <div style="border:1px solid #e3e8f2;border-top:0;padding:20px;border-radius:0 0 12px 12px">
      <p style="margin:0 0 4px;font-size:20px;color:#f5b301;letter-spacing:2px">${stars}</p>
      <p style="margin:0 0 12px;font-size:15px"><b>${escapeHtml(customer)}</b> left a ${review.rating}-star review at <b>${escapeHtml(outlet)}</b> (${escapeHtml(placement)}).</p>
      ${review.comment ? `<blockquote style="margin:0 0 16px;padding:10px 14px;background:#f6f7ff;border-left:3px solid #000ade;border-radius:6px;font-size:14px">${escapeHtml(review.comment)}</blockquote>` : ""}
      <p style="margin:0 0 16px;font-size:13px;color:#5d6a85">Customer: ${escapeHtml(customer)}, ${escapeHtml(phone)}</p>
      <a href="${link}" style="display:inline-block;background:#000ade;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:600;font-size:14px">Open review</a>
      <p style="margin:16px 0 0;font-size:12px;color:#5d6a85">You get this because you are on the alert list for ${escapeHtml(outlet)}. Alert emails are managed in the console under Settings.</p>
    </div>
  </div>`;

  const result = await sendEmail({ to, subject, text, html });
  if (result.ok) {
    await db.from("alerts").update({ notified_at: new Date().toISOString(), notified_count: to.length }).eq("review_id", review.id);
  } else {
    console.error(`[alerts] email failed for review ${review.id}: ${result.error}`);
  }
}
