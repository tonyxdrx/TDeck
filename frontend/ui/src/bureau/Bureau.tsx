import { bureauDesks, type BureauDesk, type BureauState } from "@novadeck/core/bureau"
import { bureauPlan, type CommonKind } from "@novadeck/core/bureau-plan"
import type { InboxRow } from "@novadeck/core/inbox"
import type { TerminalRoster, WorkspaceTarget } from "@novadeck/core/types"
import { X } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"

import type { BureauSpeed } from "./bureau-settings"
import { CommonRoomDecor, CorridorBench, DeskFurniture, PerimeterTree } from "./decor"
import { bureauMetrics, bureauScale, corridorLine, linkPath, slotCenter, slotRect } from "./iso"
import { AgentSprite } from "./sprites"

const stateMeta: Record<BureauState, { readonly label: string; readonly icon: string }> = {
  working: { label: "Travaille", icon: "⌨" },
  waiting: { label: "Attend l'utilisateur", icon: "!" },
  idle: { label: "Au repos", icon: "☕" },
  done: { label: "A fini", icon: "✓" },
  error: { label: "Bloqué / Erreur", icon: "×" },
}

const commonLabels: Record<CommonKind, string> = {
  salon: "Salon",
  cafe: "Coin café",
  reunion: "Salle de réunion",
}

const roleLabels: Record<BureauDesk["role"], string> = {
  chef: "Chef",
  "sous-chef": "Sous-chef",
  ouvrier: "Ouvrier",
  solo: "Solo",
}

const aiLabels: Readonly<Record<string, string>> = {
  claude: "Claude",
  codex: "Codex",
  agy: "Antigravity",
  deepseek: "DeepSeek",
  "ollama-kimi": "Kimi",
  "ollama-glm": "GLM",
}

export type BureauProps = {
  readonly open: boolean
  readonly speed: BureauSpeed
  readonly roster: TerminalRoster
  readonly target: WorkspaceTarget
  readonly rows: readonly InboxRow[]
  readonly onSelectTerminal: (terminalId: string) => void
  readonly onClose: () => void
}

