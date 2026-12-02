import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fmt } from "@/lib/dates";
import { ArrowLeftIcon, EnvelopeSimpleIcon, PhoneIcon, WhatsappLogoIcon } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@/lib/supabase/server";
import { formatPhone } from "@/lib/phone";
import { TOPIC_LABEL } from "@/lib/sentiment/lexicon";
import { PLACEMENT_LABEL, STATUS_LABEL } from "@/lib/types";
import { Badge, Card, CardHeader, PageSkeleton, Stars } from "@/components/admin/ui";
import { statusTone } from "@/components/admin/tones";

export const metadata = { title: "Customer" };

export default function CustomerPage(props: PageProps<"/admin/customers/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton rows={8} />}>
      <Customer params={props.params} />
    </Suspense>
  );
}

async function Customer({ params }: { params: PageProps<"/admin/customers/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await createClient();
  const [{ data: c }, { data: reviews }] = await Promise.all([
    db.from("customer_stats").select("*").eq("id", id).maybeSingle(),
    db
      .from("reviews")
      .select("id, rating, comment, created_at, status, placement, topics, outlets(name), review_products(products(name, emoji))")
      .eq("customer_id", id)
      .order("created_at", { ascending: false }),
  ]);
  if (!c) notFound();

  const byOutlet = new Map<string, { n: number; sum: number }>();
  for (const r of reviews ?? []) {
    const k = r.outlets?.name ?? "Unknown";
    const v = byOutlet.get(k) ?? { n: 0, sum: 0 };
    byOutlet.set(k, { n: v.n + 1, sum: v.sum + r.rating });
  }
  const loved = new Map<string, number>();
  for (const r of reviews ?? [])
    for (const p of r.review_products ?? [])
      if (p.products) {
        const k = `${p.products.emoji ?? ""} ${(p.products.name as { en: string }).en}`.trim();
        loved.set(k, (loved.get(k) ?? 0) + 1);
      }

  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/customers" className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink">
        <ArrowLeftIcon size={14} weight="bold" /> All customers
      </Link>
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-bold tracking-tight">{c.name}</h1>
          <p className="mt-1 text-[14px] text-muted">
            Customer since {fmt(new Date(c.first_review_at!), "d MMM yyyy")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`tel:${c.phone_e164}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 text-[13.5px] font-semibold hover:bg-surface">
            <PhoneIcon size={15} /> <span className="font-mono tabular">{formatPhone(c.phone_e164!)}</span>
          </a>
          <a
            href={`https://wa.me/${c.phone_e164!.replace("+", "")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 text-[13.5px] font-semibold hover:bg-surface"
          >
            <WhatsappLogoIcon size={16} /> WhatsApp
          </a>
          {c.email && (
            <a href={`mailto:${c.email}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 text-[13.5px] font-semibold hover:bg-surface">
              <EnvelopeSimpleIcon size={15} /> {c.email}
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "Reviews", value: c.reviews },
          { label: "Average rating", value: `${Number(c.avg_rating).toFixed(1)} ★` },
          { label: "1-2★ experiences", value: c.negative, bad: (c.negative ?? 0) > 0 },
          { label: "Last feedback", value: fmt(new Date(c.last_review_at!), "d MMM yyyy") },
        ].map((k) => (
          <Card key={k.label} className="px-4 py-3.5">
            <p className="text-[12.5px] text-muted">{k.label}</p>
            <p className={`mt-1 font-display text-[22px] font-bold leading-tight tabular ${k.bad ? "text-bad" : ""}`}>{k.value}</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader title="Feedback history" />
          <ol className="flex flex-col px-2 pb-2 pt-2">
            {(reviews ?? []).map((r) => (
              <li key={r.id}>
                <Link href={`/admin/reviews/${r.id}`} className="flex flex-col gap-1 rounded-lg px-3 py-3 hover:bg-surface">
                  <div className="flex flex-wrap items-center gap-2">
                    <Stars value={r.rating} size={13} />
                    <span className="text-[13.5px] font-semibold">{r.outlets?.name}</span>
                    <span className="text-[12.5px] text-muted">{PLACEMENT_LABEL[r.placement]}</span>
                    <Badge tone={statusTone[r.status]} className="ml-auto">
                      {STATUS_LABEL[r.status]}
                    </Badge>
                  </div>
                  <p className="text-[13.5px] text-ink-2">{r.comment ?? <span className="italic text-muted">No written comment</span>}</p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
                    {fmt(new Date(r.created_at), "d MMM yyyy, h:mm a")}
                    {r.topics.map((tp) => (
                      <Badge key={tp} tone={r.rating <= 3 ? "bad" : "brand"}>
                        {TOPIC_LABEL[tp] ?? tp}
                      </Badge>
                    ))}
                  </div>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
        <div className="flex flex-col gap-4 lg:col-span-4">
          <Card>
            <CardHeader title="Outlets visited" />
            <ul className="flex flex-col gap-2 px-5 pb-4 pt-3 text-[13.5px]">
              {[...byOutlet.entries()].map(([name, v]) => (
                <li key={name} className="flex items-center justify-between">
                  <span>{name}</span>
                  <span className="font-mono text-ink-2 tabular">
                    {v.n} · {(v.sum / v.n).toFixed(1)}★
                  </span>
                </li>
              ))}
            </ul>
          </Card>
          {loved.size > 0 && (
            <Card>
              <CardHeader title="Desserts tried" />
              <div className="flex flex-wrap gap-1.5 px-5 pb-4 pt-3">
                {[...loved.entries()]
                  .sort((a, b) => b[1] - a[1])
                  .map(([name, n]) => (
                    <Badge key={name}>
                      {name} × {n}
                    </Badge>
                  ))}
              </div>
            </Card>
          )}
          <Card>
            <CardHeader title="Consent" />
            <dl className="flex flex-col gap-2 px-5 pb-4 pt-3 text-[13.5px]">
              <div className="flex justify-between">
                <dt className="text-muted">WhatsApp offers</dt>
                <dd className="font-semibold">{c.consent_whatsapp ? "Opted in" : "Not opted in"}</dd>
              </div>
              <p className="text-[12.5px] text-muted">
                {c.consent_whatsapp
                  ? "Ticked the WhatsApp box when leaving feedback."
                  : "Contact only to follow up on their feedback. No promotions."}
              </p>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
