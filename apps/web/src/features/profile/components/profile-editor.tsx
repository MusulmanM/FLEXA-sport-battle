"use client"

import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  Dialog,
  DialogTrigger,
  FieldMessage,
  SheetContent,
} from "@flexa/ui"
import { ChevronRight } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import { useState, useTransition } from "react"
import { countryFlag, countryName } from "@/components/country"
import { useRouter } from "@/i18n/navigation"
import { updateCity, updateCountry, updateGoalAndLevel, updateNickname } from "../actions"
import { CityPicker } from "./city-picker"
import { CountryPicker } from "./country-picker"
import { GoalLevelFields, type GoalLevelValue } from "./goal-level-fields"
import { NicknameField, type NicknameState } from "./nickname-field"
import type { OnboardingInitial } from "./onboarding-flow"

export function ProfileEditor({
  initial,
  cityName,
}: {
  initial: OnboardingInitial
  cityName: string | null
}) {
  const t = useTranslations()
  const locale = useLocale()
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [saved, setSaved] = useState<string | null>(null)
  const [error, setError] = useState<{ field: string; code: string } | null>(null)

  const [country, setCountry] = useState(initial.countryCode)
  const [cityOpen, setCityOpen] = useState(false)
  const [city, setCity] = useState(cityName)
  const [countryOpen, setCountryOpen] = useState(false)
  const [nickname, setNickname] = useState<NicknameState>({
    value: initial.username,
    valid: !!initial.username,
  })
  const [goalLevel, setGoalLevel] = useState<GoalLevelValue>({
    goal: initial.goal,
    fitnessLevel: initial.fitnessLevel,
    birthYear: initial.birthYear ? String(initial.birthYear) : "",
  })

  const save = (
    field: string,
    action: () => Promise<{ ok: boolean; error?: string }>,
    after?: () => void,
  ) =>
    startTransition(async () => {
      setError(null)
      setSaved(null)
      const result = await action()
      if (!result.ok) {
        setError({ field, code: result.error ?? "generic" })
        return
      }
      setSaved(field)
      after?.()
      router.refresh()
    })

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{t("onboarding.nicknameTitle")}</CardTitle>
        </CardHeader>
        <NicknameField
          initial={initial.username}
          onChange={setNickname}
          serverError={error?.field === "nickname" ? error.code : null}
        />
        <Button
          className="mt-3"
          disabled={!nickname.valid || nickname.value === initial.username || pending}
          onClick={() => save("nickname", () => updateNickname(nickname.value))}
        >
          {saved === "nickname" ? t("common.saved") : t("common.save")}
        </Button>
      </Card>

      <Card className="flex flex-col gap-2 p-2">
        <Dialog open={countryOpen} onOpenChange={setCountryOpen}>
          <DialogTrigger asChild>
            <Row
              label={t("profile.country")}
              value={
                country
                  ? `${countryFlag(country)} ${countryName(country, locale)}`
                  : t("profile.noValue")
              }
            />
          </DialogTrigger>
          <SheetContent title={t("onboarding.countryTitle")}>
            <CountryPicker
              value={country}
              disabled={pending}
              onSelect={(code) =>
                save(
                  "country",
                  () => updateCountry(code),
                  () => {
                    setCountry(code)
                    setCity(null)
                    setCountryOpen(false)
                  },
                )
              }
            />
          </SheetContent>
        </Dialog>
        {country ? (
          <Dialog open={cityOpen} onOpenChange={setCityOpen}>
            <DialogTrigger asChild>
              <Row label={t("profile.city")} value={city ?? t("profile.noValue")} />
            </DialogTrigger>
            <SheetContent title={t("onboarding.cityTitle")}>
              <CityPicker
                countryCode={country}
                value={null}
                disabled={pending}
                onSelect={(picked) =>
                  save(
                    "city",
                    () => updateCity(picked.id),
                    () => {
                      setCity(picked.name)
                      setCityOpen(false)
                    },
                  )
                }
              />
            </SheetContent>
          </Dialog>
        ) : null}
      </Card>

      <Card>
        <GoalLevelFields
          value={goalLevel}
          onChange={setGoalLevel}
          birthYearError={error?.field === "goal" ? error.code : null}
        />
        <Button
          className="mt-4"
          block
          disabled={pending}
          onClick={() =>
            save("goal", () =>
              updateGoalAndLevel({
                goal: goalLevel.goal,
                fitnessLevel: goalLevel.fitnessLevel,
                birthYear: goalLevel.birthYear ? Number(goalLevel.birthYear) : null,
              }),
            )
          }
        >
          {saved === "goal" ? t("common.saved") : t("common.save")}
        </Button>
      </Card>

      {error && error.field !== "nickname" && error.field !== "goal" ? (
        <FieldMessage tone="error" role="alert">
          {t(`errors.${error.code}` as "errors.generic")}
        </FieldMessage>
      ) : null}
    </div>
  )
}

function Row({
  label,
  value,
  ...props
}: { label: string; value: string } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="flex min-h-14 w-full items-center gap-3 rounded-lg px-3 text-start transition-colors hover:bg-surface-2"
      {...props}
    >
      <span className="flex-1">
        <span className="block text-sm text-muted">{label}</span>
        <span className="block font-semibold">{value}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 text-subtle rtl:rotate-180" />
    </button>
  )
}
