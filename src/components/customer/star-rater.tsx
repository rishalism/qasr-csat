"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { StarIcon } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

function haptic(ms = 8) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* unsupported */
  }
}

/**
 * Large interactive 1-5 stars. Tap, drag/slide across, or use arrow keys.
 * Calls onChange on release (or key), and onPreview while scrubbing.
 */
export function StarRater({
  value,
  onChange,
  onPreview,
  size = "lg",
  label = "Rating",
}: {
  value: number | null;
  onChange: (v: number) => void;
  onPreview?: (v: number | null) => void;
  size?: "lg" | "md";
  label?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [burst, setBurst] = useState(0);
  const dragging = useRef(false);
  const shown = hover ?? value ?? 0;
  const px = size === "lg" ? 56 : 40;

  const fromX = (clientX: number) => {
    const el = ref.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const ratio = (clientX - r.left) / r.width;
    return Math.min(5, Math.max(1, Math.ceil(ratio * 5)));
  };

  const preview = (v: number | null) => {
    if (v !== hover) {
      if (v) haptic(5);
      setHover(v);
      onPreview?.(v);
    }
  };

  const commit = (v: number) => {
    haptic(12);
    setBurst((b) => b + 1);
    setHover(null);
    onPreview?.(null);
    onChange(v);
  };

  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={label}
      className="relative flex touch-none select-none items-center justify-between gap-1"
      onPointerDown={(e) => {
        dragging.current = true;
        (e.target as Element).setPointerCapture?.(e.pointerId);
        preview(fromX(e.clientX));
      }}
      onPointerMove={(e) => {
        if (dragging.current || e.pointerType === "mouse") preview(fromX(e.clientX));
      }}
      onPointerUp={(e) => {
        if (!dragging.current) return;
        dragging.current = false;
        const v = fromX(e.clientX);
        if (v) commit(v);
      }}
      onPointerLeave={() => {
        if (!dragging.current) preview(null);
      }}
      onPointerCancel={() => {
        dragging.current = false;
        preview(null);
      }}
    >
      {[1, 2, 3, 4, 5].map((n) => {
        const active = n <= shown;
        const isValue = value === n && hover === null;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            tabIndex={value === n || (value === null && n === 1) ? 0 : -1}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                e.preventDefault();
                const v = Math.min(5, (value ?? 0) + 1);
                commit(v);
                (e.currentTarget.parentElement?.children[v - 1] as HTMLElement)?.focus();
              } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                e.preventDefault();
                const v = Math.max(1, (value ?? 2) - 1);
                commit(v);
                (e.currentTarget.parentElement?.children[v - 1] as HTMLElement)?.focus();
              } else if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                commit(n);
              }
            }}
            className="relative grid place-items-center rounded-full p-1 outline-offset-4"
            style={{ width: px + 12, height: px + 12 }}
          >
            <motion.span
              className="grid place-items-center"
              animate={
                reduce
                  ? { opacity: active ? 1 : 0.9 }
                  : { scale: active ? (isValue ? 1.12 : 1.06) : 1, rotate: active ? (n % 2 ? -6 : 6) : 0 }
              }
              transition={{ type: "spring", stiffness: 420, damping: 16, delay: reduce ? 0 : active ? n * 0.025 : 0 }}
            >
              <StarIcon
                size={px}
                weight={active ? "fill" : "regular"}
                className={cn("transition-colors duration-200", active ? "text-star drop-shadow-[0_6px_10px_rgb(245_179_1/0.35)]" : "text-line-strong")}
              />
            </motion.span>
            <AnimatePresence>
              {!reduce && isValue && (
                <Sparkles key={`${burst}-${n}`} />
              )}
            </AnimatePresence>
          </button>
        );
      })}
    </div>
  );
}

function Sparkles() {
  const bits = Array.from({ length: 7 });
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      {bits.map((_, i) => {
        const angle = (i / bits.length) * Math.PI * 2;
        return (
          <motion.span
            key={i}
            className="absolute left-1/2 top-1/2 -ml-[3px] -mt-[3px] size-1.5 rounded-full"
            style={{ background: i % 2 ? "var(--star)" : "var(--brand)" }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            animate={{ x: Math.cos(angle) * 38, y: Math.sin(angle) * 38, opacity: 0, scale: 0.4 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          />
        );
      })}
    </span>
  );
}
