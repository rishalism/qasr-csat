import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { Card, Skeleton } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";
import { MFA_REQUIRED_ROLES } from "@/lib/auth/session";
import { MfaForm } from "./mfa-form";

export const metadata = { title: "Two-factor sign-in" };

export default function MfaPage() {
  return (
    <main className="grid min-h-[100dvh] place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo className="h-12" />
        </div>
        <Suspense
          fallback={
            <Card className="flex flex-col gap-3 p-6">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-40 w-full" />
            </Card>
          }
        >
          <MfaGate />
        </Suspense>
      </div>
    </main>
  );
}

async function MfaGate() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) redirect("/admin/login");
  if (claims?.claims?.aal === "aal2") redirect("/admin");

  const [{ data: profile }, { data: mfa }] = await Promise.all([
    supabase.from("profiles").select("role").eq("user_id", uid).maybeSingle(),
    supabase.rpc("mfa_status"),
  ]);
  if (!profile) redirect("/admin/login?error=no-access");
  const enrolled = !!mfa?.[0]?.enrolled;
  const required = MFA_REQUIRED_ROLES.includes(profile.role) || enrolled;

  return <MfaForm mode={enrolled ? "verify" : "enroll"} required={required} />;
}
