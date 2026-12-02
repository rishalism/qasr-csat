"use client";

import { fmt } from "@/lib/dates";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TipProps = { active?: boolean; payload?: ReadonlyArray<{ payload?: any }> };

export interface SeriesPoint {
  date: string;
  reviews: number;
  avg_rating: number | null;
  positive: number;
  neutral: number;
  negative: number;
  scans: number;
}

const axisTick = { fill: "var(--muted)", fontSize: 12 };
const fmtDate = (bucket: "day" | "week") => (d: string) => fmt(new Date(d), bucket === "week" ? "d MMM" : "d MMM");

function TipShell({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="min-w-40 rounded-lg border border-line bg-canvas px-3 py-2 text-[12.5px] shadow-[var(--shadow-lift)]">
      <p className="mb-1 font-semibold text-ink">{title}</p>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between gap-4 text-ink-2">
          <span className="flex items-center gap-1.5">
            {r.color && <span className="size-2 rounded-[2px]" style={{ background: r.color }} />}
            {r.label}
          </span>
          <span className="font-mono font-semibold text-ink tabular">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-ink-2">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-[3px] w-3.5 rounded-full"
            style={{ background: i.color }}
            aria-hidden
          />
          {i.label}
        </span>
      ))}
    </div>
  );
}

/** Reviews per bucket, single series (title names it, so no legend). */
export function ReviewsOverTime({ data, bucket }: { data: SeriesPoint[]; bucket: "day" | "week" }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="rv-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--viz-pos)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--viz-pos)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--viz-grid)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={fmtDate(bucket)} tick={axisTick} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ stroke: "var(--line-strong)", strokeWidth: 1 }}
            content={({ active, payload }: TipProps) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as SeriesPoint;
              return (
                <TipShell
                  title={fmt(new Date(p.date), bucket === "week" ? "'Week of' d MMM" : "EEE, d MMM")}
                  rows={[
                    { label: "Reviews", value: String(p.reviews), color: "var(--viz-pos)" },
                    { label: "Avg rating", value: p.avg_rating ? p.avg_rating.toFixed(2) : "-" },
                  ]}
                />
              );
            }}
          />
          <Area
            type="monotone"
            dataKey="reviews"
            stroke="var(--viz-pos)"
            strokeWidth={2}
            fill="url(#rv-fill)"
            activeDot={{ r: 4.5, stroke: "var(--canvas)", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Positive / neutral / negative per bucket. Diverging roles: blue, gray midpoint, red. */
export function SentimentTrend({ data, bucket }: { data: SeriesPoint[]; bucket: "day" | "week" }) {
  const items = [
    { key: "positive", label: "Positive", color: "var(--viz-pos)" },
    { key: "neutral", label: "Neutral", color: "var(--viz-mid)" },
    { key: "negative", label: "Negative", color: "var(--viz-neg)" },
  ] as const;
  return (
    <div className="flex flex-col gap-3">
      <Legend items={items.map((i) => ({ label: i.label, color: i.color }))} />
      <div className="h-56 w-full">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 4, right: 8, left: -18, bottom: 0 }} barCategoryGap="18%">
            <CartesianGrid stroke="var(--viz-grid)" vertical={false} />
            <XAxis dataKey="date" tickFormatter={fmtDate(bucket)} tick={axisTick} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
            <Tooltip
              cursor={{ fill: "var(--surface-2)", opacity: 0.6 }}
              content={({ active, payload }: TipProps) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as SeriesPoint;
                return (
                  <TipShell
                    title={fmt(new Date(p.date), "EEE, d MMM")}
                    rows={items.map((i) => ({ label: i.label, value: String(p[i.key]), color: i.color }))}
                  />
                );
              }}
            />
            {items.map((i, idx) => (
              <Bar
                key={i.key}
                dataKey={i.key}
                stackId="s"
                fill={i.color}
                stroke="var(--canvas)"
                strokeWidth={1}
                radius={idx === items.length - 1 ? [3, 3, 0, 0] : 0}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Scans vs submitted reviews, same unit, one axis. */
export function ScansVsReviews({ data, bucket }: { data: SeriesPoint[]; bucket: "day" | "week" }) {
  return (
    <div className="flex flex-col gap-3">
      <Legend
        items={[
          { label: "QR scans", color: "var(--viz-alt)" },
          { label: "Reviews submitted", color: "var(--viz-pos)" },
        ]}
      />
      <div className="h-56 w-full">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid stroke="var(--viz-grid)" vertical={false} />
            <XAxis dataKey="date" tickFormatter={fmtDate(bucket)} tick={axisTick} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
            <Tooltip
              cursor={{ stroke: "var(--line-strong)", strokeWidth: 1 }}
              content={({ active, payload }: TipProps) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as SeriesPoint;
                const conv = p.scans ? Math.round((p.reviews / p.scans) * 100) : null;
                return (
                  <TipShell
                    title={fmt(new Date(p.date), "EEE, d MMM")}
                    rows={[
                      { label: "QR scans", value: String(p.scans), color: "var(--viz-alt)" },
                      { label: "Reviews", value: String(p.reviews), color: "var(--viz-pos)" },
                      { label: "Conversion", value: conv === null ? "-" : `${conv}%` },
                    ]}
                  />
                );
              }}
            />
            <Line type="monotone" dataKey="scans" stroke="var(--viz-alt)" strokeWidth={2} dot={false} activeDot={{ r: 4.5, stroke: "var(--canvas)", strokeWidth: 2 }} />
            <Line type="monotone" dataKey="reviews" stroke="var(--viz-pos)" strokeWidth={2} dot={false} activeDot={{ r: 4.5, stroke: "var(--canvas)", strokeWidth: 2 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export interface ProductRow {
  id: string;
  name: string;
  emoji: string | null;
  mentions: number;
  avg_rating: number | null;
  positive: number;
  negative: number;
}

/** Diverging bars: negative mentions left (red), positive right (blue). */
export function ProductFeedback({ data }: { data: ProductRow[] }) {
  const rows = data.map((d) => ({ ...d, label: `${d.emoji ?? ""} ${d.name}`.trim(), neg: -d.negative }));
  const raw = Math.max(1, ...data.map((d) => Math.max(d.positive, d.negative)));
  const step = Math.max(1, Math.ceil(raw / 2 / 5) * 5);
  const max = step * 2;
  const ticks = [-max, -step, 0, step, max];
  return (
    <div className="flex flex-col gap-3">
      <Legend
        items={[
          { label: "Loved (4-5 ★)", color: "var(--viz-pos)" },
          { label: "Disliked (1-2 ★)", color: "var(--viz-neg)" },
        ]}
      />
      <div className="w-full" style={{ height: Math.max(160, rows.length * 40 + 24) }}>
        <ResponsiveContainer>
          <BarChart data={rows} layout="vertical" stackOffset="sign" margin={{ top: 0, right: 16, left: 8, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid stroke="var(--viz-grid)" horizontal={false} />
            <XAxis type="number" domain={[-max, max]} ticks={ticks} tickFormatter={(v: number) => String(Math.abs(v))} tick={axisTick} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="label" width={150} tick={{ fill: "var(--ink-2)", fontSize: 13 }} tickLine={false} axisLine={false} />
            <ReferenceLine x={0} stroke="var(--line-strong)" />
            <Tooltip
              cursor={{ fill: "var(--surface-2)", opacity: 0.6 }}
              content={({ active, payload }: TipProps) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as ProductRow & { label: string };
                return (
                  <TipShell
                    title={p.label}
                    rows={[
                      { label: "Mentions", value: String(p.mentions) },
                      { label: "Avg rating", value: p.avg_rating?.toFixed(2) ?? "-" },
                      { label: "Loved", value: String(p.positive), color: "var(--viz-pos)" },
                      { label: "Disliked", value: String(p.negative), color: "var(--viz-neg)" },
                    ]}
                  />
                );
              }}
            />
            <Bar dataKey="neg" stackId="p" fill="var(--viz-neg)" radius={[4, 0, 0, 4]} />
            <Bar dataKey="positive" stackId="p" fill="var(--viz-pos)" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Weekly counts for up to 4 complaint topics. Categorical slots in fixed order (validated). */
export function TopicTrend({ data, topics }: { data: Record<string, string | number>[]; topics: { key: string; label: string; total: number }[] }) {
  const colors = ["var(--viz-c1)", "var(--viz-c2)", "var(--viz-c3)", "var(--viz-c4)"];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-ink-2">
        {topics.map((tp, i) => (
          <span key={tp.key} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-[3px] w-3.5 rounded-full" style={{ background: colors[i] }} aria-hidden />
            {tp.label}
            <span className="font-mono text-muted tabular">{tp.total}</span>
          </span>
        ))}
      </div>
      <div className="h-60 w-full">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 4, right: 12, left: -18, bottom: 0 }}>
            <CartesianGrid stroke="var(--viz-grid)" vertical={false} />
            <XAxis dataKey="week" tickFormatter={(d: string) => fmt(new Date(d), "d MMM")} tick={axisTick} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
            <Tooltip
              cursor={{ stroke: "var(--line-strong)", strokeWidth: 1 }}
              content={({ active, payload }: TipProps) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as Record<string, string | number>;
                return (
                  <TipShell
                    title={`Week of ${fmt(new Date(String(p.week)), "d MMM")}`}
                    rows={topics.map((tp, i) => ({ label: tp.label, value: String(p[tp.key] ?? 0), color: colors[i] }))}
                  />
                );
              }}
            />
            {topics.map((tp, i) => (
              <Line
                key={tp.key}
                type="monotone"
                dataKey={tp.key}
                stroke={colors[i]}
                strokeWidth={2}
                dot={{ r: 3, strokeWidth: 0, fill: colors[i] }}
                activeDot={{ r: 5, stroke: "var(--canvas)", strokeWidth: 2 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
