import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";

/** Full-bleed brand-blue message screen (inactive QR, unknown code). */
export function BrandNotice({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  return (
    <div className="min-h-[100dvh] bg-brand text-white">
      <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col px-6 pb-[max(env(safe-area-inset-bottom),28px)] pt-[max(env(safe-area-inset-top),20px)]">
        <div className="flex justify-center pt-5">
          <Logo tone="white" className="h-14" />
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <span className="grid size-28 place-items-center rounded-full bg-white/10 text-6xl ring-1 ring-white/15" aria-hidden>
            {icon}
          </span>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight">{title}</h1>
          <p className="max-w-[30ch] text-[16px] leading-relaxed text-white/75">{body}</p>
        </div>
      </main>
    </div>
  );
}
