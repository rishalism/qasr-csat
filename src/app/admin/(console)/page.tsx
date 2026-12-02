import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { formatDistanceToNowStrict } from "date-fns";
import { ArrowDownRightIcon, ArrowRightIcon, ArrowUpRightIcon, CheckCircleIcon } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/auth/session";
import { outletScope, parseFilters } from "@/lib/filters";
import { PLACEMENT_LABEL, type Placement } from "@/lib/types";
import { TOPIC_LABEL } from "@/lib/sentiment/lexicon";
import { Card, CardHeader, EmptyState, PageHeader, Skeleton, Stars } from "@/components/admin/ui";
import { FilterBar } from "@/components/admin/filter-bar";
import { ProductFeedback, ReviewsOverTime, ScansVsReviews, SentimentTrend, type ProductRow, type SeriesPoint } from "@/components/admin/charts";
import { cn } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

interface Kpis {
  total: number;
  avg_rating: number | null;
  customers: number;
  five_star: number;
  negative: number;
  unresolved_negative?: number;
}
interface Stats {
  bucket: "day" | "week";
  kpis: Kpis;
  previous: Kpis;
  active_outlets: number;
  series: SeriesPoint[];
  distribution: { rating: number; count: number }[];
  outlets: { id: string; name: string; city: string; reviews: number; avg_rating: number | null; negative: number; five_star: number }[];
  products: ProductRow[];
  placements: { placement: Placement; reviews: number; avg_rating: number }[];
  total_scans: number;
}

