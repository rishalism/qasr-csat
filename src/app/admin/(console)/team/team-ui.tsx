"use client";

import { useState, useTransition } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import { toast } from "sonner";
import { CopyIcon, KeyIcon, PencilSimpleIcon, ShieldSlashIcon, UserMinusIcon, UserPlusIcon } from "@phosphor-icons/react";
import { ROLE_LABEL, type StaffRole } from "@/lib/types";
import { Badge, Button, Card, Field, Input, Select } from "@/components/admin/ui";
import { Modal, Toggle } from "@/components/admin/client-ui";
import { createStaff, removeStaff, resetStaffMfa, resetStaffPassword, updateStaff } from "./actions";
import { shortOutletName } from "@/lib/utils";

type Outlet = { id: string; name: string };
type Staff = {
  id: string;
  name: string;
  email: string | null;
  role: StaffRole;
  notify: boolean;
  outletIds: string[];
  lastSignIn: string | null;
  /** Has a verified authenticator app */
  mfa: boolean;
};

const ROLE_HINT: Record<StaffRole, string> = {
  super_admin: "Everything, including team, questions, outlets and customer exports.",
  manager: "All outlets: reviews, analytics, alerts and reports. No setup changes.",
  outlet_manager: "Only the outlets you pick below.",
};

function OutletPicker({ outlets, value, onChange }: { outlets: Outlet[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 text-[13px] font-semibold text-ink-2">Outlets</legend>
      <div className="grid gap-1 sm:grid-cols-2">
        {outlets.map((o) => {
          const on = value.includes(o.id);
          return (
            <label key={o.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 py-2 text-[13.5px] hover:bg-surface">
              <input
                type="checkbox"
                checked={on}
                onChange={() => onChange(on ? value.filter((x) => x !== o.id) : [...value, o.id])}
                className="size-4 accent-[var(--brand)]"
              />
              {o.name}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function PasswordReveal({ email, password, onDone }: { email: string; password: string; onDone: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[13.5px] text-ink-2">
        Share these sign-in details privately. The password is shown only once; they can change it under Account after signing in.
      </p>
      <div className="rounded-lg bg-surface p-4 font-mono text-[13.5px]">
        <p>
          <span className="text-muted">Sign in: </span>
          {typeof window !== "undefined" ? `${window.location.origin}/admin/login` : "/admin/login"}
        </p>
        <p>
          <span className="text-muted">Email: </span>
          {email}
        </p>
        <p>
          <span className="text-muted">Password: </span>
          <span className="font-semibold text-ink">{password}</span>
        </p>
      </div>
      <div className="flex justify-end gap-2">
        <Button
          variant="secondary"
          onClick={() =>
            navigator.clipboard
              .writeText(`Qasr Laban console\n${window.location.origin}/admin/login\nEmail: ${email}\nTemporary password: ${password}`)
              .then(() => toast.success("Copied"))
          }
        >
          <CopyIcon size={15} /> Copy details
        </Button>
        <Button onClick={onDone}>Done</Button>
      </div>
    </div>
  );
}

export function AddStaffButton({ outlets }: { outlets: Outlet[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [form, setForm] = useState({ full_name: "", email: "", role: "outlet_manager" as StaffRole, outletIds: [] as string[] });
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const reset = () => {
    setForm({ full_name: "", email: "", role: "outlet_manager", outletIds: [] });
    setCreated(null);
  };
  return (
    <Modal
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) reset();
      }}
      title={created ? "Account created" : "Add team member"}
      trigger={
        <Button>
          <UserPlusIcon size={16} /> Add team member
        </Button>
      }
    >
      {created ? (
        <PasswordReveal email={created.email} password={created.password} onDone={() => setOpen(false)} />
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await createStaff(form);
              if (r.ok) setCreated({ email: form.email.toLowerCase(), password: r.password });
              else toast.error(r.error);
            });
          }}
        >
          <Field label="Full name" htmlFor="s-name">
            <Input id="s-name" required autoComplete="off" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </Field>
          <Field label="Work email" htmlFor="s-email">
            <Input
              id="s-email"
              type="email"
              required
              spellCheck={false}
              autoComplete="off"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </Field>
          <Field label="Role" htmlFor="s-role" hint={ROLE_HINT[form.role]}>
            <Select id="s-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as StaffRole })}>
              {(Object.keys(ROLE_LABEL) as StaffRole[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </Select>
          </Field>
          {form.role === "outlet_manager" && (
            <OutletPicker outlets={outlets} value={form.outletIds} onChange={(v) => setForm({ ...form, outletIds: v })} />
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Creating…" : "Create account"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function EditStaff({ s, outlets }: { s: Staff; outlets: Outlet[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [role, setRole] = useState(s.role);
  const [outletIds, setOutletIds] = useState(s.outletIds);
  const [notify, setNotify] = useState(s.notify);
  return (
    <Modal
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) {
          setRole(s.role);
          setOutletIds(s.outletIds);
          setNotify(s.notify);
        }
      }}
      title={`Edit ${s.name}`}
      trigger={
        <Button variant="ghost" size="sm" aria-label={`Edit ${s.name}`}>
          <PencilSimpleIcon size={15} />
        </Button>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await updateStaff(s.id, { role, outletIds, notify_email: notify });
            if (r.ok) {
              toast.success("Saved");
              setOpen(false);
            } else toast.error(r.error);
          });
        }}
      >
        <Field label="Role" htmlFor={`r-${s.id}`} hint={ROLE_HINT[role]}>
          <Select id={`r-${s.id}`} value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
            {(Object.keys(ROLE_LABEL) as StaffRole[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </Select>
        </Field>
        {role === "outlet_manager" && <OutletPicker outlets={outlets} value={outletIds} onChange={setOutletIds} />}
        <label className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2.5 text-[13.5px]">
          <span>
            <span className="font-semibold">Email alerts</span>
            <span className="block text-[12px] text-muted">For 1-2★ reviews at their outlets</span>
          </span>
          <Toggle label="Email alerts" checked={notify} onCheckedChange={setNotify} />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ResetPassword({ s }: { s: Staff }) {
  const [pending, start] = useTransition();
  const [pw, setPw] = useState<string | null>(null);
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Reset password for ${s.name}`}
        title="Reset password"
        disabled={pending}
        onClick={() => {
          if (!confirm(`Give ${s.name} a new temporary password? Their current password stops working.`)) return;
          start(async () => {
            const r = await resetStaffPassword(s.id);
            if (r.ok) setPw(r.password);
            else toast.error(r.error);
          });
        }}
      >
        <KeyIcon size={15} />
      </Button>
      <Modal open={!!pw} onOpenChange={(v) => !v && setPw(null)} title="New temporary password">
        {pw && <PasswordReveal email={s.email ?? ""} password={pw} onDone={() => setPw(null)} />}
      </Modal>
    </>
  );
}

function ResetMfa({ s }: { s: Staff }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label={`Reset two-factor sign-in for ${s.name}`}
      title="Reset 2FA (lost phone)"
      disabled={pending}
      onClick={() => {
        if (!confirm(`Remove ${s.name}'s authenticator app? They set up a new one at their next sign-in.`)) return;
        start(async () => {
          const r = await resetStaffMfa(s.id);
          if (r.ok) toast.success(`2FA reset for ${s.name}`);
          else toast.error(r.error);
        });
      }}
    >
      <ShieldSlashIcon size={15} />
    </Button>
  );
}

function RemoveStaff({ s }: { s: Staff }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label={`Remove ${s.name}`}
      title="Remove access"
      disabled={pending}
      onClick={() => {
        if (!confirm(`Remove ${s.name}'s console access? Their notes stay on reviews.`)) return;
        start(async () => {
          const r = await removeStaff(s.id);
          if (r.ok) toast.success(`${s.name} no longer has access`);
          else toast.error(r.error);
        });
      }}
    >
      <UserMinusIcon size={15} />
    </Button>
  );
}

export function TeamTable({ staff, outlets, meId }: { staff: Staff[]; outlets: Outlet[]; meId: string }) {
  const outletName = new Map(outlets.map((o) => [o.id, shortOutletName(o.name)]));
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[840px] text-[13.5px]">
          <thead className="bg-surface text-left text-[12px] text-muted">
            <tr>
              <th scope="col" className="px-5 py-2.5 font-semibold">Name</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Role</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Outlets</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">2FA</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Email alerts</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Last sign-in</th>
              <th scope="col" className="px-5 py-2.5 text-right font-semibold">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {staff.map((s) => (
              <tr key={s.id} className="border-t border-line">
                <td className="px-5 py-3">
                  <p className="font-semibold">
                    {s.name} {s.id === meId && <span className="text-[12px] font-normal text-muted">(you)</span>}
                  </p>
                  <p className="text-[12.5px] text-muted">{s.email}</p>
                </td>
                <td className="px-3 py-3">
                  <Badge tone={s.role === "super_admin" ? "brand" : "neutral"}>{ROLE_LABEL[s.role]}</Badge>
                </td>
                <td className="px-3 py-3 text-ink-2">
                  {s.role === "outlet_manager" ? s.outletIds.map((id) => outletName.get(id)).join(", ") || "None" : "All outlets"}
                </td>
                <td className="px-3 py-3">
                  {s.mfa ? (
                    <Badge tone="good">On</Badge>
                  ) : s.role === "outlet_manager" ? (
                    <Badge>Off</Badge>
                  ) : (
                    <Badge tone="warn" className="cursor-help">
                      <span title="Required for this role. They set it up at their next sign-in.">Next sign-in</span>
                    </Badge>
                  )}
                </td>
                <td className="px-3 py-3">{s.notify ? <Badge tone="good">On</Badge> : <Badge>Off</Badge>}</td>
                {/* relative time ticks between server render and hydration */}
                <td className="px-3 py-3 text-ink-2" suppressHydrationWarning>
                  {s.lastSignIn ? formatDistanceToNowStrict(new Date(s.lastSignIn), { addSuffix: true }) : "Never"}
                </td>
                <td className="px-5 py-3">
                  <div className="flex justify-end gap-0.5">
                    <EditStaff s={s} outlets={outlets} />
                    <ResetPassword s={s} />
                    {s.mfa && s.id !== meId && <ResetMfa s={s} />}
                    {s.id !== meId && <RemoveStaff s={s} />}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
