import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { fmt } from "@/lib/dates";
import { ArrowDownRightIcon, ArrowUpRightIcon, QuotesIcon } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/auth/session";
import { parseFilters } from "@/lib/filters";
import { TOPIC_LABEL } from "@/lib/sentiment/lexicon";
import { Card, CardHeader, EmptyState, PageHeader, PageSkeleton, Stars } from "@/components/admin/ui";
import { FilterBar } from "@/components/admin/filter-bar";
import { TopicTrend } from "@/components/admin/charts";
import { cn } from "@/lib/utils";

export const metadata = { title: "Insights" };

export default function InsightsPage(props: PageProps<"/admin/insights">) {
  return (
    <Suspense fallback={<PageSkeleton rows={8} />}>
      <Insights searchParams={props.searchParams} />
    </Suspense>
  );
}

const label = (k: string) => TOPIC_LABEL[k] ?? k;

async function Insights({ searchParams }: { searchParams: PageProps<"/admin/insights">["searchParams"] }) {
  await connection();
  const [, sp] = await Promise.all([getStaff(), searchParams]);
  const filters = parseFilters(sp, "90d");
  const span = filters.to.getTime() - filters.from.getTime();
  const prevFrom = new Date(filters.from.getTime() - span);
  const ids = (filters.outlet ? [filters.outlet] : null) as unknown as string[];
  const db = await createClient();

  const [{ data: outlets }, { data: cur }, { data: prev }, { data: quoteRows }] = await Promise.all([
    db.from("outlets").select("id, name").order("name"),
    db.rpc("insight_topics", { p_outlet_ids: ids, p_from: filters.from.toISOString(), p_to: filters.to.toISOString() }),
    db.rpc("insight_topics", { p_outlet_ids: ids, p_from: prevFrom.toISOString(), p_to: filters.from.toISOString() }),
    (() => {
      let q = db
        .from("reviews")
        .select("id, rating, comment, topics, created_at, outlets(name), customers(name)")
        .not("comment", "is", null)
        .lte("rating", 3)
        .gte("created_at", filters.from.toISOString())
        .lte("created_at", filters.to.toISOString())
        .order("created_at", { ascending: false })
        .limit(300);
      if (filters.outlet) q = q.eq("outlet_id", filters.outlet);
      return q;
    })(),
  ]);

  const sum = (rows: typeof cur, complaint: boolean) => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) if (r.complaint === complaint) m.set(r.topic, (m.get(r.topic) ?? 0) + r.n);
    return m;
  };
  const complaints = sum(cur, true);
  const praise = sum(cur, false);
  const prevComplaints = sum(prev, true);
  const totalComplaints = [...complaints.values()].reduce((a, b) => a + b, 0);
  const topComplaints = [...complaints.entries()].sort((a, b) => b[1] - a[1]);
  const topPraise = [...praise.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const praiseMax = topPraise[0]?.[1] ?? 1;

  // Weekly trend for the four biggest complaints
  const trendTopics = topComplaints.slice(0, 4).map(([k, n]) => ({ key: k, label: label(k), total: n }));
  const weeks = new Map<string, Record<string, string | number>>();
  for (const r of cur ?? []) {
    if (!r.complaint || !trendTopics.some((t) => t.key === r.topic)) continue;
    const w = weeks.get(r.week) ?? { week: r.week };
    w[r.topic] = (Number(w[r.topic]) || 0) + r.n;
    weeks.set(r.week, w);
  }
  const trend = [...weeks.values()]
    .sort((a, b) => String(a.week).localeCompare(String(b.week)))
    .map((w) => Object.fromEntries([["week", w.week], ...trendTopics.map((t) => [t.key, w[t.key] ?? 0])]));

  // Outlet x topic matrix
  const outletList = (outlets ?? []).filter((o) => !filters.outlet || o.id === filters.outlet);
  const matrix = new Map<string, number>();
  for (const r of cur ?? []) if (r.complaint) matrix.set(`${r.topic}|${r.outlet_id}`, (matrix.get(`${r.topic}|${r.outlet_id}`) ?? 0) + r.n);
  const matrixMax = Math.max(1, ...matrix.values());
  const worstOutlet = (topic: string) => {
    let best: { name: string; n: number } | null = null;
    for (const o of outletList) {
      const n = matrix.get(`${topic}|${o.id}`) ?? 0;
      if (!best || n > best.n) best = { name: o.name.replace("Qasar Laban ", ""), n };
    }
    return best && best.n > 0 ? best : null;
  };

  const quotesFor = (topic: string) => (quoteRows ?? []).filter((r) => r.topics.includes(topic)).slice(0, 3);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Insights"
        description="Recurring themes from star ratings, picked answers and written comments."
        actions={<FilterBar outlets={outlets ?? []} outlet={filters.outlet} range={filters.range} from={filters.from.toISOString()} to={filters.to.toISOString()} />}
      />

      {totalComplaints === 0 && praise.size === 0 ? (
        <Card>
          <EmptyState title="Not enough feedback yet" body="Insights appear once customers start picking answers and leaving comments." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader title="Top complaints" description={`From ${totalComplaints} mentions in 1-3★ reviews, compared with the previous period`} />
            <div className="overflow-x-auto px-5 pb-4 pt-3">
              <table className="w-full min-w-[460px] text-[13.5px]">
                <thead>
                  <tr className="text-left text-[12px] text-muted">
                    <th className="pb-2 font-semibold">Topic</th>
                    <th className="pb-2 text-right font-semibold">Mentions</th>
                    <th className="pb-2 text-right font-semibold">Share</th>
                    <th className="pb-2 text-right font-semibold">Change</th>
                    <th className="pb-2 pl-4 font-semibold">Most at</th>
                  </tr>
                </thead>
                <tbody>
                  {topComplaints.slice(0, 8).map(([k, n]) => {
                    const before = prevComplaints.get(k) ?? 0;
                    const delta = n - before;
                    const worst = worstOutlet(k);
                    return (
                      <tr key={k} className="border-t border-line">
                        <td className="py-2.5 font-medium">{label(k)}</td>
                        <td className="py-2.5 text-right font-mono tabular">{n}</td>
                        <td className="py-2.5 text-right font-mono text-ink-2 tabular">{Math.round((n / totalComplaints) * 100)}%</td>
                        <td className={cn("py-2.5 text-right font-mono tabular", delta > 0 ? "text-bad" : delta < 0 ? "text-good" : "text-muted")}>
                          <span className="inline-flex items-center gap-0.5">
                            {delta > 0 ? <ArrowUpRightIcon size={12} weight="bold" /> : delta < 0 ? <ArrowDownRightIcon size={12} weight="bold" /> : null}
                            {delta > 0 ? `+${delta}` : delta}
                          </span>
                        </td>
                        <td className="py-2.5 pl-4 text-ink-2">{worst ? `${worst.name} (${worst.n})` : "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader title="What customers love" description="Topics in 4-5★ reviews" />
            <ul className="flex flex-col gap-2.5 px-5 pb-5 pt-4">
              {topPraise.map(([k, n]) => (
                <li key={k} className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-3 text-[13px]">
                  <span className="truncate font-medium text-ink-2">{label(k)}</span>
                  <span className="h-2.5">
                    <span className="block h-full rounded-r-[4px] bg-viz-pos" style={{ width: `${(n / praiseMax) * 100}%` }} />
                  </span>
                  <span className="text-right font-mono tabular">{n}</span>
                </li>
              ))}
            </ul>
          </Card>

          {trend.length > 1 && (
            <Card className="lg:col-span-12">
              <CardHeader title="Complaint trend" description="Weekly mentions of the four biggest complaints" />
              <div className="px-4 pb-3 pt-3">
                <TopicTrend data={trend} topics={trendTopics} />
              </div>
            </Card>
          )}

          {!filters.outlet && outletList.length > 1 && (
            <Card className="lg:col-span-12">
              <CardHeader title="Complaints by outlet" description="Where each problem shows up. Darker means more mentions." />
              <div className="overflow-x-auto px-5 pb-5 pt-3">
                <table className="w-full min-w-[520px] border-separate border-spacing-1 text-[13px]">
                  <thead>
                    <tr className="text-left text-[12px] text-muted">
                      <th className="font-semibold">Topic</th>
                      {outletList.map((o) => (
                        <th key={o.id} className="text-center font-semibold">
                          {o.name.replace("Qasar Laban ", "")}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {topComplaints.slice(0, 8).map(([k]) => (
                      <tr key={k}>
                        <td className="pr-3 font-medium text-ink-2">{label(k)}</td>
                        {outletList.map((o) => {
                          const n = matrix.get(`${k}|${o.id}`) ?? 0;
                          const strength = n / matrixMax;
                          return (
                            <td
                              key={o.id}
                              className={cn("h-9 rounded-md text-center font-mono tabular", strength > 0.55 ? "text-white" : "text-ink")}
                              style={{ background: n ? `color-mix(in oklab, var(--viz-neg) ${Math.round(12 + strength * 78)}%, var(--canvas))` : "var(--surface)" }}
                            >
                              {n || ""}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          <section aria-labelledby="h-words" className="flex flex-col gap-3 lg:col-span-12">
            <h2 id="h-words" className="text-[15px] font-semibold">
              In customers&rsquo; words
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {topComplaints.slice(0, 3).map(([k]) => (
                <Card key={k} className="flex flex-col">
                  <CardHeader title={label(k)} />
                  <ul className="flex flex-col gap-3 px-5 pb-5 pt-3">
                    {quotesFor(k).length ? (
                      quotesFor(k).map((r) => (
                        <li key={r.id}>
                          <Link href={`/admin/reviews/${r.id}`} className="group block">
                            <p className="flex gap-2 text-[13.5px] text-ink group-hover:text-brand">
                              <QuotesIcon size={14} weight="fill" className="mt-0.5 shrink-0 text-line-strong" aria-hidden />
                              {r.comment}
                            </p>
                            <p className="mt-1 flex items-center gap-2 pl-6 text-[12px] text-muted">
                              <Stars value={r.rating} size={10} /> {r.customers?.name}, {r.outlets?.name.replace("Qasar Laban ", "")},{" "}
                              {fmt(new Date(r.created_at), "d MMM")}
                            </p>
                          </Link>
                        </li>
                      ))
                    ) : (
                      <li className="text-[13px] text-muted">No written comments on this yet.</li>
                    )}
                  </ul>
                </Card>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
