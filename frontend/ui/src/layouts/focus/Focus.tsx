import { agentStats } from "@novadeck/core/agents/stats"
import type { TelemetryReader } from "@novadeck/core/agents/telemetry"
import type { Tile } from "@novadeck/core/types"
import { Shown, useShown } from "@novadeck/toolkit/shown"
import { useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from "react"

import { WorkspaceServicesContext } from "../../app/controller/context"
import { currentContext } from "../../app/selectors"
import type { TerminalLayoutControls } from "../../terminals/WindowShell"
import { backgroundPointerHandlers } from "../background"
import { useTerminalVisibility } from "../useTerminalVisibility"
import { keptTerminals } from "./kept"
import { agentKindOf, agentTitlePrefix, vignetteStatusOf } from "./vignettes"

// Focus offers its windows no layout controls; one object for all, so a window whose
// terminal didn't change skips rendering again.
const controls: TerminalLayoutControls = {}

const noopSubscribe = () => () => {}
const emptyUsage: ReturnType<TelemetryReader["entry"]> = {
  subscribe: noopSubscribe,
  getSnapshot: () => undefined,
}

const FocusTelemetry = ({ terminalId }: { readonly terminalId: string }): React.JSX.Element => {
  const services = useContext(WorkspaceServicesContext)
  const context = useSyncExternalStore(
    services ? services.workspace.subscribe : noopSubscribe,
    () => (services ? currentContext(services.workspace.getSnapshot()) : ""),
  )
  const usage = useMemo(
    () => (services ? services.backend.telemetry.entry({ context, terminalId }) : emptyUsage),
    [services, context, terminalId],
  )
  const stats = agentStats(useSyncExternalStore(usage.subscribe, usage.getSnapshot))?.context
  return (
    <span className="focus-header-telemetry">
      contexte {stats?.share == null ? "—" : stats.label} · — jetons
    </span>
  )
}

export const Focus = ({
  terminals,
  displayed,
  onSelect,
  render,
}: {
  terminals: readonly Tile[]
  displayed: string
  onSelect: (id: string) => void
  render: (terminal: Tile, controls: TerminalLayoutControls) => ReactNode
}): React.JSX.Element => {
  const hidden = useMemo(
    () => Object.fromEntries(terminals.map((terminal) => [terminal.id, terminal.id !== displayed])),
    [terminals, displayed],
  )
  const removed = useTerminalVisibility(hidden)
  // Shown only while Focus itself is.
  const shown = useShown()
  const ids = useMemo(() => terminals.map((terminal) => terminal.id), [terminals])
  const [kept, setKept] = useState<readonly string[]>(() => [displayed])
  const keeping = keptTerminals(kept, displayed, ids)
  if (keeping !== kept) setKept(keeping)
  const displayedTile = terminals.find((terminal) => terminal.id === displayed)
  const displayedAgent = displayedTile ? agentKindOf(displayedTile) : undefined
  const displayedPrefix = displayedTile
    ? agentTitlePrefix(displayedTile, displayedAgent)
    : undefined
  return (
    <div
      data-workspace-viewport
      className="focus-stage relative flex min-h-0 flex-1 flex-col overflow-clip workspace-background"
      {...backgroundPointerHandlers}
      tabIndex={-1}
      onPointerDownCapture={(event) => {
        if ((event.target as Element).closest("[data-terminal]")) onSelect(displayed)
      }}
      onFocusCapture={(event) => {
        if ((event.target as Element).closest("[data-terminal]")) onSelect(displayed)
      }}
    >
      <div className="workspace-dots absolute inset-0 canvas-grid" aria-hidden="true" />
      <div className="workspace-dots absolute inset-0 canvas-grid-spotlight" aria-hidden="true" />
      <div
        className="focus-frame relative min-h-0 flex-1"
        data-agent={displayedAgent}
        data-agent-prefix={displayedPrefix}
      >
        <span className="focus-corner focus-corner-tl is-live" aria-hidden="true" />
        <span className="focus-corner focus-corner-tr is-live" aria-hidden="true" />
        <span className="focus-corner focus-corner-bl is-live" aria-hidden="true" />
        <span className="focus-corner focus-corner-br is-live" aria-hidden="true" />
        {displayedTile && <FocusTelemetry terminalId={displayedTile.id} />}
        {/* Once hidden, a terminal Focus keeps is parked out of sight instead of unmounting. */}
        {terminals
          .filter((terminal) => !removed[terminal.id] || keeping.includes(terminal.id))
          .map((terminal) => (
            <div
              key={terminal.id}
              className="terminal-visibility absolute data-[hiding=false]:z-1"
              data-hiding={hidden[terminal.id]}
              data-parked={removed[terminal.id] || undefined}
              aria-hidden={hidden[terminal.id]}
              inert={hidden[terminal.id]}
            >
              <Shown value={shown && !hidden[terminal.id]}>{render(terminal, controls)}</Shown>
            </div>
          ))}
      </div>
      {terminals.length > 0 && (
        <nav className="focus-vignettes" aria-label="Agents en Focus">
          {terminals.map((terminal) => {
            const isSelected = terminal.id === displayed
            return (
              <button
                key={terminal.id}
                type="button"
                className="focus-vignette lift"
                data-agent={agentKindOf(terminal)}
                data-selected={isSelected || undefined}
                aria-pressed={isSelected}
                onClick={() => onSelect(terminal.id)}
              >
                <span className="focus-vignette-name">{terminal.name}</span>
                <span className="focus-vignette-sep" aria-hidden="true">
                  {" · "}
                </span>
                <span className="focus-vignette-status">{vignetteStatusOf(terminal)}</span>
              </button>
            )
          })}
        </nav>
      )}
    </div>
  )
}
