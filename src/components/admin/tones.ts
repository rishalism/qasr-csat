import type { ReviewStatus, Sentiment } from "@/lib/types";

export const statusTone: Record<ReviewStatus, "bad" | "warn" | "good"> = { new: "bad", in_review: "warn", resolved: "good" };
export const sentimentTone: Record<Sentiment, "good" | "neutral" | "bad"> = {
  positive: "good",
  neutral: "neutral",
  negative: "bad",
};
