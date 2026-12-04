import { Suspense } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/session";
import { PageHeader, PageSkeleton } from "@/components/admin/ui";
import { AddStaffButton, TeamTable } from "./team-ui";

export const metadata = { title: "Team" };

export default function TeamPage() {
  return (
    <Suspense fallback={<PageSkeleton rows={5} />}>
      <Team />
    </Suspense>
  );
}

async function Team() {
  const me = await requireRole("super_admin");
  const db = await createClient();
  const [{ data: profiles }, { data: links }, { data: outlets }, { data: users }] = await Promise.all([
    db.from("profiles").select("*").order("role").order("full_name"),
    db.from("outlet_managers").select("user_id, outlet_id"),
    db.from("outlets").select("id, name").order("name"),
    createAdminClient().auth.admin.listUsers({ perPage: 200 }),
  ]);
  const lastSignIn = new Map((users?.users ?? []).map((u) => [u.id, u.last_sign_in_at ?? null]));
  // listUsers does not include factors; ask per person (teams are small).
  const admin = createAdminClient();
  const factorChecks = await Promise.all(
    (profiles ?? []).map(async (p) => {
      const { data } = await admin.auth.admin.mfa.listFactors({ userId: p.user_id });
      return [p.user_id, (data?.factors ?? []).some((f) => f.status === "verified")] as const;
    }),
  );
  const hasMfa = new Set(factorChecks.filter(([, on]) => on).map(([id]) => id));
  const staff = (profiles ?? []).map((p) => ({
    id: p.user_id,
    name: p.full_name,
    email: p.email,
    role: p.role,
    notify: p.notify_email,
    outletIds: (links ?? []).filter((l) => l.user_id === p.user_id).map((l) => l.outlet_id),
    lastSignIn: lastSignIn.get(p.user_id) ?? null,
    mfa: hasMfa.has(p.user_id),
  }));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Team"
        description="Who can use the console. Super Admins manage everything, Managers see every outlet, Outlet Managers see only their outlets."
        actions={<AddStaffButton outlets={outlets ?? []} />}
      />
      <TeamTable staff={staff} outlets={outlets ?? []} meId={me.id} />
    </div>
  );
}
