import { Logo } from "@/components/brand/logo";

/** Static first paint while the outlet + questions stream in. Mirrors the brand-blue welcome screen. */
export function FlowShell() {
  return (
    <div className="min-h-[100dvh] bg-brand">
      <main
        className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col px-5 pb-[max(env(safe-area-inset-bottom),20px)] pt-[max(env(safe-area-inset-top),14px)]"
        aria-busy="true"
      >
        <div className="flex justify-center pt-5">
          <Logo tone="white" className="h-[72px]" />
        </div>
        <div className="mt-8 flex h-[min(30dvh,250px)] items-center justify-center">
          <div className="aspect-[4/5] w-[38%] animate-pulse rounded-[26px] bg-white/10" />
        </div>
        <div className="mt-10 flex flex-col items-center gap-3">
          <div className="h-7 w-40 animate-pulse rounded-full bg-white/10" />
          <div className="h-10 w-64 animate-pulse rounded-2xl bg-white/10" />
          <div className="h-4 w-56 animate-pulse rounded-full bg-white/10" />
        </div>
        <div className="mt-auto h-[60px] w-full rounded-full bg-white/20" />
      </main>
    </div>
  );
}
