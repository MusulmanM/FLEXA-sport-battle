import { expect, test } from "@playwright/test"

test.describe("locale negotiation", () => {
  test.use({ locale: "ru-RU" })

  test("root redirects to the browser language", async ({ page }) => {
    await page.goto("/")
    await expect(page).toHaveURL(/\/ru$/)
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Каждый повтор поднимает твой флаг",
    )
  })
})

test.describe("public pages", () => {
  for (const [locale, heading] of [
    ["uz", "Har bir takror bayrogʻingni koʻtaradi"],
    ["uz-Cyrl", "Ҳар бир такрор байроғингни кўтаради"],
    ["ru", "Каждый повтор поднимает твой флаг"],
    ["en", "Every rep moves your flag"],
  ] as const) {
    test(`landing renders in ${locale}`, async ({ page }) => {
      await page.goto(`/${locale}`)
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading)
      await expect(page.locator("html")).toHaveAttribute("lang", locale)
    })
  }

  test("language switcher changes the URL and the text", async ({ page }) => {
    await page.goto("/uz")
    await page.getByRole("combobox").selectOption("en")
    await expect(page).toHaveURL(/\/en$/)
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Every rep moves your flag")
  })

  test("sign-in CTA leads to the Telegram login page", async ({ page }) => {
    await page.goto("/en")
    await page.getByRole("link", { name: "Sign in with Telegram" }).click()
    await expect(page).toHaveURL(/\/en\/login$/)
    const button = page.getByRole("link", { name: "Continue with Telegram" })
    await expect(button).toHaveAttribute("href", /\/api\/auth\/telegram\/start\?locale=en/)
    await expect(page.getByRole("link", { name: "Continue with Google" })).toHaveAttribute(
      "href",
      /\/api\/auth\/google\/start\?locale=en/,
    )
  })

  test("login page shows a translated error", async ({ page }) => {
    await page.goto("/en/login?error=expired")
    await expect(
      page.getByRole("alert").filter({ hasText: "The sign-in link expired. Please try again." }),
    ).toBeVisible()
  })

  test("signed-in pages redirect to login", async ({ page }) => {
    for (const path of ["home", "friends", "profile", "settings", "onboarding"]) {
      await page.goto(`/uz/${path}`)
      await expect(page).toHaveURL(/\/uz\/login$/)
    }
  })

  test("living style page renders tokens and components", async ({ page }) => {
    await page.goto("/en/styleguide")
    await expect(page.getByRole("heading", { name: "Design system" })).toBeVisible()
    await expect(page.getByText("accent-2")).toBeVisible()
  })

  test("unknown pages and locales are 404", async ({ page }) => {
    const unknownPage = await page.goto("/uz/does-not-exist")
    expect(unknownPage?.status()).toBe(404)
    await expect(page.getByText("Sahifa topilmadi")).toBeVisible()
    const unknownLocale = await page.goto("/xx")
    expect(unknownLocale?.status()).toBe(404)
  })

  test("invalid invite links show a friendly message", async ({ page }) => {
    await page.goto("/en/add/NOT-A-CODE")
    await expect(page.getByText("This invite link is not valid.")).toBeVisible()
  })
})

test.describe("security and PWA", () => {
  test("pages send a nonce-based CSP and security headers", async ({ request }) => {
    const response = await request.get("/uz")
    const headers = response.headers()
    expect(headers["content-security-policy"]).toMatch(
      /script-src 'self' 'nonce-[^']+' 'strict-dynamic'/,
    )
    expect(headers["content-security-policy"]).not.toContain("unsafe-eval")
    expect(headers["cross-origin-opener-policy"]).toBe("same-origin-allow-popups")
    expect(headers["x-content-type-options"]).toBe("nosniff")
    expect(headers["x-powered-by"]).toBeUndefined()
  })

  test("each request gets a fresh nonce", async ({ request }) => {
    const nonce = async () =>
      (await request.get("/uz")).headers()["content-security-policy"]?.match(/'nonce-([^']+)'/)?.[1]
    expect(await nonce()).not.toBe(await nonce())
  })

  test("web app manifest and icons are served", async ({ request }) => {
    const manifest = await (await request.get("/manifest.webmanifest")).json()
    expect(manifest).toMatchObject({ name: "FLEXA", display: "standalone", start_url: "/" })
    for (const icon of manifest.icons as { src: string }[]) {
      const response = await request.get(icon.src)
      expect(response.status(), icon.src).toBe(200)
      expect(response.headers()["content-type"]).toBe("image/png")
    }
  })

  test("service worker and offline page are available", async ({ request }) => {
    expect((await request.get("/sw.js")).status()).toBe(200)
    expect((await request.get("/ru/offline")).status()).toBe(200)
  })

  test("Telegram auth endpoints fail safely without configuration", async ({ request }) => {
    const start = await request.get("/api/auth/telegram/start?locale=en", { maxRedirects: 0 })
    expect(start.status()).toBe(307)
    expect(start.headers()["location"]).toContain("/en/login?error=unavailable")
  })

  test("no horizontal scroll on a phone", async ({ page }) => {
    for (const path of ["/uz", "/uz/login", "/en/styleguide"]) {
      await page.goto(path)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      expect(overflow, path).toBeLessThanOrEqual(0)
    }
  })
})
