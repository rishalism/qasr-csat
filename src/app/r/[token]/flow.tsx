"use client";

import { useEffect, useMemo, useReducer, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeftIcon, ArrowRightIcon, CircleNotchIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { Logo } from "@/components/brand/logo";
import { COPY, RATING_REACTIONS } from "@/components/customer/copy";
import { DessertTile } from "@/components/customer/dessert-tile";
import { QuestionRenderer } from "@/components/customer/question-renderer";
import { StarRater } from "@/components/customer/star-rater";
import { isAnswered, pruneAnswers, visibleQuestions } from "@/lib/questions/engine";
import type { AnswerValue, Answers, Product, Question } from "@/lib/types";
import { t } from "@/lib/types";
import { cn } from "@/lib/utils";
import { submitFeedback } from "./actions";

type State = { step: string; dir: 1 | -1; rating: number | null; answers: Answers };
type Action =
  | { type: "next"; from: string }
  | { type: "back" }
  | { type: "rate"; value: number }
  | { type: "answer"; id: string; value: AnswerValue | undefined }
  | { type: "done" };

const LS_KEY = "ql-guest";

function makeReducer(questions: Question[]) {
  const steps = (s: Pick<State, "rating" | "answers">) => [
    "welcome",
    "rating",
    ...visibleQuestions(questions, s.rating, s.answers).map((q) => q.id),
    "contact",
  ];
  const prune = (rating: number | null, answers: Answers) => {
    let a = answers;
    for (let i = 0; i < 3; i++) a = pruneAnswers(visibleQuestions(questions, rating, a), a);
    return a;
  };
  const reducer = (s: State, a: Action): State => {
    switch (a.type) {
      case "next": {
        if (s.step !== a.from) return s; // ignore double taps
        const list = steps(s);
        const i = list.indexOf(s.step);
        return { ...s, dir: 1, step: list[Math.min(i + 1, list.length - 1)] };
      }
      case "back": {
        const list = steps(s);
        const i = list.indexOf(s.step);
        return { ...s, dir: -1, step: list[Math.max(i - 1, 0)] };
      }
      case "rate":
        return { ...s, rating: a.value, answers: prune(a.value, s.answers) };
      case "answer": {
        const answers = { ...s.answers, [a.id]: a.value };
        if (a.value === undefined) delete answers[a.id];
        return { ...s, answers: prune(s.rating, answers) };
      }
      case "done":
        return { ...s, dir: 1, step: "done" };
    }
  };
  return { reducer, steps };
}

export function FeedbackFlow({
  token,
  outlet,
  questions,
  products,
  heroImage,
}: {
  token: string;
  outlet: { name: string; city: string };
  questions: Question[];
  products: Product[];
  heroImage: string | null;
}) {
  const reduce = useReducedMotion();
  const { reducer, steps } = useMemo(() => makeReducer(questions), [questions]);
  const [state, dispatch] = useReducer(reducer, { step: "welcome", dir: 1, rating: null, answers: {} });
  const [preview, setPreview] = useState<number | null>(null);
  const startedAt = useRef(0);
  const [firstName, setFirstName] = useState("");

  const list = steps(state);
  const idx = state.step === "done" ? list.length : list.indexOf(state.step);
  const progress = state.step === "done" ? 1 : Math.max(0, idx) / (list.length - 1);
  const question = questions.find((q) => q.id === state.step);
  const shownRating = preview ?? state.rating;

  const next = () => dispatch({ type: "next", from: state.step });

  const variants = {
    enter: (dir: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: dir * 48, scale: 0.98 }),
    center: { opacity: 1, x: 0, scale: 1 },
    exit: (dir: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: dir * -48, scale: 0.98 }),
  };

  return (
    <div className="relative min-h-[100dvh] overflow-x-hidden bg-white">
      <Backdrop rating={shownRating} />

      <main className="relative mx-auto flex min-h-[100dvh] w-full max-w-md flex-col px-5 pb-[max(env(safe-area-inset-bottom),20px)] pt-[max(env(safe-area-inset-top),14px)]">
        {/* Header */}
        <header className="flex h-12 items-center gap-3">
          <div className="w-11">
            {state.step !== "welcome" && state.step !== "done" && (
              <button
                type="button"
                onClick={() => dispatch({ type: "back" })}
                aria-label={COPY.back}
                className="grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-surface active:scale-95"
              >
                <ArrowLeftIcon size={22} weight="bold" />
              </button>
            )}
          </div>
          <div className="flex flex-1 justify-center">
            <Logo compact={state.step !== "welcome"} />
          </div>
          <div className="w-11" />
        </header>

        <div
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2"
          role="progressbar"
          aria-label="Progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <motion.div
            className="h-full origin-left rounded-full bg-brand"
            initial={false}
            animate={{ scaleX: progress }}
            transition={{ type: "spring", stiffness: 120, damping: 22 }}
          />
        </div>

        <div className="relative flex flex-1 flex-col">
          <AnimatePresence mode="wait" custom={state.dir} initial={false}>
            <motion.section
              key={state.step}
              custom={state.dir}
              variants={variants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-1 flex-col"
            >
              {state.step === "welcome" && (
                <Welcome
                  outlet={outlet}
                  products={products}
                  heroImage={heroImage}
                  onStart={() => {
                    startedAt.current = Date.now();
                    next();
                  }}
                />
              )}

              {state.step === "rating" && (
                <RatingStep
                  outlet={outlet}
                  rating={state.rating}
                  shown={shownRating}
                  onPreview={setPreview}
                  onRate={(v) => {
                    dispatch({ type: "rate", value: v });
                    setTimeout(() => dispatch({ type: "next", from: "rating" }), 650);
                  }}
                  onNext={next}
                />
              )}

              {question && (
                <QuestionStep
                  question={question}
                  value={state.answers[question.id]}
                  products={products}
                  onChange={(v) => dispatch({ type: "answer", id: question.id, value: v })}
                  onAutoAdvance={() => dispatch({ type: "next", from: question.id })}
                  onNext={next}
                />
              )}

              {state.step === "contact" && state.rating && (
                <ContactStep
                  token={token}
                  rating={state.rating}
                  answers={state.answers}
                  getStartedAt={() => startedAt.current}
                  onDone={(name) => {
                    setFirstName(name);
                    dispatch({ type: "done" });
                  }}
                />
              )}

              {state.step === "done" && <ThankYou rating={state.rating ?? 5} firstName={firstName} outlet={outlet} />}
            </motion.section>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

/* Fixed, pointer-less ambient layer that warms up with the rating */
function Backdrop({ rating }: { rating: number | null }) {
  const glow =
    rating == null
      ? "rgb(26 75 209 / 0.10)"
      : rating <= 2
        ? "rgb(100 116 139 / 0.14)"
        : rating === 3
          ? "rgb(26 75 209 / 0.12)"
          : "rgb(245 179 1 / 0.18)";
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0">
      <motion.div
        className="absolute inset-x-0 top-0 h-[60vh]"
        animate={{ background: `radial-gradient(80% 60% at 50% 0%, ${glow}, transparent 70%)` }}
        transition={{ duration: 0.6 }}
      />
      <div className="sprinkles absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_55%)]" />
    </div>
  );
}

function PrimaryButton({
  children,
  disabled,
  onClick,
  type = "button",
  loading,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  onClick?: () => void;
  type?: "button" | "submit";
  loading?: boolean;
}) {
  return (
    <motion.button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      whileTap={{ scale: 0.97 }}
      className="group flex h-[60px] w-full items-center justify-between rounded-full bg-brand pl-7 pr-2 text-[17px] font-bold text-white shadow-[var(--shadow-brand)] transition-[background-color,opacity] duration-200 hover:bg-brand-deep disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
    >
      <span>{children}</span>
      <span className="grid size-11 place-items-center rounded-full bg-white/15 transition-transform duration-300 ease-[var(--ease-out)] group-hover:translate-x-0.5">
        {loading ? <CircleNotchIcon size={20} weight="bold" className="animate-spin" /> : <ArrowRightIcon size={20} weight="bold" />}
      </span>
    </motion.button>
  );
}

function Welcome({
  outlet,
  products,
  heroImage,
  onStart,
}: {
  outlet: { name: string; city: string };
  products: Product[];
  heroImage: string | null;
  onStart: () => void;
}) {
  const reduce = useReducedMotion();
  const picks = products.slice(0, 3);
  const layout = [
    { rotate: -7, x: "-58%", y: 18, z: 1 },
    { rotate: 0, x: "0%", y: 0, z: 3 },
    { rotate: 7, x: "58%", y: 18, z: 2 },
  ];
  return (
    <div className="flex flex-1 flex-col">
      <div className="relative mt-4 flex h-[min(36dvh,300px)] items-center justify-center">
        {heroImage ? (
          <DessertTile src={heroImage} alt="Qasar Laban desserts" className="h-full w-full rounded-[32px] shadow-[var(--shadow-lift)]" />
        ) : (
          picks.map((p, i) => (
            <motion.div
              key={p.id}
              className="absolute w-[40%]"
              style={{ zIndex: layout[i].z }}
              initial={reduce ? false : { opacity: 0, y: 40, rotate: 0 }}
              animate={
                reduce
                  ? { opacity: 1, x: layout[i].x, rotate: layout[i].rotate, y: layout[i].y }
                  : {
                      opacity: 1,
                      x: layout[i].x,
                      rotate: layout[i].rotate,
                      y: [layout[i].y, layout[i].y - 8, layout[i].y],
                    }
              }
              transition={{
                opacity: { delay: 0.1 + i * 0.08, duration: 0.5 },
                x: { type: "spring", stiffness: 90, damping: 16, delay: 0.1 + i * 0.08 },
                rotate: { type: "spring", stiffness: 90, damping: 14, delay: 0.1 + i * 0.08 },
                y: { duration: 4 + i, repeat: Infinity, ease: "easeInOut", delay: 0.6 + i * 0.3 },
              }}
            >
              <div className="rounded-[28px] bg-white p-1.5 shadow-[var(--shadow-lift)] ring-1 ring-line">
                <DessertTile
                  src={p.image_url}
                  emoji={p.emoji}
                  alt={t(p.name)}
                  index={i}
                  className="aspect-[4/5] w-full rounded-[22px]"
                  emojiClassName="text-[56px]"
                />
                {i === 1 && <p className="px-2 pb-1 pt-2 text-center text-[13px] font-semibold text-ink">{t(p.name)}</p>}
              </div>
            </motion.div>
          ))
        )}
      </div>

      <div className="mt-6 flex flex-col items-center text-center">
        <span className="rounded-full bg-brand-soft px-3.5 py-1.5 text-[13px] font-semibold text-brand-deep">{outlet.name}</span>
        <h1 className="mt-3 font-display text-[clamp(32px,9vw,40px)] font-bold leading-[1.05] tracking-tight text-ink">{COPY.welcomeTitle}</h1>
        <p className="mt-3 max-w-[30ch] text-[16px] leading-relaxed text-muted">{COPY.welcomeBody}</p>
      </div>

      <div className="mt-auto pt-6">
        <PrimaryButton onClick={onStart}>{COPY.start}</PrimaryButton>
      </div>
    </div>
  );
}

function RatingStep({
  outlet,
  rating,
  shown,
  onPreview,
  onRate,
  onNext,
}: {
  outlet: { name: string };
  rating: number | null;
  shown: number | null;
  onPreview: (v: number | null) => void;
  onRate: (v: number) => void;
  onNext: () => void;
}) {
  const reduce = useReducedMotion();
  const reaction = shown ? RATING_REACTIONS[shown - 1] : null;
  return (
    <div className="flex flex-1 flex-col">
      <div className="mt-8 text-center">
        <h1 className="font-display text-[32px] font-bold leading-tight tracking-tight text-ink">{COPY.ratingTitle}</h1>
        <p className="mt-1.5 text-[15px] text-muted">at {outlet.name}</p>
      </div>

      <div className="mt-10 flex h-40 flex-col items-center justify-center" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={reaction?.emoji ?? "none"}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.4, rotate: -20, y: 10 }}
            animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.4, rotate: 20 }}
            transition={{ type: "spring", stiffness: 380, damping: 18 }}
            className="text-[96px] leading-none"
            aria-hidden
          >
            {reaction?.emoji ?? "🍨"}
          </motion.div>
        </AnimatePresence>
        <motion.p
          key={reaction?.label ?? "hint"}
          initial={reduce ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn("mt-4 font-display text-[22px] font-semibold", reaction ? "text-ink" : "text-muted")}
        >
          {reaction?.label ?? COPY.ratingHint}
        </motion.p>
      </div>

      <div className="mt-6">
        <StarRater value={rating} onChange={onRate} onPreview={onPreview} label={COPY.ratingTitle} />
      </div>

      <div className="mt-auto pt-8">
        {rating && <PrimaryButton onClick={onNext}>{COPY.next}</PrimaryButton>}
      </div>
    </div>
  );
}

