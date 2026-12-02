import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { differenceInHours, formatDistanceToNowStrict } from "date-fns";
import { BellRingingIcon, CheckCircleIcon, EnvelopeSimpleIcon } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { STATUS_LABEL } from "@/lib/types";
import { Badge, Card, EmptyState, PageHeader, PageSkeleton, Stars } from "@/components/admin/ui";
import { statusTone } from "@/components/admin/tones";
import { AcknowledgeButton } from "./acknowledge-button";

export const metadata = { title: "Alerts" };

export default function AlertsPage() {
  return (
    <Suspense fallback={<PageSkeleton rows={8} />}>
      <Alerts />
    </Suspense>
  );
}

function ageTone(hours: number) {
  if (hours >= 72) return { tone: "bad" as const, label: "Overdue" };
  if (hours >= 24) return { tone: "warn" as const, label: "Over a day" };
  return { tone: "neutral" as const, label: "Today" };
}

async function Alerts() {
  await connection();
  const db = await createClient();
  const { data: alerts } = await db
    .from("alerts")
    .select("id, created_at, acknowledged_at, acknowledged_by, notified_at, notified_count, reviews!inner(id, rating, comment, status, resolved_at, outlets(name), customers(name))")
    .order("created_at", { ascending: false })
    .limit(200);

  const ackIds = [...new Set((alerts ?? []).map((a) => a.acknowledged_by).filter(Boolean))] as string[];
  const { data: people } = ackIds.length
    ? await createAdminClient().from("profiles").select("user_id, full_name").in("user_id", ackIds)
    : { data: [] };
  const nameOf = new Map((people ?? []).map((p) => [p.user_id, p.full_name]));

  const now = new Date();
  const open = (alerts ?? []).filter((a) => a.reviews.status !== "resolved");
  const needsAction = open.filter((a) => !a.acknowledged_at);
  const inProgress = open.filter((a) => a.acknowledged_at);
  const resolved = (alerts ?? []).filter((a) => a.reviews.status === "resolved").slice(0, 10);
  const overdue = needsAction.filter((a) => differenceInHours(now, new Date(a.created_at)) >= 72).length;

  const Item = ({ a, showAck }: { a: (typeof open)[number]; showAck: boolean }) => {
    const hours = differenceInHours(now, new Date(a.created_at));
    const age = ageTone(hours);
    const r = a.reviews;
    return (
      <li className="flex flex-col gap-3 border-t border-line px-5 py-4 first:border-t-0 md:flex-row md:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Stars value={r.rating} size={13} />
            <Link href={`/admin/reviews/${r.id}`} className="text-[14px] font-semibold text-ink hover:text-brand">
              {r.customers?.name}
            </Link>
            <span className="text-[13px] text-muted">{r.outlets?.name}</span>
            {r.status !== "resolved" && <Badge tone={age.tone}>{age.label}</Badge>}
            <Badge tone={statusTone[r.status]}>{STATUS_LABEL[r.status]}</Badge>
          </div>
          <p className="mt-1 line-clamp-2 text-[13.5px] text-ink-2">{r.comment ?? "No written comment"}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
            <span>{formatDistanceToNowStrict(new Date(a.created_at), { addSuffix: true })}</span>
            <span className="inline-flex items-center gap-1">
              <EnvelopeSimpleIcon size={12} />
              {a.notified_at ? `Emailed ${a.notified_count} ${a.notified_count === 1 ? "person" : "people"}` : "No email sent"}
            </span>
            {a.acknowledged_at && (
              <span>
                Picked up by {a.acknowledged_by ? (nameOf.get(a.acknowledged_by) ?? "staff") : "staff"}{" "}
                {formatDistanceToNowStrict(new Date(a.acknowledged_at), { addSuffix: true })}
              </span>
            )}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {showAck && <AcknowledgeButton id={a.id} />}
          <Link
            href={`/admin/reviews/${r.id}`}
            className="inline-flex h-9 items-center rounded-lg border border-line bg-canvas px-3.5 text-[13.5px] font-semibold hover:bg-surface"
          >
            Open review
          </Link>
        </div>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Alerts"
        description="Every 1-2★ review raises an alert and emails the outlet's managers. Pick it up, contact the customer, then resolve the review."
      />
      <div className="grid grid-cols-3 gap-3">
        <Card className="px-4 py-3.5">
          <p className="text-[12.5px] text-muted">Needs action</p>
          <p className="mt-1 font-display text-[26px] font-bold tabular">{needsAction.length}</p>
        </Card>
        <Card className="px-4 py-3.5">
          <p className="text-[12.5px] text-muted">Overdue (3+ days)</p>
          <p className={`mt-1 font-display text-[26px] font-bold tabular ${overdue ? "text-bad" : ""}`}>{overdue}</p>
        </Card>
        <Card className="px-4 py-3.5">
          <p className="text-[12.5px] text-muted">In progress</p>
          <p className="mt-1 font-display text-[26px] font-bold tabular">{inProgress.length}</p>
        </Card>
      </div>

      <section aria-labelledby="h-needs" className="flex flex-col gap-2">
        <h2 id="h-needs" className="text-[15px] font-semibold">Needs action</h2>
        <Card>
          {needsAction.length ? (
            <ul>
              {needsAction.map((a) => (
                <Item key={a.id} a={a} showAck />
              ))}
            </ul>
          ) : (
            <EmptyState icon={<CheckCircleIcon size={22} weight="fill" />} title="Nothing waiting" body="Every negative review has an owner." />
          )}
        </Card>
      </section>

      {inProgress.length > 0 && (
        <section aria-labelledby="h-progress" className="flex flex-col gap-2">
          <h2 id="h-progress" className="text-[15px] font-semibold">In progress</h2>
          <Card>
            <ul>
              {inProgress.map((a) => (
                <Item key={a.id} a={a} showAck={false} />
              ))}
            </ul>
          </Card>
        </section>
      )}

      {resolved.length > 0 && (
        <section aria-labelledby="h-resolved" className="flex flex-col gap-2">
          <h2 id="h-resolved" className="text-[15px] font-semibold">Recently resolved</h2>
          <Card>
            <ul>
              {resolved.map((a) => (
                <Item key={a.id} a={a} showAck={false} />
              ))}
            </ul>
          </Card>
        </section>
      )}

      {!alerts?.length && (
        <Card>
          <EmptyState icon={<BellRingingIcon size={22} />} title="No alerts yet" body="Alerts appear here when a customer leaves a 1 or 2 star review." />
        </Card>
      )}
    </div>
  );
}
