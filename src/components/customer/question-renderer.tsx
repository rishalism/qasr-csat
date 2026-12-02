"use client";

import { motion, useReducedMotion } from "motion/react";
import { CheckIcon } from "@phosphor-icons/react";
import type { AnswerValue, Product, Question } from "@/lib/types";
import { t } from "@/lib/types";
import { cn } from "@/lib/utils";
import { DessertTile } from "./dessert-tile";
import { StarRater } from "./star-rater";

type Props = {
  question: Question;
  value: AnswerValue | undefined;
  products: Product[];
  onChange: (v: AnswerValue | undefined) => void;
  /** advance immediately (single-tap types) */
  onAutoAdvance: () => void;
};

function haptic() {
  try {
    navigator.vibrate?.(8);
  } catch {}
}

const tap = { scale: 0.96 };

export function QuestionRenderer(props: Props) {
  switch (props.question.type) {
    case "emoji":
      return <EmojiChoice {...props} />;
    case "single":
      return <SingleChoice {...props} />;
    case "multi":
      return <MultiChoice {...props} />;
    case "products":
      return <ProductPicker {...props} />;
    case "yes_no":
      return <YesNo {...props} />;
    case "stars":
      return (
        <div className="pt-6">
          <StarRater
            size="md"
            label={t(props.question.prompt)}
            value={typeof props.value === "number" ? props.value : null}
            onChange={(v) => {
              props.onChange(v);
              setTimeout(props.onAutoAdvance, 450);
            }}
          />
        </div>
      );
    case "short_text":
    case "long_text":
      return <TextAnswer {...props} />;
  }
}