export const Bureau = ({
  open,
  speed,
  roster,
  target,
  rows,
  onSelectTerminal,
  onClose,
}: BureauProps): React.JSX.Element | null => {
  const [paused, setPaused] = useState(() =>
    typeof document !== "undefined" ? document.hidden : false,
  )
  const viewport = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    const element = viewport.current
    if (!open || !element) return undefined
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight })
    measure()
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure)
      return () => window.removeEventListener("resize", measure)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const onVisibility = (): void => setPaused(document.hidden)
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [open, onClose])

  // Read when the Bureau opens: its parent mounts it anew at each opening.
  const [now] = useState(() => Date.now())
  const desks = useMemo(
    () => (open ? bureauDesks(roster, target, rows, now) : []),
    [open, roster, target, rows, now],
  )
  const plan = useMemo(() => bureauPlan(desks), [desks])

  if (!open) return null

  const metrics = bureauMetrics(plan.bounds)
  const scale =
    (size.width && size.height ? bureauScale(size.width, size.height, metrics) : 1) * zoom
  const deskById = new Map(desks.map((desk) => [desk.terminalId, desk]))
  const tintById = new Map(
    plan.rooms.flatMap((room) =>
      room.kind === "desk" ? [[room.terminalId, room.tint] as const] : [],
    ),
  )
  const slotById = new Map(
    plan.rooms.flatMap((room) =>
      room.kind === "desk" ? [[room.terminalId, room.slot] as const] : [],
    ),
  )

  return (
    <div
      className="bureau-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Bureau des agents"
      data-speed={speed}
      data-paused={paused}
      style={{ "--bureau-inverse-scale": 1 / Math.max(scale, 0.01) } as React.CSSProperties}
    >
      <div className="bureau-sky" aria-hidden="true">
        <div className="bureau-stars" />
        <svg className="bureau-cloud bureau-cloud-1" viewBox="0 0 28 11">
          <rect x="6" y="2" width="10" height="3" fill="var(--bureau-cloud)" />
          <rect x="3" y="4" width="20" height="4" fill="var(--bureau-cloud)" />
          <rect x="1" y="6" width="25" height="3" fill="var(--bureau-cloud)" />
          <rect x="2" y="9" width="23" height="2" fill="var(--bureau-cloud-shade)" />
        </svg>
        <svg className="bureau-cloud bureau-cloud-2" viewBox="0 0 28 11">
          <rect x="8" y="1" width="11" height="4" fill="var(--bureau-cloud)" />
          <rect x="4" y="4" width="19" height="4" fill="var(--bureau-cloud)" />
          <rect x="2" y="7" width="23" height="2" fill="var(--bureau-cloud)" />
          <rect x="3" y="9" width="21" height="2" fill="var(--bureau-cloud-shade)" />
        </svg>
        <svg className="bureau-cloud bureau-cloud-3" viewBox="0 0 28 11">
          <rect x="7" y="2" width="12" height="3" fill="var(--bureau-cloud)" />
          <rect x="3" y="5" width="21" height="3" fill="var(--bureau-cloud)" />
          <rect x="4" y="8" width="19" height="2" fill="var(--bureau-cloud-shade)" />
        </svg>
        <svg className="bureau-cloud bureau-cloud-4" viewBox="0 0 28 11">
          <rect x="6" y="2" width="14" height="3" fill="var(--bureau-cloud)" />
          <rect x="2" y="5" width="23" height="3" fill="var(--bureau-cloud)" />
          <rect x="3" y="8" width="21" height="2" fill="var(--bureau-cloud-shade)" />
        </svg>
      </div>

      <header className="bureau-header">
        <div className="bureau-cartouche">
          <h2 className="bureau-cartouche-title">
            MON <em>QG</em>
          </h2>
          <div className="bureau-cartouche-sub">• {desks.length} AGENTS •</div>
        </div>
        <div className="bureau-actions">
          <div className="bureau-zoom" role="group" aria-label="Zoom du Bureau">
            <button
              type="button"
              className="button"
              aria-label="Réduire le zoom"
              onClick={() => setZoom((value) => Math.max(0.5, value / 1.25))}
            >
              −
            </button>
            <button
              type="button"
              className="button"
              aria-label="Ajuster le zoom"
              onClick={() => setZoom(1)}
            >
              Ajuster
            </button>
            <button
              type="button"
              className="button"
              aria-label="Agrandir le zoom"
              onClick={() => setZoom((value) => Math.min(2.5, value * 1.25))}
            >
              +
            </button>
          </div>
          <button
            type="button"
            className="button"
            onClick={onClose}
            aria-label="Fermer le Bureau"
            data-bureau-close
          >
            <X size={16} />
            <span>Fermer (Échap)</span>
          </button>
        </div>
      </header>

      <div className="bureau-viewport" ref={viewport}>
        <div
          className="bureau-island"
          style={{
            width: metrics.width + 64,
            height: metrics.height + 64,
            transform: `translateY(32px) scale(${scale}) rotateX(58deg) rotateZ(-45deg)`,
          }}
        >
          <div className="bureau-cliff-south" aria-hidden="true" />
          <div className="bureau-cliff-east" aria-hidden="true" />

          <div className="bureau-tree" style={{ left: 4, top: "20%" }}>
            <PerimeterTree />
          </div>
          <div className="bureau-tree" style={{ left: 4, top: "65%" }}>
            <PerimeterTree />
          </div>
          <div className="bureau-tree" style={{ right: 4, top: "30%" }}>
            <PerimeterTree />
          </div>
          <div className="bureau-tree" style={{ left: "28%", bottom: 4 }}>
            <PerimeterTree />
          </div>
          <div className="bureau-tree" style={{ left: "72%", bottom: 4 }}>
            <PerimeterTree />
          </div>

          <div className="bureau-slab" style={{ width: metrics.width, height: metrics.height }}>
            <svg
              className="bureau-links-svg"
              viewBox={`0 0 ${metrics.width} ${metrics.height}`}
              aria-hidden="true"
            >
              {plan.corridors.map((corridor) => {
                const seg = corridorLine(corridor, plan.bounds, metrics)
                const corridorKey = `${corridor.from.x},${corridor.from.y}-${corridor.to.x},${corridor.to.y}`
                return (
                  <g key={`c-${corridorKey}`}>
                    <line
                      className="bureau-corridor-line"
                      x1={seg.x1}
                      y1={seg.y1}
                      x2={seg.x2}
                      y2={seg.y2}
                    />
                    <line
                      className="bureau-corridor-trim"
                      x1={seg.x1}
                      y1={seg.y1}
                      x2={seg.x2}
                      y2={seg.y2}
                    />
                  </g>
                )
              })}
              {plan.links.map((link) => {
                const from = slotById.get(link.lead)
                const to = slotById.get(link.worker)
                if (!from || !to) return null
                const d = linkPath(from, to, plan.bounds, metrics)
                return (
                  <g key={`${link.lead}-${link.worker}`} data-lead-tint={tintById.get(link.lead)}>
                    <path className="bureau-link-trench" d={d} />
                    <path className="bureau-link-beam" d={d} />
                  </g>
                )
              })}
            </svg>

            {plan.corridors.slice(0, 2).map((corridor) => {
              const corridorKey = `${corridor.from.x},${corridor.from.y}-${corridor.to.x},${corridor.to.y}`
              const mid = slotCenter(
                {
                  x: (corridor.from.x + corridor.to.x) / 2,
                  y: (corridor.from.y + corridor.to.y) / 2,
                },
                plan.bounds,
                metrics,
              )
              return (
                <div
                  key={`bench-${corridorKey}`}
                  className="bureau-corridor-bench"
                  style={{ left: mid.x, top: mid.y }}
                >
                  <CorridorBench />
                </div>
              )
            })}

            {plan.rooms.map((room) => {
              const rect = slotRect(room.slot, plan.bounds, metrics)
              if (room.kind !== "desk") {
                return (
                  <div
                    key={`common-${room.slot.x}-${room.slot.y}`}
                    className="bureau-common-room"
                    data-common={room.kind}
                    data-variant={Math.abs(room.slot.x / 2 + room.slot.y / 2) % 2}
                    style={{ left: rect.left, top: rect.top, width: rect.size, height: rect.size }}
                  >
                    <div className="bureau-billboard">
                      <div className="bureau-stage">
                        <div className="bureau-decor-layer">
                          <CommonRoomDecor kind={room.kind} />
                        </div>
                      </div>
                      <div className="bureau-label-pill">{commonLabels[room.kind]}</div>
                    </div>
                  </div>
                )
              }
              const desk = deskById.get(room.terminalId)
              if (!desk) return null
              const meta = stateMeta[desk.state]
              return (
                <button
                  key={desk.terminalId}
                  type="button"
                  className="bureau-room"
                  data-bureau-desk={desk.terminalId}
                  data-state={desk.state}
                  data-tint={room.tint}
                  aria-label={`${desk.handle} (${desk.ai}, ${roleLabels[desk.role]}) — ${meta.label} : ${desk.bubble}`}
                  title={desk.bubble}
                  style={{ left: rect.left, top: rect.top, width: rect.size, height: rect.size }}
                  onClick={() => onSelectTerminal(desk.terminalId)}
                >
                  <div className="bureau-billboard">
                    <div className="bureau-bubble" title={desk.bubble}>
                      {meta.icon} {desk.bubble}
                    </div>
                    <div className="bureau-stage">
                      <div className="bureau-decor-layer">
                        <DeskFurniture tint={room.tint} />
                      </div>
                      <AgentSprite ai={desk.ai} state={desk.state} />
                    </div>
                    <div className="bureau-label-pill">
                      {desk.handle}{" "}
                      <span className="bureau-ai-pill">{aiLabels[desk.ai] ?? desk.ai}</span>
                    </div>
                    {(desk.role === "chef" || desk.role === "sous-chef") && (
                      <div className="bureau-role-tag">{roleLabels[desk.role]}</div>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <footer className="bureau-footer">
        <div className="bureau-legend">
          <span>
            <strong>5 états :</strong>
          </span>
          <span>⌨ Travaille</span>
          <span>! Attend l'utilisateur</span>
          <span>☕ Repos</span>
          <span>✓ A fini</span>
          <span>× Bloqué / Erreur</span>
        </div>
        <span>Clique sur un personnage ou sa salle pour ouvrir son terminal.</span>
      </footer>
    </div>
  )
}
