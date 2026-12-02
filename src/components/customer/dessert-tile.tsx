"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const TINTS = ["#eaf0ff", "#fff4d6", "#ffe8f1", "#e6f6ef", "#f1ebff", "#e8f4fb"];

/** Dessert photo with a designed emoji fallback when no photo exists yet. */
export function DessertTile({
  src,
  emoji,
  alt,
  index = 0,
  className,
  emojiClassName,
}: {
  src?: string | null;
  emoji?: string | null;
  alt: string;
  index?: number;
  className?: string;
  emojiClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  const showImg = src && !failed;
  return (
    <div
      className={cn("relative overflow-hidden", className)}
      style={showImg ? undefined : { background: TINTS[index % TINTS.length] }}
    >
      {showImg ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote/local storage URLs, see next.config
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <div className="sprinkles absolute inset-0 grid place-items-center" role="img" aria-label={alt}>
          <span className={cn("select-none text-5xl drop-shadow-sm", emojiClassName)}>{emoji ?? "🍮"}</span>
        </div>
      )}
    </div>
  );
}
