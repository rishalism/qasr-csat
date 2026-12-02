"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowSquareOutIcon,
  DotsSixVerticalIcon,
  GitBranchIcon,
  PencilSimpleIcon,
  PlusIcon,
  StarIcon,
  TrashIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { visibleQuestions } from "@/lib/questions/engine";
import { TOPIC_LABEL } from "@/lib/sentiment/lexicon";
import { QUESTION_TYPE_LABEL, t, type Question, type QuestionOption, type QuestionType, type ShowIf } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, Field, Input, Select } from "@/components/admin/ui";
import { Modal, Toggle } from "@/components/admin/client-ui";
import { deleteQuestion, reorderQuestions, saveQuestion, setQuestionEnabled, type QuestionPayload } from "./actions";

type Outlet = { id: string; name: string };
type Product = { id: string; name: string; emoji: string | null };

const CHOICE_TYPES: QuestionType[] = ["single", "multi", "emoji"];
const TEXT_TYPES: QuestionType[] = ["short_text", "long_text"];
const MAX_RECOMMENDED = 5;

function describeCondition(cond: ShowIf, all: Question[], products: Product[]) {
  const parent = all.find((q) => q.id === cond.question_id);
  if (!parent) return "Depends on a removed question";
  let value = String(cond.value);
  if (parent.type === "yes_no") value = cond.value === true || cond.value === "true" ? "Yes" : "No";
  else if (parent.type === "products") value = products.find((p) => p.id === cond.value)?.name ?? value;
  else {
    const o = parent.options.find((x) => x.id === cond.value);
    if (o) value = t(o.label);
  }
  const op = cond.op === "includes" ? "includes" : cond.op === "equals" ? "is" : "is not";
  return `If "${t(parent.prompt)}" ${op} ${value}`;
}

