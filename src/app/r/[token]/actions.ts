"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { notifyLowRating } from "@/lib/notify/low-rating";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { questionsForOutlet, validateAnswers } from "@/lib/questions/engine";
import { analyze, sentimentInputFrom } from "@/lib/sentiment/analyze";
import { normalizePhone } from "@/lib/phone";
import type { Answers, Question } from "@/lib/types";
import type { Json } from "@/lib/supabase/database.types";

const answerValue = z.union([z.string().max(2000), z.array(z.string().max(100)).max(30), z.number(), z.boolean()]);

const Input = z.object({
  token: z.string().min(3).max(64),
  rating: z.number().int().min(1).max(5),
  answers: z.record(z.string().max(64), answerValue),
  name: z.string().trim().min(1, "Please enter your name").max(80),
  phone: z.string().min(6).max(24),
  email: z.union([z.literal(""), z.email("Please check the email").max(120)]).optional(),
  consentWhatsapp: z.boolean(),
  website: z.string().max(0).optional(), // honeypot
  startedAt: z.number(),
});

export type SubmitInput = z.input<typeof Input>;
export type SubmitResult = { ok: true; firstName: string; reviewId?: string } | { ok: false; error: string; field?: "name" | "phone" | "email" };

export async function submitFeedback(raw: SubmitInput): Promise<SubmitResult> {
  const parsed = Input.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path[0];
    return {
      ok: false,
      error: issue?.message ?? "Something looks off",
      field: field === "name" || field === "email" ? field : undefined,
    };
  }
  const input = parsed.data;

  // Bots: honeypot filled or impossibly fast. Pretend success, store nothing.
  if (input.website || Date.now() - input.startedAt < 2500) {
    return { ok: true, firstName: input.name.split(" ")[0] };
  }

  const phone = normalizePhone(input.phone);
  if (!phone) return { ok: false, error: "Please enter a valid mobile number", field: "phone" };

  const db = createAdminClient();
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "local";

  const [ipOk, phoneOk] = await Promise.all([
    db.rpc("hit_throttle", { p_key: `ip:${ip}`, p_window_seconds: 3600, p_max: 20 }),
    db.rpc("hit_throttle", { p_key: `phone:${phone}`, p_window_seconds: 86400, p_max: 6 }),
  ]);
  if (ipOk.data === false || phoneOk.data === false) {
    return { ok: false, error: "We have received a lot of feedback from you today. Thank you! Please try again later." };
  }

  const { data: qr } = await db
    .from("qr_codes")
    .select("id, outlet_id, placement, is_active, outlets!inner(id, is_active)")
    .eq("token", input.token)
    .maybeSingle();
  if (!qr || !qr.is_active || !qr.outlets.is_active) {
    return { ok: false, error: "This QR code is no longer active. Please ask our team for a new one." };
  }

  const [{ data: qRows }, { data: pRows }] = await Promise.all([
    db.from("questions").select("*").eq("is_enabled", true).or(`outlet_id.is.null,outlet_id.eq.${qr.outlet_id}`),
    db.from("products").select("id").eq("is_active", true),
  ]);
  const outletQuestions = questionsForOutlet((qRows ?? []) as unknown as Question[], qr.outlet_id);
  const productIds = new Set((pRows ?? []).map((p) => p.id));

  const checked = validateAnswers(outletQuestions, input.rating, input.answers as Answers, productIds);
  if (!checked.ok) return { ok: false, error: checked.error };

  const { sentiment, topics } = analyze(sentimentInputFrom(input.rating, checked.visible, checked.answers));
  const comment =
    checked.visible
      .filter((q) => q.type === "long_text" || q.type === "short_text")
      .map((q) => checked.answers[q.id])
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .join("\n") || null;

  // Upsert customer by phone. Phone numbers are not verified, so an anonymous submission
  // must never rewrite an existing customer's stored details: it may only fill in a missing
  // email and add consent. Consent is never silently revoked here.
  const { data: existing } = await db
    .from("customers")
    .select("id, consent_whatsapp, email")
    .eq("phone_e164", phone)
    .maybeSingle();
  let customerId: string;
  if (existing) {
    customerId = existing.id;
    await db
      .from("customers")
      .update({
        email: existing.email ?? (input.email || null),
        consent_whatsapp: existing.consent_whatsapp || input.consentWhatsapp,
        consent_marketing: existing.consent_whatsapp || input.consentWhatsapp,
      })
      .eq("id", existing.id);
  } else {
    const { data: created, error } = await db
      .from("customers")
      .insert({
        name: input.name,
        phone_e164: phone,
        email: input.email || null,
        consent_whatsapp: input.consentWhatsapp,
        consent_marketing: input.consentWhatsapp,
      })
      .select("id")
      .single();
    if (error || !created) return { ok: false, error: "Could not save your feedback. Please try again." };
    customerId = created.id;
  }

  const { data: review, error: reviewErr } = await db
    .from("reviews")
    .insert({
      outlet_id: qr.outlet_id,
      qr_id: qr.id,
      placement: qr.placement,
      customer_id: customerId,
      rating: input.rating,
      comment,
      sentiment,
      topics,
    })
    .select("id")
    .single();
  if (reviewErr || !review) return { ok: false, error: "Could not save your feedback. Please try again." };

  const answerRows = checked.visible
    .filter((q) => checked.answers[q.id] !== undefined)
    .map((q) => ({
      review_id: review.id,
      question_id: q.id,
      question_snapshot: { type: q.type, prompt: q.prompt, options: q.options } as unknown as NonNullable<Json>,
      value: checked.answers[q.id] as NonNullable<Json>,
    }));
  const productRows = checked.visible
    .filter((q) => q.type === "products")
    .flatMap((q) => (checked.answers[q.id] as string[] | undefined) ?? [])
    .filter((id, i, arr) => arr.indexOf(id) === i)
    .map((product_id) => ({ review_id: review.id, product_id }));

  await Promise.all([
    answerRows.length ? db.from("review_answers").insert(answerRows) : null,
    productRows.length ? db.from("review_products").insert(productRows) : null,
  ]);

  if (input.rating <= 2) after(() => notifyLowRating(review.id));

  return { ok: true, firstName: input.name.split(" ")[0], reviewId: review.id };
}

const ClickInput = z.object({ token: z.string().min(3).max(64), reviewId: z.uuid() });

/**
 * Records that the guest tapped through to Google's review form. Only the first tap counts,
 * and only for a review left through this same QR code. We cannot tell whether they posted.
 */
export async function trackGoogleClick(raw: z.input<typeof ClickInput>): Promise<void> {
  const parsed = ClickInput.safeParse(raw);
  if (!parsed.success) return;
  const db = createAdminClient();
  const { data: qr } = await db.from("qr_codes").select("id").eq("token", parsed.data.token).maybeSingle();
  if (!qr) return;
  await db
    .from("reviews")
    .update({ google_clicked_at: new Date().toISOString() })
    .eq("id", parsed.data.reviewId)
    .eq("qr_id", qr.id)
    .is("google_clicked_at", null);
}
