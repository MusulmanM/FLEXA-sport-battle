"use client"

import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
  FieldMessage,
  Input,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@flexa/ui"
import { Check, Copy, Send, UserMinus, Users, X } from "lucide-react"
import { useTranslations } from "next-intl"
import { useState, useTransition } from "react"
import { useRouter } from "@/i18n/navigation"
import {
  cancelFriendRequest,
  removeFriend,
  respondToFriendRequest,
  sendFriendRequestByUsername,
} from "../actions"
import type { FriendEntry, RequestEntry } from "../queries"
import { PlayerRow } from "./player-row"
import { QrCode } from "./qr-code"

type Tab = "friends" | "requests" | "add"

/** Result codes from the database functions that have their own message. */
const RESULT_KEYS = new Set([
  "sent",
  "accepted",
  "already_friends",
  "already_requested",
  "not_found",
  "self",
  "blocked",
  "limit",
])

export function useResultMessage() {
  const t = useTranslations()
  return (code: string): { text: string; tone: "success" | "error" } => {
    const map: Record<string, { key: Parameters<typeof t>[0]; tone: "success" | "error" }> = {
      sent: { key: "friends.requestSent", tone: "success" },
      accepted: { key: "friends.requestAccepted", tone: "success" },
      already_friends: { key: "friends.alreadyFriends", tone: "success" },
      already_requested: { key: "friends.alreadyRequested", tone: "success" },
      not_found: { key: "friends.notFound", tone: "error" },
      self: { key: "friends.cannotAddSelf", tone: "error" },
      blocked: { key: "friends.blocked", tone: "error" },
      limit: { key: "friends.limitReached", tone: "error" },
    }
    const entry = RESULT_KEYS.has(code)
      ? map[code]!
      : { key: "errors.generic" as const, tone: "error" as const }
    return { text: t(entry.key), tone: entry.tone }
  }
}

