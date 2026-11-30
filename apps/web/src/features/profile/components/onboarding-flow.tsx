"use client"

import type { FitnessLevel, Goal } from "@flexa/core"
import { Button, Card, FieldMessage, Progress } from "@flexa/ui"
import { ArrowLeft, Camera, MapPin, PartyPopper } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { useTranslations } from "next-intl"
import { useState, useTransition } from "react"
import { LanguageSwitcher } from "@/components/language-switcher"
import { useRouter } from "@/i18n/navigation"
import {
  finishOnboarding,
  updateCity,
  updateCountry,
  updateGoalAndLevel,
  updateLocale,
  updateNickname,
} from "../actions"
import { CityPicker } from "./city-picker"
import { CountryPicker } from "./country-picker"
import { GoalLevelFields, type GoalLevelValue } from "./goal-level-fields"
import { NicknameField, type NicknameState } from "./nickname-field"

const STEPS = ["country", "city", "nickname", "goal", "permissions", "finish"] as const
type Step = (typeof STEPS)[number]

export interface OnboardingInitial {
  countryCode: string | null
  cityId: number | null
  username: string
  goal: Goal | null
  fitnessLevel: FitnessLevel | null
  birthYear: number | null
}

/** Under 60 seconds: everything except language and country can be skipped (spec §5.1). */
export function OnboardingFlow({ initial }: { initial: OnboardingInitial }) {
  const t = useTranslations()
  const router = useRouter()
  const [step, setStep] = useState<Step>("country")
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const [country, setCountry] = useState(initial.countryCode)
  const [cityId, setCityId] = useState(initial.cityId)
  const [nickname, setNickname] = useState<NicknameState>({
    value: initial.username,
    valid: !!initial.username,
  })
  const [goalLevel, setGoalLevel] = useState<GoalLevelValue>({
    goal: initial.goal,
    fitnessLevel: initial.fitnessLevel,
    birthYear: initial.birthYear ? String(initial.birthYear) : "",
  })

  const index = STEPS.indexOf(step)
  const go = (next: Step) => {
    setError(null)
    setStep(next)
  }
  const run = (action: () => Promise<{ ok: boolean; error?: string }>, next: Step) =>
    startTransition(async () => {
      const result = await action()
      if (result.ok) go(next)
      else setError(result.error ?? "generic")
    })

  const errorText = error ? t(`errors.${error}` as "errors.generic") : null

  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]"
    >
      <header className="flex items-center gap-3">
        {index > 0 && step !== "finish" ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("common.back")}
            onClick={() => go(STEPS[index - 1]!)}
          >
            <ArrowLeft className="rtl:rotate-180" />
          </Button>
        ) : null}
        <div className="flex-1">
          <Progress
            value={index + 1}
            max={STEPS.length}
            label={t("onboarding.progress", { current: index + 1, total: STEPS.length })}
          />
        </div>
        <LanguageSwitcher onChange={(locale) => void updateLocale(locale)} />
      </header>

      <AnimatePresence mode="wait">
        <motion.section
          key={step}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.2 }}
          className="flex flex-1 flex-col gap-5 pt-8"
          aria-live="polite"
        >
          {step === "country" ? (
            <>
              <StepTitle title={t("onboarding.countryTitle")} body={t("onboarding.countryBody")} />
              <CountryPicker
                value={country}
                disabled={pending}
                onSelect={(code) => {
                  setCountry(code)
                  if (code !== initial.countryCode) setCityId(null)
                  run(() => updateCountry(code), "city")
                }}
              />
            </>
          ) : null}

          {step === "city" && country ? (
            <>
              <StepTitle title={t("onboarding.cityTitle")} body={t("onboarding.cityBody")} />
              <CityPicker
                countryCode={country}
                value={cityId}
                disabled={pending}
                onSelect={(city) => {
                  setCityId(city.id)
                  run(() => updateCity(city.id), "nickname")
                }}
              />
              <Footer>
                <Button variant="ghost" block onClick={() => go("nickname")}>
                  {t("common.skip")}
                </Button>
              </Footer>
            </>
          ) : null}

          {step === "nickname" ? (
            <>
              <StepTitle
                title={t("onboarding.nicknameTitle")}
                body={t("onboarding.nicknameBody")}
              />
              <NicknameField
                initial={initial.username}
                onChange={setNickname}
                serverError={error}
              />
              <Footer>
                <Button
                  block
                  size="lg"
                  disabled={!nickname.valid || pending}
                  onClick={() => run(() => updateNickname(nickname.value), "goal")}
                >
                  {pending ? t("common.saving") : t("common.continue")}
                </Button>
                <Button variant="ghost" block onClick={() => go("goal")}>
                  {t("common.skip")}
                </Button>
              </Footer>
            </>
          ) : null}

          {step === "goal" ? (
            <>
              <StepTitle title={t("onboarding.goalTitle")} />
              <GoalLevelFields value={goalLevel} onChange={setGoalLevel} birthYearError={error} />
              <Footer>
                <Button
                  block
                  size="lg"
                  disabled={pending}
                  onClick={() =>
                    run(
                      () =>
                        updateGoalAndLevel({
                          goal: goalLevel.goal,
                          fitnessLevel: goalLevel.fitnessLevel,
                          birthYear: goalLevel.birthYear ? Number(goalLevel.birthYear) : null,
                        }),
                      "permissions",
                    )
                  }
                >
                  {pending ? t("common.saving") : t("common.continue")}
                </Button>
                <Button variant="ghost" block onClick={() => go("permissions")}>
                  {t("common.skip")}
                </Button>
              </Footer>
            </>
          ) : null}

          {step === "permissions" ? (
            <>
              <StepTitle title={t("onboarding.permissionsTitle")} />
              <Card className="flex items-start gap-3">
                <Camera aria-hidden className="mt-0.5 size-6 shrink-0 text-accent" />
                <div>
                  <h3 className="font-semibold">{t("onboarding.permissionsCameraTitle")}</h3>
                  <p className="text-sm text-muted">{t("onboarding.permissionsCameraBody")}</p>
                </div>
              </Card>
              <Card className="flex items-start gap-3">
                <MapPin aria-hidden className="mt-0.5 size-6 shrink-0 text-accent-2" />
                <div>
                  <h3 className="font-semibold">{t("onboarding.permissionsLocationTitle")}</h3>
                  <p className="text-sm text-muted">{t("onboarding.permissionsLocationBody")}</p>
                </div>
              </Card>
              <p className="text-sm text-subtle">{t("onboarding.permissionsNote")}</p>
              <Footer>
                <Button
                  block
                  size="lg"
                  disabled={pending}
                  onClick={() => run(finishOnboarding, "finish")}
                >
                  {t("common.continue")}
                </Button>
              </Footer>
            </>
          ) : null}

          {step === "finish" ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
              <motion.span
                initial={{ scale: 0.6, rotate: -12 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 14 }}
                className="flex size-24 items-center justify-center rounded-full bg-accent text-on-accent shadow-glow"
              >
                <PartyPopper aria-hidden className="size-12" />
              </motion.span>
              <h2 className="font-display text-4xl font-bold tracking-wide uppercase">
                {t("onboarding.finishTitle")}
              </h2>
              <p className="text-muted">{t("onboarding.finishBody")}</p>
              <Button block size="lg" className="mt-4" onClick={() => router.replace("/home")}>
                {t("onboarding.finish")}
              </Button>
            </div>
          ) : null}

          {errorText && step !== "nickname" && step !== "goal" ? (
            <FieldMessage tone="error" role="alert">
              {errorText}
            </FieldMessage>
          ) : null}
        </motion.section>
      </AnimatePresence>
    </main>
  )
}

function StepTitle({ title, body }: { title: string; body?: string }) {
  return (
    <div>
      <h1 className="font-display text-4xl font-bold tracking-wide uppercase">{title}</h1>
      {body ? <p className="mt-2 text-muted">{body}</p> : null}
    </div>
  )
}

function Footer({ children }: { children: React.ReactNode }) {
  return <div className="mt-auto flex flex-col gap-2 pt-4">{children}</div>
}
