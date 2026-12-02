import { fmt } from "@/lib/dates";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getStaffOrNull } from "@/lib/auth/session";
import { parseFilters } from "@/lib/filters";
import { REPORTS, canRun, type ReportKind } from "@/lib/reports";
import { toCsv } from "@/lib/export/table";
import { toXlsx } from "@/lib/export/xlsx";
import { slugify } from "@/lib/utils";

export async function GET(req: Request, ctx: RouteContext<"/api/export/[kind]">) {
  await connection();
  const { kind } = await ctx.params;
  const def = REPORTS[kind as ReportKind];
  if (!def) return new Response("Unknown report", { status: 404 });

  const staff = await getStaffOrNull();
  if (!staff) return new Response("Sign in required", { status: 401 });
  if (!canRun(def, staff)) return new Response("Only a Super Admin can export customer contact details", { status: 403 });

  const url = new URL(req.url);
  const sp = Object.fromEntries(url.searchParams.entries());
  const filters = parseFilters(sp, "30d");
  const fileType = url.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";

  const db = await createClient();
  let outletName = "All outlets";
  if (filters.outlet) {
    const { data } = await db.from("outlets").select("name").eq("id", filters.outlet).maybeSingle();
    if (!data) return new Response("Outlet not found", { status: 404 });
    outletName = data.name;
  }

  const rows = await def.load(db, filters, staff);
  const columns = def.columns(staff);
  const period = `${fmt(filters.from, "d MMM yyyy")} to ${fmt(filters.to, "d MMM yyyy")}`;
  const name = slugify(`qasar-laban-${def.kind}-${outletName}-${fmt(filters.from, "yyyyMMdd")}-${fmt(filters.to, "yyyyMMdd")}`);

  const headers = (type: string) => ({
    "Content-Type": type,
    "Content-Disposition": `attachment; filename="${name}.${fileType}"`,
    "Cache-Control": "private, no-store",
  });
  if (fileType === "csv") return new Response(toCsv(columns, rows), { headers: headers("text/csv; charset=utf-8") });
  const body = await toXlsx(def.title, columns, rows, { title: `${def.title}, ${outletName}`, subtitle: period });
  return new Response(body as BodyInit, {
    headers: headers("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
  });
}