function EmojiChoice({ question, value, onChange, onAutoAdvance }: Props) {
  const reduce = useReducedMotion();
  const cols = question.options.length <= 3 ? "grid-cols-3" : "grid-cols-2";
  return (
    <div role="radiogroup" aria-label={t(question.prompt)} className={cn("grid gap-3", cols)}>
      {question.options.map((o, i) => {
        const on = value === o.id;
        return (
          <motion.button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            whileTap={tap}
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            onClick={() => {
              haptic();
              onChange(o.id);
              setTimeout(onAutoAdvance, 380);
            }}
            className={cn(
              "flex min-h-28 flex-col items-center justify-center gap-2 rounded-[24px] border-2 px-3 py-4 transition-colors duration-200",
              on ? "border-brand bg-brand-soft" : "border-line bg-white hover:border-line-strong",
            )}
          >
            <motion.span
              className="text-[44px] leading-none"
              animate={on && !reduce ? { scale: [1, 1.3, 1.1], rotate: [0, -10, 0] } : { scale: 1 }}
              transition={{ duration: 0.45 }}
            >
              {o.emoji}
            </motion.span>
            <span className={cn("text-[15px] font-semibold", on ? "text-brand-deep" : "text-ink")}>{t(o.label)}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

function SingleChoice({ question, value, onChange, onAutoAdvance }: Props) {
  return (
    <div role="radiogroup" aria-label={t(question.prompt)} className="flex flex-col gap-2.5">
      {question.options.map((o) => {
        const on = value === o.id;
        return (
          <motion.button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            whileTap={tap}
            onClick={() => {
              haptic();
              onChange(o.id);
              setTimeout(onAutoAdvance, 320);
            }}
            className={cn(
              "flex min-h-14 items-center gap-3 rounded-full border-2 px-5 text-left text-[16px] font-semibold transition-colors",
              on ? "border-brand bg-brand-soft text-brand-deep" : "border-line bg-white text-ink hover:border-line-strong",
            )}
          >
            {o.emoji && <span className="text-2xl">{o.emoji}</span>}
            <span className="flex-1">{t(o.label)}</span>
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full border-2 transition-[background-color,border-color]",
                on ? "border-brand bg-brand text-white" : "border-line-strong",
              )}
            >
              {on && <CheckIcon size={14} weight="bold" />}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

function MultiChoice({ question, value, onChange }: Props) {
  const selected = Array.isArray(value) ? value : [];
  const toggle = (id: string) => {
    haptic();
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    onChange(next.length ? next : undefined);
  };
  return (
    <div role="group" aria-label={t(question.prompt)} className="flex flex-wrap gap-2.5">
      {question.options.map((o) => {
        const on = selected.includes(o.id);
        return (
          <motion.button
            key={o.id}
            type="button"
            aria-pressed={on}
            whileTap={tap}
            layout
            onClick={() => toggle(o.id)}
            className={cn(
              "inline-flex min-h-12 items-center gap-2 rounded-full border-2 px-4 text-[15px] font-semibold transition-colors",
              on ? "border-brand bg-brand text-white shadow-[var(--shadow-brand)]" : "border-line bg-white text-ink hover:border-line-strong",
            )}
          >
            {o.emoji && <span className="text-lg leading-none">{o.emoji}</span>}
            {t(o.label)}
            {on && <CheckIcon size={14} weight="bold" />}
          </motion.button>
        );
      })}
    </div>
  );
}

function ProductPicker({ question, value, onChange, products }: Props) {
  const selected = Array.isArray(value) ? value : [];
  const toggle = (id: string) => {
    haptic();
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    onChange(next.length ? next : undefined);
  };
  return (
    <div role="group" aria-label={t(question.prompt)} className="grid grid-cols-2 gap-3">
      {products.map((p, i) => {
        const on = selected.includes(p.id);
        return (
          <motion.button
            key={p.id}
            type="button"
            aria-pressed={on}
            whileTap={tap}
            onClick={() => toggle(p.id)}
            className={cn(
              "group relative overflow-hidden rounded-[24px] border-2 bg-white text-left transition-colors",
              on ? "border-brand" : "border-line",
            )}
          >
            <DessertTile
              src={p.image_url}
              emoji={p.emoji}
              alt={t(p.name)}
              index={i}
              className="aspect-[16/11] w-full"
              emojiClassName="text-[44px]"
            />
            <span className="flex min-h-12 items-center px-3.5 text-[15px] font-semibold text-ink">{t(p.name)}</span>
            <span
              className={cn(
                "absolute right-2.5 top-2.5 grid size-7 place-items-center rounded-full border-2 transition-[background-color,border-color,transform]",
                on ? "scale-100 border-white bg-brand text-white" : "scale-90 border-white/90 bg-white/70",
              )}
            >
              {on && <CheckIcon size={14} weight="bold" />}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

function YesNo({ question, value, onChange, onAutoAdvance }: Props) {
  const opts = [
    { v: true, label: "Yes", emoji: "🙌" },
    { v: false, label: "No", emoji: "🤔" },
  ];
  return (
    <div role="radiogroup" aria-label={t(question.prompt)} className="grid grid-cols-2 gap-3">
      {opts.map(({ v, label, emoji }) => {
        const on = value === v;
        return (
          <motion.button
            key={label}
            type="button"
            role="radio"
            aria-checked={on}
            whileTap={tap}
            onClick={() => {
              haptic();
              onChange(v);
              setTimeout(onAutoAdvance, 350);
            }}
            className={cn(
              "flex min-h-32 flex-col items-center justify-center gap-2 rounded-[24px] border-2 text-[17px] font-bold transition-colors",
              on ? "border-brand bg-brand-soft text-brand-deep" : "border-line bg-white text-ink hover:border-line-strong",
            )}
          >
            <span className="text-[44px] leading-none">{emoji}</span>
            {label}
          </motion.button>
        );
      })}
    </div>
  );
}

function TextAnswer({ question, value, onChange }: Props) {
  const text = typeof value === "string" ? value : "";
  const long = question.type === "long_text";
  const max = long ? 2000 : 200;
  const id = `q-${question.id}`;
  return (
    <div className="flex flex-col gap-3">
      <label htmlFor={id} className="sr-only">
        {t(question.prompt)}
      </label>
      {long ? (
        <textarea
          id={id}
          value={text}
          maxLength={max}
          rows={4}
          placeholder="Type here, or tap a suggestion…"
          onChange={(e) => onChange(e.target.value || undefined)}
          className="w-full resize-none rounded-[20px] border-2 border-line bg-white px-4 py-3.5 text-[16px] text-ink placeholder:text-muted focus:border-brand focus:outline-none"
        />
      ) : (
        <input
          id={id}
          value={text}
          maxLength={max}
          placeholder="Type here…"
          onChange={(e) => onChange(e.target.value || undefined)}
          className="h-14 w-full rounded-full border-2 border-line bg-white px-5 text-[16px] text-ink placeholder:text-muted focus:border-brand focus:outline-none"
        />
      )}
      {question.options.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {question.options.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => {
                haptic();
                const s = t(o.label);
                onChange(text ? (text.includes(s) ? text : `${text.trim()} ${s}`) : s);
              }}
              className="min-h-10 rounded-full bg-surface px-3.5 text-[14px] font-medium text-ink-2 transition-colors hover:bg-surface-2"
            >
              + {t(o.label)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
