"use client";

import { useEffect, useMemo, useReducer, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowSquareOutIcon,
  CheckIcon,
  CircleNotchIcon,
  GoogleLogoIcon,
  LightningIcon,
  LockSimpleIcon,
  MapPinIcon,
} from "@phosphor-icons/react";
import { Logo } from "@/components/brand/logo";
import { COPY, RATING_REACTIONS } from "@/components/customer/copy";
import { DessertTile } from "@/components/customer/dessert-tile";
import { QuestionRenderer } from "@/components/customer/question-renderer";
import { StarRater } from "@/components/customer/star-rater";
import { isAnswered, pruneAnswers, visibleQuestions } from "@/lib/questions/engine";
import type { AnswerValue, Answers, Product, Question } from "@/lib/types";
import { t } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GOOGLE_POSITIVE_MIN_RATING } from "@/lib/google";
import { submitFeedback, trackGoogleClick } from "./actions";

type State = { step: string; dir: 1 | -1; rating: number | null; answers: Answers };
type Action =
  | { type: "next"; from: string }
  | { type: "back" }
  | { type: "rate"; value: number }
  | { type: "answer"; id: string; value: AnswerValue | undefined }
  | { type: "done" }
  | { type: "sent" }
  | { type: "restart" };

/** Old builds remembered the guest's name + phone on the device; wiped on load (shared devices). */
const LEGACY_GUEST_KEY = "ql-guest";
/** Remembers a finished review per QR code so a reload or Back cannot re-open the filled form. */
const sentKey = (token: string) => `ql-sent:${token}`;
const SENT_WINDOW_MS = 30 * 60 * 1000;
const BRAND_HEX = "#000ade";
/** Full-bleed brand-blue screens; question steps sit on white. */
const BRAND_STEPS = new Set(["welcome", "done", "sent"]);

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
      case "sent":
        return { ...s, dir: 1, step: "sent" };
      case "restart":
        return { step: "welcome", dir: -1, rating: null, answers: {} };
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
  google,
}: {
  token: string;
  outlet: { name: string; city: string };
  questions: Question[];
  products: Product[];
  heroImage: string | null;
  /**
   * The outlet's Google "write a review" link (null when no Place ID is set), and whether
   * it is offered only to guests who rated 4 or 5 stars.
   */
  google: { url: string; positiveOnly: boolean } | null;
}) {
  const reduce = useReducedMotion();
  const { reducer, steps } = useMemo(() => makeReducer(questions), [questions]);
  const [state, dispatch] = useReducer(reducer, { step: "welcome", dir: 1, rating: null, answers: {} });
  const [preview, setPreview] = useState<number | null>(null);
  const startedAt = useRef(0);
  const [firstName, setFirstName] = useState("");
  const [reviewId, setReviewId] = useState<string | null>(null);

  const list = steps(state);
  const idx = list.indexOf(state.step);
  const total = list.length - 1;
  const progress = Math.max(0, idx) / total;
  const question = questions.find((q) => q.id === state.step);
  const shownRating = preview ?? state.rating;
  const onBrand = BRAND_STEPS.has(state.step);

  // Already reviewed from this device a moment ago: show the receipt, not a blank form.
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_GUEST_KEY);
      const at = Number(localStorage.getItem(sentKey(token)));
      if (at && Date.now() - at < SENT_WINDOW_MS) dispatch({ type: "sent" });
    } catch {}
  }, [token]);

  // Match the mobile browser chrome to the screen colour.
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", onBrand ? BRAND_HEX : "#ffffff");
  }, [onBrand]);

  const next = () => dispatch({ type: "next", from: state.step });

  const variants = {
    enter: (dir: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: dir * 48, scale: 0.98 }),
    center: { opacity: 1, x: 0, scale: 1 },
    exit: (dir: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: dir * -48, scale: 0.98 }),
  };

  return (
    <div
      className={cn(
        "relative min-h-[100dvh] overflow-x-hidden transition-colors duration-500 ease-[var(--ease-out)]",
        onBrand ? "bg-brand" : "bg-white",
      )}
    >
      <main className="relative mx-auto flex min-h-[100dvh] w-full max-w-md flex-col px-5 pb-[max(env(safe-area-inset-bottom),20px)] pt-[max(env(safe-area-inset-top),14px)]">
        {!onBrand && (
          <>
            <header className="flex h-12 items-center gap-3">
              <div className="w-11">
                <button
                  type="button"
                  onClick={() => dispatch({ type: "back" })}
                  aria-label={COPY.back}
                  className="grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-surface active:scale-95"
                >
                  <ArrowLeftIcon size={22} weight="bold" />
                </button>
              </div>
              <div className="flex flex-1 justify-center">
                <Logo className="h-7" />
              </div>
              <p className="w-11 text-right text-[13px] font-semibold text-muted tabular" aria-label={`Step ${idx} of ${total}`}>
                {idx}/{total}
              </p>
            </header>

            <div
              className="mt-3 h-[3px] overflow-hidden rounded-full bg-surface-2"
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
          </>
        )}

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
                  onDone={(name, id) => {
                    setFirstName(name);
                    setReviewId(id ?? null);
                    dispatch({ type: "done" });
                  }}
                />
              )}

              {state.step === "done" && (
                <ThankYou
                  rating={state.rating ?? 5}
                  firstName={firstName}
                  outlet={outlet}
                  google={
                    google && (!google.positiveOnly || (state.rating ?? 0) >= GOOGLE_POSITIVE_MIN_RATING)
                      ? {
                          url: google.url,
                          comment: writtenComment(questions, state.rating, state.answers),
                          onOpen: () => {
                            if (reviewId) void trackGoogleClick({ token, reviewId }).catch(() => {});
                          },
                        }
                      : null
                  }
                />
              )}

              {state.step === "sent" && (
                <AlreadySent
                  outlet={outlet}
                  // The rating is not known after a reload, so a positive-only outlet shows no link here.
                  googleUrl={google && !google.positiveOnly ? google.url : null}
                  onRestart={() => {
                    try {
                      localStorage.removeItem(sentKey(token));
                    } catch {}
                    dispatch({ type: "restart" });
                  }}
                />
              )}
            </motion.section>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

