import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/auth/session";
import { PageHeader, PageSkeleton } from "@/components/admin/ui";
import { AlertSettings, type OutletAlerts } from "./alert-settings";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton rows={6} />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  const me = await getStaff();
  const seeAll = me.role !== "outlet_manager";
  const db = await createClient();
  // Every query is RLS-scoped: outlet managers only get their own outlets and rows.
  const [{ data: outlets }, { data: recipients }, { data: assignments }, { data: leads }] = await Promise.all([
    db.from("outlets").select("id, name, is_active").order("name"),
    db.from("alert_recipients").select("id, outlet_id, email").order("created_at"),
    db.from("outlet_managers").select("outlet_id, profiles(full_name, notify_email, email)"),
    seeAll
      ? db.from("profiles").select("full_name, notify_email, email").in("role", ["super_admin", "manager"]).order("full_name")
      : Promise.resolve({ data: [] as { full_name: string; notify_email: boolean; email: string | null }[] }),
  ]);

  const rows = recipients ?? [];
  const byOutlet: OutletAlerts[] = (outlets ?? []).map((o) => ({
    id: o.id,
    name: o.name,
    isActive: o.is_active,
    emails: rows.filter((r) => r.outlet_id === o.id).map((r) => ({ id: r.id, email: r.email })),
    staff: (assignments ?? [])
      .filter((a) => a.outlet_id === o.id && a.profiles?.notify_email && a.profiles.email)
      .map((a) => a.profiles!.full_name),
  }));

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <PageHeader
        title="Settings"
        description="Choose who gets an email when a customer leaves a 1 or 2 star review."
      />
      <AlertSettings
        showGlobal={seeAll}
        canEditGlobal={me.role === "super_admin"}
        globalEmails={rows.filter((r) => r.outlet_id === null).map((r) => ({ id: r.id, email: r.email }))}
        leads={(leads ?? []).filter((l) => l.notify_email && l.email).map((l) => l.full_name)}
        outlets={byOutlet}
      />
    </div>
  );
}
