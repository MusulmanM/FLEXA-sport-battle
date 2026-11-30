"use client"

import { RadioGroup } from "radix-ui"
import type { ReactNode } from "react"
import { cn } from "../lib/cn"

export interface Choice<T extends string> {
  value: T
  label: string
  description?: string
  icon?: ReactNode
}

/** Big tappable cards with radio semantics (goal, level, units …). */
export function ChoiceGroup<T extends string>({
  choices,
  value,
  onValueChange,
  label,
  columns = 1,
  className,
}: {
  choices: readonly Choice<T>[]
  value: T | null | undefined
  onValueChange: (value: T) => void
  /** Accessible name of the group (already translated). */
  label: string
  columns?: 1 | 2
  className?: string
}) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value ?? ""}
      onValueChange={(next) => onValueChange(next as T)}
      className={cn("grid gap-3", columns === 2 && "grid-cols-2", className)}
    >
      {choices.map((choice) => (
        <RadioGroup.Item
          key={choice.value}
          value={choice.value}
          className={cn(
            "flex min-h-14 items-center gap-3 rounded-lg border border-border bg-surface-2 px-4 py-3 text-start",
            "transition-colors duration-(--duration-fast)",
            "data-[state=checked]:border-accent data-[state=checked]:bg-accent/10",
          )}
        >
          {choice.icon ? <span className="text-accent [&_svg]:size-6">{choice.icon}</span> : null}
          <span className="flex-1">
            <span className="block font-semibold">{choice.label}</span>
            {choice.description ? (
              <span className="block text-sm text-muted">{choice.description}</span>
            ) : null}
          </span>
          <span
            aria-hidden
            className="flex size-5 items-center justify-center rounded-full border-2 border-subtle"
          >
            <RadioGroup.Indicator className="size-2.5 rounded-full bg-accent" />
          </span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}
