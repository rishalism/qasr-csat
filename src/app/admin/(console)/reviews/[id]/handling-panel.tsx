"use client";

import { useState, useTransition } from "react";
import { fmt } from "@/lib/dates";
import { toast } from "sonner";
import { ArrowRightIcon, ChatCenteredTextIcon, PhoneCallIcon } from "@phosphor-icons/react";
import { STATUS_LABEL, type ReviewStatus } from "@/lib/types";
import { Button, Card, CardHeader, Textarea } from "@/components/admin/ui";
import { cn } from "@/lib/utils";
import { addReviewNote, setReviewStatus } from "../actions";

interface Event {
  id: string;
  kind: "note" | "status_change" | "contacted";
  body: string | null;
  from: ReviewStatus | null;
  to: ReviewStatus | null;
  at: string;
  actor: string;
}

const STATUSES: ReviewStatus[] = ["new", "in_review", "resolved"];

export function HandlingPanel({
  reviewId,
  status,
  rating,
  events,
}: {
  reviewId: string;
  status: ReviewStatus;
  rating: number;
  events: Event[];
}) {
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    start(async () => {
      const res = await fn();
      if (res.ok) toast.success(success);
      else toast.error(res.error ?? "Something went wrong");
    });

  return (
    <Card>
      <CardHeader
        title="Handling"
        description={rating <= 2 ? "Negative review. Reach out, note what was done, then resolve." : "Track follow-up and internal notes."}
      />
      <div className="flex flex-col gap-4 px-5 pb-5 pt-4">
        <div role="radiogroup" aria-label="Review status" className="grid grid-cols-3 gap-1 rounded-lg bg-surface p-1">
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={status === s}
              disabled={pending}
              onClick={() => run(() => setReviewStatus(reviewId, s, note || undefined), `Marked as ${STATUS_LABEL[s].toLowerCase()}`)}
              className={cn(
                "h-9 rounded-md text-[13px] font-semibold transition-colors",
                status === s ? "bg-canvas text-ink shadow-sm" : "text-muted hover:text-ink",
              )}
            >
              {STATUS_LABEL[s]}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="note" className="text-[13px] font-semibold text-ink-2">
            Internal note
          </label>
          <Textarea
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
            placeholder="What happened, what did you do, what was offered…"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={pending || !note.trim()}
              onClick={() =>
                run(async () => {
                  const r = await addReviewNote(reviewId, note, "note");
                  if (r.ok) setNote("");
                  return r;
                }, "Note added")
              }
            >
              <ChatCenteredTextIcon size={16} /> Add note
            </Button>
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() =>
                run(async () => {
                  const r = await addReviewNote(reviewId, note, "contacted");
                  if (r.ok) setNote("");
                  return r;
                }, "Logged customer contact")
              }
            >
              <PhoneCallIcon size={16} /> Log contact
            </Button>
          </div>
        </div>

        <div>
          <p className="mb-2 text-[12.5px] font-semibold text-muted">Timeline</p>
          {events.length === 0 ? (
            <p className="text-[13px] text-muted">No activity yet.</p>
          ) : (
            <ol className="relative flex flex-col gap-4 border-l border-line pl-5">
              {events.map((e) => (
                <li key={e.id} className="relative">
                  <span
                    aria-hidden
                    className={cn(
                      "absolute -left-[25px] top-1 size-2.5 rounded-full ring-4 ring-canvas",
                      e.kind === "status_change" ? "bg-brand" : e.kind === "contacted" ? "bg-good" : "bg-line-strong",
                    )}
                  />
                  <p className="text-[13px] text-ink">
                    <span className="font-semibold">{e.actor}</span>{" "}
                    {e.kind === "status_change" && e.to ? (
                      <span className="inline-flex items-center gap-1 text-ink-2">
                        moved {e.from ? STATUS_LABEL[e.from] : ""} <ArrowRightIcon size={11} /> {STATUS_LABEL[e.to]}
                      </span>
                    ) : e.kind === "contacted" ? (
                      <span className="text-ink-2">contacted the customer</span>
                    ) : (
                      <span className="text-ink-2">added a note</span>
                    )}
                  </p>
                  {e.body && <p className="mt-1 whitespace-pre-line rounded-lg bg-surface px-3 py-2 text-[13px] text-ink-2">{e.body}</p>}
                  <p className="mt-1 text-[12px] text-muted">{fmt(new Date(e.at), "d MMM yyyy, h:mm a")}</p>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </Card>
  );
}
