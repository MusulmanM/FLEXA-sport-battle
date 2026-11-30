/** Server actions return stable codes; the UI translates them (errors.* / friends.*). */
export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? { data?: undefined } : { data: T }))
  | { ok: false; error: string }

export const ok = { ok: true } as const

export function fail(error: string): { ok: false; error: string } {
  return { ok: false, error }
}
