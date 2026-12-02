import { Suspense } from "react";
import { Sidebar } from "@/components/admin/sidebar";
import { Skeleton } from "@/components/admin/ui";
import { getStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

async function SidebarData() {
  const staff = await getStaff();
  const supabase = await createClient();
  const { count } = await supabase
    .from("alerts")
    .select("id, reviews!inner(status)", { count: "exact", head: true })
    .is("acknowledged_at", null)
    .neq("reviews.status", "resolved");
  return <Sidebar name={staff.fullName} role={staff.role} openAlerts={count ?? 0} />;
}

function SidebarSkeleton() {
  return (
    <>
      <div className="h-14 border-b border-line bg-canvas lg:hidden" />
      <aside className="hidden h-[100dvh] w-60 shrink-0 flex-col gap-2 border-r border-line bg-canvas p-4 lg:flex">
        <Skeleton className="mb-4 h-8 w-36" />
        {Array.from({ length: 11 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </aside>
    </>
  );
}

export default function ConsoleLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="lg:flex">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-brand px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <Suspense fallback={<SidebarSkeleton />}>
        <SidebarData />
      </Suspense>
      <main id="main" tabIndex={-1} className="min-w-0 flex-1 px-4 py-6 focus:outline-none md:px-8 md:py-8">
        <div className="mx-auto w-full max-w-[1280px]">{children}</div>
      </main>
    </div>
  );
}
