import type { Database } from "@/lib/supabase/database.types";

export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
export type Enums<T extends keyof Database["public"]["Enums"]> = Database["public"]["Enums"][T];

export type QuestionType = Enums<"question_type">;
export type Placement = Enums<"qr_placement">;
export type ReviewStatus = Enums<"review_status">;
export type Sentiment = Enums<"sentiment">;
export type StaffRole = Enums<"staff_role">;

export type Locale = "en" | "ml" | "ar";
export type I18nText = { en: string; ml?: string; ar?: string };

export type Polarity = "pos" | "neg";

export interface QuestionOption {
  id: string;
  label: I18nText;
  emoji?: string;
  polarity?: Polarity;
  topic?: string;
}

export type ShowIfOp = "equals" | "not_equals" | "includes";
export interface ShowIf {
  question_id: string;
  op: ShowIfOp;
  value: string | boolean;
}

export interface Question {
  id: string;
  outlet_id: string | null;
  type: QuestionType;
  prompt: I18nText;
  options: QuestionOption[];
  is_required: boolean;
  is_enabled: boolean;
  sort_order: number;
  rating_min: number;
  rating_max: number;
  show_if: ShowIf | null;
}

/** Answer values by question type:
 *  single/emoji -> option id, multi/products -> string[], stars -> number,
 *  yes_no -> boolean, short_text/long_text -> string */
export type AnswerValue = string | string[] | number | boolean;
export type Answers = Record<string, AnswerValue | undefined>;

export interface Product {
  id: string;
  name: I18nText;
  category: string | null;
  emoji: string | null;
  image_url: string | null;
}

export const PLACEMENT_LABEL: Record<Placement, string> = {
  table: "Table",
  counter: "Billing counter",
  takeaway: "Takeaway packaging",
  delivery: "Delivery packaging",
  other: "Other",
};

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  single: "Single choice",
  multi: "Multiple selection",
  emoji: "Emoji selection",
  stars: "Star rating",
  yes_no: "Yes / No",
  short_text: "Short text",
  long_text: "Long text",
  products: "Product picker",
};

export const STATUS_LABEL: Record<ReviewStatus, string> = {
  new: "New",
  in_review: "Under review",
  resolved: "Resolved",
};

export const ROLE_LABEL: Record<StaffRole, string> = {
  super_admin: "Super Admin",
  manager: "Manager",
  outlet_manager: "Outlet Manager",
};

export function t(text: I18nText | null | undefined, locale: Locale = "en"): string {
  if (!text) return "";
  return text[locale] || text.en;
}
