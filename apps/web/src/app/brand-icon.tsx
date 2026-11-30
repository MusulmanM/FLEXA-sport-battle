import { ImageResponse } from "next/og"

/** App icon = the volt bolt on the accent colour (logo direction 1). Rendered to PNG at build/request time. */
export function brandIcon(size: number, { maskable = false }: { maskable?: boolean } = {}) {
  // Maskable icons keep the mark inside the 80% safe zone.
  const mark = Math.round(size * (maskable ? 0.5 : 0.62))
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#c6ff3d",
        borderRadius: maskable ? 0 : Math.round(size * 0.22),
      }}
    >
      <svg width={mark} height={mark} viewBox="0 0 32 32">
        <path d="M19.5 2 6 18h8.2L11.5 30 26 13.2h-8.4L19.5 2Z" fill="#0b0f14" />
      </svg>
    </div>,
    { width: size, height: size },
  )
}
