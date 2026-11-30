"use client"

import { Button, FieldMessage } from "@flexa/ui"
import { UserPlus } from "lucide-react"
import { useState, useTransition } from "react"
import { sendFriendRequest, sendFriendRequestByCode } from "../actions"
import { useResultMessage } from "./friends-view"

export function AddFriendButton({
  label,
  target,
}: {
  label: string
  target: { code: string } | { userId: string }
}) {
  const resultMessage = useResultMessage()
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<{ text: string; tone: "success" | "error" } | null>(null)

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <Button
        size="lg"
        block
        disabled={pending || message?.tone === "success"}
        onClick={() =>
          startTransition(async () => {
            const result =
              "code" in target
                ? await sendFriendRequestByCode(target.code)
                : await sendFriendRequest(target.userId)
            setMessage(result.ok ? resultMessage(result.data.result) : resultMessage("error"))
          })
        }
      >
        <UserPlus aria-hidden />
        {label}
      </Button>
      {message ? (
        <FieldMessage tone={message.tone} role="status">
          {message.text}
        </FieldMessage>
      ) : null}
    </div>
  )
}
