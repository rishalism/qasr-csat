import { cn } from "@/lib/utils";

/**
 * Placeholder Qasar Laban lockup: geometric Q mark + display wordmark.
 * Replace with the official logo SVG (public/brand/logo.svg) when available.
 */
export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-ink", className)}>
      <span
        aria-hidden
        className="relative grid size-8 place-items-center rounded-[10px] bg-brand font-display text-[17px] font-bold leading-none text-white shadow-[var(--shadow-brand)]"
      >
        Q
        <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-star ring-2 ring-white" />
      </span>
      {!compact && (
        <span className="font-display text-[17px] font-semibold tracking-tight">
          Qasar <span className="text-brand">Laban</span>
        </span>
      )}
      <span className="sr-only">Qasar Laban</span>
    </span>
  );
}
