"use client"

import { NICKNAME_MAX, validateNickname } from "@flexa/core"
import { FieldMessage, Input, Label } from "@flexa/ui"
import { useTranslations } from "next-intl"
import { useEffect, useId, useState } from "react"
import { checkNickname } from "../actions"

export type NicknameState = { value: string; valid: boolean }

type RemoteCheck = { value: string; available: boolean | null; error: string | null }

/** Validates format instantly (shared rules from @flexa/core) and availability on the server. */
export function NicknameField({
  initial,
  onChange,
  serverError,
}: {
  initial: string
  onChange: (state: NicknameState) => void
  serverError?: string | null
}) {
  const t = useTranslations()
  const id = useId()
  const [value, setValue] = useState(initial)
  const [remote, setRemote] = useState<RemoteCheck | null>(null)

  // Derived during render: format errors need no effect.
  const local = value ? validateNickname(value) : null
  const localError = local && !local.ok ? `nickname.${local.error}` : null
  const normalized = local?.ok ? local.value : null
  const isInitial = normalized !== null && normalized === initial
  const check = remote && remote.value === normalized ? remote : null
  const available = isInitial ? true : (check?.available ?? null)
  const error = serverError ?? localError ?? check?.error ?? null
  const valid = normalized !== null && !localError && available === true

  // Availability is checked on the server, debounced.
  useEffect(() => {
    if (!normalized || isInitial) return
    let cancelled = false
    const timer = window.setTimeout(async () => {
      const result = await checkNickname(normalized)
      if (cancelled) return
      setRemote(
        result.ok
          ? {
              value: normalized,
              available: result.data.available,
              error: result.data.available ? null : "nickname.taken",
            }
          : { value: normalized, available: null, error: result.error },
      )
    }, 350)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [normalized, isInitial])

  // Tell the parent form whether it may submit.
  useEffect(() => {
    onChange({ value: normalized ?? value, valid })
    // onChange is intentionally excluded: callers pass inline callbacks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalized, value, valid])

  return (
    <div>
      <Label htmlFor={id}>{t("onboarding.nicknameLabel")}</Label>
      <div className="relative">
        <span
          aria-hidden
          className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-subtle"
        >
          @
        </span>
        <Input
          id={id}
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\s/g, ""))}
          maxLength={NICKNAME_MAX + 1}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={`${id}-msg`}
          className="ps-9"
        />
      </div>
      <FieldMessage id={`${id}-msg`} tone={error ? "error" : available ? "success" : "muted"}>
        {error
          ? t(`errors.${error}` as "errors.generic")
          : available
            ? t("onboarding.nicknameAvailable")
            : t("onboarding.nicknameBody")}
      </FieldMessage>
    </div>
  )
}
