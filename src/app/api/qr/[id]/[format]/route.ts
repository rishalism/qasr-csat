import { createClient } from "@/lib/supabase/server";
import { qrPng, qrPrintCard, qrSvg } from "@/lib/qr/generate";
import { slugify } from "@/lib/utils";

export async function GET(_req: Request, ctx: RouteContext<"/api/qr/[id]/[format]">) {
  const { id, format } = await ctx.params;
  if (!["png", "svg", "pdf"].includes(format)) return new Response("Unknown format", { status: 400 });

  // RLS: staff only see QR codes for outlets they can access.
  const supabase = await createClient();
  const { data: qr } = await supabase
    .from("qr_codes")
    .select("token, placement, label, outlets(name)")
    .eq("id", id)
    .maybeSingle();
  if (!qr) return new Response("Not found", { status: 404 });

  const base = slugify(`${qr.outlets?.name ?? "qasar-laban"}-${qr.label ?? qr.placement}`);
  const headers = (type: string, ext: string) => ({
    "Content-Type": type,
    "Content-Disposition": `attachment; filename="${base}.${ext}"`,
    "Cache-Control": "private, no-store",
  });

  if (format === "svg") return new Response(await qrSvg(qr.token, { margin: 2 }), { headers: headers("image/svg+xml", "svg") });
  if (format === "png") return new Response(new Uint8Array(await qrPng(qr.token)), { headers: headers("image/png", "png") });
  const pdf = await qrPrintCard({
    token: qr.token,
    outletName: qr.outlets?.name ?? "Qasar Laban",
    placement: qr.placement,
    label: qr.label,
  });
  return new Response(new Uint8Array(pdf), { headers: headers("application/pdf", "pdf") });
}
