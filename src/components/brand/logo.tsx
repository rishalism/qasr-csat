import { cn } from "@/lib/utils";

/**
 * Official Qasr Laban wordmark. The PNG is a white-on-transparent alpha mask, so the
 * mark can be painted in any colour: brand blue on light surfaces, white on brand blue.
 * Size it with a height class (e.g. `h-8`); width follows the mark's aspect ratio.
 */
export function Logo({ className, tone = "brand" }: { className?: string; tone?: "brand" | "white" }) {
  return (
    <span
      role="img"
      aria-label="Qasar Laban"
      className={cn("inline-block h-8 shrink-0", tone === "white" ? "bg-white" : "bg-brand", className)}
      style={{
        aspectRatio: "1347 / 771",
        WebkitMaskImage: "url(/brand/wordmark.png)",
        maskImage: "url(/brand/wordmark.png)",
        WebkitMaskSize: "contain",
        maskSize: "contain",
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        maskPosition: "center",
      }}
    />
  );
}
