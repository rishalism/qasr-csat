"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/session";
import type { Json } from "@/lib/supabase/database.types";

type Result = { ok: true; id?: string } | { ok: false; error: string };

const i18n = z.object({
  en: z.string().trim().min(1, "Write the question in English").max(140),
  ml: z.string().trim().max(200).optional(),
  ar: z.string().trim().max(200).optional(),
});

const Option = z.object({
  id: z.string().trim().min(1).max(40).regex(/^[a-z0-9_-]+$/i),
  label: z.object({ en: z.string().trim().min(1, "Every option needs a label").max(60), ml: z.string().max(80).optional(), ar: z.string().max(80).optional() }),
  emoji: z.string().trim().max(8).optional(),
  polarity: z.enum(["pos", "neg"]).optional(),
  topic: z.string().max(30).optional(),
});

const QuestionInput = z
  .object({
    outlet_id: z.string().uuid().nullable(),
    type: z.enum(["single", "multi", "emoji", "stars", "yes_no", "short_text", "long_text", "products"]),
    prompt: i18n,
    options: z.array(Option).max(12),
    is_required: z.boolean(),
    is_enabled: z.boolean(),
    rating_min: z.number().int().min(1).max(5),
    rating_max: z.number().int().min(1).max(5),
    show_if: z
      .object({
        question_id: z.string().uuid(),
        op: z.enum(["equals", "not_equals", "includes"]),
        value: z.union([z.string().max(60), z.boolean()]),
      })
      .nullable(),
  })
  .superRefine((v, ctx) => {
    if (v.rating_min > v.rating_max) ctx.addIssue({ code: "custom", message: "Minimum rating is above the maximum" });
    if (["single", "multi", "emoji"].includes(v.type) && v.options.length < 2)
      ctx.addIssue({ code: "custom", message: "Add at least two options" });
    if (v.type === "emoji" && v.options.some((o) => !o.emoji)) ctx.addIssue({ code: "custom", message: "Every emoji option needs an emoji" });
    const ids = v.options.map((o) => o.id);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "Two options have the same label" });
  });

export type QuestionPayload = z.input<typeof QuestionInput>;

const touch = () => {
  revalidatePath("/admin/questions");
  revalidatePath("/admin/outlets", "layout");
};

export async function saveQuestion(id: string | null, raw: QuestionPayload): Promise<Result> {
  await requireRole("super_admin");
  const parsed = QuestionInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const supabase = await createClient();

  if (v.show_if) {
    if (v.show_if.question_id === id) return { ok: false, error: "A question cannot depend on itself" };
    const { data: parent } = await supabase.from("questions").select("id, outlet_id").eq("id", v.show_if.question_id).maybeSingle();
    if (!parent) return { ok: false, error: "The question this depends on no longer exists" };
    if (parent.outlet_id && parent.outlet_id !== v.outlet_id)
      return { ok: false, error: "A follow-up must use a question shown at the same outlet" };
  }

  const options = ["stars", "yes_no", "products"].includes(v.type) ? [] : v.options;
  const row = {
    outlet_id: v.outlet_id,
    type: v.type,
    prompt: v.prompt as unknown as NonNullable<Json>,
    options: options as unknown as NonNullable<Json>,
    is_required: ["short_text", "long_text"].includes(v.type) ? false : v.is_required,
    is_enabled: v.is_enabled,
    rating_min: v.rating_min,
    rating_max: v.rating_max,
    show_if: (v.show_if as unknown as Json) ?? null,
  };

  if (id) {
    const { error } = await supabase.from("questions").update(row).eq("id", id);
    if (error) return { ok: false, error: error.message };
  } else {
    // New questions go to the end, but stay ahead of free-text questions (those read best last).
    const { data: last } = await supabase.from("questions").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const { data: firstText } = await supabase
      .from("questions")
      .select("sort_order")
      .in("type", ["short_text", "long_text"])
      .order("sort_order")
      .limit(1)
      .maybeSingle();
    const isText = ["short_text", "long_text"].includes(v.type);
    const sort_order = !isText && firstText ? firstText.sort_order - 1 : (last?.sort_order ?? 0) + 10;
    const { data, error } = await supabase.from("questions").insert({ ...row, sort_order }).select("id").single();
    if (error) return { ok: false, error: error.message };
    id = data.id;
  }
  touch();
  return { ok: true, id: id! };
}

export async function deleteQuestion(id: string): Promise<Result> {
  await requireRole("super_admin");
  const supabase = await createClient();
  // Follow-ups that depended on this question become unconditional (and disabled, so nothing surprises customers).
  await supabase
    .from("questions")
    .update({ show_if: null, is_enabled: false })
    .filter("show_if->>question_id", "eq", id);
  const { error } = await supabase.from("questions").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  touch();
  return { ok: true };
}

export async function setQuestionEnabled(id: string, enabled: boolean): Promise<Result> {
  await requireRole("super_admin");
  const supabase = await createClient();
  const { error } = await supabase.from("questions").update({ is_enabled: enabled }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  touch();
  return { ok: true };
}

export async function reorderQuestions(ids: string[]): Promise<Result> {
  await requireRole("super_admin");
  const list = z.array(z.string().uuid()).max(100).parse(ids);
  const supabase = await createClient();
  const results = await Promise.all(list.map((id, i) => supabase.from("questions").update({ sort_order: (i + 1) * 10 }).eq("id", id)));
  const failed = results.find((r) => r.error);
  if (failed?.error) return { ok: false, error: failed.error.message };
  touch();
  return { ok: true };
}
