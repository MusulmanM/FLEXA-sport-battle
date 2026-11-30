"use client"

import { cn } from "../lib/cn"

const sizes = {
  sm: "size-9 text-sm",
  md: "size-12 text-base",
  lg: "size-20 text-2xl",
  xl: "size-28 text-4xl",
} as const

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? [parts[0]![0], parts[1]![0]] : [name.trim()[0]]
  return letters.join("").toUpperCase() || "?"
}

/**
 * Plain <img> on purpose: Telegram avatar URLs are external and short-lived,
 * and the fallback shows initials when there is no picture or it fails to load.
 */
export function Avatar({
  src,
  name,
  alt,
  size = "md",
  className,
}: {
  src?: string | null
  name: string
  /** Accessible label, e.g. "Avatar of Aziz" (already translated). */
  alt: string
  size?: keyof typeof sizes
  className?: string
}) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full",
        "bg-gradient-to-br from-surface-3 to-surface-2 font-display font-semibold text-fg ring-2 ring-border",
        sizes[size],
        className,
      )}
    >
      <span aria-hidden>{initials(name)}</span>
      {src ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full object-cover"
          onError={(event) => {
            event.currentTarget.style.display = "none"
          }}
        />
      ) : (
        <span className="sr-only">{alt}</span>
      )}
    </span>
  )
}
