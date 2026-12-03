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
import {
  AvgRatingTrend,
  ProductFeedback,
  RatingDistribution,
  ReviewsOverTime,
  ScansVsReviews,
  SentimentDonut,
  SentimentTrend,
  Sparkline,
  type ProductRow,
  type SeriesPoint,
} from "@/components/admin/charts";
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

  const sentiment = stats.series.reduce(
    (acc, s) => ({ positive: acc.positive + s.positive, neutral: acc.neutral + s.neutral, negative: acc.negative + s.negative }),
    { positive: 0, neutral: 0, negative: 0 },
  );
  const conversion = stats.total_scans ? Math.round((k.total / stats.total_scans) * 100) : null;
  const share = (n: number) => (k.total ? n / k.total : 0);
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
            <Kpi label="Total reviews" value={k.total} prev={p.total}>
              <Sparkline data={stats.series} dataKey="reviews" />
            </Kpi>
            <Kpi label="Average rating" value={k.avg_rating ?? 0} prev={p.avg_rating ?? 0} decimals={2} suffix="★">
              <Sparkline data={stats.series} dataKey="avg_rating" />
            </Kpi>
            <Kpi label="QR scans" value={stats.total_scans} note={conversion === null ? undefined : `${conversion}% left a review`}>
              <Sparkline data={stats.series} dataKey="scans" color="var(--viz-alt)" />
            </Kpi>
            <Kpi label="Customers" value={k.customers} prev={p.customers}>
              <ShareBar label={`${(k.total / Math.max(k.customers, 1)).toFixed(1)} reviews each`} />
            </Kpi>
            <Kpi label="5-star reviews" value={k.five_star} prev={p.five_star}>
              <ShareBar value={share(k.five_star)} color="var(--viz-pos)" label={`${Math.round(share(k.five_star) * 100)}% of reviews`} />
            </Kpi>
            <Kpi label="Negative (1-2★)" value={k.negative} prev={p.negative} invert>
              <ShareBar value={share(k.negative)} color="var(--viz-neg)" label={`${Math.round(share(k.negative) * 100)}% of reviews`} />
            </Kpi>
          </section>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card className="flex flex-col lg:col-span-8">
              <CardHeader title="Reviews over time" description={`Per ${stats.bucket}, ${k.total} reviews in this period`} />
              <div className="flex-1 px-2 pb-3 pt-3">
                <ReviewsOverTime data={stats.series} bucket={stats.bucket} />
              </div>
            </Card>

            <Card className="lg:col-span-4">
              <CardHeader title="Sentiment" description="Rule-based sentiment of each review" />
              <div className="px-5 pb-4 pt-5">
                <SentimentDonut {...sentiment} />
              </div>
            </Card>

            <Card className="flex flex-col lg:col-span-4">
              <CardHeader title="Rating distribution" description="Reviews by star rating" />
              <div className="flex-1 px-3 pb-3 pt-2">
                <RatingDistribution data={stats.distribution} />
              </div>
            </Card>

            <Card className="flex flex-col lg:col-span-4">
              <CardHeader
                title="Average rating"
                description={k.avg_rating ? `Per ${stats.bucket}; line marks the ${k.avg_rating.toFixed(2)} period average` : `Per ${stats.bucket}`}
              />
              <div className="flex-1 px-2 pb-3 pt-3">
                <AvgRatingTrend data={stats.series} bucket={stats.bucket} average={k.avg_rating} />
              </div>
            </Card>

            <Card className="flex flex-col lg:col-span-4">
              <CardHeader
                title="Needs attention"
                description={`${k.unresolved_negative ?? 0} unresolved negative in this period`}
                action={
                  <Link href="/admin/reviews?rating=neg&status=open" className="text-[13px] font-medium text-brand hover:underline">
                    View all
                  </Link>
                }
              />
              {(attention ?? []).length === 0 ? (
                <EmptyState icon={<CheckCircleIcon size={22} weight="fill" />} title="All caught up" body="No unresolved 1-2 star reviews." />
              ) : (
                <ul className="mt-2 flex flex-col divide-y divide-line px-5 pb-2">
                  {(attention ?? []).slice(0, 4).map((r) => (
                    <li key={r.id}>
                      <Link href={`/admin/reviews/${r.id}`} className="group flex flex-col gap-0.5 py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[13px] font-medium text-ink group-hover:text-brand">{r.customers?.name}</span>
                          <Stars value={r.rating} size={11} />
                        </div>
                        <p className="line-clamp-1 text-[12.5px] text-ink-2">{r.comment ?? "No comment left"}</p>
                        <p className="text-[11.5px] text-muted">
                          {r.outlets?.name} · {formatDistanceToNowStrict(new Date(r.created_at), { addSuffix: true })}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="lg:col-span-8">
              <CardHeader
                title="Outlet performance"
                description={`Ranked by average rating · ${stats.active_outlets} active outlet${stats.active_outlets === 1 ? "" : "s"}`}
              />
              <div className="overflow-x-auto px-5 pb-4 pt-3">
                <table className="w-full min-w-[520px] text-[13px]">
                  <thead>
                    <tr className="text-left text-[11.5px] font-medium text-muted">
                      <th className="pb-2 font-medium">Outlet</th>
                      <th className="pb-2 font-medium">Avg rating</th>
                      <th className="pb-2 text-right font-medium">Reviews</th>
                      <th className="pb-2 text-right font-medium">5★</th>
                      <th className="pb-2 text-right font-medium">Negative</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.outlets.map((o) => (
                      <tr key={o.id} className="border-t border-line">
                        <td className="py-2.5 pr-3">
                          <Link href={`/admin/outlets/${o.id}`} className="font-medium text-ink hover:text-brand">
                            {o.name}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <span className="w-9 font-mono tabular">{o.avg_rating?.toFixed(2) ?? "-"}</span>
                            <span className="h-1.5 w-28 overflow-hidden rounded-full bg-surface-2">
                              <span className="block h-full rounded-full bg-viz-pos" style={{ width: `${((o.avg_rating ?? 0) / 5) * 100}%` }} />
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 text-right font-mono tabular">{o.reviews}</td>
                        <td className="py-2.5 text-right font-mono tabular">{o.five_star}</td>
                        <td className={cn("py-2.5 text-right font-mono tabular", o.negative > 0 && "text-bad")}>
                          {o.negative}
                          <span className="ml-1 text-muted">({o.reviews ? Math.round((o.negative / o.reviews) * 100) : 0}%)</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="lg:col-span-4">
              <CardHeader title="Rating by QR placement" description="Average stars where the code was scanned" />
              <div className="px-5 pb-5 pt-4">
                {stats.placements.length ? (
                  <ul className="flex flex-col gap-3 pt-1">
                    {[...stats.placements]
                      .sort((x, y) => y.avg_rating - x.avg_rating)
                      .map((pl) => (
                        <li
                          key={pl.placement}
                          className="grid grid-cols-[8.5rem_1fr_2.75rem] items-center gap-3 text-[13px]"
                          title={`${pl.reviews} reviews`}
                        >
                          <span className="truncate text-ink-2">{PLACEMENT_LABEL[pl.placement]}</span>
                          <span className="h-2 overflow-hidden rounded-full bg-surface-2">
                            <span className="block h-full rounded-full bg-viz-pos" style={{ width: `${(pl.avg_rating / 5) * 100}%` }} />
                          </span>
                          <span className="text-right font-mono text-ink tabular">{pl.avg_rating.toFixed(2)}</span>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <EmptyState title="No placement data yet" />
                )}
              </div>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader title="Positive vs negative feedback" description={`Sentiment per ${stats.bucket}`} />
              <div className="px-4 pb-3 pt-3">
                <SentimentTrend data={stats.series} bucket={stats.bucket} />
              </div>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader
                title="QR scans vs reviews"
                description={conversion === null ? "No scans recorded" : `${stats.total_scans} scans, ${conversion}% turned into a review`}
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
                <ul className="flex flex-col gap-3 px-5 pb-5 pt-4">
                  {complaints.map(([topic, n]) => (
                    <li key={topic} className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-3 text-[13px]">
                      <span className="truncate text-ink-2">{TOPIC_LABEL[topic] ?? topic}</span>
                      <span className="h-2 overflow-hidden rounded-full bg-surface-2">
                        <span className="block h-full rounded-full bg-viz-neg" style={{ width: `${(n / complaintMax) * 100}%` }} />
                      </span>
                      <span className="text-right font-mono text-ink tabular">{n}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="No complaints in this period" />
              )}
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
  note,
  children,
}: {
  label: string;
  value: number;
  prev?: number;
  decimals?: number;
  suffix?: string;
  invert?: boolean;
  note?: string;
  children?: React.ReactNode;
}) {
  const delta = prev === undefined ? null : value - prev;
  const up = delta !== null && delta > 0;
  const good = delta === null || delta === 0 ? null : invert ? !up : up;
  return (
    <Card className="flex flex-col px-4 pb-3 pt-3.5">
      <p className="text-[12.5px] text-muted">{label}</p>
      <div className="mt-1.5 flex items-baseline justify-between gap-2">
        <p className="text-[24px] font-semibold leading-none tracking-tight text-ink tabular">
          {value.toFixed(decimals)}
          {suffix && <span className="ml-0.5 text-[15px] text-star">{suffix}</span>}
        </p>
        {delta !== null && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 text-[11.5px] font-medium tabular",
              good === null ? "text-muted" : good ? "text-good" : "text-bad",
            )}
            title="Change vs previous period"
          >
            {delta === 0 ? (
              <ArrowRightIcon size={11} weight="bold" />
            ) : up ? (
              <ArrowUpRightIcon size={11} weight="bold" />
            ) : (
              <ArrowDownRightIcon size={11} weight="bold" />
            )}
            {delta > 0 ? "+" : ""}
            {delta.toFixed(decimals)}
          </span>
        )}
      </div>
      {note && <p className="mt-1 text-[11.5px] text-muted">{note}</p>}
      <div className="mt-auto pt-3">{children}</div>
    </Card>
  );
}

/** Part-of-whole meter for a KPI tile; omit `value` for a caption only. */
function ShareBar({ value, color, label }: { value?: number; color?: string; label: string }) {
  return (
    <div className="flex h-9 flex-col justify-end gap-1.5">
      {value !== undefined && (
        <span className="block h-1.5 overflow-hidden rounded-full bg-surface-2">
          <span className="block h-full rounded-full" style={{ width: `${Math.round(value * 100)}%`, background: color }} />
        </span>
      )}
      <p className="text-[11.5px] text-muted">{label}</p>
    </div>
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
          <Skeleton key={i} className="h-[124px] rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Skeleton className="h-80 rounded-xl lg:col-span-8" />
        <Skeleton className="h-80 rounded-xl lg:col-span-4" />
      </div>
    </div>
  );
}
