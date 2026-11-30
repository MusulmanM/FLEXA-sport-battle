"use client"

import { FITNESS_LEVELS, GOALS, type FitnessLevel, type Goal } from "@flexa/core"
import { ChoiceGroup, FieldMessage, Input, Label } from "@flexa/ui"
import { Dumbbell, Heart, Timer, TrendingDown } from "lucide-react"
import { useTranslations } from "next-intl"
import { useId } from "react"

const GOAL_ICONS = {
  lose_fat: <TrendingDown />,
  get_stronger: <Dumbbell />,
  endurance: <Timer />,
  stay_healthy: <Heart />,
} satisfies Record<Goal, React.ReactNode>

export interface GoalLevelValue {
  goal: Goal | null
  fitnessLevel: FitnessLevel | null
  birthYear: string
}

export function GoalLevelFields({
  value,
  onChange,
  birthYearError,
}: {
  value: GoalLevelValue
  onChange: (value: GoalLevelValue) => void
  birthYearError?: string | null
}) {
  const t = useTranslations()
  const yearId = useId()
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">{t("onboarding.goalTitle")}</h3>
        <ChoiceGroup
          label={t("onboarding.goalTitle")}
          columns={2}
          value={value.goal}
          onValueChange={(goal) => onChange({ ...value, goal })}
          choices={GOALS.map((goal) => ({
            value: goal,
            label: t(`goals.${goal}`),
            icon: GOAL_ICONS[goal],
          }))}
        />
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">{t("onboarding.levelTitle")}</h3>
        <ChoiceGroup
          label={t("onboarding.levelTitle")}
          value={value.fitnessLevel}
          onValueChange={(fitnessLevel) => onChange({ ...value, fitnessLevel })}
          choices={FITNESS_LEVELS.map((level) => ({ value: level, label: t(`levels.${level}`) }))}
        />
      </section>
      <div>
        <Label htmlFor={yearId}>
          {t("onboarding.birthYearLabel")} ·{" "}
          <span className="text-subtle">{t("common.optional")}</span>
        </Label>
        <Input
          id={yearId}
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={4}
          value={value.birthYear}
          onChange={(e) => onChange({ ...value, birthYear: e.target.value.replace(/\D/g, "") })}
          aria-invalid={!!birthYearError}
          aria-describedby={`${yearId}-msg`}
          className="tabular w-32"
        />
        <FieldMessage id={`${yearId}-msg`} tone={birthYearError ? "error" : "muted"}>
          {birthYearError
            ? t(`errors.${birthYearError}` as "errors.generic")
            : t("onboarding.birthYearHint")}
        </FieldMessage>
      </div>
    </div>
  )
}
