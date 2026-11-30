import type { ComponentProps } from "react"
import { cn } from "../lib/cn"

export function Card({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn("rounded-xl border border-border bg-surface p-4 shadow-card", className)}
      {...props}
    />
  )
}

export function CardHeader({ className, ...props }: ComponentProps<"header">) {
  return (
    <header className={cn("mb-3 flex items-center justify-between gap-3", className)} {...props} />
  )
}

export function CardTitle({ className, ...props }: ComponentProps<"h2">) {
  return (
    <h2
      className={cn("font-display text-lg font-semibold tracking-wide uppercase", className)}
      {...props}
    />
  )
}

export function CardDescription({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-sm text-muted", className)} {...props} />
}
