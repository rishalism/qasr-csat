import { Logo } from "@/components/brand/logo";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col px-6 pb-10 pt-6">
      <Logo />
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <span className="text-7xl" aria-hidden>
          🍮
        </span>
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink">We could not find this code</h1>
        <p className="max-w-[30ch] text-[16px] leading-relaxed text-muted">
          Please scan the QR code again, or ask our team for help.
        </p>
      </div>
    </main>
  );
}
