"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button, Card, CardHeader, Field, Input } from "@/components/admin/ui";
import { Toggle } from "@/components/admin/client-ui";
import { updateMyProfile } from "./actions";

export function AccountForms({
  email,
  initial,
}: {
  email: string;
  initial: { full_name: string; phone: string; notify_email: boolean };
}) {
  const [form, setForm] = useState(initial);
  const [pending, start] = useTransition();
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwPending, setPwPending] = useState(false);

  return (
    <>
      <Card>
        <CardHeader title="Profile" />
        <form
          className="flex flex-col gap-4 px-5 pb-5 pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await updateMyProfile(form);
              if (r.ok) toast.success("Profile saved");
              else toast.error(r.error);
            });
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="a-name">
              <Input id="a-name" name="name" autoComplete="name" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </Field>
            <Field label="Phone" htmlFor="a-phone">
              <Input id="a-phone" name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Field>
          </div>
          <label className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2.5 text-[13.5px]">
            <span>
              <span className="font-semibold">Email me about 1-2★ reviews</span>
              <span className="block text-[12px] text-muted">Sent to {email} for the outlets you can see. Other addresses can be added in Settings.</span>
            </span>
            <Toggle label="Email alerts" checked={form.notify_email} onCheckedChange={(v) => setForm({ ...form, notify_email: v })} />
          </label>
          <Button type="submit" disabled={pending} className="self-start">
            {pending ? "Saving…" : "Save profile"}
          </Button>
        </form>
      </Card>

      <Card>
        <CardHeader title="Change password" description="Replace a temporary password with one only you know." />
        <form
          className="flex flex-col gap-4 px-5 pb-5 pt-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setPwError(null);
            if (pw.next.length < 10) return setPwError("Use at least 10 characters.");
            if (pw.next !== pw.confirm) return setPwError("The new passwords do not match.");
            setPwPending(true);
            const supabase = createClient();
            const check = await supabase.auth.signInWithPassword({ email, password: pw.current });
            if (check.error) {
              setPwPending(false);
              return setPwError("Your current password is not right.");
            }
            const { error } = await supabase.auth.updateUser({ password: pw.next });
            setPwPending(false);
            if (error) return setPwError(error.message);
            setPw({ current: "", next: "", confirm: "" });
            toast.success("Password changed");
          }}
        >
          <input type="email" autoComplete="username" value={email} readOnly hidden />
          <Field label="Current password" htmlFor="pw-current">
            <Input id="pw-current" type="password" autoComplete="current-password" required value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="New password" htmlFor="pw-new" hint="At least 10 characters">
              <Input id="pw-new" type="password" autoComplete="new-password" required value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            </Field>
            <Field label="Confirm new password" htmlFor="pw-confirm">
              <Input id="pw-confirm" type="password" autoComplete="new-password" required value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            </Field>
          </div>
          {pwError && (
            <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-[13px] font-medium text-bad">
              {pwError}
            </p>
          )}
          <Button type="submit" disabled={pwPending} className="self-start">
            {pwPending ? "Updating…" : "Change password"}
          </Button>
        </form>
      </Card>
    </>
  );
}
