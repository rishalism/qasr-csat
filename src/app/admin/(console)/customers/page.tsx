import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { formatDistanceToNowStrict } from "date-fns";
import { fmt } from "@/lib/dates";
import { MagnifyingGlassIcon, UsersThreeIcon, WhatsappLogoIcon } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/auth/session";
import { maskPhone } from "@/lib/phone";
import { Badge, Card, EmptyState, LinkButton, PageHeader, PageSkeleton, RatingPill, Select, inputCls } from "@/components/admin/ui";
import { cn, shortOutletName } from "@/lib/utils";

export const metadata = { title: "Customers" };
const PAGE_SIZE = 30;

export default function CustomersPage(props: PageProps<"/admin/customers">) {
  return (
    <Suspense fallback={<PageSkeleton rows={10} />}>
      <Customers searchParams={props.searchParams} />
    </Suspense>
  );
}

const clean = (s: string) => s.replace(/[%,()*\\"]/g, " ").trim().slice(0, 60);
const SORTS = {
  recent: { col: "last_review_at", label: "Most recent" },
  reviews: { col: "reviews", label: "Most reviews" },
  low: { col: "avg_rating", label: "Lowest rating" },
} as const;

async function Customers({ searchParams }: { searchParams: PageProps<"/admin/customers">["searchParams"] }) {
  await connection();
  const [staff, sp] = await Promise.all([getStaff(), searchParams]);
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = clean(one("q"));
  const sort = (one("sort") in SORTS ? one("sort") : "recent") as keyof typeof SORTS;
  const segment = one("segment");
  const page = Math.max(1, Number(one("page")) || 1);

  const db = await createClient();
  let query = db
    .from("customer_stats")
    .select("*", { count: "exact" })
    .order(SORTS[sort].col, { ascending: sort === "low", nullsFirst: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) {
    const digits = q.replace(/\D/g, "");
    const ors = [`name.ilike.%${q}%`, `email.ilike.%${q}%`];
    if (digits.length >= 3) ors.push(`phone_e164.ilike.%${digits}%`);
    query = query.or(ors.join(","));
  }
  if (segment === "repeat") query = query.gte("reviews", 2);
  if (segment === "unhappy") query = query.gte("negative", 1);
  if (segment === "optin") query = query.eq("consent_whatsapp", true);
  const { data: customers, count } = await query;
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
        title="Customers"
        description={
          staff.role === "outlet_manager"
            ? "Customers who left feedback at your outlet."
            : "Everyone who has left feedback, with their history across outlets."
        }
        actions={
          staff.role === "super_admin" && (
            <LinkButton href="/admin/reports?report=customers&range=90d">Export customers</LinkButton>
          )
        }
      />

      <form className="flex flex-wrap items-center gap-2" role="search">
        <div className="relative min-w-60 flex-1 md:max-w-sm">
          <MagnifyingGlassIcon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input name="q" defaultValue={q} placeholder="Search name, phone or email…" aria-label="Search customers" className={cn(inputCls, "pl-9")} />
        </div>
        <Select name="segment" defaultValue={segment} aria-label="Segment" className="w-auto">
          <option value="">Everyone</option>
          <option value="repeat">Repeat customers (2+ reviews)</option>
          <option value="unhappy">Had a 1-2★ experience</option>
          <option value="optin">WhatsApp opt-in</option>
        </Select>
        <Select name="sort" defaultValue={sort} aria-label="Sort" className="w-auto">
          {Object.entries(SORTS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </Select>
        <button type="submit" className="h-9 rounded-lg bg-brand px-4 text-[13.5px] font-semibold text-white hover:bg-brand-deep">
          Apply
        </button>
      </form>

      <Card className="overflow-hidden">
        {!customers?.length ? (
          <EmptyState icon={<UsersThreeIcon size={22} />} title="No customers match" body="Try a different search or segment." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-[13.5px]">
              <thead className="bg-surface text-left text-[12px] text-muted">
                <tr>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Customer</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">Reviews</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Avg</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Outlets visited</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">First feedback</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-semibold">Last feedback</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id} className="group relative border-t border-line hover:bg-surface">
                    <td className="px-5 py-3">
                      <Link href={`/admin/customers/${c.id}`} className="font-semibold text-ink after:absolute after:inset-0 group-hover:text-brand">
                        {c.name}
                      </Link>
                      <p className="flex items-center gap-1.5 font-mono text-[12px] text-muted tabular">
                        {maskPhone(c.phone_e164!)}
                        {c.consent_whatsapp && <WhatsappLogoIcon size={13} className="text-good" aria-label="WhatsApp opt-in" />}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular">{c.reviews}</td>
                    <td className="px-3 py-3">
                      <RatingPill value={Number(c.avg_rating)} />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(c.outlets ?? []).map((o) => (
                          <Badge key={o}>{shortOutletName(o)}</Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-ink-2">{fmt(new Date(c.first_review_at!), "d MMM yyyy")}</td>
                    <td className="px-5 py-3 text-right text-ink-2">
                      {formatDistanceToNowStrict(new Date(c.last_review_at!), { addSuffix: true })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-line px-5 py-3 text-[13px] text-muted">
          <span>{total === 0 ? "0 customers" : `${(page - 1) * PAGE_SIZE + 1}-${Math.min(page * PAGE_SIZE, total)} of ${total}`}</span>
          <div className="flex gap-2">
            {page > 1 && <LinkButton href={qs({ page: page - 1 })}>Previous</LinkButton>}
            {page < pages && <LinkButton href={qs({ page: page + 1 })}>Next</LinkButton>}
          </div>
        </div>
      </Card>
    </div>
  );
}
