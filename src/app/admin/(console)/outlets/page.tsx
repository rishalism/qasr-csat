import { Suspense } from "react";
import Link from "next/link";
import { formatDistanceToNowStrict } from "date-fns";
import { QrCodeIcon, StorefrontIcon, UsersIcon, WarningCircleIcon } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/auth/session";
import { Badge, Card, EmptyState, PageHeader, PageSkeleton } from "@/components/admin/ui";
import { OutletFormButton } from "@/components/admin/outlet-qr";
import { cn } from "@/lib/utils";

export const metadata = { title: "Outlets" };

export default function OutletsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Outlets />
    </Suspense>
  );
}

async function Outlets() {
  const staff = await getStaff();
  const supabase = await createClient();
  const [{ data: outlets }, { data: stats }, { data: managers }] = await Promise.all([
    supabase.from("outlets").select("*").order("is_active", { ascending: false }).order("name"),
    supabase.from("outlet_stats").select("*"),
    supabase.from("outlet_managers").select("outlet_id, profiles(full_name)"),
  ]);
  const byId = new Map((stats ?? []).map((s) => [s.id!, s]));
  const canManage = staff.role === "super_admin";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Outlets"
        description="Each outlet has its own QR codes, questions, managers and performance."
        actions={canManage && <OutletFormButton />}
      />
      {!outlets?.length ? (
        <Card>
          <EmptyState
            icon={<StorefrontIcon size={22} />}
            title="No outlets yet"
            body="Add your first outlet to generate its QR code."
            action={canManage && <OutletFormButton />}
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {outlets.map((o) => {
            const s = byId.get(o.id);
            const mgrs = (managers ?? []).filter((m) => m.outlet_id === o.id).map((m) => m.profiles?.full_name);
            return (
              <Link key={o.id} href={`/admin/outlets/${o.id}`} className="group">
                <Card className={cn("flex h-full flex-col p-5 transition-[border-color,box-shadow] group-hover:border-line-strong group-hover:shadow-[var(--shadow-soft)]", !o.is_active && "opacity-70")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[16px] font-semibold text-ink group-hover:text-brand">{o.name}</p>
                      <p className="text-[13px] text-muted">{o.address ?? o.city}</p>
                    </div>
                    {o.is_active ? <Badge tone="good">Active</Badge> : <Badge>Inactive</Badge>}
                  </div>
                  <div className="mt-5 flex items-end gap-6">
                    <div>
                      <p className="text-[12px] text-muted">Avg rating, 30 days</p>
                      <p className="font-display text-[30px] font-bold leading-none tracking-tight tabular">
                        {s?.avg_rating_30d?.toFixed(2) ?? "-"}
                        <span className="ml-0.5 text-[18px] text-star">★</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[12px] text-muted">Reviews, 30 days</p>
                      <p className="font-mono text-[18px] font-semibold tabular">{s?.reviews_30d ?? 0}</p>
                    </div>
                  </div>
                  <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-line pt-4 text-[12.5px] text-ink-2">
                    <span className="inline-flex items-center gap-1.5">
                      <QrCodeIcon size={15} className="text-muted" /> {s?.active_qr ?? 0} active QR
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <UsersIcon size={15} className="text-muted" /> {mgrs.length ? mgrs.join(", ") : "No manager"}
                    </span>
                    {(s?.unresolved_negative ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-bad">
                        <WarningCircleIcon size={15} weight="fill" /> {s?.unresolved_negative} unresolved
                      </span>
                    )}
                  </div>
                  {s?.last_review_at && (
                    <p className="mt-2 text-[12px] text-muted">
                      Last review {formatDistanceToNowStrict(new Date(s.last_review_at), { addSuffix: true })}
                    </p>
                  )}
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