function QuestionStep({
  question,
  value,
  products,
  onChange,
  onAutoAdvance,
  onNext,
}: {
  question: Question;
  value: AnswerValue | undefined;
  products: Product[];
  onChange: (v: AnswerValue | undefined) => void;
  onAutoAdvance: () => void;
  onNext: () => void;
}) {
  const answered = isAnswered(question, value);
  const autoTypes = ["single", "emoji", "yes_no", "stars"];
  const isAuto = autoTypes.includes(question.type);
  const showNext = !isAuto || answered;
  return (
    <div className="flex flex-1 flex-col">
      <div className="mt-8">
        {!question.is_required && (
          <span className="mb-2 inline-block text-[13px] font-semibold text-muted">Optional</span>
        )}
        <h1 className="font-display text-[30px] font-bold leading-[1.12] tracking-tight text-ink">{t(question.prompt)}</h1>
        {(question.type === "multi" || question.type === "products") && (
          <p className="mt-1.5 text-[15px] text-muted">Pick as many as you like</p>
        )}
      </div>

      <div className="mt-7">
        <QuestionRenderer
          question={question}
          value={value}
          products={products}
          onChange={onChange}
          onAutoAdvance={onAutoAdvance}
        />
      </div>

      <div className="mt-auto flex flex-col items-center gap-2 pt-8">
        {showNext && (
          <PrimaryButton onClick={onNext} disabled={question.is_required && !answered}>
            {COPY.next}
          </PrimaryButton>
        )}
        {!question.is_required && !answered && (
          <button
            type="button"
            onClick={onNext}
            className="h-12 rounded-full px-6 text-[15px] font-semibold text-muted transition-colors hover:text-ink"
          >
            {COPY.skip}
          </button>
        )}
      </div>
    </div>
  );
}

