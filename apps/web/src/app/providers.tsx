"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MotionConfig } from "motion/react"
import { useState, type ReactNode } from "react"
import { ServiceWorkerRegistration } from "@/components/service-worker"
import { TelegramMiniApp } from "@/components/telegram-mini-app"

export function Providers({ children, nonce }: { children: ReactNode; nonce?: string }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
        },
      }),
  )

  return (
    <QueryClientProvider client={queryClient}>
      {/* Respects the OS "reduce motion" setting everywhere. */}
      <MotionConfig reducedMotion="user" nonce={nonce}>
        <TelegramMiniApp />
        <ServiceWorkerRegistration />
        {children}
      </MotionConfig>
    </QueryClientProvider>
  )
}
