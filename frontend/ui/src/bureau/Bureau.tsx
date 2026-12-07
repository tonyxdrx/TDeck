import { bureauDesks } from "@novadeck/core/bureau"
import { bureauPlan } from "@novadeck/core/bureau-plan"
import type { InboxRow } from "@novadeck/core/inbox"
import type { TerminalRoster, WorkspaceTarget } from "@novadeck/core/types"
import { X } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"

import type { BureauSpeed } from "./bureau-settings"
import { bureauData } from "./iso/bureau-data"
import { BureauSvg, type BureauZoomHandle } from "./iso/BureauSvg"
import { PolePanel } from "./iso/PolePanel"
import { roomFrames } from "./iso/scene-qg"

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
  const zoomRef = useRef<BureauZoomHandle>(null)
  const [selectedRoom, setSelectedRoom] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return undefined
    const onVisibility = (): void => setPaused(document.hidden)
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        if (selectedRoom) setSelectedRoom(null)
        else onClose()
      }
    }
    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [open, onClose, selectedRoom])

  // Read when the Bureau opens: its parent mounts it anew at each opening.
  const [now] = useState(() => Date.now())
  const desks = useMemo(
    () => (open ? bureauDesks(roster, target, rows, now) : []),
    [open, roster, target, rows, now],
  )

  const sceneData = useMemo(() => bureauData(desks, bureauPlan(desks)), [desks])
  const [stateTimes, setStateTimes] = useState(
    () => new Map(sceneData.agents.map((a) => [a.id, { state: a.state, since: Date.now() }])),
  )
  useEffect(() => {
    const timer = window.setTimeout(
      () =>
        setStateTimes((previous) => {
          const time = Date.now()
          return new Map(
            sceneData.agents.map((a) => {
              const old = previous.get(a.id)
              return [a.id, old?.state === a.state ? old : { state: a.state, since: time }]
            }),
          )
        }),
      0,
    )
    return () => window.clearTimeout(timer)
  }, [sceneData.agents])
  const room = roomFrames(sceneData.opts).find((candidate) => candidate.id === selectedRoom)
  const roomAgents = useMemo(
    () =>
      sceneData.agents.filter(
        (agent) => sceneData.opts.walkAgents?.[agent.id]?.pool === selectedRoom,
      ),
    [sceneData, selectedRoom],
  )

  if (!open) return null

  return (
    <div
      className="bureau-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Bureau des agents"
      data-speed={speed}
      data-paused={paused}
    >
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
              onClick={() => zoomRef.current?.scale(1 / 1.25)}
            >
              −
            </button>
            <button
              type="button"
              className="button"
              aria-label="Ajuster le zoom"
              onClick={() => zoomRef.current?.reset()}
            >
              Ajuster
            </button>
            <button
              type="button"
              className="button"
              aria-label="Agrandir le zoom"
              onClick={() => zoomRef.current?.scale(1.25)}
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

      <div className="bureau-viewport" style={{ display: "flex" }}>
        <BureauSvg
          dark={document.documentElement.dataset.scheme === "dark"}
          data={sceneData.agents}
          opts={sceneData.opts}
          selectedRoom={selectedRoom}
          onSelectRoom={setSelectedRoom}
          onSelectTerminal={onSelectTerminal}
          stateTimes={stateTimes}
          zoomRef={zoomRef}
        />
        {room && (
          <PolePanel
            room={room}
            agents={roomAgents}
            stateTimes={stateTimes}
            dark={document.documentElement.dataset.scheme === "dark"}
            onSelect={onSelectTerminal}
            onBack={() => setSelectedRoom(null)}
          />
        )}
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
