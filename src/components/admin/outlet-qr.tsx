"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowsClockwiseIcon,
  CopyIcon,
  DownloadSimpleIcon,
  PencilSimpleIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { PLACEMENT_LABEL, type Placement } from "@/lib/types";
import { cn } from "@/lib/utils";
import { parsePlaceId } from "@/lib/google";
import { Badge, Button, Card, Field, Input, Select } from "./ui";
import { Modal, Toggle } from "./client-ui";
import { saveOutlet, setOutletActive, setOutletManagers } from "@/app/admin/(console)/outlets/actions";
import { createQr, regenerateQr, setQrActive } from "@/app/admin/(console)/qr/actions";

type Res = { ok: boolean; error?: string };
function useAction() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Res>, success?: string, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        if (success) toast.success(success);
        after?.();
      } else toast.error(r.error ?? "Something went wrong");
    });
  return { pending, run };
}

/* ---------- Outlets ---------- */

export function OutletFormButton({
  outlet,
}: {
  outlet?: { id: string; name: string; city: string; address: string | null; phone: string | null;
    google_place_id: string | null;
    google_positive_only: boolean;
  };
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: outlet?.name ?? "Qasr Laban",
    city: outlet?.city ?? "",
    address: outlet?.address ?? "",
    phone: outlet?.phone ?? "",
    googlePlaceId: outlet?.google_place_id ?? "",
    googlePositiveOnly: outlet?.google_positive_only ?? false,
  });
  const { pending, run } = useAction();
  const set = (k: "name" | "city" | "address" | "phone" | "googlePlaceId") => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <Modal
      open={open}
      onOpenChange={setOpen}
      title={outlet ? "Edit outlet" : "Add outlet"}
      description={outlet ? undefined : "A billing-counter QR code is created automatically."}
      trigger={
        outlet ? (
          <Button variant="secondary">
            <PencilSimpleIcon size={15} /> Edit
          </Button>
        ) : (
          <Button>
            <PlusIcon size={15} weight="bold" /> Add outlet
          </Button>
        )
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(
            async () => {
              const r = await saveOutlet(outlet?.id ?? null, form);
              if (r.ok && !outlet && r.id) router.push(`/admin/outlets/${r.id}`);
              return r;
            },
            outlet ? "Outlet updated" : "Outlet created",
            () => {
              // Show what was stored: a pasted Google link is saved as its bare Place ID.
              setForm((f) => ({ ...f, googlePlaceId: parsePlaceId(f.googlePlaceId) ?? "" }));
              setOpen(false);
            },
          );
        }}
      >
        <Field label="Outlet name" htmlFor="o-name">
          <Input id="o-name" required value={form.name} onChange={set("name")} maxLength={80} />
        </Field>
        <Field label="City" htmlFor="o-city">
          <Input id="o-city" required value={form.city} onChange={set("city")} maxLength={60} placeholder="Kochi" />
        </Field>
        <Field label="Address" htmlFor="o-address">
          <Input id="o-address" value={form.address} onChange={set("address")} maxLength={200} />
        </Field>
        <Field label="Phone" htmlFor="o-phone">
          <Input id="o-phone" type="tel" value={form.phone} onChange={set("phone")} maxLength={30} />
        </Field>
        <Field
          label="Google Place ID"
          htmlFor="o-google"
          hint={
            <>
              After sending feedback, every guest is offered a link to review this outlet on Google. Find the ID with{" "}
              <a
                href="https://developers.google.com/maps/documentation/places/web-service/place-id#find-id"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand hover:underline"
              >
                Google&apos;s Place ID Finder
              </a>
              . Leave blank to turn it off.
            </>
          }
        >
          <Input
            id="o-google"
            value={form.googlePlaceId}
            onChange={set("googlePlaceId")}
            maxLength={500}
            placeholder="ChIJ…"
            autoComplete="off"
            spellCheck={false}
          />
        </Field>
        <div className="flex flex-col gap-1.5 rounded-lg border border-line px-3.5 py-3">
          <label className="flex items-center justify-between gap-3 text-[13px] font-semibold text-ink-2">
            Positive reviews only
            <Toggle
              label="Offer the Google link only to 4 and 5 star guests"
              checked={form.googlePositiveOnly}
              onCheckedChange={(v) => setForm({ ...form, googlePositiveOnly: v })}
              disabled={!form.googlePlaceId.trim()}
            />
          </label>
          <p className="text-[12.5px] leading-relaxed text-muted">
            Only guests who rate 4 or 5 stars see the Google link.{" "}
            <span className="text-warn">
              Google&apos;s review policy does not allow asking only happy customers, so it may remove reviews or flag
              the listing if it notices.
            </span>
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {outlet ? "Save changes" : "Create outlet"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function OutletActiveToggle({ id, active, disabled }: { id: string; active: boolean; disabled?: boolean }) {
  const { pending, run } = useAction();
  return (
    <label className="inline-flex items-center gap-2 text-[13px] font-medium text-ink-2">
      <Toggle
        label="Outlet active"
        checked={active}
        disabled={disabled || pending}
        onCheckedChange={(v) => run(() => setOutletActive(id, v), v ? "Outlet activated" : "Outlet deactivated. Its QR codes now show a resting screen.")}
      />
      {active ? "Active" : "Inactive"}
    </label>
  );
}

export function ManagersEditor({
  outletId,
  staff,
  assigned,
}: {
  outletId: string;
  staff: { user_id: string; full_name: string; email: string | null }[];
  assigned: string[];
}) {
  const [sel, setSel] = useState<string[]>(assigned);
  const { pending, run } = useAction();
  const dirty = sel.slice().sort().join() !== assigned.slice().sort().join();
  if (!staff.length)
    return <p className="text-[13px] text-muted">No outlet manager accounts yet. Invite one from the team settings.</p>;
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-1">
        {staff.map((s) => {
          const on = sel.includes(s.user_id);
          return (
            <li key={s.user_id}>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => setSel(on ? sel.filter((x) => x !== s.user_id) : [...sel, s.user_id])}
                  className="size-4 accent-[var(--brand)]"
                />
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-semibold text-ink">{s.full_name}</span>
                  <span className="block truncate text-[12px] text-muted">{s.email}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {dirty && (
        <Button disabled={pending} onClick={() => run(() => setOutletManagers(outletId, sel), "Managers updated")} className="self-start">
          Save managers
        </Button>
      )}
    </div>
  );
}

/* ---------- QR codes ---------- */

const PLACEMENTS: Placement[] = ["table", "counter", "takeaway", "delivery", "other"];

export function NewQrButton({ outlets, defaultOutlet }: { outlets: { id: string; name: string }[]; defaultOutlet?: string }) {
  const [open, setOpen] = useState(false);
  const [outletId, setOutletId] = useState(defaultOutlet ?? outlets[0]?.id ?? "");
  const [placement, setPlacement] = useState<Placement>("table");
  const [label, setLabel] = useState("");
  const { pending, run } = useAction();
  return (
    <Modal
      open={open}
      onOpenChange={setOpen}
      title="New QR code"
      description="Each code knows its outlet and placement, so customers never pick an outlet."
      trigger={
        <Button>
          <PlusIcon size={15} weight="bold" /> New QR code
        </Button>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => createQr({ outletId, placement, label }), "QR code created", () => {
            setOpen(false);
            setLabel("");
          });
        }}
      >
        <Field label="Outlet" htmlFor="qr-outlet">
          <Select id="qr-outlet" value={outletId} onChange={(e) => setOutletId(e.target.value)}>
            {outlets.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Placement" htmlFor="qr-place">
          <Select id="qr-place" value={placement} onChange={(e) => setPlacement(e.target.value as Placement)}>
            {PLACEMENTS.map((p) => (
              <option key={p} value={p}>
                {PLACEMENT_LABEL[p]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Label" htmlFor="qr-label" hint="Optional. For example: Table 4, Family section, Swiggy bags.">
          <Input id="qr-label" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending || !outletId}>
            Create QR code
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function QrCard({
  qr,
  svg,
  url,
  canManage,
  outletName,
}: {
  qr: { id: string; token: string; placement: Placement; label: string | null; is_active: boolean; scan_count: number; reviews: number };
  svg: string;
  url: string;
  canManage: boolean;
  outletName?: string;
}) {
  const { pending, run } = useAction();
  const conv = qr.scan_count ? Math.round((qr.reviews / qr.scan_count) * 100) : null;
  return (
    <Card className={cn("flex flex-col overflow-hidden", !qr.is_active && "opacity-70")}>
      <div className="flex gap-4 p-4">
        <div
          className={cn("size-28 shrink-0 overflow-hidden rounded-lg border border-line bg-white p-1 [&>svg]:size-full", !qr.is_active && "grayscale")}
          // SVG generated server-side by the qrcode library from our own URL
          dangerouslySetInnerHTML={{ __html: svg }}
          role="img"
          aria-label={`QR code for ${qr.label ?? PLACEMENT_LABEL[qr.placement]}`}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[14.5px] font-semibold text-ink">{qr.label ?? PLACEMENT_LABEL[qr.placement]}</p>
              <p className="text-[12.5px] text-muted">
                {outletName ? `${outletName} · ` : ""}
                {PLACEMENT_LABEL[qr.placement]}
              </p>
            </div>
            {!qr.is_active && <Badge>Inactive</Badge>}
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(url).then(() => toast.success("Link copied"));
            }}
            className="mt-1 inline-flex w-fit max-w-full items-center gap-1.5 truncate rounded-md bg-surface px-2 py-1 font-mono text-[12px] text-ink-2 hover:bg-surface-2"
            title="Copy feedback link"
          >
            <CopyIcon size={12} className="shrink-0" />
            <span className="truncate">/r/{qr.token}</span>
          </button>
          <dl className="mt-auto flex gap-4 pt-2 text-[12.5px]">
            <div>
              <dt className="text-muted">Scans</dt>
              <dd className="font-mono font-semibold tabular">{qr.scan_count}</dd>
            </div>
            <div>
              <dt className="text-muted">Reviews</dt>
              <dd className="font-mono font-semibold tabular">{qr.reviews}</dd>
            </div>
            <div>
              <dt className="text-muted">Conversion</dt>
              <dd className="font-mono font-semibold tabular">{conv === null ? "-" : `${conv}%`}</dd>
            </div>
          </dl>
        </div>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-line bg-surface/60 px-4 py-2.5">
        <DownloadSimpleIcon size={15} className="text-muted" aria-hidden />
        {(["png", "svg", "pdf"] as const).map((f) => (
          <a
            key={f}
            href={`/api/qr/${qr.id}/${f}`}
            download
            className="rounded-md px-2 py-1 text-[12.5px] font-semibold uppercase text-brand hover:bg-brand-soft"
            aria-label={`Download ${f.toUpperCase()}${f === "pdf" ? " print card" : ""}`}
          >
            {f}
          </a>
        ))}
        {canManage && (
          <div className="ml-auto flex items-center gap-2">
            {qr.is_active && (
              <Button
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={() => {
                  if (confirm("Retire this code and issue a new one? Printed copies of the old code will stop working."))
                    run(() => regenerateQr(qr.id), "New code issued. Reprint and replace the old one.");
                }}
                title="Regenerate"
              >
                <ArrowsClockwiseIcon size={14} /> Regenerate
              </Button>
            )}
            <Toggle
              label={qr.is_active ? "Deactivate QR code" : "Activate QR code"}
              checked={qr.is_active}
              disabled={pending}
              onCheckedChange={(v) => run(() => setQrActive(qr.id, v), v ? "QR code active" : "QR code deactivated")}
            />
          </div>
        )}
      </div>
    </Card>
  );
}