export default function DashboardPage(props: PageProps<"/admin">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  await connection(); // date ranges are relative to "now"
  const [staff, sp] = await Promise.all([getStaff(), searchParams]);
  const filters = parseFilters(sp);
  const supabase = await createClient();

  const [{ data: outlets }, { data: raw, error }, { data: attention }, { data: topicRows }] = await Promise.all([
    supabase.from("outlets").select("id, name").order("name"),
    supabase.rpc("dashboard_stats", {
      p_outlet_ids: outletScope(filters) as string[], // null = all outlets in scope (RLS)
      p_from: filters.from.toISOString(),
      p_to: filters.to.toISOString(),
    }),
    (() => {
      let q = supabase
        .from("reviews")
        .select("id, rating, comment, created_at, status, outlets(name), customers(name)")
        .lte("rating", 2)
        .neq("status", "resolved")
        .order("created_at", { ascending: false })
        .limit(5);
      if (filters.outlet) q = q.eq("outlet_id", filters.outlet);
      return q;
    })(),
    (() => {
      let q = supabase
        .from("reviews")
        .select("topics, rating")
        .lte("rating", 3)
        .gte("created_at", filters.from.toISOString())
        .lte("created_at", filters.to.toISOString());
      if (filters.outlet) q = q.eq("outlet_id", filters.outlet);
      return q;
    })(),
  ]);

  if (error || !raw) {
    return (
      <Card>
        <EmptyState title="Could not load the dashboard" body={error?.message ?? "Please refresh the page."} />
      </Card>
    );
  }
  const stats = raw as unknown as Stats;
  const k = stats.kpis;
  const p = stats.previous;

  const complaintCounts = new Map<string, number>();
  for (const r of topicRows ?? []) for (const t of r.topics) complaintCounts.set(t, (complaintCounts.get(t) ?? 0) + 1);
  const complaints = [...complaintCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const complaintMax = complaints[0]?.[1] ?? 1;

  const totalDist = stats.distribution.reduce((s, d) => s + d.count, 0) || 1;
  const conversion = stats.total_scans ? Math.round((k.total / stats.total_scans) * 100) : null;
  const firstName = staff.fullName.split(" ")[0];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Hello, ${firstName}`}
        description="How customers felt about their desserts across your outlets."
        actions={
          <FilterBar
            outlets={outlets ?? []}
            outlet={filters.outlet}
            range={filters.range}
            from={filters.from.toISOString()}
            to={filters.to.toISOString()}
          />
        }
      />

      {k.total === 0 ? (
        <Card>
          <EmptyState
            title="No reviews in this period"
            body="Try a wider date range, or place QR codes on tables and counters to start collecting feedback."
          />
        </Card>
      ) : (
        <>
          <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Kpi label="Total reviews" value={k.total} prev={p.total} />
            <Kpi label="Average rating" value={k.avg_rating ?? 0} prev={p.avg_rating ?? 0} decimals={2} suffix="★" />
            <Kpi label="Customers" value={k.customers} prev={p.customers} />
            <Kpi label="5-star reviews" value={k.five_star} prev={p.five_star} />
            <Kpi label="Negative (1-2★)" value={k.negative} prev={p.negative} invert />
            <Kpi label="Active outlets" value={stats.active_outlets} />
          </section>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-8">
              <CardHeader title="Reviews over time" description={`Per ${stats.bucket}, ${k.total} reviews in this period`} />
              <div className="px-2 pb-3 pt-2">
                <ReviewsOverTime data={stats.series} bucket={stats.bucket} />
              </div>
            </Card>

            <Card className="flex flex-col lg:col-span-4">
              <CardHeader
                title="Needs attention"
                description={`${k.unresolved_negative ?? 0} unresolved negative in this period`}
                action={
                  <Link href="/admin/reviews?rating=neg&status=open" className="text-[13px] font-semibold text-brand hover:underline">
                    View all
                  </Link>
                }
              />
              {(attention ?? []).length === 0 ? (
                <EmptyState icon={<CheckCircleIcon size={22} weight="fill" />} title="All caught up" body="No unresolved 1-2 star reviews." />
              ) : (
                <ul className="mt-2 flex flex-col px-2 pb-2">
                  {(attention ?? []).map((r) => (
                    <li key={r.id}>
                      <Link
                        href={`/admin/reviews/${r.id}`}
                        className="flex flex-col gap-1 rounded-lg px-3 py-2.5 transition-colors hover:bg-surface"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[13.5px] font-semibold text-ink">{r.customers?.name}</span>
                          <Stars value={r.rating} size={12} />
                        </div>
                        <p className="line-clamp-1 text-[13px] text-ink-2">{r.comment ?? "No comment left"}</p>
                        <p className="text-[12px] text-muted">
                          {r.outlets?.name} · {formatDistanceToNowStrict(new Date(r.created_at), { addSuffix: true })}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="lg:col-span-4">
              <CardHeader title="Rating distribution" />
              <ul className="flex flex-col gap-2.5 px-5 pb-5 pt-4">
                {[...stats.distribution].reverse().map((d) => {
                  const pct = Math.round((d.count / totalDist) * 100);
                  const color = d.rating >= 4 ? "var(--viz-pos)" : d.rating === 3 ? "var(--viz-mid)" : "var(--viz-neg)";
                  return (
                    <li key={d.rating} className="grid grid-cols-[2.5rem_1fr_4.5rem] items-center gap-3 text-[13px]">
                      <span className="font-semibold text-ink-2">{d.rating} ★</span>
                      <span className="h-2.5">
                        <span
                          className="block h-full rounded-r-[4px]"
                          style={{ width: `${Math.max(pct, d.count ? 2 : 0)}%`, background: color }}
                        />
                      </span>
                      <span className="text-right font-mono text-ink tabular">
                        {d.count} <span className="text-muted">({pct}%)</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>

            <Card className="lg:col-span-8">
              <CardHeader title="Outlet performance" description="Ranked by average rating" />
              <div className="overflow-x-auto px-5 pb-4 pt-3">
                <table className="w-full min-w-[520px] text-[13.5px]">
                  <thead>
                    <tr className="text-left text-[12px] font-semibold text-muted">
                      <th className="pb-2 font-semibold">Outlet</th>
                      <th className="pb-2 font-semibold">Avg rating</th>
                      <th className="pb-2 text-right font-semibold">Reviews</th>
                      <th className="pb-2 text-right font-semibold">5★</th>
                      <th className="pb-2 text-right font-semibold">Negative</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.outlets.map((o) => (
                      <tr key={o.id} className="border-t border-line">
                        <td className="py-2.5 pr-3">
                          <Link href={`/admin/outlets/${o.id}`} className="font-semibold text-ink hover:text-brand">
                            {o.name}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <span className="w-9 font-mono font-semibold tabular">{o.avg_rating?.toFixed(2) ?? "-"}</span>
                            <span className="h-2 w-28">
                              <span
                                className="block h-full rounded-r-[4px] bg-viz-pos"
                                style={{ width: `${((o.avg_rating ?? 0) / 5) * 100}%` }}
                              />
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 text-right font-mono tabular">{o.reviews}</td>
                        <td className="py-2.5 text-right font-mono tabular">{o.five_star}</td>
                        <td className={cn("py-2.5 text-right font-mono tabular", o.negative > 0 && "text-bad")}>
                          {o.negative}
                          <span className="ml-1 text-muted">
                            ({o.reviews ? Math.round((o.negative / o.reviews) * 100) : 0}%)
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader title="Positive vs negative feedback" description="Rule-based sentiment of each review" />
              <div className="px-4 pb-3 pt-3">
                <SentimentTrend data={stats.series} bucket={stats.bucket} />
              </div>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader
                title="QR scans vs reviews"
                description={
                  conversion === null
                    ? "No scans recorded"
                    : `${stats.total_scans} scans, ${conversion}% turned into a review`
                }
              />
              <div className="px-4 pb-3 pt-3">
                <ScansVsReviews data={stats.series} bucket={stats.bucket} />
              </div>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader title="Product feedback" description="How often each dessert shows up in loved vs disliked reviews" />
              <div className="px-4 pb-4 pt-3">
                {stats.products.length ? (
                  <ProductFeedback data={stats.products} />
                ) : (
                  <EmptyState title="No product picks yet" body="Customers choose desserts in the feedback flow." />
                )}
              </div>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader title="Recurring complaints" description="Topics in 1-3 star reviews" />
              {complaints.length ? (
                <ul className="flex flex-col gap-2.5 px-5 pb-4 pt-4">
                  {complaints.map(([topic, n]) => (
                    <li key={topic} className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-3 text-[13px]">
                      <span className="truncate font-medium text-ink-2">{TOPIC_LABEL[topic] ?? topic}</span>
                      <span className="h-2.5">
                        <span className="block h-full rounded-r-[4px] bg-viz-neg" style={{ width: `${(n / complaintMax) * 100}%` }} />
                      </span>
                      <span className="text-right font-mono text-ink tabular">{n}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="No complaints in this period" />
              )}
              <div className="mx-5 mb-5 mt-1 border-t border-line pt-4">
                <p className="mb-2 text-[12px] font-semibold text-muted">By QR placement</p>
                <div className="grid grid-cols-2 gap-2">
                  {stats.placements.map((pl) => (
                    <div key={pl.placement} className="rounded-lg bg-surface px-3 py-2">
                      <p className="text-[12px] text-muted">{PLACEMENT_LABEL[pl.placement]}</p>
                      <p className="font-mono text-[14px] font-semibold text-ink tabular">
                        {pl.avg_rating.toFixed(2)}★ <span className="text-[12px] font-normal text-muted">· {pl.reviews}</span>
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function Kpi({
  label,
  value,
  prev,
  decimals = 0,
  suffix,
  invert,
}: {
  label: string;
  value: number;
  prev?: number;
  decimals?: number;
  suffix?: string;
  invert?: boolean;
}) {
  const delta = prev === undefined ? null : value - prev;
  const up = delta !== null && delta > 0;
  const good = delta === null || delta === 0 ? null : invert ? !up : up;
  return (
    <Card className="px-4 py-3.5">
      <p className="text-[12.5px] font-medium text-muted">{label}</p>
      <p className="mt-1 font-display text-[28px] font-bold leading-none tracking-tight text-ink tabular">
        {value.toFixed(decimals)}
        {suffix && <span className="ml-0.5 text-[18px] text-star">{suffix}</span>}
      </p>
      {delta !== null && (
        <p
          className={cn(
            "mt-2 inline-flex items-center gap-0.5 text-[12px] font-semibold",
            good === null ? "text-muted" : good ? "text-good" : "text-bad",
          )}
        >
          {delta === 0 ? (
            <ArrowRightIcon size={12} weight="bold" />
          ) : up ? (
            <ArrowUpRightIcon size={12} weight="bold" />
          ) : (
            <ArrowDownRightIcon size={12} weight="bold" />
          )}
          {delta > 0 ? "+" : ""}
          {delta.toFixed(decimals)}
          <span className="ml-1 font-normal text-muted">vs prev.</span>
        </p>
      )}
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <div className="flex items-end justify-between">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-9 w-80" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-[98px] rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Skeleton className="h-80 rounded-xl lg:col-span-8" />
        <Skeleton className="h-80 rounded-xl lg:col-span-4" />
      </div>
    </div>
  );
}
