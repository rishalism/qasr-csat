"use client";

import { fmt } from "@/lib/dates";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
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

const axisTick = { fill: "var(--muted)", fontSize: 11.5 };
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
    <div className="h-full min-h-64 w-full">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="rv-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--viz-pos)" stopOpacity={0.14} />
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
                strokeWidth={2}
                maxBarSize={24}
                radius={idx === items.length - 1 ? [4, 4, 0, 0] : 0}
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

/* ---------------------------------------------------------------- KPI sparkline */

/** Tiny trend line for a stat tile. No axes; the tile's number is the headline. */
export function Sparkline({
  data,
  dataKey,
  color = "var(--viz-pos)",
}: {
  data: SeriesPoint[];
  dataKey: "reviews" | "avg_rating" | "scans";
  color?: string;
}) {
  const id = `spark-${dataKey}`;
  return (
    <div className="h-9 w-full" aria-hidden>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 3, right: 2, left: 2, bottom: 1 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.14} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis hide domain={dataKey === "avg_rating" ? [1, 5] : [0, "auto"]} />
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={1.75}
            fill={`url(#${id})`}
            connectNulls
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------------------------------------------------------------- Sentiment donut */

/** Share of positive / neutral / negative reviews. Diverging roles; 2px surface gap between slices. */
export function SentimentDonut({ positive, neutral, negative }: { positive: number; neutral: number; negative: number }) {
  const total = positive + neutral + negative;
  const items = [
    { key: "positive", label: "Positive", value: positive, color: "var(--viz-pos)" },
    { key: "neutral", label: "Neutral", value: neutral, color: "var(--viz-mid)" },
    { key: "negative", label: "Negative", value: negative, color: "var(--viz-neg)" },
  ];
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  return (
    <div className="flex flex-col items-center gap-6">
      <div className="relative size-44 shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Tooltip
              content={({ active, payload }: TipProps) => {
                if (!active || !payload?.length) return null;
                const it = payload[0].payload as (typeof items)[number];
                return <TipShell title={it.label} rows={[{ label: "Reviews", value: `${it.value} (${pct(it.value)}%)`, color: it.color }]} />;
              }}
            />
            <Pie
              data={items}
              dataKey="value"
              nameKey="label"
              innerRadius="72%"
              outerRadius="100%"
              startAngle={90}
              endAngle={-270}
              stroke="var(--canvas)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {items.map((it) => (
                <Cell key={it.key} fill={it.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-[26px] font-semibold leading-none tracking-tight text-ink tabular">{pct(positive)}%</p>
            <p className="mt-1 text-[11.5px] text-muted">positive</p>
          </div>
        </div>
      </div>
      <ul className="flex w-full flex-col divide-y divide-line text-[13px]">
        {items.map((it) => (
          <li key={it.key} className="flex items-center justify-between gap-3 py-2">
            <span className="inline-flex items-center gap-2 text-ink-2">
              <span className="size-2.5 rounded-[3px]" style={{ background: it.color }} aria-hidden />
              {it.label}
            </span>
            <span className="whitespace-nowrap font-mono text-ink tabular">
              {it.value} <span className="text-muted">· {pct(it.value)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------------------------------------------------------- Rating distribution */

const ratingColor = (r: number) => (r >= 4 ? "var(--viz-pos)" : r === 3 ? "var(--viz-mid)" : "var(--viz-neg)");

/** One column per star value, colored by polarity (1-2 negative, 3 neutral, 4-5 positive). */
export function RatingDistribution({ data }: { data: { rating: number; count: number }[] }) {
  const total = data.reduce((s, d) => s + d.count, 0) || 1;
  const rows = [...data].sort((a, b) => a.rating - b.rating).map((d) => ({ ...d, label: `${d.rating}★` }));
  return (
    <div className="h-full min-h-52 w-full">
      <ResponsiveContainer>
        <BarChart data={rows} margin={{ top: 18, right: 4, left: 4, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid stroke="var(--viz-grid)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "var(--ink-2)", fontSize: 12 }} tickLine={false} axisLine={false} />
          <YAxis hide allowDecimals={false} />
          <Tooltip
            cursor={{ fill: "var(--surface-2)", opacity: 0.6 }}
            content={({ active, payload }: TipProps) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as (typeof rows)[number];
              return (
                <TipShell
                  title={`${d.rating} star${d.rating === 1 ? "" : "s"}`}
                  rows={[{ label: "Reviews", value: `${d.count} (${Math.round((d.count / total) * 100)}%)`, color: ratingColor(d.rating) }]}
                />
              );
            }}
          />
          <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false}>
            {rows.map((d) => (
              <Cell key={d.rating} fill={ratingColor(d.rating)} />
            ))}
            <LabelList
              dataKey="count"
              position="top"
              offset={6}
              style={{ fill: "var(--ink-2)", fontSize: 11.5, fontFamily: "var(--font-mono)" }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------------------------------------------------------------- Average rating trend */

/** Average star rating per bucket on a fixed 1-5 scale, with the period average as a reference. */
export function AvgRatingTrend({ data, bucket, average }: { data: SeriesPoint[]; bucket: "day" | "week"; average: number | null }) {
  return (
    <div className="h-full min-h-52 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -26, bottom: 0 }}>
          <CartesianGrid stroke="var(--viz-grid)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={fmtDate(bucket)} tick={axisTick} tickLine={false} axisLine={false} minTickGap={28} />
          <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={axisTick} tickLine={false} axisLine={false} />
          {average !== null && <ReferenceLine y={average} stroke="var(--line-strong)" />}
          <Tooltip
            cursor={{ stroke: "var(--line-strong)", strokeWidth: 1 }}
            content={({ active, payload }: TipProps) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as SeriesPoint;
              return (
                <TipShell
                  title={fmt(new Date(p.date), bucket === "week" ? "'Week of' d MMM" : "EEE, d MMM")}
                  rows={[
                    { label: "Avg rating", value: p.avg_rating ? p.avg_rating.toFixed(2) : "-", color: "var(--viz-pos)" },
                    { label: "Reviews", value: String(p.reviews) },
                  ]}
                />
              );
            }}
          />
          <Line
            type="monotone"
            dataKey="avg_rating"
            stroke="var(--viz-pos)"
            strokeWidth={2}
            connectNulls
            dot={false}
            activeDot={{ r: 4.5, stroke: "var(--canvas)", strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
