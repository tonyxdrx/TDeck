import { useMemo } from "react"

import type { QgOptions } from "./bureau-data"
import { DECOR, FONT_FAMILY, PAGE_BG } from "./palette"
import { type AgentRenderer, buildQG, DEMO_QG, type QgAgent } from "./scene-qg"

export type BureauSvgProps = {
  dark?: boolean
  data?: readonly QgAgent[]
  renderAgent?: AgentRenderer
  opts?: QgOptions
}

export const BureauSvg = ({ dark = false, data = DEMO_QG, renderAgent, opts }: BureauSvgProps) => {
  const scene = useMemo(
    () => buildQG(dark, data, renderAgent, opts),
    [dark, data, renderAgent, opts],
  )

  return (
    <svg
      viewBox="0 0 1280 700"
      width="100%"
      height="100%"
      fontFamily={FONT_FAMILY}
      style={{ background: dark ? PAGE_BG.dark : PAGE_BG.light }}
      role="img"
      aria-label={`QG en L avec couloirs entre les bureaux et jardin, thème ${dark ? "sombre" : "clair"}`}
    >
      <defs>
        <radialGradient id="glow">
          <stop offset="0" stopColor={DECOR.frameGold} stopOpacity="0.55" />
          <stop offset="1" stopColor={DECOR.frameGold} stopOpacity="0" />
        </radialGradient>
      </defs>
      {scene.render()}
    </svg>
  )
}
