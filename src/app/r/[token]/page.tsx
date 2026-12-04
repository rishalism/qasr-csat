import { existsSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { after } from "next/server";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { googleReviewUrl } from "@/lib/google";
import { questionsForOutlet } from "@/lib/questions/engine";
import type { Product, Question } from "@/lib/types";
import { FeedbackFlow } from "./flow";
import { RestingScreen } from "./resting";
import { FlowShell } from "./shell";

export const metadata: Metadata = { title: "Share your feedback" };
/** Brand-blue browser chrome on the first screen; the flow updates it per step. */
export const viewport: Viewport = { themeColor: "#000ade" };

/** Local /public paths that do not exist yet fall back to emoji tiles without a 404. */
function resolveImage(url: string | null): string | null {
  if (!url) return null;
  if (!url.startsWith("/")) return url;
  return existsSync(path.join(process.cwd(), "public", url)) ? url : null;
}

export default function FeedbackPage({ params }: PageProps<"/r/[token]">) {
  return (
    <Suspense fallback={<FlowShell />}>
      <FeedbackContent params={params} />
    </Suspense>
  );
}

async function FeedbackContent({ params }: { params: PageProps<"/r/[token]">["params"] }) {
  const { token } = await params;
  const db = createAdminClient();

  const { data: qr } = await db
    .from("qr_codes")
    .select("id, token, placement, is_active, outlet_id, outlets!inner(id, name, city, is_active, google_place_id, google_positive_only)")
    .eq("token", token)
    .maybeSingle();

  if (!qr) notFound();
  if (!qr.is_active || !qr.outlets.is_active) return <RestingScreen />;

  const ua = (await headers()).get("user-agent") ?? "";
  after(async () => {
    await createAdminClient()
      .from("qr_scans")
      .insert({
        qr_id: qr.id,
        outlet_id: qr.outlet_id,
        ua_hash: createHash("sha256").update(ua).digest("hex").slice(0, 16),
      });
  });

  const [{ data: qRows }, { data: pRows }] = await Promise.all([
    db.from("questions").select("*").eq("is_enabled", true).or(`outlet_id.is.null,outlet_id.eq.${qr.outlet_id}`),
    db.from("products").select("id, name, category, emoji, image_url").eq("is_active", true).order("sort_order"),
  ]);

  const questions = questionsForOutlet((qRows ?? []) as unknown as Question[], qr.outlet_id);
  const products: Product[] = ((pRows ?? []) as unknown as Product[]).map((p) => ({
    ...p,
    image_url: resolveImage(p.image_url),
  }));
  const hero = resolveImage("/desserts/hero.jpg");

  return (
    <FeedbackFlow
      token={qr.token}
      outlet={{ name: qr.outlets.name, city: qr.outlets.city }}
      questions={questions}
      products={products}
      heroImage={hero}
      google={
        qr.outlets.google_place_id
          ? { url: googleReviewUrl(qr.outlets.google_place_id), positiveOnly: qr.outlets.google_positive_only }
          : null
      }
    />
  );
}
