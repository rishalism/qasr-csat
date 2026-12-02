import { t, type I18nText, type QuestionOption, type QuestionType } from "@/lib/types";

export type AnswerSnapshot = { type: QuestionType; prompt: I18nText; options: QuestionOption[] };

/** Human-readable answer from a stored question snapshot + value. */
export function formatAnswer(snap: AnswerSnapshot, value: unknown, productNames: Map<string, string>, withEmoji = true): string {
  const opt = (id: string) => snap.options.find((o) => o.id === id);
  const label = (id: string) => {
    const o = opt(id);
    if (!o) return id;
    return withEmoji && o.emoji ? `${o.emoji} ${t(o.label)}` : t(o.label);
  };
  switch (snap.type) {
    case "single":
    case "emoji":
      return label(String(value));
    case "multi":
      return (value as string[]).map(label).join(", ");
    case "products":
      return (value as string[]).map((id) => productNames.get(id) ?? "Removed product").join(", ");
    case "yes_no":
      return value ? "Yes" : "No";
    case "stars":
      return `${value} / 5`;
    default:
      return String(value);
  }
}
