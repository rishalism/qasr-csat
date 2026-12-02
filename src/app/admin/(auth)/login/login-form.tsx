"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CircleNotchIcon } from "@phosphor-icons/react";
import { createClient } from "@/lib/supabase/client";
import { Button, Field, Input } from "@/components/admin/ui";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    params.get("error") === "no-access" ? "This account has no console access. Ask a Super Admin to invite you." : null,
  );
  const [loading, setLoading] = useState(false);

  const next = params.get("next");
  const safeNext = next && next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";

  return (
    <form
      className="mt-6 flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        const { error } = await createClient().auth.signInWithPassword({ email, password });
        if (error) {
          setError("That email and password do not match.");
          setLoading(false);
          return;
        }
        router.replace(safeNext);
        router.refresh();
      }}
    >
      <Field label="Email" htmlFor="email">
        <Input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          spellCheck={false}
        />
      </Field>
      <Field label="Password" htmlFor="password">
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </Field>
      {error && (
        <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-[13px] font-medium text-bad">
          {error}
        </p>
      )}
      <Button type="submit" disabled={loading} className="mt-1 h-10">
        {loading && <CircleNotchIcon size={16} className="animate-spin" />}
        {loading ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
