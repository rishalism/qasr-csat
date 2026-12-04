"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CircleNotchIcon, CopyIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import { createClient } from "@/lib/supabase/client";
import { Button, Card, Input } from "@/components/admin/ui";
import { signOut } from "@/app/admin/actions";

/**
 * Authenticator-app (TOTP) second factor.
 *  enroll: first time; shows a QR code + setup key, then confirms with a code.
 *  verify: every sign-in after that; asks for the current 6-digit code.
 */
export function MfaForm({ mode, required }: { mode: "enroll" | "verify"; required: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // React dev mode runs effects twice; enroll exactly once
    started.current = true;
    (async () => {
      const { data, error: listErr } = await supabase.auth.mfa.listFactors();
      if (listErr || !data) return setError("Could not load your sign-in settings. Refresh the page to try again.");
      if (mode === "verify") {
        const factor = data.totp[0];
        if (!factor) return setError("No authenticator app is set up for this account. Ask a Super Admin to reset 2FA.");
        return setFactorId(factor.id);
      }
      // Clear abandoned setups (closed tab, expired code) before starting a fresh one.
      for (const f of data.all.filter((f) => f.status === "unverified")) {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data: en, error: enErr } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        issuer: "Qasr Laban",
        friendlyName: `Authenticator ${new Date().toISOString().slice(0, 16).replace("T", " ")}`,
      });
      if (enErr || !en) return setError(enErr?.message ?? "Could not start setup. Refresh the page to try again.");
      setFactorId(en.id);
      setQr(en.totp.qr_code);
      setSecret(en.totp.secret);
    })();
  }, [mode, supabase]);

  const submit = async (value: string) => {
    if (!factorId || busy || value.length !== 6) return;
    setBusy(true);
    setError(null);
    const { error: vErr } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: value });
    if (vErr) {
      setBusy(false);
      setCode("");
      return setError("That code did not work. Codes change every 30 seconds, so enter the newest one.");
    }
    if (mode === "enroll") toast.success("Two-factor sign-in is on");
    router.replace("/admin");
    router.refresh();
  };

  const ready = mode === "verify" ? !!factorId : !!qr;

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 text-brand">
        <ShieldCheckIcon size={20} weight="fill" aria-hidden />
        <span className="text-[12.5px] font-semibold uppercase tracking-wider">Two-factor sign-in</span>
      </div>
      <h1 className="mt-2 text-[20px] font-semibold tracking-tight text-ink">
        {mode === "enroll" ? "Protect your account" : "Enter your code"}
      </h1>
      <p className="mt-1 text-[13.5px] text-muted">
        {mode === "enroll"
          ? required
            ? "Your role can see customer details, so sign-in needs a code from an authenticator app as well as your password."
            : "Add a code from an authenticator app to your sign-in for extra protection."
          : "Open your authenticator app and enter the 6-digit code for Qasr Laban."}
      </p>

      {mode === "enroll" && (
        <ol className="mt-5 flex flex-col gap-4 text-[13.5px] text-ink-2">
          <li>
            <span className="font-semibold text-ink">1.</span> Install an authenticator app, such as Google Authenticator,
            Microsoft Authenticator or 1Password.
          </li>
          <li>
            <span className="font-semibold text-ink">2.</span> Scan this code with the app.
            <div className="mt-3 grid place-items-center rounded-xl border border-line bg-white p-3">
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element -- inline SVG data URL from Supabase
                <img src={qr} alt="QR code for your authenticator app" width={176} height={176} className="size-44" />
              ) : (
                <div className="grid size-44 place-items-center">
                  <CircleNotchIcon size={22} className="animate-spin text-muted" aria-label="Loading" />
                </div>
              )}
            </div>
            {secret && (
              <div className="mt-2 text-[12.5px] text-muted">
                Can&apos;t scan? Enter this setup key instead:
                <div className="mt-1 flex items-center gap-2">
                  <code aria-label="Setup key" className="flex-1 break-all rounded-lg bg-surface px-2.5 py-1.5 font-mono text-[12.5px] text-ink">
                    {secret.match(/.{1,4}/g)?.join(" ")}
                  </code>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(secret).then(() => toast.success("Setup key copied"))}
                    aria-label="Copy setup key"
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink"
                  >
                    <CopyIcon size={15} />
                  </button>
                </div>
              </div>
            )}
          </li>
          <li>
            <span className="font-semibold text-ink">3.</span> Enter the 6-digit code the app shows.
          </li>
        </ol>
      )}

      <form
        className="mt-5 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit(code);
        }}
      >
        <label htmlFor="mfa-code" className="text-[13px] font-semibold text-ink-2">
          6-digit code
        </label>
        <Input
          id="mfa-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          placeholder="123456"
          autoFocus
          disabled={!ready || busy}
          value={code}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 6);
            setCode(v);
            if (v.length === 6) submit(v);
          }}
          className="h-12 text-center font-mono text-[22px] tracking-[0.35em]"
          aria-invalid={!!error}
          aria-describedby={error ? "mfa-error" : undefined}
        />
        {error && (
          <p id="mfa-error" role="alert" className="text-[13px] font-medium text-bad">
            {error}
          </p>
        )}
        <Button type="submit" disabled={!ready || busy || code.length !== 6} className="h-10">
          {busy ? <CircleNotchIcon size={16} className="animate-spin" /> : null}
          {mode === "enroll" ? "Turn on two-factor sign-in" : "Verify"}
        </Button>
      </form>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4 text-[13px]">
        {!required ? (
          <Link href="/admin/account" className="font-medium text-muted hover:text-ink">
            Not now
          </Link>
        ) : (
          <span className="text-muted">Lost your phone? Ask a Super Admin to reset 2FA.</span>
        )}
        <form action={signOut}>
          <button type="submit" className="whitespace-nowrap font-medium text-muted hover:text-ink">
            Sign out
          </button>
        </form>
      </div>
    </Card>
  );
}
