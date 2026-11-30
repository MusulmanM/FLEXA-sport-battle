"use client"

import { Avatar, StatusDot } from "@flexa/ui"
import { useTranslations } from "next-intl"
import type { ReactNode } from "react"
import { countryFlag } from "@/components/country"
import { Link } from "@/i18n/navigation"
import type { PlayerCard } from "../queries"

export function PlayerRow({
  player,
  subtitle,
  actions,
}: {
  player: PlayerCard
  subtitle?: string
  actions?: ReactNode
}) {
  const t = useTranslations()
  const content = (
    <>
      <span className="relative">
        <Avatar
          src={player.avatarUrl}
          name={player.displayName}
          alt={t("a11y.avatarOf", { name: player.displayName })}
        />
        <StatusDot status={player.status} className="absolute end-0 bottom-0 ring-2 ring-surface" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 font-semibold">
          <span className="truncate">{player.displayName}</span>
          {player.countryCode ? <span aria-hidden>{countryFlag(player.countryCode)}</span> : null}
        </span>
        <span className="block truncate text-sm text-muted">
          {subtitle ??
            (player.username ? `@${player.username}` : t(`friends.status.${player.status}`))}
        </span>
      </span>
    </>
  )
  return (
    <li className="flex min-h-16 items-center gap-3 rounded-lg px-2 py-2">
      {player.username ? (
        <Link href={`/u/${player.username}`} className="flex min-w-0 flex-1 items-center gap-3">
          {content}
        </Link>
      ) : (
        <span className="flex min-w-0 flex-1 items-center gap-3">{content}</span>
      )}
      {actions ? <span className="flex shrink-0 items-center gap-2">{actions}</span> : null}
    </li>
  )
}
