"use client"

import type { UnitSystem } from "@flexa/core"
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  ChoiceGroup,
  Dialog,
  DialogTrigger,
  FieldMessage,
  Input,
  SheetContent,
  Switch,
} from "@flexa/ui"
import { Download, LogOut, ShieldCheck, Trash2 } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import { useId, useState, useTransition } from "react"
import { LanguageSwitcher } from "@/components/language-switcher"
import { updateLocale, updateNotifications, updateUnits } from "../actions"

export function SettingsView({
  units: initialUnits,
  notifications: initialNotifications,
  version,
}: {
  units: UnitSystem
  notifications: boolean
  version: string
}) {
  const t = useTranslations()
  const locale = useLocale()
  const notificationsId = useId()
  const [units, setUnits] = useState(initialUnits)
  const [notifications, setNotifications] = useState(initialNotifications)
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const run = (action: () => Promise<{ ok: boolean; error?: string }>, rollback: () => void) =>
    startTransition(async () => {
      setError(null)
      const result = await action()
      if (!result.ok) {
        rollback()
        setError(result.error ?? "generic")
      }
    })

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex items-center justify-between gap-3">
        <CardTitle>{t("settings.language")}</CardTitle>
        <LanguageSwitcher onChange={(next) => void updateLocale(next)} />
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.units")}</CardTitle>
        </CardHeader>
        <ChoiceGroup
          label={t("settings.units")}
          value={units}
          onValueChange={(next) => {
            const previous = units
            setUnits(next)
            run(
              () => updateUnits(next),
              () => setUnits(previous),
            )
          }}
          choices={[
            { value: "metric", label: t("settings.unitsMetric") },
            { value: "imperial", label: t("settings.unitsImperial") },
          ]}
        />
      </Card>

      <Card className="flex items-center justify-between gap-4">
        <label htmlFor={notificationsId} className="flex-1">
          <span className="block font-semibold">{t("settings.notifications")}</span>
          <span className="block text-sm text-muted">{t("settings.notificationsBody")}</span>
        </label>
        <Switch
          id={notificationsId}
          checked={notifications}
          disabled={pending}
          onCheckedChange={(next) => {
            setNotifications(next)
            run(
              () => updateNotifications(next),
              () => setNotifications(!next),
            )
          }}
        />
      </Card>

      <Card className="flex items-start gap-3">
        <ShieldCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-accent" />
        <div>
          <h2 className="font-semibold">{t("settings.privacy")}</h2>
          <p className="text-sm text-muted">{t("settings.privacyBody")}</p>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.dataExport")}</CardTitle>
        </CardHeader>
        <CardDescription>{t("settings.dataExportBody")}</CardDescription>
        <Button asChild variant="secondary" className="mt-3">
          <a href="/api/account/export" download>
            <Download aria-hidden />
            {t("settings.dataExport")}
          </a>
        </Button>
      </Card>

      <form action="/api/auth/logout" method="post">
        <input type="hidden" name="locale" value={locale} />
        <Button type="submit" variant="outline" block>
          <LogOut aria-hidden />
          {t("settings.logout")}
        </Button>
      </form>

      <DeleteAccount />

      {error ? (
        <FieldMessage tone="error" role="alert">
          {t(`errors.${error}` as "errors.generic")}
        </FieldMessage>
      ) : null}

      <p className="text-center text-xs text-subtle">{t("settings.version", { version })}</p>
    </div>
  )
}

function DeleteAccount() {
  const t = useTranslations()
  const locale = useLocale()
  const inputId = useId()
  const word = t("settings.deleteConfirmWord")
  const [typed, setTyped] = useState("")
  const [pending, startTransition] = useTransition()
  const [failed, setFailed] = useState(false)

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" className="text-loss hover:bg-loss/10">
          <Trash2 aria-hidden />
          {t("settings.deleteAccount")}
        </Button>
      </DialogTrigger>
      <SheetContent
        title={t("settings.deleteAccount")}
        description={t("settings.deleteAccountBody")}
      >
        <label htmlFor={inputId} className="mb-2 block text-sm text-muted">
          {t("settings.deleteConfirmLabel", { word })}
        </label>
        <Input
          id={inputId}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
        />
        {failed ? (
          <FieldMessage tone="error" role="alert">
            {t("errors.generic")}
          </FieldMessage>
        ) : null}
        <Button
          variant="danger"
          block
          className="mt-4"
          disabled={
            typed.trim().toLocaleUpperCase(locale) !== word.toLocaleUpperCase(locale) || pending
          }
          onClick={() =>
            startTransition(async () => {
              const response = await fetch("/api/account/delete", { method: "POST" })
              if (response.ok) window.location.replace(`/${locale}`)
              else setFailed(true)
            })
          }
        >
          {t("settings.deleteConfirm")}
        </Button>
      </SheetContent>
    </Dialog>
  )
}
