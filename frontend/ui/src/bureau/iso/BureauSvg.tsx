import { useMemo } from "react"

import type { QgOptions } from "./bureau-data"
import { agent } from "./creatures"
import { DECOR, FONT_FAMILY, PAGE_BG } from "./palette"
import { type AgentRenderer, buildQG, DEMO_QG, type QgAgent } from "./scene-qg"

import "./bureau-anim.css"

const renderLiveAgent: AgentRenderer = (s, a, dark) => {
  agent(s, a.x, a.y, a.name, a.model, a.state, {
    id: a.id,
    seat: a.state === "fini" ? false : a.seat,
    pose: a.state === "attend" ? "tilt" : a.state === "bloque" ? "headhand" : a.pose,
    dark,
    task: a.task,
    ldy: a.ldy,
  })
}

export type BureauSvgProps = {
  dark?: boolean
  data?: readonly QgAgent[]
  renderAgent?: AgentRenderer
  opts?: QgOptions
}

export const BureauSvg = ({ dark = false, data = DEMO_QG, renderAgent, opts }: BureauSvgProps) => {
  const scene = useMemo(
    () => buildQG(dark, data, renderAgent ?? (opts ? renderLiveAgent : undefined), opts),
    [dark, data, renderAgent, opts],
  )
  const extra = opts?.extraCols
  const width =
    (extra ? (extra.rech + extra.page + extra.oll) * 2.6 : 0) +
    (opts?.extraRooms ?? []).reduce((sum, room) => sum + 10.2 + room.extraCols * 2.6, 0)
  const bounds = opts?.labelBounds
  const minX = Math.min(0, bounds?.[0] ?? 0)
  const minY = Math.min(0, bounds?.[1] ?? 0)
  const maxX = Math.max(1280 + width * 24, bounds?.[2] ?? 0)
  const maxY = Math.max(700 + width * 12, bounds?.[3] ?? 0)

  return (
    <svg
      viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`}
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
