import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { fmt } from "@/lib/dates";
import { FileCsvIcon, FileXlsIcon, LockSimpleIcon } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/auth/session";
import { parseFilters } from "@/lib/filters";
import { REPORTS, canRun, type ReportKind } from "@/lib/reports";
import type { Cell } from "@/lib/export/table";
import { Card, EmptyState, PageHeader, PageSkeleton } from "@/components/admin/ui";
import { FilterBar } from "@/components/admin/filter-bar";
import { cn } from "@/lib/utils";

export const metadata = { title: "Reports" };
const PREVIEW = 50;

export default function ReportsPage(props: PageProps<"/admin/reports">) {
  return (
    <Suspense fallback={<PageSkeleton rows={8} />}>
      <Reports searchParams={props.searchParams} />
    </Suspense>
  );
}

function show(v: Cell, numFmt?: string): string {
  if (v === null || v === undefined || v === "") return "-";
  if (v instanceof Date) return fmt(v, numFmt === "mmm yyyy" ? "MMM yyyy" : numFmt?.includes("hh") ? "d MMM yyyy, HH:mm" : "d MMM yyyy");
  if (typeof v === "number") return numFmt === "0.00" ? v.toFixed(2) : numFmt === "0.0" ? v.toFixed(1) : v.toLocaleString("en-IN");
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return v;
}

async function Reports({ searchParams }: { searchParams: PageProps<"/admin/reports">["searchParams"] }) {
  await connection();
  const [staff, sp] = await Promise.all([getStaff(), searchParams]);
  const filters = parseFilters(sp, "30d");
  const kind = (typeof sp.report === "string" && sp.report in REPORTS ? sp.report : "outlets") as ReportKind;
  const def = REPORTS[kind];
  const allowed = canRun(def, staff);

  const db = await createClient();
  const { data: outlets } = await db.from("outlets").select("id, name").order("name");
  const rows = allowed ? await def.load(db, filters, staff) : [];
  const columns = def.columns(staff);

  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && k !== "report") params.set(k, v);
  const exportHref = (type: "csv" | "xlsx") => `/api/export/${kind}?${params.toString()}${params.size ? "&" : ""}format=${type}`;
  const tabHref = (k: ReportKind) => `/admin/reports?${new URLSearchParams({ ...Object.fromEntries(params), report: k }).toString()}`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Reports"
        description="Preview a report, then download it as CSV or Excel. Filters apply to both."
        actions={
          <FilterBar outlets={outlets ?? []} outlet={filters.outlet} range={filters.range} from={filters.from.toISOString()} to={filters.to.toISOString()} />
        }
      />

      <nav aria-label="Report type" className="flex gap-1 overflow-x-auto border-b border-line">
        {(Object.keys(REPORTS) as ReportKind[]).map((k) => {
          const d = REPORTS[k];
          const active = k === kind;
          return (
            <Link
              key={k}
              href={tabHref(k)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px flex h-10 shrink-0 items-center gap-1.5 border-b-2 px-3 text-[13.5px] font-semibold transition-colors",
                active ? "border-brand text-brand-deep" : "border-transparent text-muted hover:text-ink",
              )}
            >
              {d.title}
              {d.pii && <LockSimpleIcon size={13} aria-label="Super Admin only" />}
            </Link>
          );
        })}
      </nav>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-5 py-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-[15px] font-semibold">{def.title}</h2>
            <p className="text-[13px] text-muted">
              {def.description} {fmt(filters.from, "d MMM")} to {fmt(filters.to, "d MMM yyyy")}.
            </p>
          </div>
          {allowed && (
            <div className="flex gap-2">
              <a
                href={exportHref("csv")}
                download
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-canvas px-3.5 text-[13.5px] font-semibold text-ink hover:bg-surface"
              >
                <FileCsvIcon size={17} /> CSV
              </a>
              <a
                href={exportHref("xlsx")}
                download
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-[13.5px] font-semibold text-white hover:bg-brand-deep"
              >
                <FileXlsIcon size={17} /> Excel
              </a>
            </div>
          )}
        </div>
        {!allowed ? (
          <EmptyState
            icon={<LockSimpleIcon size={22} />}
            title="Super Admin only"
            body="This export contains customer phone numbers and emails. Ask a Super Admin if you need it."
          />
        ) : rows.length === 0 ? (
          <EmptyState title="Nothing in this period" body="Try a wider date range or another outlet." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-surface text-left text-[12px] text-muted">
                  <tr>
                    {columns.map((c) => (
                      <th key={c.key} scope="col" className="whitespace-nowrap px-4 py-2.5 font-semibold">
                        {c.header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, PREVIEW).map((r, i) => (
                    <tr key={i} className="border-t border-line">
                      {columns.map((c) => {
                        const v = c.value(r);
                        return (
                          <td
                            key={c.key}
                            className={cn(
                              "px-4 py-2.5 align-top",
                              typeof v === "number" ? "whitespace-nowrap text-right font-mono tabular" : "max-w-[360px]",
                              c.key === "answers" && "min-w-[320px] text-[12.5px] text-ink-2",
                            )}
                          >
                            <span className={cn(typeof v === "string" && v.length > 120 && "line-clamp-3")}>{show(v, c.numFmt)}</span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-line px-5 py-3 text-[12.5px] text-muted">
              {rows.length > PREVIEW
                ? `Showing ${PREVIEW} of ${rows.length.toLocaleString("en-IN")} rows. Downloads include every row.`
                : `${rows.length} row${rows.length === 1 ? "" : "s"}.`}
            </p>
          </>
        )}
      </Card>
    </div>
  );
}
