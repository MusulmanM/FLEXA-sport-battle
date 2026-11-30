import type { ComponentProps } from "react"
import { cn } from "../lib/cn"

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-12 w-full rounded-lg border border-border bg-surface-2 px-4 text-base text-fg",
        "placeholder:text-subtle",
        "focus:border-accent-2 focus:outline-none",
        "aria-invalid:border-loss",
        "disabled:opacity-50",
        className,
      )}
      {...props}
    />
  )
}

export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn("mb-2 block text-sm font-medium text-muted", className)} {...props} />
}

export function FieldMessage({
  className,
  tone = "muted",
  ...props
}: ComponentProps<"p"> & { tone?: "muted" | "error" | "success" }) {
  return (
    <p
      className={cn(
        "mt-2 text-sm",
        tone === "error" && "text-loss",
        tone === "success" && "text-win",
        tone === "muted" && "text-muted",
        className,
      )}
      {...props}
    />
  )
}
