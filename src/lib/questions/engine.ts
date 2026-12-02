import type { AnswerValue, Answers, Question, ShowIf } from "@/lib/types";

/** Questions an outlet can ever show: enabled, global or outlet-scoped, ordered. */
export function questionsForOutlet(all: Question[], outletId: string): Question[] {
  return all
    .filter((q) => q.is_enabled && (q.outlet_id === null || q.outlet_id === outletId))
    .sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id));
}

export function inRatingBand(q: Question, rating: number | null): boolean {
  if (rating == null) return false;
  return rating >= q.rating_min && rating <= q.rating_max;
}

export function evaluateShowIf(cond: ShowIf | null, answers: Answers): boolean {
  if (!cond) return true;
  const v = answers[cond.question_id];
  if (v === undefined) return false;
  switch (cond.op) {
    case "includes":
      return Array.isArray(v) ? v.includes(String(cond.value)) : v === cond.value;
    case "equals":
      return valueEquals(v, cond.value);
    case "not_equals":
      return !valueEquals(v, cond.value);
    default:
      return true;
  }
}

function valueEquals(v: AnswerValue, target: string | boolean): boolean {
  if (Array.isArray(v)) return v.length === 1 && v[0] === String(target);
  if (typeof v === "boolean") return v === (target === true || target === "true");
  return String(v) === String(target);
}

/**
 * The questions currently visible for a rating + answers. A follow-up is visible
 * only when its parent is visible too, so chains collapse cleanly when an
 * earlier answer changes.
 */
export function visibleQuestions(
  outletQuestions: Question[],
  rating: number | null,
  answers: Answers,
): Question[] {
  const byId = new Map(outletQuestions.map((q) => [q.id, q]));
  const memo = new Map<string, boolean>();

  const isVisible = (q: Question, depth = 0): boolean => {
    if (memo.has(q.id)) return memo.get(q.id)!;
    let ok = inRatingBand(q, rating);
    if (ok && q.show_if) {
      const parent = byId.get(q.show_if.question_id);
      ok = !!parent && depth < 8 && isVisible(parent, depth + 1) && evaluateShowIf(q.show_if, answers);
    }
    memo.set(q.id, ok);
    return ok;
  };

  return outletQuestions.filter((q) => isVisible(q));
}

export function isAnswered(q: Question, v: AnswerValue | undefined): boolean {
  if (v === undefined || v === null) return false;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === "string") return v.trim().length > 0;
  return true;
}

/** Drop answers to questions that are no longer visible (e.g. rating changed). */
export function pruneAnswers(visible: Question[], answers: Answers): Answers {
  const keep = new Set(visible.map((q) => q.id));
  return Object.fromEntries(Object.entries(answers).filter(([id]) => keep.has(id)));
}

/** Server-side validation of a submission against the outlet's question set. */
export function validateAnswers(
  outletQuestions: Question[],
  rating: number,
  answers: Answers,
  validProductIds: Set<string>,
): { ok: true; visible: Question[]; answers: Answers } | { ok: false; error: string } {
  const visible = visibleQuestions(outletQuestions, rating, answers);
  const cleaned = pruneAnswers(visible, answers);
  for (const q of visible) {
    const v = cleaned[q.id];
    if (q.is_required && !isAnswered(q, v)) return { ok: false, error: `Missing answer: ${q.prompt.en}` };
    if (v === undefined) continue;
    const optionIds = new Set(q.options.map((o) => o.id));
    switch (q.type) {
      case "single":
      case "emoji":
        if (typeof v !== "string" || !optionIds.has(v)) return { ok: false, error: "Invalid choice" };
        break;
      case "multi":
        if (!Array.isArray(v) || v.some((x) => !optionIds.has(x))) return { ok: false, error: "Invalid choice" };
        break;
      case "products":
        if (!Array.isArray(v) || v.some((x) => !validProductIds.has(x))) return { ok: false, error: "Invalid product" };
        break;
      case "stars":
        if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 5) return { ok: false, error: "Invalid rating" };
        break;
      case "yes_no":
        if (typeof v !== "boolean") return { ok: false, error: "Invalid answer" };
        break;
      case "short_text":
      case "long_text":
        if (typeof v !== "string" || v.length > (q.type === "short_text" ? 200 : 2000))
          return { ok: false, error: "Answer too long" };
        break;
    }
  }
  return { ok: true, visible, answers: cleaned };
}
