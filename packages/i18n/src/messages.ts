import en from "../messages/en.json"
import ru from "../messages/ru.json"
import uzCyrl from "../messages/uz-Cyrl.json"
import uz from "../messages/uz.json"
import type { Locale } from "./config"

/** English is the reference shape: every locale must have exactly the same keys (tested). */
export type Messages = typeof en

export const messages: Readonly<Record<Locale, Messages>> = {
  uz,
  "uz-Cyrl": uzCyrl,
  ru,
  en,
}

export function getMessages(locale: Locale): Messages {
  return messages[locale]
}
