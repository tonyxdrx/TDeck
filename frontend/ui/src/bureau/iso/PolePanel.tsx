import { useEffect, useState } from "react"

import { agent } from "./creatures"
import { createIso } from "./iso"
import { LABEL, STATE } from "./palette"
import type { QgAgent } from "./scene-qg"
import type { RoomFrame } from "./zoom"

export const PolePanel = ({
  room,
  agents,
  stateTimes,
  dark,
  onSelect,
  onBack,
}: {
  room: RoomFrame
  agents: readonly QgAgent[]
  stateTimes: ReadonlyMap<string, { state: string; since: number }>
  dark: boolean
  onSelect: (id: string) => void
  onBack: () => void
}) => {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000)
    return () => window.clearInterval(timer)
  }, [])
  const colors = dark ? LABEL.dark : LABEL.light
  return (
    <aside
      role="region"
      aria-label={room.name}
      style={{
        width: 320,
        maxWidth: "40%",
        flexShrink: 0,
        overflowY: "auto",
        background: colors.bg,
        color: colors.fg,
        padding: 16,
      }}
    >
      <button type="button" className="button" onClick={onBack}>
        ← Tout le QG
      </button>
      <h3 style={{ color: room.color }}>{room.name}</h3>
      {agents.map((a) => {
        const entry = stateTimes.get(a.id) ?? { since: now }
        const iso = createIso()
        agent(iso, 0, 0, a.name, a.model, a.state, { dark })
        const [x, y] = iso.P(0, 0)
        return (
          <button
            key={a.id}
            type="button"
            onClick={() => onSelect(a.id)}
            style={{
              display: "flex",
              width: "100%",
              alignItems: "center",
              gap: 8,
              padding: 8,
              textAlign: "left",
              color: colors.fg,
              background: "transparent",
              border: 0,
              cursor: "pointer",
            }}
          >
            <svg width="32" height="32" viewBox={`${x - 24} ${y - 65} 48 65`} aria-hidden="true">
              {iso.items[0]?.svg}
            </svg>
            <span>
              <strong>{a.name}</strong>
              <br />
              <span style={{ color: STATE[a.state].color }}>● {STATE[a.state].label}</span>
              {a.task ? ` · ${a.task}` : ""}
              <br />
              <small>depuis {Math.max(0, Math.floor((now - entry.since) / 60000))} min</small>
            </span>
          </button>
        )
      })}
    </aside>
  )
}
