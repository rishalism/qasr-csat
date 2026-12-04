import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDistanceToNowStrict } from "date-fns";
import { ArrowLeftIcon, ArrowSquareOutIcon } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/auth/session";
import { qrSvg } from "@/lib/qr/generate";
import { feedbackUrl } from "@/lib/utils";
import { googleReviewUrl } from "@/lib/google";
import { t, type I18nText, QUESTION_TYPE_LABEL } from "@/lib/types";
import { Badge, Card, CardHeader, EmptyState, LinkButton, PageSkeleton, Stars } from "@/components/admin/ui";
import { ManagersEditor, NewQrButton, OutletActiveToggle, OutletFormButton, QrCard } from "@/components/admin/outlet-qr";

export const metadata = { title: "Outlet" };

export default function OutletDetailPage(props: PageProps<"/admin/outlets/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OutletDetail params={props.params} />
    </Suspense>
  );
}

async function OutletDetail({ params }: { params: PageProps<"/admin/outlets/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const staff = await getStaff();
  const canManage = staff.role === "super_admin";
  const supabase = await createClient();

  const { data: outlet } = await supabase.from("outlets").select("*").eq("id", id).maybeSingle();
  if (!outlet) notFound();

  const now = new Date();
  const since30d = new Date(now.getTime() - 30 * 24 * 3600 * 1000).toISOString();
  const [
    { data: stats },
    { data: qrs },
    { data: recent },
    { data: questions },
    { data: assigned },
    { data: candidates },
    { count: googleClicks30d },
  ] = await Promise.all([
      supabase.from("outlet_stats").select("*").eq("id", id).maybeSingle(),
      supabase.from("qr_code_stats").select("*").eq("outlet_id", id).order("is_active", { ascending: false }).order("created_at"),
      supabase
        .from("reviews")
        .select("id, rating, comment, created_at, customers(name)")
        .eq("outlet_id", id)
        .order("created_at", { ascending: false })
        .limit(6),
      supabase.from("questions").select("id, prompt, type, is_enabled").eq("outlet_id", id).order("sort_order"),
      supabase.from("outlet_managers").select("user_id").eq("outlet_id", id),
      canManage
        ? supabase.from("profiles").select("user_id, full_name, email").eq("role", "outlet_manager").order("full_name")
        : Promise.resolve({ data: [] as { user_id: string; full_name: string; email: string | null }[] }),
      supabase
        .from("reviews")
        .select("id", { count: "exact", head: true })
        .eq("outlet_id", id)
        .gte("created_at", since30d)
        .not("google_clicked_at", "is", null),
    ]);

  const svgs = await Promise.all((qrs ?? []).map((q) => qrSvg(q.token!)));

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/outlets" className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink">
        <ArrowLeftIcon size={14} weight="bold" /> All outlets
      </Link>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight">{outlet.name}</h1>
          <p className="mt-1 text-[14px] text-muted">
            {[outlet.address, outlet.city, outlet.phone].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <OutletActiveToggle id={outlet.id} active={outlet.is_active} disabled={!canManage} />
          {canManage && <OutletFormButton outlet={outlet} />}
          <LinkButton href={`/admin?outlet=${outlet.id}`}>Analytics</LinkButton>
          <LinkButton href={`/admin/reviews?outlet=${outlet.id}`}>Reviews</LinkButton>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "All-time reviews", value: stats?.reviews ?? 0 },
          { label: "All-time avg", value: stats?.avg_rating?.toFixed(2) ?? "-" },
          { label: "Reviews, 30 days", value: stats?.reviews_30d ?? 0 },
          { label: "Unresolved negative", value: stats?.unresolved_negative ?? 0, bad: (stats?.unresolved_negative ?? 0) > 0 },
        ].map((k) => (
          <Card key={k.label} className="px-4 py-3.5">
            <p className="text-[12.5px] text-muted">{k.label}</p>
            <p className={`mt-1 text-[24px] font-semibold leading-none tabular ${k.bad ? "text-bad" : "text-ink"}`}>{k.value}</p>
          </Card>
        ))}
      </div>

      <section className="flex flex-col gap-3" aria-labelledby="qr-h">
        <div className="flex items-center justify-between">
          <h2 id="qr-h" className="text-[16px] font-semibold">QR codes</h2>
          {canManage && <NewQrButton outlets={[{ id: outlet.id, name: outlet.name }]} defaultOutlet={outlet.id} />}
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {(qrs ?? []).map((q, i) => (
            <QrCard
              key={q.id}
              qr={{ id: q.id!, token: q.token!, placement: q.placement!, label: q.label, is_active: q.is_active!, scan_count: q.scan_count!, reviews: q.reviews! }}
              svg={svgs[i]}
              url={feedbackUrl(q.token!)}
              canManage={canManage}
            />
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Latest reviews"
            action={
              <Link href={`/admin/reviews?outlet=${outlet.id}`} className="text-[13px] font-semibold text-brand hover:underline">
                View all
              </Link>
            }
          />
          {recent?.length ? (
            <ul className="flex flex-col px-2 pb-2 pt-2">
              {recent.map((r) => (
                <li key={r.id}>
                  <Link href={`/admin/reviews/${r.id}`} className="flex flex-col gap-0.5 rounded-lg px-3 py-2.5 hover:bg-surface">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-semibold">{r.customers?.name}</span>
                      <Stars value={r.rating} size={12} />
                    </div>
                    <p className="line-clamp-1 text-[13px] text-ink-2">{r.comment ?? "No written comment"}</p>
                    <p className="text-[12px] text-muted">{formatDistanceToNowStrict(new Date(r.created_at), { addSuffix: true })}</p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No reviews yet" body="Place this outlet's QR codes where customers will see them." />
          )}
        </Card>

        <div className="flex flex-col gap-4 lg:col-span-5">
          <Card>
            <CardHeader
              title="Google reviews"
              description={
                outlet.google_place_id && outlet.google_positive_only
                  ? "Guests who rate 4 or 5 stars are offered a link to review this outlet on Google."
                  : "Every guest is offered a link to review this outlet on Google after sending feedback."
              }
              action={
                outlet.google_place_id ? (
                  outlet.google_positive_only ? (
                    <Badge tone="warn">4-5★ only</Badge>
                  ) : (
                    <Badge tone="good">On</Badge>
                  )
                ) : (
                  <Badge>Off</Badge>
                )
              }
            />
            <div className="px-5 pb-4 pt-3 text-[13.5px]">
              {outlet.google_place_id ? (
                <div className="flex flex-col gap-2">
                  <p>
                    <span className="font-semibold tabular">{googleClicks30d ?? 0}</span>
                    <span className="text-ink-2">
                      {" "}
                      of {stats?.reviews_30d ?? 0} guests opened Google in the last 30 days
                    </span>
                  </p>
                  <p className="text-[12.5px] text-muted">Google does not tell us who actually posted, only who opened the review form.</p>
                  <a
                    href={googleReviewUrl(outlet.google_place_id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline"
                  >
                    Test the Google link <ArrowSquareOutIcon size={14} />
                  </a>
                </div>
              ) : (
                <p className="text-muted">
                  {canManage ? "Add the outlet's Google Place ID under Edit to turn this on." : "Not set up yet. Ask a Super Admin to add the Google Place ID."}
                </p>
              )}
            </div>
          </Card>
          <Card>
            <CardHeader title="Outlet managers" description="Managers see only their assigned outlets." />
            <div className="px-3 pb-4 pt-3">
              {canManage ? (
                <ManagersEditor outletId={outlet.id} staff={candidates ?? []} assigned={(assigned ?? []).map((a) => a.user_id)} />
              ) : (
                <p className="px-2 text-[13px] text-muted">{(assigned ?? []).length} assigned</p>
              )}
            </div>
          </Card>
          <Card>
            <CardHeader
              title="Outlet-only questions"
              description="Shown in addition to questions for all outlets."
              action={
                canManage && (
                  <Link href={`/admin/questions?outlet=${outlet.id}`} className="text-[13px] font-semibold text-brand hover:underline">
                    Manage
                  </Link>
                )
              }
            />
            {questions?.length ? (
              <ul className="flex flex-col gap-1 px-5 pb-4 pt-3">
                {questions.map((q) => (
                  <li key={q.id} className="flex items-center justify-between gap-3 text-[13.5px]">
                    <span className="truncate">{t(q.prompt as unknown as I18nText)}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <Badge>{QUESTION_TYPE_LABEL[q.type]}</Badge>
                      {!q.is_enabled && <Badge tone="warn">Off</Badge>}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 pb-4 pt-3 text-[13px] text-muted">None. Customers see the shared question set.</p>
            )}
            <div className="border-t border-line px-5 py-3">
              {(qrs ?? []).find((q) => q.is_active) && (
                <a
                  href={`/r/${(qrs ?? []).find((q) => q.is_active)!.token}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline"
                >
                  Open customer page <ArrowSquareOutIcon size={14} />
                </a>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
