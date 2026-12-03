import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { differenceInHours } from "date-fns";
import { fmt } from "@/lib/dates";
import { ChatsCircleIcon, MagnifyingGlassIcon } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@/lib/supabase/server";
import { parseFilters } from "@/lib/filters";
import { maskPhone } from "@/lib/phone";
import { PLACEMENT_LABEL, STATUS_LABEL, type ReviewStatus, type Sentiment } from "@/lib/types";
import { Badge, Card, EmptyState, LinkButton, PageHeader, PageSkeleton, Select, Stars, inputCls } from "@/components/admin/ui";
import { FilterBar } from "@/components/admin/filter-bar";
import { sentimentTone, statusTone } from "@/components/admin/tones";
import { cn, shortOutletName } from "@/lib/utils";

export const metadata = { title: "Reviews" };
const PAGE_SIZE = 25;


export default function ReviewsPage(props: PageProps<"/admin/reviews">) {
  return (
    <Suspense fallback={<PageSkeleton rows={10} />}>
      <Reviews searchParams={props.searchParams} />
    </Suspense>
  );
}

const clean = (s: string) => s.replace(/[%,()*\\"]/g, " ").trim().slice(0, 60);

async function Reviews({ searchParams }: { searchParams: PageProps<"/admin/reviews">["searchParams"] }) {
  await connection(); // date ranges are relative to "now"
  const sp = await searchParams;
  const filters = parseFilters(sp, "90d");
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined)) ?? "";
  const q = clean(one("q"));
  const rating = one("rating");
  const status = one("status");
  const sentiment = one("sentiment");
  const page = Math.max(1, Number(one("page")) || 1);

  const supabase = await createClient();
  const { data: outlets } = await supabase.from("outlets").select("id, name").order("name");

  let customerIds: string[] | null = null;
  if (q) {
    const digits = q.replace(/\D/g, "");
    const ors = [`name.ilike.%${q}%`];
    if (digits.length >= 3) ors.push(`phone_e164.ilike.%${digits}%`);
    const { data } = await supabase.from("customers").select("id").or(ors.join(",")).limit(300);
    customerIds = (data ?? []).map((c) => c.id);
  }

  let query = supabase
    .from("reviews")
    .select(
      "id, rating, comment, sentiment, status, placement, created_at, topics, outlets(name), customers(name, phone_e164)",
      { count: "exact" },
    )
    .gte("created_at", filters.from.toISOString())
    .lte("created_at", filters.to.toISOString())
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (filters.outlet) query = query.eq("outlet_id", filters.outlet);
  if (rating === "neg") query = query.lte("rating", 2);
  else if (rating === "pos") query = query.gte("rating", 4);
  else if (/^[1-5]$/.test(rating)) query = query.eq("rating", Number(rating));
  if (status === "open") query = query.neq("status", "resolved");
  else if (status in STATUS_LABEL) query = query.eq("status", status as ReviewStatus);
  if (["positive", "neutral", "negative"].includes(sentiment)) query = query.eq("sentiment", sentiment as Sentiment);
  if (q) {
    const parts = [`comment.ilike.%${q}%`];
    if (customerIds?.length) parts.push(`customer_id.in.(${customerIds.join(",")})`);
    query = query.or(parts.join(","));
  }

  const { data: reviews, count } = await query;
  const now = new Date();
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const qs = (patch: Record<string, string | number | null>) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string") next.set(k, v);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) next.delete(k);
      else next.set(k, String(v));
    }
    return `?${next.toString()}`;
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Reviews"
        description="Every piece of feedback, with answers, handling notes and status."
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

      <form className="flex flex-wrap items-center gap-2" role="search">
        {Object.entries(sp)
          .filter(([k, v]) => ["outlet", "range", "from", "to"].includes(k) && typeof v === "string")
          .map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v as string} />
          ))}
        <div className="relative min-w-60 flex-1 md:max-w-sm">
          <MagnifyingGlassIcon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input
            name="q"
            defaultValue={q}
            placeholder="Search name, phone or comment…"
            aria-label="Search reviews"
            className={cn(inputCls, "pl-9")}
          />
        </div>
        <Select name="rating" defaultValue={rating} aria-label="Rating" className="w-auto">
          <option value="">Any rating</option>
          <option value="neg">Negative (1-2★)</option>
          <option value="pos">Positive (4-5★)</option>
          {[5, 4, 3, 2, 1].map((r) => (
            <option key={r} value={r}>
              {r} star{r > 1 ? "s" : ""}
            </option>
          ))}
        </Select>
        <Select name="status" defaultValue={status} aria-label="Status" className="w-auto">
          <option value="">Any status</option>
          <option value="open">Open (not resolved)</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Select name="sentiment" defaultValue={sentiment} aria-label="Sentiment" className="w-auto">
          <option value="">Any sentiment</option>
          <option value="positive">Positive</option>
          <option value="neutral">Neutral</option>
          <option value="negative">Negative</option>
        </Select>
        <button type="submit" className="h-9 rounded-lg bg-brand px-4 text-[13.5px] font-semibold text-white hover:bg-brand-deep">
          Apply
        </button>
        {(q || rating || status || sentiment) && (
          <Link href={qs({ q: null, rating: null, status: null, sentiment: null, page: null })} className="px-2 text-[13px] font-semibold text-muted hover:text-ink">
            Clear
          </Link>
        )}
      </form>

      <Card className="overflow-hidden">
        {!reviews?.length ? (
          <EmptyState
            icon={<ChatsCircleIcon size={22} />}
            title="No reviews match"
            body="Try clearing a filter or widening the date range."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-[13.5px]">
              <thead className="bg-surface text-left text-[12px] text-muted">
                <tr>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Customer</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Rating</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Review</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Outlet</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Sentiment</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Status</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-semibold">Submitted</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map((r) => (
                  <tr
                    key={r.id}
                    className={cn(
                      "group relative border-t border-line transition-colors hover:bg-surface",
                      r.rating <= 2 && r.status !== "resolved" && "shadow-[inset_3px_0_0_var(--bad)]",
                    )}
                  >
                    <td className="px-5 py-3">
                      <Link href={`/admin/reviews/${r.id}`} className="font-semibold text-ink after:absolute after:inset-0 group-hover:text-brand">
                        {r.customers?.name}
                      </Link>
                      <p className="font-mono text-[12px] text-muted tabular">{r.customers && maskPhone(r.customers.phone_e164)}</p>
                    </td>
                    <td className="px-3 py-3">
                      <Stars value={r.rating} size={13} />
                    </td>
                    <td className="max-w-[320px] px-3 py-3">
                      <p className={cn("line-clamp-2", r.comment ? "text-ink-2" : "italic text-muted")}>
                        {r.comment ?? "No written comment"}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-ink">{shortOutletName(r.outlets?.name)}</p>
                      <p className="text-[12px] text-muted">{PLACEMENT_LABEL[r.placement]}</p>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={sentimentTone[r.sentiment]} className="capitalize">
                        {r.sentiment}
                      </Badge>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={statusTone[r.status]}>{STATUS_LABEL[r.status]}</Badge>
                      {r.rating <= 2 && r.status !== "resolved" && (() => {
                        const h = differenceInHours(now, new Date(r.created_at));
                        return (
                          <p className={cn("mt-1 text-[11.5px] font-semibold", h >= 72 ? "text-bad" : h >= 24 ? "text-warn" : "text-muted")}>
                            Open {h < 24 ? `${Math.max(1, h)}h` : `${Math.floor(h / 24)}d`}
                          </p>
                        );
                      })()}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right text-ink-2">
                      {fmt(new Date(r.created_at), "d MMM yyyy")}
                      <p className="text-[12px] text-muted">{fmt(new Date(r.created_at), "h:mm a")}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-line px-5 py-3 text-[13px] text-muted">
          <span>
            {total === 0 ? "0 reviews" : `${(page - 1) * PAGE_SIZE + 1}-${Math.min(page * PAGE_SIZE, total)} of ${total}`}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <LinkButton href={qs({ page: page - 1 })} variant="secondary" scroll={false}>
                Previous
              </LinkButton>
            )}
            {page < pages && (
              <LinkButton href={qs({ page: page + 1 })} variant="secondary" scroll={false}>
                Next
              </LinkButton>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
