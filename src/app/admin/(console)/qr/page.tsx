import { Suspense } from "react";
import Link from "next/link";
import { QrCodeIcon } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/auth/session";
import { qrSvg } from "@/lib/qr/generate";
import { feedbackUrl } from "@/lib/utils";
import { Card, EmptyState, PageHeader, PageSkeleton } from "@/components/admin/ui";
import { NewQrButton, QrCard } from "@/components/admin/outlet-qr";

export const metadata = { title: "QR codes" };

export default function QrPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <QrCodes />
    </Suspense>
  );
}

async function QrCodes() {
  const staff = await getStaff();
  const canManage = staff.role === "super_admin";
  const supabase = await createClient();
  const [{ data: outlets }, { data: qrs }] = await Promise.all([
    supabase.from("outlets").select("id, name, is_active").order("name"),
    supabase.from("qr_code_stats").select("*").order("is_active", { ascending: false }).order("created_at"),
  ]);
  const svgs = new Map(await Promise.all((qrs ?? []).map(async (q) => [q.id!, await qrSvg(q.token!)] as const)));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="QR codes"
        description="Download PNG or SVG for designers, or the PDF print card for tables, counters and packaging."
        actions={canManage && outlets?.length ? <NewQrButton outlets={outlets} /> : null}
      />
      {!qrs?.length ? (
        <Card>
          <EmptyState icon={<QrCodeIcon size={22} />} title="No QR codes yet" body="Add an outlet and its first code is created for you." />
        </Card>
      ) : (
        (outlets ?? []).map((o) => {
          const list = qrs.filter((q) => q.outlet_id === o.id);
          if (!list.length) return null;
          return (
            <section key={o.id} aria-labelledby={`o-${o.id}`} className="flex flex-col gap-3">
              <div className="flex items-baseline gap-3">
                <h2 id={`o-${o.id}`} className="text-[16px] font-semibold">
                  <Link href={`/admin/outlets/${o.id}`} className="hover:text-brand">
                    {o.name}
                  </Link>
                </h2>
                {!o.is_active && <span className="text-[12.5px] font-medium text-warn">Outlet inactive, codes show a resting screen</span>}
              </div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {list.map((q) => (
                  <QrCard
                    key={q.id}
                    qr={{ id: q.id!, token: q.token!, placement: q.placement!, label: q.label, is_active: q.is_active!, scan_count: q.scan_count!, reviews: q.reviews! }}
                    svg={svgs.get(q.id!)!}
                    url={feedbackUrl(q.token!)}
                    canManage={canManage}
                  />
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