function ContactStep({
  token,
  rating,
  answers,
  getStartedAt,
  onDone,
}: {
  token: string;
  rating: number;
  answers: Answers;
  getStartedAt: () => number;
  onDone: (firstName: string) => void;
}) {
  // Rendered only after client-side navigation, so reading storage here cannot mismatch SSR.
  const [saved] = useState<{ name?: string; phone?: string } | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(LS_KEY) ?? "null");
    } catch {
      return null;
    }
  });
  const [name, setName] = useState(saved?.name ?? "");
  const [phone, setPhone] = useState(saved?.phone ?? "");
  const [email, setEmail] = useState("");
  const [showEmail, setShowEmail] = useState(false);
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const [pending, start] = useTransition();

  const phoneDigits = phone.replace(/\D/g, "");
  const canSubmit = name.trim().length > 0 && phoneDigits.length >= 10;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await submitFeedback({
        token,
        rating,
        answers: answers as Record<string, AnswerValue>,
        name,
        phone: phone.trim().startsWith("+") ? phone : `+91${phoneDigits.replace(/^0+/, "")}`,
        email: showEmail ? email : "",
        consentWhatsapp: consent,
        website,
        startedAt: getStartedAt(),
      });
      if (res.ok) {
        try {
          localStorage.setItem(LS_KEY, JSON.stringify({ name: name.trim(), phone }));
        } catch {}
        onDone(res.firstName);
      } else {
        setError({ message: res.error, field: res.field });
        if (res.field) document.getElementById(res.field)?.focus();
      }
    });
  };

  const fieldCls = (bad: boolean) =>
    cn(
      "h-14 w-full rounded-full border-2 bg-white px-5 text-[17px] text-ink placeholder:text-muted focus:outline-none",
      bad ? "border-bad" : "border-line focus:border-brand",
    );

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col" noValidate>
      <div className="mt-8">
        <h1 className="font-display text-[32px] font-bold leading-tight tracking-tight text-ink">{COPY.contactTitle}</h1>
        <p className="mt-1.5 text-[15px] text-muted">{COPY.contactBody}</p>
      </div>

      <div className="mt-6 flex flex-col gap-3.5">
        <div className="flex flex-col gap-2">
          <label htmlFor="name" className="pl-2 text-[14px] font-semibold text-ink-2">
            {COPY.name}
          </label>
          <input
            id="name"
            name="name"
            autoComplete="name"
            autoCapitalize="words"
            enterKeyHint="next"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={fieldCls(error?.field === "name")}
            aria-invalid={error?.field === "name"}
            aria-describedby={error?.field === "name" ? "form-error" : undefined}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="phone" className="pl-2 text-[14px] font-semibold text-ink-2">
            {COPY.phone}
          </label>
          <div className="relative">
            {!phone.trim().startsWith("+") && (
              <span className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[17px] font-semibold text-ink-2">
                +91
              </span>
            )}
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              enterKeyHint="done"
              maxLength={18}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s-]/g, ""))}
              className={cn(fieldCls(error?.field === "phone"), !phone.trim().startsWith("+") && "pl-[60px]", "tabular")}
              aria-invalid={error?.field === "phone"}
              aria-describedby={error?.field === "phone" ? "form-error" : "phone-help"}
            />
          </div>
          <p id="phone-help" className="pl-2 text-[13px] text-muted">
            Outside India? Start with + and your country code.
          </p>
        </div>

        {showEmail ? (
          <div className="flex flex-col gap-2">
            <label htmlFor="email" className="pl-2 text-[14px] font-semibold text-ink-2">
              {COPY.email}
            </label>
            <input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              maxLength={120}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={fieldCls(error?.field === "email")}
              aria-invalid={error?.field === "email"}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowEmail(true)}
            className="self-start rounded-full px-2 py-1 text-[14px] font-semibold text-brand"
          >
            + {COPY.addEmail}
          </button>
        )}

        <label className="mt-1 flex cursor-pointer items-start gap-3 rounded-[20px] bg-surface px-4 py-3.5">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-[var(--brand)]"
          />
          <span className="text-[14px] leading-snug text-ink-2">{COPY.consent}</span>
        </label>

        {/* Honeypot for bots */}
        <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
          <label>
            Website
            <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </label>
        </div>

        {error && (
          <p id="form-error" role="alert" className="rounded-2xl bg-bad-soft px-4 py-3 text-[14px] font-medium text-bad">
            {error.message}
          </p>
        )}
      </div>

      <div className="mt-auto flex flex-col gap-3 pt-8">
        <p className="flex items-center justify-center gap-1.5 text-center text-[12.5px] text-muted">
          <LockSimpleIcon size={14} weight="bold" />
          {COPY.privacy}
        </p>
        <PrimaryButton type="submit" disabled={!canSubmit} loading={pending}>
          {pending ? COPY.sending : COPY.submit}
        </PrimaryButton>
      </div>
    </form>
  );
}

