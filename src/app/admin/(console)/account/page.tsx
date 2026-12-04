import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/auth/session";
import { ROLE_LABEL } from "@/lib/types";
import { ShieldCheckIcon } from "@phosphor-icons/react/dist/ssr";
import { Badge, Card, LinkButton, PageHeader, PageSkeleton } from "@/components/admin/ui";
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
  const [{ data: profile }, { data: outlets }, { data: mfa }] = await Promise.all([
    db.from("profiles").select("full_name, phone, notify_email, email").eq("user_id", me.id).single(),
    me.outletIds ? db.from("outlets").select("name").in("id", me.outletIds) : Promise.resolve({ data: null }),
    db.rpc("mfa_status"),
  ]);
  const mfaOn = !!mfa?.[0]?.enrolled;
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
      <Card className="flex items-start gap-4 p-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
          <ShieldCheckIcon size={20} weight="fill" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[14px] font-semibold text-ink">Two-factor sign-in</h2>
            {mfaOn ? <Badge tone="good">On</Badge> : <Badge>Off</Badge>}
          </div>
          <p className="mt-0.5 text-[13px] text-muted">
            {mfaOn
              ? "Signing in needs your password and a code from your authenticator app. Lost your phone? Ask a Super Admin to reset it."
              : "Add a code from an authenticator app to your sign-in, so a stolen password alone cannot open the console."}
          </p>
        </div>
        {!mfaOn && (
          <LinkButton href="/admin/mfa" variant="primary">
            Set up
          </LinkButton>
        )}
      </Card>
      <AccountForms
        email={profile?.email ?? me.email ?? ""}
        initial={{ full_name: profile?.full_name ?? "", phone: profile?.phone ?? "", notify_email: profile?.notify_email ?? true }}
      />
    </div>
  );
}
