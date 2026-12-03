import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/session";
import { questionsForOutlet } from "@/lib/questions/engine";
import { t, type I18nText, type Question } from "@/lib/types";
import { PageHeader, PageSkeleton } from "@/components/admin/ui";
import { cn, shortOutletName } from "@/lib/utils";
import { QuestionBuilder } from "./builder";

export const metadata = { title: "Questions" };

export default function QuestionsPage(props: PageProps<"/admin/questions">) {
  return (
    <Suspense fallback={<PageSkeleton rows={8} />}>
      <Questions searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Questions({ searchParams }: { searchParams: PageProps<"/admin/questions">["searchParams"] }) {
  await requireRole("super_admin");
  const sp = await searchParams;
  const scope = typeof sp.outlet === "string" && /^[0-9a-f-]{36}$/i.test(sp.outlet) ? sp.outlet : null;
  const supabase = await createClient();
  const [{ data: qRows }, { data: outlets }, { data: pRows }, { data: qr }] = await Promise.all([
    supabase.from("questions").select("*").order("sort_order").order("id"),
    supabase.from("outlets").select("id, name").order("name"),
    supabase.from("products").select("id, name, emoji").eq("is_active", true).order("sort_order"),
    scope
      ? supabase.from("qr_codes").select("token").eq("outlet_id", scope).eq("is_active", true).limit(1).maybeSingle()
      : supabase.from("qr_codes").select("token").eq("is_active", true).limit(1).maybeSingle(),
  ]);

  const all = (qRows ?? []) as unknown as Question[];
  // Outlet scope: shared + that outlet's (the real customer order). All-outlets scope: shared only.
  const list = scope
    ? questionsForOutlet(all.map((q) => ({ ...q, is_enabled: true })), scope).map((q) => all.find((x) => x.id === q.id)!)
    : all.filter((q) => q.outlet_id === null);
  const products = (pRows ?? []).map((p) => ({ id: p.id, name: t(p.name as unknown as I18nText), emoji: p.emoji }));

  const tabs = [{ id: null as string | null, name: "All outlets" }, ...(outlets ?? [])];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Questions" description="Build what customers are asked, per outlet and per star rating." />
      <nav aria-label="Question scope" className="-mb-1 flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map((tab) => {
          const active = tab.id === scope;
          const n = tab.id ? all.filter((q) => q.outlet_id === tab.id).length : all.filter((q) => q.outlet_id === null).length;
          return (
            <Link
              key={tab.id ?? "all"}
              href={tab.id ? `/admin/questions?outlet=${tab.id}` : "/admin/questions"}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px flex h-10 shrink-0 items-center gap-2 border-b-2 px-3 text-[13.5px] font-semibold transition-colors",
                active ? "border-brand text-brand-deep" : "border-transparent text-muted hover:text-ink",
              )}
            >
              {shortOutletName(tab.name)}
              <span className="rounded-full bg-surface-2 px-1.5 font-mono text-[11px] text-ink-2 tabular">{n}</span>
            </Link>
          );
        })}
      </nav>
      <QuestionBuilder
        questions={list}
        allQuestions={all}
        outlets={outlets ?? []}
        products={products}
        scope={scope}
        previewToken={qr?.token ?? null}
      />
    </div>
  );
}
