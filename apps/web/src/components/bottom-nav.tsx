"use client"

import { EXERCISE_IDS, isExerciseAvailable, type ExerciseId } from "@flexa/core"
import { Badge, cn, Dialog, DialogTrigger, SheetContent } from "@flexa/ui"
import {
  Dumbbell,
  Footprints,
  Home,
  Map,
  PersonStanding,
  Trophy,
  User,
  Zap,
  type LucideIcon,
} from "lucide-react"
import { useTranslations } from "next-intl"
import { Link, usePathname } from "@/i18n/navigation"

const ITEMS = [
  { href: "/home", key: "home", icon: Home },
  { href: "/map", key: "map", icon: Map },
  { href: "/ranks", key: "ranks", icon: Trophy },
  { href: "/profile", key: "profile", icon: User },
] as const

const EXERCISE_ICONS: Record<ExerciseId, LucideIcon> = {
  push_up: Dumbbell,
  squat: PersonStanding,
  sit_up: Zap,
  pull_up: Dumbbell,
  run: Footprints,
}

/** Mobile bottom bar: Home · Map · [Start] · Ranks · Profile — all in the thumb zone. */
export function BottomNav() {
  const t = useTranslations("nav")
  const pathname = usePathname()

  const item = ({ href, key, icon: Icon }: (typeof ITEMS)[number]) => {
    const active = pathname === href || pathname.startsWith(`${href}/`)
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[0.7rem] font-semibold tracking-wide uppercase transition-colors",
          active ? "text-accent" : "text-subtle hover:text-fg",
        )}
      >
        <Icon aria-hidden className="size-6" />
        {t(key)}
      </Link>
    )
  }

  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg"
    >
      <div className="mx-auto flex max-w-lg items-end px-2">
        {item(ITEMS[0])}
        {item(ITEMS[1])}
        <div className="flex flex-1 justify-center">
          <StartButton label={t("start")} />
        </div>
        {item(ITEMS[2])}
        {item(ITEMS[3])}
      </div>
    </nav>
  )
}

function StartButton({ label }: { label: string }) {
  const t = useTranslations()
  return (
    <Dialog>
      <DialogTrigger
        className="-mt-6 mb-2 flex size-16 flex-col items-center justify-center rounded-full bg-accent text-on-accent shadow-glow transition-transform active:scale-95"
        aria-label={label}
      >
        <Zap aria-hidden className="size-7" fill="currentColor" />
        <span className="text-[0.6rem] font-bold tracking-wider uppercase">{label}</span>
      </DialogTrigger>
      <SheetContent title={t("start.title")} description={t("start.subtitle")}>
        <ul className="grid gap-2">
          {EXERCISE_IDS.map((id) => {
            const Icon = EXERCISE_ICONS[id]
            const available = isExerciseAvailable(id)
            return (
              <li
                key={id}
                className={cn(
                  "flex min-h-14 items-center gap-3 rounded-lg border border-border bg-surface-2 px-4",
                  !available && "opacity-70",
                )}
              >
                <Icon aria-hidden className="size-6 text-accent" />
                <span className="flex-1 font-semibold">{t(`exercises.${id}`)}</span>
                <Badge tone={available ? "accent" : "neutral"}>
                  {available ? t("start.available") : t("start.locked")}
                </Badge>
              </li>
            )
          })}
        </ul>
      </SheetContent>
    </Dialog>
  )
}