export function FriendsView({
  initialTab,
  friends,
  incoming,
  outgoing,
  friendCode,
  inviteLinks,
}: {
  initialTab: Tab
  friends: FriendEntry[]
  incoming: RequestEntry[]
  outgoing: RequestEntry[]
  friendCode: string
  inviteLinks: { telegram: string; web: string }
}) {
  const t = useTranslations()
  const router = useRouter()
  const resultMessage = useResultMessage()
  const [tab, setTab] = useState<Tab>(initialTab)
  const [pending, startTransition] = useTransition()
  const [username, setUsername] = useState("")
  const [message, setMessage] = useState<{ text: string; tone: "success" | "error" } | null>(null)
  const [copied, setCopied] = useState(false)

  const act = (action: () => Promise<{ ok: boolean; data?: { result: string }; error?: string }>) =>
    startTransition(async () => {
      const result = await action()
      setMessage(
        result.ok && result.data ? resultMessage(result.data.result) : resultMessage("error"),
      )
      router.refresh()
    })

  const shareUrl = `https://t.me/share/url?${new URLSearchParams({
    url: inviteLinks.telegram,
    text: t("friends.shareText", { code: friendCode }),
  })}`

  return (
    <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
      <TabsList>
        <TabsTrigger value="friends">{t("friends.tabFriends")}</TabsTrigger>
        <TabsTrigger value="requests">
          {t("friends.tabRequests")}
          {incoming.length ? <Badge tone="accent">{incoming.length}</Badge> : null}
        </TabsTrigger>
        <TabsTrigger value="add">{t("friends.tabAdd")}</TabsTrigger>
      </TabsList>

      {message ? (
        <FieldMessage tone={message.tone} role="status" className="px-1">
          {message.text}
        </FieldMessage>
      ) : null}

      <TabsContent value="friends">
        {friends.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title={t("friends.title")}
            body={t("friends.empty")}
            action={
              <Button onClick={() => setTab("add")} size="sm">
                {t("home.friendsCta")}
              </Button>
            }
          />
        ) : (
          <ul className="flex flex-col">
            {friends.map((friend) => (
              <PlayerRow
                key={friend.id}
                player={friend}
                subtitle={`${t(`friends.status.${friend.status}`)} · ${t("friends.level", { level: friend.level })}`}
                actions={
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={pending}
                    aria-label={t("common.remove")}
                    onClick={() => {
                      if (
                        window.confirm(t("friends.removeConfirm", { name: friend.displayName }))
                      ) {
                        act(() => removeFriend(friend.id))
                      }
                    }}
                  >
                    <UserMinus />
                  </Button>
                }
              />
            ))}
          </ul>
        )}
      </TabsContent>

      <TabsContent value="requests" className="flex flex-col gap-4">
        {incoming.length === 0 && outgoing.length === 0 ? (
          <EmptyState
            icon={<Send />}
            title={t("friends.tabRequests")}
            body={t("friends.requestsEmpty")}
          />
        ) : null}
        {incoming.length ? (
          <section>
            <h2 className="px-2 pb-1 text-xs font-semibold tracking-wider text-subtle uppercase">
              {t("friends.incoming")}
            </h2>
            <ul>
              {incoming.map((request) => (
                <PlayerRow
                  key={request.id}
                  player={request.player}
                  actions={
                    <>
                      <Button
                        size="icon"
                        disabled={pending}
                        aria-label={t("common.accept")}
                        onClick={() => act(() => respondToFriendRequest(request.id, true))}
                      >
                        <Check />
                      </Button>
                      <Button
                        variant="secondary"
                        size="icon"
                        disabled={pending}
                        aria-label={t("common.decline")}
                        onClick={() => act(() => respondToFriendRequest(request.id, false))}
                      >
                        <X />
                      </Button>
                    </>
                  }
                />
              ))}
            </ul>
          </section>
        ) : null}
        {outgoing.length ? (
          <section>
            <h2 className="px-2 pb-1 text-xs font-semibold tracking-wider text-subtle uppercase">
              {t("friends.outgoing")}
            </h2>
            <ul>
              {outgoing.map((request) => (
                <PlayerRow
                  key={request.id}
                  player={request.player}
                  actions={
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={pending}
                      onClick={() => act(() => cancelFriendRequest(request.id))}
                    >
                      {t("common.cancel")}
                    </Button>
                  }
                />
              ))}
            </ul>
          </section>
        ) : null}
      </TabsContent>

      <TabsContent value="add" className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>{t("friends.addByUsername")}</CardTitle>
          </CardHeader>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (username.trim()) act(() => sendFriendRequestByUsername(username))
            }}
          >
            <label className="flex-1">
              <span className="sr-only">{t("friends.addByUsername")}</span>
              <Input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={t("friends.usernamePlaceholder")}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            </label>
            <Button type="submit" disabled={pending || !username.trim()} className="h-12">
              <Send aria-hidden />
              <span className="sr-only sm:not-sr-only">{t("friends.send")}</span>
            </Button>
          </form>
        </Card>

        <Card className="flex flex-col items-center gap-4 text-center">
          <CardTitle className="self-start">{t("friends.qrTitle")}</CardTitle>
          <QrCode value={inviteLinks.web} label={t("a11y.qrCode")} />
          <p className="text-sm text-muted">{t("friends.qrHint")}</p>
          <div className="flex w-full items-center justify-between gap-3 rounded-lg bg-surface-2 px-4 py-3">
            <span className="text-start">
              <span className="block text-xs text-subtle">{t("friends.myCode")}</span>
              <span className="tabular font-display text-2xl font-bold tracking-[0.2em]">
                {friendCode}
              </span>
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label={copied ? t("common.copied") : t("common.copy")}
              onClick={async () => {
                await navigator.clipboard.writeText(inviteLinks.web).catch(() => undefined)
                setCopied(true)
                window.setTimeout(() => setCopied(false), 2000)
              }}
            >
              {copied ? <Check /> : <Copy />}
            </Button>
          </div>
          <Button asChild variant="telegram" block>
            <a href={shareUrl} target="_blank" rel="noopener noreferrer">
              <Send aria-hidden />
              {t("friends.shareLink")}
            </a>
          </Button>
        </Card>
      </TabsContent>
    </Tabs>
  )
}
