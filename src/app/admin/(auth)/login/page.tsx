import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { Card } from "@/components/admin/ui";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="grid min-h-[100dvh] place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo className="h-12" />
        </div>
        <Card className="p-6">
          <h1 className="text-[22px] font-semibold tracking-tight">Sign in to the console</h1>
          <p className="mt-1 text-[13.5px] text-muted">Reviews, outlets and insights for the Qasar Laban team.</p>
          <Suspense>
            <LoginForm />
          </Suspense>
        </Card>
      </div>
    </main>
  );
}
