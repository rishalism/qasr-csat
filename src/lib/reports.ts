import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { Staff } from "@/lib/auth/session";
import type { Filters } from "@/lib/filters";
import type { Column } from "@/lib/export/table";
import { formatAnswer, type AnswerSnapshot } from "@/lib/answers";
import { formatPhone, maskPhone } from "@/lib/phone";
import { TOPIC_LABEL } from "@/lib/sentiment/lexicon";
import { PLACEMENT_LABEL, STATUS_LABEL, t, type I18nText } from "@/lib/types";

type DB = SupabaseClient<Database>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

export type ReportKind = "outlets" | "monthly" | "products" | "reviews" | "customers";

export interface ReportDef {
  kind: ReportKind;
  title: string;
  description: string;
  /** super_admin only (contains full customer contact details) */
  pii?: boolean;
  columns: (staff: Staff) => Column<Row>[];
  load: (db: DB, f: Filters, staff: Staff) => Promise<Row[]>;
}

const MAX_ROWS = 20_000;
const range = (f: Filters) => ({
  p_outlet_ids: (f.outlet ? [f.outlet] : null) as unknown as string[],
  p_from: f.from.toISOString(),
  p_to: f.to.toISOString(),
});
const num = (key: string, header: string, numFmt?: string, width = 12): Column<Row> => ({
  key,
  header,
  value: (r) => (r[key] === null || r[key] === undefined ? null : Number(r[key])),
  numFmt,
  width,
});
const txt = (key: string, header: string, width = 18): Column<Row> => ({ key, header, value: (r) => r[key] ?? "", width });

