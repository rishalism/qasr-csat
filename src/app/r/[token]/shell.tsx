import { Logo } from "@/components/brand/logo";

/** Static first paint while the outlet + questions stream in. */
export function FlowShell() {
  return (
    <main
      className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col px-5 pb-[max(env(safe-area-inset-bottom),20px)] pt-[max(env(safe-area-inset-top),14px)]"
      aria-busy="true"
    >
      <div className="flex h-12 items-center justify-center">
        <Logo />
      </div>
      <div className="mt-3 h-1.5 rounded-full bg-surface-2" />
      <div className="mt-4 flex h-[min(36dvh,300px)] items-center justify-center">
        <div className="aspect-[4/5] w-[40%] animate-pulse rounded-[28px] bg-surface-2" />
      </div>
      <div className="mt-6 flex flex-col items-center gap-3">
        <div className="h-7 w-36 animate-pulse rounded-full bg-surface-2" />
        <div className="h-10 w-64 animate-pulse rounded-2xl bg-surface-2" />
        <div className="h-4 w-56 animate-pulse rounded-full bg-surface" />
      </div>
      <div className="mt-auto h-[60px] w-full rounded-full bg-brand/30" />
    </main>
  );
}
