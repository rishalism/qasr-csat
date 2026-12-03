import { Suspense } from "react";
import { existsSync } from "node:fs";
import path from "node:path";
import { CookieIcon } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/auth/session";
import { t, type I18nText } from "@/lib/types";
import { Badge, Card, EmptyState, PageHeader, PageSkeleton } from "@/components/admin/ui";
import { DessertTile } from "@/components/customer/dessert-tile";
import { cn } from "@/lib/utils";
import { ProductActiveToggle, ProductFormButton, type ProductRow } from "./product-form";

export const metadata = { title: "Products" };

export default function ProductsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Products />
    </Suspense>
  );
}

const localOk = (url: string | null) =>
  !url || !url.startsWith("/") ? url : existsSync(path.join(process.cwd(), "public", url)) ? url : null;

async function Products() {
  const staff = await getStaff();
  const canManage = staff.role === "super_admin";
  const supabase = await createClient();
  const [{ data: products }, { data: stats }] = await Promise.all([
    supabase.from("products").select("*").order("sort_order"),
    supabase.from("product_stats").select("*"),
  ]);
  const byId = new Map((stats ?? []).map((s) => [s.id!, s]));
  const rows: ProductRow[] = (products ?? []).map((p) => ({
    id: p.id,
    name: t(p.name as unknown as I18nText),
    category: p.category,
    emoji: p.emoji,
    image_url: localOk(p.image_url),
    sort_order: p.sort_order,
    is_active: p.is_active,
  }));
  const nextOrder = Math.max(0, ...rows.map((r) => r.sort_order)) + 1;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Products"
        description="Desserts customers can pick in the feedback flow, with how each one is landing."
        actions={canManage && <ProductFormButton nextOrder={nextOrder} />}
      />
      {!rows.length ? (
        <Card>
          <EmptyState icon={<CookieIcon size={22} />} title="No products yet" body="Add desserts so customers can tell you what they tried." />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((p, i) => {
            const s = byId.get(p.id);
            const lovedPct = s?.mentions ? Math.round((s.loved! / s.mentions) * 100) : null;
            return (
              <Card key={p.id} className={cn("flex overflow-hidden", !p.is_active && "opacity-70")}>
                <DessertTile src={p.image_url} emoji={p.emoji} alt={p.name} index={i} sizes="112px" className="w-28 shrink-0" emojiClassName="text-4xl" />
                <div className="flex min-w-0 flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold">{p.name}</p>
                      <p className="text-[12.5px] text-muted">{p.category ?? "Uncategorised"}</p>
                    </div>
                    {!p.is_active && <Badge>Hidden</Badge>}
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-[12.5px]">
                    <div>
                      <dt className="text-muted">Mentions</dt>
                      <dd className="font-mono font-semibold tabular">{s?.mentions ?? 0}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Avg</dt>
                      <dd className="font-mono font-semibold tabular">{s?.avg_rating?.toFixed(2) ?? "-"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Loved</dt>
                      <dd className={cn("font-mono font-semibold tabular", lovedPct !== null && lovedPct < 60 && "text-bad")}>
                        {lovedPct === null ? "-" : `${lovedPct}%`}
                      </dd>
                    </div>
                  </dl>
                  {canManage && (
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <ProductFormButton product={p} />
                      <ProductActiveToggle id={p.id} active={p.is_active} />
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
