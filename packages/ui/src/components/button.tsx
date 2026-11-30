import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"
import type { ComponentProps } from "react"
import { cn } from "../lib/cn"

export const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap select-none",
    "transition-[background-color,transform,box-shadow,opacity] duration-(--duration-fast) ease-(--ease-snap)",
    "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary: "bg-accent text-on-accent hover:bg-accent-strong shadow-glow",
        secondary: "bg-surface-2 text-fg hover:bg-surface-3",
        outline: "border border-border bg-transparent text-fg hover:bg-surface-2",
        ghost: "bg-transparent text-fg hover:bg-surface-2",
        danger: "bg-loss text-white hover:bg-loss/90",
        telegram: "bg-telegram text-white hover:bg-telegram/90",
      },
      size: {
        sm: "h-9 px-3 text-sm",
        md: "h-11 px-5 text-base",
        lg: "h-14 px-6 text-lg",
        icon: "size-11",
      },
      block: {
        true: "w-full",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
)

export type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    /** Render the child element (e.g. a Link) with button styles. */
    asChild?: boolean
  }

export function Button({ className, variant, size, block, asChild, ...props }: ButtonProps) {
  const Component = asChild ? Slot.Root : "button"
  return (
    <Component className={cn(buttonVariants({ variant, size, block }), className)} {...props} />
  )
}
