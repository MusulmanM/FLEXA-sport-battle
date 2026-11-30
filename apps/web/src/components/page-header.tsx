import type { ReactNode } from "react"

export function PageHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-bg/85 backdrop-blur-lg">
      <div className="mx-auto flex min-h-14 max-w-lg items-center justify-between gap-3 px-4 pt-[env(safe-area-inset-top)]">
        <h1 className="font-display text-2xl font-bold tracking-wide uppercase">{title}</h1>
        {action}
      </div>
    </header>
  )
}

export function PageBody({ children }: { children: ReactNode }) {
  return (
    <main id="main" className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-4">
      {children}
    </main>
  )
}
