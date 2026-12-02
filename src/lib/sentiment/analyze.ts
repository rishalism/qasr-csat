import type { Answers, Polarity, Question, Sentiment } from "@/lib/types";
import { NEGATIVE, NEGATORS, POSITIVE, TOPICS } from "./lexicon";

export interface SentimentInput {
  rating: number;
  texts: string[];
  /** polarity/topic tags from selected options */
  tags: { polarity?: Polarity; topic?: string }[];
}

export interface SentimentResult {
  sentiment: Sentiment;
  score: number;
  topics: string[];
}

/** Interface so an ML/LLM analyzer can replace the rule engine later. */
export type Analyzer = (input: SentimentInput) => SentimentResult;

const norm = (s: string) => s.toLowerCase().normalize("NFKC");

function tokenize(text: string): string[] {
  return norm(text)
    .replace(/[.,!?;:()"“”'’]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function phraseHits(text: string, phrases: string[]): string[] {
  const t = ` ${norm(text)} `;
  return phrases.filter((p) => (p.includes(" ") || /[^\x00-\x7F]/.test(p) ? t.includes(p) : false));
}

/** Score a free-text comment: +1 per positive word, -1 per negative, negation flips. */
export function scoreText(text: string): number {
  const tokens = tokenize(text);
  const pos = new Set(POSITIVE.filter((w) => !w.includes(" ")));
  const neg = new Set(NEGATIVE.filter((w) => !w.includes(" ")));
  const negators = new Set(NEGATORS);
  let score = 0;
  let flipFor = 0;
  for (const tok of tokens) {
    if (negators.has(tok)) {
      flipFor = 3;
      continue;
    }
    let s = 0;
    if (pos.has(tok)) s = 1;
    else if (neg.has(tok)) s = -1;
    if (s !== 0 && flipFor > 0) {
      s = -s;
      flipFor = 0;
    } else if (flipFor > 0) {
      flipFor--;
    }
    score += s;
  }
  // multi-word phrases and non-latin script (substring match)
  score += phraseHits(text, POSITIVE).length;
  score -= phraseHits(text, NEGATIVE).length;
  return score;
}

export function detectTopics(text: string): string[] {
  const tokens = new Set(tokenize(text));
  const lower = ` ${norm(text)} `;
  const found: string[] = [];
  for (const [topic, words] of Object.entries(TOPICS)) {
    if (words.some((w) => (w.includes(" ") || /[^\x00-\x7F]/.test(w) ? lower.includes(w) : tokens.has(w)))) {
      found.push(topic);
    }
  }
  return found;
}

export const analyze: Analyzer = ({ rating, texts, tags }) => {
  // rating anchors the result: 1 -> -2, 3 -> 0, 5 -> +2
  let score = (rating - 3) * 1.0;
  const joined = texts.filter(Boolean).join(" . ");
  const textScore = joined ? scoreText(joined) : 0;
  score += Math.max(-2, Math.min(2, textScore)) * 0.6;
  for (const tag of tags) {
    if (tag.polarity === "pos") score += 0.3;
    if (tag.polarity === "neg") score -= 0.4;
  }

  let sentiment: Sentiment;
  if (score >= 0.75) sentiment = "positive";
  else if (score <= -0.75) sentiment = "negative";
  else sentiment = "neutral";
  // A 1-2 star review is never labelled positive, a 5 star never negative.
  if (rating <= 2 && sentiment === "positive") sentiment = "neutral";
  if (rating === 5 && sentiment === "negative") sentiment = "neutral";

  const topics = new Set<string>();
  for (const tag of tags) if (tag.topic) topics.add(tag.topic);
  if (joined) for (const tp of detectTopics(joined)) topics.add(tp);

  return { sentiment, score: Math.round(score * 100) / 100, topics: [...topics] };
};

/** Build analyzer input from a submission. */
export function sentimentInputFrom(rating: number, visible: Question[], answers: Answers): SentimentInput {
  const texts: string[] = [];
  const tags: SentimentInput["tags"] = [];
  for (const q of visible) {
    const v = answers[q.id];
    if (v === undefined) continue;
    if ((q.type === "short_text" || q.type === "long_text") && typeof v === "string") texts.push(v);
    const ids = Array.isArray(v) ? v : typeof v === "string" ? [v] : [];
    for (const id of ids) {
      const opt = q.options.find((o) => o.id === id);
      if (opt && (opt.polarity || opt.topic)) tags.push({ polarity: opt.polarity, topic: opt.topic });
    }
  }
  return { rating, texts, tags };
}
