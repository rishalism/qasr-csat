"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

const TINTS = ["#eceeff", "#fff3d9", "#ffe9f0", "#e7f6ef", "#f0ecff", "#e7f3fb"];

/** Local Supabase (127.0.0.1) is a private address the optimizer refuses; serve those as-is. */
const isLocalHost = (src: string) => /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(src);

/**
 * Dessert photo with a shimmer while it loads and a designed emoji fallback when there is
 * no photo. `fit="contain"` shows the whole product (product shots on white); `cover` fills
 * the frame (lifestyle/hero photos). Photos go through next/image, so large uploads are
 * served resized as WebP/AVIF.
 */
export function DessertTile({
  src,
  emoji,
  alt,
  index = 0,
  fit = "contain",
  sizes = "(max-width: 448px) 50vw, 220px",
  preload = false,
  className,
  emojiClassName,
}: {
  src?: string | null;
  emoji?: string | null;
  alt: string;
  index?: number;
  fit?: "contain" | "cover";
  /** Rendered width hint for the responsive srcset */
  sizes?: string;
  preload?: boolean;
  className?: string;
  emojiClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const showImg = !!src && !failed;
  return (
    <div
      className={cn("relative overflow-hidden", showImg && "bg-white", className)}
      style={showImg ? undefined : { background: TINTS[index % TINTS.length] }}
    >
      {showImg ? (
        <>
          {!loaded && (
            <div aria-hidden className="shimmer absolute inset-0 grid place-items-center">
              <span className="size-6 animate-spin rounded-full border-2 border-brand/15 border-t-brand/60" />
            </div>
          )}
          <Image
            src={src}
            alt={alt}
            fill
            sizes={sizes}
            preload={preload}
            unoptimized={isLocalHost(src)}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={cn(
              "transition-opacity duration-500 ease-out",
              fit === "contain" ? "object-contain p-[6%]" : "object-cover",
              loaded ? "opacity-100" : "opacity-0",
            )}
          />
        </>
      ) : (
        <div className="absolute inset-0 grid place-items-center" role="img" aria-label={alt}>
          <span className={cn("select-none text-5xl drop-shadow-sm", emojiClassName)}>{emoji ?? "🍮"}</span>
        </div>
      )}
    </div>
  );
}
