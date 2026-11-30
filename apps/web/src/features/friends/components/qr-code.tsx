"use client"

import { Skeleton } from "@flexa/ui"
import QRCode from "qrcode"
import { useEffect, useState } from "react"

/** QR rendered on the device as an SVG (no third-party QR service sees the link). */
export function QrCode({ value, label }: { value: string; label: string }) {
  const [svg, setSvg] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    QRCode.toString(value, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 1,
      color: { dark: "#0b0f14", light: "#f4f7fa" },
    }).then((markup) => {
      if (!cancelled) setSvg(markup)
    })
    return () => {
      cancelled = true
    }
  }, [value])

  if (!svg) return <Skeleton className="size-52" />
  return (
    <img
      src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`}
      alt={label}
      width={208}
      height={208}
      className="size-52 rounded-lg"
    />
  )
}