export function QuestionBuilder({
  questions,
  allQuestions,
  outlets,
  products,
  scope,
  previewToken,
}: {
  questions: Question[];
  allQuestions: Question[];
  outlets: Outlet[];
  products: Product[];
  scope: string | null;
  previewToken: string | null;
}) {
  const [items, setItems] = useState(questions);
  const [synced, setSynced] = useState(questions);
  if (synced !== questions) {
    setSynced(questions);
    setItems(questions);
  }
  const [pending, start] = useTransition();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = items.findIndex((q) => q.id === e.active.id);
    const to = items.findIndex((q) => q.id === e.over!.id);
    const next = arrayMove(items, from, to);
    setItems(next);
    start(async () => {
      const r = await reorderQuestions(next.map((q) => q.id));
      if (!r.ok) {
        toast.error(r.error);
        setItems(items);
      }
    });
  };

  const outletName = (id: string | null) => (id ? (outlets.find((o) => o.id === id)?.name ?? "Outlet") : "All outlets");

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      <div className="flex flex-col gap-3 xl:col-span-8">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-muted">
            Drag to reorder. Customers see one question per screen, filtered by their star rating.
          </p>
          <QuestionEditor outlets={outlets} products={products} allQuestions={allQuestions} defaultOutlet={scope} />
        </div>
        <Card className="overflow-hidden">
          {items.length === 0 ? (
            <p className="px-5 py-10 text-center text-[13.5px] text-muted">No questions yet for this scope.</p>
          ) : (
            <DndContext id="question-order" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={items.map((q) => q.id)} strategy={verticalListSortingStrategy}>
                <ul aria-busy={pending}>
                  {items.map((q, i) => (
                    <SortableRow key={q.id} id={q.id} index={i}>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className={cn("text-[14px] font-semibold", !q.is_enabled && "text-muted line-through decoration-1")}>
                            {t(q.prompt)}
                          </p>
                          {q.is_required && <span className="text-[12px] font-semibold text-bad">Required</span>}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <Badge>{QUESTION_TYPE_LABEL[q.type]}</Badge>
                          <Badge tone={q.outlet_id ? "brand" : "neutral"}>{outletName(q.outlet_id)}</Badge>
                          {(q.rating_min > 1 || q.rating_max < 5) && (
                            <Badge tone="warn">
                              <StarIcon size={11} weight="fill" />
                              {q.rating_min === q.rating_max ? q.rating_min : `${q.rating_min}-${q.rating_max}`} only
                            </Badge>
                          )}
                          {q.show_if && (
                            <span className="inline-flex items-center gap-1 text-[12px] text-ink-2">
                              <GitBranchIcon size={13} className="text-brand" />
                              {describeCondition(q.show_if, allQuestions, products)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <EnableToggle id={q.id} enabled={q.is_enabled} />
                        <QuestionEditor
                          question={q}
                          outlets={outlets}
                          products={products}
                          allQuestions={allQuestions}
                          defaultOutlet={scope}
                        />
                        <DeleteButton id={q.id} prompt={t(q.prompt)} />
                      </div>
                    </SortableRow>
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          )}
        </Card>
      </div>

      <div className="xl:col-span-4">
        <FlowPreview questions={items} products={products} previewToken={previewToken} scope={scope} />
      </div>
    </div>
  );
}

function SortableRow({ id, index, children }: { id: string; index: number; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex items-center gap-3 border-b border-line bg-canvas px-3 py-3 last:border-b-0",
        isDragging && "relative z-10 shadow-[var(--shadow-lift)]",
      )}
    >
      <button
        type="button"
        className="grid size-8 shrink-0 cursor-grab place-items-center rounded-md text-muted hover:bg-surface-2 active:cursor-grabbing"
        aria-label={`Reorder question ${index + 1}`}
        {...attributes}
        {...listeners}
      >
        <DotsSixVerticalIcon size={18} weight="bold" />
      </button>
      <span className="w-5 shrink-0 text-center font-mono text-[12px] text-muted tabular">{index + 1}</span>
      {children}
    </li>
  );
}

function EnableToggle({ id, enabled }: { id: string; enabled: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Toggle
      label={enabled ? "Disable question" : "Enable question"}
      checked={enabled}
      disabled={pending}
      onCheckedChange={(v) =>
        start(async () => {
          const r = await setQuestionEnabled(id, v);
          if (!r.ok) toast.error(r.error);
        })
      }
    />
  );
}

function DeleteButton({ id, prompt }: { id: string; prompt: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label={`Delete "${prompt}"`}
      disabled={pending}
      onClick={() => {
        if (!confirm(`Delete "${prompt}"? Past answers stay on existing reviews.`)) return;
        start(async () => {
          const r = await deleteQuestion(id);
          if (r.ok) toast.success("Question deleted");
          else toast.error(r.error);
        });
      }}
    >
      <TrashIcon size={15} />
    </Button>
  );
}

/* ---------- Preview ---------- */

function FlowPreview({
  questions,
  products,
  previewToken,
  scope,
}: {
  questions: Question[];
  products: Product[];
  previewToken: string | null;
  scope: string | null;
}) {
  const [rating, setRating] = useState(5);
  const enabled = questions.filter((q) => q.is_enabled);
  // Assume follow-ups trigger, to show the longest path a customer could see.
  const assumed: Record<string, string | string[] | boolean> = {};
  for (const q of enabled) {
    if (q.show_if) {
      const parent = enabled.find((p) => p.id === q.show_if!.question_id);
      if (parent?.type === "multi" || parent?.type === "products") assumed[parent.id] = [String(q.show_if.value)];
      else if (parent) assumed[parent.id] = q.show_if.op === "not_equals" ? "__other" : q.show_if.value;
    }
  }
  const path = visibleQuestions(enabled, rating, assumed);
  const base = visibleQuestions(enabled, rating, {});
  const tooMany = path.length > MAX_RECOMMENDED;

  return (
    <Card className="sticky top-6 flex flex-col">
      <div className="border-b border-line px-5 py-4">
        <p className="text-[14.5px] font-semibold">Customer preview</p>
        <p className="mt-0.5 text-[12.5px] text-muted">{scope ? "This outlet's full flow" : "Shared questions only"}, for a rating of</p>
        <div role="radiogroup" aria-label="Preview rating" className="mt-3 flex gap-1">
          {[1, 2, 3, 4, 5].map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={rating === r}
              onClick={() => setRating(r)}
              className={cn(
                "flex h-9 flex-1 items-center justify-center gap-1 rounded-lg border text-[13px] font-semibold transition-colors",
                rating === r ? "border-brand bg-brand-soft text-brand-deep" : "border-line text-ink-2 hover:bg-surface",
              )}
            >
              {r}
              <StarIcon size={12} weight="fill" className="text-star" />
            </button>
          ))}
        </div>
      </div>
      <ol className="flex flex-col gap-1.5 px-5 py-4 text-[13px]">
        <PreviewStep n={1} label="Welcome" muted />
        <PreviewStep n={2} label={`Star rating (${rating}★)`} muted />
        {path.map((q, i) => (
          <PreviewStep
            key={q.id}
            n={i + 3}
            label={t(q.prompt)}
            hint={!base.includes(q) ? "Follow-up" : q.is_required ? undefined : "Optional"}
            emphasis={!base.includes(q)}
          />
        ))}
        <PreviewStep n={path.length + 3} label="Name and mobile" muted />
        <PreviewStep n={path.length + 4} label="Thank you" muted />
      </ol>
      {tooMany && (
        <p className="mx-5 mb-4 flex items-start gap-2 rounded-lg bg-warn-soft px-3 py-2 text-[12.5px] text-warn">
          <WarningIcon size={16} weight="fill" className="mt-px shrink-0" />
          {path.length} questions for {rating}★. Keep it to {MAX_RECOMMENDED} or fewer so feedback stays under 30 seconds.
        </p>
      )}
      {previewToken && (
        <div className="border-t border-line px-5 py-3">
          <a
            href={`/r/${previewToken}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline"
          >
            Try the live flow <ArrowSquareOutIcon size={14} />
          </a>
          <p className="mt-1 text-[12px] text-muted">Submitting from here creates a real review.</p>
        </div>
      )}
      {products.length === 0 && path.some((q) => q.type === "products") && (
        <p className="mx-5 mb-4 text-[12.5px] text-warn">The product picker has no active products to show.</p>
      )}
    </Card>
  );
}

function PreviewStep({ n, label, hint, muted, emphasis }: { n: number; label: string; hint?: string; muted?: boolean; emphasis?: boolean }) {
  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2",
        muted ? "text-muted" : "bg-surface text-ink",
        emphasis && "border border-dashed border-brand/50 bg-brand-mist",
      )}
    >
      <span className="w-4 shrink-0 font-mono text-[11.5px] tabular">{n}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {hint && <span className="shrink-0 text-[11.5px] font-semibold text-muted">{hint}</span>}
    </li>
  );
}

/* ---------- Editor ---------- */

const slugId = (s: string, taken: Set<string>) => {
  const base =
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 30) || "opt";
  let id = base;
  let i = 2;
  while (taken.has(id)) id = `${base}_${i++}`;
  return id;
};

const emptyOption = (): QuestionOption & { _key: string } => ({ id: "", label: { en: "" }, _key: crypto.randomUUID() });

function QuestionEditor({
  question,
  outlets,
  products,
  allQuestions,
  defaultOutlet,
}: {
  question?: Question;
  outlets: Outlet[];
  products: Product[];
  allQuestions: Question[];
  defaultOutlet: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const init = () => ({
    type: question?.type ?? ("single" as QuestionType),
    outlet_id: question ? question.outlet_id : defaultOutlet,
    en: question?.prompt.en ?? "",
    ml: question?.prompt.ml ?? "",
    ar: question?.prompt.ar ?? "",
    options: (question?.options ?? [emptyOption(), emptyOption()]).map((o) => ({ ...o, _key: crypto.randomUUID() })),
    is_required: question?.is_required ?? false,
    is_enabled: question?.is_enabled ?? true,
    rating_min: question?.rating_min ?? 1,
    rating_max: question?.rating_max ?? 5,
    show_if: question?.show_if ?? null,
    showTranslations: !!(question?.prompt.ml || question?.prompt.ar),
  });
  const [f, setF] = useState(init);
  const set = <K extends keyof ReturnType<typeof init>>(k: K, v: ReturnType<typeof init>[K]) => setF((s) => ({ ...s, [k]: v }));

  const usesOptions = CHOICE_TYPES.includes(f.type) || TEXT_TYPES.includes(f.type);
  // Possible parents: other questions shown at the same scope with a selectable answer.
  const parents = useMemo(
    () =>
      allQuestions.filter(
        (q) =>
          q.id !== question?.id &&
          ["single", "multi", "emoji", "yes_no", "products"].includes(q.type) &&
          (q.outlet_id === null || q.outlet_id === f.outlet_id),
      ),
    [allQuestions, question?.id, f.outlet_id],
  );
  const parent = parents.find((p) => p.id === f.show_if?.question_id);
  const parentValues: { value: string; label: string }[] = parent
    ? parent.type === "yes_no"
      ? [
          { value: "true", label: "Yes" },
          { value: "false", label: "No" },
        ]
      : parent.type === "products"
        ? products.map((p) => ({ value: p.id, label: `${p.emoji ?? ""} ${p.name}`.trim() }))
        : parent.options.map((o) => ({ value: o.id, label: `${o.emoji ?? ""} ${t(o.label)}`.trim() }))
    : [];
  const ops: ShowIf["op"][] = parent && (parent.type === "multi" || parent.type === "products") ? ["includes"] : ["equals", "not_equals"];

  const submit = () => {
    const taken = new Set<string>(f.options.map((o) => o.id).filter(Boolean));
    const options = usesOptions
      ? f.options
          .filter((o) => o.label.en.trim())
          .map(({ _key, ...o }) => {
            void _key;
            const id = o.id || slugId(o.label.en, taken);
            taken.add(id);
            return {
              id,
              label: { en: o.label.en.trim() },
              ...(o.emoji?.trim() ? { emoji: o.emoji.trim() } : {}),
              ...(o.polarity ? { polarity: o.polarity } : {}),
              ...(o.topic ? { topic: o.topic } : {}),
            };
          })
      : [];
    let show_if = f.show_if;
    if (show_if && parent?.type === "yes_no") show_if = { ...show_if, value: show_if.value === "true" || show_if.value === true };
    const payload: QuestionPayload = {
      type: f.type,
      outlet_id: f.outlet_id,
      prompt: { en: f.en, ...(f.ml.trim() ? { ml: f.ml } : {}), ...(f.ar.trim() ? { ar: f.ar } : {}) },
      options,
      is_required: f.is_required,
      is_enabled: f.is_enabled,
      rating_min: f.rating_min,
      rating_max: f.rating_max,
      show_if: show_if && show_if.question_id && show_if.value !== "" ? show_if : null,
    };
    start(async () => {
      const r = await saveQuestion(question?.id ?? null, payload);
      if (r.ok) {
        toast.success(question ? "Question saved" : "Question added");
        setOpen(false);
        if (!question) setF(init());
      } else toast.error(r.error);
    });
  };

  return (
    <Modal
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) setF(init());
      }}
      wide
      title={question ? "Edit question" : "New question"}
      description="Keep it short. One idea per question."
      trigger={
        question ? (
          <Button variant="ghost" size="sm" aria-label={`Edit "${t(question.prompt)}"`}>
            <PencilSimpleIcon size={15} />
          </Button>
        ) : (
          <Button>
            <PlusIcon size={15} weight="bold" /> New question
          </Button>
        )
      }
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label="Question" htmlFor="q-en" hint={`${f.en.length}/140`}>
          <Input id="q-en" required maxLength={140} value={f.en} onChange={(e) => set("en", e.target.value)} placeholder="How was the taste?" />
        </Field>
        {f.showTranslations ? (
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Malayalam" htmlFor="q-ml">
              <Input id="q-ml" lang="ml" value={f.ml} onChange={(e) => set("ml", e.target.value)} />
            </Field>
            <Field label="Arabic" htmlFor="q-ar">
              <Input id="q-ar" lang="ar" dir="rtl" value={f.ar} onChange={(e) => set("ar", e.target.value)} />
            </Field>
          </div>
        ) : (
          <button type="button" onClick={() => set("showTranslations", true)} className="-mt-3 self-start text-[13px] font-semibold text-brand">
            + Add Malayalam / Arabic
          </button>
        )}

        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Answer type" htmlFor="q-type">
            <Select id="q-type" value={f.type} onChange={(e) => set("type", e.target.value as QuestionType)}>
              {(Object.keys(QUESTION_TYPE_LABEL) as QuestionType[]).map((k) => (
                <option key={k} value={k}>
                  {QUESTION_TYPE_LABEL[k]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Show at" htmlFor="q-scope">
            <Select id="q-scope" value={f.outlet_id ?? ""} onChange={(e) => set("outlet_id", e.target.value || null)}>
              <option value="">All outlets</option>
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} only
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {usesOptions && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-[13px] font-semibold text-ink-2">
              {TEXT_TYPES.includes(f.type) ? "Quick-reply suggestions (optional)" : "Options"}
            </legend>
            {f.options.map((o, i) => (
              <div key={o._key} className="grid grid-cols-[4rem_1fr_auto] gap-2 md:grid-cols-[4rem_1fr_8rem_9rem_auto]">
                <Input
                  aria-label={`Option ${i + 1} emoji`}
                  value={o.emoji ?? ""}
                  maxLength={8}
                  placeholder={f.type === "emoji" ? "😋" : "Emoji"}
                  className="text-center"
                  onChange={(e) => set("options", f.options.map((x) => (x._key === o._key ? { ...x, emoji: e.target.value } : x)))}
                />
                <Input
                  aria-label={`Option ${i + 1} label`}
                  value={o.label.en}
                  maxLength={60}
                  placeholder="Label"
                  onChange={(e) => set("options", f.options.map((x) => (x._key === o._key ? { ...x, label: { ...x.label, en: e.target.value } } : x)))}
                />
                {!TEXT_TYPES.includes(f.type) && (
                  <>
                    <Select
                      aria-label={`Option ${i + 1} tone`}
                      value={o.polarity ?? ""}
                      className="hidden md:block"
                      onChange={(e) =>
                        set("options", f.options.map((x) => (x._key === o._key ? { ...x, polarity: (e.target.value || undefined) as QuestionOption["polarity"] } : x)))
                      }
                    >
                      <option value="">Neutral</option>
                      <option value="pos">Positive</option>
                      <option value="neg">Negative</option>
                    </Select>
                    <Select
                      aria-label={`Option ${i + 1} topic`}
                      value={o.topic ?? ""}
                      className="hidden md:block"
                      onChange={(e) => set("options", f.options.map((x) => (x._key === o._key ? { ...x, topic: e.target.value || undefined } : x)))}
                    >
                      <option value="">No topic</option>
                      {Object.entries(TOPIC_LABEL).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </Select>
                  </>
                )}
                {TEXT_TYPES.includes(f.type) && <span className="hidden md:block md:col-span-2" />}
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove option ${i + 1}`}
                  className="h-9"
                  onClick={() => set("options", f.options.filter((x) => x._key !== o._key))}
                >
                  <TrashIcon size={14} />
                </Button>
              </div>
            ))}
            {f.options.length < 12 && (
              <button type="button" onClick={() => set("options", [...f.options, emptyOption()])} className="self-start text-[13px] font-semibold text-brand">
                + Add option
              </button>
            )}
            {!TEXT_TYPES.includes(f.type) && (
              <p className="text-[12px] text-muted">Tone and topic feed sentiment analysis and the recurring-complaints chart.</p>
            )}
          </fieldset>
        )}
        {f.type === "products" && <p className="-mt-2 text-[13px] text-muted">Shows your active products as photo tiles. Manage them under Products.</p>}

        <div className="grid gap-4 rounded-xl bg-surface p-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <p className="text-[13px] font-semibold text-ink-2">Ask when the rating is</p>
            <div className="flex items-center gap-2">
              <Select aria-label="Minimum rating" value={f.rating_min} onChange={(e) => set("rating_min", Number(e.target.value))} className="w-auto">
                {[1, 2, 3, 4, 5].map((r) => (
                  <option key={r} value={r}>
                    {r}★
                  </option>
                ))}
              </Select>
              <span className="text-[13px] text-muted">to</span>
              <Select aria-label="Maximum rating" value={f.rating_max} onChange={(e) => set("rating_max", Number(e.target.value))} className="w-auto">
                {[1, 2, 3, 4, 5].map((r) => (
                  <option key={r} value={r}>
                    {r}★
                  </option>
                ))}
              </Select>
            </div>
            <p className="text-[12px] text-muted">For example, ask &ldquo;What went wrong?&rdquo; only for 1-3★.</p>
          </div>
          <div className="flex flex-col gap-3">
            <label className="flex items-center justify-between gap-3 text-[13.5px]">
              <span>
                <span className="font-semibold">Required</span>
                <span className="block text-[12px] text-muted">{TEXT_TYPES.includes(f.type) ? "Text answers are always optional" : "Customer must answer to continue"}</span>
              </span>
              <Toggle label="Required" checked={f.is_required && !TEXT_TYPES.includes(f.type)} disabled={TEXT_TYPES.includes(f.type)} onCheckedChange={(v) => set("is_required", v)} />
            </label>
            <label className="flex items-center justify-between gap-3 text-[13.5px]">
              <span className="font-semibold">Enabled</span>
              <Toggle label="Enabled" checked={f.is_enabled} onCheckedChange={(v) => set("is_enabled", v)} />
            </label>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="flex items-center gap-2 text-[13.5px] font-semibold">
            <Toggle
              label="Only show as a follow-up"
              checked={!!f.show_if}
              disabled={!parents.length}
              onCheckedChange={(v) => set("show_if", v ? { question_id: parents[0].id, op: ["multi", "products"].includes(parents[0].type) ? "includes" : "equals", value: "" } : null)}
            />
            Only show as a follow-up to another answer
          </label>
          {f.show_if && (
            <div className="grid gap-2 md:grid-cols-[1fr_8rem_1fr]">
              <Select
                aria-label="Depends on question"
                value={f.show_if.question_id}
                onChange={(e) => {
                  const p = parents.find((x) => x.id === e.target.value)!;
                  set("show_if", { question_id: p.id, op: ["multi", "products"].includes(p.type) ? "includes" : "equals", value: "" });
                }}
              >
                {parents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {t(p.prompt)}
                  </option>
                ))}
              </Select>
              <Select aria-label="Condition" value={f.show_if.op} onChange={(e) => set("show_if", { ...f.show_if!, op: e.target.value as ShowIf["op"] })}>
                {ops.map((op) => (
                  <option key={op} value={op}>
                    {op === "includes" ? "includes" : op === "equals" ? "is" : "is not"}
                  </option>
                ))}
              </Select>
              <Select aria-label="Answer value" value={String(f.show_if.value)} onChange={(e) => set("show_if", { ...f.show_if!, value: e.target.value })}>
                <option value="">Choose an answer</option>
                {parentValues.map((v) => (
                  <option key={v.value} value={v.value}>
                    {v.label}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : question ? "Save question" : "Add question"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
