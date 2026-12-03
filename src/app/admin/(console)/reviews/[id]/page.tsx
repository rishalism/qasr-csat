import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDistanceToNowStrict } from "date-fns";
import { fmt } from "@/lib/dates";
import { ArrowLeftIcon, PhoneIcon, WhatsappLogoIcon, EnvelopeSimpleIcon } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatPhone } from "@/lib/phone";
import { TOPIC_LABEL } from "@/lib/sentiment/lexicon";
import { PLACEMENT_LABEL, STATUS_LABEL, t, type I18nText } from "@/lib/types";
import { formatAnswer, type AnswerSnapshot } from "@/lib/answers";
import { Badge, Card, CardHeader, PageSkeleton, Stars } from "@/components/admin/ui";
import { sentimentTone, statusTone } from "@/components/admin/tones";
import { HandlingPanel } from "./handling-panel";
import { shortOutletName } from "@/lib/utils";

export const metadata = { title: "Review" };

export default function ReviewDetailPage(props: PageProps<"/admin/reviews/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton rows={8} />}>
      <ReviewDetail params={props.params} />
    </Suspense>
  );
}

type Snapshot = AnswerSnapshot;
const renderAnswer = (snap: Snapshot, value: unknown, names: Map<string, string>) => formatAnswer(snap, value, names);