async function paged<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < MAX_ROWS; from += 1000) {
    const { data, error } = await fetchPage(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export const REPORTS: Record<ReportKind, ReportDef> = {
  outlets: {
    kind: "outlets",
    title: "Outlet performance",
    description: "Ratings, negative share, how fast complaints were resolved, and scan conversion per outlet.",
    columns: () => [
      txt("outlet", "Outlet", 26),
      txt("city", "City", 14),
      num("reviews", "Reviews"),
      num("avg_rating", "Avg rating", "0.00"),
      num("five_star", "5 star"),
      num("negative", "1-2 star"),
      num("negative_pct", "Negative %", "0.0"),
      num("positive_sentiment", "Positive"),
      num("neutral_sentiment", "Neutral"),
      num("negative_sentiment", "Negative"),
      num("negative_resolved", "Negatives resolved", undefined, 18),
      num("avg_resolution_hours", "Avg hours to resolve", "0.0", 20),
      num("scans", "QR scans"),
      num("conversion_pct", "Scan to review %", "0.0", 16),
    ],
    load: async (db, f) => {
      const { data, error } = await db.rpc("report_outlet_performance", range(f));
      if (error) throw error;
      return data ?? [];
    },
  },
  monthly: {
    kind: "monthly",
    title: "Monthly reviews",
    description: "Month by month volume, rating and sentiment for each outlet.",
    columns: () => [
      { key: "month", header: "Month", value: (r) => new Date(`${r.month}T00:00:00`), numFmt: "mmm yyyy", width: 12 },
      txt("outlet", "Outlet", 26),
      num("reviews", "Reviews"),
      num("customers", "Customers"),
      num("avg_rating", "Avg rating", "0.00"),
      num("five_star", "5 star"),
      num("negative", "1-2 star"),
      num("positive_sentiment", "Positive"),
      num("neutral_sentiment", "Neutral"),
      num("negative_sentiment", "Negative"),
    ],
    load: async (db, f) => {
      const { data, error } = await db.rpc("report_monthly", range(f));
      if (error) throw error;
      return data ?? [];
    },
  },
  products: {
    kind: "products",
    title: "Product feedback",
    description: "Which desserts customers love and which need work, with their most common complaints.",
    columns: () => [
      txt("product", "Product", 22),
      txt("category", "Category", 16),
      num("mentions", "Mentions"),
      num("avg_rating", "Avg rating", "0.00"),
      num("loved", "Loved (4-5)"),
      num("disliked", "Disliked (1-2)", undefined, 14),
      num("loved_pct", "Loved %", "0.0"),
      {
        key: "top_complaints",
        header: "Top complaints",
        width: 44,
        value: (r) =>
          (r.top_complaints ?? "").replace(/([a-z_]+) \(/g, (_: string, k: string) => `${TOPIC_LABEL[k] ?? k} (`),
      },
    ],
    load: async (db, f) => {
      const { data, error } = await db.rpc("report_products", range(f));
      if (error) throw error;
      return data ?? [];
    },
  },
  reviews: {
    kind: "reviews",
    title: "All reviews",
    description: "Every review in the period with answers, sentiment, status and handling.",
    columns: (staff) => [
      { key: "created_at", header: "Submitted", value: (r) => new Date(r.created_at), numFmt: "dd mmm yyyy hh:mm", width: 18 },
      txt("outlet", "Outlet", 24),
      txt("placement", "Placement", 18),
      txt("customer", "Customer", 22),
      {
        key: "phone",
        header: "Mobile",
        width: 18,
        value: (r) => (staff.role === "super_admin" ? formatPhone(r.phone) : maskPhone(r.phone)),
      },
      num("rating", "Rating", undefined, 8),
      txt("comment", "Comment", 48),
      txt("answers", "Answers", 70),
      txt("products", "Products", 24),
      txt("sentiment", "Sentiment", 11),
      txt("topics", "Topics", 26),
      txt("status", "Status", 13),
      { key: "resolved_at", header: "Resolved", value: (r) => (r.resolved_at ? new Date(r.resolved_at) : null), numFmt: "dd mmm yyyy hh:mm", width: 18 },
    ],
    load: async (db, f) => {
      const rows = await paged((from, to) => {
        let q = db
          .from("reviews")
          .select(
            "id, created_at, rating, comment, sentiment, topics, status, resolved_at, placement, outlets(name), customers(name, phone_e164), review_answers(question_snapshot, value), review_products(products(id, name))",
          )
          .gte("created_at", f.from.toISOString())
          .lte("created_at", f.to.toISOString())
          .order("created_at", { ascending: false })
          .range(from, to);
        if (f.outlet) q = q.eq("outlet_id", f.outlet);
        return q;
      });
      return rows.map((r) => {
        const products = new Map(
          (r.review_products ?? []).filter((p) => p.products).map((p) => [p.products!.id, t(p.products!.name as unknown as I18nText)]),
        );
        const answers = (r.review_answers ?? [])
          .map((a) => {
            const snap = a.question_snapshot as unknown as AnswerSnapshot;
            if (snap.type === "long_text" || snap.type === "short_text") return null;
            return `${t(snap.prompt)} ${formatAnswer(snap, a.value, products, false)}`;
          })
          .filter(Boolean)
          .join(" | ");
        return {
          created_at: r.created_at,
          outlet: r.outlets?.name,
          placement: PLACEMENT_LABEL[r.placement],
          customer: r.customers?.name,
          phone: r.customers?.phone_e164 ?? "",
          rating: r.rating,
          comment: r.comment,
          answers,
          products: [...products.values()].join(", "),
          sentiment: r.sentiment,
          topics: r.topics.map((x) => TOPIC_LABEL[x] ?? x).join(", "),
          status: STATUS_LABEL[r.status],
          resolved_at: r.resolved_at,
        };
      });
    },
  },
  customers: {
    kind: "customers",
    title: "Customer list",
    description: "Contact details, consent and feedback history per customer. Super Admin only.",
    pii: true,
    columns: () => [
      txt("name", "Name", 24),
      { key: "phone", header: "Mobile", value: (r) => formatPhone(r.phone_e164), width: 18 },
      txt("email", "Email", 26),
      { key: "consent_whatsapp", header: "WhatsApp consent", value: (r) => !!r.consent_whatsapp, width: 16 },
      num("reviews", "Reviews"),
      num("avg_rating", "Avg rating", "0.00"),
      num("negative", "1-2 star"),
      { key: "first", header: "First feedback", value: (r) => new Date(r.first_review_at), numFmt: "dd mmm yyyy", width: 14 },
      { key: "last", header: "Last feedback", value: (r) => new Date(r.last_review_at), numFmt: "dd mmm yyyy", width: 14 },
      { key: "outlets", header: "Outlets visited", value: (r) => (r.outlets ?? []).join(", "), width: 40 },
    ],
    load: async (db, f) => {
      // Customers who gave feedback in the period (and at the selected outlet, if any).
      const ids = new Set<string>();
      const recent = await paged((from, to) => {
        let q = db
          .from("reviews")
          .select("customer_id")
          .gte("created_at", f.from.toISOString())
          .lte("created_at", f.to.toISOString())
          .range(from, to);
        if (f.outlet) q = q.eq("outlet_id", f.outlet);
        return q;
      });
      recent.forEach((r) => ids.add(r.customer_id));
      const all = await paged((from, to) => db.from("customer_stats").select("*").order("last_review_at", { ascending: false }).range(from, to));
      return all.filter((c) => ids.has(c.id!));
    },
  },
};

export function canRun(def: ReportDef, staff: Staff) {
  return !def.pii || staff.role === "super_admin";
}
