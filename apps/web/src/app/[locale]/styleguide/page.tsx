import {
  Avatar,
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Label,
  Progress,
  Skeleton,
  StatusDot,
} from "@flexa/ui"
import { Trophy, Zap } from "lucide-react"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { BoltMark, Wordmark } from "@/components/brand"
import { PageBody, PageHeader } from "@/components/page-header"
import { localeFrom } from "@/i18n/params"

const COLORS = [
  "bg",
  "surface",
  "surface-2",
  "surface-3",
  "border",
  "fg",
  "muted",
  "subtle",
  "accent",
  "accent-2",
  "win",
  "loss",
  "warn",
  "telegram",
] as const

/** Living style page (spec §6): every token and core component in one place. */
export default async function StyleguidePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  setRequestLocale(locale)
  const t = await getTranslations()

  return (
    <>
      <PageHeader title={t("styleguide.title")} />
      <PageBody>
        <Card className="flex items-center justify-between">
          <Wordmark className="text-3xl" />
          <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-on-accent">
            <BoltMark className="size-9" />
          </span>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("styleguide.colors")}</CardTitle>
          </CardHeader>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {COLORS.map((color) => (
              <li key={color} className="flex flex-col gap-1">
                <span
                  className="h-12 rounded-lg border border-border"
                  style={{ backgroundColor: `var(--color-${color})` }}
                />
                <code className="text-xs text-muted">{color}</code>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("styleguide.typography")}</CardTitle>
          </CardHeader>
          <p className="tabular font-display text-7xl leading-none font-bold">128</p>
          <p className="font-display text-4xl font-bold tracking-wide uppercase">
            {t("common.tagline")}
          </p>
          <p className="mt-2">{t("styleguide.sample")}</p>
          <p className="text-sm text-muted">{t("landing.heroSubtitle")}</p>
        </Card>

        <Card className="flex flex-col gap-4">
          <CardHeader>
            <CardTitle>{t("styleguide.components")}</CardTitle>
          </CardHeader>
          <div className="flex flex-wrap gap-2">
            <Button>
              <Zap aria-hidden />
              {t("nav.start")}
            </Button>
            <Button variant="secondary">{t("common.cancel")}</Button>
            <Button variant="outline">{t("common.edit")}</Button>
            <Button variant="ghost">{t("common.skip")}</Button>
            <Button variant="danger">{t("common.remove")}</Button>
            <Button variant="telegram">{t("auth.telegramButton")}</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{t("common.comingSoon")}</Badge>
            <Badge tone="accent">{t("start.available")}</Badge>
            <Badge tone="cyan">{t("friends.status.in_match")}</Badge>
            <Badge tone="win">{t("friends.status.online")}</Badge>
            <Badge tone="loss">{t("friends.status.offline")}</Badge>
            <Badge tone="warn">{t("friends.status.training")}</Badge>
          </div>
          <div className="flex items-center gap-3">
            <Avatar
              name="Aziz Karimov"
              alt={t("a11y.avatarOf", { name: "Aziz Karimov" })}
              size="sm"
            />
            <Avatar name="Bek" alt={t("a11y.avatarOf", { name: "Bek" })} />
            <Avatar name="Dilnoza" alt={t("a11y.avatarOf", { name: "Dilnoza" })} size="lg" />
            <StatusDot status="online" />
            <StatusDot status="training" />
            <StatusDot status="in_match" />
            <StatusDot status="offline" />
          </div>
          <div>
            <Label htmlFor="sg-input">{t("onboarding.nicknameLabel")}</Label>
            <Input id="sg-input" placeholder={t("friends.usernamePlaceholder")} />
          </div>
          <Progress value={3} max={6} label={t("onboarding.progress", { current: 3, total: 6 })} />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-12" />
            <Skeleton className="h-12 w-2/3" />
          </div>
          <CardDescription>{t("common.comingSoonBody")}</CardDescription>
          <EmptyState icon={<Trophy />} title={t("common.comingSoon")} body={t("ranks.body")} />
        </Card>
      </PageBody>
    </>
  )
}
