import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/auth/session";
import { ROLE_LABEL } from "@/lib/types";
import { Badge, PageHeader, PageSkeleton } from "@/components/admin/ui";
import { AccountForms } from "./account-forms";

export const metadata = { title: "Account" };

export default function AccountPage() {
  return (
    <Suspense fallback={<PageSkeleton rows={4} />}>
      <Account />
    </Suspense>
  );
}

async function Account() {
  const me = await getStaff();
  const db = await createClient();
  const [{ data: profile }, { data: outlets }] = await Promise.all([
    db.from("profiles").select("full_name, phone, notify_email, email").eq("user_id", me.id).single(),
    me.outletIds ? db.from("outlets").select("name").in("id", me.outletIds) : Promise.resolve({ data: null }),
  ]);
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <PageHeader
        title="Account"
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {profile?.email} <Badge tone="brand">{ROLE_LABEL[me.role]}</Badge>
            {outlets && <span>{outlets.map((o) => o.name).join(", ")}</span>}
          </span>
        }
      />
      <AccountForms
        email={profile?.email ?? me.email ?? ""}
        initial={{ full_name: profile?.full_name ?? "", phone: profile?.phone ?? "", notify_email: profile?.notify_email ?? true }}
      />
    </div>
  );
}