async function ReviewDetail({ params }: { params: PageProps<"/admin/reviews/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();

  const { data: review } = await supabase
    .from("reviews")
    .select("*, outlets(id, name), qr_codes(label), customers(*)")
    .eq("id", id)
    .maybeSingle();
  if (!review) notFound();

  const [{ data: answers }, { data: prods }, { data: events }, { data: history }] = await Promise.all([
    supabase.from("review_answers").select("question_snapshot, value").eq("review_id", id).order("id"),
    supabase.from("review_products").select("products(id, name, emoji)").eq("review_id", id),
    supabase.from("review_events").select("*").eq("review_id", id).order("created_at"),
    supabase
      .from("reviews")
      .select("id, rating, created_at, outlets(name)")
      .eq("customer_id", review.customer_id)
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  // Staff names for the timeline (names only; outlet managers cannot read other profiles under RLS).
  const actorIds = [...new Set((events ?? []).map((e) => e.actor_id).filter(Boolean))] as string[];
  const { data: actors } = actorIds.length
    ? await createAdminClient().from("profiles").select("user_id, full_name").in("user_id", actorIds)
    : { data: [] };
  const actorName = new Map((actors ?? []).map((a) => [a.user_id, a.full_name]));

  const productNames = new Map(
    (prods ?? []).filter((p) => p.products).map((p) => [p.products!.id, `${p.products!.emoji ?? ""} ${t(p.products!.name as unknown as I18nText)}`.trim()]),
  );
  const c = review.customers!;
  const waNumber = c.phone_e164.replace("+", "");
  const avg = history?.length ? history.reduce((s, h) => s + h.rating, 0) / history.length : review.rating;

  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/reviews" className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink">
        <ArrowLeftIcon size={14} weight="bold" /> All reviews
      </Link>

      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <Stars value={review.rating} size={20} />
            <Badge tone={statusTone[review.status]}>{STATUS_LABEL[review.status]}</Badge>
            <Badge tone={sentimentTone[review.sentiment]} className="capitalize">
              {review.sentiment}
            </Badge>
          </div>
          <h1 className="mt-3 text-[24px] font-semibold tracking-tight">{c.name}</h1>
          <p className="mt-1 text-[13.5px] text-muted">
            {review.outlets?.name} · {PLACEMENT_LABEL[review.placement]}
            {review.qr_codes?.label ? ` (${review.qr_codes.label})` : ""} ·{" "}
            {fmt(new Date(review.created_at), "d MMM yyyy, h:mm a")}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-8">
          <Card>
            <CardHeader title="What they said" />
            <div className="px-5 pb-5 pt-3">
              {review.comment ? (
                <blockquote className="rounded-lg border-l-[3px] border-brand bg-brand-mist px-4 py-3 text-[15px] leading-relaxed text-ink">
                  {review.comment}
                </blockquote>
              ) : (
                <p className="text-[13.5px] italic text-muted">No written comment.</p>
              )}
              {review.topics.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {review.topics.map((tp) => (
                    <Badge key={tp} tone={review.rating <= 3 ? "bad" : "brand"}>
                      {TOPIC_LABEL[tp] ?? tp}
                    </Badge>
                  ))}
                </div>
              )}
              <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
                {(answers ?? [])
                  .filter((a) => {
                    const s = a.question_snapshot as unknown as Snapshot;
                    return s.type !== "long_text" && s.type !== "short_text";
                  })
                  .map((a, i) => {
                    const snap = a.question_snapshot as unknown as Snapshot;
                    return (
                      <div key={i}>
                        <dt className="text-[12.5px] font-medium text-muted">{t(snap.prompt)}</dt>
                        <dd className="mt-0.5 text-[14px] font-medium text-ink">{renderAnswer(snap, a.value, productNames)}</dd>
                      </div>
                    );
                  })}
              </dl>
            </div>
          </Card>

          <HandlingPanel
            reviewId={review.id}
            status={review.status}
            rating={review.rating}
            events={(events ?? []).map((e) => ({
              id: e.id,
              kind: e.kind,
              body: e.body,
              from: e.from_status,
              to: e.to_status,
              at: e.created_at,
              actor: e.actor_id ? (actorName.get(e.actor_id) ?? "Staff") : "System",
            }))}
          />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-4">
          <Card>
            <CardHeader title="Customer" />
            <div className="flex flex-col gap-3 px-5 pb-5 pt-3 text-[13.5px]">
              <div className="flex flex-wrap gap-2">
                <a
                  href={`tel:${c.phone_e164}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 font-semibold text-ink hover:bg-surface"
                >
                  <PhoneIcon size={15} /> <span className="font-mono tabular">{formatPhone(c.phone_e164)}</span>
                </a>
                <a
                  href={`https://wa.me/${waNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 font-semibold text-ink hover:bg-surface"
                  aria-label="Open WhatsApp chat"
                >
                  <WhatsappLogoIcon size={16} /> WhatsApp
                </a>
              </div>
              {c.email && (
                <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1.5 text-ink-2 hover:text-brand">
                  <EnvelopeSimpleIcon size={15} /> {c.email}
                </a>
              )}
              <dl className="grid grid-cols-2 gap-3 rounded-lg bg-surface p-3">
                <div>
                  <dt className="text-[12px] text-muted">Reviews</dt>
                  <dd className="font-mono font-semibold tabular">{history?.length ?? 1}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-muted">Avg rating</dt>
                  <dd className="font-mono font-semibold tabular">{avg.toFixed(1)} ★</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-muted">First seen</dt>
                  <dd className="font-medium">{fmt(new Date(c.first_seen_at), "d MMM yyyy")}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-muted">WhatsApp opt-in</dt>
                  <dd className="font-medium">{c.consent_whatsapp ? "Yes" : "No"}</dd>
                </div>
              </dl>
              {!c.consent_whatsapp && (
                <p className="text-[12.5px] text-muted">
                  No marketing consent. Contact only to follow up on this feedback.
                </p>
              )}
            </div>
          </Card>

          {history && history.length > 1 && (
            <Card>
              <CardHeader title="Feedback history" />
              <ul className="flex flex-col px-2 pb-2 pt-2">
                {history.map((h) => (
                  <li key={h.id}>
                    <Link
                      href={`/admin/reviews/${h.id}`}
                      aria-current={h.id === review.id ? "page" : undefined}
                      className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px] hover:bg-surface aria-[current=page]:bg-brand-mist"
                    >
                      <span>
                        <span className="font-medium text-ink">{shortOutletName(h.outlets?.name)}</span>
                        <span className="ml-2 text-muted">{formatDistanceToNowStrict(new Date(h.created_at), { addSuffix: true })}</span>
                      </span>
                      <Stars value={h.rating} size={11} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
