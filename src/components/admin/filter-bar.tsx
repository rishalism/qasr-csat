"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { fmt } from "@/lib/dates";
import { CircleNotchIcon } from "@phosphor-icons/react";
import { RANGE_PRESETS, type RangeKey } from "@/lib/filters";
import { cn } from "@/lib/utils";
import { Select, inputCls } from "./ui";

export function FilterBar({
  outlets,
  outlet,
  range,
  from,
  to,
  showOutlet = true,
}: {
  outlets: { id: string; name: string }[];
  outlet: string | null;
  range: RangeKey;
  from: string;
  to: string;
  showOutlet?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [customFrom, setCustomFrom] = useState(fmt(new Date(from), "yyyy-MM-dd"));
  const [customTo, setCustomTo] = useState(fmt(new Date(to), "yyyy-MM-dd"));

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    next.delete("page");
    start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  return (
    <div className="flex flex-wrap items-center gap-2" aria-busy={pending}>
      {showOutlet && outlets.length > 1 && (
        <Select
          aria-label="Outlet"
          value={outlet ?? ""}
          onChange={(e) => update({ outlet: e.target.value || null })}
          className="w-auto min-w-44"
        >
          <option value="">All outlets</option>
          {outlets.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </Select>
      )}
      <div role="group" aria-label="Date range" className="inline-flex h-9 rounded-lg bg-surface-2 p-0.5">
        {RANGE_PRESETS.map((p) => (
          <button
            key={p.key}
            type="button"
            aria-pressed={range === p.key}
            onClick={() => update({ range: p.key, from: null, to: null })}
            className={cn(
              "rounded-md px-3 text-[13px] font-semibold transition-colors",
              range === p.key ? "bg-canvas text-ink shadow-[0_1px_2px_rgb(var(--shadow-tint)/0.08)]" : "text-muted hover:text-ink",
            )}
          >
            {p.key.toUpperCase()}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={range === "custom"}
          onClick={() => update({ range: "custom", from: customFrom, to: customTo })}
          className={cn(
            "rounded-md px-3 text-[13px] font-semibold transition-colors",
            range === "custom" ? "bg-canvas text-ink shadow-[0_1px_2px_rgb(var(--shadow-tint)/0.08)]" : "text-muted hover:text-ink",
          )}
        >
          Custom
        </button>
      </div>
      {range === "custom" && (
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            aria-label="From date"
            value={customFrom}
            max={customTo}
            onChange={(e) => {
              setCustomFrom(e.target.value);
              if (e.target.value) update({ range: "custom", from: e.target.value, to: customTo });
            }}
            className={cn(inputCls, "w-auto")}
          />
          <span className="text-[13px] text-muted">to</span>
          <input
            type="date"
            aria-label="To date"
            value={customTo}
            min={customFrom}
            onChange={(e) => {
              setCustomTo(e.target.value);
              if (e.target.value) update({ range: "custom", from: customFrom, to: e.target.value });
            }}
            className={cn(inputCls, "w-auto")}
          />
        </div>
      )}
      {pending && <CircleNotchIcon size={16} className="animate-spin text-muted" aria-label="Loading" />}
    </div>
  );
}