function PrimaryButton({
  children,
  disabled,
  onClick,
  type = "button",
  loading,
  tone = "brand",
}: {
  children: React.ReactNode;
  disabled?: boolean;
  onClick?: () => void;
  type?: "button" | "submit";
  loading?: boolean;
  /** "light" = white pill for use on the brand-blue screens */
  tone?: "brand" | "light";
}) {
  const light = tone === "light";
  return (
    <motion.button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      whileTap={{ scale: 0.97 }}
      className={cn(
        "group flex h-[60px] w-full items-center justify-between rounded-full pl-7 pr-2 text-[17px] font-bold transition-[background-color,opacity] duration-200 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
        light
          ? "bg-white text-brand shadow-[0_18px_40px_-18px_rgb(0_0_60/0.7)] hover:bg-brand-mist"
          : "bg-brand text-white shadow-[var(--shadow-brand)] hover:bg-brand-deep",
      )}
    >
      <span>{children}</span>
      <span
        className={cn(
          "grid size-11 place-items-center rounded-full transition-transform duration-300 ease-[var(--ease-out)] group-hover:translate-x-0.5",
          light ? "bg-brand text-white" : "bg-white/15",
        )}
      >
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
    <div className="flex flex-1 flex-col text-white">
      <motion.div
        className="flex justify-center pt-5"
        initial={reduce ? false : { opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      >
        <Logo tone="white" className="h-[72px]" />
      </motion.div>

      <div className="relative mt-8 flex h-[min(30dvh,250px)] items-center justify-center">
        {heroImage ? (
          <DessertTile
            src={heroImage}
            alt="Qasr Laban desserts"
            fit="cover"
            sizes="448px"
            preload
            className="h-full w-full rounded-[32px] shadow-[0_30px_60px_-30px_rgb(0_0_60/0.8)] ring-4 ring-white"
          />
        ) : (
          picks.map((p, i) => (
            <motion.div
              key={p.id}
              className="absolute w-[38%]"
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
                opacity: { delay: 0.15 + i * 0.08, duration: 0.5 },
                x: { type: "spring", stiffness: 90, damping: 16, delay: 0.15 + i * 0.08 },
                rotate: { type: "spring", stiffness: 90, damping: 14, delay: 0.15 + i * 0.08 },
                y: { duration: 4 + i, repeat: Infinity, ease: "easeInOut", delay: 0.7 + i * 0.3 },
              }}
            >
              <div className="rounded-[26px] bg-white p-1.5 shadow-[0_24px_48px_-22px_rgb(0_0_60/0.75)]">
                <DessertTile
                  src={p.image_url}
                  emoji={p.emoji}
                  alt={t(p.name)}
                  index={i}
                  preload
                  sizes="180px"
                  className="aspect-[4/5] w-full rounded-[20px]"
                  emojiClassName="text-[52px]"
                />
                {i === 1 && <p className="px-2 pb-1 pt-2 text-center text-[13px] font-semibold text-ink">{t(p.name)}</p>}
              </div>
            </motion.div>
          ))
        )}
      </div>

      <motion.div
        className="mt-10 flex flex-col items-center text-center"
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      >
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-[13px] font-semibold text-white ring-1 ring-white/20">
          <MapPinIcon size={14} weight="fill" aria-hidden />
          {outlet.name}
        </span>
        <h1 className="mt-4 font-display text-[clamp(32px,9vw,40px)] font-bold leading-[1.05] tracking-tight">{COPY.welcomeTitle}</h1>
        <p className="mt-3 max-w-[30ch] text-[16px] leading-relaxed text-white/75">{COPY.welcomeBody}</p>
      </motion.div>

      <div className="mt-auto pt-8">
        <PrimaryButton tone="light" onClick={onStart}>
          {COPY.start}
        </PrimaryButton>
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

      <div className="mt-10 flex flex-col items-center justify-center" aria-live="polite">
        <div className="grid size-36 place-items-center rounded-full bg-brand-mist ring-1 ring-brand-soft">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={reaction?.emoji ?? "none"}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.4, rotate: -20, y: 10 }}
            animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.4, rotate: 20 }}
            transition={{ type: "spring", stiffness: 380, damping: 18 }}
            className="text-[76px] leading-none"
            aria-hidden
          >
            {reaction?.emoji ?? "🍨"}
          </motion.div>
        </AnimatePresence>
        </div>
        <motion.p
          key={reaction?.label ?? "hint"}
          initial={reduce ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn("mt-5 font-display text-[22px] font-semibold", reaction ? "text-ink" : "text-muted")}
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
  onDone: (firstName: string, reviewId?: string) => void;
}) {
  // Never pre-fill or remember contact details: QR phones and counter tablets are shared.
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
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
          localStorage.setItem(sentKey(token), String(Date.now()));
        } catch {}
        onDone(res.firstName, res.reviewId);
      } else {
        setError({ message: res.error, field: res.field });
        if (res.field) document.getElementById(res.field)?.focus();
      }
    });
  };

  const fieldCls = (bad: boolean) =>
    cn(
      "h-14 w-full rounded-2xl border-[1.5px] px-5 text-[17px] text-ink placeholder:text-muted transition-colors focus:bg-white focus:outline-none",
      bad ? "border-bad bg-white" : "border-transparent bg-surface focus:border-brand",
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

        <label className="mt-1 flex cursor-pointer items-start gap-3 rounded-2xl border-[1.5px] border-line px-4 py-3.5">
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

/** Best-effort auto close: browsers only allow it for a fresh tab with this page as its only history entry. */
const AUTO_CLOSE_MS = 6000;

/** The guest's own written answers, joined the same way the server stores them as the review comment. */
function writtenComment(questions: Question[], rating: number | null, answers: Answers): string {
  return visibleQuestions(questions, rating, answers)
    .filter((q) => q.type === "long_text" || q.type === "short_text")
    .map((q) => answers[q.id])
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .join("\n")
    .trim();
}

type GoogleOffer = { url: string; comment: string; onOpen: () => void };

function ThankYou({
  rating,
  firstName,
  outlet,
  google,
}: {
  rating: number;
  firstName: string;
  outlet: { name: string };
  /** Null when the outlet has no Place ID, or it is set to positive reviews only and this rating is below 4. */
  google: GoogleOffer | null;
}) {
  const reduce = useReducedMotion();
  const low = rating <= 2;
  const mid = rating === 3;
  const [closeHint, setCloseHint] = useState(false);
  const hasGoogle = google !== null;

  useEffect(() => {
    try {
      navigator.vibrate?.([12, 60, 18]);
    } catch {}
    if (low || reduce) return;
    let cancelled = false;
    import("canvas-confetti").then(({ default: confetti }) => {
      if (cancelled) return;
      const colors = ["#ffffff", "#c7ccff", "#8a91ff", "#f5b301"];
      confetti({ particleCount: 80, spread: 75, startVelocity: 40, origin: { y: 0.32 }, colors, disableForReducedMotion: true });
      setTimeout(() => {
        if (!cancelled)
          confetti({ particleCount: 40, spread: 110, origin: { y: 0.28 }, colors, scalar: 0.85, disableForReducedMotion: true });
      }, 280);
    });
    return () => {
      cancelled = true;
    };
  }, [low, reduce]);

  useEffect(() => {
    // Keep the page open while the Google link is on screen.
    if (hasGoogle) return;
    const id = setTimeout(() => {
      try {
        window.close();
      } catch {}
      // Still here: the browser refused, so tell the guest they are free to go.
      setCloseHint(true);
    }, AUTO_CLOSE_MS);
    return () => clearTimeout(id);
  }, [hasGoogle]);

  const title = low ? COPY.thanksLow : mid ? COPY.thanksMid : COPY.thanksHigh;
  const body = low ? COPY.thanksLowBody : mid ? COPY.thanksMidBody : COPY.thanksHighBody;

  return (
    <div className="flex flex-1 flex-col items-center text-center text-white" role="status">
      <div className="flex flex-1 flex-col items-center justify-center">
        <SuccessMark />
        <motion.h1
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="mt-10 font-display text-[36px] font-bold leading-[1.08] tracking-tight"
        >
          {firstName ? `${title.replace(/[.!]$/, "")}, ${firstName}${title.endsWith(".") ? "." : "!"}` : title}
        </motion.h1>
        <motion.p
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="mt-3 max-w-[30ch] text-[16px] leading-relaxed text-white/75"
        >
          {body}
        </motion.p>
        {google && <GoogleCard offer={google} />}
        <AnimatePresence>
          {closeHint && (
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="mt-8 rounded-full bg-white/10 px-4 py-2 text-[13.5px] font-medium text-white/85 ring-1 ring-white/15"
            >
              {COPY.closeHint}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <BrandFooter outlet={outlet} />
    </div>
  );
}

function AlreadySent({
  outlet,
  googleUrl,
  onRestart,
}: {
  outlet: { name: string };
  googleUrl: string | null;
  onRestart: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col items-center text-center text-white" role="status">
      <div className="flex flex-1 flex-col items-center justify-center">
        <SuccessMark still />
        <h1 className="mt-10 font-display text-[32px] font-bold leading-[1.1] tracking-tight">{COPY.sentTitle}</h1>
        <p className="mt-3 max-w-[30ch] text-[16px] leading-relaxed text-white/75">{COPY.sentBody}</p>
        {googleUrl && (
          <a
            href={googleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-full bg-white/10 px-5 text-[14px] font-semibold text-white ring-1 ring-white/20 transition-colors hover:bg-white/15"
          >
            <GoogleLogoIcon size={16} weight="bold" aria-hidden />
            {COPY.googleCta}
            <ArrowSquareOutIcon size={14} weight="bold" aria-hidden />
          </a>
        )}
        <button
          type="button"
          onClick={onRestart}
          className="mt-8 min-h-11 rounded-full px-4 text-[14px] font-semibold text-white/80 underline decoration-white/40 underline-offset-4 transition-colors hover:text-white"
        >
          {COPY.sentAgain}
        </button>
      </div>
      <BrandFooter outlet={outlet} />
    </div>
  );
}

function GoogleCard({ offer }: { offer: GoogleOffer }) {
  const reduce = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const hasComment = offer.comment.length > 0;

  // A real link (not window.open) so popup blockers leave it alone and phones can hand it to the Maps app.
  const onClick = () => {
    offer.onOpen();
    if (!hasComment) return;
    try {
      navigator.clipboard
        ?.writeText(offer.comment)
        .then(() => setCopied(true))
        .catch(() => {});
    } catch {}
  };

  const steps = hasComment ? COPY.googleSteps : COPY.googleStepsNoComment;

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.6, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="mt-8 w-full rounded-[28px] bg-white/10 p-5 text-left ring-1 ring-white/15"
    >
      <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[12px] font-semibold text-white">
        <LightningIcon size={12} weight="fill" aria-hidden />
        {COPY.googleBadge}
      </span>
      <p className="mt-3 font-display text-[20px] font-semibold leading-snug">
        {hasComment ? COPY.googleTitle : COPY.googleTitleNoComment}
      </p>
      <p className="mt-1 text-[14px] leading-relaxed text-white/75">
        {hasComment ? COPY.googleBody : COPY.googleBodyNoComment}
      </p>
      {hasComment && (
        <blockquote className="mt-3 line-clamp-2 rounded-2xl bg-white/10 px-4 py-2.5 text-[14px] italic leading-snug text-white/90">
          &ldquo;{offer.comment}&rdquo;
        </blockquote>
      )}
      <a
        href={offer.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
        className="mt-4 flex h-[56px] w-full items-center justify-between rounded-full bg-white pl-6 pr-2 text-[16px] font-bold text-brand shadow-[0_18px_40px_-18px_rgb(0_0_60/0.7)] transition-colors hover:bg-brand-mist active:scale-[0.98]"
      >
        <span className="flex items-center gap-2.5">
          <GoogleLogoIcon size={20} weight="bold" aria-hidden />
          {hasComment ? COPY.googleCtaCopy : COPY.googleCta}
        </span>
        <span className="grid size-10 place-items-center rounded-full bg-brand text-white">
          <ArrowSquareOutIcon size={18} weight="bold" aria-hidden />
        </span>
      </a>
      <ol className="mt-3 flex items-center justify-center gap-1.5 text-[12px] font-medium text-white/70" aria-label="How it works">
        {steps.map((step, i) => (
          <li key={step} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden className="text-white/35">→</span>}
            <span className="grid size-4 place-items-center rounded-full bg-white/15 text-[10px] font-bold text-white">{i + 1}</span>
            {step}
          </li>
        ))}
      </ol>
      <p
        className={cn("flex items-start justify-center gap-1.5 text-center text-[12.5px] font-medium text-white", copied && "mt-3")}
        aria-live="polite"
      >
        {copied && (
          <>
            <CheckIcon size={13} weight="bold" aria-hidden className="mt-0.5 shrink-0" />
            {COPY.googleCopied}
          </>
        )}
      </p>
    </motion.div>
  );
}

function BrandFooter({ outlet }: { outlet: { name: string } }) {
  return (
    <div className="flex flex-col items-center gap-2 pb-2 pt-6">
      <Logo tone="white" className="h-9 opacity-90" />
      <p className="text-[12px] font-medium text-white/55">{outlet.name}</p>
    </div>
  );
}

/** White disc with a drawn check and two soft ripples. */
function SuccessMark({ still = false }: { still?: boolean }) {
  const reduce = useReducedMotion() || still;
  return (
    <div className="relative grid size-28 place-items-center">
      {!reduce &&
        [0, 1].map((i) => (
          <motion.span
            key={i}
            aria-hidden
            className="absolute inset-0 rounded-full border-2 border-white/40"
            initial={{ scale: 1, opacity: 0.7 }}
            animate={{ scale: 2, opacity: 0 }}
            transition={{ duration: 1.8, delay: 0.45 + i * 0.4, ease: "easeOut", repeat: 1, repeatDelay: 0.6 }}
          />
        ))}
      <motion.div
        className="grid size-28 place-items-center rounded-full bg-white shadow-[0_24px_48px_-20px_rgb(0_0_60/0.7)]"
        initial={reduce ? false : { scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
      >
        <svg viewBox="0 0 52 52" className="size-14 text-brand" fill="none" aria-hidden>
          <motion.path
            d="M14 27.5 23 36.5 39 17.5"
            stroke="currentColor"
            strokeWidth={5.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: reduce ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay: 0.3, duration: 0.55, ease: [0.65, 0, 0.35, 1] }}
          />
        </svg>
      </motion.div>
    </div>
  );
}
