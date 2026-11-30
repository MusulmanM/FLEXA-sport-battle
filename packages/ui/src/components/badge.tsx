import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"
import { cn } from "../lib/cn"

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
  {
    variants: {
      tone: {
        neutral: "bg-surface-3 text-muted",
        accent: "bg-accent/15 text-accent",
        cyan: "bg-accent-2/15 text-accent-2",
        win: "bg-win/15 text-win",
        loss: "bg-loss/15 text-loss",
        warn: "bg-warn/15 text-warn",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
)

export function Badge({
  className,
  tone,
  ...props
}: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />
}

/** A small dot that shows presence (online / training / in a match / offline). */
export function StatusDot({
  status,
  className,
}: {
  status: "online" | "training" | "in_match" | "offline"
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-2.5 rounded-full",
        status === "online" && "bg-win",
        status === "training" && "animate-pulse-soft bg-accent",
        status === "in_match" && "animate-pulse-soft bg-accent-2",
        status === "offline" && "bg-subtle",
        className,
      )}
    />
  )
}
