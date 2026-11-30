import { cn } from "@flexa/ui"

/**
 * Logo direction 1 "Volt X": the bolt mark (also the app icon, see app/icon.tsx)
 * plus a bold condensed italic wordmark with the X in the accent colour.
 */
export function BoltMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8", className)}>
      <path d="M19.5 2 6 18h8.2L11.5 30 26 13.2h-8.4L19.5 2Z" fill="currentColor" />
    </svg>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-display text-2xl font-bold tracking-wider uppercase italic",
        className,
      )}
    >
      <BoltMark className="size-[1.1em] text-accent" />
      <span aria-label="FLEXA">
        <span aria-hidden>FLE</span>
        <span aria-hidden className="text-accent">
          X
        </span>
        <span aria-hidden>A</span>
      </span>
    </span>
  )
}
