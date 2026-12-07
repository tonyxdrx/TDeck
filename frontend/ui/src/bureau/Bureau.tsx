import { bureauDesks } from "@novadeck/core/bureau"
import { bureauPlan } from "@novadeck/core/bureau-plan"
import type { InboxRow } from "@novadeck/core/inbox"
import type { TerminalRoster, WorkspaceTarget } from "@novadeck/core/types"
import { X } from "lucide-react"
import { useEffect, useMemo, useState } from "react"

import type { BureauSpeed } from "./bureau-settings"
import { bureauData } from "./iso/bureau-data"
import { BureauSvg } from "./iso/BureauSvg"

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
  onClose,
}: BureauProps): React.JSX.Element | null => {
  const [paused, setPaused] = useState(() =>
    typeof document !== "undefined" ? document.hidden : false,
  )
  const [, setZoom] = useState(1)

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

  const sceneData = useMemo(() => bureauData(desks, bureauPlan(desks)), [desks])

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

      <div className="bureau-viewport">
        <BureauSvg
          dark={document.documentElement.dataset.scheme === "dark"}
          data={sceneData.agents}
          opts={sceneData.opts}
        />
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
