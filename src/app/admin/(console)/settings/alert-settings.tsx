"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { EnvelopeSimpleIcon, PlusIcon, StorefrontIcon, XIcon } from "@phosphor-icons/react";
import { Badge, Button, Card, CardHeader, Input } from "@/components/admin/ui";
import { cn, shortOutletName } from "@/lib/utils";
import { addAlertRecipient, removeAlertRecipient } from "./actions";

type Email = { id: string; email: string };
export interface OutletAlerts {
  id: string;
  name: string;
  isActive: boolean;
  emails: Email[];
  /** Assigned outlet managers who have email alerts on (included automatically) */
  staff: string[];
}

export function AlertSettings({
  showGlobal,
  canEditGlobal,
  globalEmails,
  leads,
  outlets,
}: {
  showGlobal: boolean;
  canEditGlobal: boolean;
  globalEmails: Email[];
  leads: string[];
  outlets: OutletAlerts[];
}) {
  return (
    <>
      {showGlobal && (
        <Card>
          <CardHeader
            title="All outlets"
            description="These addresses get an email for every low rating, at any outlet."
            action={!canEditGlobal && <Badge>Super admin only</Badge>}
          />
          <div className="flex flex-col gap-3 px-5 pb-5 pt-4">
            <EmailList outletId={null} emails={globalEmails} canEdit={canEditGlobal} />
            <AutoNote names={leads} what="Managers and super admins with email alerts on" />
          </div>
        </Card>
      )}

      <Card>
        <CardHeader
          title="By outlet"
          description="Addresses here only hear about their own outlet, such as that outlet's manager."
        />
        {outlets.length === 0 ? (
          <p className="px-5 pb-5 pt-3 text-[13.5px] text-muted">No outlets yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {outlets.map((o) => (
              <li key={o.id} className="grid gap-3 px-5 py-4 md:grid-cols-[13rem_1fr] md:gap-6">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                    <StorefrontIcon size={16} className="shrink-0 text-muted" aria-hidden />
                    <span className="truncate">{shortOutletName(o.name)}</span>
                  </p>
                  {!o.isActive && <p className="mt-0.5 text-[12px] text-muted">Outlet paused</p>}
                </div>
                <div className="flex min-w-0 flex-col gap-3">
                  <EmailList outletId={o.id} emails={o.emails} canEdit />
                  <AutoNote names={o.staff} what="Outlet managers with email alerts on" />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function AutoNote({ names, what }: { names: string[]; what: string }) {
  if (!names.length) return null;
  return (
    <p className="text-[12.5px] text-muted">
      Also included automatically: {names.join(", ")}.{" "}
      <span className="text-muted/80">({what}, set in Account.)</span>
    </p>
  );
}

function EmailList({ outletId, emails, canEdit }: { outletId: string | null; emails: Email[]; canEdit: boolean }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [removing, setRemoving] = useState<string | null>(null);
  const inputId = `alert-email-${outletId ?? "all"}`;

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await addAlertRecipient({ outletId, email: value });
      if (r.ok) {
        toast.success(`${value.trim().toLowerCase()} will get alerts`);
        setValue("");
      } else setError(r.error);
    });
  };

  const remove = (row: Email) => {
    setRemoving(row.id);
    start(async () => {
      const r = await removeAlertRecipient(row.id);
      setRemoving(null);
      if (r.ok) toast.success(`${row.email} removed`);
      else toast.error(r.error);
    });
  };

  return (
    <div className="flex flex-col gap-2.5">
      {emails.length ? (
        <ul className="flex flex-wrap gap-2" aria-label="Alert email addresses">
          {emails.map((row) => (
            <li
              key={row.id}
              className={cn(
                "inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border border-line bg-surface pl-3 text-[13px] text-ink",
                canEdit ? "pr-1" : "pr-3",
                removing === row.id && "opacity-50",
              )}
            >
              <EnvelopeSimpleIcon size={14} className="shrink-0 text-muted" aria-hidden />
              <span className="truncate">{row.email}</span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => remove(row)}
                  disabled={pending}
                  aria-label={`Remove ${row.email}`}
                  title="Remove"
                  className="grid size-6 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-bad disabled:opacity-50"
                >
                  <XIcon size={12} weight="bold" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-muted">No extra addresses yet.</p>
      )}

      {canEdit && (
        <form onSubmit={add} className="flex flex-col gap-1.5" noValidate>
          <label htmlFor={inputId} className="sr-only">
            Add an alert email
          </label>
          <div className="flex max-w-md gap-2">
            <Input
              id={inputId}
              type="email"
              inputMode="email"
              autoComplete="off"
              placeholder="name@example.com"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (error) setError(null);
              }}
              aria-invalid={!!error}
              aria-describedby={error ? `${inputId}-err` : undefined}
            />
            <Button type="submit" variant="secondary" disabled={pending || !value.trim()}>
              <PlusIcon size={14} weight="bold" />
              Add
            </Button>
          </div>
          {error && (
            <p id={`${inputId}-err`} role="alert" className="text-[12.5px] font-medium text-bad">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