function ThankYou({ rating, firstName, outlet }: { rating: number; firstName: string; outlet: { name: string } }) {
  const reduce = useReducedMotion();
  const low = rating <= 2;
  const mid = rating === 3;

  useEffect(() => {
    try {
      navigator.vibrate?.([12, 60, 18]);
    } catch {}
    if (low || reduce) return;
    let cancelled = false;
    import("canvas-confetti").then(({ default: confetti }) => {
      if (cancelled) return;
      const colors = ["#1a4bd1", "#f5b301", "#ff8fb1", "#ffffff", "#6f95ff"];
      confetti({ particleCount: 90, spread: 75, startVelocity: 42, origin: { y: 0.35 }, colors, disableForReducedMotion: true });
      setTimeout(() => {
        if (!cancelled)
          confetti({ particleCount: 50, spread: 110, origin: { y: 0.3 }, colors, scalar: 0.9, disableForReducedMotion: true });
      }, 280);
    });
    return () => {
      cancelled = true;
    };
  }, [low, reduce]);

  const title = low ? COPY.thanksLow : mid ? COPY.thanksMid : COPY.thanksHigh;
  const body = low ? COPY.thanksLowBody : mid ? COPY.thanksMidBody : COPY.thanksHighBody;
  const emoji = low ? "🙏" : mid ? "💙" : "🥳";

  return (
    <div className="flex flex-1 flex-col items-center justify-center pb-10 text-center" role="status">
      <motion.div
        initial={reduce ? { opacity: 0 } : { scale: 0, rotate: -30 }}
        animate={reduce ? { opacity: 1 } : { scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 13 }}
        className="grid size-36 place-items-center rounded-full bg-brand-soft text-[80px] leading-none"
        aria-hidden
      >
        <motion.span
          animate={reduce ? undefined : { y: [0, -8, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
        >
          {emoji}
        </motion.span>
      </motion.div>
      <motion.h1
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="mt-8 font-display text-[36px] font-bold leading-[1.08] tracking-tight text-ink"
      >
        {firstName ? `${title.replace(/[.!]$/, "")}, ${firstName}${title.endsWith(".") ? "." : "!"}` : title}
      </motion.h1>
      <motion.p
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="mt-3 max-w-[30ch] text-[16px] leading-relaxed text-muted"
      >
        {body}
      </motion.p>
      <p className="mt-8 text-[13px] font-medium text-muted">Sent to {outlet.name}</p>
    </div>
  );
}
